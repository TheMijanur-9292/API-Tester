import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

// A modal dialog. An element marked data-autofocus gets the focus first. Render it only while it is open; Escape and the close button call onClose.
function Dialog({ title, onClose, footer, small = false, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('[data-autofocus]')?.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={`dialog ${small ? 'dialog-sm' : ''}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // File inputs inside the dialog also fire a bubbling cancel event
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-head">
        <h2 className="dialog-title" id={titleId}>{title}</h2>
        <button type="button" className="btn btn-quiet btn-icon btn-sm" onClick={onClose} aria-label="Close">
          <X />
        </button>
      </div>
      <div className="dialog-body">{children}</div>
      {footer && <div className="dialog-foot">{footer}</div>}
    </dialog>
  );
}

export default Dialog;
