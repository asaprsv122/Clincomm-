// ─────────────────────────────────────────────────────────────
// Login page — email + password + optional institution code
// ─────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import {
  AlertCircle, Building2, Eye, EyeOff, GraduationCap, Loader2, LockKeyhole,
  LogIn, Mail, ShieldCheck, Stethoscope, Users
} from 'lucide-react';
import { useAuth } from '../lib/AuthContext.jsx';
import { runtimeConfig } from '../lib/runtimeConfig.js';

const FONT_STACK = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif`;

const T = {
  white: '#fff',
  gray: '#f5f5f7',
  grayDark: '#ededf0',
  ink: '#1d1d1f',
  inkSoft: 'rgba(0,0,0,0.72)',
  inkMuted: 'rgba(0,0,0,0.56)',
  inkFaint: 'rgba(0,0,0,0.32)',
  blue: '#0071e3',
  blueHover: '#0077ed',
  blueTint: 'rgba(0,113,227,0.08)',
  green: '#2f7a3d',
  greenTint: 'rgba(47,122,61,0.10)',
  amber: '#b8730e',
  amberTint: 'rgba(184,115,14,0.10)',
  red: '#c62828',
  redBg: 'rgba(198,40,40,0.08)',
  shadow: 'rgba(0,0,0,0.08) 0px 12px 40px',
};

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@clincomm.demo', icon: ShieldCheck, tone: T.ink, bg: T.gray },
  { role: 'Educator', email: 'educator@clincomm.demo', icon: Users, tone: T.blue, bg: T.blueTint },
  { role: 'Student', email: 'm3-001@clincomm.demo', icon: GraduationCap, tone: T.green, bg: T.greenTint },
];

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [institutionShortCode, setInstitutionShortCode] = useState(runtimeConfig.defaultInstitutionCode);
  const [showInstField, setShowInstField] = useState(!runtimeConfig.defaultInstitutionCode);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const canSubmit = !!email && !!password && !submitting;

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({
        email: email.trim().toLowerCase(),
        password,
        institutionShortCode: institutionShortCode.trim() || undefined,
      });
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  function useDemoAccount(accountEmail) {
    if (!runtimeConfig.enableDemoAccounts) return;
    setEmail(accountEmail);
    setPassword('demo1234');
    setInstitutionShortCode('demo');
    setShowInstField(false);
    setError(null);
  }

  return (
    <div className="login-page">
      <style>{`
        * { box-sizing: border-box; }
        button, input { font-family: inherit; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes spin { to { transform: rotate(360deg); } }
        .login-page {
          min-height: 100vh;
          background: ${T.white};
          color: ${T.ink};
          font-family: ${FONT_STACK};
          -webkit-font-smoothing: antialiased;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 40px 24px;
        }
        .login-shell {
          width: min(100%, 980px);
          display: grid;
          grid-template-columns: minmax(0, 0.92fr) minmax(360px, 1fr);
          gap: 22px;
          animation: fadeUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both;
        }
        .login-panel {
          border-radius: 18px;
          background: ${T.white};
          box-shadow: ${T.shadow};
          padding: 34px;
        }
        .login-brand-panel {
          background: ${T.gray};
          box-shadow: none;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          min-height: 520px;
        }
        .brand-mark {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: ${T.ink};
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .field {
          position: relative;
        }
        .field-icon {
          position: absolute;
          left: 14px;
          top: 50%;
          transform: translateY(-50%);
          pointer-events: none;
        }
        .field-input {
          width: 100%;
          height: 48px;
          padding: 0 44px;
          border-radius: 12px;
          border: 1px solid ${T.grayDark};
          background: ${T.gray};
          font-size: 15px;
          color: ${T.ink};
          outline: none;
          transition: border-color 140ms, background 140ms, box-shadow 140ms;
        }
        .field-input:focus {
          border-color: ${T.blue};
          background: ${T.white};
          box-shadow: 0 0 0 4px ${T.blueTint};
        }
        .icon-button {
          position: absolute;
          right: 8px;
          top: 50%;
          transform: translateY(-50%);
          width: 34px;
          height: 34px;
          border: none;
          border-radius: 9px;
          background: transparent;
          color: ${T.inkMuted};
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .icon-button:hover { background: rgba(0,0,0,0.05); color: ${T.ink}; }
        .submit-button {
          width: 100%;
          min-height: 48px;
          border: none;
          border-radius: 980px;
          background: ${T.blue};
          color: ${T.white};
          font-size: 15px;
          font-weight: 600;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          transition: background 150ms, transform 150ms;
        }
        .submit-button:hover { background: ${T.blueHover}; }
        .submit-button:active { transform: scale(0.99); }
        .submit-button:disabled {
          background: ${T.grayDark};
          color: ${T.inkMuted};
          cursor: not-allowed;
          transform: none;
        }
        .demo-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }
        .demo-card {
          border: 1px solid ${T.grayDark};
          background: ${T.white};
          border-radius: 12px;
          padding: 12px;
          min-width: 0;
          text-align: left;
          cursor: pointer;
          transition: border-color 140ms, background 140ms, transform 140ms;
        }
        .demo-card:hover {
          border-color: rgba(0,113,227,0.35);
          background: rgba(0,113,227,0.03);
          transform: translateY(-1px);
        }
        .focus-ring:focus-visible { outline: 2px solid ${T.blue}; outline-offset: 2px; }
        .spin { animation: spin 1s linear infinite; }
        @media (max-width: 860px) {
          .login-page { padding: 24px 16px; align-items: flex-start; }
          .login-shell { grid-template-columns: 1fr; max-width: 520px; }
          .login-brand-panel { min-height: 0; }
        }
        @media (max-width: 520px) {
          .login-panel { padding: 24px; border-radius: 14px; }
          .demo-grid { grid-template-columns: 1fr; }
        }
      `}</style>

      <div className="login-shell">
        <section className="login-panel login-brand-panel">
          <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100%', justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 30 }}>
              <div className="brand-mark">
                <Stethoscope size={22} color={T.white} strokeWidth={2} />
              </div>
              <div>
                <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: '-0.018em' }}>ClinComm</div>
                <div style={{ fontSize: 12, color: T.inkMuted, marginTop: 2 }}>Clinical Communication Training</div>
              </div>
            </div>

            <h1 style={{ margin: 0, fontSize: 42, lineHeight: 1.04, letterSpacing: '-0.03em', fontWeight: 700 }}>
              Sign in to continue.
            </h1>
            <p style={{ margin: '14px 0 0', fontSize: 16, lineHeight: 1.45, color: T.inkMuted, maxWidth: 360 }}>
              Practice clinical communication, review progress, and continue from the right workspace.
            </p>
          </div>
        </section>

        <main className="login-panel">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, marginBottom: 28 }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: T.blue, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Account
              </div>
              <h2 style={{ margin: '6px 0 0', fontSize: 30, fontWeight: 700, letterSpacing: '-0.025em' }}>
                Sign in
              </h2>
            </div>
            <div style={{ width: 46, height: 46, borderRadius: 14, background: T.blueTint,
                          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <LockKeyhole size={20} color={T.blue} strokeWidth={2} />
            </div>
          </div>

          <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12 }}>
            <FieldInput
              icon={Mail}
              type="email"
              autoComplete="username"
              required
              placeholder="Email"
              aria-label="Email"
              value={email}
              onChange={setEmail}
            />
            <FieldInput
              icon={LockKeyhole}
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder="Password"
              aria-label="Password"
              value={password}
              onChange={setPassword}
              action={
                <button type="button" className="icon-button focus-ring" onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              }
            />

            {showInstField && (
              <FieldInput
                icon={Building2}
                type="text"
                autoComplete="organization"
                placeholder="Institution code"
                aria-label="Institution code"
                value={institutionShortCode}
                onChange={setInstitutionShortCode}
              />
            )}

            {error && (
              <div style={{
                background: T.redBg, color: T.red, padding: '11px 13px',
                borderRadius: 12, fontSize: 13, fontWeight: 600,
                display: 'flex', alignItems: 'center', gap: 8,
              }}>
                <AlertCircle size={16} strokeWidth={2} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={!canSubmit} className="submit-button focus-ring">
              {submitting ? <Loader2 className="spin" size={16} /> : <LogIn size={16} />}
              {submitting ? 'Signing in...' : 'Sign in'}
            </button>

            {!showInstField && (
              <button type="button" onClick={() => setShowInstField(true)}
                className="focus-ring"
                style={{
                  justifySelf: 'center', background: 'none', border: 'none', color: T.blue,
                  fontSize: 12, fontWeight: 600, cursor: 'pointer', padding: 4, marginTop: 2,
                }}>
                Use a different institution code
              </button>
            )}
          </form>

          {runtimeConfig.enableDemoAccounts && (
            <div style={{ marginTop: 28, paddingTop: 20, borderTop: `1px solid ${T.grayDark}` }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>Sample accounts</div>
                <code style={{ background: T.gray, padding: '3px 7px', borderRadius: 6, fontSize: 11, color: T.inkMuted }}>
                  demo1234
                </code>
              </div>
              <div className="demo-grid">
                {DEMO_ACCOUNTS.map((account) => (
                  <DemoAccount key={account.email} account={account} onClick={() => useDemoAccount(account.email)} />
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function DemoAccount({ account, onClick }) {
  const Icon = account.icon;
  return (
    <button type="button" className="demo-card focus-ring" onClick={onClick}>
      <div style={{ width: 32, height: 32, borderRadius: 9, background: account.bg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
        <Icon size={16} color={account.tone} strokeWidth={2} />
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: T.ink }}>{account.role}</div>
      <div style={{ fontSize: 11, color: T.inkMuted, overflowWrap: 'anywhere', marginTop: 3 }}>{account.email}</div>
    </button>
  );
}

function FieldInput({ value, onChange, icon: Icon, action, ...rest }) {
  return (
    <div className="field">
      <Icon className="field-icon" size={17} color={T.inkMuted} strokeWidth={1.9} />
      <input
        {...rest}
        className="field-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {action}
    </div>
  );
}
