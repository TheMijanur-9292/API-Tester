import { X, Plus, Paperclip } from 'lucide-react';
import { saveFile } from '../utils/fileStore';
import { EMPTY_FORM_ROW } from '../utils/formData';

const formatSize = (bytes) => {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
};

function FormDataTable({ rows, setRows }) {
  const updateRow = (index, changes) =>
    setRows(rows.map((row, i) => (i === index ? { ...row, ...changes } : row)));

  const removeRow = (index) => {
    const remaining = rows.filter((_, i) => i !== index);
    setRows(remaining.length ? remaining : [EMPTY_FORM_ROW]);
  };

  const chooseFile = (index, e) => {
    const file = e.target.files?.[0];
    if (file) updateRow(index, { fileId: saveFile(file), fileName: file.name, fileSize: file.size });
    e.target.value = ''; // so the same file can be picked again after it changes
  };

  return (
    <div className="space-y-3">
      {rows.map((row, index) => (
        <div key={index} className="kv-row">
          <input
            type="checkbox"
            checked={row.active}
            onChange={(e) => updateRow(index, { active: e.target.checked })}
            className="kv-checkbox"
            aria-label="Send this field"
          />
          <input
            type="text"
            placeholder="Field name"
            value={row.key}
            onChange={(e) => updateRow(index, { key: e.target.value })}
            className="kv-input input-field mono-font"
          />
          <select
            value={row.type}
            onChange={(e) => updateRow(index, { type: e.target.value })}
            className="input-field form-type-select"
            aria-label="Field type"
          >
            <option value="text">Text</option>
            <option value="file">File</option>
          </select>
          {row.type === 'file' ? (
            <label className="kv-input input-field file-picker" title={row.fileName}>
              <Paperclip style={{ width: '0.875rem', height: '0.875rem', flexShrink: 0 }} />
              <span className="file-picker-name">{row.fileName || 'Choose a file'}</span>
              {row.fileSize !== undefined && <span className="file-picker-size">{formatSize(row.fileSize)}</span>}
              <input type="file" onChange={(e) => chooseFile(index, e)} />
            </label>
          ) : (
            <input
              type="text"
              placeholder="Value"
              value={row.value}
              onChange={(e) => updateRow(index, { value: e.target.value })}
              className="kv-input input-field mono-font"
            />
          )}
          <button onClick={() => removeRow(index)} className="btn-remove-row" type="button" aria-label="Remove field">
            <X style={{ width: '1rem', height: '1rem' }} />
          </button>
        </div>
      ))}
      <button onClick={() => setRows([...rows, EMPTY_FORM_ROW])} className="btn-add-row" type="button">
        <Plus style={{ width: '0.875rem', height: '0.875rem' }} />
        Add Field
      </button>
    </div>
  );
}

export default FormDataTable;
