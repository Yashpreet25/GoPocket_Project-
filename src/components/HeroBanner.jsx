import { useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import confetti from 'canvas-confetti';
import { PRESET_CHIPS, PRESETS } from '../data/travelData';
import { budgetSlice, toastSlice } from '../store/slices';

export function HeroBanner() {
  const dispatch = useDispatch();
  const activePreset = useSelector((state) => state.budget.activePreset);
  const presetContainerRef = useRef(null);

  const handlePresetClick = (presetKey) => {
    dispatch(budgetSlice.actions.loadPreset(presetKey));
    dispatch(
      toastSlice.actions.addToast({
        type: 'success',
        text: `Loaded ${PRESETS[presetKey].tripName}`
      })
    );
    try {
      confetti({
        particleCount: 45,
        spread: 55,
        origin: { y: 0.6 },
        colors: ['#ff2a85', '#00f0ff', '#ffffff']
      });
    } catch {
      // Ignore in headless test environments
    }
  };

  const scrollPresets = (direction) => {
    if (!presetContainerRef.current) return;
    const amount = direction === 'left' ? -200 : 200;
    presetContainerRef.current.scrollBy({ left: amount, behavior: 'smooth' });
  };

  return (
    <section className="hero-banner" aria-label="Trip Quick Presets">
      <div className="hero-text">
        <h1>
          Plan Your Next <span className="gradient-text-pink">Family Adventure</span>
        </h1>
        <p>
          Explore Kashmir, Himachal, Jaipur, Haridwar, Bali, Dubai, Switzerland, Australia &amp; USA with real-time
          multi-currency budgets, live weather, and instant Boarding Passes.
        </p>
      </div>
      <div className="presets-group">
        <span className="preset-title">
          <i className="fa-solid fa-bolt" aria-hidden="true"></i> Quick Load Presets
        </span>

        <div className="slider-scroll-wrap" style={{ gap: '6px' }}>
          <button
            type="button"
            className="scroll-arrow-btn"
            onClick={() => scrollPresets('left')}
            title="Slide Presets Left"
            aria-label="Scroll presets left"
          >
            <i className="fa-solid fa-chevron-left"></i>
          </button>

          <div className="preset-buttons" ref={presetContainerRef}>
            {PRESET_CHIPS.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className={`preset-chip ${activePreset === chip.key ? 'active' : ''}`}
                onClick={() => handlePresetClick(chip.key)}
              >
                <i className={`fa-solid ${chip.icon}`} aria-hidden="true"></i>
                <span>{chip.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            className="scroll-arrow-btn"
            onClick={() => scrollPresets('right')}
            title="Slide Presets Right"
            aria-label="Scroll presets right"
          >
            <i className="fa-solid fa-chevron-right"></i>
          </button>
        </div>
      </div>
    </section>
  );
}
