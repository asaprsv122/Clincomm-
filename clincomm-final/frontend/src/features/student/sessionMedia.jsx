import { useCallback, useEffect, useRef } from 'react';
import { T } from '../../lib/theme.js';

export function useSpeechRecognition(onFinal, onInterim) {
  const recRef = useRef(null);
  const supported = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const start = useCallback(() => {
    if (!supported) return false;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SR();
    rec.lang = 'en-US'; rec.continuous = false; rec.interimResults = true;
    let finalText = '';
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText += t; else interim += t;
      }
      if (interim) onInterim?.(interim);
      if (finalText) onInterim?.(finalText);
    };
    rec.onend = () => { if (finalText.trim()) onFinal?.(finalText.trim()); };
    rec.onerror = () => {};
    recRef.current = rec;
    try { rec.start(); return true; } catch { return false; }
  }, [onFinal, onInterim, supported]);
  const stop = useCallback(() => { try { recRef.current?.stop(); } catch {} }, []);
  return { start, stop, supported: !!supported };
}

export function speakText(text, voiceCfg) {
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = voiceCfg.rate; u.pitch = voiceCfg.pitch; u.lang = 'en-US';
    const voices = window.speechSynthesis.getVoices();
    if (voices.length) {
      const en = voices.filter(v => v.lang.startsWith('en'));
      const want = voiceCfg.gender === 'female'
        ? en.find(v => /female|samantha|victoria|karen|moira|tessa|ava|susan|allison|zoe/i.test(v.name))
        : en.find(v => /male|alex|daniel|fred|tom|aaron|oliver|rishi|arthur/i.test(v.name));
      u.voice = want || en[0] || voices[0];
    }
    window.speechSynthesis.speak(u);
  } catch {}
}
export function stopSpeaking() { try { window.speechSynthesis?.cancel(); } catch {} }

// ─────────────────────────────────────────────────────────────
// Ambient engine
// ─────────────────────────────────────────────────────────────
export class AmbientEngine {
  constructor() { this.ctx = null; this.nodes = []; this.master = null; this.running = false; }
  _ensureCtx() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    return true;
  }
  _pinkNoise(duration = 2) {
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }
  _clear() { this.nodes.forEach(n => { try { n.stop?.(); n.disconnect(); } catch {} }); this.nodes = []; }
  start(environment) {
    if (!this._ensureCtx()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this._clear();
    const ctx = this.ctx, master = this.master;
    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = this._pinkNoise(3);
    noiseSrc.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'lowpass';
    const noiseGain = ctx.createGain();
    noiseSrc.connect(noiseFilter).connect(noiseGain).connect(master);
    if (environment === 'er') {
      noiseFilter.frequency.value = 1400; noiseGain.gain.value = 0.26;
      const beepTimer = setInterval(() => {
        if (!this.running) return;
        const osc = ctx.createOscillator(); const g = ctx.createGain();
        osc.frequency.value = 880; osc.type = 'sine';
        g.gain.setValueAtTime(0, ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.02);
        g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.14);
        osc.connect(g).connect(master); osc.start(); osc.stop(ctx.currentTime + 0.16);
      }, 4200);
      this.nodes.push({ stop: () => clearInterval(beepTimer), disconnect: () => {} });
    } else if (environment === 'clinic') {
      noiseFilter.frequency.value = 900; noiseGain.gain.value = 0.16;
    } else if (environment === 'ward') {
      noiseFilter.frequency.value = 700; noiseGain.gain.value = 0.11;
      const hum = ctx.createOscillator();
      hum.frequency.value = 60; hum.type = 'sine';
      const humG = ctx.createGain(); humG.gain.value = 0.035;
      hum.connect(humG).connect(master); hum.start();
      this.nodes.push(hum, humG);
    } else if (environment === 'quiet') {
      noiseFilter.frequency.value = 500; noiseGain.gain.value = 0.08;
    } else { noiseGain.gain.value = 0.1; noiseFilter.frequency.value = 800; }
    noiseSrc.start();
    this.nodes.push(noiseSrc, noiseFilter, noiseGain);
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(1.0, ctx.currentTime + 1.2);
    this.running = true;
  }
  stop() {
    if (!this.ctx || !this.running) return;
    this.running = false;
    const ctx = this.ctx;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.8);
    setTimeout(() => this._clear(), 900);
  }
  tick(pitch = 660, dur = 0.08) {
    if (!this._ensureCtx()) return;
    const ctx = this.ctx;
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator(); const g = ctx.createGain();
    osc.frequency.value = pitch; osc.type = 'sine';
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.14, ctx.currentTime + 0.01);
    g.gain.linearRampToValueAtTime(0, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + dur + 0.02);
  }
}
export const ambientEngine = new AmbientEngine();

