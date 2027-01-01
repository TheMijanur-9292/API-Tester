// items: [{ id, label, count?, note?, tone? }]. note is short text after the label, coloured by tone.
function Tabs({ label, items, value, onChange }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          aria-selected={value === item.id}
          className="tab"
          onClick={() => onChange(item.id)}
        >
          {item.label}
          {item.count > 0 && <span className="tab-count">{item.count}</span>}
          {item.note && <span className={`tab-count ${item.tone || ''}`}>{item.note}</span>}
        </button>
      ))}
    </div>
  );
}

export default Tabs;
