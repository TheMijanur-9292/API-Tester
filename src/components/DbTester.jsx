import { useState } from 'react';
import { CircleAlert, LoaderCircle } from 'lucide-react';
import Tabs from './ui/Tabs';
import CopyButton from './ui/CopyButton';

const DB_PROVIDERS = [
  { id: 'mongodb', name: 'MongoDB Atlas', type: 'Document', placeholder: 'mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/<dbname>?retryWrites=true&w=majority' },
  { id: 'supabase', name: 'Supabase', type: 'PostgreSQL', placeholder: 'postgresql://postgres:<password>@db.xxxxx.supabase.co:5432/postgres' },
  { id: 'neon', name: 'Neon', type: 'PostgreSQL', placeholder: 'postgresql://<username>:<password>@ep-xxxxx.us-east-2.aws.neon.tech/<dbname>?sslmode=require' },
  { id: 'postgres', name: 'PostgreSQL', type: 'SQL', placeholder: 'postgres://<username>:<password>@<host>:<port>/<dbname>' },
  { id: 'upstash', name: 'Upstash Redis', type: 'Key-value', placeholder: 'redis://default:<password>@xxxxx.upstash.io:32731' },
  { id: 'redis', name: 'Redis', type: 'Key-value', placeholder: 'redis://:<password>@<host>:<port>' },
  { id: 'planetscale', name: 'PlanetScale / MySQL', type: 'SQL', placeholder: 'mysql://<username>:<password>@xxxxx.us-east-1.psdb.cloud/<dbname>?ssl={"rejectUnauthorized":true}' },
  { id: 'firestore', name: 'Firebase Firestore', type: 'Document', placeholder: '' }
];

const SQL_TABLES = "SELECT * FROM information_schema.tables WHERE table_schema = 'public' LIMIT 5;";
const QUERY_TEMPLATES = {
  postgres: SQL_TABLES,
  supabase: SQL_TABLES,
  neon: SQL_TABLES,
  planetscale: 'SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() LIMIT 5;',
  redis: 'KEYS *',
  upstash: 'KEYS *'
};

