import { useState } from 'react';
import { ChevronRight } from 'lucide-react';

const valueClass = (value) => {
  if (typeof value === 'string') return 'tok-string';
  if (typeof value === 'number') return 'tok-number';
  return 'tok-literal';
};

function JsonTreeNode({ data, label }) {
  const [isExpanded, setIsExpanded] = useState(true);

  if (data === null || typeof data !== 'object') {
    return (
      <div className="tree-leaf">
        <span className="tok-key">{label}</span>
        <span className="tok-meta">: </span>
        <span className={valueClass(data)}>{JSON.stringify(data)}</span>
      </div>
    );
  }

  const keys = Object.keys(data);

  return (
    <div>
      <button
        type="button"
        className="tree-toggle"
        aria-expanded={isExpanded}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <ChevronRight />
        <span className="tok-key">{label}</span>
        <span className="tok-meta">{Array.isArray(data) ? `[${keys.length}]` : `{${keys.length}}`}</span>
      </button>
      {isExpanded && (
        <div className="tree-children">
          {keys.map((k) => (
            <JsonTreeNode key={k} label={k} data={data[k]} />
          ))}
        </div>
      )}
    </div>
  );
}

function JsonTree({ data }) {
  return (
    <div className="tree">
      <JsonTreeNode label="root" data={data} />
    </div>
  );
}

export default JsonTree;
