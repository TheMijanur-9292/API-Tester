import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ApiTester from './components/ApiTester';
import DbTester from './components/DbTester';
import { parseGraphqlVariables } from './utils/graphql';

function App() {
  // Request States
  const [method, setMethod] = useState('GET');
  const [url, setUrl] = useState('https://jsonplaceholder.typicode.com/todos/1');
  const [headers, setHeaders] = useState([{ key: 'Content-Type', value: 'application/json', active: true }]);
  const [queryParams, setQueryParams] = useState([{ key: '', value: '', active: true }]);
  const [requestBody, setRequestBody] = useState('{\n  "title": "foo",\n  "body": "bar",\n  "userId": 1\n}');
  const [bodyType, setBodyType] = useState('json'); // 'json', 'raw', 'graphql', 'none'

  // GraphQL Specific States
  const [graphqlQuery, setGraphqlQuery] = useState('query GetTodo {\n  todo(id: 1) {\n    id\n    title\n    completed\n  }\n}');
  const [graphqlVariables, setGraphqlVariables] = useState('{\n  "id": 1\n}');

  // Environment Variable Profiles States
  // Environment Variable Profiles States
  const [environments, setEnvironments] = useState(() => {
    const saved = localStorage.getItem('webpostman_environments');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return [
      {
        name: 'Development',
        variables: [{ key: 'base_url', value: 'https://jsonplaceholder.typicode.com' }]
      },
      {
        name: 'Production',
        variables: [{ key: 'base_url', value: 'https://api.production.com' }]
      }
    ];
  });
  const [activeEnvIndex, setActiveEnvIndex] = useState(() => {
    const saved = localStorage.getItem('webpostman_active_env');
    return saved ? Number(saved) : -1;
  });

  // App Settings & Status
  const [proxyEnabled, setProxyEnabled] = useState(true);
  const [proxyStatus, setProxyStatus] = useState('unknown'); // 'online', 'offline', 'unknown'
  const [history, setHistory] = useState(() => {
    const saved = localStorage.getItem('webpostman_history');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return [];
  });
  const [collections, setCollections] = useState(() => {
    const saved = localStorage.getItem('webpostman_collections');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { console.error(e); }
    }
    return [];
  });

  // UI Tabs
  const [activeReqTab, setActiveReqTab] = useState('headers'); // 'params', 'headers', 'body'
  const [activeResTab, setActiveResTab] = useState('body'); // 'body', 'headers'

  // Response & Loading States
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [error, setError] = useState(null);

  // Cloud Database Tester States
  const [activeSection, setActiveSection] = useState('api'); // 'api' | 'db'
  const [dbProvider, setDbProvider] = useState('mongodb');
  const [dbConnectionString, setDbConnectionString] = useState('');
  const [firebaseConfig, setFirebaseConfig] = useState({ projectId: '', apiKey: '' });
  const [dbLoading, setDbLoading] = useState(false);
  const [dbResponse, setDbResponse] = useState(null);
  const [dbError, setDbError] = useState(null);

  // DB Query Console States
  const [dbQueryString, setDbQueryString] = useState('');
  const [mongoQuery, setMongoQuery] = useState({ collection: '', action: 'find', filter: '{}', limit: 10 });
  const [dbQueryResult, setDbQueryResult] = useState(null);
  const [dbQueryLoading, setDbQueryLoading] = useState(false);
  const [dbQueryError, setDbQueryError] = useState(null);

  const [theme, setTheme] = useState(localStorage.getItem('webpostman_theme') || 'dark');

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light-mode');
    } else {
      document.documentElement.classList.remove('light-mode');
    }
    localStorage.setItem('webpostman_theme', theme);
  }, [theme]);

  const checkProxyStatus = async () => {
    try {
      const res = await fetch('http://localhost:3010/status');
      const data = await res.json();
      if (data.status === 'ok') {
        setProxyStatus('online');
      } else {
        setProxyStatus('offline');
      }
    } catch (err) {
      setProxyStatus('offline');
    }
  };

  // Load configuration details from LocalStorage on mount
  useEffect(() => {
    checkProxyStatus();
  }, []);

  // Keep checking proxy status every 10 seconds
  useEffect(() => {
    const interval = setInterval(checkProxyStatus, 10000);
    return () => clearInterval(interval);
  }, []);

  // Save history helper
  const saveHistory = (newHistory) => {
    setHistory(newHistory);
    localStorage.setItem('webpostman_history', JSON.stringify(newHistory));
  };

  const addToHistory = (reqMethod, reqUrl, reqHeaders, reqQueryParams, reqBody, reqBodyType, reqGraphqlQuery, reqGraphqlVariables) => {
    const newItem = {
      id: Date.now().toString(),
      method: reqMethod,
      url: reqUrl,
      headers: reqHeaders,
      queryParams: reqQueryParams,
      requestBody: reqBody,
      bodyType: reqBodyType,
      graphqlQuery: reqGraphqlQuery,
      graphqlVariables: reqGraphqlVariables,
      timestamp: new Date().toLocaleTimeString()
    };
    const updatedHistory = [newItem, ...history.slice(0, 49)];
    saveHistory(updatedHistory);
  };

  const clearHistory = () => {
    saveHistory([]);
  };

  // Load request details
  const loadRequest = (item) => {
    setMethod(item.method);
    setUrl(item.url);
    if (item.headers) {
      setHeaders(item.headers);
    } else {
      setHeaders([{ key: 'Content-Type', value: 'application/json', active: true }]);
    }
    if (item.queryParams) {
      setQueryParams(item.queryParams);
    } else {
      parseUrlParams(item.url);
    }
    if (item.requestBody !== undefined) {
      setRequestBody(item.requestBody);
    }
    if (item.bodyType) {
      setBodyType(item.bodyType);
    }
    if (item.graphqlQuery !== undefined) {
      setGraphqlQuery(item.graphqlQuery);
    }
    if (item.graphqlVariables !== undefined) {
      setGraphqlVariables(item.graphqlVariables);
    }
  };

  // Resolve Environment variables in templates
  const resolveEnvVars = (str) => {
    if (activeEnvIndex === -1 || !str) return str;
    const env = environments[activeEnvIndex];
    let resolved = str;
    env.variables.forEach(v => {
      if (v.key) {
        resolved = resolved.replaceAll(`{{${v.key}}}`, v.value);
      }
    });
    return resolved;
  };

  // URL Query Params Syncing
  const parseUrlParams = (urlStr) => {
    try {
      const parsedUrl = new URL(urlStr);
      const params = [];
      parsedUrl.searchParams.forEach((value, key) => {
        params.push({ key, value, active: true });
      });
      if (params.length > 0) {
        setQueryParams(params);
      }
    } catch (e) {
      // Not a valid absolute URL, ignore parsing
    }
  };

  const updateUrlWithParams = (paramsList) => {
    try {
      const urlObj = new URL(url);
      urlObj.search = '';
      paramsList.forEach(p => {
        if (p.active && p.key) {
          urlObj.searchParams.append(p.key, p.value);
        }
      });
      setUrl(urlObj.toString());
    } catch (e) {
      // Ignore if URL is not fully valid yet
    }
  };

  // Header & Param handlers
  const handleHeaderChange = (index, field, value) => {
    const newHeaders = [...headers];
    newHeaders[index][field] = value;
    setHeaders(newHeaders);
  };

  const addHeaderRow = () => {
    setHeaders([...headers, { key: '', value: '', active: true }]);
  };

  const removeHeaderRow = (index) => {
    const newHeaders = headers.filter((_, i) => i !== index);
    setHeaders(newHeaders.length ? newHeaders : [{ key: '', value: '', active: true }]);
  };

  const handleParamChange = (index, field, value) => {
    const newParams = [...queryParams];
    newParams[index][field] = value;
    setQueryParams(newParams);
    updateUrlWithParams(newParams);
  };

  const addParamRow = () => {
    setQueryParams([...queryParams, { key: '', value: '', active: true }]);
  };

  const removeParamRow = (index) => {
    const newParams = queryParams.filter((_, i) => i !== index);
    const updatedParams = newParams.length ? newParams : [{ key: '', value: '', active: true }];
    setQueryParams(updatedParams);
    updateUrlWithParams(updatedParams);
  };

  // Collection Handlers
  const saveRequestToCollection = (name, state) => {
    const newItem = {
      id: Date.now().toString(),
      name,
      method: state.method,
      url: state.url,
      headers: state.headers,
      queryParams: state.queryParams,
      requestBody: state.requestBody,
      bodyType: state.bodyType,
      graphqlQuery: state.graphqlQuery,
      graphqlVariables: state.graphqlVariables,
      timestamp: new Date().toLocaleTimeString()
    };
    const updatedCollections = [newItem, ...collections];
    setCollections(updatedCollections);
    localStorage.setItem('webpostman_collections', JSON.stringify(updatedCollections));
  };

  const deleteRequestFromCollection = (id) => {
    const updatedCollections = collections.filter(item => item.id !== id);
    setCollections(updatedCollections);
    localStorage.setItem('webpostman_collections', JSON.stringify(updatedCollections));
  };

  // Import / Export Backup
  const exportData = () => {
    const backup = { history, collections, environments };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backup, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `webpostman_backup_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const importData = (data) => {
    if (data.history && Array.isArray(data.history)) {
      saveHistory(data.history);
    }
    if (data.collections && Array.isArray(data.collections)) {
      setCollections(data.collections);
      localStorage.setItem('webpostman_collections', JSON.stringify(data.collections));
    }
    if (data.environments && Array.isArray(data.environments)) {
      setEnvironments(data.environments);
      localStorage.setItem('webpostman_environments', JSON.stringify(data.environments));
    }
  };

  // Execute API Request
  const handleSendRequest = async () => {
    if (!url) {
      setError('Please enter a valid URL');
      return;
    }

    const parsedGraphql = parseGraphqlVariables(resolveEnvVars(graphqlVariables));
    if (bodyType === 'graphql' && parsedGraphql.error && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      setError(`${parsedGraphql.error}. The request was not sent.`);
      return;
    }

    setIsLoading(true);
    setError(null);
    setResponse(null);

    const resolvedUrl = resolveEnvVars(url);
    const resolvedBody = resolveEnvVars(requestBody);

    const reqHeaders = {};
    headers.forEach(h => {
      if (h.active && h.key) {
        reqHeaders[h.key] = resolveEnvVars(h.value);
      }
    });

    if (bodyType === 'graphql') {
      reqHeaders['Content-Type'] = 'application/json';
    }

    if (proxyEnabled) {
      try {
        const payload = {
          url: resolvedUrl,
          method,
          headers: reqHeaders,
        };

        if (bodyType === 'graphql') {
          payload.body = {
            query: resolveEnvVars(graphqlQuery),
            variables: parsedGraphql.variables
          };
        } else if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && bodyType !== 'none') {
          try {
            payload.body = bodyType === 'json' ? JSON.parse(resolvedBody) : resolvedBody;
          } catch (e) {
            payload.body = resolvedBody;
          }
        }

        const res = await fetch('http://localhost:3010/proxy', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || errData.error || 'Proxy server returned an error');
        }

        const data = await res.json();
        setResponse(data);
        addToHistory(method, url, headers, queryParams, requestBody, bodyType, graphqlQuery, graphqlVariables);
      } catch (err) {
        setError(err.message || 'Failed to communicate with the proxy server. Make sure it is running.');
      } finally {
        setIsLoading(false);
      }
    } else {
      try {
        const fetchOptions = {
          method,
          headers: reqHeaders,
        };

        if (bodyType === 'graphql') {
          fetchOptions.body = JSON.stringify({
            query: resolveEnvVars(graphqlQuery),
            variables: parsedGraphql.variables
          });
        } else if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && bodyType !== 'none') {
          fetchOptions.body = resolvedBody;
        }

        const startTime = Date.now();
        const res = await fetch(resolvedUrl, fetchOptions);
        const duration = Date.now() - startTime;

        const contentType = res.headers.get('content-type') || '';
        let responseData;
        let isJson = false;

        if (contentType.includes('application/json')) {
          try {
            responseData = await res.json();
            isJson = true;
          } catch (e) {
            responseData = await res.text();
          }
        } else {
          responseData = await res.text();
        }

        const resHeaders = {};
        res.headers.forEach((value, key) => {
          resHeaders[key] = value;
        });

        setResponse({
          status: res.status,
          statusText: res.statusText,
          headers: resHeaders,
          data: responseData,
          isJson,
          time: duration,
          size: JSON.stringify(responseData).length
        });
        addToHistory(method, url, headers, queryParams, requestBody, bodyType, graphqlQuery, graphqlVariables);
      } catch (err) {
        setError(`CORS / Network Error: Direct request failed. ${err.message}. Try turning on Proxy Mode.`);
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Database Connection Ping
  const handleTestDatabase = async () => {
    const resolvedConn = resolveEnvVars(dbConnectionString);
    
    if (dbProvider !== 'firestore' && !resolvedConn) {
      setDbError({ error: 'Please enter a valid connection string.' });
      return;
    }
    if (dbProvider === 'firestore' && (!firebaseConfig.projectId || !firebaseConfig.apiKey)) {
      setDbError({ error: 'Please enter both Firebase Project ID and API Key.' });
      return;
    }

    setDbLoading(true);
    setDbError(null);
    setDbResponse(null);

    try {
      const payload = {
        provider: dbProvider,
        connectionString: resolvedConn,
      };

      if (dbProvider === 'firestore') {
        payload.firebaseConfig = firebaseConfig;
      }

      const res = await fetch('http://localhost:3010/test-db', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        setDbError(data);
      } else {
        setDbResponse(data);
      }
    } catch (err) {
      setDbError({
        error: 'Failed to communicate with the test server.',
        suggestion: 'Make sure the CORS Proxy backend is running and reachable.'
      });
    } finally {
      setDbLoading(false);
    }
  };

  // Run Custom Database Query console
  const handleRunQuery = async () => {
    const resolvedConn = resolveEnvVars(dbConnectionString);

    setDbQueryLoading(true);
    setDbQueryError(null);
    setDbQueryResult(null);

    try {
      let queryPayload;
      if (dbProvider === 'mongodb') {
        let filterObj = {};
        try {
          filterObj = JSON.parse(resolveEnvVars(mongoQuery.filter) || '{}');
        } catch (e) {
          throw new Error('Invalid JSON filter formatting in MongoDB Query inputs.');
        }
        queryPayload = {
          collection: resolveEnvVars(mongoQuery.collection),
          action: mongoQuery.action,
          filter: filterObj,
          limit: parseInt(mongoQuery.limit) || 10
        };
      } else {
        queryPayload = resolveEnvVars(dbQueryString);
      }

      const payload = {
        provider: dbProvider,
        connectionString: resolvedConn,
        query: queryPayload
      };

      if (dbProvider === 'firestore') {
        payload.firebaseConfig = firebaseConfig;
      }

      const res = await fetch('http://localhost:3010/query-db', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (!res.ok) {
        setDbQueryError(data.error || 'Failed to run query');
      } else {
        setDbQueryResult(data.data);
      }
    } catch (err) {
      setDbQueryError(err.message || 'Error running database query');
    } finally {
      setDbQueryLoading(false);
    }
  };

  const currentRequestState = {
    method,
    url,
    headers,
    queryParams,
    requestBody,
    bodyType,
    graphqlQuery,
    graphqlVariables
  };

  return (
    <div className="app-container">
      {/* Header with Environments */}
      <Header
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        proxyStatus={proxyStatus}
        proxyEnabled={proxyEnabled}
        setProxyEnabled={setProxyEnabled}
        environments={environments}
        setEnvironments={setEnvironments}
        activeEnvIndex={activeEnvIndex}
        setActiveEnvIndex={setActiveEnvIndex}
        theme={theme}
        setTheme={setTheme}
      />

      {/* Main Workspace Layout */}
      {activeSection === 'api' ? (
        <div className="workspace-layout">
          {/* Sidebar */}
          <Sidebar
            history={history}
            clearHistory={clearHistory}
            loadRequest={loadRequest}
            collections={collections}
            saveRequestToCollection={saveRequestToCollection}
            deleteRequestFromCollection={deleteRequestFromCollection}
            currentRequestState={currentRequestState}
            importData={importData}
            exportData={exportData}
          />

          {/* Work Area */}
          <ApiTester
            method={method}
            setMethod={setMethod}
            url={url}
            setUrl={setUrl}
            headers={headers}
            handleHeaderChange={handleHeaderChange}
            addHeaderRow={addHeaderRow}
            removeHeaderRow={removeHeaderRow}
            queryParams={queryParams}
            handleParamChange={handleParamChange}
            addParamRow={addParamRow}
            removeParamRow={removeParamRow}
            requestBody={requestBody}
            setRequestBody={setRequestBody}
            bodyType={bodyType}
            setBodyType={setBodyType}
            graphqlQuery={graphqlQuery}
            setGraphqlQuery={setGraphqlQuery}
            graphqlVariables={graphqlVariables}
            setGraphqlVariables={setGraphqlVariables}
            activeReqTab={activeReqTab}
            setActiveReqTab={setActiveReqTab}
            activeResTab={activeResTab}
            setActiveResTab={setActiveResTab}
            isLoading={isLoading}
            response={response}
            error={error}
            handleSendRequest={handleSendRequest}
            parseUrlParams={parseUrlParams}
            resolveEnvVars={resolveEnvVars}
          />
        </div>
      ) : (
        <DbTester
          dbProvider={dbProvider}
          setDbProvider={setDbProvider}
          dbConnectionString={dbConnectionString}
          setDbConnectionString={setDbConnectionString}
          firebaseConfig={firebaseConfig}
          setFirebaseConfig={setFirebaseConfig}
          dbLoading={dbLoading}
          dbResponse={dbResponse}
          dbError={dbError}
          setDbError={setDbError}
          setDbResponse={setDbResponse}
          handleTestDatabase={handleTestDatabase}
          dbQueryString={dbQueryString}
          setDbQueryString={setDbQueryString}
          mongoQuery={mongoQuery}
          setMongoQuery={setMongoQuery}
          dbQueryResult={dbQueryResult}
          dbQueryLoading={dbQueryLoading}
          dbQueryError={dbQueryError}
          handleRunQuery={handleRunQuery}
        />
      )}
    </div>
  );
}

export default App;
