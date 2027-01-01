import { useState } from 'react';
import { Code, LoaderCircle } from 'lucide-react';
import KeyValueTable from './KeyValueTable';
import TestsEditor from './TestsEditor';
import ResponsePanel from './ResponsePanel';
import SnippetsDialog from './SnippetsDialog';
import Tabs from './ui/Tabs';
import Segmented from './ui/Segmented';
import { parseGraphqlVariables } from '../utils/graphql';

const HTTP_METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
const BODY_TYPES = [
  { id: 'json', label: 'JSON' },
  { id: 'raw', label: 'Text' },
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

  // Variables are checked after {{placeholders}} are filled in, as they are on send
  const { variables: parsedVariables, error: parseError } = parseGraphqlVariables(resolveEnvVars(graphqlVariables));
  const variablesError = bodyType === 'graphql' && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? parseError : null;

  // Generate Request Code Snippets
  const generateSnippets = () => {
    const resolvedUrl = resolveEnvVars(url) || url;
    const resolvedBody = resolveEnvVars(requestBody) || requestBody;
    const gqlBody = { query: resolveEnvVars(graphqlQuery), variables: parsedVariables };
    const headersObj = {};

    headers.forEach((h) => {
      if (h.active && h.key) headersObj[h.key] = resolveEnvVars(h.value) || h.value;
    });

    if (bodyType === 'graphql') {
      headersObj['Content-Type'] = 'application/json';
    }

    // JS Fetch
    let fetchCode = `fetch("${resolvedUrl}", {\n  method: "${method}",\n`;
    if (Object.keys(headersObj).length > 0) {
      fetchCode += `  headers: ${JSON.stringify(headersObj, null, 4).replace(/\n/g, '\n  ')},\n`;
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      if (bodyType === 'graphql') {
        fetchCode += `  body: JSON.stringify(${JSON.stringify(gqlBody, null, 4).replace(/\n/g, '\n  ')})\n`;
      } else if (bodyType !== 'none') {
        fetchCode += `  body: ${bodyType === 'json' ? `JSON.stringify(${resolvedBody.replace(/\n/g, '\n  ')})` : `"${resolvedBody.replace(/\n/g, '\\n')}"`}\n`;
      }
    }
    fetchCode += `})\n.then(res => res.json())\n.then(data => console.log(data))\n.catch(err => console.error(err));`;

    // Axios
    let axiosCode = `import axios from 'axios';\n\naxios({\n  method: '${method.toLowerCase()}',\n  url: '${resolvedUrl}',\n`;
    if (Object.keys(headersObj).length > 0) {
      axiosCode += `  headers: ${JSON.stringify(headersObj, null, 4).replace(/\n/g, '\n  ')},\n`;
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      if (bodyType === 'graphql') {
        axiosCode += `  data: ${JSON.stringify(gqlBody, null, 4).replace(/\n/g, '\n  ')}\n`;
      } else if (bodyType !== 'none') {
        axiosCode += `  data: ${bodyType === 'json' ? resolvedBody.replace(/\n/g, '\n  ') : `"${resolvedBody.replace(/\n/g, '\\n')}"`}\n`;
      }
    }
    axiosCode += `})\n.then(res => console.log(res.data))\n.catch(err => console.error(err));`;

    // Python Requests
    let pythonCode = `import requests\n\nurl = "${resolvedUrl}"\n`;
    if (Object.keys(headersObj).length > 0) {
      pythonCode += `headers = ${JSON.stringify(headersObj, null, 4)}\n`;
    }
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      if (bodyType === 'graphql') {
        pythonCode += `payload = ${JSON.stringify(gqlBody, null, 4)}\n`;
      } else if (bodyType !== 'none') {
        pythonCode += `payload = ${bodyType === 'json' ? resolvedBody : `"${resolvedBody.replace(/\n/g, '\\n')}"`}\n`;
      }
    }
    pythonCode += `response = requests.${method.toLowerCase()}(url${Object.keys(headersObj).length > 0 ? ', headers=headers' : ''}${['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && bodyType !== 'none' ? ', json=payload' : ''})\nprint(response.json())`;

    // cURL
    let curlCode = `curl --request ${method} \\\n  --url ${resolvedUrl} \\\n`;
    Object.entries(headersObj).forEach(([k, v]) => {
      curlCode += `  --header '${k}: ${v}' \\\n`;
    });
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      if (bodyType === 'graphql') {
        curlCode += `  --data '${JSON.stringify(gqlBody).replace(/'/g, "'\\''")}'`;
      } else if (bodyType !== 'none') {
        curlCode += `  --data '${resolvedBody.replace(/\n/g, '').replace(/'/g, "'\\''")}'`;
      }
    }
    if (curlCode.endsWith(' \\\n')) curlCode = curlCode.slice(0, -3);

    return { fetch: fetchCode, axios: axiosCode, python: pythonCode, curl: curlCode };
  };

  const hasBody = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method);
  const requestTabs = [
    { id: 'params', label: 'Params', count: queryParams.filter((q) => q.key).length },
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
            placeholder="https://api.example.com/users or {{base_url}}/users"
            className="input mono"
            aria-label="Request URL"
            spellCheck={false}
          />
        </div>
        <button type="submit" disabled={isLoading} className="btn btn-primary">
          {isLoading && <LoaderCircle className="spin" />}
          {isLoading ? 'Sending' : 'Send'}
        </button>
        <button type="button" onClick={() => setShowSnippets(true)} className="btn">
          <Code />
          Code
        </button>
      </form>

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

      {showSnippets && (
        <SnippetsDialog
          snippets={generateSnippets()}
          problem={variablesError}
          onClose={() => setShowSnippets(false)}
        />
      )}
    </main>
  );
}

export default ApiTester;
