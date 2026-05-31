import React from 'react';
import { ChevronRight, MessageSquare } from 'lucide-react';
import { T } from '../../lib/theme.js';

export default function Records({ t, records, onOpen, categories, categoryFallback }) {
  return (
    <div className="fade-up">
      <section className="pad-page-top" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h1 className="display page-title" style={{ margin: 0, color: T.ink, lineHeight: 1.08 }}>{t('history_title')}</h1>
          <p className="body page-sub" style={{ color: T.inkMuted, marginTop: 8, fontWeight: 400 }}>{t('history_sub')}</p>
        </div>
      </section>
      <section className="pad-page-body" style={{ background: T.gray }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          {records.length === 0 ? (
            <div className="card" style={{ padding: 80, textAlign: 'center' }}>
              <MessageSquare size={28} color={T.inkFaint} style={{ marginBottom: 12 }} />
              <div className="body" style={{ fontSize: 17, color: T.ink, marginBottom: 4, fontWeight: 500 }}>{t('no_recorded')}</div>
              <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{t('no_recorded_sub')}</div>
            </div>
          ) : (
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              {records.map((record, index) => (
                <RecordRow
                  key={record.id}
                  record={record}
                  index={index}
                  total={records.length}
                  t={t}
                  onOpen={onOpen}
                  categories={categories}
                  categoryFallback={categoryFallback}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function RecordRow({ record, index, total, t, onOpen, categories, categoryFallback }) {
  const category = categories[record.category] || categoryFallback;
  const Icon = category.icon;

  return (
    <button
      onClick={() => onOpen(record)}
      className="focus-ring"
      style={{
        width: '100%',
        padding: '18px 24px',
        background: 'transparent',
        border: 'none',
        borderBottom: index < total - 1 ? '1px solid rgba(0,0,0,0.06)' : 'none',
        cursor: 'pointer',
        textAlign: 'left',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
      }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0,0,0,0.02)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
    >
      <div style={{ width: 40, height: 40, borderRadius: 10, background: T.gray, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon size={18} color={T.ink} strokeWidth={1.75} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="subhead" style={{ fontSize: 15, color: T.ink, marginBottom: 2 }}>{record.title}</div>
        <div className="caption" style={{ fontSize: 12, color: T.inkMuted }}>
          {t(category.labelKey)} 繚 {new Date(record.completedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} 繚 {record.duration} {t('min_unit')} 繚 {record.messageCount} {t('msg_unit')}
        </div>
      </div>
      {record.scores?.overall != null && (
        <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 2 }}>
          <span className="num" style={{ fontSize: 20, color: T.blue }}>{record.scores.overall}</span>
          <span className="caption" style={{ fontSize: 12, color: T.inkMuted }}>/10</span>
        </div>
      )}
      <ChevronRight size={16} color={T.inkFaint} />
    </button>
  );
}
