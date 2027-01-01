import { X, Plus } from 'lucide-react';

function KeyValueTable({
  rows,
  onChange,
  onAdd,
  onRemove,
  placeholderKey = 'Key',
  placeholderValue = 'Value',
  buttonText = 'Add row',
  canDisable = true
}) {
  const layout = canDisable ? '' : 'no-check';

  return (
    <div>
      <div className="kv">
        <div className={`kv-row kv-head ${layout}`} aria-hidden="true">
          {canDisable && <span />}
          <span>{placeholderKey}</span>
          <span>{placeholderValue}</span>
        </div>
        {rows.map((row, index) => (
          <div key={index} className={`kv-row ${layout} ${canDisable && !row.active ? 'is-off' : ''}`}>
            {canDisable && (
              <input
                type="checkbox"
                checked={row.active}
                onChange={(e) => onChange(index, 'active', e.target.checked)}
                aria-label={`Use ${row.key || 'this row'}`}
              />
            )}
            <input
              type="text"
              value={row.key}
              onChange={(e) => onChange(index, 'key', e.target.value)}
              className="input"
              aria-label={placeholderKey}
              spellCheck={false}
            />
            <input
              type="text"
              value={row.value}
              onChange={(e) => onChange(index, 'value', e.target.value)}
              className="input"
              aria-label={placeholderValue}
              spellCheck={false}
            />
            <button
              type="button"
              onClick={() => onRemove(index)}
              className="btn btn-quiet btn-icon btn-sm is-danger"
              aria-label={`Remove ${row.key || 'this row'}`}
            >
              <X />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={onAdd} className="btn btn-quiet btn-sm kv-add">
        <Plus />
        {buttonText}
      </button>
    </div>
  );
}

export default KeyValueTable;