function ServerDetails({ meta = {} }) {
  const lists = [
    ['Databases', meta.databases],
    ['Tables', meta.tables],
    ['Collections', meta.collections]
  ].filter(([, names]) => names);

  if (!meta.version && meta.keysCount === undefined && lists.length === 0) {
    return <p className="field-hint">The server did not share any details.</p>;
  }

  return (
    <div className="box">
      <dl className="data-list">
        {meta.version && (
          <div>
            <dt>Version</dt>
            <dd className="mono">{meta.version}</dd>
          </div>
        )}
        {meta.keysCount !== undefined && (
          <div>
            <dt>Keys</dt>
            <dd className="mono">{meta.keysCount}</dd>
          </div>
        )}
        {lists.map(([label, names]) => (
          <div key={label}>
            <dt>{label} ({names.length})</dt>
            <dd className="names">
              {names.length ? names.map((name, i) => <span key={i}>{name}</span>) : 'None'}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function QueryResult({ result }) {
  const isEmpty = Array.isArray(result) && result.length === 0;
  const text = JSON.stringify(result, null, 2);

  return (
    <div className="box">
      <div className="pane-head">
        <h3 className="pane-title">
          Result
          {Array.isArray(result) && (
            <span className="tab-count">{result.length} {result.length === 1 ? 'row' : 'rows'}</span>
          )}
        </h3>
        <CopyButton text={text} />
      </div>
      {isEmpty ? <div className="empty">No rows returned.</div> : <pre className="code output">{text}</pre>}
    </div>
  );
}

function DbTester({
  dbProvider,
  setDbProvider,
  dbConnectionString,
  setDbConnectionString,
  firebaseConfig,
  setFirebaseConfig,
  dbLoading,
  dbResponse,
  dbError,
  setDbError,
  setDbResponse,
  handleTestDatabase,
  dbQueryString,
  setDbQueryString,
  mongoQuery,
  setMongoQuery,
  dbQueryResult,
  dbQueryLoading,
  dbQueryError,
  handleRunQuery
}) {
  const currentProvider = DB_PROVIDERS.find(p => p.id === dbProvider) || DB_PROVIDERS[0];
  const [activeTab, setActiveTab] = useState('details'); // 'details' | 'query'

  const isRedis = dbProvider === 'redis' || dbProvider === 'upstash';
  const queryIsEmpty = dbProvider === 'mongodb' ? !mongoQuery.collection : !dbQueryString;

  // Start the editor with an example that works on the chosen provider
  const loadQueryTemplate = (provider) => {
    if (provider === 'mongodb') {
      setMongoQuery({ collection: 'users', action: 'find', filter: '{\n  \n}', limit: 10 });
    } else {
      setDbQueryString(QUERY_TEMPLATES[provider] || '');
    }
  };

  const selectProvider = (provider) => {
    if (provider === dbProvider) return;
    setDbProvider(provider);
    setDbError(null);
    setDbResponse(null);
    setActiveTab('details');
    loadQueryTemplate(provider);
    if (provider !== 'firestore') setDbConnectionString('');
  };

  const openTab = (tab) => {
    setActiveTab(tab);
    if (tab === 'query' && queryIsEmpty) loadQueryTemplate(dbProvider);
  };

  return (
    <div className="workspace">
      <aside className="sidebar db-sidebar" aria-label="Databases">
        <ul className="sidebar-list" style={{ paddingTop: 8 }}>
          {DB_PROVIDERS.map((provider) => (
            <li key={provider.id} className={`row ${dbProvider === provider.id ? 'is-active' : ''}`}>
              <button
                type="button"
                className="row-main"
                onClick={() => selectProvider(provider.id)}
                aria-current={dbProvider === provider.id}
              >
                <span className="row-text">
                  <span className="row-title">{provider.name}</span>
                  <span className="row-sub">{provider.type}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <main className="db-page">
        <div className="db-column">
          <h2 className="page-title">{currentProvider.name}</h2>

          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!dbLoading) handleTestDatabase();
            }}
          >
            {dbProvider === 'firestore' ? (
              <>
                <label className="field">
                  <span className="field-label">Project ID</span>
                  <input
                    type="text"
                    value={firebaseConfig.projectId}
                    onChange={(e) => setFirebaseConfig({ ...firebaseConfig, projectId: e.target.value })}
                    placeholder="my-firebase-project-123"
                    className="input mono"
                    spellCheck={false}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Web API key</span>
                  <input
                    type="password"
                    value={firebaseConfig.apiKey}
                    onChange={(e) => setFirebaseConfig({ ...firebaseConfig, apiKey: e.target.value })}
                    placeholder="AIzaSy..."
                    className="input mono"
                    autoComplete="off"
                  />
                </label>
              </>
            ) : (
              <label className="field">
                <span className="field-label">Connection string</span>
                <textarea
                  value={dbConnectionString}
                  onChange={(e) => setDbConnectionString(e.target.value)}
                  placeholder={currentProvider.placeholder}
                  rows={2}
                  className="input mono"
                  spellCheck={false}
                />
                <span className="field-hint">
                  You can use environment variables, such as <code>{'{{db_url}}'}</code>.
                </span>
              </label>
            )}
            <div className="actions">
              <button type="submit" disabled={dbLoading} className="btn btn-primary">
                {dbLoading && <LoaderCircle className="spin" />}
                {dbLoading ? 'Connecting' : 'Test connection'}
              </button>
              {dbResponse && !dbLoading && (
                <span className="stats" role="status">
                  <span className="status is-good">Connected</span>
                  <span>{dbResponse.time} ms</span>
                </span>
              )}
            </div>
          </form>

          {dbError && (
            <div className="notice notice-danger" role="alert">
              <CircleAlert />
              <div>
                <strong>Connection failed</strong>
                {dbError.error}
                {dbError.suggestion && <p style={{ marginTop: 6 }}>{dbError.suggestion}</p>}
              </div>
            </div>
          )}

          {dbResponse && !dbLoading && !dbError && (
            <div>
              <div style={{ borderBottom: '1px solid var(--line)', marginBottom: 16 }}>
                <Tabs
                  label="Database"
                  items={[{ id: 'details', label: 'Details' }, { id: 'query', label: 'Query' }]}
                  value={activeTab}
                  onChange={openTab}
                />
              </div>

              {activeTab === 'details' && <ServerDetails meta={dbResponse.meta} />}

              {activeTab === 'query' && (
                <div className="stack">
                  {dbProvider === 'mongodb' ? (
                    <>
                      <div className="field-row">
                        <label className="field" style={{ flex: 1 }}>
                          <span className="field-label">Collection</span>
                          <input
                            type="text"
                            value={mongoQuery.collection}
                            onChange={(e) => setMongoQuery({ ...mongoQuery, collection: e.target.value })}
                            placeholder="users"
                            className="input mono"
                            spellCheck={false}
                          />
                        </label>
                        <label className="field">
                          <span className="field-label">Action</span>
                          <select
                            value={mongoQuery.action}
                            onChange={(e) => setMongoQuery({ ...mongoQuery, action: e.target.value })}
                            className="input"
                          >
                            <option value="find">Find</option>
                            <option value="insert">Insert one</option>
                            <option value="delete">Delete many</option>
                          </select>
                        </label>
                        <label className="field" style={{ width: 84 }}>
                          <span className="field-label">Limit</span>
                          <input
                            type="number"
                            value={mongoQuery.limit}
                            onChange={(e) => setMongoQuery({ ...mongoQuery, limit: e.target.value })}
                            placeholder="10"
                            className="input"
                          />
                        </label>
                      </div>
                      <label className="field">
                        <span className="field-label">
                          {mongoQuery.action === 'insert' ? 'Document (JSON)' : 'Filter (JSON)'}
                        </span>
                        <textarea
                          value={mongoQuery.filter}
                          onChange={(e) => setMongoQuery({ ...mongoQuery, filter: e.target.value })}
                          rows={4}
                          className="input mono"
                          spellCheck={false}
                        />
                      </label>
                    </>
                  ) : (
                    <label className="field">
                      <span className="field-label">
                        {isRedis ? 'Command' : dbProvider === 'firestore' ? 'Collection path' : 'SQL'}
                      </span>
                      <textarea
                        value={dbQueryString}
                        onChange={(e) => setDbQueryString(e.target.value)}
                        placeholder={
                          isRedis ? 'GET mykey' : dbProvider === 'firestore' ? 'users' : 'SELECT * FROM users LIMIT 10;'
                        }
                        rows={dbProvider === 'firestore' ? 1 : 4}
                        className="input mono"
                        spellCheck={false}
                      />
                    </label>
                  )}

                  <div className="actions">
                    <button type="button" onClick={handleRunQuery} disabled={dbQueryLoading} className="btn btn-primary">
                      {dbQueryLoading && <LoaderCircle className="spin" />}
                      {dbQueryLoading ? 'Running' : 'Run query'}
                    </button>
                  </div>

                  {dbQueryError && (
                    <div className="notice notice-danger" role="alert">
                      <CircleAlert />
                      <div>
                        <strong>Query failed</strong>
                        {dbQueryError}
                      </div>
                    </div>
                  )}

                  {dbQueryResult && <QueryResult result={dbQueryResult} />}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default DbTester;
