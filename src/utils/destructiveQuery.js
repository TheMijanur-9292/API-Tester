import { parseRedisCommand } from './redisCommand.js';

// Finds the parts of a console query that delete or overwrite data, so the app
// can ask before running it. This is a guard against accidents, not a security
// boundary: it cannot see inside stored procedures or functions already on the
// server. Unclear cases are reported, because a needless question costs less
// than lost data.

/* ---------- SQL ---------- */

// Break SQL into tokens so that keywords inside comments, strings and quoted
// names are not mistaken for commands. MySQL and PostgreSQL quote differently,
// and using the wrong rules could hide a real command.
function tokenizeSql(sql, isMysql) {
  const tokens = [];
  let i = 0;

  const readQuoted = (quote, backslashEscapes) => {
    let value = '';
    i++;
    while (i < sql.length) {
      if (backslashEscapes && sql[i] === '\\') {
        value += sql[i + 1] ?? '';
        i += 2;
      } else if (sql[i] === quote) {
        if (sql[i + 1] !== quote) break;
        value += quote;
        i += 2;
      } else {
        value += sql[i++];
      }
    }
    i++;
    return value;
  };

  const skipLine = () => {
    while (i < sql.length && sql[i] !== '\n') i++;
  };

  while (i < sql.length) {
    const ch = sql[i];
    const rest = sql.slice(i, i + 2);

    if (/\s/.test(ch)) {
      i++;
    } else if (rest === '--' && (!isMysql || i + 2 >= sql.length || /\s/.test(sql[i + 2]))) {
      skipLine();
    } else if (isMysql && ch === '#') {
      skipLine();
    } else if (isMysql && /^\/\*M?!/.test(sql.slice(i, i + 4))) {
      // MySQL runs the contents of /*! ... */, so keep reading them as SQL
      i += sql.slice(i).match(/^\/\*M?!\d*/)[0].length;
    } else if (isMysql && rest === '*/') {
      i += 2;
    } else if (rest === '/*') {
      let depth = 1;
      i += 2;
      while (i < sql.length && depth > 0) {
        const pair = sql.slice(i, i + 2);
        if (pair === '*/') {
          depth--;
          i += 2;
        } else if (!isMysql && pair === '/*') {
          depth++;
          i += 2;
        } else {
          i++;
        }
      }
    } else if (ch === "'") {
      tokens.push({ type: 'string', value: readQuoted("'", isMysql) });
    } else if (!isMysql && /^e'/i.test(rest)) {
      i++;
      tokens.push({ type: 'string', value: readQuoted("'", true) });
    } else if (ch === '"') {
      tokens.push({ type: isMysql ? 'string' : 'name', value: readQuoted('"', isMysql) });
    } else if (isMysql && ch === '`') {
      tokens.push({ type: 'name', value: readQuoted('`', false) });
    } else if (!isMysql && ch === '$' && /^\$(?:[^\W\d]\w*)?\$/.test(sql.slice(i, i + 70))) {
      const tag = sql.slice(i).match(/^\$\w*\$/)[0];
      const end = sql.indexOf(tag, i + tag.length);
      tokens.push({ type: 'string', value: sql.slice(i + tag.length, end === -1 ? undefined : end) });
      i = end === -1 ? sql.length : end + tag.length;
    } else {
      const word = sql.slice(i).match(/^[\w\u0080-\uffff][\w$\u0080-\uffff]*/);
      if (word) {
        tokens.push({ type: 'word', value: word[0], upper: word[0].toUpperCase() });
        i += word[0].length;
      } else {
        tokens.push({ type: 'symbol', value: ch, upper: ch });
        i++;
      }
    }
  }
  return tokens;
}

function splitStatements(tokens) {
  const statements = [[]];
  for (const token of tokens) {
    if (token.type === 'symbol' && token.value === ';') statements.push([]);
    else statements[statements.length - 1].push(token);
  }
  return statements.filter(statement => statement.length > 0);
}

// Is there a WHERE that belongs to the command at `start`, not to a subquery?
function hasOwnWhere(tokens, start) {
  let depth = 0;
  for (let i = start + 1; i < tokens.length; i++) {
    const { upper } = tokens[i];
    if (upper === '(') depth++;
    else if (upper === ')' && --depth < 0) return false;
    else if (upper === 'WHERE' && depth === 0) return true;
  }
  return false;
}

// Words before a keyword that show it is not a command: "ON DELETE CASCADE",
// "AFTER DELETE", "FOR UPDATE", "t.delete"
const NOT_A_COMMAND_AFTER = new Set(['ON', 'BEFORE', 'AFTER', 'OR', 'OF', 'FOR', 'KEY', 'COMMIT', '.']);

