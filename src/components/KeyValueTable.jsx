import React from 'react';
import { X, Plus } from 'lucide-react';

function KeyValueTable({
  rows,
  onChange,
  onAdd,
  onRemove,
  placeholderKey = 'Key',
  placeholderValue = 'Value',
  buttonText = 'Add Row'
}) {
  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={index} className="kv-row">
          <input
            type="checkbox"
            checked={row.active}
            onChange={(e) => onChange(index, 'active', e.target.checked)}
            className="kv-checkbox"
          />
          <input
            type="text"
            placeholder={placeholderKey}
            value={row.key}
            onChange={(e) => onChange(index, 'key', e.target.value)}
            className="kv-input input-field mono-font"
          />
          <input
            type="text"
            placeholder={placeholderValue}
            value={row.value}
            onChange={(e) => onChange(index, 'value', e.target.value)}
            className="kv-input input-field mono-font"
          />
          <button
            onClick={() => onRemove(index)}
            className="btn-remove-row"
            type="button"
          >
            <X style={{ width: '1rem', height: '1rem' }} />
          </button>
        </div>
      ))}
      <button onClick={onAdd} className="btn-add-row" type="button">
        <Plus style={{ width: '0.875rem', height: '0.875rem' }} />
        {buttonText}
      </button>
    </div>
  );
}

export default KeyValueTable;
