import React, { useState } from 'react';
import { Database, Info, Loader2, Wifi, WifiOff, AlertCircle, Server, Terminal, Play, Check, Copy } from 'lucide-react';

const DB_PROVIDERS = [
  { id: 'mongodb', name: 'MongoDB Atlas', type: 'NoSQL', color: '#13aa52', placeholder: 'mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/<dbname>?retryWrites=true&w=majority' },
  { id: 'supabase', name: 'Supabase', type: 'SQL (PostgreSql)', color: '#3ecf8e', placeholder: 'postgresql://postgres:<password>@db.xxxxx.supabase.co:5432/postgres' },
  { id: 'neon', name: 'Neon DB', type: 'SQL (PostgreSql)', color: '#00e599', placeholder: 'postgresql://<username>:<password>@ep-xxxxx.us-east-2.aws.neon.tech/<dbname>?sslmode=require' },
  { id: 'postgres', name: 'PostgreSQL (General)', type: 'SQL', color: '#336791', placeholder: 'postgres://<username>:<password>@<host>:<port>/<dbname>' },
  { id: 'upstash', name: 'Upstash Redis', type: 'Key-Value', color: '#00e599', placeholder: 'redis://default:<password>@xxxxx.upstash.io:32731' },
  { id: 'redis', name: 'Redis (General)', type: 'Key-Value', color: '#d82c20', placeholder: 'redis://:<password>@<host>:<port>' },
  { id: 'planetscale', name: 'PlanetScale / MySQL', type: 'SQL', color: '#0080FF', placeholder: 'mysql://<username>:<password>@xxxxx.us-east-1.psdb.cloud/<dbname>?ssl={"rejectUnauthorized":true}' },
  { id: 'firestore', name: 'Firebase / Firestore', type: 'NoSQL Document', color: '#f58220', placeholder: '' }
];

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
  const [showConsole, setShowConsole] = useState(false);
  const [copied, setCopied] = useState(false);

  // Set default query templates based on provider
  const loadQueryTemplate = () => {
    if (dbProvider === 'postgres' || dbProvider === 'supabase' || dbProvider === 'neon') {
      setDbQueryString('SELECT * FROM information_schema.tables WHERE table_schema = \'public\' LIMIT 5;');
    } else if (dbProvider === 'mysql' || dbProvider === 'planetscale') {
      setDbQueryString('SELECT table_name FROM information_schema.tables WHERE table_schema = DATABASE() LIMIT 5;');
    } else if (dbProvider === 'redis' || dbProvider === 'upstash') {
      setDbQueryString('KEYS *');
    } else if (dbProvider === 'firestore' || dbProvider === 'firebase') {
      setDbQueryString('');
    } else if (dbProvider === 'mongodb') {
      setMongoQuery({ collection: 'users', action: 'find', filter: '{\n  \n}', limit: 10 });
    }
  };

  const triggerCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="workspace-layout db-tester-layout">
      {/* DB Selection Sidebar */}
      <aside className="sidebar db-sidebar">
        <div className="sidebar-header">
          <div className="sidebar-title">
            <Database style={{ width: '1rem', height: '1rem', color: '#10B981' }} />
            <span>Cloud Providers</span>
          </div>
        </div>
        <div className="sidebar-content db-providers-list">
          {DB_PROVIDERS.map((provider) => (
            <button
              key={provider.id}
              onClick={() => {
                setDbProvider(provider.id);
                setDbError(null);
                setDbResponse(null);
                setShowConsole(false);
                if (provider.id !== 'firestore') {
                  setDbConnectionString('');
                }
              }}
              className={`provider-item ${dbProvider === provider.id ? 'active' : ''}`}
              style={{ borderLeft: `3px solid ${provider.color}` }}
            >
              <div className="provider-info">
                <span className="provider-name">{provider.name}</span>
                <span className="provider-type">{provider.type}</span>
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* DB Workspace */}
      <main className="main-workspace space-y-6">
        {/* DB Config Panel */}
        <div className="glass-panel db-config-panel">
          <div className="db-title-section">
            <Database style={{ width: '1.4rem', height: '1.4rem', color: currentProvider.color }} />
            <div>
              <h2 className="db-section-title">
                Test connection for {currentProvider.name}
              </h2>
              <p className="db-section-subtitle">
                Verify connection parameters, credentials, host lookup, and SSL settings.
              </p>
            </div>
          </div>

          {dbProvider === 'firestore' ? (
            <div className="firestore-inputs space-y-4">
              <div className="form-group">
                <label className="input-label">Project ID</label>
                <input
                  type="text"
                  value={firebaseConfig.projectId}
                  onChange={(e) => setFirebaseConfig({ ...firebaseConfig, projectId: e.target.value })}
                  placeholder="e.g. my-firebase-project-123"
                  className="input-field mono-font"
                  style={{ padding: '0.55rem 0.85rem' }}
                />
              </div>
              <div className="form-group">
                <label className="input-label">Web API Key</label>
                <input
                  type="password"
                  value={firebaseConfig.apiKey}
                  onChange={(e) => setFirebaseConfig({ ...firebaseConfig, apiKey: e.target.value })}
                  placeholder="AIzaSy..."
                  className="input-field mono-font"
                  style={{ padding: '0.55rem 0.85rem' }}
                />
              </div>
            </div>
          ) : (
            <div className="form-group">
              <label className="input-label">Connection URI / String</label>
              <textarea
                value={dbConnectionString}
                onChange={(e) => setDbConnectionString(e.target.value)}
                placeholder={currentProvider.placeholder}
                rows={2}
                className="input-field mono-font db-conn-textarea"
              />
              <div className="db-tip">
                <Info style={{ width: '0.85rem', height: '0.85rem', color: '#10B981', flexShrink: 0 }} />
                <span>
                  Replace <code>&lt;username&gt;</code> and <code>&lt;password&gt;</code> with your credentials. Environment variables are resolved.
                </span>
              </div>
            </div>
          )}

          <div className="flex justify-end mt-4" style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem', gap: '0.5rem' }}>
            <button
              onClick={handleTestDatabase}
              disabled={dbLoading}
              className="btn-send btn-test-db"
              style={{ backgroundColor: currentProvider.color }}
            >
              {dbLoading ? (
                <>
                  <Loader2 style={{ width: '0.9rem', height: '0.9rem', animation: 'spin 1s linear infinite' }} />
                  Testing...
                </>
              ) : (
                <>
                  <Wifi style={{ width: '0.9rem', height: '0.9rem' }} />
                  Ping Server
                </>
              )}
            </button>
          </div>
        </div>

        {/* Diagnostics & Query Console Panel */}
        <div className="glass-panel db-results-panel">
          <div className="response-header">
            <span style={{ fontSize: '0.725rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8' }}>
              Diagnostics & Command Runner
            </span>

            {dbResponse && (
              <div className="flex items-center" style={{ gap: '0.75rem', display: 'flex' }}>
                <span className="status-indicator status-success" style={{ fontSize: '10px' }}>
                  CONNECTED ({dbResponse.time} ms)
                </span>
                <button
                  onClick={() => {
                    setShowConsole(!showConsole);
                    loadQueryTemplate();
                  }}
                  className="btn-add-collection-toggle"
                  style={{ padding: '0.2rem 0.5rem', fontSize: '10px' }}
                >
                  <Terminal style={{ width: '0.75rem', height: '0.75rem', marginRight: '0.2rem' }} />
                  {showConsole ? 'Show Meta Info' : 'Open Query Console'}
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 flex flex-col" style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '1.15rem' }}>
            {dbError && (
              <div className="error-state db-error-state">
                <WifiOff style={{ width: '2.5rem', height: '2.5rem', color: '#ef4444', marginBottom: '0.75rem' }} />
                <h4 className="error-title">Connection Failed</h4>
                <p className="error-message">{dbError.error}</p>

                {dbError.suggestion && (
                  <div className="db-suggestion-card">
                    <AlertCircle className="suggestion-icon" />
                    <div>
                      <div className="suggestion-title">Troubleshooting Suggestion:</div>
                      <div className="suggestion-text">{dbError.suggestion}</div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {dbLoading && (
              <div className="loader-container">
                <Loader2 style={{ width: '2rem', height: '2rem', color: currentProvider.color, animation: 'spin 1s linear infinite' }} />
                <span className="loading-text">Trying to establish connection...</span>
              </div>
            )}

            {!dbResponse && !dbError && !dbLoading && (
              <div className="empty-state">
                <div className="empty-icon-wrap">
                  <Server style={{ width: '2rem', height: '2rem', color: '#475569' }} />
                </div>
                <div>
                  <h4 style={{ fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>Console Offline</h4>
                  <p style={{ fontSize: '0.725rem', color: '#475569', marginTop: '0.25rem' }}>
                    Connect to a provider using credentials to open the query command line.
                  </p>
                </div>
              </div>
            )}

            {dbResponse && !dbLoading && !dbError && !showConsole && (
              <div className="db-success-state space-y-4">
                <div className="success-header-wrap">
                  <div className="success-icon-wrap" style={{ borderColor: 'rgba(16, 185, 129, 0.3)' }}>
                    <Wifi style={{ width: '2rem', height: '2rem', color: '#10b981' }} />
                  </div>
                  <div>
                    <h3 className="success-title">Connected Successfully!</h3>
                    <p className="success-message">
                      WebPostman successfully established a connection with your <strong>{currentProvider.name}</strong> database.
                    </p>
                  </div>
                </div>

                <div className="success-meta-details mono-font">
                  <div>Provider: {dbProvider}</div>
                  <div>Ping Latency: {dbResponse.time} ms</div>
                  <div>Connection State: VERIFIED</div>
                </div>

                {/* Advanced Database Metadata diagnostics */}
                {dbResponse.meta && Object.keys(dbResponse.meta).length > 0 && (
                  <div className="db-metadata-panel">
                    <h4 className="metadata-title">Server Schema Diagnostics</h4>
                    <div className="metadata-grid">
                      {dbResponse.meta.version && (
                        <div className="metadata-item-row">
                          <span className="metadata-label">Engine Version:</span>
                          <span className="metadata-value mono-font">{dbResponse.meta.version}</span>
                        </div>
                      )}
                      {dbResponse.meta.keysCount !== undefined && (
                        <div className="metadata-item-row">
                          <span className="metadata-label">Databases key count:</span>
                          <span className="metadata-value mono-font">{dbResponse.meta.keysCount} keys</span>
                        </div>
                      )}
                      {dbResponse.meta.databases && (
                        <div className="metadata-item-row flex-col">
                          <span className="metadata-label">Available Databases ({dbResponse.meta.databases.length}):</span>
                          <div className="metadata-list mt-1">
                            {dbResponse.meta.databases.map((db, i) => (
                              <span key={i} className="metadata-tag mono-font">{db}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {dbResponse.meta.tables && (
                        <div className="metadata-item-row flex-col">
                          <span className="metadata-label">Tables detected ({dbResponse.meta.tables.length}):</span>
                          <div className="metadata-list mt-1">
                            {dbResponse.meta.tables.map((t, i) => (
                              <span key={i} className="metadata-tag mono-font">{t}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      {dbResponse.meta.collections && (
                        <div className="metadata-item-row flex-col">
                          <span className="metadata-label">Collections list ({dbResponse.meta.collections.length}):</span>
                          <div className="metadata-list mt-1">
                            {dbResponse.meta.collections.map((col, i) => (
                              <span key={i} className="metadata-tag mono-font">{col}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Interactive Query Runner Console */}
            {dbResponse && showConsole && (
              <div className="space-y-4" style={{ animation: 'slideUp 0.25s ease-out' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#F59E0B', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Terminal style={{ width: '0.9rem', height: '0.9rem' }} />
                  <span>Execute Database Commands</span>
                </div>

                {dbProvider === 'mongodb' ? (
                  <div className="space-y-3" style={{ background: '#0a0b10', padding: '0.85rem', borderRadius: '0.25rem', border: '1px solid #1e2030' }}>
                    <div className="flex flex-col md:flex-row gap-3" style={{ display: 'flex', gap: '0.75rem' }}>
                      <div className="form-group flex-1">
                        <label className="input-label" style={{ fontSize: '9px' }}>Collection Name</label>
                        <input
                          type="text"
                          value={mongoQuery.collection}
                          onChange={(e) => setMongoQuery({ ...mongoQuery, collection: e.target.value })}
                          placeholder="e.g. users"
                          className="input-field mono-font"
                          style={{ padding: '0.35rem 0.55rem', fontSize: '0.725rem' }}
                        />
                      </div>
                      <div className="form-group" style={{ width: '120px' }}>
                        <label className="input-label" style={{ fontSize: '9px' }}>Action</label>
                        <select
                          value={mongoQuery.action}
                          onChange={(e) => setMongoQuery({ ...mongoQuery, action: e.target.value })}
                          className="method-select w-full"
                          style={{ padding: '0.35rem', fontSize: '0.725rem', minWidth: '100%' }}
                        >
                          <option value="find">Find</option>
                          <option value="insert">InsertOne</option>
                          <option value="delete">DeleteMany</option>
                        </select>
                      </div>
                      <div className="form-group" style={{ width: '80px' }}>
                        <label className="input-label" style={{ fontSize: '9px' }}>Limit</label>
                        <input
                          type="number"
                          value={mongoQuery.limit}
                          onChange={(e) => setMongoQuery({ ...mongoQuery, limit: e.target.value })}
                          placeholder="10"
                          className="input-field w-full"
                          style={{ padding: '0.35rem', fontSize: '0.725rem' }}
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="input-label" style={{ fontSize: '9px' }}>Filter / Document JSON</label>
                      <textarea
                        value={mongoQuery.filter}
                        onChange={(e) => setMongoQuery({ ...mongoQuery, filter: e.target.value })}
                        rows={3}
                        className="input-field mono-font"
                        style={{ padding: '0.5rem', fontSize: '0.725rem' }}
                        placeholder="{\n  \n}"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="form-group">
                    <textarea
                      value={dbQueryString}
                      onChange={(e) => setDbQueryString(e.target.value)}
                      placeholder={
                        dbProvider === 'redis' || dbProvider === 'upstash'
                          ? 'E.g. GET mykey  (Or KEYS *, PING, DBSIZE)'
                          : dbProvider === 'firestore'
                            ? 'Collection path (e.g. users)'
                            : 'Enter SQL Query (e.g. SELECT * FROM users LIMIT 10;)'
                      }
                      rows={3}
                      className="input-field mono-font"
                      style={{ padding: '0.65rem 0.85rem', fontSize: '0.725rem' }}
                    />
                  </div>
                )}

                <div className="flex justify-end" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    onClick={handleRunQuery}
                    disabled={dbQueryLoading}
                    className="btn-send"
                    style={{ padding: '0.45rem 1.15rem', fontSize: '0.75rem' }}
                  >
                    {dbQueryLoading ? (
                      <>
                        <Loader2 style={{ width: '0.85rem', height: '0.85rem', animation: 'spin 1s linear infinite' }} />
                        Executing...
                      </>
                    ) : (
                      <>
                        <Play style={{ width: '0.85rem', height: '0.85rem' }} />
                        Execute Query
                      </>
                    )}
                  </button>
                </div>

                {/* Query Outputs Data Console */}
                <div className="space-y-2" style={{ borderTop: '1px solid #1e2030', paddingTop: '1rem' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>
                    Output Terminal
                  </span>

                  <div className="response-content-wrapper" style={{ minHeight: '180px', borderRadius: '0.25rem' }}>
                    <button
                      onClick={() => triggerCopy(JSON.stringify(dbQueryResult, null, 2))}
                      className="btn-copy"
                      style={{ padding: '0.35rem 0.65rem', fontSize: '0.7rem' }}
                    >
                      {copied ? 'Copied' : 'Copy'}
                    </button>

                    {dbQueryError && (
                      <div className="error-state" style={{ padding: '1rem', color: '#f87171' }}>
                        <span className="mono-font" style={{ fontSize: '0.725rem' }}>Error: {dbQueryError}</span>
                      </div>
                    )}

                    {dbQueryResult ? (
                      Array.isArray(dbQueryResult) && dbQueryResult.length === 0 ? (
                        <div style={{ color: '#64748b', fontSize: '0.725rem', fontFamily: 'monospace', padding: '0.5rem' }}>
                          Empty query result: (0 rows returned)
                        </div>
                      ) : (
                        <pre className="response-viewer mono-font" style={{ fontSize: '0.7rem', maxHeight: '250px' }}>
                          {JSON.stringify(dbQueryResult, null, 2)}
                        </pre>
                      )
                    ) : (
                      !dbQueryLoading && !dbQueryError && (
                        <div style={{ color: '#475569', fontSize: '0.725rem', fontFamily: 'monospace', padding: '0.5rem' }}>
                          Output terminal ready. Awaiting command execution...
                        </div>
                      )
                    )}

                    {dbQueryLoading && (
                      <div className="loader-container" style={{ padding: '2rem 0' }}>
                        <Loader2 style={{ width: '1.5rem', height: '1.5rem', color: '#10B981', animation: 'spin 1s linear infinite' }} />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default DbTester;
