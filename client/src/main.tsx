import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import { reportClientError } from './lib/logger.js';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary onError={(error, stack) => reportClientError('ErrorBoundary', error, stack)}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
