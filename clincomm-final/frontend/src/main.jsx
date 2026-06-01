// ─────────────────────────────────────────────────────────────
// ClinComm — Entry point
// ─────────────────────────────────────────────────────────────
// This file wires up three things before the app loads:
//   1. window.storage shim  — so localStorage emulates Claude's artifact storage
//   2. fetch interceptor    — so API calls can be redirected to a proxy (or direct)
//   3. URL-based routing    — ?mode=educator switches to the educator console
//
// You do NOT need to edit App.jsx or Educator.jsx. All environment-specific
// wiring happens here.
// ─────────────────────────────────────────────────────────────

import React from 'react';
import ReactDOM from 'react-dom/client';
import * as Sentry from '@sentry/react';
import { runtimeConfig } from './lib/runtimeConfig.js';

if (runtimeConfig.sentryDsn) {
  Sentry.init({
    dsn: runtimeConfig.sentryDsn,
    environment: runtimeConfig.sentryEnvironment,
    release: runtimeConfig.sentryRelease || undefined,
    tracesSampleRate: runtimeConfig.sentryTracesSampleRate,
  });
}

// ─────────────────────────────────────────────────────────────
// 1. window.storage shim
// ─────────────────────────────────────────────────────────────
// Claude's artifact environment provides window.storage. In a standalone
// browser, we emulate it with localStorage. This lets App.jsx / Educator.jsx
// run unmodified.
if (typeof window !== 'undefined' && !window.storage) {
  window.storage = {
    get: async (key) => {
      try {
        const v = localStorage.getItem(key);
        return v !== null ? { key, value: v } : null;
      } catch {
        return null;
      }
    },
    set: async (key, value) => {
      try {
        localStorage.setItem(key, value);
        return { key, value };
      } catch {
        return null;
      }
    },
    delete: async (key) => {
      try {
        localStorage.removeItem(key);
        return { key, deleted: true };
      } catch {
        return null;
      }
    },
    list: async (prefix = '') => {
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(prefix)) keys.push(k);
        }
        return { keys, prefix };
      } catch {
        return { keys: [], prefix };
      }
    },
  };
}

// ─────────────────────────────────────────────────────────────
// 2. Fetch interceptor for Anthropic API
// ─────────────────────────────────────────────────────────────
// The original jsx files call fetch('https://api.anthropic.com/v1/messages', ...)
// directly. We redirect every such call to our backend proxy, which holds the
// institution's encrypted API key and enforces rate limits / budget caps.
// No browser-direct LLM key path exists — keys in a built bundle are extractable.
// ─────────────────────────────────────────────────────────────

const ANTHROPIC_ENDPOINT = 'https://api.anthropic.com/v1/messages';
function shouldUsePagesProxy() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'clincomm.pages.dev' || host.endsWith('.clincomm.pages.dev');
}

const DEFAULT_BACKEND_BASE = typeof window !== 'undefined'
  ? `${window.location.protocol}//${window.location.hostname}:4000`
  : 'http://localhost:4000';
const BACKEND_BASE = (
  shouldUsePagesProxy()
    ? window.location.origin
    : (import.meta.env.VITE_API_BASE_URL || DEFAULT_BACKEND_BASE)
).replace(/\/$/, '');
const PROXY_TOKEN = import.meta.env.VITE_PROXY_ACCESS_TOKEN || '';

const ORIGINAL_FETCH = window.fetch.bind(window);

window.fetch = async (url, opts = {}) => {
  if (url === ANTHROPIC_ENDPOINT) {
    const headers = {};
    if (PROXY_TOKEN) headers['X-Proxy-Token'] = PROXY_TOKEN;

    let body = opts.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch {}
    }

    return api.raw((opts.method || 'POST').toUpperCase(), '/api/proxy/anthropic', {
      body,
      headers,
    });
  }
  return ORIGINAL_FETCH(url, opts);
};

// Quick config banner in dev console
if (import.meta.env.DEV) {
  console.log(
    `%c[ClinComm] API target: BACKEND (${BACKEND_BASE})`,
    'color: #0071e3; font-weight: bold;'
  );
}

