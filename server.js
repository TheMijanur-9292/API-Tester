import { Buffer } from 'node:buffer';
import express from 'express';
import cors from 'cors';
import { MongoClient } from 'mongodb';
import pg from 'pg';
import mysql from 'mysql2/promise';
import { createClient } from 'redis';

const app = express();
const PORT = process.env.PORT || 3010;
const HOST = '127.0.0.1';

// The app's own origin. Keep the port in sync with vite.config.js.
const ALLOWED_ORIGINS = ['http://localhost:3049', 'http://127.0.0.1:3049'];

// Refuse other origins before doing any work. CORS headers alone only hide the
// response from the calling page, the request itself would still run.
// Browsers may omit Origin on GET but always send it on POST.
app.use((req, res, next) => {
  const { origin } = req.headers;
  const isAllowed = origin
    ? ALLOWED_ORIGINS.includes(origin)
    : req.method === 'GET' || req.method === 'HEAD';

  if (!isAllowed) {
    return res.status(403).json({
      error: 'Forbidden',
      message: 'This server only accepts requests from the API Tester app.'
    });
  }
  next();
});
app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Health check endpoint
app.get('/status', (req, res) => {
  res.json({ status: 'ok', message: 'Proxy server is running' });
});

// SSRF URL validator
function isBlockedUrl(urlString) {
  try {
    const parsedUrl = new URL(urlString);
    const hostname = parsedUrl.hostname.toLowerCase();
    
    // Block AWS / GCP / Azure Link-Local Metadata address
    if (hostname === '169.254.169.254' || hostname.startsWith('169.254.')) {
      return true;
    }
    // Block Google Cloud metadata DNS
    if (hostname === 'metadata.google.internal') {
      return true;
    }
    // Block other common metadata hostnames
    if (hostname.includes('metadata') || hostname.includes('instance-data')) {
      return true;
    }
    return false;
  } catch (e) {
    return true; // Invalid URL is blocked by default
  }
}

const MAX_REDIRECTS = 20;

class BlockedUrlError extends Error {}

// fetch() that runs the SSRF check on the first URL and on every redirect.
// Redirects are followed by hand, with the same rules fetch() itself applies.
async function safeFetch(urlString, options) {
  let url = urlString;
  let { method, body } = options;
  const headers = new Headers(options.headers);

  for (let redirects = 0; ; redirects++) {
    if (isBlockedUrl(url)) throw new BlockedUrlError();

    const response = await fetch(url, { ...options, method, headers, body, redirect: 'manual' });
    const location = response.headers.get('location');
    if (![301, 302, 303, 307, 308].includes(response.status) || !location) {
      return response;
    }

    await response.body?.cancel();
    if (redirects >= MAX_REDIRECTS) throw new Error('Too many redirects');

    // Header values are decoded as latin1, but servers send UTF-8 paths
    const nextUrl = new URL(Buffer.from(location, 'latin1').toString('utf8'), url);
    if (!['http:', 'https:'].includes(nextUrl.protocol)) {
      throw new Error(`Redirect to unsupported protocol ${nextUrl.protocol}`);
    }

    const upperMethod = method.toUpperCase();
    if (
      ([301, 302].includes(response.status) && upperMethod === 'POST') ||
      (response.status === 303 && !['GET', 'HEAD'].includes(upperMethod))
    ) {
      method = 'GET';
      body = undefined;
      ['content-encoding', 'content-language', 'content-location', 'content-type', 'content-length']
        .forEach(name => headers.delete(name));
    }

    // Never forward credentials to a different origin
    if (nextUrl.origin !== new URL(url).origin) {
      ['authorization', 'proxy-authorization', 'cookie', 'host'].forEach(name => headers.delete(name));
    }

    url = nextUrl.href;
  }
}

