/* =========================================================================
   MODULE AUDIO : ÉTAT GLOBAL, PIANO & CORDES ÉCHANTILLONNÉS + MICROPHONE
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

/* --- Banques d'échantillons réels (22 notes par instrument, tous les 3 demi-tons) --- */
const INSTRUMENT_BANKS = {
  piano: {
    localUrl: "samples/",
    cdnUrl: "https://tonejs.github.io/audio/salamander/",
    buffers: new Map(),
    loadingStarted: false,
    samples: [
      // Registre médium en priorité pour une disponibilité quasi instantanée
      { midi: 60, file: "C4.mp3"  },
      { midi: 63, file: "Ds4.mp3" },
      { midi: 66, file: "Fs4.mp3" },
      { midi: 69, file: "A4.mp3"  },
      { midi: 57, file: "A3.mp3"  },
      { midi: 54, file: "Fs3.mp3" },
      { midi: 51, file: "Ds3.mp3" },
      { midi: 48, file: "C3.mp3"  },
      { midi: 72, file: "C5.mp3"  },
      { midi: 75, file: "Ds5.mp3" },
      { midi: 78, file: "Fs5.mp3" },
      { midi: 81, file: "A5.mp3"  },
      // Registres grave et aigu ensuite
      { midi: 45, file: "A2.mp3"  },
      { midi: 42, file: "Fs2.mp3" },
      { midi: 39, file: "Ds2.mp3" },
      { midi: 36, file: "C2.mp3"  },
      { midi: 33, file: "A1.mp3"  },
      { midi: 84, file: "C6.mp3"  },
      { midi: 87, file: "Ds6.mp3" },
      { midi: 90, file: "Fs6.mp3" },
      { midi: 93, file: "A6.mp3"  },
      { midi: 96, file: "C7.mp3"  }
    ]
  },
  strings: {
    localUrl: "samples/strings/",
    cdnUrl: "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/string_ensemble_1-mp3/",
    buffers: new Map(),
    loadingStarted: false,
    samples: [
      // Registre médium en priorité
      { midi: 60, file: "C4.mp3"  },
      { midi: 63, file: "Eb4.mp3" },
      { midi: 66, file: "Gb4.mp3" },
      { midi: 69, file: "A4.mp3"  },
      { midi: 57, file: "A3.mp3"  },
      { midi: 54, file: "Gb3.mp3" },
      { midi: 51, file: "Eb3.mp3" },
      { midi: 48, file: "C3.mp3"  },
      { midi: 72, file: "C5.mp3"  },
      { midi: 75, file: "Eb5.mp3" },
      { midi: 78, file: "Gb5.mp3" },
      { midi: 81, file: "A5.mp3"  },
      // Registres grave et aigu ensuite
      { midi: 45, file: "A2.mp3"  },
      { midi: 42, file: "Gb2.mp3" },
      { midi: 39, file: "Eb2.mp3" },
      { midi: 36, file: "C2.mp3"  },
      { midi: 33, file: "A1.mp3"  },
      { midi: 84, file: "C6.mp3"  },
      { midi: 87, file: "Eb6.mp3" },
      { midi: 90, file: "Gb6.mp3" },
      { midi: 93, file: "A6.mp3"  },
      { midi: 96, file: "C7.mp3"  }
    ]
  }
};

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

function getSelectedInstrument() {
  const sel = document.getElementById("instrumentSelect");
  return sel && sel.value === "strings" ? "strings" : "piano";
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

/* --- Bus Audio, Réverbération & Chargement des Échantillons --- */
function createConcertHallImpulse(ctx, dur = 1.35, decay = 3.4) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * dur);
  const preDelaySamples = Math.floor(sr * 0.016); // 16 ms de pre-delay pour aérer l'attaque
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      if (i < preDelaySamples) {
        d[i] = 0;
        continue;
      }
      const t = (i - preDelaySamples) / sr;
      const w = (Math.random() * 2 - 1) * Math.pow(Math.max(0, 1 - t / dur), decay);
      const alpha = Math.max(0.08, 0.34 * (1 - t / dur));
      lp += alpha * (w - lp);
      d[i] = lp * 0.52;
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

