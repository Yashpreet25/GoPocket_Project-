import React, { useEffect } from 'react';

/**
 * Reusable accessible Modal dialog with Escape key & backdrop close support.
 */
export function Modal({ isOpen, onClose, title, icon, maxWidth = '780px', children }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="receipt-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="receipt-modal-card"
        style={{ maxWidth }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-top-bar">
          <div className="modal-title-wrap">
            {icon && <i className={icon} style={{ color: 'var(--blue-cyan)', fontSize: '1.35rem' }} aria-hidden="true"></i>}
            <h2>{title}</h2>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm modal-close-btn"
            onClick={onClose}
            aria-label="Close modal"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Reusable FormField component with label, icon, inline validation error, and optional badge.
 */
export function FormField({
  id,
  label,
  badge,
  icon,
  prefix,
  error,
  children
}) {
  return (
    <div className="form-group">
      {label && (
        <label htmlFor={id} className="form-label">
          <span>{label}</span>
          {badge !== undefined && <span className="value-badge">{badge}</span>}
        </label>
      )}
      <div className={icon || prefix ? 'input-with-icon' : ''}>
        {icon && <i className={icon} aria-hidden="true"></i>}
        {prefix && !icon && <span className="input-prefix-sym">{prefix}</span>}
        {children}
      </div>
      {error && (
        <p className="field-error-msg" role="alert">
          <i className="fa-solid fa-circle-exclamation"></i> {error}
        </p>
      )}
    </div>
  );
}

/**
 * Reusable Tabs component (accessible role=tablist).
 */
export function Tabs({ tabs, activeTab, onChange }) {
  return (
    <div className="ui-tabs-bar" role="tablist">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`ui-tab-pill ${isActive ? 'active' : ''}`}
            onClick={() => onChange(tab.id)}
          >
            {tab.icon && <i className={tab.icon} aria-hidden="true"></i>}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Reusable Dropdown Menu component for quick actions.
 */
export function Dropdown({ label, icon, items, align = 'right' }) {
  const [open, setOpen] = React.useState(false);
  const wrapRef = React.useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="ui-dropdown" ref={wrapRef}>
      <button
        type="button"
        className="btn btn-outline btn-sm"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {icon && <i className={icon} aria-hidden="true"></i>}
        <span>{label}</span>
        <i className={`fa-solid fa-chevron-${open ? 'up' : 'down'}`} style={{ fontSize: '0.68rem' }}></i>
      </button>
      {open && (
        <div className={`ui-dropdown-menu align-${align}`} role="menu">
          {items.map((item, idx) => (
            <button
              key={idx}
              type="button"
              role="menuitem"
              className="ui-dropdown-item"
              onClick={() => {
                setOpen(false);
                item.onClick();
              }}
            >
              {item.icon && <i className={item.icon} aria-hidden="true"></i>}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Reusable GlassCard wrapper.
 */
export function GlassCard({ title, icon, rightSlot, className = '', children }) {
  return (
    <section className={`glass-card ${className}`}>
      {title && (
        <div className="card-header">
          <h2 className="card-title">
            {icon && <i className={icon} aria-hidden="true"></i>}
            <span>{title}</span>
          </h2>
          {rightSlot}
        </div>
      )}
      {children}
    </section>
  );
}