// Proxy endpoint
app.post('/proxy', async (req, res) => {
  const { url, method, headers, body } = req.body;

  if (!url) {
    return res.status(400).json({ error: 'Target URL is required' });
  }

  // Setup abort controller for timeout (15s)
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const fetchOptions = {
      method: method || 'GET',
      headers: headers || {},
      signal: controller.signal
    };

    if (body && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      fetchOptions.body = typeof body === 'object' ? JSON.stringify(body) : body;
    }

    const startTime = Date.now();
    let response;
    try {
      response = await safeFetch(url, fetchOptions);
    } finally {
      clearTimeout(timeoutId);
    }

    const duration = Date.now() - startTime;

    // Get response content type
    const contentType = response.headers.get('content-type') || '';
    let responseData;
    let isJson = false;

    if (contentType.includes('application/json')) {
      try {
        responseData = await response.json();
        isJson = true;
      } catch (err) {
        responseData = await response.text();
      }
    } else {
      responseData = await response.text();
    }

    // Extract headers into a plain object
    const responseHeaders = {};
    response.headers.forEach((value, key) => {
      responseHeaders[key] = value;
    });

    res.json({
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
      data: responseData,
      isJson,
      time: duration,
      size: JSON.stringify(responseData).length // rough estimation in bytes
    });

  } catch (error) {
    if (error instanceof BlockedUrlError) {
      return res.status(400).json({
        error: 'SSRF Protection',
        message: 'Access to cloud metadata and internal hostnames is blocked for security reasons.'
      });
    }

    if (error.name === 'AbortError') {
      return res.status(504).json({
        error: 'Gateway Timeout',
        message: 'Request timed out after 15 seconds.'
      });
    }

    res.status(500).json({
      error: 'Failed to fetch the target URL',
      message: error.message
    });
  }
});

