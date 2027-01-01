import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import Segmented from './ui/Segmented';
import { AUTH_TYPES } from '../utils/auth';

const TYPE_ITEMS = AUTH_TYPES.map(({ value, label }) => ({ id: value, label }));

function AuthField({ label, value, onChange, placeholder, secret = false }) {
  const [isVisible, setIsVisible] = useState(!secret);
  const action = isVisible ? 'Hide' : 'Show';

  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <span className="actions" style={{ flexWrap: 'nowrap' }}>
        <input
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="input mono"
          autoComplete="off"
          spellCheck={false}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setIsVisible(!isVisible)}
            className="btn btn-quiet btn-icon"
            title={action}
            aria-label={`${action} ${label}`}
          >
            {isVisible ? <EyeOff /> : <Eye />}
          </button>
        )}
      </span>
    </label>
  );
}

function AuthForm({ auth, setAuth }) {
  const setField = (field) => (value) => setAuth({ ...auth, [field]: value });
  const replacedHeader = auth.type === 'apikey' ? auth.apiKeyName.trim() : 'Authorization';

  return (
    <div className="stack">
      <div>
        <Segmented label="Auth type" items={TYPE_ITEMS} value={auth.type} onChange={setField('type')} />
      </div>

      {auth.type === 'bearer' && (
        <AuthField key="token" label="Token" value={auth.token} onChange={setField('token')} placeholder="Token or {{token}}" secret />
      )}

      {auth.type === 'basic' && (
        <>
          <AuthField key="username" label="Username" value={auth.username} onChange={setField('username')} />
          <AuthField key="password" label="Password" value={auth.password} onChange={setField('password')} secret />
        </>
      )}

      {auth.type === 'apikey' && (
        <>
          <AuthField key="apiKeyName" label="Key name" value={auth.apiKeyName} onChange={setField('apiKeyName')} placeholder="X-API-Key" />
          <AuthField key="apiKeyValue" label="Key value" value={auth.apiKeyValue} onChange={setField('apiKeyValue')} placeholder="Key or {{api_key}}" secret />
          <label className="field" style={{ alignItems: 'flex-start' }}>
            <span className="field-label">Send in</span>
            <select value={auth.apiKeyIn} onChange={(e) => setField('apiKeyIn')(e.target.value)} className="input">
              <option value="header">Header</option>
              <option value="query">Query parameter</option>
            </select>
          </label>
        </>
      )}

      <p className="field-hint">
        {auth.type === 'none' && 'This request is sent without added authentication.'}
        {auth.type !== 'none' && (auth.type === 'apikey' && auth.apiKeyIn === 'query'
          ? 'The key is added to the URL when the request is sent.'
          : replacedHeader && `Sent as the ${replacedHeader} header, in place of any ${replacedHeader} row in the Headers tab.`)}
      </p>
    </div>
  );
}

export default AuthForm;
