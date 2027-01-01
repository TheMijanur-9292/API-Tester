import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { parseCurl } from '../utils/curl';

// Opens with `initialText` checked already, so a failed paste shows why it failed
function CurlImport({ initialText, onImport, onClose }) {
  const [text, setText] = useState(initialText);
  const [error, setError] = useState(() => {
    if (!initialText) return null;
    try {
      parseCurl(initialText);
      return null;
    } catch (err) {
      return err.message;
    }
  });

  useEffect(() => {
    const closeOnEscape = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      onImport(parseCurl(text));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="modal-backdrop">
      <form
        onSubmit={handleSubmit}
        className="glass-panel modal-content space-y-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="curl-import-title"
      >
        <div className="modal-header">
          <h3 className="modal-title" id="curl-import-title">Import cURL</h3>
          <button type="button" onClick={onClose} className="btn-remove-row" aria-label="Close">
            <X style={{ width: '1.25rem', height: '1.25rem' }} />
          </button>
        </div>
        <div className="body-textarea-container">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            rows={10}
            className="body-textarea mono-font"
            placeholder={"curl 'https://api.example.com/users' \\\n  -H 'Authorization: Bearer ...' \\\n  --data '{\"name\": \"foo\"}'"}
            aria-label="cURL command"
            aria-invalid={Boolean(error)}
            spellCheck={false}
            autoFocus
          />
        </div>
        {error && <div role="alert" style={{ fontSize: '0.75rem', color: '#f87171' }}>{error}</div>}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
          <p style={{ fontSize: '0.7rem', color: '#64748b' }}>
            This replaces the request you have open. You can also paste a cURL command straight into the URL box.
          </p>
          <button type="submit" disabled={!text.trim()} className="btn-send">Import</button>
        </div>
      </form>
    </div>
  );
}

export default CurlImport;
