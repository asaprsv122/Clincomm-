import React, { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  Tooltip,
} from 'recharts';
import { T } from '../../lib/theme.js';

export default function ProgressCharts({ t, records, categories }) {
  const stats = useMemo(() => {
    if (records.length === 0) return null;
    const rev = [...records].reverse();
    const avg = (k) => records.reduce((s, r) => s + (r.scores?.[k] || 0), 0) / records.length;
    const trend = rev.map((r, i) => ({ x: i + 1, score: r.scores?.overall || 0 }));
    const radar = [
      { dim: t('score_empathy'), value: avg('empathy') },
      { dim: t('score_tech'), value: avg('technique') },
      { dim: t('score_safety'), value: avg('safety') },
      { dim: t('score_overall'), value: avg('overall') },
    ];
    const catCounts = {};
    records.forEach((r) => { catCounts[r.category] = (catCounts[r.category] || 0) + 1; });
    const catData = Object.entries(catCounts).map(([k, v]) => ({
      name: categories[k]?.labelKey ? t(categories[k].labelKey) : k,
      count: v,
    }));
    const techCounts = {};
    records.forEach((r) => r.techniquesUsed?.forEach((te) => { techCounts[te] = (techCounts[te] || 0) + 1; }));
    const techs = Object.entries(techCounts).sort((a, b) => b[1] - a[1]).slice(0, 7);
    const maxTech = Math.max(1, ...techs.map((te) => te[1]));
    return {
      overall: avg('overall').toFixed(1),
      empathy: avg('empathy').toFixed(1),
      technique: avg('technique').toFixed(1),
      safety: avg('safety').toFixed(1),
      trend,
      radar,
      catData,
      techs,
      maxTech,
    };
  }, [records, t, categories]);

  if (!stats) {
    return (
      <div className="fade-up">
        <section className="pad-page-top" style={{ background: T.white }}>
          <div style={{ maxWidth: 1080, margin: '0 auto' }}>
            <h1 className="display page-title" style={{ margin: 0, color: T.ink, lineHeight: 1.08 }}>{t('progress_title')}</h1>
            <p className="body page-sub" style={{ color: T.inkMuted, marginTop: 8, fontWeight: 400 }}>{t('progress_empty_sub')}</p>
          </div>
        </section>
        <section className="pad-page-body" style={{ background: T.gray }}>
          <div style={{ maxWidth: 1080, margin: '0 auto' }}>
            <div className="card" style={{ padding: 80, textAlign: 'center' }}>
              <BarChart3 size={28} color={T.inkFaint} style={{ marginBottom: 10 }} />
              <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{t('no_data')}</div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="fade-up">
      <section className="pad-page-top" style={{ background: T.white }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>
          <h1 className="display page-title" style={{ margin: 0, color: T.ink, lineHeight: 1.08 }}>{t('progress_title')}</h1>
          <p className="body page-sub" style={{ color: T.inkMuted, marginTop: 8, fontWeight: 400 }}>{t('progress_sub_n', records.length)}</p>
        </div>
      </section>
      <section style={{ padding: '20px 20px 16px', background: T.white }}>
        <div className="grid-4" style={{ maxWidth: 1080, margin: '0 auto', gap: 10 }}>
          <MiniStat label={t('mini_avg')} value={stats.overall} />
          <MiniStat label={t('score_empathy')} value={stats.empathy} />
          <MiniStat label={t('score_tech')} value={stats.technique} />
          <MiniStat label={t('score_safety')} value={stats.safety} />
        </div>
      </section>
      <section className="pad-page-body" style={{ background: T.gray }}>
        <div className="grid-2" style={{ maxWidth: 1080, margin: '0 auto' }}>
          <ChartCard title={t('chart_trend')}>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={stats.trend} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="rgba(0,0,0,0.06)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="x" stroke={T.inkMuted} fontSize={11} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 10]} stroke={T.inkMuted} fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: T.white, border: 'none', borderRadius: 10, fontSize: 12, boxShadow: T.cardShadow }} />
                <Line type="monotone" dataKey="score" stroke={T.blue} strokeWidth={2.5} dot={{ fill: T.blue, r: 3, strokeWidth: 0 }} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title={t('chart_skills')}>
            <ResponsiveContainer width="100%" height={220}>
              <RadarChart data={stats.radar}>
                <PolarGrid stroke="rgba(0,0,0,0.08)" />
                <PolarAngleAxis dataKey="dim" tick={{ fill: T.inkSoft, fontSize: 12 }} />
                <PolarRadiusAxis domain={[0, 10]} tick={{ fill: T.inkMuted, fontSize: 9 }} axisLine={false} />
                <Radar dataKey="value" stroke={T.blue} fill={T.blue} fillOpacity={0.18} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title={t('chart_cat')}>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={stats.catData} margin={{ top: 10, right: 10, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="rgba(0,0,0,0.06)" strokeDasharray="2 4" vertical={false} />
                <XAxis dataKey="name" stroke={T.inkMuted} fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke={T.inkMuted} fontSize={11} allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: T.white, border: 'none', borderRadius: 10, fontSize: 12, boxShadow: T.cardShadow }} cursor={{ fill: 'rgba(0,113,227,0.08)' }} />
                <Bar dataKey="count" fill={T.blue} radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
          <ChartCard title={t('chart_tech')}>
            <div style={{ paddingTop: 4 }}>
              {stats.techs.length === 0 ? (
                <div className="caption" style={{ fontSize: 12, color: T.inkMuted, paddingTop: 16 }}>{t('no_data')}</div>
              ) : stats.techs.map(([te, n]) => (
                <div key={te} style={{ marginBottom: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                    <span style={{ color: T.ink }}>{te}</span>
                    <span className="num" style={{ fontSize: 13, color: T.inkMuted }}>{n}?</span>
                  </div>
                  <div style={{ height: 4, background: 'rgba(0,0,0,0.06)', borderRadius: 2, overflow: 'hidden' }}>
                    <div style={{ width: `${(n / stats.maxTech) * 100}%`, height: '100%', background: T.blue, borderRadius: 2, transition: 'width 500ms' }} />
                  </div>
                </div>
              ))}
            </div>
          </ChartCard>
        </div>
      </section>
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="card" style={{ padding: 20, boxShadow: T.cardShadow }}>
      <div className="num" style={{ fontSize: 30, color: T.ink, lineHeight: 1, marginBottom: 4 }}>{value}</div>
      <div className="caption" style={{ fontSize: 11, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
    </div>
  );
}

function ChartCard({ title, children }) {
  return (
    <div className="card" style={{ padding: 24, boxShadow: T.cardShadow }}>
      <div className="caption" style={{ fontSize: 13, fontWeight: 600, color: T.ink, marginBottom: 16 }}>{title}</div>
      {children}
    </div>
  );
}