async function fetchAndDecodeSample(url) {
  if (!audioCtx) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return await audioCtx.decodeAudioData(arr);
  } catch (_) {
    return null;
  }
}

/**
 * Précharge en arrière-plan les 22 échantillons réels d'un instrument ("piano" ou "strings") :
 * cherche d'abord dans le dossier local (samples/ ou samples/strings/), puis bascule sur le CDN.
 */
function preloadInstrumentSamples(instrument = "piano") {
  const bank = INSTRUMENT_BANKS[instrument];
  if (!bank || bank.loadingStarted || !audioCtx) return;
  bank.loadingStarted = true;

  (async () => {
    const canTryLocal = typeof window !== "undefined" && window.location.protocol !== "file:";
    let useLocal = canTryLocal;

    // Teste rapidement le premier échantillon en local pour éviter 22 requêtes 404 inutiles
    if (useLocal && bank.samples.length > 0) {
      const first = bank.samples[0];
      const localBuf = await fetchAndDecodeSample(`${bank.localUrl}${first.file}`);
      if (localBuf) {
        bank.buffers.set(first.midi, localBuf);
      } else {
        useLocal = false;
        const cdnBuf = await fetchAndDecodeSample(`${bank.cdnUrl}${first.file}`);
        if (cdnBuf) bank.buffers.set(first.midi, cdnBuf);
      }
    }

    const baseUrl = useLocal ? bank.localUrl : bank.cdnUrl;
    const remaining = bank.samples.filter(s => !bank.buffers.has(s.midi));

    // Charge par petits lots de 4 pour ne jamais saturer le réseau ni le thread audio sur iPad
    for (let i = 0; i < remaining.length; i += 4) {
      const chunk = remaining.slice(i, i + 4);
      await Promise.all(chunk.map(async s => {
        let buf = await fetchAndDecodeSample(`${baseUrl}${s.file}`);
        if (!buf && useLocal) {
          buf = await fetchAndDecodeSample(`${bank.cdnUrl}${s.file}`);
        }
        if (buf) bank.buffers.set(s.midi, buf);
      }));
    }
  })();
}

function findNearestSample(instrument, midi) {
  const bank = INSTRUMENT_BANKS[instrument];
  if (!bank || bank.buffers.size === 0) return null;
  let bestMidi = null;
  let bestDist = Infinity;
  for (const sMidi of bank.buffers.keys()) {
    const d = Math.abs(sMidi - midi);
    if (d < bestDist) {
      bestDist = d;
      bestMidi = sMidi;
    }
  }
  if (bestMidi === null || bestDist > 12) return null;
  return { sampleMidi: bestMidi, buffer: bank.buffers.get(bestMidi) };
}

function connectWithPianoPan(node, midi) {
  if (!audioCtx || !pianoDryBus || !pianoReverbSend) return;
  if (typeof audioCtx.createStereoPanner === "function") {
    const pan = audioCtx.createStereoPanner();
    const panVal = Math.max(-0.26, Math.min(0.26, ((midi - 60) / 36) * 0.24));
    pan.pan.setValueAtTime(panVal, audioCtx.currentTime);
    node.connect(pan);
    pan.connect(pianoDryBus);
    pan.connect(pianoReverbSend);
  } else {
    node.connect(pianoDryBus);
    node.connect(pianoReverbSend);
  }
}

