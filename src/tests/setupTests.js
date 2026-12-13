import '@testing-library/jest-dom';
import { TextEncoder, TextDecoder } from 'util';

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// Mock Canvas getContext & Chart.js for jsdom UI tests
HTMLCanvasElement.prototype.getContext = () => ({
  fillRect: () => {},
  clearRect: () => {},
  getImageData: () => ({ data: [] }),
  putImageData: () => {},
  createImageData: () => [],
  setTransform: () => {},
  drawImage: () => {},
  save: () => {},
  fillText: () => {},
  restore: () => {},
  beginPath: () => {},
  moveTo: () => {},
  lineTo: () => {},
  closePath: () => {},
  stroke: () => {},
  translate: () => {},
  scale: () => {},
  rotate: () => {},
  arc: () => {},
  fill: () => {},
  measureText: () => ({ width: 0 }),
  transform: () => {},
  rect: () => {},
  clip: () => {}
});

jest.mock('chart.js/auto', () => {
  return jest.fn().mockImplementation(() => ({
    data: { labels: [], datasets: [{ data: [], backgroundColor: [] }] },
    options: { plugins: { tooltip: { callbacks: {} } } },
    update: jest.fn(),
    destroy: jest.fn()
  }));
});

jest.mock('canvas-confetti', () => jest.fn());
