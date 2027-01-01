import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import ApiTester from './components/ApiTester';
import CollectionRunner from './components/CollectionRunner';
import DbTester from './components/DbTester';
import { EMPTY_AUTH } from './utils/auth';
import { pruneFiles } from './utils/fileStore';
import { EMPTY_FORM_ROW } from './utils/formData';
import { BODY_METHODS, sendRequest } from './utils/sendRequest';
import { runResponseTests } from './utils/responseTests';
import { useCollectionRunner } from './utils/useCollectionRunner';
import ConfirmQueryDialog from './components/ConfirmQueryDialog';
import { findDestructiveOperations } from './utils/destructiveQuery';
import { parseQueryParams, buildUrlWithParams } from './utils/urlParams';

function App() {
  // Request States
  const [method, setMethod] = useState('GET');
  const [url, setUrl] = useState('https://jsonplaceholder.typicode.com/todos/1');
  const [headers, setHeaders] = useState([{ key: 'Content-Type', value: 'application/json', active: true }]);
  const [queryParams, setQueryParams] = useState([{ key: '', value: '', active: true }]);
  const [requestBody, setRequestBody] = useState('{\n  "title": "foo",\n  "body": "bar",\n  "userId": 1\n}');
  const [bodyType, setBodyType] = useState('json'); // 'json', 'raw', 'graphql', 'form-data', 'none'
  const [formData, setFormData] = useState([EMPTY_FORM_ROW]);
  const [auth, setAuth] = useState(EMPTY_AUTH);
  const [importWarnings, setImportWarnings] = useState([]); // about the cURL command just imported

  // GraphQL Specific States
  const [graphqlQuery, setGraphqlQuery] = useState('query GetTodo {\n  todo(id: 1) {\n    id\n    title\n    completed\n  }\n}');
  const [graphqlVariables, setGraphqlVariables] = useState('{\n  "id": 1\n}');

  // Checks run against the response, saved with the request
  const [tests, setTests] = useState([]);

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
  const [loadedCollectionId, setLoadedCollectionId] = useState(null); // saved request open in the editor

  // UI Tabs
  const [activeReqTab, setActiveReqTab] = useState('headers'); // 'params', 'auth', 'headers', 'body', 'tests'
  const [activeResTab, setActiveResTab] = useState('body'); // 'body', 'headers', 'tests'

  // Response & Loading States
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [testResults, setTestResults] = useState([]);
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
  const [pendingQuery, setPendingQuery] = useState(null); // { payload, operations } awaiting confirmation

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

  // Uploaded files outlive the history entries that used them, so clean up once per visit
  useEffect(() => {
    pruneFiles([...history, ...collections]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const addToHistory = (request) => {
    const newItem = {
      ...request,
      id: Date.now().toString(),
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
    setImportWarnings([]);
    setShowRunner(false);
    setLoadedCollectionId(collections.some(saved => saved.id === item.id) ? item.id : null);
    setTests(Array.isArray(item.tests) ? item.tests : []);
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
    setAuth({ ...EMPTY_AUTH, ...item.auth });
    setFormData(item.formData?.length ? item.formData : [EMPTY_FORM_ROW]);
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

  const importCurlRequest = ({ request, warnings }) => {
    loadRequest(request);
    setImportWarnings(warnings);
    setActiveReqTab(request.bodyType === 'none' || !BODY_METHODS.includes(request.method) ? 'headers' : 'body');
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
    const params = parseQueryParams(urlStr);
    if (params.length > 0) {
      setQueryParams(params);
    }
  };

  const updateUrlWithParams = (paramsList) => {
    setUrl(buildUrlWithParams(url, paramsList));
  };

  // Header & Param handlers
  const handleHeaderChange = (index, field, value) => {
    const newHeaders = headers.map((row, i) => (i === index ? { ...row, [field]: value } : row));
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
    const newParams = queryParams.map((row, i) => (i === index ? { ...row, [field]: value } : row));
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
  const saveRequestToCollection = (name, request) => {
    const newItem = {
      ...request,
      id: Date.now().toString(),
      name,
      timestamp: new Date().toLocaleTimeString()
    };
    const updatedCollections = [newItem, ...collections];
    setCollections(updatedCollections);
    localStorage.setItem('webpostman_collections', JSON.stringify(updatedCollections));
    setLoadedCollectionId(newItem.id);
  };

  const updateRequestInCollection = (id, request) => {
    const updatedCollections = collections.map(item => (item.id === id ? { ...item, ...request } : item));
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

  // Everything that is sent, and saved to history and collections
  const currentRequestState = {
    method,
    url,
    headers,
    queryParams,
    requestBody,
    bodyType,
    formData,
    auth,
    graphqlQuery,
    graphqlVariables,
    tests
  };

  // Collection Runner
  const runner = useCollectionRunner({
    send: (request, signal) => sendRequest(request, { resolveEnvVars, proxyEnabled, signal }),
    resolveEnvVars
  });
  const [showRunner, setShowRunner] = useState(false);

  // Collections list the newest first. Run the oldest first, in the order they were saved.
  const runCollection = (requests) => {
    setShowRunner(true);
    runner.run([...requests].reverse());
  };

  const runCollectionAgain = () => {
    const ids = new Set(runner.report.results.map(r => r.request.id));
    runCollection(collections.filter(item => ids.has(item.id)));
  };

  // Execute API Request
  const handleSendRequest = async () => {
    setIsLoading(true);
    setError(null);
    setResponse(null);

    try {
      const data = await sendRequest(currentRequestState, { resolveEnvVars, proxyEnabled });
      setTestResults(runResponseTests(tests, data, resolveEnvVars));
      setResponse(data);
      addToHistory(currentRequestState);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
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

  // Send a prepared query to the proxy server
  const executeQuery = async (payload) => {
    setPendingQuery(null);
    setDbQueryLoading(true);
    setDbQueryError(null);
    setDbQueryResult(null);

    try {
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

  // Run Custom Database Query console. A destructive query waits in
  // pendingQuery until it is confirmed, then runs exactly as it was shown.
  const handleRunQuery = () => {
    let query;
    if (dbProvider === 'mongodb') {
      let filter;
      try {
        filter = JSON.parse(resolveEnvVars(mongoQuery.filter) || '{}');
      } catch {
        setDbQueryResult(null);
        setDbQueryError('Invalid JSON filter formatting in MongoDB Query inputs.');
        return;
      }
      query = {
        collection: resolveEnvVars(mongoQuery.collection),
        action: mongoQuery.action,
        filter,
        limit: parseInt(mongoQuery.limit) || 10
      };
    } else {
      query = resolveEnvVars(dbQueryString);
    }

    const payload = {
      provider: dbProvider,
      connectionString: resolveEnvVars(dbConnectionString),
      query
    };
    if (dbProvider === 'firestore') {
      payload.firebaseConfig = firebaseConfig;
    }

    const operations = findDestructiveOperations(dbProvider, query);
    if (operations.length > 0) {
      setPendingQuery({ payload, operations });
    } else {
      executeQuery(payload);
    }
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
            updateRequestInCollection={updateRequestInCollection}
            loadedCollectionId={loadedCollectionId}
            runCollection={runCollection}
            runReport={runner.report}
            showRunReport={showRunner ? null : () => setShowRunner(true)}
            deleteRequestFromCollection={deleteRequestFromCollection}
            currentRequestState={currentRequestState}
            importData={importData}
            exportData={exportData}
          />

          {/* Work Area */}
          {showRunner && runner.report ? <CollectionRunner
            report={runner.report}
            onRunAgain={runCollectionAgain}
            onStop={runner.stop}
            onClose={runner.close}
            onOpenRequest={(request) => loadRequest(collections.find(item => item.id === request.id) || request)}
          /> : <ApiTester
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
            formData={formData}
            setFormData={setFormData}
            auth={auth}
            setAuth={setAuth}
            importCurlRequest={importCurlRequest}
            importWarnings={importWarnings}
            setImportWarnings={setImportWarnings}
            currentRequestState={currentRequestState}
            graphqlQuery={graphqlQuery}
            setGraphqlQuery={setGraphqlQuery}
            graphqlVariables={graphqlVariables}
            setGraphqlVariables={setGraphqlVariables}
            tests={tests}
            setTests={setTests}
            testResults={testResults}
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
          />}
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

      {pendingQuery && (
        <ConfirmQueryDialog
          operations={pendingQuery.operations}
          query={pendingQuery.payload.query}
          onConfirm={() => executeQuery(pendingQuery.payload)}
          onCancel={() => setPendingQuery(null)}
        />
      )}
    </div>
  );
}

export default App;
