import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

// Asks before a destructive query runs. showModal() keeps the keyboard focus
// inside the dialog, and Escape cancels.
function ConfirmQueryDialog({ operations, query, onConfirm, onCancel }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="confirm-query-dialog"
      aria-labelledby="confirm-query-title"
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <div className="confirm-query-header">
        <AlertTriangle aria-hidden="true" />
        <h3 id="confirm-query-title">Run this destructive query?</h3>
      </div>

      <ul className="confirm-query-reasons">
        {operations.map((text) => <li key={text}>{text}</li>)}
      </ul>

      <pre className="confirm-query-preview mono-font">
        {typeof query === 'string' ? query : JSON.stringify(query, null, 2)}
      </pre>

      <p className="confirm-query-note">It runs on your real database, and you may not be able to undo it.</p>

      <div className="confirm-query-actions">
        <button type="button" className="confirm-query-cancel" onClick={onCancel} autoFocus>Cancel</button>
        <button type="button" className="confirm-query-run" onClick={onConfirm}>Run anyway</button>
      </div>
    </dialog>
  );
}

export default ConfirmQueryDialog;
