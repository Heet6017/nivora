import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource-variable/unbounded';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './styles.css';
import './motion.css';
import { Root } from './routes';

const root = document.getElementById('root');
if (!root) throw new Error('Root element missing');

const app = (
  <StrictMode>
    <BrowserRouter>
      <Root />
    </BrowserRouter>
  </StrictMode>
);

// Public pages arrive prerendered; hydrate them so crawlers and people see content at once.
if (root.hasChildNodes()) hydrateRoot(root, app);
else createRoot(root).render(app);
