import { useState } from 'react';
import Dialog from './ui/Dialog';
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

  const handleSubmit = (e) => {
    e.preventDefault();
    try {
      onImport(parseCurl(text));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Dialog
      title="Import cURL"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button type="submit" form="curl-import" disabled={!text.trim()} className="btn btn-primary">Import</button>
        </>
      }
    >
      <form id="curl-import" onSubmit={handleSubmit} className="field">
        <textarea
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(null);
          }}
          rows={10}
          className="input mono"
          placeholder={"curl 'https://api.example.com/users' \\\n  -H 'Authorization: Bearer ...' \\\n  --data '{\"name\": \"foo\"}'"}
          aria-label="cURL command"
          aria-invalid={Boolean(error)}
          spellCheck={false}
          data-autofocus
        />
        {error && <p role="alert" className="field-error">{error}</p>}
        <p className="field-hint">
          This replaces the request you have open. You can also paste a cURL command straight into the URL box.
        </p>
      </form>
    </Dialog>
  );
}

export default CurlImport;
