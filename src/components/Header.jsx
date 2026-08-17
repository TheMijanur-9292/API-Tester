import React, { useState } from 'react';
import { Globe, Database, Shield, ShieldAlert, Settings, Plus, X, Trash2, Sun, Moon } from 'lucide-react';

function Header({
  activeSection,
  setActiveSection,
  proxyStatus,
  proxyEnabled,
  setProxyEnabled,
  environments,
  setEnvironments,
  activeEnvIndex,
  setActiveEnvIndex,
  theme,
  setTheme
}) {
  const [showEnvModal, setShowEnvModal] = useState(false);
  const [selectedEnvIdx, setSelectedEnvIdx] = useState(0);
  const [newEnvName, setNewEnvName] = useState('');

  const saveEnvs = (updatedEnvs) => {
    setEnvironments(updatedEnvs);
    localStorage.setItem('webpostman_environments', JSON.stringify(updatedEnvs));
  };

  const handleActiveEnvChange = (index) => {
    setActiveEnvIndex(index);
    localStorage.setItem('webpostman_active_env', index.toString());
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
    const updated = environments.filter((_, i) => i !== idx);
    saveEnvs(updated);
    if (activeEnvIndex === idx) {
      handleActiveEnvChange(-1);
    } else if (activeEnvIndex > idx) {
      handleActiveEnvChange(activeEnvIndex - 1);
    }
    setSelectedEnvIdx(Math.max(0, idx - 1));
  };

  const handleVarChange = (idx, varIdx, field, val) => {
    const updated = [...environments];
    updated[idx].variables[varIdx][field] = val;
    saveEnvs(updated);
  };

  const handleAddVar = (idx) => {
    const updated = [...environments];
    updated[idx].variables.push({ key: '', value: '' });
    saveEnvs(updated);
  };

  const handleRemoveVar = (idx, varIdx) => {
    const updated = [...environments];
    const vars = updated[idx].variables.filter((_, i) => i !== varIdx);
    updated[idx].variables = vars.length ? vars : [{ key: '', value: '' }];
    saveEnvs(updated);
  };

  const currentEnv = environments[selectedEnvIdx];

  return (
    <>
      <header className="app-header">
        <div className="logo-container">
          <div className="logo-icon">
            <Globe className="w-full h-full" style={{ padding: '8px', color: '#fff' }} />
            <div className="logo-glow"></div>
          </div>
          <div>
            <h1 className="logo-text-title">WebPostman</h1>
            <p className="logo-text-subtitle">API Testing Suite</p>
          </div>
        </div>

        {/* Section Navigation Tabs */}
        <div className="nav-tabs">
          <button
            onClick={() => setActiveSection('api')}
            className={`nav-btn ${activeSection === 'api' ? 'active' : ''}`}
          >
            <Globe style={{ width: '0.875rem', height: '0.875rem' }} />
            <span>API Tester</span>
          </button>
          <button
            onClick={() => setActiveSection('db')}
            className={`nav-btn ${activeSection === 'db' ? 'active' : ''}`}
          >
            <Database style={{ width: '0.875rem', height: '0.875rem' }} />
            <span>Cloud DB Tester</span>
          </button>
        </div>

        {/* Environment Selector and Proxy Control */}
        <div className="settings-bar">
          {/* Environments selector */}
          <div className="flex items-center" style={{ gap: '0.35rem' }}>
            <select
              value={activeEnvIndex}
              onChange={(e) => handleActiveEnvChange(Number(e.target.value))}
              className="method-select"
              style={{ minWidth: '130px', padding: '0.3rem 0.5rem', fontSize: '0.725rem' }}
            >
              <option value={-1}>No Environment</option>
              {environments.map((env, idx) => (
                <option key={idx} value={idx}>{env.name}</option>
              ))}
            </select>
            <button
              onClick={() => setShowEnvModal(true)}
              className="btn-toggle-proxy"
              style={{ padding: '0.35rem' }}
              title="Manage environment variables"
            >
              <Settings style={{ width: '0.85rem', height: '0.85rem' }} />
            </button>
          </div>

          <div className="status-badge-container">
            <span style={{ fontSize: '0.675rem', fontWeight: 500, color: '#94a3b8' }}>Proxy:</span>
            <div className={`status-dot ${proxyStatus}`} />
            <span className="status-text" style={{ fontSize: '0.675rem', textTransform: 'capitalize' }}>
              {proxyStatus}
            </span>
          </div>

          <button
            onClick={() => setProxyEnabled(!proxyEnabled)}
            className={`btn-toggle-proxy ${proxyEnabled ? 'enabled' : 'disabled'}`}
            style={{ padding: '0.35rem 0.75rem' }}
          >
            {proxyEnabled ? <Shield style={{ width: '0.85rem', height: '0.85rem' }} /> : <ShieldAlert style={{ width: '0.85rem', height: '0.85rem' }} />}
            Proxy
          </button>

          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="btn-theme-toggle"
            style={{ padding: '0.35rem' }}
            title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          >
            {theme === 'dark' ? <Sun style={{ width: '0.85rem', height: '0.85rem' }} /> : <Moon style={{ width: '0.85rem', height: '0.85rem' }} />}
          </button>
        </div>
      </header>

      {/* Environments Variable Modal */}
      {showEnvModal && (
        <div className="modal-backdrop">
          <div className="glass-panel modal-content space-y-4">
            <div className="modal-header">
              <h3 className="modal-title">Environment Variables Manager</h3>
              <button onClick={() => setShowEnvModal(false)} className="btn-remove-row">
                <X style={{ width: '1.25rem', height: '1.25rem' }} />
              </button>
            </div>

            <div className="modal-body flex" style={{ gap: '1.5rem', display: 'flex' }}>
              {/* Left pane: environments list */}
              <div className="modal-sidebar" style={{ width: '12rem', borderRight: '1px solid rgba(255, 255, 255, 0.08)', paddingRight: '1rem' }}>
                <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase' }}>Profiles</span>
                <div className="space-y-1 mt-2" style={{ maxHeight: '180px', overflowY: 'auto' }}>
                  {environments.map((env, idx) => (
                    <div
                      key={idx}
                      onClick={() => setSelectedEnvIdx(idx)}
                      className={`provider-item ${selectedEnvIdx === idx ? 'active' : ''}`}
                      style={{ padding: '0.45rem 0.75rem', fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{env.name}</span>
                      {environments.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteEnv(idx);
                          }}
                          className="text-red-500 hover:text-red-400"
                          style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}
                        >
                          <Trash2 style={{ width: '0.75rem', height: '0.75rem' }} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddEnv} className="mt-4 space-y-2">
                  <input
                    type="text"
                    placeholder="New profile..."
                    value={newEnvName}
                    onChange={(e) => setNewEnvName(e.target.value)}
                    className="input-field w-full"
                    style={{ padding: '0.35rem 0.5rem', fontSize: '0.7rem' }}
                    required
                  />
                  <button type="submit" className="btn-add-row w-full justify-center">
                    <Plus style={{ width: '0.75rem', height: '0.75rem' }} />
                    Add Profile
                  </button>
                </form>
              </div>

              {/* Right pane: variable inputs */}
              <div className="modal-main flex-1 flex flex-col">
                {currentEnv ? (
                  <div className="flex-1 flex flex-col space-y-3">
                    <div className="flex justify-between items-center" style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#10B981' }}>
                        Variables for {currentEnv.name}
                      </span>
                      <button
                        onClick={() => handleAddVar(selectedEnvIdx)}
                        className="btn-add-row"
                        style={{ padding: '0.3rem 0.6rem' }}
                      >
                        <Plus style={{ width: '0.75rem', height: '0.75rem' }} />
                        Add Variable
                      </button>
                    </div>

                    <div className="space-y-2 flex-1" style={{ maxHeight: '250px', overflowY: 'auto', paddingRight: '0.25rem' }}>
                      {currentEnv.variables.map((v, varIdx) => (
                        <div key={varIdx} className="kv-row" style={{ gap: '0.5rem' }}>
                          <input
                            type="text"
                            placeholder="Variable Name"
                            value={v.key}
                            onChange={(e) => handleVarChange(selectedEnvIdx, varIdx, 'key', e.target.value)}
                            className="input-field mono-font"
                            style={{ flex: 1, padding: '0.35rem 0.5rem', fontSize: '0.725rem' }}
                          />
                          <input
                            type="text"
                            placeholder="Value"
                            value={v.value}
                            onChange={(e) => handleVarChange(selectedEnvIdx, varIdx, 'value', e.target.value)}
                            className="input-field mono-font"
                            style={{ flex: 1.5, padding: '0.35rem 0.5rem', fontSize: '0.725rem' }}
                          />
                          <button
                            onClick={() => handleRemoveVar(selectedEnvIdx, varIdx)}
                            className="btn-remove-row"
                            style={{ padding: '0.3rem' }}
                          >
                            <Trash2 style={{ width: '0.85rem', height: '0.85rem' }} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div style={{ fontSize: '10px', color: '#475569' }}>
                      Use these variables in URL, Headers or Body via <code>{"{{variable_name}}"}</code>.
                    </div>
                  </div>
                ) : (
                  <div className="empty-state">No Profile Selected</div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2" style={{ display: 'flex', justifyContent: 'flex-end', borderTop: '1px solid #1e2030' }}>
              <button
                onClick={() => setShowEnvModal(false)}
                className="btn-save-submit"
                style={{ padding: '0.5rem 1.25rem' }}
              >
                Close Manager
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default Header;
