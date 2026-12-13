import { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';

const UIOverlayContext = createContext(null);

function getInitialTheme() {
  if (typeof window === 'undefined') return 'dark';
  const saved = window.localStorage.getItem('gopocket_theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return 'dark';
}

/**
 * Context API provider managing modal state, compact/expanded UI preferences,
 * and Dark / Light theme state synced to localStorage and `data-theme`.
 */
export function UIOverlayProvider({ children }) {
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState('login');
  const [authRedirectPath, setAuthRedirectPath] = useState(null);
  const [compactMetrics, setCompactMetrics] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem('gopocket_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const openAuthModal = useCallback((tab = 'login', redirectPath = null) => {
    setAuthInitialTab(tab);
    setAuthRedirectPath(redirectPath);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthRedirectPath(null);
  }, []);

  const toggleCompactMetrics = useCallback(() => {
    setCompactMetrics((prev) => !prev);
  }, []);

  const value = useMemo(
    () => ({
      authModalOpen,
      authInitialTab,
      authRedirectPath,
      compactMetrics,
      theme,
      toggleTheme,
      openAuthModal,
      closeAuthModal,
      toggleCompactMetrics
    }),
    [
      authModalOpen,
      authInitialTab,
      authRedirectPath,
      compactMetrics,
      theme,
      toggleTheme,
      openAuthModal,
      closeAuthModal,
      toggleCompactMetrics
    ]
  );

  return <UIOverlayContext.Provider value={value}>{children}</UIOverlayContext.Provider>;
}

export function useUIOverlay() {
  const ctx = useContext(UIOverlayContext);
  if (!ctx) {
    throw new Error('useUIOverlay must be used inside UIOverlayProvider');
  }
  return ctx;
}
