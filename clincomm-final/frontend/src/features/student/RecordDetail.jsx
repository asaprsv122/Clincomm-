import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  GitCompare,
  Sparkles,
  Target,
  ThumbsUp,
  TrendingUp,
  User2,
} from 'lucide-react';
import { T } from '../../lib/theme.js';
import { getApi, parseExpertDemo } from './recordStore.js';
import { CATEGORIES, CATEGORY_FALLBACK } from './scenarioCatalog.js';
import { ambientEngine } from './sessionMedia.jsx';

export default function RecordDetail({ t, record, onBack, onRetry, onRetrySave }) {
  const cat = CATEGORIES[record.category] || CATEGORY_FALLBACK; const Icon = cat.icon;
  const [tab, setTab] = useState('mine');
  const [revealedScores, setRevealedScores] = useState(record._scoreRevealed ? record.scores : null);
  const [retrySaving, setRetrySaving] = useState(false);

  // Fetch the full session (transcript + educator reviews) from backend.
  // The records list endpoint returns summary-only, so historical sessions
  // need this to show the transcript and any educator comments.
  const [fullSession, setFullSession] = useState(null);
  useEffect(() => {
    const api = window.__clincommApi;
    if (!api || !record?.id) return;
    api.get(`/api/sessions/${record.id}`)
      .then(d => setFullSession(d.session))
      .catch(() => {});  // silent — fall back to whatever record already has
  }, [record?.id]);
  const transcript = fullSession?.transcript?.length ? fullSession.transcript : (record.transcript || []);
  const reviews = fullSession?.reviews || [];

  useEffect(() => {
    if (record._scoreRevealed || !record.scores) return;
    let cancelled = false;
    const steps = 36; const duration = 1400; const stepMs = duration / steps;
    let i = 0;
    const tick = () => {
      if (cancelled) return;
      i++;
      const p = Math.min(1, i / steps);
      const eased = 1 - Math.pow(1 - p, 3);
      setRevealedScores({
        empathy: +(record.scores.empathy * eased).toFixed(1),
        technique: +(record.scores.technique * eased).toFixed(1),
        safety: +(record.scores.safety * eased).toFixed(1),
        overall: +(record.scores.overall * eased).toFixed(1),
      });
      if (p < 1) setTimeout(tick, stepMs);
      else { record._scoreRevealed = true; ambientEngine.tick(880, 0.15); }
    };
    tick();
    return () => { cancelled = true; };
  }, []);

  const momentsByTurn = useMemo(() => {
    const map = {};
    (record.keyMoments || []).forEach(m => { if (!map[m.turnIndex]) map[m.turnIndex] = []; map[m.turnIndex].push(m); });
    return map;
  }, [record]);

  const strengthCount = (record.keyMoments || []).filter(m => m.type === 'strength').length;
  const missCount = (record.keyMoments || []).filter(m => m.type === 'miss').length;
  const arousalTimeline = useMemo(() => transcript.map((m, i) => ({ idx: i, role: m.role, arousal: m.arousal ?? null })), [transcript]);
  const retrySave = async () => {
    if (!onRetrySave) return;
    setRetrySaving(true);
    try { await onRetrySave(record); }
    finally { setRetrySaving(false); }
  };

  return (
    <div className="fade-up">
      <section style={{ padding: '32px 20px 24px', background: T.white }} className="pad-record-top">
        <div style={{ maxWidth: 860, margin: '0 auto' }}>
          <button onClick={onBack} className="focus-ring"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                     color: T.blueLink, fontSize: 14, marginBottom: 20,
                     display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <ChevronLeft size={14} /> {t('back_to_history')}
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Icon size={16} color={T.inkMuted} strokeWidth={1.75} />
            <span className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{t(cat.labelKey)}</span>
          </div>
          <h1 className="display section-title" style={{ margin: 0, color: T.ink, lineHeight: 1.1 }}>{record.title}</h1>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, gap: 12, flexWrap: 'wrap' }}>
            <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>
              {new Date(record.completedAt).toLocaleString('en-US')} · {record.duration} {t('min_unit')} · {record.messageCount} {t('msg_unit')}
            </div>
            {onRetry && (
              <button onClick={onRetry} className="pill pill-outline focus-ring"
                style={{ padding: '6px 16px', fontSize: 13, cursor: 'pointer' }}>{t('retry_scenario')}</button>
            )}
          </div>
        </div>
      </section>

      <section style={{ padding: '16px 20px 60px', background: T.white }}>
        <div style={{ maxWidth: 860, margin: '0 auto' }}>
          {record.persistStatus && (
            <div className="card-soft" style={{ padding: 14, marginBottom: 18, border: `1px solid ${T.amberTint}`, background: T.amberTint }}>
              <div className="subhead" style={{ fontSize: 14, color: T.ink, marginBottom: 4 }}>{t('save_failed_t')}</div>
              <div className="caption" style={{ fontSize: 13, color: T.inkSoft, lineHeight: 1.45 }}>
                {t('save_failed_s')}
              </div>
              {record.persistError && (
                <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginTop: 8, wordBreak: 'break-word' }}>
                  {record.persistError}
                </div>
              )}
              {onRetrySave && (
                <button onClick={retrySave} disabled={retrySaving} className="pill pill-primary focus-ring"
                  style={{ marginTop: 10, padding: '8px 16px', fontSize: 13, fontWeight: 500, cursor: retrySaving ? 'wait' : 'pointer' }}>
                  {retrySaving ? t('saving') : t('retry_save')}
                </button>
              )}
            </div>
          )}
          {!record.persistStatus && record.id && (
            <IssueReportPanel record={record} t={t} />
          )}
          {record.scores && revealedScores && (
            <div className="grid-4" style={{ gap: 10, marginBottom: 28 }}>
              <ScoreCell label={t('score_empathy')} value={revealedScores.empathy} />
              <ScoreCell label={t('score_tech')} value={revealedScores.technique} />
              <ScoreCell label={t('score_safety')} value={revealedScores.safety} />
              <ScoreCell label={t('score_overall')} value={revealedScores.overall} primary />
            </div>
          )}

          {arousalTimeline.some(x => x.arousal != null) && (
            <div className="card-soft" style={{ padding: 18, marginBottom: 24 }}>
              <div style={{ marginBottom: 12 }}>
                <div className="caption" style={{ fontSize: 12, fontWeight: 700, color: T.ink, textTransform: 'uppercase', letterSpacing: 0 }}>{t('arousal_timeline')}</div>
                <div className="caption" style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.45, marginTop: 4 }}>{t('arousal_timeline_sub')}</div>
              </div>
              <ArousalTimeline data={arousalTimeline} t={t} />
            </div>
          )}

          {record.feedback && (
            <div className="grid-2" style={{ gap: 12, marginBottom: 28 }}>
              <div className="card-soft" style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Check size={14} color={T.green} strokeWidth={2.5} />
                  <span className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{t('what_went_well')}</span>
                </div>
                <p className="body" style={{ fontSize: 14, color: T.inkSoft, margin: 0 }}>{record.feedback.strengths}</p>
              </div>
              <div className="card-soft" style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <TrendingUp size={14} color={T.blue} strokeWidth={2.5} />
                  <span className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{t('areas_growth')}</span>
                </div>
                <p className="body" style={{ fontSize: 14, color: T.inkSoft, margin: 0 }}>{record.feedback.growth}</p>
              </div>
            </div>
          )}

          {record.techniquesUsed?.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <div className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink, marginBottom: 10 }}>{t('techniques_used')}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {record.techniquesUsed.map((te, i) => (
                  <span key={i} className="pill" style={{ fontSize: 12, padding: '4px 12px', background: T.gray, color: T.inkSoft }}>{te}</span>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 4, marginBottom: 12, padding: 4, background: T.gray, borderRadius: 10, width: 'fit-content' }}>
            <button onClick={() => setTab('mine')} className="focus-ring"
              style={{ padding: '6px 14px', borderRadius: 7, border: 'none',
                       background: tab === 'mine' ? T.white : 'transparent', color: T.ink,
                       fontSize: 13, fontWeight: 500, cursor: 'pointer',
                       display: 'inline-flex', alignItems: 'center', gap: 6,
                       boxShadow: tab === 'mine' ? T.cardShadow : 'none' }}>
              <User2 size={13} /> {t('expert_tab_mine')}
            </button>
            <button onClick={() => setTab('expert')} className="focus-ring"
              style={{ padding: '6px 14px', borderRadius: 7, border: 'none',
                       background: tab === 'expert' ? T.white : 'transparent', color: T.ink,
                       fontSize: 13, fontWeight: 500, cursor: 'pointer',
                       display: 'inline-flex', alignItems: 'center', gap: 6,
                       boxShadow: tab === 'expert' ? T.cardShadow : 'none' }}>
              <Sparkles size={13} color={T.blue} /> {t('expert_tab_exp')}
            </button>
          </div>

          {tab === 'mine' ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
                <div className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink }}>{t('annotated_trans')}</div>
                {(record.keyMoments?.length ?? 0) > 0 && (
                  <div className="caption" style={{ fontSize: 12, color: T.inkMuted, display: 'flex', gap: 14 }}>
                    {strengthCount > 0 && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <ThumbsUp size={12} color={T.green} strokeWidth={2} /> {t('strengths_n', strengthCount)}
                      </span>
                    )}
                    {missCount > 0 && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <Target size={12} color={T.amber} strokeWidth={2} /> {t('growth_n', missCount)}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="card-soft" style={{ padding: 24 }}>
                {transcript.map((m, i) => {
                  const moments = momentsByTurn[i] || [];
                  const hasMoment = moments.length > 0;
                  return (
                    <div key={i} style={{ marginBottom: i < transcript.length - 1 ? 10 : 0 }}>
                      <Bubble role={m.role} text={m.text} highlighted={hasMoment && m.role === 'user'} />
                      {moments.map((mom, mi) => <MomentCallout key={mi} moment={mom} t={t} />)}
                    </div>
                  );
                })}
              </div>

              {/* Educator reviews — feedback on this session from supervisors */}
              {reviews.length > 0 && (
                <div style={{ marginTop: 20 }}>
                  <div className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink, marginBottom: 12 }}>
                    {t('educator_feedback_n', reviews.length)}
                  </div>
                  {reviews.map((r) => (
                    <div key={r.id} style={{ padding: 14, background: T.gray, borderRadius: 12, marginBottom: 10 }}>
                      <div className="caption" style={{ fontSize: 12, color: T.inkMuted, marginBottom: 6,
                                                         display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontWeight: 500, color: T.ink }}>{r.author?.displayName || 'Educator'}</span>
                        <span>·</span>
                        <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                      </div>
                      <div style={{ fontSize: 14, color: T.ink, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{r.body}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <ExpertTab t={t} record={record} />
          )}
        </div>
      </section>
    </div>
  );
}

function IssueReportPanel({ record, t }) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('ai_reply');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const options = [
    ['scenario', t('issue_cat_scenario')],
    ['case_sheet', t('issue_cat_case_sheet')],
    ['ai_reply', t('issue_cat_ai_reply')],
    ['evaluation', t('issue_cat_evaluation')],
    ['technical', t('issue_cat_technical')],
    ['content', t('issue_cat_content')],
    ['other', t('issue_cat_other')],
  ];

  async function submit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSent(false);
    try {
      await getApi().post(`/api/sessions/${record.id}/issue-reports`, { category, body: body.trim() });
      setSent(true);
      setOpen(false);
      setBody('');
    } catch (err) {
      setError(err?.message || t('issue_report_failed'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card-soft" style={{ padding: 16, marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <AlertTriangle size={14} color={T.amber} />
            <div className="subhead" style={{ fontSize: 14, color: T.ink }}>{t('issue_report_title')}</div>
          </div>
          <div className="caption" style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.45 }}>{t('issue_report_sub')}</div>
        </div>
        <button onClick={() => setOpen(!open)} className="pill pill-outline focus-ring"
          style={{ padding: '7px 14px', fontSize: 13, cursor: 'pointer' }}>
          {t('issue_report_submit')}
        </button>
      </div>

      {sent && <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: T.greenTint, color: T.green, fontSize: 12 }}>{t('issue_report_sent')}</div>}
      {error && <div style={{ marginTop: 10, padding: 10, borderRadius: 10, background: 'rgba(198,40,40,0.10)', color: T.red, fontSize: 12 }}>{error}</div>}

      {open && (
        <form onSubmit={submit} style={{ marginTop: 14, display: 'grid', gap: 10 }}>
          <label>
            <span className="caption" style={{ display: 'block', fontSize: 12, fontWeight: 600, color: T.ink, marginBottom: 6 }}>{t('issue_report_category')}</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}
              style={{ width: '100%', padding: '10px 12px', border: 'none', borderRadius: 10, background: T.white, color: T.ink, fontSize: 13 }}>
              {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>
            <span className="caption" style={{ display: 'block', fontSize: 12, fontWeight: 600, color: T.ink, marginBottom: 6 }}>{t('issue_report_message')}</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4} maxLength={4000}
              placeholder={t('issue_report_placeholder')}
              style={{ width: '100%', padding: '10px 12px', border: 'none', borderRadius: 10, background: T.white, color: T.ink, fontSize: 13, resize: 'vertical', lineHeight: 1.45 }} />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" onClick={() => setOpen(false)} className="pill focus-ring"
              style={{ padding: '8px 14px', border: 'none', background: T.white, color: T.inkSoft, cursor: 'pointer', fontSize: 13 }}>
              {t('cancel')}
            </button>
            <button type="submit" disabled={submitting || body.trim().length < 5} className="pill pill-primary focus-ring"
              style={{ padding: '8px 16px', fontSize: 13, fontWeight: 600, cursor: submitting ? 'wait' : 'pointer' }}>
              {submitting ? t('saving') : t('issue_report_submit')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function arousalColor(value) {
  if (value >= 80) return T.red;
  if (value >= 60) return T.amber;
  if (value >= 35) return T.blue;
  return '#4a6b8b';
}

function ArousalTimeline({ data, t }) {
  const points = data.filter(d => d.role === 'patient' && d.arousal != null);
  if (!points.length) return null;

  const width = 640;
  const height = 188;
  const pad = { top: 22, right: 42, bottom: 36, left: 64 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const xFor = (i) => pad.left + (points.length === 1 ? plotW / 2 : (i / (points.length - 1)) * plotW);
  const yFor = (value) => pad.top + ((100 - value) / 100) * plotH;
  const labelYFor = (value, y) => value === 100 ? y + 10 : value === 0 ? y - 4 : y + 4;
  const coords = points.map((d, i) => ({
    ...d,
    x: xFor(i),
    y: yFor(d.arousal),
    color: arousalColor(d.arousal),
  }));
  const path = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const bands = [
    { value: 100, label: t('arousal_axis_high') },
    { value: 50, label: t('arousal_axis_mid') },
    { value: 0, label: t('arousal_axis_low') },
  ];

  return (
    <div style={{ width: '100%', overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={t('arousal_timeline')} style={{ width: '100%', minWidth: 520, display: 'block' }}>
        <rect x={pad.left} y={pad.top} width={plotW} height={plotH} rx="8" fill="rgba(0,0,0,0.025)" />
        {bands.map((b) => {
          const y = yFor(b.value);
          const labelY = labelYFor(b.value, y);
          return (
            <g key={b.value}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="rgba(0,0,0,0.08)" strokeDasharray={b.value === 50 ? '4 5' : undefined} />
              <text x={pad.left - 10} y={labelY} textAnchor="end" fontSize="11" fill={T.inkMuted}>{b.label}</text>
              <text x={width - 10} y={labelY} textAnchor="end" fontSize="10" fill={T.inkFaint}>{b.value}</text>
            </g>
          );
        })}
        <path d={path} fill="none" stroke={T.blue} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
        {coords.map((p, i) => (
          <g key={`${p.idx}-${i}`}>
            <title>{`${t('arousal_reply_label')} ${i + 1}: ${p.arousal}`}</title>
            <circle cx={p.x} cy={p.y} r="5.5" fill={p.color} stroke={T.white} strokeWidth="2" />
          </g>
        ))}
        <text x={pad.left} y={height - 10} fontSize="11" fill={T.inkMuted}>{t('arousal_reply_label')}</text>
        <text x={width - pad.right} y={height - 10} textAnchor="end" fontSize="11" fill={T.inkFaint}>
          {coords.length} {t('arousal_reply_label')}
        </text>
      </svg>
    </div>
  );
}

function Bubble({ role, text, highlighted }) {
  return (
    <div style={{ display: 'flex', justifyContent: role === 'user' || role === 'clinician' ? 'flex-end' : 'flex-start' }}>
      <div style={{
        maxWidth: '72%', padding: '10px 14px',
        background: (role === 'user' || role === 'clinician') ? T.blue : T.white,
        color: (role === 'user' || role === 'clinician') ? T.white : T.ink,
        borderRadius: 18,
        borderBottomRightRadius: (role === 'user' || role === 'clinician') ? 6 : 18,
        borderBottomLeftRadius: role === 'patient' ? 6 : 18,
        fontSize: 14, lineHeight: 1.42, whiteSpace: 'pre-wrap',
        boxShadow: highlighted ? '0 0 0 2px rgba(0,113,227,0.3)' : 'none',
      }}>{text}</div>
    </div>
  );
}

function ExpertTab({ t, record }) {
  const expert = parseExpertDemo(record.expert);
  if (!expert || !Array.isArray(expert.expertTranscript)) {
    return (
      <div className="card-soft" style={{ padding: 32, textAlign: 'center' }}>
        <Sparkles size={22} color={T.inkFaint} style={{ marginBottom: 10 }} />
        <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{t('expert_failed')}</div>
      </div>
    );
  }
  return (
    <div>
      <div className="card-soft" style={{ padding: 20, marginBottom: 12, borderLeft: `3px solid ${T.blue}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <GitCompare size={14} color={T.blue} strokeWidth={2.5} />
          <span className="caption" style={{ fontSize: 12, fontWeight: 600, color: T.blue, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{t('expert_note')}</span>
        </div>
        <p className="body" style={{ fontSize: 14, color: T.ink, margin: 0 }}>{expert.whatExpertDoesDifferently}</p>
      </div>
      <div className="card-soft" style={{ padding: 24 }}>
        {expert.expertTranscript.map((m, i) => (
          <div key={i} style={{ marginBottom: i < expert.expertTranscript.length - 1 ? 8 : 0 }}>
            <Bubble role={m.role === 'clinician' ? 'clinician' : 'patient'} text={m.text} />
          </div>
        ))}
      </div>
    </div>
  );
}

function MomentCallout({ moment, t }) {
  const isStrength = moment.type === 'strength';
  return (
    <div style={{ marginTop: 10, marginLeft: 'auto', marginRight: 0, maxWidth: '78%',
                  background: isStrength ? T.greenTint : T.amberTint,
                  borderRadius: 14, padding: '12px 16px',
                  borderLeft: `3px solid ${isStrength ? T.green : T.amber}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        {isStrength ? <ThumbsUp size={12} color={T.green} strokeWidth={2.5} /> : <Target size={12} color={T.amber} strokeWidth={2.5} />}
        <span className="caption" style={{ fontSize: 11, fontWeight: 600, color: isStrength ? T.green : T.amber, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {isStrength ? t('moment_strength') : t('moment_growth')}
        </span>
      </div>
      <div className="body" style={{ fontSize: 13, color: T.ink, lineHeight: 1.45, marginBottom: moment.suggestion ? 8 : 0 }}>{moment.note}</div>
      {moment.suggestion && (
        <div style={{ marginTop: 8, padding: '10px 12px', background: T.white, borderRadius: 10,
                      fontSize: 13, color: T.ink, lineHeight: 1.45, fontStyle: 'italic' }}>
          <div className="caption" style={{ fontSize: 10, color: T.inkMuted, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 4, fontStyle: 'normal' }}>{t('try_instead')}</div>
          "{moment.suggestion}"
        </div>
      )}
    </div>
  );
}

function ScoreCell({ label, value, primary }) {
  return (
    <div style={{ padding: 20, borderRadius: 14, textAlign: 'center',
                  background: primary ? T.ink : T.gray, color: primary ? T.white : T.ink }}>
      <div className="num" style={{ fontSize: 40, lineHeight: 1, marginBottom: 4 }}>{value}</div>
      <div className="caption" style={{ fontSize: 11, opacity: primary ? 0.7 : 1, color: primary ? T.white : T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {label} / 10
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Progress (same as v3)
// ─────────────────────────────────────────────────────────────
