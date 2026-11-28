import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { ErrorBoundary } from './components/ErrorBoundary.js';
import { reportClientError } from './lib/logger.js';
import './styles/index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root mount element "#root" was not found in the document.');
}

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary
      onError={(error, stack) => {
        reportClientError('ErrorBoundary', error, stack);
      }}
    >
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
