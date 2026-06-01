import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowUpRight, Clock, Loader2, MessageSquare, Mic, MicOff } from 'lucide-react';
import CaseSheetPanel from '../../components/CaseSheetPanel.jsx';
import { CASE_SHEET_CACHE, fallbackCaseSheetFor, generateCaseSheet } from '../../lib/caseSheet.js';
import { T } from '../../lib/theme.js';
import { aiErrorForDisplay, evaluateSession, generateExpertSession, getPatientReply, normalizeAiFailure } from './llmClient.js';
import { CATEGORIES, CATEGORY_FALLBACK, scenarioField } from './scenarioCatalog.js';
import {
  ambientEngine,
  arousalStatusText,
  BioWave,
  MicVisualizer,
  PatientAvatar,
  speakText,
  StatusLine,
  stopSpeaking,
  useSpeechRecognition,
} from './sessionMedia.jsx';

const FONT_STACK = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Helvetica, Arial, sans-serif`;

export default function Session({ t, locale, session, onEnd, voiceEnabled, ambientEnabled }) {
  const { scenario, startedAt } = session;
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneLines, setSceneLines] = useState([]);
  const [messages, setMessages] = useState([]);
  const [streamingText, setStreamingText] = useState('');
  const [input, setInput] = useState('');
  const [waiting, setWaiting] = useState(false);
  const [ending, setEnding] = useState(false);
  const [opened, setOpened] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [showConfirm, setShowConfirm] = useState(false);
  const [evalError, setEvalError] = useState(null);
  const [replyError, setReplyError] = useState(null);
  const [listening, setListening] = useState(false);
  const [micWarn, setMicWarn] = useState(false);
  const [arousal, setArousal] = useState(scenario.baselineArousal);
  const [statusText, setStatusText] = useState(arousalStatusText(scenario.baselineArousal, scenario));
  const [caseSheet, setCaseSheet] = useState(() => fallbackCaseSheetFor(scenario, locale, scenarioField));
  const [caseSheetLoading, setCaseSheetLoading] = useState(false);
  const [caseSheetError, setCaseSheetError] = useState(null);
  const scrollRef = useRef(null); const inputRef = useRef(null); const typerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const cacheKey = `${scenario.id}:${locale}`;
    const fallback = fallbackCaseSheetFor(scenario, locale, scenarioField);
    const cached = CASE_SHEET_CACHE.get(cacheKey);
    setCaseSheet(cached || fallback);
    setCaseSheetError(null);
    if (cached) {
      setCaseSheetLoading(false);
      return () => { cancelled = true; };
    }
    setCaseSheetLoading(true);
    generateCaseSheet(scenario, locale, scenarioField)
      .then((sheet) => {
        if (cancelled) return;
        CASE_SHEET_CACHE.set(cacheKey, sheet);
        setCaseSheet(sheet);
      })
      .catch((err) => {
        if (cancelled) return;
        setCaseSheetError(err);
        setCaseSheet(fallback);
      })
      .finally(() => {
        if (!cancelled) setCaseSheetLoading(false);
      });
    return () => { cancelled = true; };
  }, [scenario.id, locale]);

  useEffect(() => {
    let cancelled = false;
    if (ambientEnabled) ambientEngine.start(scenario.environment);
    const reveal = async () => {
      const header = scenarioField(scenario, 'sceneHeader', locale);
      for (let i = 0; i < header.length; i++) {
        if (cancelled) return;
        setSceneLines(prev => [...prev, header[i]]);
        await new Promise(r => setTimeout(r, i === 0 ? 500 : 400));
      }
      await new Promise(r => setTimeout(r, 600));
      if (cancelled) return;
      setSceneReady(true);
    };
    reveal();
    return () => { cancelled = true; ambientEngine.stop(); };
  }, []);

  useEffect(() => {
    if (!sceneReady) return;
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(id);
  }, [sceneReady, startedAt]);

  const typeOut = useCallback((fullText) => {
    return new Promise((resolve) => {
      const cfg = scenario.typing;
      let i = 0;
      setStreamingText('');
      const tick = () => {
        if (i >= fullText.length) { setStreamingText(''); resolve(); return; }
        const nextChar = fullText[i];
        setStreamingText(fullText.slice(0, i + 1));
        i++;
        let delay = cfg.charMs;
        if (/[.!?]/.test(nextChar)) delay = cfg.periodPause;
        else if (/[,;—:]/.test(nextChar)) delay = cfg.commaPause;
        typerRef.current = setTimeout(tick, delay);
      };
      tick();
    });
  }, [scenario]);

  useEffect(() => {
    if (!sceneReady) return;
    let cancelled = false;
    (async () => {
      setWaiting(true);
      setReplyError(null);
      try {
        const { reply, arousal: newAr } = await getPatientReply(scenario, [
          { role: 'user', text: '(Clinical setting — the clinician has just entered. Respond in character as the patient, giving your first line or how you present, consistent with the scenario background.)' },
        ], scenario.baselineArousal, locale);
        if (cancelled) return;
        setWaiting(false);
        setArousal(newAr);
        setStatusText(arousalStatusText(newAr, scenario));
        if (voiceEnabled) speakText(reply, scenario.voice);
        await typeOut(reply);
        if (cancelled) return;
        setMessages([{ role: 'patient', text: reply, arousal: newAr }]);
        setOpened(true);
        setTimeout(() => inputRef.current?.focus(), 100);
      } catch (err) {
        if (cancelled) return;
        console.warn('[patient-reply] opening failed:', err);
        setWaiting(false);
        setReplyError(aiErrorForDisplay(err, locale, { phase: 'opening' }));
        setOpened(true);
      }
    })();
    return () => { cancelled = true; if (typerRef.current) clearTimeout(typerRef.current); stopSpeaking(); };
  }, [sceneReady]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }); }, [messages, waiting, streamingText]);

  const onInterim = useCallback((txt) => setInput(txt), []);
  const onFinal = useCallback((txt) => { setInput(txt); setListening(false); }, []);
  const rec = useSpeechRecognition(onFinal, onInterim);
  const startListening = () => {
    if (!rec.supported) { setMicWarn(true); return; }
    stopSpeaking();
    setListening(true);
    const ok = rec.start();
    if (!ok) { setListening(false); setMicWarn(true); }
  };
  const stopListening = () => { rec.stop(); setListening(false); };

  const send = async () => {
    const text = input.trim();
    if (!text || waiting || replyError) return;
    const next = [...messages, { role: 'user', text }];
    setMessages(next); setInput(''); setReplyError(null); setWaiting(true);
    try {
      const { reply, arousal: newAr } = await getPatientReply(scenario, next, arousal, locale);
      setWaiting(false);
      setArousal(newAr);
      setStatusText(arousalStatusText(newAr, scenario));
      if (voiceEnabled) speakText(reply, scenario.voice);
      await typeOut(reply);
      setMessages([...next, { role: 'patient', text: reply, arousal: newAr }]);
    } catch (err) {
      console.warn('[patient-reply] turn failed:', err);
      setWaiting(false);
      setReplyError(aiErrorForDisplay(err, locale, { phase: 'turn' }));
    }
  };

  const retryPatientReply = async () => {
    if (waiting || !replyError) return;
    const isOpening = replyError.phase === 'opening' || messages.length === 0;
    const history = isOpening
      ? [{ role: 'user', text: '(Clinical setting - the clinician has just entered. Respond in character as the patient, giving your first line or how you present, consistent with the scenario background.)' }]
      : messages;
    const baseArousal = isOpening ? scenario.baselineArousal : arousal;
    setReplyError(null);
    setWaiting(true);
    try {
      const { reply, arousal: newAr } = await getPatientReply(scenario, history, baseArousal, locale);
      setWaiting(false);
      setArousal(newAr);
      setStatusText(arousalStatusText(newAr, scenario));
      if (voiceEnabled) speakText(reply, scenario.voice);
      await typeOut(reply);
      if (isOpening) {
        setMessages([{ role: 'patient', text: reply, arousal: newAr }]);
      } else {
        setMessages([...messages, { role: 'patient', text: reply, arousal: newAr }]);
      }
      setOpened(true);
      setTimeout(() => inputRef.current?.focus(), 100);
    } catch (err) {
      console.warn('[patient-reply] retry failed:', err);
      setWaiting(false);
      setReplyError(aiErrorForDisplay(err, locale, { phase: isOpening ? 'opening' : 'turn' }));
    }
  };

  const requestFinish = () => { if (typerRef.current) clearTimeout(typerRef.current); stopSpeaking(); setShowConfirm(true); };
  const confirmFinish = async () => { setShowConfirm(false); await runEval(messages, Math.max(1, Math.round(elapsed / 60))); };
  const runEval = async (msgList, durationMin) => {
    setEnding(true); setEvalError(null);
    try {
      const ev = await evaluateSession(scenario, msgList, locale);
      let expert = null;
      try { expert = await generateExpertSession(scenario, msgList, locale); } catch {}
      onEnd({
        id: `rec-${Date.now()}`, scenarioId: scenario.id, title: scenario.title, category: scenario.category,
        completedAt: Date.now(), duration: durationMin, messageCount: msgList.length,
        assignmentId: scenario.assignmentId,
        transcript: msgList, scores: ev.scores,
        scenarioVersion: scenario.scenarioVersion, rubricVersion: scenario.rubricVersion,
        evaluationToken: ev.evaluationToken,
        feedback: { strengths: ev.strengths, growth: ev.growth },
        techniquesUsed: ev.techniquesUsed || [], keyMoments: ev.keyMoments || [], expert,
      });
    } catch (err) {
      console.warn('[evaluation] failed:', err);
      setEnding(false);
      const diagnostic = normalizeAiFailure(err, locale);
      setEvalError({
        messages: msgList,
        duration: durationMin,
        message: diagnostic.message,
        detail: diagnostic.detail,
        code: diagnostic.code,
      });
    }
  };
  const discardSession = () => { setEvalError(null); onEnd(null); };

  const cat = CATEGORIES[scenario.category] || CATEGORY_FALLBACK; const Icon = cat.icon;
  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const turns = Math.ceil(messages.length / 2);

  if (!sceneReady) {
    return (
      <div style={{ position: 'fixed', inset: 0, background: T.black, color: T.white,
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    padding: 40, zIndex: 100, fontFamily: FONT_STACK }}>
        <div className="caption fade-in" style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 40 }}>
          {t('entering_scene')}
        </div>
        <div style={{ textAlign: 'center', maxWidth: 560 }}>
          {sceneLines.map((line, i) => (
            <div key={i} className="fade-in display"
              style={{ fontSize: i === 0 ? 34 : 22, marginBottom: 14,
                       color: i === 0 ? T.white : 'rgba(255,255,255,0.72)', lineHeight: 1.2 }}>
              {line}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (ending) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 20 }}>
        <Loader2 size={32} color={T.blue} className="spin" />
        <div className="title" style={{ fontSize: 24, color: T.ink }}>{t('analyzing')}</div>
        <div className="caption" style={{ fontSize: 13, color: T.inkMuted }}>{t('analyzing_sub')}</div>
      </div>
    );
  }

  if (evalError) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 16, padding: 32 }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: T.amberTint,
                      display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <AlertTriangle size={26} color={T.amber} strokeWidth={2} />
        </div>
        <div className="title" style={{ fontSize: 24, color: T.ink }}>{t('eval_failed_t')}</div>
        <div className="body" style={{ fontSize: 14, color: T.inkMuted, maxWidth: 480, textAlign: 'center' }}>{t('eval_failed_s')}</div>
        {evalError.message && (
          <div style={{ maxWidth: 560, width: '100%', padding: 12, borderRadius: 10, background: T.gray, color: T.inkSoft,
                        fontSize: 12, lineHeight: 1.45, wordBreak: 'break-word' }}>
            <div className="caption" style={{ fontSize: 11, fontWeight: 700, color: T.inkMuted, marginBottom: 4 }}>{t('eval_failed_detail')}</div>
            <div>{evalError.message}</div>
            {evalError.detail && <div style={{ marginTop: 6, color: T.inkMuted }}>{evalError.detail}</div>}
          </div>
        )}
        <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
          <button onClick={() => runEval(evalError.messages, evalError.duration)} className="pill pill-primary focus-ring"
            style={{ padding: '10px 22px', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>{t('retry_eval')}</button>
          <button onClick={discardSession} className="pill pill-outline focus-ring"
            style={{ padding: '10px 22px', fontSize: 14, cursor: 'pointer', color: T.inkSoft, borderColor: T.inkMuted }}>{t('discard')}</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: T.white }}>
      <style>{`
        .sess-layout { flex: 1; min-height: 0; display: flex; }
        .sess-body { flex: 1; min-width: 0; }
        .sess-case-aside {
          width: 360px;
          flex: 0 0 360px;
          border-left: 1px solid rgba(0,0,0,0.06);
          background: #fbfbfd;
          overflow-y: auto;
          padding: 20px 18px;
        }
        @media (max-width: 767px) {
          .sess-biowave, .sess-timer { display: none !important; }
          .sess-header { padding: 12px 16px !important; gap: 10px !important; }
          .sess-body { padding: 16px 14px !important; }
          .sess-input-bar { padding: 10px 14px 16px !important; }
        }
        @media (max-width: 1023px) and (min-width: 768px) {
          .sess-biowave { display: none !important; }
          .sess-header { padding: 12px 20px !important; }
          .sess-body { padding: 20px 24px !important; }
        }
        @media (min-width: 1024px) {
          .sess-input-bar { padding-right: 424px !important; }
        }
        @media (max-width: 1023px) {
          .sess-layout { flex-direction: column; }
          .sess-case-aside {
            order: -1;
            width: auto;
            flex: 0 0 auto;
            max-height: 42vh;
            border-left: none;
            border-bottom: 1px solid rgba(0,0,0,0.06);
            padding: 14px 16px;
          }
        }
      `}</style>
      <header className="sess-header" style={{ padding: '14px 24px', background: 'rgba(255,255,255,0.85)',
                       backdropFilter: 'saturate(180%) blur(20px)', WebkitBackdropFilter: 'saturate(180%) blur(20px)',
                       borderBottom: '1px solid rgba(0,0,0,0.06)',
                       display: 'flex', alignItems: 'center', gap: 14,
                       position: 'sticky', top: 0, zIndex: 10 }}>
        <PatientAvatar gender={scenario.gender} arousal={arousal} size={40} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
            <div className="subhead" style={{ fontSize: 15, color: T.ink }}>{scenario.patient} · {scenario.age}</div>
            <span className="caption" style={{ fontSize: 11, color: T.inkMuted }}>· {t(cat.labelKey)}</span>
          </div>
          <StatusLine text={statusText} />
        </div>
        <div className="sess-biowave" style={{ paddingRight: 14, borderRight: '1px solid rgba(0,0,0,0.08)' }}>
          <BioWave arousal={arousal} width={180} height={36} />
        </div>
        <div className="num sess-timer" style={{ fontSize: 13, color: T.inkMuted, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 60 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Clock size={12} color={T.inkFaint} /> {mmss}
          </span>
          <span className="caption" style={{ fontSize: 11, color: T.inkFaint, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MessageSquare size={10} /> {turns} {t('turns_unit')}
          </span>
        </div>
        <button onClick={requestFinish} className="pill pill-primary focus-ring"
          style={{ padding: '8px 14px', fontSize: 13, fontWeight: 500, cursor: 'pointer', flexShrink: 0 }}>{t('end_evaluate')}</button>
      </header>

      <div className="sess-layout">
        <div ref={scrollRef} className="sess-body" style={{ overflowY: 'auto', padding: '24px 32px' }}>
          <div style={{ maxWidth: 680, margin: '0 auto' }}>
            {opened && (
              <div className="caption" style={{ textAlign: 'center', fontSize: 11, color: T.inkFaint, padding: '8px 0 20px', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                {t('session_started')}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className="fade-up" style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', marginBottom: 6 }}>
                <div style={{ maxWidth: '72%', padding: '9px 14px',
                              background: m.role === 'user' ? T.blue : T.gray,
                              color: m.role === 'user' ? T.white : T.ink,
                              borderRadius: 20,
                              borderBottomRightRadius: m.role === 'user' ? 6 : 20,
                              borderBottomLeftRadius: m.role === 'patient' ? 6 : 20,
                              fontSize: 15, lineHeight: 1.35, whiteSpace: 'pre-wrap' }}>
                  {m.text}
                </div>
              </div>
            ))}
            {streamingText && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 6 }}>
                <div style={{ maxWidth: '72%', padding: '9px 14px', background: T.gray, color: T.ink,
                              borderRadius: 20, borderBottomLeftRadius: 6,
                              fontSize: 15, lineHeight: 1.35, whiteSpace: 'pre-wrap' }}>
                  {streamingText}<span style={{ opacity: 0.4 }}>▍</span>
                </div>
              </div>
            )}
            {waiting && !streamingText && (
              <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 6 }}>
                <div style={{ padding: '12px 16px', background: T.gray, borderRadius: 20, borderBottomLeftRadius: 6,
                              display: 'flex', gap: 4, alignItems: 'center' }}>
                  {[0, 160, 320].map(d => (
                    <span key={d} className="dot" style={{ width: 6, height: 6, borderRadius: '50%', background: T.inkMuted, animationDelay: `${d}ms` }} />
                  ))}
                </div>
              </div>
            )}
            {replyError && !waiting && (
              <div className="fade-up" style={{ margin: '12px auto 6px', maxWidth: 520, padding: 14, borderRadius: 14,
                            background: T.amberTint, border: `1px solid rgba(184,115,14,0.22)`, color: T.ink }}>
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <AlertTriangle size={18} color={T.amber} style={{ flexShrink: 0, marginTop: 1 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="caption" style={{ fontSize: 13, fontWeight: 700, color: T.ink, marginBottom: 3 }}>{t('ai_reply_failed_t')}</div>
                    <div className="caption" style={{ fontSize: 12, color: T.inkMuted, lineHeight: 1.45 }}>{t('ai_reply_failed_s')}</div>
                    {replyError.message && (
                      <div style={{ marginTop: 8, padding: 9, borderRadius: 8, background: 'rgba(255,255,255,0.58)',
                                    color: T.inkSoft, fontSize: 11, lineHeight: 1.45, wordBreak: 'break-word' }}>
                        <div className="caption" style={{ fontSize: 10, fontWeight: 700, color: T.inkMuted, marginBottom: 3 }}>{t('eval_failed_detail')}</div>
                        <div>{replyError.message}</div>
                        {replyError.detail && <div style={{ marginTop: 5, color: T.inkMuted }}>{replyError.detail}</div>}
                      </div>
                    )}
                    <button type="button" onClick={retryPatientReply} className="pill pill-primary focus-ring"
                      style={{ marginTop: 10, padding: '7px 14px', border: 'none', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>
                      {t('retry_ai_reply')}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
        <aside className="sess-case-aside">
          <CaseSheetPanel caseSheet={caseSheet} loading={caseSheetLoading} error={caseSheetError} locale={locale} />
        </aside>
      </div>

      <div className="sess-input-bar" style={{ padding: '14px 32px 22px',
                    background: 'rgba(255,255,255,0.82)',
                    backdropFilter: 'saturate(180%) blur(20px)', WebkitBackdropFilter: 'saturate(180%) blur(20px)',
                    borderTop: '1px solid rgba(0,0,0,0.06)' }}>
        <div style={{ maxWidth: 680, margin: '0 auto' }}>
          {micWarn && (
            <div className="caption" style={{ fontSize: 12, color: T.amber, marginBottom: 8, textAlign: 'center' }}>{t('unsupported_mic')}</div>
          )}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
            <div style={{ position: 'relative', width: 36, height: 36 }}>
              <button onMouseDown={startListening} onMouseUp={stopListening}
                onMouseLeave={() => { if (listening) stopListening(); }}
                onTouchStart={(e) => { e.preventDefault(); startListening(); }}
                onTouchEnd={(e) => { e.preventDefault(); stopListening(); }}
                className={`focus-ring ${listening ? 'pulse-ring' : ''}`}
                disabled={waiting || Boolean(replyError) || !rec.supported}
                style={{ width: 36, height: 36, borderRadius: '50%',
                         background: listening ? T.red : (rec.supported && !replyError ? T.gray : T.grayDark),
                         color: listening ? T.white : T.ink,
                         border: 'none', cursor: rec.supported && !replyError ? 'pointer' : 'default',
                         display: 'flex', alignItems: 'center', justifyContent: 'center',
                         flexShrink: 0, transition: 'background 150ms',
                         opacity: rec.supported ? 1 : 0.5, position: 'relative' }}
                title={rec.supported ? t('hold_to_speak') : t('unsupported_mic')}>
                {listening ? <MicOff size={16} strokeWidth={2.25} /> : <Mic size={16} strokeWidth={2.25} />}
              </button>
              <MicVisualizer active={listening} size={36} />
            </div>
            <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={listening ? t('listening') : t('say_something')} rows={1}
              className="focus-ring"
              disabled={waiting || Boolean(replyError)}
              style={{ flex: 1, padding: '10px 16px', background: T.gray, border: 'none', borderRadius: 20,
                       fontSize: 15, color: T.ink, outline: 'none',
                       resize: 'none', maxHeight: 120, lineHeight: 1.4,
                       opacity: replyError ? 0.65 : 1 }} />
            <button onClick={send} disabled={!input.trim() || waiting || Boolean(replyError)} className="focus-ring"
              style={{ width: 36, height: 36, borderRadius: '50%',
                       background: (!input.trim() || waiting || replyError) ? T.grayDark : T.blue,
                       color: T.white, border: 'none',
                       cursor: (!input.trim() || waiting || replyError) ? 'default' : 'pointer',
                       display: 'flex', alignItems: 'center', justifyContent: 'center',
                       flexShrink: 0, transition: 'background 150ms' }}>
              <ArrowUpRight size={18} strokeWidth={2.5} />
            </button>
          </div>
        </div>
      </div>

      {showConfirm && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      zIndex: 100, backdropFilter: 'blur(4px)' }}
          onClick={() => setShowConfirm(false)}>
          <div onClick={e => e.stopPropagation()} style={{ background: T.white, borderRadius: 18, padding: 28, maxWidth: 420, width: '90%',
                                                            boxShadow: '0 20px 50px rgba(0,0,0,0.25)' }}>
            <div className="title" style={{ fontSize: 20, color: T.ink, marginBottom: 8 }}>{t('end_evaluate')}?</div>
            <div className="body" style={{ fontSize: 14, color: T.inkSoft, marginBottom: 20 }}>
              {messages.length < 4 ? t('end_short') : t('end_confirm')}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => setShowConfirm(false)} className="pill focus-ring"
                style={{ padding: '8px 18px', fontSize: 13, background: T.gray, color: T.ink, border: 'none', cursor: 'pointer' }}>{t('cancel')}</button>
              <button onClick={confirmFinish} className="pill pill-primary focus-ring"
                style={{ padding: '8px 18px', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}>{t('end_evaluate')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
