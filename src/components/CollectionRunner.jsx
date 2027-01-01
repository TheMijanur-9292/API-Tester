import { Check, Circle, CircleSlash, LoaderCircle, Play, Square, X } from 'lucide-react';
import TestResults from './TestResults';

const STATE_ICONS = {
  passed: <Check className="is-good" aria-label="Passed" />,
  failed: <X className="is-bad" aria-label="Failed" />,
  skipped: <CircleSlash aria-label="Not sent" />,
  running: <LoaderCircle className="spin" aria-label="Running" />,
  waiting: <Circle aria-label="Waiting" />
};

function RunResult({ result, onOpen }) {
  const { request, state, status, time, error, tests } = result;
  const finished = state === 'passed' || state === 'failed';

  return (
    <li className="run-result">
      <div className="run-line">
        {STATE_ICONS[state]}
        <span className={`method method-${request.method}`}>{request.method}</span>
        <div className="row-text">
          <button type="button" className="run-name" onClick={onOpen} title="Open this request">{request.name}</button>
          <span className="row-sub">{request.url}</span>
        </div>
        <span className="stats">
          {status && <span>{status}</span>}
          {time !== undefined && <span>{time} ms</span>}
        </span>
      </div>
      <div className="run-detail">
        {error && <p className="is-bad">{error}</p>}
        {tests.length > 0 && <TestResults results={tests} />}
        {finished && !error && tests.length === 0 && (
          <p className="field-hint">No tests, so only the status was checked (below 400 passes).</p>
        )}
        {state === 'skipped' && <p className="field-hint">Stopped before this request finished.</p>}
      </div>
    </li>
  );
}

function CollectionRunner({ report, onRunAgain, onStop, onClose, onOpenRequest }) {
  const { running, results } = report;
  const count = (state) => results.filter((r) => r.state === state).length;
  const done = results.length - count('waiting') - count('running');

  return (
    <main className="main">
      <div className="request-line run-head">
        <h2 className="page-title">{running ? 'Running saved requests' : 'Run report'}</h2>
        <div className="stats" role="status">
          {running && <span>{done} of {results.length} done</span>}
          <span className={count('passed') ? 'is-good' : ''}>{count('passed')} passed</span>
          <span className={count('failed') ? 'is-bad' : ''}>{count('failed')} failed</span>
          {count('skipped') > 0 && <span className="is-warn">{count('skipped')} not sent</span>}
        </div>
        <div className="actions">
          {running ? (
            <button type="button" onClick={onStop} className="btn"><Square /> Stop</button>
          ) : (
            <>
              <button type="button" onClick={onRunAgain} className="btn"><Play /> Run again</button>
              <button type="button" onClick={onClose} className="btn btn-quiet"><X /> Close</button>
            </>
          )}
        </div>
      </div>
      <ol className="pane-body run-results">
        {results.map((result, index) => (
          <RunResult key={index} result={result} onOpen={() => onOpenRequest(result.request)} />
        ))}
      </ol>
    </main>
  );
}

export default CollectionRunner;
