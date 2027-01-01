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

// snippets: { fetch, axios, python, curl }. problem: why no snippet can be made, if any.
function SnippetsDialog({ snippets, problem, onClose }) {
  const [language, setLanguage] = useState('fetch');

  return (
    <Dialog title="Request as code" onClose={onClose}>
      <div className="section-head">
        <Segmented label="Language" items={LANGUAGES} value={language} onChange={setLanguage} />
        <CopyButton text={snippets[language]} disabled={Boolean(problem)} />
      </div>
      {problem ? (
        <p className="field-error" style={{ marginTop: 16 }}>{problem}. Fix it to see the code.</p>
      ) : (
        <div className="box" style={{ marginTop: 12 }}>
          <pre className="code">{snippets[language]}</pre>
        </div>
      )}
    </Dialog>
  );
}

export default SnippetsDialog;
