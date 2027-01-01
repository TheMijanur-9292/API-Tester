import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import Dialog from './ui/Dialog';
import KeyValueTable from './KeyValueTable';

function EnvironmentDialog({ environments, setEnvironments, activeEnvIndex, onActiveEnvChange, onClose }) {
  const [selectedEnvIdx, setSelectedEnvIdx] = useState(Math.max(0, activeEnvIndex));
  const [newEnvName, setNewEnvName] = useState('');
  const currentEnv = environments[selectedEnvIdx];

  const saveEnvs = (updatedEnvs) => {
    setEnvironments(updatedEnvs);
    localStorage.setItem('webpostman_environments', JSON.stringify(updatedEnvs));
  };

  const saveVariables = (variables) => {
    saveEnvs(environments.map((env, i) => (i === selectedEnvIdx ? { ...env, variables } : env)));
  };

  const handleAddEnv = (e) => {
    e.preventDefault();
    if (!newEnvName.trim()) return;
    const updated = [...environments, { name: newEnvName.trim(), variables: [{ key: '', value: '' }] }];
    saveEnvs(updated);
    setNewEnvName('');
    setSelectedEnvIdx(updated.length - 1);
  };

  const handleDeleteEnv = (idx) => {
    saveEnvs(environments.filter((_, i) => i !== idx));
    if (activeEnvIndex === idx) {
      onActiveEnvChange(-1);
    } else if (activeEnvIndex > idx) {
      onActiveEnvChange(activeEnvIndex - 1);
    }
    setSelectedEnvIdx(Math.max(0, idx - 1));
  };

  return (
    <Dialog
      title="Environments"
      onClose={onClose}
      footer={<button type="button" className="btn btn-primary" onClick={onClose}>Done</button>}
    >
      <div className="env-layout">
        <div className="stack">
          <ul>
            {environments.map((env, idx) => (
              <li key={idx} className={`row ${selectedEnvIdx === idx ? 'is-active' : ''}`}>
                <button
                  type="button"
                  className="row-main"
                  onClick={() => setSelectedEnvIdx(idx)}
                  aria-current={selectedEnvIdx === idx}
                >
                  <span className="row-text row-title">{env.name}</span>
                </button>
                {environments.length > 1 && (
                  <span className="row-actions">
                    <button
                      type="button"
                      className="btn btn-quiet btn-icon btn-sm is-danger"
                      onClick={() => handleDeleteEnv(idx)}
                      aria-label={`Delete ${env.name}`}
                    >
                      <Trash2 />
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
          <form onSubmit={handleAddEnv} className="actions" style={{ flexWrap: 'nowrap' }}>
            <input
              type="text"
              placeholder="New environment"
              aria-label="New environment name"
              value={newEnvName}
              onChange={(e) => setNewEnvName(e.target.value)}
              className="input"
              required
            />
            <button type="submit" className="btn btn-icon" aria-label="Add environment">
              <Plus />
            </button>
          </form>
        </div>

        {currentEnv ? (
          <div className="stack">
            <KeyValueTable
              rows={currentEnv.variables}
              canDisable={false}
              placeholderKey="Variable"
              placeholderValue="Value"
              buttonText="Add variable"
              onChange={(index, field, value) =>
                saveVariables(currentEnv.variables.map((v, i) => (i === index ? { ...v, [field]: value } : v)))
              }
              onAdd={() => saveVariables([...currentEnv.variables, { key: '', value: '' }])}
              onRemove={(index) => {
                const left = currentEnv.variables.filter((_, i) => i !== index);
                saveVariables(left.length ? left : [{ key: '', value: '' }]);
              }}
            />
            <p className="field-hint">
              Use a variable in the URL, headers or body as <code>{'{{name}}'}</code>.
            </p>
          </div>
        ) : (
          <div className="empty">Add an environment to define variables.</div>
        )}
      </div>
    </Dialog>
  );
}

export default EnvironmentDialog;