// ─────────────────────────────────────────────────────────────
// Biosignal waveform + avatar (unchanged)
// ─────────────────────────────────────────────────────────────
export function BioWave({ arousal, width = 200, height = 36 }) {
  const canvasRef = useRef(null);
  const arousalRef = useRef(arousal);
  useEffect(() => { arousalRef.current = arousal; }, [arousal]);
  useEffect(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr; canvas.height = height * dpr; ctx.scale(dpr, dpr);
    let raf; let t = 0;
    const draw = () => {
      const ar = arousalRef.current;
      const bpm = 50 + ar * 0.9;
      const beatInterval = 60 / bpm;
      const dt = 1 / 60; t += dt;
      ctx.clearRect(0, 0, width, height);
      const r = Math.round(29 + (ar / 100) * 169);
      const g = Math.round(29 + (ar / 100) * -20);
      const b = Math.round(31 + (ar / 100) * -20);
      const strokeColor = `rgb(${r}, ${g}, ${b})`;
      const mid = height / 2;
      ctx.strokeStyle = strokeColor; ctx.lineWidth = 1.4;
      ctx.beginPath();
      const speed = 40 + ar * 0.6;
      for (let x = 0; x < width; x++) {
        const tx = t - (width - x) / speed;
        const sinceLast = ((tx % beatInterval) + beatInterval) % beatInterval;
        const phase = sinceLast / beatInterval;
        let y = mid;
        const amp = (height / 2) * (0.15 + ar / 140);
        if (phase > 0.4 && phase < 0.48) y = mid - amp * Math.sin((phase - 0.4) / 0.08 * Math.PI);
        else if (phase > 0.48 && phase < 0.56) y = mid + amp * 0.6 * Math.sin((phase - 0.48) / 0.08 * Math.PI);
        else y = mid + Math.sin(tx * 4 + x * 0.05) * (ar / 200);
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [width, height]);
  const bpm = Math.round(50 + arousal * 0.9);
  const stateLabel = arousal < 25 ? 'low' : arousal < 50 ? 'calm' : arousal < 70 ? 'elevated' : arousal < 85 ? 'high' : 'acute';
  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <canvas ref={canvasRef} style={{ width, height, display: 'block' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <div className="num" style={{ fontSize: 13, color: T.ink, lineHeight: 1 }}>
          {bpm}<span className="caption" style={{ fontSize: 9, color: T.inkMuted, marginLeft: 2 }}>bpm</span>
        </div>
        <div className="caption" style={{ fontSize: 9, color: T.inkMuted, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{stateLabel}</div>
      </div>
    </div>
  );
}

export function MicVisualizer({ active, size = 36 }) {
  const canvasRef = useRef(null); const streamRef = useRef(null); const rafRef = useRef(null);
  useEffect(() => {
    if (!active) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
      const canvas = canvasRef.current;
      if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = stream;
        const AC = window.AudioContext || window.webkitAudioContext;
        const audioCtx = new AC();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser(); analyser.fftSize = 128;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const canvas = canvasRef.current; const ctx = canvas.getContext('2d');
        const dpr = window.devicePixelRatio || 1;
        canvas.width = size * dpr; canvas.height = size * dpr; ctx.scale(dpr, dpr);
        const draw = () => {
          analyser.getByteFrequencyData(data);
          ctx.clearRect(0, 0, size, size);
          const bars = 4; const step = Math.floor(data.length / bars);
          const barW = 2.5; const gap = 2;
          const totalW = bars * barW + (bars - 1) * gap;
          let startX = (size - totalW) / 2;
          for (let i = 0; i < bars; i++) {
            let sum = 0;
            for (let j = 0; j < step; j++) sum += data[i * step + j];
            const v = sum / step / 255;
            const h = Math.max(3, v * size * 0.7);
            ctx.fillStyle = '#fff';
            ctx.fillRect(startX, (size - h) / 2, barW, h);
            startX += barW + gap;
          }
          rafRef.current = requestAnimationFrame(draw);
        };
        draw();
      } catch {}
    })();
    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, [active, size]);
  return <canvas ref={canvasRef} style={{ width: size, height: size, position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }} />;
}

export function PatientAvatar({ gender, arousal, size = 40 }) {
  const breathPeriod = 60 / (8 + arousal * 0.2);
  return (
    <div style={{ width: size, height: size, borderRadius: '50%', background: T.gray,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
      <style>{`@keyframes av-breath { 0%,100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-1px) scale(1.03); } }`}</style>
      <svg width={size * 0.7} height={size * 0.7} viewBox="0 0 40 40"
           style={{ animation: `av-breath ${breathPeriod}s ease-in-out infinite` }}>
        <circle cx="20" cy="14" r="6.5" fill={T.ink} opacity="0.85" />
        <path d={gender === 'female'
          ? 'M 6 40 C 6 26 14 22 20 22 C 26 22 34 26 34 40 Z'
          : 'M 5 40 C 5 27 13 23 20 23 C 27 23 35 27 35 40 Z'}
          fill={T.ink} opacity="0.85" />
      </svg>
    </div>
  );
}

export function StatusLine({ text }) {
  return (
    <div className="caption fade-up" key={text}
         style={{ fontSize: 11, color: T.inkMuted, fontStyle: 'italic', marginTop: 1 }}>
      {text}
    </div>
  );
}
export function arousalStatusText(arousal, scenario) {
  const c = scenario.category;
  if (arousal < 20) {
    if (c === 'depression') return 'looking down, barely moving';
    if (c === 'ptsd') return 'still, dissociated';
    return 'very quiet';
  }
  if (arousal < 40) {
    if (c === 'eating') return 'arms crossed, cold';
    if (c === 'depression') return 'shoulders slumped';
    if (c === 'crisis') return 'flat, oddly calm';
    return 'slow, withdrawn';
  }
  if (arousal < 60) {
    if (c === 'substance') return 'measured, guarded';
    if (c === 'perinatal') return 'exhausted, composed';
    return 'alert but calm';
  }
  if (arousal < 75) {
    if (c === 'psychosis') return 'scanning the room';
    if (c === 'personality') return 'jaw tense';
    if (c === 'geriatric') return 'looking for the door';
    if (c === 'behavioral') return 'arms crossed, sullen';
    return 'restless';
  }
  if (arousal < 90) {
    if (c === 'anxiety') return 'breathing fast';
    if (c === 'bipolar') return 'leg bouncing, pacing thoughts';
    if (c === 'personality') return 'voice cracking';
    if (c === 'geriatric') return 'agitated, rising from chair';
    return 'visibly agitated';
  }
  if (c === 'anxiety') return 'hyperventilating, hands shaking';
  if (c === 'bipolar') return 'talking over you';
  return 'acute distress';
}

// ─────────────────────────────────────────────────────────────
// App shell
// ─────────────────────────────────────────────────────────────
