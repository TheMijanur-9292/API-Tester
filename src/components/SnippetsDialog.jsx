import { useState } from 'react';
import Dialog from './ui/Dialog';
import Segmented from './ui/Segmented';
import CopyButton from './ui/CopyButton';

const LANGUAGES = [
  { id: 'fetch', label: 'Fetch' },
  { id: 'axios', label: 'Axios' },
  { id: 'python', label: 'Python' },
  { id: 'curl', label: 'cURL' }
];

// generate() returns { fetch, axios, python, curl }, or throws if the request is not valid
function SnippetsDialog({ generate, onClose }) {
  const [language, setLanguage] = useState('fetch');

  let code = '';
  let problem = null;
  try {
    code = generate()[language];
  } catch (err) {
    problem = err.message;
  }

  return (
    <Dialog title="Request as code" onClose={onClose}>
      <div className="section-head">
        <Segmented label="Language" items={LANGUAGES} value={language} onChange={setLanguage} />
        <CopyButton text={code} disabled={Boolean(problem)} />
      </div>
      {problem ? (
        <p className="field-error" style={{ marginTop: 16 }}>{problem}</p>
      ) : (
        <div className="box" style={{ marginTop: 12 }}>
          <pre className="code">{code}</pre>
        </div>
      )}
    </Dialog>
  );
}

export default SnippetsDialog;
