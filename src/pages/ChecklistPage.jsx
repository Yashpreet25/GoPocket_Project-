import { useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { checklistSlice, toastSlice } from '../store/slices';

const CHECKLIST_CATEGORIES = [
  'Documents & Cards',
  'Apparel & Footwear',
  'Health & First Aid',
  'Electronics & Tech',
  'Kids & Family Specials',
  'Custom Essentials'
];

export default function ChecklistPage() {
  const dispatch = useDispatch();
  const items = useSelector((state) => state.checklist.items);
  const [customText, setCustomText] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Custom Essentials');
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState('');

  const totalItems = items.length;
  const completedItems = items.filter((i) => i.done).length;
  const percent = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const categories = useMemo(() => [...new Set(items.map((i) => i.category))], [items]);

  const handleAdd = (e) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;
    dispatch(checklistSlice.actions.addItem({ text: trimmed, category: selectedCategory }));
    dispatch(toastSlice.actions.addToast({ type: 'success', text: `Added to checklist: ${trimmed}` }));
    setCustomText('');
  };

  return (
    <div className="page-fade-in">
      <div className="checklist-container">
        <div className="checklist-progress-card">
          <div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: '0.4rem' }}>
              Family Travel <span className="gradient-text-pink">Preparation Checklist</span>
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Never leave essential documents, emergency medicines, or kids entertainment behind.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.85rem', flexWrap: 'wrap' }}>
              {completedItems > 0 && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    dispatch(checklistSlice.actions.clearCompleted());
                    dispatch(toastSlice.actions.addToast({ type: 'info', text: 'Cleared packed items.' }));
                  }}
                >
                  <i className="fa-solid fa-broom"></i> Clear Packed ({completedItems})
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  dispatch(checklistSlice.actions.resetChecklist());
                  dispatch(toastSlice.actions.addToast({ type: 'info', text: 'Restored default packing checklist.' }));
                }}
              >
                <i className="fa-solid fa-rotate-left"></i> Restore Defaults
              </button>
            </div>
          </div>
          <div style={{ textAlign: 'right', minWidth: '160px' }}>
            <div style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'var(--font-heading)', color: 'var(--pink-light)' }}>
              {percent}%
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {completedItems} of {totalItems} items packed
            </div>
          </div>
        </div>

        <form className="add-item-bar" onSubmit={handleAdd} style={{ flexWrap: 'wrap' }}>
          <select
            aria-label="Checklist item category"
            className="select-control"
            style={{ maxWidth: '210px' }}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            {CHECKLIST_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            className="input-control"
            style={{ flex: 1, minWidth: '220px' }}
            placeholder="Add custom item to checklist (e.g. Swim Goggles, Board Games)..."
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
          />
          <button type="submit" className="btn btn-primary" style={{ whiteSpace: 'nowrap' }}>
            <i className="fa-solid fa-plus"></i> Add Item
          </button>
        </form>

        <div id="checklist-groups-container">
          {categories.map((cat) => (
            <div key={cat} className="checklist-group">
              <h3 className="category-title">
                <i className="fa-solid fa-tag" aria-hidden="true"></i> {cat}
              </h3>
              {items
                .filter((i) => i.category === cat)
                .map((item) => (
                  <div
                    key={item.id}
                    className={`checklist-item ${item.done ? 'done' : ''}`}
                    onClick={() => {
                      if (editingId !== item.id) {
                        dispatch(checklistSlice.actions.toggleItem(item.id));
                      }
                    }}
                  >
                    {editingId === item.id ? (
                      <div
                        style={{ display: 'flex', gap: '0.5rem', flex: 1 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          className="input-control"
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            if (editText.trim()) {
                              dispatch(checklistSlice.actions.updateItem({ id: item.id, text: editText.trim() }));
                            }
                            setEditingId(null);
                          }}
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="chk-label">
                          <div className="custom-checkbox">
                            {item.done && <i className="fa-solid fa-check"></i>}
                          </div>
                          <span className="chk-text">{item.text}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <button
                            type="button"
                            className="btn-delete-item"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingId(item.id);
                              setEditText(item.text);
                            }}
                            title="Edit item"
                          >
                            <i className="fa-solid fa-pen"></i>
                          </button>
                          <button
                            type="button"
                            className="btn-delete-item"
                            onClick={(e) => {
                              e.stopPropagation();
                              dispatch(checklistSlice.actions.deleteItem(item.id));
                              dispatch(toastSlice.actions.addToast({ type: 'info', text: 'Removed item from checklist.' }));
                            }}
                            title="Remove item"
                          >
                            <i className="fa-solid fa-trash-can"></i>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
