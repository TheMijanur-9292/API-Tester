import { Check, X } from 'lucide-react';

function TestResults({ results }) {
  return (
    <ul className="test-results">
      {results.map((result, index) => (
        <li key={index}>
          {result.passed
            ? <Check className="is-good" aria-label="Passed" />
            : <X className="is-bad" aria-label="Failed" />}
          <div>
            {result.name}
            {result.detail && <div className="field-hint">{result.detail}</div>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default TestResults;
