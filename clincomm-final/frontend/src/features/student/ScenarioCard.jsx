import React from 'react';
import { Play } from 'lucide-react';
import { T } from '../../lib/theme.js';

export default function ScenarioCard({
  scenario,
  onStart,
  t,
  locale,
  compact,
  isPreview,
  categories,
  categoryFallback,
  difficulty,
  scenarioField,
}) {
  const category = categories[scenario.category] || categoryFallback;
  const diff = difficulty[scenario.difficulty];
  const Icon = category.icon;

  return (
    <div className="card" style={{ padding: compact ? 24 : 32, display: 'flex', flexDirection: 'column', minHeight: compact ? 240 : 300, boxShadow: T.cardShadow }}>
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: T.gray, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={20} color={T.ink} strokeWidth={1.75} />
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {isPreview && (
            <span className="caption" style={{ fontSize: 10, color: '#b8730e', padding: '3px 10px', background: 'rgba(184, 115, 14, 0.10)', borderRadius: 980, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t('spec_status_preview')}
            </span>
          )}
          <span className="caption" style={{ fontSize: 10, color: T.inkMuted, padding: '3px 10px', background: T.gray, borderRadius: 980 }}>{t(category.labelKey)}</span>
          <span className="caption" style={{ fontSize: 10, color: T.inkMuted, padding: '3px 10px', background: T.gray, borderRadius: 980 }}>{t(diff.labelKey)}</span>
        </div>
      </div>
      <h3 className="title" style={{ fontSize: compact ? 18 : 22, margin: 0, marginBottom: 6, color: T.ink, lineHeight: 1.18 }}>{scenarioField(scenario, 'title', locale)}</h3>
      <div className="caption" style={{ fontSize: 12, color: T.inkMuted, marginBottom: 10 }}>
        {scenario.patient} 繚 {scenario.age} 繚 ~{scenario.duration} min
      </div>
      {!compact && (
        <p className="body" style={{ fontSize: 14, color: T.inkSoft, margin: 0, marginBottom: 16, flex: 1 }}>{scenarioField(scenario, 'background', locale)}</p>
      )}
      {compact && (
        <p className="body" style={{ fontSize: 13, color: T.inkSoft, margin: 0, marginBottom: 16, flex: 1, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{scenarioField(scenario, 'background', locale)}</p>
      )}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        {scenario.techniques.map((technique) => (
          <span key={technique} className="caption" style={{ fontSize: 10, color: T.inkMuted }}>繚 {technique}</span>
        ))}
      </div>
      <div>
        <button
          onClick={() => onStart(scenario)}
          className="pill pill-primary focus-ring"
          style={{ padding: '9px 18px', fontSize: 13, fontWeight: 500, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}
        >
          <Play size={11} fill="#fff" /> {t('start_practice')}
        </button>
      </div>
    </div>
  );
}