async function ensureAudioContext() {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;
  if (!audioCtx) {
    audioCtx = new AudioCtx();
    pianoDryBus = audioCtx.createGain();
    pianoDryBus.gain.setValueAtTime(1.0, audioCtx.currentTime);

    pianoReverbSend = audioCtx.createGain();
    pianoReverbSend.gain.setValueAtTime(1.0, audioCtx.currentTime);

    pianoReverbNode = audioCtx.createConvolver();
    pianoReverbNode.buffer = createConcertHallImpulse(audioCtx, 1.35, 3.4);

    pianoReverbWet = audioCtx.createGain();
    const revVal = Number(document.getElementById("revRange")?.value);
    pianoReverbWet.gain.setValueAtTime(Number.isFinite(revVal) ? revVal : 0.15, audioCtx.currentTime);

    masterGainNode = audioCtx.createGain();
    const volVal = Number(document.getElementById("volRange")?.value) || 1.35;
    masterGainNode.gain.setValueAtTime(volVal, audioCtx.currentTime);

    compressorNode = audioCtx.createDynamicsCompressor();
    compressorNode.threshold.setValueAtTime(-10, audioCtx.currentTime);
    compressorNode.knee.setValueAtTime(12, audioCtx.currentTime);
    compressorNode.ratio.setValueAtTime(4, audioCtx.currentTime);
    compressorNode.attack.setValueAtTime(0.005, audioCtx.currentTime);
    compressorNode.release.setValueAtTime(0.18, audioCtx.currentTime);

    hammerNoiseBuffer = createHammerBuffer(audioCtx, 0.015);

    pianoDryBus.connect(masterGainNode);
    pianoReverbSend.connect(pianoReverbNode);
    pianoReverbNode.connect(pianoReverbWet);
    pianoReverbWet.connect(masterGainNode);
    masterGainNode.connect(compressorNode);
    compressorNode.connect(audioCtx.destination);
  }

  if (audioCtx.state === "suspended" || audioCtx.state === "interrupted") {
    try {
      await audioCtx.resume();
    } catch (_) {
      return false;
    }
  }

  preloadInstrumentSamples(getSelectedInstrument());
  return true;
}

/* --- Synthétiseurs de secours (pendant la 1re seconde de chargement ou hors-ligne sans cache) --- */
function playSynthPianoNote(midi, startTime, duration = 1.6, velocity = 0.82) {
  if (!audioCtx || !pianoDryBus) return;
  const f0 = midiToFreq(midi);
  const stopAt = startTime + duration + 0.28;
  const env = audioCtx.createGain();
  const peak = Math.min(0.32, 0.24 * velocity * (midi > 76 ? 0.85 : 1.0));

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(peak, startTime + 0.006);
  env.gain.exponentialRampToValueAtTime(peak * 0.42, startTime + Math.min(0.28, duration * 0.4));
  env.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak * 0.14), startTime + duration);
  env.gain.exponentialRampToValueAtTime(0.0001, stopAt);

  const lpf = audioCtx.createBiquadFilter();
  lpf.type = "lowpass";
  lpf.frequency.setValueAtTime(Math.min(7200, Math.max(1200, f0 * 9)), startTime);
  lpf.frequency.exponentialRampToValueAtTime(Math.min(2400, Math.max(480, f0 * 2.8)), startTime + duration);

  const partials = [
    { mult: 1, amp: 1.00, detune: -0.7 },
    { mult: 1, amp: 0.72, detune: +0.7 },
    { mult: 2, amp: 0.46, detune: +0.4 },
    { mult: 3, amp: 0.22, detune: -0.4 },
    { mult: 4, amp: 0.11, detune: +0.8 },
    { mult: 5, amp: 0.06, detune: +1.2 }
  ];
  partials.forEach(p => {
    const freq = f0 * p.mult;
    if (freq > audioCtx.sampleRate * 0.44) return;
    const osc = audioCtx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);
    osc.detune.setValueAtTime(p.detune, startTime);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(p.amp * 0.35, startTime);
    osc.connect(g);
    g.connect(lpf);
    osc.start(startTime);
    osc.stop(stopAt + 0.03);
  });

  if (hammerNoiseBuffer) {
    const hSrc = audioCtx.createBufferSource();
    hSrc.buffer = hammerNoiseBuffer;
    const hGain = audioCtx.createGain();
    hGain.gain.setValueAtTime(0.08 * velocity, startTime);
    hSrc.connect(hGain);
    hGain.connect(lpf);
    hSrc.start(startTime);
  }

  lpf.connect(env);
  connectWithPianoPan(env, midi);
}

