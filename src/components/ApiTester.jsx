import React, { useState } from 'react';
import { Send, Loader2, Copy, Check, ShieldAlert, Code, Terminal, X } from 'lucide-react';
import AuthForm from './AuthForm';
import CurlImport from './CurlImport';
import FormDataTable from './FormDataTable';
import KeyValueTable from './KeyValueTable';
import { AUTH_TYPES } from '../utils/auth';
import TestsEditor from './TestsEditor';
import TestResults from './TestResults';
import { parseGraphqlVariables } from '../utils/graphql';
import { looksLikeCurl, parseCurl } from '../utils/curl';
import { generateSnippets } from '../utils/snippets';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];

// Simple Collapsible JSON Tree Node explorer
function JsonTreeNode({ data, label, depth = 0 }) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (data === null) {
    return (
      <div style={{ paddingLeft: `${depth * 14}px`, fontSize: '0.725rem', paddingVertical: '0.1rem' }}>
        <span style={{ color: '#10B981' }}>{label}:</span> <span style={{ color: '#94a3b8' }}>null</span>
      </div>
    );
  }

  if (typeof data !== 'object') {
    let valColor = '#F59E0B'; // Number/string amber color
    if (typeof data === 'boolean') valColor = '#f472b6'; // pink
    if (typeof data === 'number') valColor = '#34d399'; // emerald

    return (
      <div style={{ paddingLeft: `${depth * 14}px`, fontSize: '0.725rem', display: 'flex', gap: '0.25rem' }}>
        <span style={{ color: '#10B981' }}>{label}:</span>
        <span style={{ color: valColor }}>{JSON.stringify(data)}</span>
      </div>
    );
  }

  const isArray = Array.isArray(data);
  const keys = Object.keys(data);

  return (
    <div style={{ paddingLeft: `${depth * 12}px`, fontSize: '0.725rem' }}>
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="cursor-pointer"
        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#F59E0B', padding: '0.1rem 0' }}
      >
        <span>{isExpanded ? '▼' : '▶'}</span>
        <strong>{label}</strong>
        <span style={{ color: '#475569' }}>
          {isArray ? `[${keys.length}]` : `{${keys.length}}`}
        </span>
      </div>
      {isExpanded && (
        <div style={{ borderLeft: '1px solid #1e2030', marginLeft: '6px', paddingLeft: '4px' }}>
          {keys.map((k) => (
            <JsonTreeNode key={k} label={k} data={data[k]} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}

function ApiTester({
  method,
  setMethod,
  url,
  setUrl,
  headers,
  handleHeaderChange,
  addHeaderRow,
  removeHeaderRow,
  queryParams,
  handleParamChange,
  addParamRow,
  removeParamRow,
  requestBody,
  setRequestBody,
  bodyType,
  setBodyType,
  formData,
  setFormData,
  auth,
  setAuth,
  importCurlRequest,
  importWarnings,
  setImportWarnings,
  currentRequestState,
  graphqlQuery,
  setGraphqlQuery,
  graphqlVariables,
  setGraphqlVariables,
  tests,
  setTests,
  testResults,
  activeReqTab,
  setActiveReqTab,
  activeResTab,
  setActiveResTab,
  isLoading,
  response,
  error,
  handleSendRequest,
  parseUrlParams,
  resolveEnvVars
}) {
  const [copied, setCopied] = useState(false);
  const [showCodeSnippets, setShowCodeSnippets] = useState(false);
  const [snippetTab, setSnippetTab] = useState('fetch'); // 'fetch' | 'axios' | 'python' | 'curl'
  const [jsonExplorerActive, setJsonExplorerActive] = useState(false);
  const [previewTab, setPreviewTab] = useState('raw'); // 'raw' | 'preview'

  const [curlText, setCurlText] = useState(null); // text in the cURL import window, null when closed

  const handleCurlImport = (result) => {
    importCurlRequest(result);
    setCurlText(null);
  };

  const handleUrlPaste = (e) => {
    const text = e.clipboardData.getData('text');
    if (!looksLikeCurl(text)) return;
    e.preventDefault();
    try {
      handleCurlImport(parseCurl(text));
    } catch {
      setCurlText(text); // the import window shows what is wrong
    }
  };

  const triggerCopy = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Variables are checked after {{placeholders}} are filled in, as they are on send
  const { error: parseError } = parseGraphqlVariables(resolveEnvVars(graphqlVariables));
  const variablesError = bodyType === 'graphql' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? parseError : null;

  let snippet = '';
  let snippetError = null;
  if (showCodeSnippets) {
    try {
      snippet = generateSnippets(currentRequestState, resolveEnvVars)[snippetTab];
    } catch (err) {
      snippetError = err.message;
    }
  }

  return (
    <main className="main-workspace space-y-6">
      {/* Request Bar */}
      <div className="glass-panel request-bar">
        <select
          value={method}
          onChange={(e) => setMethod(e.target.value)}
          className="method-select"
        >
          {HTTP_METHODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>

        <input
          type="text"
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            parseUrlParams(e.target.value);
          }}
          onPaste={handleUrlPaste}
          placeholder="Enter request URL or paste a cURL command"
          className="url-input input-field mono-font"
        />

        <button
          onClick={() => setCurlText('')}
          className="btn-toggle-proxy"
          style={{ padding: '0.55rem 0.85rem' }}
          title="Fill in the request from a cURL command"
        >
          <Terminal style={{ width: '0.9rem', height: '0.9rem' }} />
          <span>Import cURL</span>
        </button>

        {/* Code Snippets Button */}
        <button
          onClick={() => setShowCodeSnippets(!showCodeSnippets)}
          className={`btn-toggle-proxy ${showCodeSnippets ? 'enabled' : ''}`}
          style={{ padding: '0.55rem 0.85rem' }}
          title="Toggle request code snippets drawer"
        >
          <Code style={{ width: '0.9rem', height: '0.9rem' }} />
          <span>Snippets</span>
        </button>

        <button
          onClick={handleSendRequest}
          disabled={isLoading}
          className="btn-send"
        >
          {isLoading ? (
            <>
              <Loader2 style={{ width: '1rem', height: '1rem', animation: 'spin 1s linear infinite' }} />
              Sending...
            </>
          ) : (
            <>
              <Send style={{ width: '1rem', height: '1rem' }} />
              Send
            </>
          )}
        </button>
      </div>

      {curlText !== null && (
        <CurlImport initialText={curlText} onImport={handleCurlImport} onClose={() => setCurlText(null)} />
      )}

      {importWarnings.length > 0 && (
        <div className="glass-panel import-warnings" role="status">
          <div>
            <strong>Imported, but check this before sending:</strong>
            <ul>
              {importWarnings.map((warning, i) => <li key={i}>{warning}</li>)}
            </ul>
          </div>
          <button type="button" onClick={() => setImportWarnings([])} className="btn-remove-row" aria-label="Dismiss">
            <X style={{ width: '1rem', height: '1rem' }} />
          </button>
        </div>
      )}

      {/* Code Snippets Drawer */}
      {showCodeSnippets && (
        <div className="glass-panel space-y-3" style={{ padding: '1rem', border: '1px dashed rgba(16, 185, 129, 0.3)' }}>
          <div className="flex justify-between items-center" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.725rem', fontWeight: 700, textTransform: 'uppercase', color: '#10B981' }}>
              Request Snippets Generator
            </span>
            <div className="sidebar-tabs" style={{ margin: 0, padding: '0.15rem' }}>
              {['fetch', 'axios', 'python', 'curl'].map((tab) => (
                <button
                  key={tab}
                  onClick={() => setSnippetTab(tab)}
                  className={`sidebar-tab-btn ${snippetTab === tab ? 'active' : ''}`}
                  style={{ padding: '0.2rem 0.5rem', fontSize: '0.65rem' }}
                >
                  {tab.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div style={{ position: 'relative' }}>
            <pre
              className="response-viewer mono-font"
              style={{ background: '#090a0f', padding: '0.75rem', maxHeight: '180px', fontSize: '0.65rem', overflowY: 'auto' }}
            >
              {snippetError || snippet}
            </pre>
            <button
              disabled={Boolean(snippetError)}
              onClick={() => triggerCopy(snippet)}
              className="btn-copy"
              style={{ top: '0.5rem', right: '0.5rem', padding: '0.35rem 0.6rem', fontSize: '0.65rem' }}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </div>
      )}

      {/* Request Configuration Card */}
      <div className="glass-panel">
        <div className="tabs-header">
          <button
            onClick={() => setActiveReqTab('headers')}
            className={`tab-btn ${activeReqTab === 'headers' ? 'active' : ''}`}
          >
            Headers ({headers.filter((h) => h.key).length})
          </button>
          <button
            onClick={() => setActiveReqTab('params')}
            className={`tab-btn ${activeReqTab === 'params' ? 'active' : ''}`}
          >
            Params ({queryParams.filter((q) => q.key).length})
          </button>
          <button
            onClick={() => setActiveReqTab('auth')}
            className={`tab-btn ${activeReqTab === 'auth' ? 'active' : ''}`}
          >
            Auth{auth.type !== 'none' && ` (${AUTH_TYPES.find((t) => t.value === auth.type)?.label})`}
          </button>
          {['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && (
            <button
              onClick={() => setActiveReqTab('body')}
              className={`tab-btn ${activeReqTab === 'body' ? 'active' : ''}`}
            >
              Body
            </button>
          )}
          <button
            onClick={() => setActiveReqTab('tests')}
            className={`tab-btn ${activeReqTab === 'tests' ? 'active' : ''}`}
          >
            Tests ({tests.filter((t) => t.active).length})
          </button>
        </div>

        <div className="tab-content">
          {/* Headers Tab */}
          {activeReqTab === 'headers' && (
            <div>
              <div style={{ fontSize: '11px', color: '#475569', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: '0.75rem' }}>
                Headers
              </div>
              <KeyValueTable
                rows={headers}
                onChange={handleHeaderChange}
                onAdd={addHeaderRow}
                onRemove={removeHeaderRow}
                placeholderKey="Header Key"
                placeholderValue="Value"
                buttonText="Add Header"
              />
            </div>
          )}

          {/* Params Tab */}
          {activeReqTab === 'params' && (
            <div>
              <div style={{ fontSize: '11px', color: '#475569', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: '0.75rem' }}>
                Query Parameters
              </div>
              <KeyValueTable
                rows={queryParams}
                onChange={handleParamChange}
                onAdd={addParamRow}
                onRemove={removeParamRow}
                placeholderKey="Parameter Key"
                placeholderValue="Value"
                buttonText="Add Parameter"
              />
            </div>
          )}

          {/* Auth Tab */}
          {activeReqTab === 'auth' && <AuthForm auth={auth} setAuth={setAuth} />}

          {/* Tests Tab */}
          {activeReqTab === 'tests' && <TestsEditor tests={tests} setTests={setTests} />}

          {/* Body Tab */}
          {activeReqTab === 'body' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && (
            <div className="space-y-4">
              <div className="body-format-bar" style={{ flexWrap: 'wrap' }}>
                <span style={{ fontSize: '11px', color: '#475569', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Format:</span>
                {['json', 'raw', 'form-data', 'graphql', 'none'].map((fmt) => (
                  <label key={fmt} className="radio-label">
                    <input
                      type="radio"
                      name="bodyType"
                      value={fmt}
                      checked={bodyType === fmt}
                      onChange={(e) => setBodyType(e.target.value)}
                    />
                    {fmt.toUpperCase()}
                  </label>
                ))}
              </div>

              {bodyType === 'graphql' ? (
                <div style={{ display: 'flex', flexDirection: 'row', gap: '1.5rem', flexWrap: 'wrap' }}>
                  <div style={{ flex: '1.5 1 0%', minWidth: '280px' }}>
                    <div style={{ fontSize: '10px', color: '#475569', marginBottom: '0.25rem', fontWeight: 600 }}>GraphQL Query</div>
                    <div className="body-textarea-container">
                      <textarea
                        value={graphqlQuery}
                        onChange={(e) => setGraphqlQuery(e.target.value)}
                        rows={8}
                        className="body-textarea mono-font"
                        placeholder="query { ... }"
                      />
                    </div>
                  </div>
                  <div style={{ flex: '1 1 0%', minWidth: '200px' }}>
                    <div style={{ fontSize: '10px', color: '#475569', marginBottom: '0.25rem', fontWeight: 600 }}>Variables (JSON)</div>
                    <div className="body-textarea-container">
                      <textarea
                        value={graphqlVariables}
                        onChange={(e) => setGraphqlVariables(e.target.value)}
                        rows={8}
                        className="body-textarea mono-font"
                        placeholder="{}"
                        aria-invalid={Boolean(variablesError)}
                      />
                    </div>
                    {variablesError && (
                      <div role="alert" style={{ fontSize: '0.7rem', color: '#f87171', marginTop: '0.35rem' }}>
                        {variablesError}
                      </div>
                    )}
                  </div>
                </div>
              ) : bodyType === 'form-data' ? (
                <FormDataTable rows={formData} setRows={setFormData} />
              ) : (
                bodyType !== 'none' && (
                  <div className="body-textarea-container">
                    <textarea
                      value={requestBody}
                      onChange={(e) => setRequestBody(e.target.value)}
                      rows={6}
                      className="body-textarea mono-font"
                      placeholder={bodyType === 'json' ? '{\n  "key": "value"\n}' : 'Enter request body here...'}
                    />
                  </div>
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* Response Container */}
      <div className="glass-panel response-container">
        <div className="response-header">
          <span style={{ fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#94a3b8' }}>Response</span>

          {response && (
            <div className="response-meta">
              <div className="meta-item">
                <span className="meta-label">Status:</span>
                <span className={`status-indicator ${response.status >= 200 && response.status < 300
                    ? 'status-success'
                    : response.status >= 300 && response.status < 400
                      ? 'status-redirect'
                      : 'status-error'
                  }`}>
                  {response.status} {response.statusText}
                </span>
              </div>

              <div className="meta-item">
                <span className="meta-label">Time:</span>
                <span style={{ color: '#F59E0B' }}>{response.time} ms</span>
              </div>

              <div className="meta-item">
                <span className="meta-label">Size:</span>
                <span style={{ color: '#34d399' }}>
                  {response.size > 1024
                    ? `${(response.size / 1024).toFixed(2)} KB`
                    : `${response.size} B`}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 flex flex-col" style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          {error && (
            <div className="error-state">
              <ShieldAlert style={{ width: '2rem', height: '2rem' }} />
              <h4 style={{ fontSize: '0.875rem', fontWeight: 600 }}>Request Failed</h4>
              <p style={{ fontSize: '0.75rem', color: '#f87171', maxWidth: '32rem', marginTop: '0.25rem' }}>{error}</p>
            </div>
          )}

          {isLoading && (
            <div className="loader-container">
              <Loader2 style={{ width: '2.5rem', height: '2.5rem', color: '#10B981', animation: 'spin 1s linear infinite' }} />
              <span className="loading-text">Fetching API...</span>
            </div>
          )}

          {!response && !error && !isLoading && (
            <div className="empty-state">
              <div className="empty-icon-wrap">
                <Send style={{ width: '2rem', height: '2rem', color: '#475569' }} />
              </div>
              <div>
                <h4 style={{ fontSize: '0.875rem', fontWeight: 600, color: '#475569' }}>No Active Request</h4>
                <p style={{ fontSize: '0.75rem', color: '#475569', marginTop: '0.25rem' }}>Configure parameters, then click Send.</p>
              </div>
            </div>
          )}

          {response && !isLoading && !error && (
            <div className="response-tab-container">
              <div className="response-sub-tabs" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex' }}>
                  <button
                    onClick={() => setActiveResTab('body')}
                    className={`response-tab-btn ${activeResTab === 'body' ? 'active' : ''}`}
                  >
                    Response Body
                  </button>
                  <button
                    onClick={() => setActiveResTab('headers')}
                    className={`response-tab-btn ${activeResTab === 'headers' ? 'active' : ''}`}
                  >
                    Headers ({Object.keys(response.headers || {}).length})
                  </button>
                  <button
                    onClick={() => setActiveResTab('tests')}
                    className={`response-tab-btn ${activeResTab === 'tests' ? 'active' : ''}`}
                  >
                    Test Results
                    {testResults.length > 0 && (
                      <span className={`test-count status-indicator ${testResults.every((t) => t.passed) ? 'status-success' : 'status-error'}`}>
                        {testResults.filter((t) => t.passed).length}/{testResults.length} passed
                      </span>
                    )}
                  </button>
                </div>

                {/* Sub-tabs for explorer/preview/tree views */}
                {activeResTab === 'body' && (
                  <div className="flex" style={{ gap: '0.35rem', display: 'flex' }}>
                    {response.isJson && (
                      <button
                        onClick={() => setJsonExplorerActive(!jsonExplorerActive)}
                        className={`btn-add-collection-toggle`}
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.65rem' }}
                      >
                        {jsonExplorerActive ? 'Show Raw Text' : 'Show JSON Tree'}
                      </button>
                    )}
                    {response.headers && response.headers['content-type']?.includes('text/html') && (
                      <div className="sidebar-tabs" style={{ margin: 0, padding: '0.15rem' }}>
                        <button
                          onClick={() => setPreviewTab('raw')}
                          className={`sidebar-tab-btn ${previewTab === 'raw' ? 'active' : ''}`}
                          style={{ padding: '0.2rem 0.4rem', fontSize: '0.625rem' }}
                        >
                          Raw HTML
                        </button>
                        <button
                          onClick={() => setPreviewTab('preview')}
                          className={`sidebar-tab-btn ${previewTab === 'preview' ? 'active' : ''}`}
                          style={{ padding: '0.2rem 0.4rem', fontSize: '0.625rem' }}
                        >
                          Web Preview
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="response-content-wrapper">
                {activeResTab !== 'tests' && <button
                  onClick={() => triggerCopy(
                    activeResTab === 'body'
                      ? (response.isJson ? JSON.stringify(response.data, null, 2) : response.data)
                      : JSON.stringify(response.headers, null, 2)
                  )}
                  className="btn-copy"
                >
                  {copied ? (
                    <>
                      <Check style={{ width: '0.875rem', height: '0.875rem', color: '#34d399' }} />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy style={{ width: '0.875rem', height: '0.875rem' }} />
                      <span>Copy</span>
                    </>
                  )}
                </button>}

                {activeResTab === 'tests' ? (
                  testResults.length > 0
                    ? <TestResults results={testResults} />
                    : <p className="tests-hint">No tests ran for this response. Add some in the Tests tab above, then click Send.</p>
                ) : activeResTab === 'body' ? (
                  jsonExplorerActive && response.isJson ? (
                    <div style={{ overflowY: 'auto', maxHeight: '400px', padding: '0.5rem' }}>
                      <JsonTreeNode label="Root" data={response.data} />
                    </div>
                  ) : previewTab === 'preview' && response.headers && response.headers['content-type']?.includes('text/html') ? (
                    <iframe
                      srcDoc={response.data}
                      title="HTML Preview"
                      style={{ width: '100%', height: '350px', border: 'none', background: '#fff', borderRadius: '0.25rem' }}
                      sandbox=""
                    />
                  ) : (
                    <pre className="response-viewer mono-font">
                      {response.isJson ? (
                        JSON.stringify(response.data, null, 2)
                      ) : (
                        response.data || 'No Response Body'
                      )}
                    </pre>
                  )
                ) : (
                  <div className="headers-grid">
                    {Object.entries(response.headers).map(([key, value]) => (
                      <div key={key} className="header-row">
                        <span className="header-key mono-font">{key}</span>
                        <span className="header-val mono-font">{value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default ApiTester;