// Database testing endpoint
app.post('/test-db', async (req, res) => {
  const { provider, connectionString, firebaseConfig } = req.body;

  if (!provider) {
    return res.status(400).json({ error: 'Database provider is required' });
  }

  const startTime = Date.now();
  const meta = {};

  try {
    if (provider === 'mongodb') {
      if (!connectionString) throw new Error('Connection string is required');
      const client = new MongoClient(connectionString, { serverSelectionTimeoutMS: 5000 });
      try {
        await client.connect();
        await client.db().admin().ping();
        // Advanced diagnostics: list databases
        try {
          const dbList = await client.db().admin().listDatabases();
          meta.databases = dbList.databases.map(d => `${d.name} (${(d.sizeOnDisk / (1024 * 1024)).toFixed(2)} MB)`);
        } catch (metaErr) {
          meta.databases = ['(Permission denied to list databases)'];
        }
      } finally {
        await client.close();
      }

    } else if (provider === 'postgres' || provider === 'supabase' || provider === 'neon') {
      if (!connectionString) throw new Error('Connection string is required');
      const isCloud = connectionString.includes('supabase') || connectionString.includes('neon.tech');
      const client = new pg.Client({
        connectionString,
        connectionTimeoutMillis: 5000,
        ssl: isCloud ? { rejectUnauthorized: false } : false
      });
      try {
        await client.connect();
        await client.query('SELECT 1');
        
        // Advanced diagnostics: version and tables
        try {
          const verRes = await client.query('SELECT version()');
          meta.version = verRes.rows[0]?.version;
          
          const tablesRes = await client.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public' 
            LIMIT 5
          `);
          meta.tables = tablesRes.rows.map(r => r.table_name);
        } catch (metaErr) {
          meta.version = 'Unknown';
          meta.tables = ['(Permission denied or error listing tables)'];
        }
      } finally {
        await client.end();
      }

    } else if (provider === 'mysql' || provider === 'planetscale') {
      if (!connectionString) throw new Error('Connection string is required');
      const conn = await mysql.createConnection(connectionString);
      try {
        await conn.ping();
        
        // Advanced diagnostics: version and tables
        try {
          const [verRows] = await conn.query('SELECT VERSION() as version');
          meta.version = verRows[0]?.version;
          
          // SHOW TABLES does not accept a LIMIT clause
          const [tablesRows] = await conn.query(`
            SELECT table_name AS name
            FROM information_schema.tables
            WHERE table_schema = DATABASE()
            LIMIT 5
          `);
          meta.tables = tablesRows.map(row => row.name);
        } catch (metaErr) {
          meta.version = 'Unknown';
          meta.tables = ['(Permission denied or error listing tables)'];
        }
      } finally {
        await conn.end();
      }

    } else if (provider === 'redis' || provider === 'upstash') {
      if (!connectionString) throw new Error('Connection string is required');
      const client = createClient({
        url: connectionString,
        socket: {
          connectTimeout: 5000
        }
      });
      try {
        await client.connect();
        await client.ping();
        
        // Advanced diagnostics: db size and server info
        try {
          const size = await client.dbSize();
          meta.keysCount = size;
          
          const infoStr = await client.info('server');
          const versionMatch = infoStr.match(/redis_version:([^\r\n]+)/);
          meta.version = versionMatch ? versionMatch[1] : 'Unknown';
        } catch (metaErr) {
          meta.keysCount = 'Unknown';
          meta.version = 'Unknown';
        }
      } finally {
        await client.disconnect();
      }

    } else if (provider === 'firestore' || provider === 'firebase') {
      const { projectId, apiKey } = firebaseConfig || {};
      if (!projectId || !apiKey) {
        throw new Error('Project ID and API Key are required for Firebase/Firestore');
      }
      const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents?key=${apiKey}`;
      const response = await fetch(url);
      if (response.status === 400 || response.status === 403 || response.status === 401) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || 'Invalid Firebase Project ID or API Key');
      } else if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || 'Failed to communicate with Firebase Firestore REST API');
      }

      // Advanced diagnostics for Firestore: list document collections
      try {
        const docData = await response.json();
        const collections = new Set();
        if (docData.documents && Array.isArray(docData.documents)) {
          docData.documents.forEach(doc => {
            const parts = doc.name.split('/documents/');
            if (parts[1]) {
              const colName = parts[1].split('/')[0];
              if (colName) collections.add(colName);
            }
          });
        }
        meta.collections = Array.from(collections).slice(0, 5);
        if (meta.collections.length === 0) {
          meta.collections = ['(No root documents found)'];
        }
      } catch (metaErr) {
        meta.collections = ['(Error parsing collections)'];
      }

    } else {
      return res.status(400).json({ error: `Unsupported database provider: ${provider}` });
    }

    const duration = Date.now() - startTime;
    return res.json({
      success: true,
      message: `Successfully connected to ${provider}!`,
      time: duration,
      meta
    });

  } catch (error) {
    const duration = Date.now() - startTime;
    let friendlyMessage = error.message;
    let errorCode = error.code || 'UNKNOWN_ERROR';
    let suggestion = '';

    // MongoDB Diagnostics
    if (provider === 'mongodb') {
      if (friendlyMessage.includes('AuthenticationFailed') || friendlyMessage.includes('auth failed')) {
        friendlyMessage = 'Authentication failed: Invalid username or password.';
        suggestion = 'Please check the credentials embedded in your connection string.';
      } else if (friendlyMessage.includes('ENOTFOUND') || friendlyMessage.includes('getaddrinfo')) {
        friendlyMessage = 'DNS Lookup failed: Cannot resolve database server hostname.';
        suggestion = 'Verify the cluster address or server URL in the connection string.';
      } else if (friendlyMessage.includes('ETIMEDOUT') || friendlyMessage.includes('Server selection timed out')) {
        friendlyMessage = 'Connection timed out.';
        suggestion = 'This usually happens if your IP address is not whitelisted. In MongoDB Atlas, ensure you have whitelisted access from all IPs (0.0.0.0/0) or your current IP.';
      }
    }

    // Postgres / Supabase / Neon Diagnostics
    if (provider === 'postgres' || provider === 'supabase' || provider === 'neon') {
      if (errorCode === '28P01' || errorCode === '28000') {
        friendlyMessage = 'Authentication failed: Invalid password or username.';
        suggestion = 'Double-check your PostgreSQL/Supabase database password and user settings.';
      } else if (errorCode === '3D000') {
        friendlyMessage = 'Database does not exist.';
        suggestion = 'The database name specified in the path of the connection string does not exist on this server.';
      } else if (friendlyMessage.includes('ENOTFOUND') || friendlyMessage.includes('getaddrinfo')) {
        friendlyMessage = 'DNS Lookup failed: Host address could not be resolved.';
        suggestion = 'Verify your host domain. If using Supabase/Neon, ensure the project is active and the URL is correct.';
      } else if (friendlyMessage.includes('timeout') || friendlyMessage.includes('ETIMEDOUT')) {
        friendlyMessage = 'Connection timed out.';
        suggestion = 'Ensure that the database server is running, and that incoming connections on port 5432 (or your custom port) are allowed.';
      } else if (friendlyMessage.includes('self-signed certificate')) {
        friendlyMessage = 'SSL Error: Self-signed certificate.';
        suggestion = 'Try appending "?sslmode=require" or configure SSL options in client configuration.';
      }
    }

    // MySQL Diagnostics
    if (provider === 'mysql' || provider === 'planetscale') {
      if (errorCode === 'ER_ACCESS_DENIED_ERROR') {
        friendlyMessage = 'Access Denied: Invalid credentials.';
        suggestion = 'Check the username and password in the connection string.';
      } else if (errorCode === 'ER_BAD_DB_ERROR') {
        friendlyMessage = 'Database does not exist.';
        suggestion = 'The specified database does not exist on the MySQL server.';
      } else if (friendlyMessage.includes('ENOTFOUND') || friendlyMessage.includes('getaddrinfo')) {
        friendlyMessage = 'DNS Lookup failed: Host address could not be resolved.';
        suggestion = 'Verify the hostname/IP of your MySQL server.';
      }
    }

    // Redis Diagnostics
    if (provider === 'redis' || provider === 'upstash') {
      if (friendlyMessage.includes('Auth') || friendlyMessage.includes('WRONGPASS') || friendlyMessage.includes('NOAUTH')) {
        friendlyMessage = 'Authentication failed: Invalid Redis password.';
        suggestion = 'Verify the password in the connection URI (e.g., redis://:password@host:port).';
      } else if (friendlyMessage.includes('ECONNREFUSED')) {
        friendlyMessage = 'Connection refused by the Redis server.';
        suggestion = 'Ensure the Redis server is running on the specified host/port and allows remote connections.';
      } else if (friendlyMessage.includes('ENOTFOUND') || friendlyMessage.includes('getaddrinfo')) {
        friendlyMessage = 'DNS Lookup failed: Redis server host address could not be resolved.';
      }
    }

    // Firebase Diagnostics
    if (provider === 'firestore' || provider === 'firebase') {
      if (friendlyMessage.includes('API key not valid')) {
        friendlyMessage = 'Invalid Web API Key.';
        suggestion = 'Retrieve the correct API key from Firebase Project Settings.';
      } else if (friendlyMessage.includes('Project does not exist')) {
        friendlyMessage = 'Firebase Project does not exist.';
        suggestion = 'Check if the Project ID is spelled correctly.';
      }
    }

    return res.status(500).json({
      success: false,
      error: friendlyMessage,
      code: errorCode,
      suggestion,
      time: duration
    });
  }
});

