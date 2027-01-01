import { useState } from 'react';
import { CircleAlert, LoaderCircle } from 'lucide-react';
import Tabs from './ui/Tabs';
import Segmented from './ui/Segmented';
import CopyButton from './ui/CopyButton';
import TestResults from './TestResults';
import JsonTree from './JsonTree';

const statusClass = (status) => {
  if (status >= 200 && status < 300) return 'is-good';
  if (status >= 300 && status < 400) return 'is-warn';
  return 'is-bad';
};

const formatSize = (bytes) => (bytes > 1024 ? `${(bytes / 1024).toFixed(2)} KB` : `${bytes} B`);

function ResponseBody({ response }) {
  const [view, setView] = useState('text'); // 'text' | 'tree' | 'preview'
  const isHtml = Boolean(response.headers?.['content-type']?.includes('text/html'));
  const text = response.isJson ? JSON.stringify(response.data, null, 2) : response.data;

  const views = [{ id: 'text', label: response.isJson ? 'Text' : 'Source' }];
  if (response.isJson) views.push({ id: 'tree', label: 'Tree' });
  if (isHtml) views.push({ id: 'preview', label: 'Preview' });
  const current = views.some((v) => v.id === view) ? view : 'text';

  return (
    <>
      <div className="pane-bar">
        {views.length > 1 ? <Segmented label="View body as" items={views} value={current} onChange={setView} /> : <span />}
        <CopyButton text={text} />
      </div>
      <div className="pane-body">
        {current === 'tree' && <JsonTree data={response.data} />}
        {current === 'preview' && (
          <iframe srcDoc={response.data} title="HTML preview" className="preview-frame" sandbox="" />
        )}
        {current === 'text' && (
          text ? <pre className="code">{text}</pre> : <div className="empty">This response has no body.</div>
        )}
      </div>
    </>
  );
}

function ResponsePanel({ response, testResults, error, isLoading, activeTab, setActiveTab }) {
  const headers = Object.entries(response?.headers || {});
  const passedCount = testResults.filter((t) => t.passed).length;
  const showResponse = response && !isLoading && !error;

  return (
    <section className="pane" aria-label="Response">
      <div className="pane-head">
        {showResponse ? (
          <>
            <Tabs
              label="Response"
              items={[
                { id: 'body', label: 'Response' },
                { id: 'headers', label: 'Headers', count: headers.length },
                {
                  id: 'tests',
                  label: 'Tests',
                  note: testResults.length > 0 && `${passedCount}/${testResults.length}`,
                  tone: passedCount === testResults.length ? 'is-good' : 'is-bad'
                }
              ]}
              value={activeTab}
              onChange={setActiveTab}
            />
            <div className="stats">
              <span className={`status ${statusClass(response.status)}`}>
                {response.status} {response.statusText}
              </span>
              <span>{response.time} ms</span>
              <span>{formatSize(response.size)}</span>
            </div>
          </>
        ) : (
          <h2 className="pane-title">Response</h2>
        )}
      </div>

      {isLoading && (
        <div className="empty" role="status">
          <LoaderCircle className="spin" size={20} />
          Waiting for a response
        </div>
      )}

      {error && !isLoading && (
        <div className="pane-body is-padded">
          <div className="notice notice-danger" role="alert">
            <CircleAlert />
            <div>
              <strong>Request failed</strong>
              {error}
            </div>
          </div>
        </div>
      )}

      {!response && !error && !isLoading && (
        <div className="empty">
          <strong>No response yet</strong>
          Enter a URL and press Send.
        </div>
      )}

      {showResponse && activeTab === 'body' && <ResponseBody response={response} />}

      {showResponse && activeTab === 'tests' && (
        testResults.length > 0 ? (
          <div className="pane-body is-padded">
            <TestResults results={testResults} />
          </div>
        ) : (
          <div className="empty">
            <strong>No tests ran</strong>
            Add some in the request&apos;s Tests tab, then press Send.
          </div>
        )
      )}

      {showResponse && activeTab === 'headers' && (
        <>
          <div className="pane-bar">
            <span />
            <CopyButton text={JSON.stringify(response.headers, null, 2)} />
          </div>
          <div className="pane-body">
            <dl className="data-list">
              {headers.map(([key, value]) => (
                <div key={key}>
                  <dt className="mono">{key}</dt>
                  <dd className="mono">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      )}
    </section>
  );
}

export default ResponsePanel;
