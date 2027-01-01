import { X, Plus } from 'lucide-react';
import { TEST_SOURCES, TEST_OPERATORS, NEW_TEST, needsTarget, needsExpected } from '../utils/responseTests';

function TestsEditor({ tests, setTests }) {
  const updateTest = (index, changes) => {
    setTests(tests.map((test, i) => (i === index ? { ...test, ...changes } : test)));
  };

  return (
    <div className="space-y-3">
      {tests.length === 0 && (
        <p className="tests-hint">
          No tests yet. Tests run every time you click Send and are saved with the request.
        </p>
      )}

      {tests.map((test, index) => (
        <div key={index} className="kv-row">
          <input
            type="checkbox"
            checked={test.active}
            onChange={(e) => updateTest(index, { active: e.target.checked })}
            className="kv-checkbox"
            aria-label="Run this test"
          />
          <select
            value={test.source}
            onChange={(e) => updateTest(index, { source: e.target.value })}
            className="test-select input-field"
            aria-label="What to check"
          >
            {TEST_SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          {needsTarget(test) && (
            <input
              type="text"
              value={test.target}
              placeholder={TEST_SOURCES.find((s) => s.value === test.source).target}
              onChange={(e) => updateTest(index, { target: e.target.value })}
              className="kv-input input-field mono-font"
              aria-label="Path or name"
            />
          )}
          <select
            value={test.op}
            onChange={(e) => updateTest(index, { op: e.target.value })}
            className="test-select input-field"
            aria-label="Comparison"
          >
            {TEST_OPERATORS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {needsExpected(test) && (
            <input
              type="text"
              value={test.expected}
              placeholder="Expected value"
              onChange={(e) => updateTest(index, { expected: e.target.value })}
              className="kv-input input-field mono-font"
              aria-label="Expected value"
            />
          )}
          <button
            onClick={() => setTests(tests.filter((_, i) => i !== index))}
            className="btn-remove-row"
            type="button"
            aria-label="Remove test"
          >
            <X style={{ width: '1rem', height: '1rem' }} />
          </button>
        </div>
      ))}

      <button onClick={() => setTests([...tests, NEW_TEST])} className="btn-add-row" type="button">
        <Plus style={{ width: '0.875rem', height: '0.875rem' }} />
        Add Test
      </button>
    </div>
  );
}

export default TestsEditor;
