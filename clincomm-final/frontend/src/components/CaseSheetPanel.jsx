import React from 'react';

const CASE_SHEET_TOKENS = {
  white: '#ffffff',
  ink: '#1d1d1f',
  inkSoft: 'rgba(0, 0, 0, 0.8)',
  inkMuted: 'rgba(0, 0, 0, 0.56)',
};

const CASE_SHEET_LABELS = {
  zh: {
    titleFallback: '病例單',
    visitDate: '住院/就診日期',
    name: '姓名',
    age: '年齡',
    gender: '性別',
    religion: '宗教信仰',
    allergy: '過敏史',
    height: '身高',
    weight: '體重',
    pastHistory: '過去病史',
    vitals: '生命徵象 / 觀察資料',
    clinicalContext: '臨床脈絡 / 已知資訊',
    chiefComplaint: '此次入院主述及情況：',
    currentSituation: '目前情境與病情/互動變化：',
    unknown: '待確認',
    situationFallback: '依本情境建立。',
  },
  en: {
    titleFallback: 'Case Sheet',
    visitDate: 'Visit / admission date',
    name: 'Name',
    age: 'Age',
    gender: 'Gender',
    religion: 'Religion',
    allergy: 'Allergies',
    height: 'Height',
    weight: 'Weight',
    pastHistory: 'Past history',
    vitals: 'Vital Signs / Observations',
    clinicalContext: 'Clinical Context / Known Information',
    chiefComplaint: 'Chief Complaint and Presenting Concern:',
    currentSituation: 'Current Situation and Clinical Course:',
    unknown: 'To be confirmed',
    situationFallback: 'Built from the current case context.',
  },
};

const FACT_ALIASES = {
  visitDate: ['就診/入院日期', 'Visit / admission date'],
  name: ['姓名', 'Name'],
  age: ['年齡', 'Age'],
  gender: ['性別', 'Gender'],
  religion: ['宗教信仰', 'Religion'],
  height: ['身高', 'Height'],
  weight: ['體重', 'Weight'],
  allergy: ['過敏史', 'Allergies'],
  pastHistory: ['過去病史', 'Past history'],
  chiefComplaint: ['此次主述及情況', 'Chief complaint / presenting concern'],
};

