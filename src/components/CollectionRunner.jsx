import { CircleCheck, CircleX, Circle, CircleSlash, Loader2, Play, Square, X } from 'lucide-react';
import TestResults from './TestResults';

const STATE_ICONS = {
  passed: <CircleCheck className="run-icon run-passed" aria-label="Passed" />,
  failed: <CircleX className="run-icon run-failed" aria-label="Failed" />,
  skipped: <CircleSlash className="run-icon" aria-label="Not sent" />,
  running: <Loader2 className="run-icon run-spinning" aria-label="Running" />,
  waiting: <Circle className="run-icon" aria-label="Waiting" />
};

function RunResult({ result, onOpen }) {
  const { request, state, status, time, error, tests } = result;
  const finished = state === 'passed' || state === 'failed';

  return (
    <li className="run-result">
      <div className="run-result-header">
        {STATE_ICONS[state]}
        <span className={`method-badge method-${request.method}`}>{request.method}</span>
        <button type="button" className="run-name" onClick={onOpen} title="Open this request">{request.name}</button>
        <span className="run-url mono-font">{request.url}</span>
        {status && <span className="run-meta">{status}</span>}
        {time !== undefined && <span className="run-meta">{time} ms</span>}
      </div>
      {error && <div className="run-note run-failed">{error}</div>}
      {tests.length > 0 && <TestResults results={tests} />}
      {finished && !error && tests.length === 0 && (
        <div className="run-note">No tests, so only the status was checked (below 400 passes).</div>
      )}
      {state === 'skipped' && <div className="run-note">Stopped before this request finished.</div>}
    </li>
  );
}

function CollectionRunner({ report, onRunAgain, onStop, onClose, onOpenRequest }) {
  const { running, results } = report;
  const count = (state) => results.filter((r) => r.state === state).length;
  const done = results.length - count('waiting') - count('running');

  return (
    <main className="main-workspace">
      <div className="glass-panel">
        <div className="response-header run-header">
          <span className="pane-title">Collection Run</span>
          <div className="response-meta" role="status">
            {running && <span>{done} of {results.length} done</span>}
            <span className="status-indicator status-success">{count('passed')} passed</span>
            <span className={`status-indicator ${count('failed') ? 'status-error' : ''}`}>{count('failed')} failed</span>
            {count('skipped') > 0 && <span className="status-indicator status-redirect">{count('skipped')} not sent</span>}
          </div>
          <div className="run-actions">
            {running ? (
              <button type="button" onClick={onStop} className="btn-toggle-proxy">
                <Square className="run-button-icon" /> Stop
              </button>
            ) : (
              <>
                <button type="button" onClick={onRunAgain} className="btn-toggle-proxy">
                  <Play className="run-button-icon" /> Run again
                </button>
                <button type="button" onClick={onClose} className="btn-toggle-proxy">
                  <X className="run-button-icon" /> Close
                </button>
              </>
            )}
          </div>
        </div>
        <ol className="run-results">
          {results.map((result, index) => (
            <RunResult key={index} result={result} onOpen={() => onOpenRequest(result.request)} />
          ))}
        </ol>
      </div>
    </main>
  );
}

export default CollectionRunner;
