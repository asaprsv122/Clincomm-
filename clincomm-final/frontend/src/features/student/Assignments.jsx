import React, { useEffect, useState } from 'react';
import { BookMarked, BookOpen, Check, Loader2 } from 'lucide-react';
import { T } from '../../lib/theme.js';

export default function Assignments({ t, onStart, scenarios, categories }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);

  useEffect(() => {
    const api = window.__clincommApi;
    if (!api) {
      setErr(t('assignments_sign_in'));
      return;
    }
    api.get('/api/assignments/mine')
      .then((d) => setData(d.assignments || []))
      .catch((e) => setErr(e.message || t('assignments_load_fail')));
  }, [t]);

  return (
    <div className="fade-up">
      <section className="pad-page-top" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h1 className="display page-title" style={{ margin: 0, color: T.ink, lineHeight: 1.08 }}>{t('nav_assignments')}</h1>
          <p className="body page-sub" style={{ color: T.inkMuted, marginTop: 8, fontWeight: 400 }}>
            {t('assignments_subtitle')}
          </p>
        </div>
      </section>

      <section className="pad-page-body" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          {err ? (
            <div className="card" style={{ padding: 40, textAlign: 'center' }}>
              <div className="body" style={{ fontSize: 15, color: T.inkMuted }}>{err}</div>
            </div>
          ) : data === null ? (
            <div className="card" style={{ padding: 40, textAlign: 'center' }}>
              <Loader2 size={20} color={T.inkMuted} className="spin" />
            </div>
          ) : data.length === 0 ? (
            <div className="card" style={{ padding: 40, textAlign: 'center' }}>
              <BookMarked size={24} color={T.inkFaint} style={{ marginBottom: 10 }} />
              <div className="subhead" style={{ fontSize: 15, color: T.ink, marginBottom: 4 }}>{t('assignments_empty_title')}</div>
              <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>
                {t('assignments_empty_sub')}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {data.map((assignment) => (
                <AssignmentCard
                  key={assignment.id}
                  assignment={assignment}
                  t={t}
                  onStart={onStart}
                  scenarios={scenarios}
                  categories={categories}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function AssignmentCard({ assignment, t, onStart, scenarios, categories }) {
  const completedIds = assignment.completions?.[0]?.completedScenarioIds || [];
  const completedAt = assignment.completions?.[0]?.completedAt;
  const requiredIds = assignment.scenarioIds || [];
  const doneCount = requiredIds.filter((id) => completedIds.includes(id)).length;
  const pct = requiredIds.length ? Math.round((doneCount / requiredIds.length) * 100) : 0;
  const isOverdue = assignment.dueAt && new Date(assignment.dueAt) < new Date() && !completedAt;
  const statusColor = completedAt ? T.green : isOverdue ? T.red : T.blue;

  return (
    <div className="card" style={{ padding: 22, boxShadow: T.cardShadow }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
        <div>
          <div className="caption" style={{ fontSize: 11, color: T.inkMuted, marginBottom: 4 }}>
            {assignment.cohort?.name} 繚 {assignment.cohort?.term}
          </div>
          <h3 className="subhead" style={{ fontSize: 18, color: T.ink, margin: 0 }}>{assignment.title}</h3>
        </div>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <div className="num" style={{ fontSize: 16, color: statusColor }}>{doneCount}/{requiredIds.length}</div>
          <span
            className="caption"
            style={{
              fontSize: 10,
              background: `${statusColor}14`,
              color: statusColor,
              padding: '2px 8px',
              borderRadius: 4,
              fontWeight: 500,
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
            }}
          >
            {completedAt ? t('status_completed') : isOverdue ? t('status_overdue') : `${pct}%`}
          </span>
        </div>
      </div>
      {assignment.instructions && (
        <p className="body" style={{ fontSize: 13, color: T.inkSoft, margin: 0, marginBottom: 14, lineHeight: 1.5 }}>
          {assignment.instructions}
        </p>
      )}
      <div style={{ height: 4, background: 'rgba(0,0,0,0.08)', borderRadius: 2, overflow: 'hidden', marginBottom: 14 }}>
        <div style={{ width: `${pct}%`, height: '100%', background: statusColor, transition: 'width 300ms' }} />
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {requiredIds.map((sid) => {
          const scenario = scenarios.find((s) => s.id === sid);
          if (!scenario) return null;
          const done = completedIds.includes(sid);
          const Icon = categories[scenario.category]?.icon || BookOpen;
          return (
            <button
              key={sid}
              onClick={() => onStart({ ...scenario, assignmentId: assignment.id })}
              className="focus-ring"
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                background: done ? T.greenTint : T.gray,
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                color: done ? T.green : T.inkSoft,
                fontWeight: done ? 500 : 400,
              }}
            >
              {done ? <Check size={12} strokeWidth={2.5} /> : <Icon size={12} />}
              {scenario.patient}
              {done && <span style={{ fontSize: 10, opacity: 0.7 }}>{t('done_tag')}</span>}
            </button>
          );
        })}
      </div>
      {assignment.dueAt && (
        <div className="caption" style={{ fontSize: 11, color: isOverdue ? T.red : T.inkMuted, marginTop: 12 }}>
          {t('due_label')} {new Date(assignment.dueAt).toLocaleDateString()}
        </div>
      )}
    </div>
  );
}