// These turn the connection into a stream, so they never produce a single reply
const REDIS_STREAMING_COMMANDS = new Set(['SUBSCRIBE', 'PSUBSCRIBE', 'SSUBSCRIBE', 'MONITOR', 'SYNC', 'PSYNC']);
const REDIS_COMMAND_TIMEOUT_MS = 10000;

// Split a command line into arguments. An argument that starts with a quote runs
// to the matching quote; quotes elsewhere (e.g. in raw JSON) are kept as typed.
function parseRedisCommand(input) {
  const tokens = input.match(/"(?:\\.|[^"\\])*"(?=\s|$)|'(?:\\.|[^'\\])*'(?=\s|$)|\S+/gs) || [];
  if (tokens.length === 0) throw new Error('Redis command is required');
  return tokens.map(token => {
    const quote = token[0];
    if (quote !== '"' && quote !== "'") return token;
    if (token.length < 2 || !token.endsWith(quote)) {
      throw new Error(`Unbalanced quotes in Redis command near: ${token}`);
    }
    return token.slice(1, -1).replace(/\\(["'\\])/g, '$1');
  });
}

// Send the command as typed, so every command the server knows is supported
async function runRedisCommand(client, args) {
  const cmd = args[0].toUpperCase();
  if (REDIS_STREAMING_COMMANDS.has(cmd)) {
    throw new Error(`${cmd} is not supported in the query console because it streams results`);
  }
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`Redis command timed out after ${REDIS_COMMAND_TIMEOUT_MS / 1000} seconds`)),
      REDIS_COMMAND_TIMEOUT_MS
    );
  });
  try {
    return await Promise.race([client.sendCommand(args), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// Database Query Console Runner endpoint
app.post('/query-db', async (req, res) => {
  const { provider, connectionString, query, firebaseConfig } = req.body;

  if (!provider) {
    return res.status(400).json({ error: 'Database provider is required' });
  }
  if (!query) {
    return res.status(400).json({ error: 'Query input is required' });
  }

  const startTime = Date.now();

  try {
    let resultRows = [];
    
    if (provider === 'mongodb') {
      if (!connectionString) throw new Error('Connection string is required');
      const client = new MongoClient(connectionString, { serverSelectionTimeoutMS: 5000 });
      try {
        await client.connect();
        const db = client.db();
        
        let collectionName, actionName, filterObj, limitVal;
        if (typeof query === 'object') {
          collectionName = query.collection;
          actionName = query.action || 'find';
          filterObj = query.filter || {};
          limitVal = parseInt(query.limit) || 10;
        } else {
          // Parse string: e.g. "users.find()" or just "users"
          const cleanQuery = query.trim();
          if (cleanQuery.includes('.')) {
            const parts = cleanQuery.split('.');
            collectionName = parts[0];
            const methodParts = parts[1].split('(');
            actionName = methodParts[0];
            const filterStr = methodParts[1] ? methodParts[1].replace(')', '') : '{}';
            try {
              filterObj = JSON.parse(filterStr || '{}');
            } catch (e) {
              filterObj = {};
            }
          } else {
            collectionName = cleanQuery;
            actionName = 'find';
            filterObj = {};
          }
          limitVal = 10;
        }
        
        if (!collectionName) throw new Error('Collection name is required (e.g. "users" or "users.find()")');
        const col = db.collection(collectionName);
        
        if (actionName === 'find') {
          resultRows = await col.find(filterObj).limit(limitVal).toArray();
        } else if (actionName === 'insertOne' || actionName === 'insert') {
          resultRows = await col.insertOne(filterObj);
        } else if (actionName === 'deleteMany' || actionName === 'delete') {
          resultRows = await col.deleteMany(filterObj);
        } else {
          resultRows = await col.find({}).limit(10).toArray();
        }
      } finally {
        await client.close();
      }

    } else if (provider === 'postgres' || provider === 'supabase' || provider === 'neon') {
      if (!connectionString) throw new Error('Connection string is required');
      const isCloud = connectionString.includes('supabase') || connectionString.includes('neon.tech');
      const client = new pg.Client({
        connectionString,
        connectionTimeoutMillis: 5000,
        ssl: isCloud ? { rejectUnauthorized: false } : false
      });
      try {
        await client.connect();
        const queryRes = await client.query(query);
        resultRows = queryRes.rows || queryRes;
      } finally {
        await client.end();
      }

    } else if (provider === 'mysql' || provider === 'planetscale') {
      if (!connectionString) throw new Error('Connection string is required');
      const conn = await mysql.createConnection(connectionString);
      try {
        const [rows] = await conn.query(query);
        resultRows = rows;
      } finally {
        await conn.end();
      }

    } else if (provider === 'redis' || provider === 'upstash') {
      if (!connectionString) throw new Error('Connection string is required');
      const client = createClient({
        url: connectionString,
        socket: { connectTimeout: 5000 }
      });
      try {
        await client.connect();
        const redisRes = await runRedisCommand(client, parseRedisCommand(query));
        resultRows = Array.isArray(redisRes) ? redisRes : { result: redisRes };
      } finally {
        await client.disconnect();
      }

    } else if (provider === 'firestore' || provider === 'firebase') {
      const { projectId, apiKey } = firebaseConfig || {};
      if (!projectId || !apiKey) {
        throw new Error('Project ID and API Key are required');
      }
      const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${query}?key=${apiKey}`;
      const response = await fetch(url);
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || 'Failed to query Firestore REST API');
      }
      const data = await response.json();
      resultRows = data.documents || data;
    } else {
      throw new Error(`Query runner unsupported for provider: ${provider}`);
    }

    const duration = Date.now() - startTime;
    return res.json({
      success: true,
      time: duration,
      data: resultRows
    });

  } catch (error) {
    const duration = Date.now() - startTime;
    return res.status(500).json({
      success: false,
      error: error.message,
      time: duration
    });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`CORS Proxy Server running on http://localhost:${PORT}`);
});

