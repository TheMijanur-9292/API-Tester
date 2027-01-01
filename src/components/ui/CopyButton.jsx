import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

function CopyButton({ text, label = 'Copy', disabled = false }) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button type="button" className="btn btn-quiet btn-sm" onClick={copy} disabled={disabled}>
      {copied ? <Check /> : <Copy />}
      {copied ? 'Copied' : label}
    </button>
  );
}

export default CopyButton;
