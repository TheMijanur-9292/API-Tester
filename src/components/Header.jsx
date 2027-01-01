import { useState } from 'react';
import { SlidersHorizontal, Sun, Moon } from 'lucide-react';
import Tabs from './ui/Tabs';
import EnvironmentDialog from './EnvironmentDialog';

const SECTIONS = [
  { id: 'api', label: 'API' },
  { id: 'db', label: 'Database' }
];

const PROXY_LABELS = { online: 'Online', offline: 'Offline', unknown: 'Checking' };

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
  const [showEnvDialog, setShowEnvDialog] = useState(false);
  const nextTheme = theme === 'dark' ? 'light' : 'dark';

  const handleActiveEnvChange = (index) => {
    setActiveEnvIndex(index);
    localStorage.setItem('webpostman_active_env', index.toString());
  };

  return (
    <header className="topbar">
      <h1 className="brand">WebPostman</h1>
      <Tabs label="Section" items={SECTIONS} value={activeSection} onChange={setActiveSection} />

      <div className="topbar-tools">
        <select
          value={activeEnvIndex}
          onChange={(e) => handleActiveEnvChange(Number(e.target.value))}
          className="input env-select"
          aria-label="Active environment"
        >
          <option value={-1}>No environment</option>
          {environments.map((env, idx) => (
            <option key={idx} value={idx}>{env.name}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setShowEnvDialog(true)}
          className="btn btn-quiet btn-icon"
          title="Edit environments"
          aria-label="Edit environments"
        >
          <SlidersHorizontal />
        </button>

        <label className="switch" title="Send requests through the local proxy server to avoid CORS limits">
          <span>
            <i className={`dot dot-${proxyStatus}`} />
            Proxy
            <span style={{ color: 'var(--ink-3)' }}>{PROXY_LABELS[proxyStatus]}</span>
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={proxyEnabled}
            onChange={(e) => setProxyEnabled(e.target.checked)}
            aria-label="Use proxy"
          />
        </label>

        <button
          type="button"
          onClick={() => setTheme(nextTheme)}
          className="btn btn-quiet btn-icon"
          title={`Switch to ${nextTheme} theme`}
          aria-label={`Switch to ${nextTheme} theme`}
        >
          {theme === 'dark' ? <Sun /> : <Moon />}
        </button>
      </div>

      {showEnvDialog && (
        <EnvironmentDialog
          environments={environments}
          setEnvironments={setEnvironments}
          activeEnvIndex={activeEnvIndex}
          onActiveEnvChange={handleActiveEnvChange}
          onClose={() => setShowEnvDialog(false)}
        />
      )}
    </header>
  );
}

export default Header;