// ─────────────────────────────────────────────────────────────
// 3. URL-based routing
// ─────────────────────────────────────────────────────────────
// http://localhost:5173/                → Student app
// http://localhost:5173/?mode=educator  → Educator console
// http://localhost:5173/?mode=admin     → Admin console
// http://localhost:5173/?lti=callback   → LTI launch callback (sets tokens, then routes)
// ?demo=1 only activates anonymous preview mode when VITE_ALLOW_ANON_DEMO=true
//
// NOTE: Production builds should use authenticated backend APIs. Local
// storage remains available only for explicit preview/offline modes controlled by
// runtime feature flags.
// ─────────────────────────────────────────────────────────────

import { AuthProvider, useAuth } from './lib/AuthContext.jsx';
import { api } from './lib/apiClient.js';

const StudentApp = React.lazy(() => import('./App.jsx'));
const EducatorApp = React.lazy(() => import('./Educator.jsx'));
const AdminApp = React.lazy(() => import('./Admin.jsx'));
const Login = React.lazy(() => import('./pages/Login.jsx'));
const LtiCallback = React.lazy(() => import('./pages/LtiCallback.jsx'));

// Make the api client reachable from App.jsx / Educator.jsx (they don't import it directly
// because they're large existing files — cleaner to expose it on window).
window.__clincommApi = api;
window.__clincommRuntimeConfig = runtimeConfig;

const params = new URLSearchParams(window.location.search);
const MODE = params.get('mode');
const LTI = params.get('lti');

// Error boundary to catch render errors instead of white screen
class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) {
    if (runtimeConfig.sentryDsn) {
      Sentry.captureException(error, {
        extra: { componentStack: info?.componentStack },
      });
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 40, fontFamily: 'monospace' }}>
          <h2 style={{ color: '#c62828' }}>Something went wrong</h2>
          <pre style={{ whiteSpace: 'pre-wrap', color: '#333' }}>{this.state.error.message}</pre>
          {runtimeConfig.showErrorStacks && (
            <pre style={{ whiteSpace: 'pre-wrap', color: '#666', fontSize: 12 }}>{this.state.error.stack}</pre>
          )}
          <button onClick={() => { this.setState({ error: null }); window.location.reload(); }}
            style={{ marginTop: 16, padding: '8px 16px', cursor: 'pointer' }}>Reload</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function LoadingScreen() {
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#0071e3',
                    animation: 'loadDot 1.2s ease-in-out infinite' }} />
      <style>{`@keyframes loadDot { 0%,100% { opacity: 0.3; transform: scale(1); } 50% { opacity: 1; transform: scale(1.2); } }`}</style>
    </div>
  );
}

function AppFrame({ children }) {
  return (
    <React.Suspense fallback={<LoadingScreen />}>
      {children}
    </React.Suspense>
  );
}

// The requires-auth app shell: shows Login, then routes by user role automatically
function GatedApp() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <AppFrame><Login /></AppFrame>;
  // Route by role — no more ?mode= needed
  const Component = user.role === 'ADMIN' ? AdminApp :
                    user.role === 'EDUCATOR' ? EducatorApp : StudentApp;
  return <ErrorBoundary><AppFrame><Component /></AppFrame></ErrorBoundary>;
}

// For LTI callback: set tokens, then forward to student or educator depending on user.role
function LtiRouter() {
  const { user } = useAuth();
  const [ready, setReady] = React.useState(false);
  if (!ready) return <ErrorBoundary><AppFrame><LtiCallback onReady={() => setReady(true)} /></AppFrame></ErrorBoundary>;
  if (!user) return <AppFrame><Login /></AppFrame>;
  // After LTI login, route by role
  const Component = user.role === 'ADMIN' ? AdminApp :
                    user.role === 'EDUCATOR' ? EducatorApp : StudentApp;
  return <ErrorBoundary><AppFrame><Component /></AppFrame></ErrorBoundary>;
}

let RootApp;
if (LTI) {
  RootApp = LtiRouter;
} else {
  const allowAnon = runtimeConfig.allowAnonymousDemo && (params.get('demo') === '1' || params.get('anon') === '1');
  RootApp = () => allowAnon ? <AppFrame><StudentApp /></AppFrame> : <GatedApp />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <RootApp />
    </AuthProvider>
  </React.StrictMode>
);
