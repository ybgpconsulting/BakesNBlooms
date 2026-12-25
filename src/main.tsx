import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App, {preloadPage} from './App.tsx';
import './index.css';

// After a new version is published, a page left open still asks for the old files. Reload once to pick up the new ones.
window.addEventListener('vite:preloadError', (event) => {
  const key = 'bnb_reloaded_for_update';
  try {
    if (Date.now() - Number(sessionStorage.getItem(key) || 0) < 60_000) return;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

// If the page's code cannot be fetched early, render anyway: the app shows its own loading state.
preloadPage(window.location.pathname).then(render, render);
