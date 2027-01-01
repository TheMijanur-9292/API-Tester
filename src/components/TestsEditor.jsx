import { X, Plus } from 'lucide-react';
import { TEST_SOURCES, TEST_OPERATORS, NEW_TEST, needsTarget, needsExpected } from '../utils/responseTests';

function TestsEditor({ tests, setTests }) {
  const updateTest = (index, changes) => {
    setTests(tests.map((test, i) => (i === index ? { ...test, ...changes } : test)));
  };

  return (
    <div>
      {tests.length === 0 && (
        <p className="field-hint">Tests run every time you press Send and are saved with the request.</p>
      )}

      {tests.length > 0 && (
        <div className="kv">
          {tests.map((test, index) => (
            <div key={index} className={`test-row ${test.active ? '' : 'is-off'}`}>
              <input
                type="checkbox"
                checked={test.active}
                onChange={(e) => updateTest(index, { active: e.target.checked })}
                aria-label="Run this test"
              />
              <div className="test-fields">
                <select
                  value={test.source}
                  onChange={(e) => updateTest(index, { source: e.target.value })}
                  className="input"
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
                    className="input mono"
                    aria-label="Path or name"
                    spellCheck={false}
                  />
                )}
                <select
                  value={test.op}
                  onChange={(e) => updateTest(index, { op: e.target.value })}
                  className="input"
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
                    className="input mono"
                    aria-label="Expected value"
                    spellCheck={false}
                  />
                )}
              </div>
              <button
                type="button"
                onClick={() => setTests(tests.filter((_, i) => i !== index))}
                className="btn btn-quiet btn-icon btn-sm is-danger"
                aria-label="Remove test"
              >
                <X />
              </button>
            </div>
          ))}
        </div>
      )}

      <button type="button" onClick={() => setTests([...tests, NEW_TEST])} className="btn btn-quiet btn-sm kv-add">
        <Plus />
        Add test
      </button>
    </div>
  );
}

export default TestsEditor;
