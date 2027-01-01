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
    <div>
      <div className="kv">
        {rows.map((row, index) => (
          <div key={index} className={`kv-row has-type ${row.active ? '' : 'is-off'}`}>
            <input
              type="checkbox"
              checked={row.active}
              onChange={(e) => updateRow(index, { active: e.target.checked })}
              aria-label="Send this field"
            />
            <input
              type="text"
              placeholder="Field name"
              value={row.key}
              onChange={(e) => updateRow(index, { key: e.target.value })}
              className="input"
              aria-label="Field name"
              spellCheck={false}
            />
            <select
              value={row.type}
              onChange={(e) => updateRow(index, { type: e.target.value })}
              className="input"
              aria-label="Field type"
            >
              <option value="text">Text</option>
              <option value="file">File</option>
            </select>
            {row.type === 'file' ? (
              <label className="input file-picker" title={row.fileName}>
                <Paperclip size={14} />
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
                className="input"
                aria-label="Field value"
                spellCheck={false}
              />
            )}
            <button
              type="button"
              onClick={() => removeRow(index)}
              className="btn btn-quiet btn-icon btn-sm is-danger"
              aria-label="Remove field"
            >
              <X />
            </button>
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setRows([...rows, EMPTY_FORM_ROW])} className="btn btn-quiet btn-sm kv-add">
        <Plus />
        Add field
      </button>
    </div>
  );
}

export default FormDataTable;
