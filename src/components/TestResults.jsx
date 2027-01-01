import { CircleCheck, CircleX } from 'lucide-react';

function TestResults({ results }) {
  return (
    <ul className="test-results">
      {results.map((result, index) => (
        <li key={index} className={result.passed ? 'test-passed' : 'test-failed'}>
          {result.passed ? <CircleCheck aria-label="Passed" /> : <CircleX aria-label="Failed" />}
          <div>
            <div className="test-name">{result.name}</div>
            {result.detail && <div className="test-detail">{result.detail}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default TestResults;
