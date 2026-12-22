/* =========================================================================
   MODULE AUDIO : ÉTAT GLOBAL, UTILITAIRES, PIANO ACOUSTIQUE & MICROPHONE
   ========================================================================= */
let currentView = "home";
let activeKeyObj = ALL_KEYS[0];
let intervalSubmode = "piano";
let sightWithLyrics = false;

let singleChordTask = null;
let progTasks = [];
let progStep = 0;
let progMetaLabel = "Aléatoire";
let melodyTask = null;
let intervalTask = null;
let sightTask = null;
let faultTask = null;
let arpTask = null;

const scores = {
  single_chord:   { ok: 0, total: 0 },
  progression:    { ok: 0, total: 0 },
  melody:         { ok: 0, total: 0 },
  interval:       { ok: 0, total: 0 },
  sight_singing:  { ok: 0, total: 0 },
  faults:         { ok: 0, total: 0 },
  chord_arpeggio: { ok: 0, total: 0 }
};

let audioCtx = null;
let pianoDryBus = null;
let pianoReverbSend = null;
let pianoReverbNode = null;
let pianoReverbWet = null;
let masterGainNode = null;
let compressorNode = null;
let hammerNoiseBuffer = null;

let micStream = null;
let micSourceNode = null;
let preampGainNode = null;
let analyserNode = null;
let silentSinkNode = null;

let isMicReady = false;
let isMicActivating = false;
let isCalibrating = false;
let isPlayingAudio = false;
let isPlaybackLocked = false;
let isCapturingLoop = false;
let abortCaptureFlag = false;
let playbackSessionToken = 0;
let pendingAutoNextTimer = null;
let pendingErrorReplayTimer = null;
let monitorRafId = null;
let lastLiveTs = 0;

/* --- Utilitaires généraux --- */
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pcToName(pc, preferFlats = activeKeyObj.preferFlats) {
  const idx = ((pc % 12) + 12) % 12;
  return preferFlats ? NOTE_FLAT[idx] : NOTE_SHARP[idx];
}

function midiToName(midi, preferFlats = activeKeyObj.preferFlats) {
  const pc = ((midi % 12) + 12) % 12;
  const oct = Math.floor(midi / 12) - 1;
  return `${pcToName(pc, preferFlats)}${oct}`;
}

function getA4Freq() {
  const v = Number(document.getElementById("a4Input").value);
  return Number.isFinite(v) && v >= 430 && v <= 450 ? v : 440;
}

function midiToFreq(midi) {
  return getA4Freq() * Math.pow(2, (midi - 69) / 12);
}

function freqToMidiFloat(freq) {
  return 69 + 12 * Math.log2(freq / getA4Freq());
}

function computeRms(buf) {
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / buf.length);
}

function rmsToPct(rms) {
  return Math.min(100, Math.max(0, Math.round(rms * 400)));
}