export function cleanCaseSheetText(value) {
  return String(value || '')
    .replace(/(?:\u6a21\u64ec|\u64ec\u771f)\s*[\uff1a:]\s*/g, '')
    .replace(/(?:\u6a21\u64ec|\u64ec\u771f)\s*\/\s*/g, '')
    .replace(/(?:Simulated|Simulation)\s*(?:case\s*data)?\s*[:\uff1a]\s*/gi, '')
    .replace(/(?:Simulated|Simulation)\s*\/\s*/gi, '')
    .replace(/(?:Simulated|Simulation)\s*case\s*data\s*[：:]\s*/gi, '')
    .replace(/(?:Simulated|Simulation)\s*[：:]\s*/gi, '')
    .replace(/(?:Simulated|Simulation)\s+as\s+/gi, '')
    .replace(/(?:Simulated|Simulation)\s+with\s+/gi, 'with ')
    .replace(/(?:Simulated|Simulation)\//gi, '')
    .replace(/\b(?:Simulated|Simulation)\b/gi, '')
    .replace(/(?:模擬|擬真)\s*病例資料\s*[：:]\s*/g, '')
    .replace(/(?:模擬|擬真)\s*[：:]\s*/g, '')
    .replace(/(?:模擬|擬真)\s*為/g, '')
    .replace(/(?:模擬|擬真)\s*有/g, '有')
    .replace(/(?:模擬|擬真)\//g, '')
    .replace(/模擬|擬真/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export default function CaseSheetPanel({ caseSheet, locale = 'zh', tokens }) {
  const T = tokens || CASE_SHEET_TOKENS;
  const L = locale === 'zh' ? CASE_SHEET_LABELS.zh : CASE_SHEET_LABELS.en;
  const factMap = new Map((caseSheet?.facts || []).map(fact => [fact.label, fact.value]));
  const fact = (key) => {
    const labels = FACT_ALIASES[key] || [key];
    const value = labels.map(label => factMap.get(label)).find(Boolean);
    return cleanCaseSheetText(value || L.unknown);
  };
  const vitals = Array.isArray(caseSheet?.vitals)
    ? caseSheet.vitals.map(item => ({ ...item, value: cleanCaseSheetText(item.value) }))
    : [];
  const clinicalContext = Array.isArray(caseSheet?.clinicalContext)
    ? caseSheet.clinicalContext.map(cleanCaseSheetText).filter(Boolean)
    : [];
  const fieldStyle = {
    padding: '7px 8px',
    borderRight: '1px solid rgba(0,0,0,0.12)',
    borderBottom: '1px solid rgba(0,0,0,0.12)',
    minWidth: 0,
  };
  const labelStyle = { fontSize: 10, color: T.inkMuted, marginBottom: 3 };
  const valueStyle = { fontSize: 12, color: T.ink, lineHeight: 1.35, overflowWrap: 'anywhere' };
  const sectionTitleStyle = { fontSize: 13, color: T.ink, marginBottom: 6 };
  const sectionBodyStyle = { fontSize: 12, color: T.inkSoft, lineHeight: 1.65, whiteSpace: 'pre-wrap' };

  const renderKeyValueGrid = (items, columns = '1fr 1fr') => (
    <div style={{
      display: 'grid',
      gridTemplateColumns: columns,
      borderTop: '1px solid rgba(0,0,0,0.12)',
      borderLeft: '1px solid rgba(0,0,0,0.12)',
      marginBottom: 12,
    }}>
      {items.map((item, idx) => (
        <div key={`${item.label}-${idx}`} style={{ ...fieldStyle, ...(item.full ? { gridColumn: '1 / -1' } : {}) }}>
          <div style={labelStyle}>{item.label}</div>
          <div style={valueStyle}>{cleanCaseSheetText(item.value)}</div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="case-sheet-panel" style={{
      background: T.white,
      border: '1px solid rgba(0,0,0,0.14)',
      boxShadow: 'rgba(0,0,0,0.06) 0px 1px 8px',
      padding: 16,
      color: T.ink,
    }}>
      <div className="subhead" style={{ fontSize: 16, color: T.ink, lineHeight: 1.3, textAlign: 'center', marginBottom: 14 }}>
        {cleanCaseSheetText(caseSheet?.title || L.titleFallback)}
      </div>

      {renderKeyValueGrid([
        { label: L.visitDate, value: fact('visitDate') },
        { label: L.name, value: fact('name') },
        { label: L.age, value: fact('age') },
        { label: L.gender, value: fact('gender') },
        { label: L.religion, value: fact('religion') },
        { label: L.allergy, value: fact('allergy') },
        { label: L.height, value: fact('height') },
        { label: L.weight, value: fact('weight') },
        { label: L.pastHistory, value: fact('pastHistory'), full: true },
      ])}

      {vitals.length > 0 && (
        <section style={{ marginBottom: 12 }}>
          <div className="subhead" style={sectionTitleStyle}>{L.vitals}</div>
          {renderKeyValueGrid(vitals)}
        </section>
      )}

      {clinicalContext.length > 0 && (
        <section style={{ marginBottom: 12 }}>
          <div className="subhead" style={sectionTitleStyle}>{L.clinicalContext}</div>
          <ul style={{ margin: 0, paddingLeft: 18, color: T.inkSoft, fontSize: 12, lineHeight: 1.65 }}>
            {clinicalContext.map((item, idx) => <li key={idx}>{item}</li>)}
          </ul>
        </section>
      )}

      <section style={{ marginBottom: 12 }}>
        <div className="subhead" style={sectionTitleStyle}>
          {L.chiefComplaint}
        </div>
        <div className="body" style={sectionBodyStyle}>
          {cleanCaseSheetText(caseSheet?.chiefComplaint || fact('chiefComplaint'))}
        </div>
      </section>

      <section style={{ marginBottom: 12 }}>
        <div className="subhead" style={sectionTitleStyle}>
          {L.currentSituation}
        </div>
        <div className="body" style={sectionBodyStyle}>
          {cleanCaseSheetText(caseSheet?.currentSituation || caseSheet?.summary || L.situationFallback)}
        </div>
      </section>
    </div>
  );
}
