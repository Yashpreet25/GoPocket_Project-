import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { APP_NAV_ITEMS } from './Header';

export function FloatingControls() {
  const navigate = useNavigate();
  const location = useLocation();
  const [showTopBtn, setShowTopBtn] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setShowTopBtn(window.scrollY > 250);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentIndex = APP_NAV_ITEMS.findIndex((item) => item.path === location.pathname);
  const activeIdx = currentIndex >= 0 ? currentIndex : 0;

  const handlePrev = () => {
    const prevIndex = (activeIdx - 1 + APP_NAV_ITEMS.length) % APP_NAV_ITEMS.length;
    navigate(APP_NAV_ITEMS[prevIndex].path);
  };

  const handleNext = () => {
    const nextIndex = (activeIdx + 1) % APP_NAV_ITEMS.length;
    navigate(APP_NAV_ITEMS[nextIndex].path);
  };

  return (
    <div className="floating-cockpit-right">
      <div className="stepper-dock">
        <button type="button" className="dock-btn prev" onClick={handlePrev} title="Previous Page">
          <i className="fa-solid fa-chevron-left"></i>
          <span>Prev</span>
        </button>

        <div className="dock-indicator">
          <span className="dock-indicator-step">
            {activeIdx + 1} / {APP_NAV_ITEMS.length}
          </span>
          <div className="dock-indicator-dots">
            {APP_NAV_ITEMS.map((_, i) => (
              <div key={i} className={`dock-dot ${i === activeIdx ? 'active' : ''}`}></div>
            ))}
          </div>
        </div>

        <button type="button" className="dock-btn" onClick={handleNext} title="Next Page">
          <span>Next</span>
          <i className="fa-solid fa-chevron-right"></i>
        </button>
      </div>

      <button
        type="button"
        className={`scroll-to-top-btn ${showTopBtn ? 'visible' : ''}`}
        onClick={scrollToTop}
        title="Scroll to Top"
        aria-label="Scroll to top"
      >
        <i className="fa-solid fa-arrow-up"></i>
        <span>Top</span>
      </button>
    </div>
  );
}
