import { useState } from 'react';
import { Trash2, Search, Download, Upload, Plus, Play, ListChecks, Save } from 'lucide-react';
import Tabs from './ui/Tabs';
import Dialog from './ui/Dialog';

// The path tells requests apart better than the host, so it goes first
const splitUrl = (url) => {
  const [, host, path] = url.match(/^(?:https?:\/\/)?([^/?#]*)(.*)$/s) || [null, '', url];
  return path && path !== '/' ? { title: path, host } : { title: host || url, host: '' };
};

function Sidebar({
  history,
  clearHistory,
  loadRequest,
  collections,
  saveRequestToCollection,
  updateRequestInCollection,
  loadedCollectionId,
  runCollection,
  runReport,
  showRunReport,
  deleteRequestFromCollection,
  currentRequestState,
  importData,
  exportData
}) {
  const [activeTab, setActiveTab] = useState('history'); // 'history' | 'collections'
  const [searchQuery, setSearchQuery] = useState('');
  const [requestName, setRequestName] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  const matches = (...fields) => fields.some((f) => f.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredHistory = history.filter((item) => matches(item.url, item.method));
  const filteredCollections = collections.filter((item) => matches(item.name, item.url, item.method));

  const handleSave = (e) => {
    e.preventDefault();
    if (!requestName.trim()) return;
    saveRequestToCollection(requestName.trim(), currentRequestState);
    setRequestName('');
    setShowSaveDialog(false);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        importData(JSON.parse(event.target.result));
      } catch {
        alert('Invalid JSON file format.');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  return (
    <aside className="sidebar" aria-label="Requests">
      <div className="sidebar-head">
        <Tabs
          label="Requests"
          items={[
            { id: 'history', label: 'History' },
            { id: 'collections', label: 'Saved', count: collections.length }
          ]}
          value={activeTab}
          onChange={setActiveTab}
        />
      </div>

      <div className="sidebar-tools">
        <div className="search">
          <Search />
          <input
            type="search"
            placeholder="Filter"
            aria-label="Filter requests"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input"
          />
        </div>
        {activeTab === 'collections' && (
          <button type="button" className="btn" onClick={() => setShowSaveDialog(true)} title="Save the current request">
            <Plus />
            Save
          </button>
        )}
        {activeTab === 'history' && history.length > 0 && (
          <button
            type="button"
            className="btn btn-quiet btn-icon is-danger"
            onClick={clearHistory}
            title="Clear history"
            aria-label="Clear history"
          >
            <Trash2 />
          </button>
        )}
      </div>

      {activeTab === 'history' && (
        filteredHistory.length === 0 ? (
          <div className="empty">
            {searchQuery ? 'No matching requests.' : 'Requests you send appear here.'}
          </div>
        ) : (
          <ul className="sidebar-list">
            {filteredHistory.map((item) => (
              <li key={item.id} className="row">
                <button type="button" className="row-main" onClick={() => loadRequest(item)} title={item.url}>
                  <span className={`method method-${item.method}`}>{item.method}</span>
                  <span className="row-text">
                    <span className="row-title">{splitUrl(item.url).title}</span>
                    <span className="row-sub">{[splitUrl(item.url).host, item.timestamp].filter(Boolean).join(', ')}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )
      )}

      {activeTab === 'collections' && (filteredCollections.length > 0 || runReport) && (
        <div className="run-bar">
          {filteredCollections.length > 0 && (
            <button
              type="button"
              onClick={() => runCollection(filteredCollections)}
              disabled={Boolean(runReport?.running)}
              className="btn btn-sm"
              title="Send these requests one by one and check their tests"
            >
              <Play />
              {runReport?.running
                ? 'Running'
                : `${searchQuery ? 'Run matching' : 'Run all'} (${filteredCollections.length})`}
            </button>
          )}
          {runReport && showRunReport && (
            <button type="button" onClick={showRunReport} className="btn btn-quiet btn-sm">
              <ListChecks />
              View report
            </button>
          )}
        </div>
      )}

      {activeTab === 'collections' && (
        filteredCollections.length === 0 ? (
          <div className="empty">
            {searchQuery ? 'No matching requests.' : 'Save a request to reuse it later.'}
          </div>
        ) : (
          <ul className="sidebar-list">
            {filteredCollections.map((item) => (
              <li key={item.id} className={`row ${item.id === loadedCollectionId ? 'is-active' : ''}`}>
                <button type="button" className="row-main" onClick={() => loadRequest(item)} title={item.url}>
                  <span className={`method method-${item.method}`}>{item.method}</span>
                  <span className="row-text">
                    <span className="row-title">{item.name}</span>
                    <span className="row-sub">{item.url.replace(/^https?:\/\//, '')}</span>
                  </span>
                </button>
                <span className="row-actions">
                  {item.id === loadedCollectionId && (
                    <button
                      type="button"
                      className="btn btn-quiet btn-icon btn-sm"
                      onClick={() => updateRequestInCollection(item.id, currentRequestState)}
                      title="Save changes to this request"
                      aria-label={`Save changes to ${item.name}`}
                    >
                      <Save />
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-quiet btn-icon btn-sm is-danger"
                    onClick={() => deleteRequestFromCollection(item.id)}
                    aria-label={`Delete ${item.name}`}
                  >
                    <Trash2 />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )
      )}

      <div className="sidebar-foot">
        <label className="btn btn-quiet btn-sm" title="Import history, saved requests and environments">
          <Upload />
          Import
          <input type="file" accept=".json" onChange={handleImportFile} className="sr-only" />
        </label>
        <button
          type="button"
          onClick={exportData}
          className="btn btn-quiet btn-sm"
          title="Export history, saved requests and environments"
        >
          <Download />
          Export
        </button>
      </div>

      {showSaveDialog && (
        <Dialog title="Save request" small onClose={() => setShowSaveDialog(false)}>
          <form onSubmit={handleSave} className="stack">
            <label className="field">
              <span className="field-label">Name</span>
              <input
                type="text"
                placeholder="Get users"
                value={requestName}
                onChange={(e) => setRequestName(e.target.value)}
                className="input"
                data-autofocus
                required
              />
              <span className="field-hint mono">{currentRequestState.method} {currentRequestState.url}</span>
            </label>
            <div className="actions" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setShowSaveDialog(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </Dialog>
      )}
    </aside>
  );
}

export default Sidebar;
