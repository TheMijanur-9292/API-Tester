import React, { useState } from 'react';
import { History, FolderHeart, Trash2, Search, Download, Upload, Plus, Play, ListChecks, Save, X } from 'lucide-react';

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
  const [collectionName, setCollectionName] = useState('');
  const [showSaveForm, setShowSaveForm] = useState(false);

  // Filter history
  const filteredHistory = history.filter(item => 
    item.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.method.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filter collections
  const filteredCollections = collections.filter(item => 
    item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.url.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.method.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSaveCollection = (e) => {
    e.preventDefault();
    if (!collectionName.trim()) return;
    saveRequestToCollection(collectionName.trim(), currentRequestState);
    setCollectionName('');
    setShowSaveForm(false);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        importData(data);
      } catch (err) {
        alert('Invalid JSON file format.');
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  return (
    <aside className="sidebar">
      {/* Search and Tabs */}
      <div className="sidebar-search-area">
        <div className="search-box">
          <Search className="search-icon" />
          <input
            type="text"
            placeholder="Search URL, method or name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="sidebar-tabs">
          <button
            onClick={() => setActiveTab('history')}
            className={`sidebar-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          >
            <History style={{ width: '0.875rem', height: '0.875rem' }} />
            <span>History</span>
          </button>
          <button
            onClick={() => setActiveTab('collections')}
            className={`sidebar-tab-btn ${activeTab === 'collections' ? 'active' : ''}`}
          >
            <FolderHeart style={{ width: '0.875rem', height: '0.875rem' }} />
            <span>Collections</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="sidebar-content">
        {activeTab === 'history' ? (
          <div className="tab-pane">
            <div className="pane-header">
              <span className="pane-title">Recent Requests</span>
              {history.length > 0 && (
                <button onClick={clearHistory} className="btn-clear-history">
                  <Trash2 style={{ width: '0.875rem', height: '0.875rem' }} />
                  Clear All
                </button>
              )}
            </div>

            {filteredHistory.length === 0 ? (
              <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                <p style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  {searchQuery ? 'No matching requests' : 'No recent requests'}
                </p>
                {!searchQuery && (
                  <p style={{ fontSize: '0.65rem', color: '#475569', marginTop: '0.25rem' }}>
                    Tested endpoints will appear here
                  </p>
                )}
              </div>
            ) : (
              <div className="history-list">
                {filteredHistory.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => loadRequest(item)}
                    className="history-item"
                  >
                    <div className="history-item-header">
                      <span className={`method-badge method-${item.method}`}>{item.method}</span>
                      <span style={{ fontSize: '10px', color: '#475569' }}>{item.timestamp}</span>
                    </div>
                    <span className="history-url mono-font">{item.url}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="tab-pane">
            <div className="pane-header">
              <span className="pane-title">Saved Collections</span>
              <button 
                onClick={() => setShowSaveForm(!showSaveForm)}
                className="btn-add-collection-toggle"
                title="Save current request to collections"
              >
                {showSaveForm ? <X style={{ width: '0.875rem', height: '0.875rem' }} /> : <Plus style={{ width: '0.875rem', height: '0.875rem' }} />}
                <span>Save Current</span>
              </button>
            </div>

            {showSaveForm && (
              <form onSubmit={handleSaveCollection} className="save-collection-form">
                <input
                  type="text"
                  placeholder="Request name (e.g. Get Users)"
                  value={collectionName}
                  onChange={(e) => setCollectionName(e.target.value)}
                  className="input-field col-name-input"
                  required
                />
                <button type="submit" className="btn-save-submit">
                  Save
                </button>
              </form>
            )}

            {(filteredCollections.length > 0 || runReport) && (
              <div className="run-bar">
                {filteredCollections.length > 0 && (
                  <button
                    onClick={() => runCollection(filteredCollections)}
                    disabled={Boolean(runReport?.running)}
                    className="btn-add-collection-toggle"
                    title="Send these requests one by one and check their tests"
                  >
                    <Play style={{ width: '0.875rem', height: '0.875rem' }} />
                    <span>
                      {runReport?.running ? 'Running...' : searchQuery ? `Run Matching (${filteredCollections.length})` : `Run All (${filteredCollections.length})`}
                    </span>
                  </button>
                )}
                {runReport && showRunReport && (
                  <button onClick={showRunReport} className="btn-add-collection-toggle">
                    <ListChecks style={{ width: '0.875rem', height: '0.875rem' }} />
                    <span>View Report</span>
                  </button>
                )}
              </div>
            )}

            {filteredCollections.length === 0 ? (
              <div className="empty-state" style={{ padding: '2rem 1rem' }}>
                <p style={{ fontSize: '0.75rem', color: '#64748b' }}>
                  {searchQuery ? 'No matching collections' : 'No saved requests'}
                </p>
                {!searchQuery && (
                  <p style={{ fontSize: '0.65rem', color: '#475569', marginTop: '0.25rem' }}>
                    Save a request to access it quickly later
                  </p>
                )}
              </div>
            ) : (
              <div className="collections-list">
                {filteredCollections.map((item) => (
                  <div key={item.id} className="collection-item">
                    <div className="collection-item-header">
                      <span className="collection-name">{item.name}</span>
                      <div className="collection-actions">
                        {item.id === loadedCollectionId && (
                          <button
                            onClick={() => updateRequestInCollection(item.id, currentRequestState)}
                            className="btn-collection-action load-btn"
                            title="Save changes to this request"
                          >
                            <Save style={{ width: '0.75rem', height: '0.75rem' }} />
                          </button>
                        )}
                        <button
                          onClick={() => loadRequest(item)}
                          className="btn-collection-action load-btn"
                          title="Load request"
                        >
                          <Play style={{ width: '0.75rem', height: '0.75rem' }} />
                        </button>
                        <button
                          onClick={() => deleteRequestFromCollection(item.id)}
                          className="btn-collection-action delete-btn"
                          title="Delete request"
                        >
                          <Trash2 style={{ width: '0.75rem', height: '0.75rem' }} />
                        </button>
                      </div>
                    </div>
                    <div className="collection-details">
                      <span className={`method-badge method-${item.method}`}>{item.method}</span>
                      <span className="collection-url mono-font">{item.url}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Import/Export Footer */}
      <div className="sidebar-footer">
        <button onClick={exportData} className="btn-footer-action">
          <Download style={{ width: '0.875rem', height: '0.875rem' }} />
          <span>Export JSON</span>
        </button>
        <label className="btn-footer-action cursor-pointer">
          <Upload style={{ width: '0.875rem', height: '0.875rem' }} />
          <span>Import JSON</span>
          <input
            type="file"
            accept=".json"
            onChange={handleImportFile}
            style={{ display: 'none' }}
          />
        </label>
      </div>
    </aside>
  );
}

export default Sidebar;
