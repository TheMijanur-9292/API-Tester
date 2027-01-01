import { useState } from 'react';
import { Code, LoaderCircle, Terminal, TriangleAlert, X } from 'lucide-react';
import AuthForm from './AuthForm';
import CurlImport from './CurlImport';
import FormDataTable from './FormDataTable';
import KeyValueTable from './KeyValueTable';
import TestsEditor from './TestsEditor';
import ResponsePanel from './ResponsePanel';
import SnippetsDialog from './SnippetsDialog';
import Tabs from './ui/Tabs';
import Segmented from './ui/Segmented';
import { AUTH_TYPES } from '../utils/auth';
import { looksLikeCurl, parseCurl } from '../utils/curl';
import { parseGraphqlVariables } from '../utils/graphql';
import { generateSnippets } from '../utils/snippets';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
const BODY_TYPES = [
  { id: 'json', label: 'JSON' },
  { id: 'raw', label: 'Text' },
  { id: 'form-data', label: 'Form' },
  { id: 'graphql', label: 'GraphQL' },
  { id: 'none', label: 'None' }
];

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
  const [showSnippets, setShowSnippets] = useState(false);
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

  // Variables are checked after {{placeholders}} are filled in, as they are on send
  const { error: parseError } = parseGraphqlVariables(resolveEnvVars(graphqlVariables));
  const variablesError = bodyType === 'graphql' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? parseError : null;

  const hasBody = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  const requestTabs = [
    { id: 'params', label: 'Params', count: queryParams.filter((q) => q.key).length },
    {
      id: 'auth',
      label: 'Auth',
      note: auth.type !== 'none' && AUTH_TYPES.find((t) => t.value === auth.type)?.label
    },
    { id: 'headers', label: 'Headers', count: headers.filter((h) => h.key).length },
    ...(hasBody ? [{ id: 'body', label: 'Body' }] : []),
    { id: 'tests', label: 'Tests', count: tests.filter((t) => t.active).length }
  ];

  return (
    <main className="main">
      <form
        className="request-line"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isLoading) handleSendRequest();
        }}
      >
        <div className="url-group">
          <select
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className={`input method-${method}`}
            aria-label="Method"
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
            placeholder="Enter a URL or paste a cURL command"
            className="input mono"
            aria-label="Request URL"
            spellCheck={false}
          />
        </div>
        <button type="submit" disabled={isLoading} className="btn btn-primary">
          {isLoading && <LoaderCircle className="spin" />}
          {isLoading ? 'Sending' : 'Send'}
        </button>
        <button
          type="button"
          onClick={() => setCurlText('')}
          className="btn"
          title="Fill in the request from a cURL command"
        >
          <Terminal />
          Import cURL
        </button>
        <button
          type="button"
          onClick={() => setShowSnippets(true)}
          className="btn"
          title="Copy this request as code"
        >
          <Code />
          Code
        </button>
      </form>

      {importWarnings.length > 0 && (
        <div className="notice notice-warn import-notice" role="status">
          <TriangleAlert />
          <div>
            <strong>Imported, but check this before sending</strong>
            <ul className={importWarnings.length > 1 ? 'bullets' : ''}>
              {importWarnings.map((warning, i) => <li key={i}>{warning}</li>)}
            </ul>
          </div>
          <button
            type="button"
            onClick={() => setImportWarnings([])}
            className="btn btn-quiet btn-icon btn-sm"
            aria-label="Dismiss"
          >
            <X />
          </button>
        </div>
      )}

      <div className="panes">
        <section className="pane" aria-label="Request">
          <div className="pane-head">
            <Tabs label="Request" items={requestTabs} value={activeReqTab} onChange={setActiveReqTab} />
          </div>

          {activeReqTab === 'params' && (
            <div className="pane-body is-padded">
              <KeyValueTable
                rows={queryParams}
                onChange={handleParamChange}
                onAdd={addParamRow}
                onRemove={removeParamRow}
                placeholderKey="Parameter"
                buttonText="Add parameter"
              />
            </div>
          )}

          {activeReqTab === 'auth' && (
            <div className="pane-body is-padded">
              <AuthForm auth={auth} setAuth={setAuth} />
            </div>
          )}

          {activeReqTab === 'headers' && (
            <div className="pane-body is-padded">
              <KeyValueTable
                rows={headers}
                onChange={handleHeaderChange}
                onAdd={addHeaderRow}
                onRemove={removeHeaderRow}
                placeholderKey="Header"
                buttonText="Add header"
              />
            </div>
          )}

          {activeReqTab === 'tests' && (
            <div className="pane-body is-padded">
              <TestsEditor tests={tests} setTests={setTests} />
            </div>
          )}

          {activeReqTab === 'body' && hasBody && (
            <div className="pane-body is-padded is-flex stack">
              <div>
                <Segmented label="Body format" items={BODY_TYPES} value={bodyType} onChange={setBodyType} />
              </div>

              {bodyType === 'graphql' && (
                <>
                  <label className="field" style={{ flex: 2 }}>
                    <span className="field-label">Query</span>
                    <textarea
                      value={graphqlQuery}
                      onChange={(e) => setGraphqlQuery(e.target.value)}
                      className="input editor"
                      placeholder="query { ... }"
                      spellCheck={false}
                    />
                  </label>
                  <label className="field" style={{ flex: 1 }}>
                    <span className="field-label">Variables (JSON)</span>
                    <textarea
                      value={graphqlVariables}
                      onChange={(e) => setGraphqlVariables(e.target.value)}
                      className="input editor"
                      style={{ minHeight: 90 }}
                      placeholder="{}"
                      aria-invalid={Boolean(variablesError)}
                      spellCheck={false}
                    />
                    {variablesError && <span role="alert" className="field-error">{variablesError}</span>}
                  </label>
                </>
              )}

              {(bodyType === 'json' || bodyType === 'raw') && (
                <textarea
                  value={requestBody}
                  onChange={(e) => setRequestBody(e.target.value)}
                  className="input editor"
                  placeholder={bodyType === 'json' ? '{\n  "key": "value"\n}' : 'Request body'}
                  aria-label="Request body"
                  spellCheck={false}
                />
              )}

              {bodyType === 'form-data' && <FormDataTable rows={formData} setRows={setFormData} />}

              {bodyType === 'none' && <div className="empty">This request is sent without a body.</div>}
            </div>
          )}
        </section>

        <ResponsePanel
          response={response}
          testResults={testResults}
          error={error}
          isLoading={isLoading}
          activeTab={activeResTab}
          setActiveTab={setActiveResTab}
        />
      </div>

      {curlText !== null && (
        <CurlImport initialText={curlText} onImport={handleCurlImport} onClose={() => setCurlText(null)} />
      )}

      {showSnippets && (
        <SnippetsDialog
          generate={() => generateSnippets(currentRequestState, resolveEnvVars)}
          onClose={() => setShowSnippets(false)}
        />
      )}
    </main>
  );
}

export default ApiTester;
