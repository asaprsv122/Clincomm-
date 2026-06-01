import { useState } from 'react';
import { BookMarked, ChevronRight, User2, Zap } from 'lucide-react';
import { T } from '../../lib/theme.js';
import { CATEGORIES, CATEGORY_FALLBACK, SCENARIOS, scenarioField } from './scenarioCatalog.js';

export function ProgressFallback({ t }) {
  return (
    <div className="fade-up">
      <section className="pad-page-top" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h1 className="display page-title" style={{ margin: 0, color: T.ink, lineHeight: 1.08 }}>{t('progress_title')}</h1>
        </div>
      </section>
      <section className="pad-page-body" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div className="card" style={{ padding: 40, minHeight: 220, boxShadow: T.cardShadow }} />
        </div>
      </section>
    </div>
  );
}

export default function Onboarding({ t, locale, onComplete, demoMode }) {
  const [step, setStep] = useState(demoMode ? 3 : 1);
  const [role, setRole] = useState(demoMode ? 'reviewer' : null);

  const firstPick = role === 'reviewer' ? 'anxiety-james' : (role === 'educator' ? 'crisis-jordan' : 'mdd-sarah');

  return (
    <div style={{
      position: 'fixed', inset: 0, background: T.white, zIndex: 200,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40,
    }}>
      <div style={{ maxWidth: 620, width: '100%' }}>
        <div className="kicker fade-in" style={{ marginBottom: 20, textAlign: 'center' }}>
          {t('ob_welcome_kicker')} · STEP {step} / 3
        </div>

        {step === 1 && (
          <div className="fade-in">
            <h1 className="display" style={{ fontSize: 44, textAlign: 'center', margin: 0, marginBottom: 10 }}>{t('ob_step1_title')}</h1>
            <p className="body" style={{ fontSize: 18, textAlign: 'center', color: T.inkMuted, marginBottom: 32 }}>{t('ob_step1_sub')}</p>

            {[
              { id: 'student', label: t('ob_role_student'), sub: t('ob_role_student_sub'), icon: User2 },
              { id: 'educator', label: t('ob_role_educator'), sub: t('ob_role_educator_sub'), icon: BookMarked },
              { id: 'reviewer', label: t('ob_role_reviewer'), sub: t('ob_role_reviewer_sub'), icon: Zap },
            ].map(r => {
              const Icon = r.icon;
              return (
                <button key={r.id} onClick={() => { setRole(r.id); setStep(2); }}
                  className="card focus-ring"
                  style={{
                    width: '100%', padding: 20, marginBottom: 12, border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 16, textAlign: 'left',
                    boxShadow: T.cardShadow,
                  }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: T.gray,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={20} color={T.ink} strokeWidth={2} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="subhead" style={{ fontSize: 16, color: T.ink }}>{r.label}</div>
                    <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{r.sub}</div>
                  </div>
                  <ChevronRight size={18} color={T.inkFaint} />
                </button>
              );
            })}

          </div>
        )}

        {step === 2 && (
          <div className="fade-in">
            <h1 className="display" style={{ fontSize: 44, textAlign: 'center', margin: 0, marginBottom: 28 }}>{t('ob_step2_title')}</h1>
            <div className="card-soft" style={{ padding: 28, marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 16, marginBottom: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: T.blue,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: T.white,
                              fontWeight: 600, fontSize: 14 }}>1</div>
                <p className="body" style={{ margin: 0, fontSize: 15, flex: 1, color: T.ink }}>{t('ob_step2_p1')}</p>
              </div>
              <div style={{ display: 'flex', gap: 16, marginBottom: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: T.blue,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: T.white,
                              fontWeight: 600, fontSize: 14 }}>2</div>
                <p className="body" style={{ margin: 0, fontSize: 15, flex: 1, color: T.ink }}>{t('ob_step2_p2')}</p>
              </div>
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: 10, background: T.blue,
                              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, color: T.white,
                              fontWeight: 600, fontSize: 14 }}>3</div>
                <p className="body" style={{ margin: 0, fontSize: 15, flex: 1, color: T.ink }}>{t('ob_step2_p3')}</p>
              </div>
            </div>
            <div style={{ textAlign: 'center', marginTop: 24 }}>
              <button onClick={() => setStep(3)} className="pill pill-primary focus-ring"
                style={{ padding: '12px 32px', fontSize: 15, fontWeight: 500, cursor: 'pointer' }}>
                {t('ob_next')} →
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="fade-in">
            <h1 className="display" style={{ fontSize: 40, textAlign: 'center', margin: 0, marginBottom: 8 }}>{t('ob_step3_title')}</h1>
            <p className="body" style={{ fontSize: 16, textAlign: 'center', color: T.inkMuted, marginBottom: 28 }}>{t('ob_step3_sub')}</p>

            {[SCENARIOS.find(s => s.id === firstPick), ...SCENARIOS.filter(s => s.id !== firstPick).slice(0, 2)].map(s => {
              const cat = CATEGORIES[s.category] || CATEGORY_FALLBACK; const Icon = cat.icon;
              return (
                <button key={s.id} onClick={() => onComplete(role, s.id)}
                  className="card focus-ring"
                  style={{
                    width: '100%', padding: 20, marginBottom: 12, border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 16, textAlign: 'left',
                    boxShadow: T.cardShadow,
                  }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: T.gray,
                                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={20} color={T.ink} strokeWidth={1.75} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div className="subhead" style={{ fontSize: 15, color: T.ink, marginBottom: 2 }}>{scenarioField(s, 'title', locale)}</div>
                    <div className="caption" style={{ fontSize: 12, color: T.inkMuted }}>
                      {t(cat.labelKey)} · {s.patient}, {s.age} · ~{s.duration} min
                    </div>
                  </div>
                  <div className="pill pill-primary" style={{ padding: '6px 14px', fontSize: 12, fontWeight: 500 }}>
                    {t('ob_start')}
                  </div>
                </button>
              );
            })}

            <button onClick={() => onComplete(role, null)} className="focus-ring"
              style={{ background: 'none', border: 'none', padding: 10, color: T.inkMuted, cursor: 'pointer', fontSize: 13, display: 'block', margin: '20px auto 0' }}>
              Explore first instead
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
