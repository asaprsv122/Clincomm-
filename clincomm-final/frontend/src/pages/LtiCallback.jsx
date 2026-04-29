// ─────────────────────────────────────────────────────────────
// LTI callback page
// ─────────────────────────────────────────────────────────────
// The backend redirects LTI-launched users here with URL params:
//   ?at=<accessToken>&rt=<refreshToken>&ctx=<contextId>&target=<assignmentId>
//
// We adopt the tokens into AuthContext and forward to the main app.
// If `target` is an assignment id, jump straight into that assignment flow.
// ─────────────────────────────────────────────────────────────

import React, { useEffect, useState } from 'react';
import { useAuth } from '../lib/AuthContext.jsx';
import { api } from '../lib/apiClient.js';

export default function LtiCallback({ onReady }) {
  const { adoptTokens } = useAuth();
  const [error, setError] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');

    if (!code) {
      setError('Missing launch code in LTI callback');
      return;
    }

    (async () => {
      try {
        const launch = await api.post('/lti/exchange', { code });
        const user = await adoptTokens({
          accessToken: launch.accessToken,
          refreshToken: launch.refreshToken,
        });
        // Clean the URL
        window.history.replaceState({}, '', window.location.pathname);
        // Notify host
        onReady?.({
          user,
          target: launch.target,
          ctx: launch.ctx,
          mode: launch.mode,
          deepLinkToken: launch.deepLinkToken,
        });
      } catch (e) {
        setError(e.message || 'LTI launch failed');
      }
    })();
  }, [adoptTokens, onReady]);

  return (
    <div style={{
      position: 'fixed', inset: 0, background: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 16,
      fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif',
    }}>
      {error ? (
        <>
          <div style={{ fontSize: 17, fontWeight: 600, color: '#c62828' }}>Launch failed</div>
          <div style={{ fontSize: 14, color: 'rgba(0,0,0,0.56)', maxWidth: 420, textAlign: 'center' }}>
            {error}
          </div>
        </>
      ) : (
        <>
          <div style={{
            width: 12, height: 12, borderRadius: '50%', background: '#0071e3',
            animation: 'pulse 1.2s ease-in-out infinite',
          }} />
          <div style={{ fontSize: 14, color: 'rgba(0,0,0,0.56)' }}>Signing you in from your LMS…</div>
          <style>{`
            @keyframes pulse { 0%,100% { opacity: 0.3; transform: scale(1); } 50% { opacity: 1; transform: scale(1.2); } }
          `}</style>
        </>
      )}
    </div>
  );
}
