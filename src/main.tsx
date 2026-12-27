import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isChunkLoadError, recoverFromStaleChunk } from './utils/lazyWithRetry';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    recoverFromStaleChunk();
  });
  window.addEventListener('unhandledrejection', (event) => {
    if (isChunkLoadError(event.reason)) {
      event.preventDefault();
      recoverFromStaleChunk();
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
