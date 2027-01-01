import Dialog from './ui/Dialog';

// Asks before a destructive query runs. Escape and Cancel both leave the database untouched.
function ConfirmQueryDialog({ operations, query, onConfirm, onCancel }) {
  return (
    <Dialog
      title="Run this destructive query?"
      small
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn" onClick={onCancel} data-autofocus>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>Run anyway</button>
        </>
      }
    >
      <div className="stack">
        <ul className="bullets">
          {operations.map((text) => <li key={text}>{text}</li>)}
        </ul>
        <div className="box">
          <pre className="code" style={{ maxHeight: 200, overflow: 'auto' }}>
            {typeof query === 'string' ? query : JSON.stringify(query, null, 2)}
          </pre>
        </div>
        <p>It runs on your real database, and you may not be able to undo it.</p>
      </div>
    </Dialog>
  );
}

export default ConfirmQueryDialog;
