import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toastSlice } from '../store/slices';

export function ToastContainer() {
  const dispatch = useDispatch();
  const toasts = useSelector((state) => state.toast.toasts);

  useEffect(() => {
    if (toasts.length > 0) {
      const timer = setTimeout(() => {
        dispatch(toastSlice.actions.removeToast(toasts[0].id));
      }, 3400);
      return () => clearTimeout(timer);
    }
  }, [toasts, dispatch]);

  return (
    <div className="toast-container" aria-live="polite" aria-atomic="true">
      {toasts.map((t) => (
        <div key={t.id} className={`toast-card ${t.type}`} role="status">
          <i
            className={`fa-solid ${
              t.type === 'success'
                ? 'fa-circle-check'
                : t.type === 'error'
                ? 'fa-circle-exclamation'
                : 'fa-bell'
            }`}
            style={{
              color:
                t.type === 'success'
                  ? 'var(--green-success)'
                  : t.type === 'error'
                  ? 'var(--red-danger)'
                  : 'var(--blue-cyan)'
            }}
          ></i>
          <span className="toast-text">{t.text}</span>
          <button
            type="button"
            className="toast-dismiss"
            onClick={() => dispatch(toastSlice.actions.removeToast(t.id))}
            aria-label="Dismiss notification"
          >
            <i className="fa-solid fa-xmark"></i>
          </button>
        </div>
      ))}
    </div>
  );
}