function findInStatement(tokens, isMysql) {
  const found = [];
  const first = tokens[0].upper;

  if (first === 'GRANT' || first === 'REVOKE') return found;
  // EXPLAIN only shows the plan, but EXPLAIN ANALYZE runs the statement
  if (['EXPLAIN', 'DESCRIBE', 'DESC'].includes(first) && !tokens.some(t => ['ANALYZE', 'ANALYSE'].includes(t.upper))) {
    return found;
  }

  tokens.forEach((token, i) => {
    if (token.type !== 'word') return;
    const previous = tokens[i - 1]?.upper;
    const next = tokens[i + 1]?.upper;
    if (NOT_A_COMMAND_AFTER.has(previous)) return;

    if (token.upper === 'DROP') {
      // ALTER COLUMN ... DROP DEFAULT / DROP NOT NULL keep the data
      if (first === 'ALTER' && (next === 'DEFAULT' || next === 'NOT')) return;
      const isWholeObject = first === 'DROP' && next;
      found.push(isWholeObject
        ? `DROP ${next} permanently removes it and everything inside it.`
        : 'DROP permanently removes part of the database structure and its data.');
    } else if (token.upper === 'TRUNCATE') {
      if (next === '(') return; // MySQL's TRUNCATE(number, decimals)
      found.push('TRUNCATE deletes every row.');
    } else if (token.upper === 'DELETE') {
      found.push(hasOwnWhere(tokens, i) || previous === 'THEN'
        ? 'DELETE removes every row that matches its condition.'
        : 'DELETE has no WHERE, so it removes every row in the table.');
    } else if (token.upper === 'UPDATE') {
      if (next === 'SET') return; // ON CONFLICT DO UPDATE SET, MERGE ... THEN UPDATE SET
      if (!hasOwnWhere(tokens, i)) {
        found.push('UPDATE has no WHERE, so it changes every row in the table.');
      }
    } else if (token.upper === 'REPLACE' && next === 'TABLE') {
      found.push('CREATE OR REPLACE TABLE deletes the existing table and its data.');
    }
  });

  // These run SQL that is written inside a string
  if (first === 'DO' || tokens.some(t => t.upper === 'EXECUTE' || t.upper === 'PREPARE')) {
    tokens
      .filter(t => t.type === 'string')
      .forEach(t => found.push(...findInSql(t.value, isMysql)));
  }
  return found;
}

function findInSql(sql, isMysql) {
  return splitStatements(tokenizeSql(sql, isMysql))
    .flatMap(statement => findInStatement(statement, isMysql));
}

/* ---------- Redis ---------- */

const REDIS_DESTRUCTIVE = new Map([
  ['FLUSHALL', 'deletes every key in every database on the server.'],
  ['FLUSHDB', 'deletes every key in the current database.'],
  ['SWAPDB', 'swaps the contents of two databases for all clients.'],
  ['SHUTDOWN', 'stops the Redis server.'],
  ['REPLICAOF', 'can replace all data with a copy from another server.'],
  ['SLAVEOF', 'can replace all data with a copy from another server.'],
  ['MIGRATE', 'moves keys to another server and deletes them here.'],
  ['FUNCTION FLUSH', 'deletes every stored function.'],
  ['FUNCTION DELETE', 'deletes a function library.'],
  ['SCRIPT FLUSH', 'deletes every cached script.'],
  ['XGROUP DESTROY', 'deletes a consumer group.'],
  ['XGROUP DELCONSUMER', 'deletes a consumer and its pending entries.'],
  ['CLUSTER RESET', 'resets the cluster node and can delete its keys.'],
  ['CLUSTER FLUSHSLOTS', 'removes all slots from the cluster node.'],
  ['DEBUG FLUSHALL', 'deletes every key on the server.'],
  ['ACL DELUSER', 'deletes a user and closes their connections.'],
  ...['DEL', 'UNLINK', 'DELEX', 'GETDEL', 'JSON.DEL', 'JSON.FORGET', 'JSON.CLEAR', 'FT.DROPINDEX', 'FT.DROP']
    .map(name => [name, 'permanently deletes the data it names.']),
  ...[
    'HDEL', 'HGETDEL', 'LREM', 'LTRIM', 'LPOP', 'RPOP', 'LMPOP', 'BLPOP', 'BRPOP', 'BLMPOP', 'SREM', 'SPOP',
    'ZREM', 'ZREMRANGEBYRANK', 'ZREMRANGEBYSCORE', 'ZREMRANGEBYLEX', 'ZPOPMIN', 'ZPOPMAX', 'ZMPOP',
    'BZPOPMIN', 'BZPOPMAX', 'BZMPOP', 'XDEL', 'XDELEX', 'XTRIM', 'TS.DEL', 'VREM'
  ].map(name => [name, 'removes items from the key it names.'])
]);

function findInRedis(query) {
  let args;
  try {
    args = parseRedisCommand(query);
  } catch {
    return []; // The server rejects it with the same error, so nothing runs
  }

  const command = args[0].toUpperCase();
  const withSubcommand = `${command} ${(args[1] || '').toUpperCase()}`;
  const name = [command, withSubcommand].find(key => REDIS_DESTRUCTIVE.has(key));
  if (name) return [`${name} ${REDIS_DESTRUCTIVE.get(name)}`];

  // Lua scripts name the commands they call as strings: redis.call('DEL', ...)
  if (command === 'EVAL') {
    return [...(args[1] || '').matchAll(/["']([\w.]+)["']/g)]
      .map(match => match[1].toUpperCase())
      .filter(called => REDIS_DESTRUCTIVE.has(called))
      .map(called => `The script calls ${called}, which ${REDIS_DESTRUCTIVE.get(called)}`);
  }
  return [];
}

/* ---------- MongoDB ---------- */

function findInMongo({ collection, action, filter }) {
  if (action !== 'delete') return [];
  return [!filter || Object.keys(filter).length === 0
    ? `DeleteMany has an empty filter, so it deletes every document in "${collection}".`
    : `DeleteMany deletes every document in "${collection}" that matches the filter.`];
}

// Returns one sentence for each destructive thing the query does, or an empty
// array. `query` is exactly what will be sent to /query-db.
export function findDestructiveOperations(provider, query) {
  if (!query) return [];
  let found = [];
  if (provider === 'mongodb') found = findInMongo(query);
  else if (provider === 'redis' || provider === 'upstash') found = findInRedis(query);
  else if (provider === 'mysql' || provider === 'planetscale') found = findInSql(query, true);
  else if (['postgres', 'supabase', 'neon'].includes(provider)) found = findInSql(query, false);
  // The Firestore console only reads, so it has nothing to confirm
  return [...new Set(found)];
}
