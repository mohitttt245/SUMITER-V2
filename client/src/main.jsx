import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App.jsx';
import { RootErrorBoundary } from './pages/PublicPages.jsx';
import './styles.css';
import './access.css';
import { AuthProvider } from './features/access/auth.jsx';

let invitation = '';
if (location.pathname === '/activate' && location.hash) {
  invitation = location.hash.slice(1);
  history.replaceState(null, '', '/activate');
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootErrorBoundary>
      <BrowserRouter>
        <AuthProvider initialInvitation={invitation}>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </RootErrorBoundary>
  </StrictMode>,
);
