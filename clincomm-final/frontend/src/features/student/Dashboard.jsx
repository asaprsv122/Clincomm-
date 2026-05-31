import React, { useMemo } from 'react';
import { ArrowRight, ChevronRight, GitCompare, Target, Users } from 'lucide-react';
import { T } from '../../lib/theme.js';
import StudentScenarioCard from './ScenarioCard.jsx';

export default function Dashboard({
  records,
  t,
  locale,
  onStart,
  onViewRecord,
  setView,
  scenarios,
  categories,
  categoryFallback,
  difficulty,
  scenarioField,
}) {
  const stats = useMemo(() => {
    const total = records.length;
    const avg = total ? (records.reduce((sum, record) => sum + (record.scores?.overall || 0), 0) / total).toFixed(1) : '0.0';
    const mins = records.reduce((sum, record) => sum + (record.duration || 0), 0);
    return { total, avg, mins };
  }, [records]);

  const featured = scenarios.slice(0, 3);
  const recent = records.slice(0, 3);

  return (
    <div className="fade-up">
      <section className="pad-hero" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div className="kicker" style={{ marginBottom: 14 }}>{t('hero_kicker')}</div>
          <h1 className="display hero-title" style={{ margin: 0, color: T.ink, whiteSpace: 'pre-line' }}>
            {t('hero_title')}
          </h1>
          <p className="body hero-sub" style={{ color: T.inkMuted, marginTop: 20, maxWidth: 640, fontWeight: 400, lineHeight: 1.35, letterSpacing: '-0.011em' }}>
            {t('hero_sub')}
          </p>
          <div style={{ marginTop: 32, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              onClick={() => setView('library')}
              className="pill pill-primary focus-ring"
              style={{ padding: '12px 26px', fontSize: 15, fontWeight: 500, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}
            >
              {t('hero_cta_try')} <ArrowRight size={14} />
            </button>
            <button
              onClick={() => onStart(scenarios.find((scenario) => scenario.id === 'anxiety-james'))}
              className="pill pill-outline focus-ring"
              style={{ padding: '12px 26px', fontSize: 15, cursor: 'pointer' }}
            >
              {t('hero_cta_demo')}
            </button>
          </div>
        </div>
      </section>

      <section className="pad-section" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h2 className="title section-title" style={{ margin: 0, color: T.ink, marginBottom: 32 }}>{t('three_principles')}</h2>
          <div className="grid-3">
            {[
              { icon: Users, title: t('p1_title'), body: t('p1_body') },
              { icon: Target, title: t('p2_title'), body: t('p2_body') },
              { icon: GitCompare, title: t('p3_title'), body: t('p3_body') },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="card-soft" style={{ padding: 28 }}>
                  <div style={{ width: 44, height: 44, borderRadius: 12, background: T.blueTint, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
                    <Icon size={20} color={T.blue} strokeWidth={2} />
                  </div>
                  <h3 className="subhead" style={{ fontSize: 18, margin: 0, color: T.ink, marginBottom: 6 }}>{item.title}</h3>
                  <p className="body" style={{ fontSize: 14, color: T.inkSoft, margin: 0 }}>{item.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="pad-section" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 24, gap: 12, flexWrap: 'wrap' }}>
            <h2 className="title section-title" style={{ margin: 0, color: T.ink }}>{t('featured')}</h2>
            <button
              onClick={() => setView('library')}
              className="focus-ring"
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: T.blueLink, fontSize: 14, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              {t('browse_all')} <ChevronRight size={14} />
            </button>
          </div>
          <div className="grid-3">
            {featured.map((scenario) => (
              <StudentScenarioCard
                key={scenario.id}
                scenario={scenario}
                onStart={onStart}
                t={t}
                locale={locale}
                compact
                categories={categories}
                categoryFallback={categoryFallback}
                difficulty={difficulty}
                scenarioField={scenarioField}
              />
            ))}
          </div>
        </div>
      </section>

      {records.length > 0 && (
        <section className="pad-section" style={{ background: T.white, paddingBottom: 80 }}>
          <div style={{ maxWidth: 1080, margin: '0 auto' }}>
            <h2 className="title section-title" style={{ margin: 0, color: T.ink, marginBottom: 24 }}>Your stats</h2>
            <div className="grid-3" style={{ marginBottom: 32 }}>
              <StatCard value={stats.total} label="Sessions" />
              <StatCard value={stats.avg} label="Average / 10" />
              <StatCard value={stats.mins} label="Minutes trained" />
            </div>

            <h2 className="title" style={{ fontSize: 24, margin: 0, color: T.ink, marginBottom: 16 }}>{t('recent')}</h2>
            <div className="grid-3">
              {recent.map((record) => (
                <RecentRecordCard
                  key={record.id}
                  record={record}
                  t={t}
                  onViewRecord={onViewRecord}
                  categories={categories}
                  categoryFallback={categoryFallback}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function StatCard({ value, label }) {
  return (
    <div className="card-soft" style={{ padding: 24 }}>
      <div className="num" style={{ fontSize: 36, color: T.ink, lineHeight: 1, marginBottom: 6 }}>{value}</div>
      <div className="caption" style={{ fontSize: 12, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
    </div>
  );
}

function RecentRecordCard({ record, t, onViewRecord, categories, categoryFallback }) {
  const category = categories[record.category] || categoryFallback;
  const Icon = category.icon;

  return (
    <button
      onClick={() => onViewRecord(record)}
      className="card focus-ring"
      style={{ padding: 24, textAlign: 'left', border: 'none', cursor: 'pointer', boxShadow: T.cardShadow }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <Icon size={14} color={T.inkMuted} strokeWidth={1.75} />
        <span className="caption" style={{ fontSize: 12, color: T.inkMuted }}>{t(category.labelKey)}</span>
      </div>
      <div className="subhead" style={{ fontSize: 16, color: T.ink, marginBottom: 10, lineHeight: 1.3 }}>{record.title}</div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div className="caption" style={{ fontSize: 12, color: T.inkMuted }}>
          {record.duration} {t('min_unit')} 繚 {new Date(record.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
        </div>
        {record.scores?.overall != null && (
          <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 2 }}>
            <span className="num" style={{ fontSize: 17, color: T.blue }}>{record.scores.overall}</span>
            <span className="caption" style={{ fontSize: 11, color: T.inkMuted }}>/10</span>
          </div>
        )}
      </div>
    </button>
  );
}