function showToast(msg, variant = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const el = document.createElement("div");
  const bg = variant === "ok"
    ? "bg-emerald-700 text-white"
    : variant === "err"
    ? "bg-rose-700 text-white"
    : "bg-slate-800 text-white";
  el.className = `pointer-events-auto px-4 py-2.5 rounded-xl shadow-lg text-xs sm:text-sm font-medium ${bg}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

function setFeedback(html, variant = "info") {
  const card = document.getElementById("feedbackCard");
  const content = document.getElementById("feedbackContent");
  const colors = { info: "var(--accent)", ok: "#047857", warn: "#d97706", err: "#e11d48" };
  if (card) card.style.borderLeftColor = colors[variant] || colors.info;
  if (content) content.innerHTML = html;
}

function setListenState(state, text) {
  const dot = document.getElementById("listenStateDot");
  const lbl = document.getElementById("listenStateText");
  const dotCls = {
    idle: "bg-slate-400",
    play: "bg-sky-500 animate-pulse",
    listen: "bg-amber-500 animate-pulse",
    ok: "bg-emerald-500"
  };
  if (dot) dot.className = `w-2.5 h-2.5 rounded-full ${dotCls[state] || dotCls.idle}`;
  if (lbl) lbl.textContent = text;
}

/* --- Synthétiseur de piano acoustique --- */
function createConcertHallImpulse(ctx, dur = 1.25, decay = 3.6) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * dur);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const w = (Math.random() * 2 - 1) * Math.pow(1 - t / dur, decay);
      const alpha = Math.max(0.1, 0.38 * (1 - t / dur));
      lp += alpha * (w - lp);
      d[i] = lp * 0.55;
    }
  }
  return buf;
}

function createHammerBuffer(ctx, dur = 0.015) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let prev = 0;
  for (let i = 0; i < len; i++) {
    const n = i / len;
    const w = Math.random() * 2 - 1;
    d[i] = (w - prev * 0.7) * Math.sin(Math.PI * Math.min(1, n)) * Math.pow(1 - n, 2.2);
    prev = w;
  }
  return buf;
}

async function ensureAudioContext() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error("Web Audio API indisponible");
      audioCtx = new AC();
      hammerNoiseBuffer = createHammerBuffer(audioCtx);

      pianoDryBus = audioCtx.createGain();
      pianoDryBus.gain.setValueAtTime(0.92, audioCtx.currentTime);

      const f1 = audioCtx.createBiquadFilter();
      f1.type = "peaking"; f1.frequency.setValueAtTime(240, audioCtx.currentTime); f1.Q.setValueAtTime(1.6, audioCtx.currentTime); f1.gain.setValueAtTime(2.0, audioCtx.currentTime);
      const f2 = audioCtx.createBiquadFilter();
      f2.type = "peaking"; f2.frequency.setValueAtTime(1250, audioCtx.currentTime); f2.Q.setValueAtTime(1.8, audioCtx.currentTime); f2.gain.setValueAtTime(1.8, audioCtx.currentTime);

      pianoReverbSend = audioCtx.createGain();
      pianoReverbNode = audioCtx.createConvolver();
      pianoReverbNode.buffer = createConcertHallImpulse(audioCtx);
      pianoReverbWet = audioCtx.createGain();
      pianoReverbWet.gain.setValueAtTime(Number(document.getElementById("revRange").value) || 0.15, audioCtx.currentTime);

      masterGainNode = audioCtx.createGain();
      masterGainNode.gain.setValueAtTime(Number(document.getElementById("volRange").value) || 1.35, audioCtx.currentTime);

      compressorNode = audioCtx.createDynamicsCompressor();
      compressorNode.threshold.setValueAtTime(-11, audioCtx.currentTime);
      compressorNode.knee.setValueAtTime(16, audioCtx.currentTime);
      compressorNode.ratio.setValueAtTime(4, audioCtx.currentTime);

      pianoDryBus.connect(f1);
      f1.connect(f2);
      f2.connect(masterGainNode);
      f2.connect(pianoReverbSend);
      pianoReverbSend.connect(pianoReverbNode);
      pianoReverbNode.connect(pianoReverbWet);
      pianoReverbWet.connect(masterGainNode);
      masterGainNode.connect(compressorNode);
      compressorNode.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended" || audioCtx.state === "interrupted") {
      await audioCtx.resume();
    }
    return true;
  } catch (err) {
    showToast(`Erreur audio : ${err.message}`, "err");
    return false;
  }
}

function playPianoNote(midi, startTime, duration = 1.6, velocity = 0.82) {
  if (!audioCtx || !pianoDryBus) return;
  const f0 = midiToFreq(midi);
  const timbre = document.getElementById("timbreSelect").value;
  const partials = timbre === "warm"
    ? [1.0, 0.44, 0.20, 0.09, 0.04, 0.018, 0.008]
    : timbre === "clear"
    ? [1.0, 0.56, 0.34, 0.20, 0.11, 0.06, 0.03]
    : [1.0, 0.50, 0.27, 0.15, 0.08, 0.04, 0.018];
  const cutMult = timbre === "warm" ? 4.8 : timbre === "clear" ? 9.0 : 6.8;

  const peakGain = Math.min(0.28, 0.22 * velocity * (midi > 74 ? 0.85 : 1.0));
  const inharm = midi < 48 ? 0.00012 : 0.00009;

  const lpf = audioCtx.createBiquadFilter();
  lpf.type = "lowpass";
  lpf.frequency.setValueAtTime(Math.min(6800, Math.max(520, f0 * cutMult)), startTime);
  lpf.frequency.exponentialRampToValueAtTime(Math.min(4200, Math.max(280, f0 * 2.4)), startTime + Math.min(0.45, duration * 0.5));

  const env = audioCtx.createGain();
  const sustainLvl = Math.max(0.0008, peakGain * 0.56);
  const endAt = startTime + duration + 0.10;
  env.gain.setValueAtTime(0.00008, startTime);
  env.gain.linearRampToValueAtTime(peakGain, startTime + 0.006);
  env.gain.exponentialRampToValueAtTime(sustainLvl, startTime + Math.min(0.30, duration * 0.35));
  env.gain.setValueAtTime(sustainLvl, Math.max(startTime + 0.08, startTime + duration - 0.12));
  env.gain.exponentialRampToValueAtTime(0.00008, endAt);

  partials.forEach((amp, idx) => {
    const n = idx + 1;
    const pf = f0 * n * Math.sqrt(1 + inharm * n * n);
    if (pf > 13000) return;
    const osc = audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(pf, startTime);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(amp, startTime);
    if (n > 1) {
      g.gain.exponentialRampToValueAtTime(Math.max(0.00015, amp * 0.14), startTime + Math.max(0.15, duration / Math.pow(n, 0.65)));
    }
    osc.connect(g);
    g.connect(lpf);
    osc.start(startTime);
    osc.stop(endAt + 0.04);
  });

  lpf.connect(env);
  env.connect(pianoDryBus);

  if (hammerNoiseBuffer) {
    const src = audioCtx.createBufferSource();
    src.buffer = hammerNoiseBuffer;
    const bp = audioCtx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(Math.min(4600, Math.max(700, f0 * 3.8)), startTime);
    const hg = audioCtx.createGain();
    hg.gain.setValueAtTime(peakGain * 0.10, startTime);
    hg.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.016);
    src.connect(bp);
    bp.connect(hg);
    hg.connect(pianoDryBus);
    src.start(startTime);
  }
}

function playPianoChordVoiced(notes, startTime, duration) {
  notes.forEach((m, idx) => {
    const vel = idx === 0 ? 0.88 : idx === notes.length - 1 ? 0.86 : 0.72;
    playPianoNote(m, startTime + idx * 0.005, duration, vel);
  });
}

/**
 * Clic métronome sec et aigu (1550 / 2100 Hz, ~22 ms) placé au-dessus de la bande
 * vocale (80–1050 Hz) pour limiter la repisse dans le détecteur de hauteur sur iPad.
 */
function playMetronomeClick(startTime, isDownbeat = false, level = 0.22) {
  if (!audioCtx || !masterGainNode) return;
  const osc = audioCtx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(isDownbeat ? 2100 : 1550, startTime);

  const g = audioCtx.createGain();
  const peak = Math.min(0.32, Math.max(0.04, level * (isDownbeat ? 1.15 : 0.85)));
  g.gain.setValueAtTime(0.0001, startTime);
  g.gain.linearRampToValueAtTime(peak, startTime + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.024);

  osc.connect(g);
  g.connect(masterGainNode);
  osc.start(startTime);
  osc.stop(startTime + 0.030);
}

/* --- Capture microphone (iPadOS Safari) --- */
async function activateMicrophone(silent = false) {
  if (isMicReady || isMicActivating) return;
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    if (!silent) showToast("Microphone indisponible sur ce navigateur.", "err");
    return;
  }
  isMicActivating = true;
  document.getElementById("navMicLabel").textContent = "Connexion micro...";

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true }
    });
    micStream = stream;
    const ok = await ensureAudioContext();
    if (!ok) { isMicActivating = false; return; }

    micSourceNode = audioCtx.createMediaStreamSource(micStream);
    preampGainNode = audioCtx.createGain();
    preampGainNode.gain.setValueAtTime(Number(document.getElementById("preampRange").value) || 8, audioCtx.currentTime);

    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 16384;
    analyserNode.smoothingTimeConstant = 0.65;

    silentSinkNode = audioCtx.createGain();
    silentSinkNode.gain.setValueAtTime(0.0, audioCtx.currentTime);

    micSourceNode.connect(preampGainNode);
    preampGainNode.connect(analyserNode);
    analyserNode.connect(silentSinkNode);
    silentSinkNode.connect(audioCtx.destination);

    isMicReady = true;
    isMicActivating = false;
    document.getElementById("navMicDot").className = "w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0";
    document.getElementById("navMicLabel").textContent = "Micro actif";
    document.getElementById("calibrateSilenceBtn").disabled = false;
    syncExerciseButtons();
    startRealtimeMonitor();
    if (!silent) showToast("Microphone activé.", "ok");
  } catch (err) {
    isMicActivating = false;
    document.getElementById("navMicDot").className = "w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0";
    document.getElementById("navMicLabel").textContent = "Micro refusé";
    if (!silent) showToast(`Micro bloqué : ${err.name || err.message}`, "err");
  }
}

async function calibrateSilence() {
  if (!isMicReady || !analyserNode || isCalibrating) return;
  await ensureAudioContext();
  isCalibrating = true;
  syncExerciseButtons();
  showToast("Calibrage du silence (1 s)...", "info");

  const td = new Float32Array(analyserNode.fftSize);
  const samples = [];
  const end = performance.now() + 1000;
  while (performance.now() < end) {
    analyserNode.getFloatTimeDomainData(td);
    samples.push(computeRms(td));
    await new Promise(r => setTimeout(r, 40));
  }

  const avg = samples.length ? samples.reduce((a, b) => a + b, 0) / samples.length : 0.01;
  const peak = samples.length ? Math.max(...samples) : 0.015;
  const suggested = Math.min(0.22, Math.max(0.012, peak * 1.65 + 0.008));
  document.getElementById("threshRange").value = suggested.toFixed(3);
  document.getElementById("drawerNoiseReadout").textContent = `Bruit : ${rmsToPct(avg)} %`;
  updateAudioSlidersUI();
  savePrefs();

  isCalibrating = false;
  syncExerciseButtons();
  showToast(`Seuil réglé à ${rmsToPct(suggested)} %.`, "ok");
}

function startRealtimeMonitor() {
  if (monitorRafId) cancelAnimationFrame(monitorRafId);
  const td = new Float32Array(analyserNode.fftSize);

  function tick(ts) {
    if (!isMicReady || !analyserNode) return;
    analyserNode.getFloatTimeDomainData(td);
    const rms = computeRms(td);
    const pct = rmsToPct(rms);

    document.getElementById("navMicMiniBar").style.width = `${pct}%`;
    document.getElementById("drawerMeterFill").style.width = `${pct}%`;
    document.getElementById("drawerRmsText").textContent = `Niveau : ${pct} %`;

    if (ts - lastLiveTs >= 95 && !isPlayingAudio) {
      lastLiveTs = ts;
      const sp = analyzeChordFromPowerSpectrum();
      const diag = document.getElementById("liveDiagnosticText");
      if (sp.activeNotes.length) {
        diag.textContent = `Basse : ${sp.bassMidi !== null ? midiToName(sp.bassMidi) : "—"} | Notes : ${sp.activeNotes.join(" · ")}`;
      } else {
        diag.textContent = "En attente du signal micro...";
      }
    }
    monitorRafId = requestAnimationFrame(tick);
  }
  monitorRafId = requestAnimationFrame(tick);
}