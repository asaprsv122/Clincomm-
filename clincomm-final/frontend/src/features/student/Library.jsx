import React, { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { T } from '../../lib/theme.js';
import StudentScenarioCard from './ScenarioCard.jsx';

export default function Library({
  t,
  locale,
  onStart,
  specialties,
  specialtyById,
  scenarios,
  categories,
  categoryFallback,
  difficulty,
  scenarioField,
}) {
  const [specialty, setSpecialty] = useState('psychiatry');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [diff, setDiff] = useState('all');

  const selectedSpec = specialtyById[specialty] || specialties[0];
  const scenariosInSpecialty = scenarios.filter((s) => s.specialty === specialty);

  const visibleCategoryKeys = useMemo(() => {
    const set = new Set(scenariosInSpecialty.map((s) => s.category));
    return Object.keys(categories).filter((k) => set.has(k));
  }, [categories, scenariosInSpecialty]);

  useEffect(() => {
    if (cat !== 'all' && !visibleCategoryKeys.includes(cat)) setCat('all');
  }, [specialty, cat, visibleCategoryKeys]);

  const filtered = scenariosInSpecialty.filter((s) => (
    (cat === 'all' || s.category === cat)
    && (diff === 'all' || s.difficulty === diff)
    && (
      !q
      || s.title.toLowerCase().includes(q.toLowerCase())
      || s.patient.toLowerCase().includes(q.toLowerCase())
      || s.background.toLowerCase().includes(q.toLowerCase())
      || scenarioField(s, 'title', 'zh').includes(q)
      || scenarioField(s, 'background', 'zh').includes(q)
    )
  ));

  return (
    <div className="fade-up">
      <section className="pad-page-top" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h1 className="display page-title" style={{ margin: 0, color: T.ink, lineHeight: 1.08 }}>{t('scenarios_title')}</h1>
          <p className="body page-sub" style={{ color: T.inkMuted, marginTop: 8, fontWeight: 400 }}>{t('scenarios_sub')}</p>
        </div>
      </section>

      <section style={{ padding: '0 32px', background: T.white, borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <div style={{ display: 'flex', gap: 4, overflowX: 'auto', paddingBottom: 2 }}>
            {specialties.map((spec) => {
              const active = spec.id === specialty;
              const Icon = spec.icon;
              const isAvailable = spec.status === 'live' || spec.status === 'preview';
              return (
                <button
                  key={spec.id}
                  onClick={() => setSpecialty(spec.id)}
                  className="focus-ring"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '14px 16px',
                    background: 'transparent',
                    border: 'none',
                    borderBottom: active ? `2px solid ${T.blue}` : '2px solid transparent',
                    color: active ? T.blue : (isAvailable ? T.inkSoft : T.inkFaint),
                    cursor: 'pointer',
                    fontSize: 13,
                    fontWeight: active ? 500 : 400,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Icon size={14} strokeWidth={active ? 2.25 : 1.75} />
                  <span>{t(spec.labelKey)}</span>
                  {spec.status === 'preview' && (
                    <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 4, background: T.amberTint, color: T.amber, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {t('spec_status_preview')}
                    </span>
                  )}
                  {spec.status === 'roadmap' && (
                    <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 4, background: T.gray, color: T.inkMuted, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                      {t('spec_status_roadmap')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {selectedSpec.status === 'roadmap' ? (
        <RoadmapPlaceholder selectedSpec={selectedSpec} t={t} />
      ) : (
        <>
          <section style={{ padding: '20px 32px', background: 'rgba(255,255,255,0.82)', backdropFilter: 'saturate(180%) blur(20px)', WebkitBackdropFilter: 'saturate(180%) blur(20px)', position: 'sticky', top: 0, zIndex: 5 }}>
            <div style={{ maxWidth: 1080, margin: '0 auto' }}>
              {selectedSpec.status === 'preview' && (
                <div style={{ padding: '10px 14px', background: T.amberTint, borderLeft: `3px solid ${T.amber}`, borderRadius: 8, fontSize: 12, color: T.inkSoft, marginBottom: 14, lineHeight: 1.55 }}>
                  {t('spec_preview_note')}
                </div>
              )}
              <div style={{ position: 'relative', marginBottom: 16 }}>
                <Search size={15} color={T.inkMuted} style={{ position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={t('search_placeholder')}
                  className="focus-ring body"
                  style={{ width: '100%', padding: '12px 16px 12px 42px', background: T.gray, border: 'none', borderRadius: 11, fontSize: 15, color: T.ink, outline: 'none' }}
                />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                <Chip active={cat === 'all'} onClick={() => setCat('all')}>{t('all_categories')}</Chip>
                {visibleCategoryKeys.map((k) => (
                  <Chip key={k} active={cat === k} onClick={() => setCat(k)}>{t(categories[k].labelKey)}</Chip>
                ))}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <Chip active={diff === 'all'} onClick={() => setDiff('all')}>{t('all_levels')}</Chip>
                {Object.entries(difficulty).map(([k, v]) => (
                  <Chip key={k} active={diff === k} onClick={() => setDiff(k)}>{t(v.labelKey)}</Chip>
                ))}
              </div>
            </div>
          </section>
          <section className="pad-page-body" style={{ background: T.gray }}>
            <div style={{ maxWidth: 1080, margin: '0 auto' }}>
              {filtered.length === 0 ? (
                <div className="card" style={{ padding: 64, textAlign: 'center' }}>
                  <div className="body" style={{ fontSize: 15, color: T.inkMuted }}>{t('no_matches')}</div>
                </div>
              ) : (
                <div className="grid-3">
                  {filtered.map((scenario) => (
                    <StudentScenarioCard
                      key={scenario.id}
                      scenario={scenario}
                      onStart={onStart}
                      t={t}
                      locale={locale}
                      isPreview={selectedSpec.status === 'preview'}
                      categories={categories}
                      categoryFallback={categoryFallback}
                      difficulty={difficulty}
                      scenarioField={scenarioField}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function RoadmapPlaceholder({ selectedSpec, t }) {
  const Icon = selectedSpec.icon;
  return (
    <section className="pad-page-body" style={{ background: T.gray }}>
      <div style={{ maxWidth: 720, margin: '0 auto' }}>
        <div className="card" style={{ padding: '64px 40px', textAlign: 'center' }}>
          <div style={{ width: 56, height: 56, borderRadius: 16, background: T.gray, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
            <Icon size={24} color={T.inkMuted} strokeWidth={1.75} />
          </div>
          <div className="subhead" style={{ fontSize: 18, color: T.ink, marginBottom: 8 }}>
            {t(selectedSpec.labelKey)} 繚 {t('spec_roadmap_title')}
          </div>
          <div className="caption" style={{ fontSize: 13, color: T.inkMuted, maxWidth: 460, margin: '0 auto', lineHeight: 1.6 }}>
            {t('spec_roadmap_body')}
          </div>
        </div>
      </div>
    </section>
  );
}

function Chip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="pill focus-ring"
      style={{
        padding: '6px 14px',
        fontSize: 13,
        fontWeight: active ? 500 : 400,
        background: active ? T.ink : T.gray,
        color: active ? T.white : T.inkSoft,
        border: 'none',
        cursor: 'pointer',
      }}
    >
      {children}
    </button>
  );
}