function playSynthStringsNote(midi, startTime, duration = 1.6, velocity = 0.82) {
  if (!audioCtx || !pianoDryBus) return;
  const f0 = midiToFreq(midi);
  const attackTime = Math.min(0.14, Math.max(0.045, duration * 0.16));
  const releaseTime = Math.min(0.30, Math.max(0.14, duration * 0.25));
  const releaseStart = Math.max(startTime + attackTime + 0.02, startTime + duration);
  const stopAt = releaseStart + releaseTime;
  const peakGain = Math.min(0.20, 0.14 * velocity * (midi > 76 ? 0.82 : midi < 48 ? 1.08 : 1.0));

  const lpf = audioCtx.createBiquadFilter();
  lpf.type = "lowpass";
  const baseCutoff = Math.min(3200, Math.max(680, f0 * 4.0));
  lpf.frequency.setValueAtTime(baseCutoff * 0.65, startTime);
  lpf.frequency.exponentialRampToValueAtTime(baseCutoff, startTime + attackTime * 1.4);
  lpf.frequency.setValueAtTime(baseCutoff * 0.9, releaseStart);
  lpf.frequency.exponentialRampToValueAtTime(Math.max(420, baseCutoff * 0.5), stopAt);
  lpf.Q.setValueAtTime(0.7, startTime);

  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(peakGain, startTime + attackTime);
  env.gain.setValueAtTime(peakGain * 0.94, releaseStart);
  env.gain.exponentialRampToValueAtTime(0.0001, stopAt);

  const voices = [
    { type: "sawtooth", detune: -8.0, gain: 0.36 },
    { type: "sawtooth", detune:  0.0, gain: 0.38 },
    { type: "sawtooth", detune: +8.0, gain: 0.36 },
    { type: "triangle", detune: +2.0, gain: 0.24 }
  ];
  voices.forEach(v => {
    const osc = audioCtx.createOscillator();
    osc.type = v.type;
    osc.frequency.setValueAtTime(f0, startTime);
    osc.detune.setValueAtTime(v.detune, startTime);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(v.gain, startTime);
    osc.connect(g);
    g.connect(lpf);
    osc.start(startTime);
    osc.stop(stopAt + 0.04);
  });

  lpf.connect(env);
  connectWithPianoPan(env, midi);
}

/**
 * Joue une note échantillonnée avec l'instrument actif (Piano à queue Salamander
 * ou Ensemble de cordes symphoniques FluidR3 GM), avec secours synthétique transparent.
 */
function playPianoNote(midi, startTime, duration = 1.6, velocity = 0.82) {
  if (!audioCtx || !pianoDryBus) return;
  const inst = getSelectedInstrument();
  preloadInstrumentSamples(inst);

  const match = findNearestSample(inst, midi);
  if (!match) {
    if (inst === "strings") playSynthStringsNote(midi, startTime, duration, velocity);
    else playSynthPianoNote(midi, startTime, duration, velocity);
    return;
  }

  const src = audioCtx.createBufferSource();
  src.buffer = match.buffer;
  // Adapte précisément la hauteur au demi-ton et au diapason La3 choisi par l'utilisateur
  const semitoneDiff = midi - match.sampleMidi;
  const tuningRatio = getA4Freq() / 440;
  src.playbackRate.setValueAtTime(Math.pow(2, semitoneDiff / 12) * tuningRatio, startTime);

  const env = audioCtx.createGain();
  const isStrings = inst === "strings";
  const attackTime = isStrings ? Math.min(0.065, Math.max(0.02, duration * 0.09)) : 0.004;
  const releaseTime = isStrings ? 0.26 : 0.22;
  const baseGain = isStrings
    ? Math.min(0.56, 0.45 * velocity * (midi > 76 ? 0.86 : 1.0))
    : Math.min(0.68, 0.56 * velocity * (midi > 76 ? 0.88 : 1.0));

  const releaseStart = Math.max(startTime + attackTime + 0.02, startTime + duration);
  const stopAt = releaseStart + releaseTime;

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(baseGain, startTime + attackTime);
  env.gain.setValueAtTime(baseGain, releaseStart);
  env.gain.exponentialRampToValueAtTime(0.0001, stopAt);

  src.connect(env);
  connectWithPianoPan(env, midi);

  src.start(startTime);
  src.stop(stopAt + 0.04);
}

function playPianoChordVoiced(notes, startTime, duration) {
  const isStrings = getSelectedInstrument() === "strings";
  const chordScale = isStrings ? Math.min(1, 3.4 / Math.max(3, notes.length)) : 1;
  notes.forEach((m, idx) => {
    const vel = (idx === 0 ? 0.88 : idx === notes.length - 1 ? 0.86 : 0.72) * chordScale;
    const offset = isStrings ? 0 : idx * 0.005;
    playPianoNote(m, startTime + offset, duration, vel);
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