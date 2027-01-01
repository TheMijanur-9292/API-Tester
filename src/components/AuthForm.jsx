import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { AUTH_TYPES } from '../utils/auth';

function AuthField({ label, value, onChange, placeholder, secret = false }) {
  const [isVisible, setIsVisible] = useState(!secret);

  return (
    <label className="form-group auth-field">
      <span className="input-label">{label}</span>
      <span className="auth-input-wrap">
        <input
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="kv-input input-field mono-font"
          autoComplete="off"
          spellCheck={false}
        />
        {secret && (
          <button
            type="button"
            onClick={() => setIsVisible(!isVisible)}
            className="btn-remove-row"
            title={isVisible ? 'Hide' : 'Show'}
            aria-label={`${isVisible ? 'Hide' : 'Show'} ${label}`}
          >
            {isVisible
              ? <EyeOff style={{ width: '1rem', height: '1rem' }} />
              : <Eye style={{ width: '1rem', height: '1rem' }} />}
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
    <div className="space-y-4">
      <div className="body-format-bar" style={{ flexWrap: 'wrap' }}>
        <span style={{ fontSize: '11px', color: '#475569', fontWeight: 700, letterSpacing: '0.05em', textTransform: 'uppercase' }}>Type:</span>
        {AUTH_TYPES.map(({ value, label }) => (
          <label key={value} className="radio-label">
            <input
              type="radio"
              name="authType"
              value={value}
              checked={auth.type === value}
              onChange={() => setField('type')(value)}
            />
            {label}
          </label>
        ))}
      </div>

      {auth.type === 'bearer' && (
        <AuthField key="token" label="Token" value={auth.token} onChange={setField('token')} placeholder="Token or {{token}}" secret />
      )}

      {auth.type === 'basic' && (
        <>
          <AuthField key="username" label="Username" value={auth.username} onChange={setField('username')} placeholder="Username" />
          <AuthField key="password" label="Password" value={auth.password} onChange={setField('password')} placeholder="Password" secret />
        </>
      )}

      {auth.type === 'apikey' && (
        <>
          <AuthField key="apiKeyName" label="Key name" value={auth.apiKeyName} onChange={setField('apiKeyName')} placeholder="X-API-Key" />
          <AuthField key="apiKeyValue" label="Key value" value={auth.apiKeyValue} onChange={setField('apiKeyValue')} placeholder="Key or {{api_key}}" secret />
          <label className="form-group auth-field">
            <span className="input-label">Send in</span>
            <select
              value={auth.apiKeyIn}
              onChange={(e) => setField('apiKeyIn')(e.target.value)}
              className="kv-input input-field"
            >
              <option value="header">Header</option>
              <option value="query">Query parameter</option>
            </select>
          </label>
        </>
      )}

      <p style={{ fontSize: '0.7rem', color: '#64748b' }}>
        {auth.type === 'none' && 'This request is sent without added authentication.'}
        {auth.type !== 'none' && (auth.type === 'apikey' && auth.apiKeyIn === 'query'
          ? 'The key is added to the URL when the request is sent.'
          : replacedHeader && `Sent as the ${replacedHeader} header, in place of any ${replacedHeader} row in the Headers tab.`)}
      </p>
    </div>
  );
}

export default AuthForm;
