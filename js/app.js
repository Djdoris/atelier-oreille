/* =========================================================================
   MODULE APPLICATION : INTERFACE, PRÉFÉRENCES, CATALOGUE, PROGRAMMES & COMPTES
   ========================================================================= */

/* --- Configuration Cloud Supabase (laisser vide pour le mode 100 % local) --- */
const CLOUD_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: ""
};

const WORKSHOP_META = {
  single_chord:   { label: "1. Accords isolés",      short: "Accords",      usesMic: true  },
  progression:    { label: "2. Progressions",        short: "Progressions", usesMic: true  },
  melody:         { label: "3. Dictées mélodiques",  short: "Dictées",      usesMic: true  },
  interval:       { label: "4. Intervalles",         short: "Intervalles",  usesMic: true  },
  sight_singing:  { label: "5. Déchiffrage chanté",  short: "Déchiffrage",  usesMic: true  },
  faults:         { label: "6. Dépistage de fautes", short: "Fautes",       usesMic: false },
  chord_arpeggio: { label: "7. Arpèges chantés",     short: "Arpèges",      usesMic: true  }
};

const THEME_BAR_COLORS = {
  paper: "#f8fafc",
  ivory: "#f6f1e7",
  slate: "#111827",
  night: "#070b14"
};

const STEP_LABELS = [
  { semi: 1,  label: "2m" },
  { semi: 2,  label: "2M" },
  { semi: 3,  label: "3m" },
  { semi: 4,  label: "3M" },
  { semi: 5,  label: "4J" },
  { semi: 6,  label: "4+" },
  { semi: 7,  label: "5J" },
  { semi: 8,  label: "6m" },
  { semi: 9,  label: "6M" },
  { semi: 10, label: "7m" },
  { semi: 11, label: "7M" },
  { semi: 12, label: "8J" }
];

const STORAGE_KEYS = {
  guestPrefs: "atelier_oreille_prefs_v2",
  localUsers: "atelier_oreille_local_users_v1",
  localSession: "atelier_oreille_local_session_v1",
  cloudToken: "atelier_oreille_cloud_token_v1"
};

/* --- État d'interface, comptes & programmes --- */
let appInitialized = false;
let screenWakeLock = null;
let _cachedFallbackMarches = null;

let currentUser = null;        // { username, createdAt, token? }
let userPrograms = [];         // Liste des programmes personnalisés de l'utilisateur
let authModalMode = "login";   // "login" | "register"
let resetScoresArmed = false;
let deleteAccountArmed = false;
let exitProgramArmed = false;
let pendingDeleteProgramId = null;

let editingProgramId = null;
let editingProgramSteps = [];
let drawerProgramStepIndex = null; // null = réglages directs de l'atelier, sinon index d'étape
let drawerSavedSnapshot = null;    // sauvegarde des réglages live avant édition d'étape

let activeProgramSession = null;   // session en cours d'exécution
let lastScoreTrack = {};           // suivi des incréments de score pour le mode Programme
let cloudSaveTimer = null;

let selectedRepertoireIds = new Set();
let selectedMarcheIds = new Set();
let repModalOnlySelected = false;
let repStaffObserver = null;

/* --- Diagnostic d'erreur visible (utile sur iPad ou en local) --- */
function showRuntimeErrorBanner(context, err) {
  console.error(`[Atelier] ${context}`, err);
  if (typeof document === "undefined" || !document.body) return;
  let banner = document.getElementById("runtimeErrorBanner");
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "runtimeErrorBanner";
    banner.className = "fixed top-2 left-2 right-2 z-[99] rounded-xl border border-rose-500/40 bg-rose-950 text-rose-50 px-3.5 py-2.5 text-xs shadow-xl flex items-start justify-between gap-3";
    banner.innerHTML = `<div id="runtimeErrorBannerText" class="font-mono break-words leading-snug"></div><button type="button" id="closeRuntimeErrorBanner" class="px-2 py-0.5 rounded bg-rose-800 hover:bg-rose-700 font-bold shrink-0 cursor-pointer">✕</button>`;
    document.body.appendChild(banner);
    const closeBtn = banner.querySelector("#closeRuntimeErrorBanner");
    if (closeBtn) closeBtn.addEventListener("click", () => banner.remove());
  }
  const msg = err && err.message ? err.message : String(err || "Erreur inconnue");
  const textEl = banner.querySelector("#runtimeErrorBannerText");
  if (textEl) textEl.textContent = `Erreur (${context}) : ${msg}`;
}

window.addEventListener("error", e => {
  if (!e.message && !e.error) return;
  const loc = e.filename ? `${e.filename.split("/").pop()}:${e.lineno || "?"}` : "script";
  showRuntimeErrorBanner(loc, e.error || e.message);
});

/* --- Stockage sécurisé (compatible file:// et navigation privée) --- */
function safeStorageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch (_) {
    return null;
  }
}

function safeStorageSet(key, val) {
  try {
    window.localStorage.setItem(key, val);
    return true;
  } catch (_) {
    return false;
  }
}

function safeStorageRemove(key) {
  try {
    window.localStorage.removeItem(key);
  } catch (_) {}
}

/* --- Verrou de veille écran (Wake Lock API) --- */
async function acquireScreenWakeLock() {
  if (!("wakeLock" in navigator) || screenWakeLock) return;
  try {
    screenWakeLock = await navigator.wakeLock.request("screen");
    screenWakeLock.addEventListener("release", () => {
      screenWakeLock = null;
    });
  } catch (_) {
    screenWakeLock = null;
  }
}

async function releaseScreenWakeLock() {
  if (!screenWakeLock) return;
  try {
    await screenWakeLock.release();
  } catch (_) {}
  screenWakeLock = null;
}

/* --- Accès sécurisés au répertoire et aux marches harmoniques --- */
function getRepertoireList() {
  return (typeof REPERTOIRE_PROGRESSIONS !== "undefined" && Array.isArray(REPERTOIRE_PROGRESSIONS))
    ? REPERTOIRE_PROGRESSIONS
    : [];
}

function getMarchesList() {
  if (typeof MARCHES_PROGRESSIONS !== "undefined" && Array.isArray(MARCHES_PROGRESSIONS)) {
    return MARCHES_PROGRESSIONS;
  }
  if (_cachedFallbackMarches) return _cachedFallbackMarches;
  if (typeof MARCHES_RAW !== "undefined" && typeof buildValidatedRepertoire === "function") {
    _cachedFallbackMarches = buildValidatedRepertoire(MARCHES_RAW, "march", "Marches harmoniques");
    return _cachedFallbackMarches;
  }
  return [];
}

function getAllCatalogProgressions() {
  return [...getRepertoireList(), ...getMarchesList()];
}

function isProgChecked(prog) {
  if (!prog) return false;
  return prog.category === "march"
    ? selectedMarcheIds.has(prog.id)
    : selectedRepertoireIds.has(prog.id);
}

function setProgChecked(prog, checked) {
  if (!prog) return;
  const set = prog.category === "march" ? selectedMarcheIds : selectedRepertoireIds;
  if (checked) set.add(prog.id);
  else set.delete(prog.id);
}

function getFilteredRepertoireProgressions() {
  const compEl = document.getElementById("progFilterComposer");
  const styleEl = document.getElementById("progFilterStyle");
  const workEl = document.getElementById("progFilterWork");
  const comp = compEl ? compEl.value : "ALL";
  const style = styleEl ? styleEl.value : "ALL";
  const work = workEl ? workEl.value : "ALL";

  const base = getRepertoireList().filter(p =>
    (!comp || comp === "ALL" || p.composer === comp) &&
    (!style || style === "ALL" || p.style === style) &&
    (!work || work === "ALL" || p.work === work)
  );
  if (selectedRepertoireIds.size > 0) {
    const picked = base.filter(p => selectedRepertoireIds.has(p.id));
    if (picked.length > 0) return picked;
  }
  return base;
}

function getFilteredMarchesProgressions() {
  const marches = getMarchesList();
  if (selectedMarcheIds.size > 0) {
    const picked = marches.filter(p => selectedMarcheIds.has(p.id));
    if (picked.length > 0) return picked;
  }
  return marches;
}

function updateRepertoireCountIndicators() {
  const srcEl = document.getElementById("progSourceSelect");
  const src = srcEl ? srcEl.value : "custom";
  const matchEl = document.getElementById("progCustomMatchCount");
  if (!matchEl) return;
  if (src === "marches") {
    matchEl.textContent = `${getFilteredMarchesProgressions().length} marche(s) active(s) (${selectedMarcheIds.size}/${getMarchesList().length} cochée(s) dans le catalogue).`;
  } else {
    matchEl.textContent = `${getFilteredRepertoireProgressions().length} progression(s) active(s) (${selectedRepertoireIds.size}/${getRepertoireList().length} cochée(s) dans le catalogue).`;
  }
}

function syncProgSourceUI(source) {
  const randBox = document.getElementById("progRandomOptions");
  const custBox = document.getElementById("progCustomOptions");
  const compWrap = document.getElementById("progFilterComposer")?.closest("label");
  const styleWrap = document.getElementById("progFilterStyle")?.closest("label");
  const workWrap = document.getElementById("progFilterWork")?.closest("label");

  const isRandom = source === "random";
  const isMarches = source === "marches";

  if (randBox) randBox.classList.toggle("hidden", !isRandom);
  if (custBox) custBox.classList.toggle("hidden", isRandom);
  [compWrap, styleWrap, workWrap].forEach(el => {
    if (el) el.classList.toggle("hidden", isMarches);
  });
  updateRepertoireCountIndicators();
}

function syncProgSubmodeUI(submode) {
  progSubmode = submode === "voice" ? "voice" : "piano";
  const voiceBox = document.getElementById("progVoiceOptions");
  if (voiceBox) voiceBox.classList.toggle("hidden", progSubmode !== "voice");
}

function buildStepGrid(containerId, cbClass) {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.innerHTML = "";
  STEP_LABELS.forEach(st => {
    const checked = st.semi <= 7;
    const lbl = document.createElement("label");
    lbl.className = "theme-card-alt rounded-xl px-2 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer";
    lbl.innerHTML = `<input type="checkbox" value="${st.semi}" ${checked ? "checked" : ""} class="${cbClass}" /><span>${st.label}</span>`;
    box.appendChild(lbl);
  });
}

function buildIntervalGrid() {
  const box = document.getElementById("intervalGrid");
  if (!box || typeof INTERVAL_CATALOG === "undefined") return;
  box.innerHTML = "";
  INTERVAL_CATALOG.forEach(iv => {
    const checked = iv.semitones <= 12;
    const lbl = document.createElement("label");
    lbl.className = "theme-card-alt rounded-xl px-2 py-1.5 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer";
    lbl.title = iv.name;
    lbl.innerHTML = `<input type="checkbox" value="${escapeHtml(iv.id)}" ${checked ? "checked" : ""} class="interval-cb" /><span>${escapeHtml(iv.short)}</span>`;
    box.appendChild(lbl);
  });
}

function rebuildSightRhythmCellGrid(preserveIds = null) {
  const box = document.getElementById("sightRhythmCellGrid");
  const meterSel = document.getElementById("sightMeterSelect");
  const heading = document.getElementById("sightRhythmCellsHeading");
  if (!box || typeof RHYTHM_CELLS === "undefined" || typeof SIGHT_METERS === "undefined") return;

  const meter = SIGHT_METERS[meterSel ? meterSel.value : "4/4"] || SIGHT_METERS["4/4"];
  const meterType = meter ? meter.type : "simple";
  if (heading) {
    heading.textContent = meterType === "compound"
      ? "Cellules rythmiques (ternaire)"
      : "Cellules rythmiques (binaire)";
  }

  const cells = RHYTHM_CELLS.filter(c => c.meterType === meterType);
  const keepSet = Array.isArray(preserveIds) && preserveIds.length > 0 ? new Set(preserveIds) : null;

  box.innerHTML = "";
  cells.forEach(cell => {
    const checked = keepSet ? keepSet.has(cell.id) : Boolean(cell.defaultChecked);
    const lbl = document.createElement("label");
    lbl.className = "theme-card-alt rounded-xl px-2.5 py-1.5 text-xs font-medium flex items-center gap-2 cursor-pointer";
    lbl.innerHTML = `<input type="checkbox" value="${escapeHtml(cell.id)}" ${checked ? "checked" : ""} class="rhythm-cell-cb" /><span class="truncate">${escapeHtml(cell.label || cell.name || cell.id)}</span>`;
    box.appendChild(lbl);
  });
}

function populateSightRangeSelects() {
  const minSel = document.getElementById("sightMinNoteSelect");
  const maxSel = document.getElementById("sightMaxNoteSelect");
  if (!minSel || !maxSel) return;

  const fillRange = sel => {
    const cur = sel.value || "auto";
    sel.innerHTML = `<option value="auto">Auto (clé)</option>`;
    for (let m = 40; m <= 84; m++) {
      const opt = document.createElement("option");
      opt.value = String(m);
      opt.textContent = midiToName(m, false);
      sel.appendChild(opt);
    }
    sel.value = cur;
  };
  fillRange(minSel);
  fillRange(maxSel);
}

function renderQualityGridSafe(containerId, cbClass, defaultIds) {
  if (typeof buildQualityGrid === "function") {
    buildQualityGrid(containerId, cbClass, defaultIds);
    return;
  }
  const box = document.getElementById(containerId);
  if (!box || typeof CHORD_QUALITIES === "undefined") return;
  const defSet = new Set(defaultIds || []);
  box.innerHTML = "";
  CHORD_QUALITIES.forEach(q => {
    const lbl = document.createElement("label");
    lbl.className = "theme-card-alt rounded-xl px-2.5 py-1.5 text-xs font-medium flex items-center gap-2 cursor-pointer";
    lbl.innerHTML = `<input type="checkbox" value="${escapeHtml(q.id)}" ${defSet.has(q.id) ? "checked" : ""} class="${cbClass}" /><span class="truncate">${escapeHtml(q.name)}</span>`;
    box.appendChild(lbl);
  });
}

function buildCheckboxGrids() {
  renderQualityGridSafe("singleQualityGrid", "single-qual-cb", ["maj", "min", "dim", "aug", "dom7", "maj7", "min7", "hdim7", "dim7"]);
  renderQualityGridSafe("progQualityGrid", "prog-qual-cb", ["maj", "min", "dim", "dom7", "maj7", "min7", "hdim7"]);
  renderQualityGridSafe("arpQualityGrid", "arp-qual-cb", ["maj", "min", "dim", "aug", "dom7", "maj7", "min7", "hdim7", "dim7"]);
  buildStepGrid("melodyStepGrid", "mel-step-cb");
  buildStepGrid("sightStepGrid", "sight-step-cb");
  buildIntervalGrid();
  rebuildSightRhythmCellGrid();
  populateSightRangeSelects();

  if (selectedRepertoireIds.size === 0) {
    selectedRepertoireIds = new Set(getRepertoireList().map(p => p.id));
  }
  if (selectedMarcheIds.size === 0) {
    selectedMarcheIds = new Set(getMarchesList().map(p => p.id));
  }
}

function populateProgFilters() {
  const fillSel = (id, values, allLabel = "Tous") => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value || "ALL";
    const uniq = Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b, "fr"));
    sel.innerHTML = `<option value="ALL">${allLabel}</option>`;
    uniq.forEach(v => {
      const opt = document.createElement("option");
      opt.value = v;
      opt.textContent = v;
      sel.appendChild(opt);
    });
    if (uniq.includes(prev)) sel.value = prev;
  };

  const repList = getRepertoireList();
  const allCatalog = getAllCatalogProgressions();
  fillSel("progFilterComposer", repList.map(p => p.composer), "Tous les compositeurs");
  fillSel("progFilterStyle", repList.map(p => p.style), "Tous les styles");
  fillSel("progFilterWork", repList.map(p => p.work), "Toutes les œuvres");
  fillSel("repModalComposer", allCatalog.map(p => p.composer), "Tous les compositeurs / types");
  fillSel("repModalStyle", allCatalog.map(p => p.style), "Tous les styles");
  updateRepertoireCountIndicators();
}

function applyQualityPreset(target, preset) {
  const cls = target === "single" ? "single-qual-cb" : target === "prog" ? "prog-qual-cb" : "arp-qual-cb";
  const cbs = document.querySelectorAll(`.${cls}`);
  const qualMap = new Map((typeof CHORD_QUALITIES !== "undefined" ? CHORD_QUALITIES : []).map(q => [q.id, q]));
  cbs.forEach(cb => {
    const q = qualMap.get(cb.value);
    if (preset === "all") cb.checked = true;
    else if (preset === "triads") cb.checked = q ? q.intervals.length <= 3 : false;
    else if (preset === "dom_alt") {
      cb.checked = cb.value.startsWith("dom") || cb.value === "dim7" || cb.value === "hdim7" || cb.value === "aug";
    }
  });
}

function applyStepPreset(target, preset) {
  const cls = target === "mel" ? "mel-step-cb" : "sight-step-cb";
  document.querySelectorAll(`.${cls}`).forEach(cb => {
    const s = Number(cb.value);
    if (preset === "conjoint") cb.checked = s <= 2;
    else if (preset === "common") cb.checked = s <= 7;
    else cb.checked = true;
  });
}

function applyIntervalPreset(preset) {
  const map = new Map((typeof INTERVAL_CATALOG !== "undefined" ? INTERVAL_CATALOG : []).map(i => [i.id, i]));
  document.querySelectorAll(".interval-cb").forEach(cb => {
    const iv = map.get(cb.value);
    cb.checked = preset === "all" ? true : (iv ? iv.semitones <= 12 : true);
  });
}

function applyRhythmPreset(preset) {
  const map = new Map((typeof RHYTHM_CELLS !== "undefined" ? RHYTHM_CELLS : []).map(c => [c.id, c]));
  document.querySelectorAll(".rhythm-cell-cb").forEach(cb => {
    const c = map.get(cb.value);
    if (!c) return;
    if (preset === "all") {
      cb.checked = true;
    } else if (preset === "simple") {
      cb.checked = Boolean(c.defaultChecked);
    } else if (preset === "moderate") {
      const has16th = Array.isArray(c.items) && c.items.some(it => it.d <= 0.25);
      cb.checked = !has16th;
    } else if (preset === "sixteenths") {
      const has16th = Array.isArray(c.items) && c.items.some(it => it.d <= 0.25);
      cb.checked = Boolean(c.defaultChecked) || has16th;
    }
  });
}

/* =========================================================================
   APPARENCE, AUDIO & PERSISTANCE DES PRÉFÉRENCES
   ========================================================================= */
function applyAppearance({ theme, accent, font, staff } = {}) {
  const root = document.documentElement;
  if (theme) root.dataset.theme = theme;
  if (accent) root.dataset.accent = accent;
  if (font) root.dataset.font = font;
  if (staff) root.dataset.staff = staff;

  const activeTheme = root.dataset.theme || "ivory";
  const activeAccent = root.dataset.accent || "gold";
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme && THEME_BAR_COLORS[activeTheme]) {
    metaTheme.setAttribute("content", THEME_BAR_COLORS[activeTheme]);
  }

  document.querySelectorAll("[data-set-theme]").forEach(btn => {
    const on = btn.dataset.setTheme === activeTheme;
    btn.classList.toggle("btn-accent", on);
    btn.classList.toggle("btn-soft", !on);
  });
  document.querySelectorAll("[data-set-accent]").forEach(btn => {
    const on = btn.dataset.setAccent === activeAccent;
    btn.classList.toggle("btn-accent", on);
    btn.classList.toggle("btn-soft", !on);
  });

  const fontSel = document.getElementById("uiFontSelect");
  if (fontSel && root.dataset.font) fontSel.value = root.dataset.font;
  const staffSel = document.getElementById("uiStaffSizeSelect");
  if (staffSel && root.dataset.staff) staffSel.value = root.dataset.staff;

  if (currentView !== "home" && typeof renderMainStaff === "function") {
    renderMainStaff();
  }
}

function updateAudioSlidersUI() {
  const vol = Number(document.getElementById("volRange")?.value) || 1.35;
  const rev = Number(document.getElementById("revRange")?.value);
  const revVal = Number.isFinite(rev) ? rev : 0.15;
  const a4 = getA4Freq();
  const preamp = Number(document.getElementById("preampRange")?.value) || 8;
  const thresh = Number(document.getElementById("threshRange")?.value) || 0.03;
  const melBpm = Number(document.getElementById("melodyTempoRange")?.value) || 84;
  const sightBpm = Number(document.getElementById("sightBpmRange")?.value) || 72;
  const vocalTol = Number(document.getElementById("vocalTolRange")?.value) || 70;

  const setText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
  setText("volLabel", `${Math.round(vol * 100)} %`);
  setText("revLabel", `${Math.round(revVal * 100)} %`);
  setText("a4Label", String(a4));
  setText("preampLabel", `×${preamp}`);
  const threshPct = rmsToPct(thresh);
  setText("threshLabel", `${threshPct} %`);
  setText("drawerThreshText", `Seuil : ${threshPct} %`);
  setText("melodyTempoLabel", `${melBpm} BPM`);
  setText("sightBpmLabel", `${sightBpm} BPM`);
  setText("vocalTolLabel", `±${vocalTol} cents`);
  setText("vocalToleranceLabel", `Voix (±${vocalTol} c)`);

  const marker = document.getElementById("drawerThreshMarker");
  if (marker) marker.style.left = `${Math.min(100, Math.max(0, threshPct))}%`;

  if (audioCtx) {
    if (masterGainNode) masterGainNode.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.02);
    if (pianoReverbWet) pianoReverbWet.gain.setTargetAtTime(revVal, audioCtx.currentTime, 0.02);
    if (preampGainNode) preampGainNode.gain.setTargetAtTime(preamp, audioCtx.currentTime, 0.02);
  }
}

function captureExerciseSettingsSnapshot(mode) {
  const val = id => document.getElementById(id)?.value;
  const chk = id => Boolean(document.getElementById(id)?.checked);
  const checkedVals = cls => Array.from(document.querySelectorAll(`.${cls}:checked`)).map(c => c.value);

  const snap = {
    mode,
    keySelect: val("keySelect") || "random"
  };

  if (mode === "single_chord") {
    snap.singleInvs = checkedVals("single-inv-cb");
    snap.singleQuals = checkedVals("single-qual-cb");
    snap.singleAutoNext = chk("singleAutoNextToggle");
  } else if (mode === "progression") {
    snap.progSubmode = val("progSubmodeSelect") || "piano";
    snap.progVoiceOrder = val("progVoiceOrderSelect") || "asc";
    snap.progSource = val("progSourceSelect") || "custom";
    snap.progLength = val("progLengthSelect") || "4";
    snap.progInvs = checkedVals("prog-inv-cb");
    snap.progQuals = checkedVals("prog-qual-cb");
    snap.progFilterComposer = val("progFilterComposer") || "ALL";
    snap.progFilterStyle = val("progFilterStyle") || "ALL";
    snap.progFilterWork = val("progFilterWork") || "ALL";
    snap.selectedRepertoireIds = Array.from(selectedRepertoireIds);
    snap.selectedMarcheIds = Array.from(selectedMarcheIds);
  } else if (mode === "melody") {
    snap.melodyVoiceMode = val("melodyVoiceModeSelect") || "1";
    snap.melodyLength = val("melodyLengthSelect") || "5";
    snap.melodyAmbitus = val("melodyAmbitusSelect") || "12";
    snap.melodyChromatic = val("melodyChromaticSelect") || "diatonic";
    snap.melodySteps = checkedVals("mel-step-cb");
    snap.melody2VLength = val("melody2VLengthSelect") || "6";
    snap.melodyTempo = val("melodyTempoRange") || "84";
  } else if (mode === "interval") {
    snap.intervalSubmode = val("intervalSubmodeSelect") || "piano";
    snap.intervalDir = val("intervalDirSelect") || "asc";
    snap.vocalTol = val("vocalTolRange") || "70";
    snap.intervals = checkedVals("interval-cb");
    snap.intervalAutoNext = chk("intervalAutoNextToggle");
  } else if (mode === "sight_singing") {
    snap.sightRhythmMode = val("sightRhythmModeSelect") || "free";
    snap.sightMeter = val("sightMeterSelect") || "4/4";
    snap.sightRhythmCells = checkedVals("rhythm-cell-cb");
    snap.sightBpm = val("sightBpmRange") || "72";
    snap.sightMetronomeClick = chk("sightMetronomeClickToggle");
    snap.sightLength = val("sightLengthSelect") || "8";
    snap.sightClef = val("sightClefSelect") || "treble";
    snap.sightInternal = val("sightInternalSelect") || "1";
    snap.sightChromatic = val("sightChromaticSelect") || "diatonic";
    snap.sightMinNote = val("sightMinNoteSelect") || "auto";
    snap.sightMaxNote = val("sightMaxNoteSelect") || "auto";
    snap.sightSteps = checkedVals("sight-step-cb");
    snap.sightWithLyrics = chk("sightWithLyricsToggle");
    snap.sightCustomLyrics = document.getElementById("sightCustomLyricsInput")?.value || "";
  } else if (mode === "faults") {
    snap.faultSubmode = val("faultSubmodeSelect") || "melody";
    snap.faultCount = val("faultCountSelect") || "2";
    snap.faultDiff = val("faultDiffSelect") || "moderate";
  } else if (mode === "chord_arpeggio") {
    snap.arpDisplay = val("arpDisplaySelect") || "notes";
    snap.arpOrder = val("arpOrderSelect") || "asc";
    snap.arpInvs = checkedVals("arp-inv-cb");
    snap.arpQuals = checkedVals("arp-qual-cb");
    snap.arpAutoNext = chk("arpAutoNextToggle");
  }
  return snap;
}

function applyExerciseSettingsSnapshot(snap) {
  if (!snap || typeof snap !== "object") return;
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el && v !== undefined && v !== null) el.value = String(v);
  };
  const setChk = (id, v) => {
    const el = document.getElementById(id);
    if (el && typeof v === "boolean") el.checked = v;
  };
  const setChecks = (cls, arr) => {
    if (!Array.isArray(arr) || !arr.length) return;
    const set = new Set(arr.map(String));
    document.querySelectorAll(`.${cls}`).forEach(cb => { cb.checked = set.has(cb.value); });
  };

  setVal("keySelect", snap.keySelect);

  if (snap.singleInvs) setChecks("single-inv-cb", snap.singleInvs);
  if (snap.singleQuals) setChecks("single-qual-cb", snap.singleQuals);
  setChk("singleAutoNextToggle", snap.singleAutoNext);

  if (snap.progSubmode) {
    setVal("progSubmodeSelect", snap.progSubmode);
    syncProgSubmodeUI(snap.progSubmode);
  }
  setVal("progVoiceOrderSelect", snap.progVoiceOrder);
  if (snap.progSource) {
    setVal("progSourceSelect", snap.progSource);
    syncProgSourceUI(snap.progSource);
  }
  setVal("progLengthSelect", snap.progLength);
  if (snap.progInvs) setChecks("prog-inv-cb", snap.progInvs);
  if (snap.progQuals) setChecks("prog-qual-cb", snap.progQuals);
  setVal("progFilterComposer", snap.progFilterComposer);
  setVal("progFilterStyle", snap.progFilterStyle);
  setVal("progFilterWork", snap.progFilterWork);
  if (Array.isArray(snap.selectedRepertoireIds)) {
    const valid = new Set(getRepertoireList().map(r => r.id));
    const ok = snap.selectedRepertoireIds.filter(id => valid.has(id));
    if (ok.length) selectedRepertoireIds = new Set(ok);
  }
  if (Array.isArray(snap.selectedMarcheIds)) {
    const validM = new Set(getMarchesList().map(r => r.id));
    const okM = snap.selectedMarcheIds.filter(id => validM.has(id));
    if (okM.length) selectedMarcheIds = new Set(okM);
  }
  updateRepertoireCountIndicators();

  if (snap.melodyVoiceMode) {
    setVal("melodyVoiceModeSelect", snap.melodyVoiceMode);
    syncMelodyVoiceModeUI();
  }
  setVal("melodyLengthSelect", snap.melodyLength);
  setVal("melodyAmbitusSelect", snap.melodyAmbitus);
  setVal("melodyChromaticSelect", snap.melodyChromatic);
  if (snap.melodySteps) setChecks("mel-step-cb", snap.melodySteps);
  setVal("melody2VLengthSelect", snap.melody2VLength);
  setVal("melodyTempoRange", snap.melodyTempo);

  if (snap.intervalSubmode) {
    setVal("intervalSubmodeSelect", snap.intervalSubmode);
    intervalSubmode = snap.intervalSubmode === "voice" ? "voice" : "piano";
  }
  setVal("intervalDirSelect", snap.intervalDir);
  setVal("vocalTolRange", snap.vocalTol);
  if (snap.intervals) setChecks("interval-cb", snap.intervals);
  setChk("intervalAutoNextToggle", snap.intervalAutoNext);

  if (snap.sightMeter) setVal("sightMeterSelect", snap.sightMeter);
  if (snap.sightRhythmCells) rebuildSightRhythmCellGrid(snap.sightRhythmCells);
  else if (snap.sightMeter) rebuildSightRhythmCellGrid();
  if (snap.sightRhythmMode) {
    setVal("sightRhythmModeSelect", snap.sightRhythmMode);
    syncSightRhythmUI();
  }
  setVal("sightBpmRange", snap.sightBpm);
  setChk("sightMetronomeClickToggle", snap.sightMetronomeClick);
  setVal("sightLengthSelect", snap.sightLength);
  setVal("sightClefSelect", snap.sightClef);
  setVal("sightInternalSelect", snap.sightInternal);
  setVal("sightChromaticSelect", snap.sightChromatic);
  setVal("sightMinNoteSelect", snap.sightMinNote);
  setVal("sightMaxNoteSelect", snap.sightMaxNote);
  if (snap.sightSteps) setChecks("sight-step-cb", snap.sightSteps);
  if (typeof snap.sightWithLyrics === "boolean") {
    setChk("sightWithLyricsToggle", snap.sightWithLyrics);
    sightWithLyrics = snap.sightWithLyrics;
  }
  if (typeof snap.sightCustomLyrics === "string") {
    const inp = document.getElementById("sightCustomLyricsInput");
    if (inp) inp.value = snap.sightCustomLyrics;
  }

  setVal("faultSubmodeSelect", snap.faultSubmode);
  setVal("faultCountSelect", snap.faultCount);
  setVal("faultDiffSelect", snap.faultDiff);

  setVal("arpDisplaySelect", snap.arpDisplay);
  setVal("arpOrderSelect", snap.arpOrder);
  if (snap.arpInvs) setChecks("arp-inv-cb", snap.arpInvs);
  if (snap.arpQuals) setChecks("arp-qual-cb", snap.arpQuals);
  setChk("arpAutoNextToggle", snap.arpAutoNext);

  updateAudioSlidersUI();
}

function collectAllPrefsObject() {
  const root = document.documentElement;
  return {
    theme: root.dataset.theme || "ivory",
    accent: root.dataset.accent || "gold",
    font: root.dataset.font || "sans",
    staff: root.dataset.staff || "normal",
    instrument: getSelectedInstrument(),
    vol: Number(document.getElementById("volRange")?.value) || 1.35,
    rev: Number(document.getElementById("revRange")?.value) || 0.15,
    a4: getA4Freq(),
    preamp: Number(document.getElementById("preampRange")?.value) || 8,
    thresh: Number(document.getElementById("threshRange")?.value) || 0.03,
    autoListen: Boolean(document.getElementById("autoListenToggle")?.checked),
    keySelect: document.getElementById("keySelect")?.value || "random",
    progSubmode,
    progVoiceOrder: document.getElementById("progVoiceOrderSelect")?.value || "asc",
    progSource: document.getElementById("progSourceSelect")?.value || "custom",
    selectedRepertoireIds: Array.from(selectedRepertoireIds),
    selectedMarcheIds: Array.from(selectedMarcheIds),
    intervalSubmode,
    sightWithLyrics,
    vocalTol: Number(document.getElementById("vocalTolRange")?.value) || 70,
    melodyTempo: Number(document.getElementById("melodyTempoRange")?.value) || 84,
    sightBpm: Number(document.getElementById("sightBpmRange")?.value) || 72,
    sightMeter: document.getElementById("sightMeterSelect")?.value || "4/4",
    sightRhythmMode: document.getElementById("sightRhythmModeSelect")?.value || "free",
    sightMetronomeClick: Boolean(document.getElementById("sightMetronomeClickToggle")?.checked),
    programs: userPrograms
  };
}

function applyAllPrefsObject(p) {
  if (!p || typeof p !== "object") return;
  applyAppearance({
    theme: p.theme || "ivory",
    accent: p.accent || "gold",
    font: p.font || "sans",
    staff: p.staff || "normal"
  });

  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el && v !== undefined && v !== null) el.value = String(v);
  };
  const setChk = (id, v) => {
    const el = document.getElementById(id);
    if (el && typeof v === "boolean") el.checked = v;
  };

  setVal("instrumentSelect", p.instrument === "strings" ? "strings" : "piano");
  setVal("volRange", p.vol);
  setVal("revRange", p.rev);
  setVal("a4Input", p.a4);
  setVal("preampRange", p.preamp);
  setVal("threshRange", p.thresh);
  setChk("autoListenToggle", p.autoListen);
  setVal("keySelect", p.keySelect);
  setVal("vocalTolRange", p.vocalTol);
  setVal("melodyTempoRange", p.melodyTempo);
  setVal("sightBpmRange", p.sightBpm);
  if (p.sightMeter) {
    setVal("sightMeterSelect", p.sightMeter);
    rebuildSightRhythmCellGrid();
  }
  if (p.sightRhythmMode) {
    setVal("sightRhythmModeSelect", p.sightRhythmMode);
    syncSightRhythmUI();
  }
  setChk("sightMetronomeClickToggle", p.sightMetronomeClick);

  if (p.intervalSubmode === "voice" || p.intervalSubmode === "piano") {
    intervalSubmode = p.intervalSubmode;
    setVal("intervalSubmodeSelect", intervalSubmode);
  }
  if (typeof p.sightWithLyrics === "boolean") {
    sightWithLyrics = p.sightWithLyrics;
    setChk("sightWithLyricsToggle", sightWithLyrics);
  }

  if (Array.isArray(p.selectedRepertoireIds)) {
    const validSet = new Set(getRepertoireList().map(r => r.id));
    const restored = p.selectedRepertoireIds.filter(id => validSet.has(id));
    if (restored.length > 0) selectedRepertoireIds = new Set(restored);
  }
  if (Array.isArray(p.selectedMarcheIds)) {
    const validMarches = new Set(getMarchesList().map(r => r.id));
    const restoredM = p.selectedMarcheIds.filter(id => validMarches.has(id));
    if (restoredM.length > 0) selectedMarcheIds = new Set(restoredM);
  }
  const resolvedProgSource = p.progSource || "custom";
  setVal("progSourceSelect", resolvedProgSource);
  syncProgSourceUI(resolvedProgSource);
  if (p.progSubmode === "voice" || p.progSubmode === "piano") {
    setVal("progSubmodeSelect", p.progSubmode);
    syncProgSubmodeUI(p.progSubmode);
  }
  if (p.progVoiceOrder) {
    setVal("progVoiceOrderSelect", p.progVoiceOrder);
  }

  if (Array.isArray(p.programs)) {
    userPrograms = p.programs;
  }

  updateAudioSlidersUI();
  updateRepertoireCountIndicators();
}

function savePrefs() {
  const prefs = collectAllPrefsObject();
  safeStorageSet(STORAGE_KEYS.guestPrefs, JSON.stringify(prefs));

  if (currentUser) {
    if (isCloudEnabled()) {
      scheduleCloudStateSave();
    } else {
      const db = loadLocalUsersDB();
      const key = currentUser.username.toLowerCase();
      if (db[key]) {
        db[key].prefs = prefs;
        db[key].scores = JSON.parse(JSON.stringify(scores));
        saveLocalUsersDB(db);
      }
    }
  }
}

function loadPrefs() {
  if (currentUser && !isCloudEnabled()) {
    const db = loadLocalUsersDB();
    const rec = db[currentUser.username.toLowerCase()];
    if (rec && rec.prefs) {
      applyAllPrefsObject(rec.prefs);
      if (rec.scores) restoreScoresObject(rec.scores);
      return;
    }
  }
  const raw = safeStorageGet(STORAGE_KEYS.guestPrefs);
  if (raw) {
    try {
      applyAllPrefsObject(JSON.parse(raw));
      return;
    } catch (_) {}
  }
  applyAppearance({ theme: "ivory", accent: "gold", font: "sans", staff: "normal" });
  syncProgSourceUI(document.getElementById("progSourceSelect")?.value || "custom");
  updateAudioSlidersUI();
}

function restoreScoresObject(src) {
  if (!src || typeof src !== "object") return;
  for (const k of Object.keys(scores)) {
    if (src[k] && typeof src[k].ok === "number" && typeof src[k].total === "number") {
      scores[k].ok = src[k].ok;
      scores[k].total = src[k].total;
    }
  }
}

/* =========================================================================
   COMPTES UTILISATEURS (SUPABASE CLOUD OU STOCKAGE LOCAL AUTOMATIQUE)
   ========================================================================= */
function isCloudEnabled() {
  return Boolean(
    CLOUD_CONFIG.supabaseUrl &&
    CLOUD_CONFIG.supabaseAnonKey &&
    !CLOUD_CONFIG.supabaseUrl.includes("TON-PROJET")
  );
}

async function callSupabaseRpc(fnName, payload) {
  const url = `${CLOUD_CONFIG.supabaseUrl.replace(/\/+$/, "")}/rest/v1/rpc/${fnName}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: CLOUD_CONFIG.supabaseAnonKey,
      Authorization: `Bearer ${CLOUD_CONFIG.supabaseAnonKey}`
    },
    body: JSON.stringify(payload || {})
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json();
}

function loadLocalUsersDB() {
  try {
    return JSON.parse(safeStorageGet(STORAGE_KEYS.localUsers) || "{}") || {};
  } catch (_) {
    return {};
  }
}

function saveLocalUsersDB(db) {
  safeStorageSet(STORAGE_KEYS.localUsers, JSON.stringify(db));
}

async function hashPasswordLocal(str) {
  if (window.crypto && window.crypto.subtle) {
    const data = new TextEncoder().encode(`atelier_salt::${str}`);
    const digest = await window.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `f_${(h >>> 0).toString(16)}`;
}

function scheduleCloudStateSave() {
  if (!isCloudEnabled() || !currentUser || !currentUser.token) return;
  if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(async () => {
    cloudSaveTimer = null;
    try {
      const resp = await callSupabaseRpc("save_user_state", {
        p_token: currentUser.token,
        p_prefs: collectAllPrefsObject(),
        p_scores: scores
      });
      if (resp && resp.ok === false && resp.error === "session_expired") {
        showToast("Session expirée : reconnectez-vous.", "err");
      }
    } catch (_) {
      showToast("Hors-ligne : sauvegarde locale uniquement.", "info");
    }
  }, 650);
}

async function restoreAuthSession() {
  if (isCloudEnabled()) {
    const token = safeStorageGet(STORAGE_KEYS.cloudToken);
    if (!token) return;
    try {
      const resp = await callSupabaseRpc("get_session_profile", { p_token: token });
      if (resp && resp.ok) {
        currentUser = { username: resp.username, createdAt: resp.created_at, token };
        if (resp.prefs) applyAllPrefsObject(resp.prefs);
        if (resp.scores) restoreScoresObject(resp.scores);
      } else {
        safeStorageRemove(STORAGE_KEYS.cloudToken);
      }
    } catch (_) {
      // Hors-ligne : reste en mode invité / cache local
    }
    return;
  }

  const savedUserKey = safeStorageGet(STORAGE_KEYS.localSession);
  if (!savedUserKey) return;
  const db = loadLocalUsersDB();
  const rec = db[savedUserKey];
  if (rec) {
    currentUser = { username: rec.username, createdAt: rec.createdAt };
    if (rec.prefs) applyAllPrefsObject(rec.prefs);
    if (rec.scores) restoreScoresObject(rec.scores);
  }
}

function updateAccountUI() {
  const lbl = document.getElementById("navAccountLabel");
  if (lbl) lbl.textContent = currentUser ? currentUser.username : "Connexion";

  const guestView = document.getElementById("authGuestView");
  const profView = document.getElementById("authProfileView");
  const modalTitle = document.getElementById("authModalTitle");

  if (currentUser) {
    if (guestView) guestView.classList.add("hidden");
    if (profView) profView.classList.remove("hidden");
    if (modalTitle) modalTitle.textContent = "Mon compte";
    const uEl = document.getElementById("authProfileUsername");
    const cEl = document.getElementById("authProfileCreatedAt");
    if (uEl) uEl.textContent = currentUser.username;
    if (cEl) {
      const dt = currentUser.createdAt ? new Date(currentUser.createdAt).toLocaleDateString("fr-FR") : "";
      cEl.textContent = dt ? `Compte créé le ${dt}` : "Compte actif";
    }
    renderProfileScoresGrid();
  } else {
    if (guestView) guestView.classList.remove("hidden");
    if (profView) profView.classList.add("hidden");
    if (modalTitle) modalTitle.textContent = authModalMode === "register" ? "Créer un compte" : "Connexion";
  }
}

function renderProfileScoresGrid() {
  const grid = document.getElementById("authProfileScoresGrid");
  if (!grid) return;
  grid.innerHTML = "";
  Object.entries(WORKSHOP_META).forEach(([id, meta]) => {
    const sc = scores[id] || { ok: 0, total: 0 };
    const pct = sc.total > 0 ? Math.round((sc.ok / sc.total) * 100) : 0;
    const row = document.createElement("div");
    row.className = "theme-card-alt rounded-xl px-3 py-2 flex items-center justify-between gap-2";
    row.innerHTML = `
      <span class="font-medium truncate">${escapeHtml(meta.label)}</span>
      <span class="font-mono font-semibold shrink-0">${sc.ok} / ${sc.total}${sc.total ? ` (${pct} %)` : ""}</span>
    `;
    grid.appendChild(row);
  });
}

function setAuthModalTab(mode) {
  authModalMode = mode === "register" ? "register" : "login";
  const tabLogin = document.getElementById("authTabLogin");
  const tabReg = document.getElementById("authTabRegister");
  const confirmWrap = document.getElementById("authPasswordConfirmWrap");
  const confirmInput = document.getElementById("authPasswordConfirmInput");
  const notice = document.getElementById("authNoRecoveryNotice");
  const submitBtn = document.getElementById("authSubmitBtn");
  const errBox = document.getElementById("authErrorBox");

  const isReg = authModalMode === "register";
  if (tabLogin) {
    tabLogin.classList.toggle("btn-accent", !isReg);
    tabLogin.classList.toggle("btn-soft", isReg);
  }
  if (tabReg) {
    tabReg.classList.toggle("btn-accent", isReg);
    tabReg.classList.toggle("btn-soft", !isReg);
  }
  if (confirmWrap) confirmWrap.classList.toggle("hidden", !isReg);
  if (confirmInput) confirmInput.required = isReg;
  if (notice) notice.classList.toggle("hidden", !isReg);
  if (submitBtn) submitBtn.textContent = isReg ? "Créer mon compte" : "Se connecter";
  if (errBox) { errBox.textContent = ""; errBox.classList.add("hidden"); }
  updateAccountUI();
}

function openAuthModal(tab = "login") {
  resetScoresArmed = false;
  deleteAccountArmed = false;
  const rsBtn = document.getElementById("authResetScoresBtn");
  const delBtn = document.getElementById("authDeleteAccountBtn");
  if (rsBtn) rsBtn.textContent = "Réinitialiser mes scores";
  if (delBtn) delBtn.textContent = "Supprimer mon compte";

  setAuthModalTab(tab);
  const modal = document.getElementById("authModal");
  if (modal) modal.classList.remove("hidden");
}

function closeAuthModal() {
  const modal = document.getElementById("authModal");
  if (modal) modal.classList.add("hidden");
}

function showAuthError(msg) {
  const errBox = document.getElementById("authErrorBox");
  if (!errBox) return;
  errBox.textContent = msg;
  errBox.classList.remove("hidden");
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const username = (document.getElementById("authUsernameInput")?.value || "").trim();
  const password = document.getElementById("authPasswordInput")?.value || "";
  const confirm = document.getElementById("authPasswordConfirmInput")?.value || "";
  const errBox = document.getElementById("authErrorBox");
  if (errBox) errBox.classList.add("hidden");

  if (username.length < 3 || username.length > 24) {
    showAuthError("L'identifiant doit contenir entre 3 et 24 caractères.");
    return;
  }
  if (password.length < 6) {
    showAuthError("Le mot de passe doit contenir au moins 6 caractères.");
    return;
  }
  if (authModalMode === "register" && password !== confirm) {
    showAuthError("Les deux mots de passe ne correspondent pas.");
    return;
  }

  const submitBtn = document.getElementById("authSubmitBtn");
  if (submitBtn) submitBtn.disabled = true;

  try {
    if (isCloudEnabled()) {
      const rpc = authModalMode === "register" ? "register_user" : "login_user";
      const payload = authModalMode === "register"
        ? { p_username: username, p_password: password, p_prefs: collectAllPrefsObject(), p_scores: scores }
        : { p_username: username, p_password: password };
      const resp = await callSupabaseRpc(rpc, payload);
      if (!resp || !resp.ok) {
        showAuthError((resp && resp.error) || "Connexion impossible.");
        return;
      }
      currentUser = { username: resp.username, createdAt: resp.created_at, token: resp.token };
      safeStorageSet(STORAGE_KEYS.cloudToken, resp.token);
      if (resp.prefs) applyAllPrefsObject(resp.prefs);
      if (resp.scores) restoreScoresObject(resp.scores);
    } else {
      const db = loadLocalUsersDB();
      const key = username.toLowerCase();
      const passHash = await hashPasswordLocal(password);

      if (authModalMode === "register") {
        if (db[key]) {
          showAuthError("Cet identifiant est déjà utilisé sur cet appareil.");
          return;
        }
        const nowIso = new Date().toISOString();
        db[key] = {
          username,
          passwordHash: passHash,
          createdAt: nowIso,
          prefs: collectAllPrefsObject(),
          scores: JSON.parse(JSON.stringify(scores))
        };
        saveLocalUsersDB(db);
        currentUser = { username, createdAt: nowIso };
        safeStorageSet(STORAGE_KEYS.localSession, key);
      } else {
        const rec = db[key];
        if (!rec || rec.passwordHash !== passHash) {
          showAuthError("Identifiant ou mot de passe incorrect.");
          return;
        }
        currentUser = { username: rec.username, createdAt: rec.createdAt };
        safeStorageSet(STORAGE_KEYS.localSession, key);
        if (rec.prefs) applyAllPrefsObject(rec.prefs);
        if (rec.scores) restoreScoresObject(rec.scores);
      }
    }

    document.getElementById("authForm")?.reset();
    updateAccountUI();
    renderHomePrograms();
    updateExerciseHeader();
    closeAuthModal();
    showToast(`Bienvenue, ${currentUser.username} !`, "ok");
  } catch (err) {
    showAuthError(`Erreur réseau : ${err.message || "impossible de joindre le serveur."}`);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function handleLogout() {
  if (isCloudEnabled() && currentUser && currentUser.token) {
    try {
      await callSupabaseRpc("logout_session", { p_token: currentUser.token });
    } catch (_) {}
    safeStorageRemove(STORAGE_KEYS.cloudToken);
  }
  safeStorageRemove(STORAGE_KEYS.localSession);
  currentUser = null;
  userPrograms = [];
  updateAccountUI();
  renderHomePrograms();
  closeAuthModal();
  showToast("Vous êtes déconnecté.", "info");
}

/* =========================================================================
   PROGRAMMES D'ENTRAÎNEMENT PERSONNALISÉS & SUIVI DE RÉGULARITÉ
   ========================================================================= */
function getTodayKey() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function getYesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function summarizeStepSettings(step) {
  const meta = WORKSHOP_META[step.mode] || { short: step.mode };
  const s = step.settings || {};
  const parts = [`${step.count || 3}× ${meta.short}`];
  if (s.keySelect && s.keySelect !== "random") {
    const k = typeof ALL_KEYS !== "undefined" ? ALL_KEYS.find(x => x.id === s.keySelect) : null;
    parts.push(s.keySelect === "atonal" ? "Atonal" : (k ? k.label : s.keySelect));
  }
  if (step.mode === "progression") {
    if (s.progSubmode === "voice") parts.push("Voix");
    if (s.progSource) {
      parts.push(s.progSource === "marches" ? "Marches" : s.progSource === "custom" ? "Répertoire" : `${s.progLength || 4} acc.`);
    }
  } else if (step.mode === "interval" && s.intervalSubmode) {
    parts.push(s.intervalSubmode === "voice" ? "Voix" : "Piano");
  } else if (step.mode === "sight_singing") {
    parts.push(s.sightRhythmMode === "imposed" ? `${s.sightMeter || "4/4"} · ${s.sightBpm || 72} BPM` : "Rythme libre");
  } else if (step.mode === "faults" && s.faultSubmode) {
    parts.push(s.faultSubmode === "chorale" ? "Choral" : s.faultSubmode === "chords" ? "Accords" : "Mélodie");
  }
  return parts.join(" · ");
}

function renderHomePrograms() {
  const guestNotice = document.getElementById("homeProgramsGuestNotice");
  const emptyBox = document.getElementById("homeProgramsEmpty");
  const grid = document.getElementById("homeProgramsGrid");
  if (!guestNotice || !emptyBox || !grid) return;

  if (!currentUser) {
    guestNotice.classList.remove("hidden");
    emptyBox.classList.add("hidden");
    grid.classList.add("hidden");
    return;
  }

  guestNotice.classList.add("hidden");
  if (!userPrograms.length) {
    emptyBox.classList.remove("hidden");
    grid.classList.add("hidden");
    return;
  }

  emptyBox.classList.add("hidden");
  grid.classList.remove("hidden");
  grid.innerHTML = "";

  const today = getTodayKey();
  const yesterday = getYesterdayKey();

  userPrograms.forEach(prog => {
    const totalEx = (prog.steps || []).reduce((acc, st) => acc + (Number(st.count) || 1), 0);
    const activeStreak = (prog.lastCompletedDate === today || prog.lastCompletedDate === yesterday)
      ? (prog.streak || 0)
      : 0;
    const lastScoreTxt = prog.lastScore
      ? `Dernière séance : ${prog.lastScore.ok}/${prog.lastScore.total}`
      : "Jamais encore lancé";
    const isArmedDel = pendingDeleteProgramId === prog.id;

    const card = document.createElement("div");
    card.className = "theme-card-alt rounded-2xl p-4 flex flex-col justify-between gap-3";
    card.innerHTML = `
      <div class="space-y-1.5">
        <div class="flex items-start justify-between gap-2">
          <h3 class="font-display text-base font-bold leading-snug">${escapeHtml(prog.name)}</h3>
          <span class="badge-accent px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0">🔥 ${activeStreak} j</span>
        </div>
        <p class="text-xs text-muted">${(prog.steps || []).length} étape(s) · ${totalEx} exercice(s)</p>
        <p class="text-[11px] text-muted">${escapeHtml(lastScoreTxt)}</p>
      </div>
      <div class="flex items-center justify-between gap-1.5 pt-1">
        <button type="button" data-run-prog="${escapeHtml(prog.id)}" class="btn-accent flex-1 py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer">
          ▶ Lancer
        </button>
        <button type="button" data-edit-prog="${escapeHtml(prog.id)}" title="Modifier" class="btn-soft py-2 px-2.5 rounded-xl text-xs font-semibold cursor-pointer">
          ✎
        </button>
        <button type="button" data-del-prog="${escapeHtml(prog.id)}" title="Supprimer" class="btn-soft py-2 px-2.5 rounded-xl text-xs font-semibold cursor-pointer ${isArmedDel ? "text-rose-600 border-rose-500" : ""}">
          ${isArmedDel ? "Confirmer ?" : "🗑"}
        </button>
      </div>
    `;
    grid.appendChild(card);
  });

  grid.querySelectorAll("[data-run-prog]").forEach(btn => {
    btn.addEventListener("click", () => startProgramSession(btn.dataset.runProg));
  });
  grid.querySelectorAll("[data-edit-prog]").forEach(btn => {
    btn.addEventListener("click", () => openProgramEditor(btn.dataset.editProg));
  });
  grid.querySelectorAll("[data-del-prog]").forEach(btn => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.delProg;
      if (pendingDeleteProgramId !== id) {
        pendingDeleteProgramId = id;
        renderHomePrograms();
        setTimeout(() => {
          if (pendingDeleteProgramId === id) {
            pendingDeleteProgramId = null;
            renderHomePrograms();
          }
        }, 4000);
        return;
      }
      pendingDeleteProgramId = null;
      userPrograms = userPrograms.filter(p => p.id !== id);
      savePrefs();
      renderHomePrograms();
      showToast("Programme supprimé.", "info");
    });
  });
}

function openProgramEditor(programId = null) {
  if (!currentUser) {
    showToast("Connectez-vous pour créer un programme.", "info");
    openAuthModal("register");
    return;
  }

  editingProgramId = programId;
  const existing = programId ? userPrograms.find(p => p.id === programId) : null;
  document.getElementById("programEditorTitle").textContent = existing ? "Modifier le programme" : "Nouveau programme";
  document.getElementById("programNameInput").value = existing ? existing.name : "";
  const errBox = document.getElementById("programEditorError");
  if (errBox) { errBox.textContent = ""; errBox.classList.add("hidden"); }

  if (existing && Array.isArray(existing.steps) && existing.steps.length) {
    editingProgramSteps = JSON.parse(JSON.stringify(existing.steps));
  } else {
    editingProgramSteps = [
      { mode: "single_chord", count: 3, settings: captureExerciseSettingsSnapshot("single_chord") }
    ];
  }

  renderProgramEditorSteps();
  document.getElementById("programEditorModal")?.classList.remove("hidden");
}

function closeProgramEditor() {
  document.getElementById("programEditorModal")?.classList.add("hidden");
  editingProgramId = null;
}

function renderProgramEditorSteps() {
  const list = document.getElementById("programStepsList");
  if (!list) return;
  list.innerHTML = "";

  const modeOptionsHtml = Object.entries(WORKSHOP_META)
    .map(([id, m]) => `<option value="${id}">${escapeHtml(m.label)}</option>`)
    .join("");

  editingProgramSteps.forEach((step, idx) => {
    const card = document.createElement("div");
    card.className = "theme-card-alt rounded-2xl p-3 space-y-2";
    card.innerHTML = `
      <div class="flex flex-wrap items-center gap-2">
        <span class="badge-accent w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0">${idx + 1}</span>
        <select data-step-mode="${idx}" class="input-theme flex-1 min-w-[160px] rounded-xl px-2.5 py-1.5 text-xs sm:text-sm font-semibold">
          ${modeOptionsHtml}
        </select>
        <label class="flex items-center gap-1 text-xs text-muted shrink-0">
          <span>Rép.</span>
          <input type="number" min="1" max="20" value="${Number(step.count) || 3}" data-step-count="${idx}" class="input-theme w-14 rounded-xl px-2 py-1.5 text-xs text-center font-mono font-semibold" />
        </label>
        <button type="button" data-step-cfg="${idx}" class="btn-soft px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer">⚙ Régler</button>
        <div class="flex items-center gap-1">
          <button type="button" data-step-up="${idx}" ${idx === 0 ? "disabled" : ""} class="btn-soft w-7 h-7 rounded-lg text-xs cursor-pointer disabled:opacity-35">↑</button>
          <button type="button" data-step-down="${idx}" ${idx === editingProgramSteps.length - 1 ? "disabled" : ""} class="btn-soft w-7 h-7 rounded-lg text-xs cursor-pointer disabled:opacity-35">↓</button>
          <button type="button" data-step-remove="${idx}" ${editingProgramSteps.length <= 1 ? "disabled" : ""} class="btn-soft w-7 h-7 rounded-lg text-xs cursor-pointer disabled:opacity-35">✕</button>
        </div>
      </div>
      <div class="text-[11px] text-muted pl-8">${escapeHtml(summarizeStepSettings(step))}</div>
    `;
    list.appendChild(card);
    const sel = card.querySelector(`[data-step-mode="${idx}"]`);
    if (sel) sel.value = step.mode;
  });

  list.querySelectorAll("[data-step-mode]").forEach(sel => {
    sel.addEventListener("change", () => {
      const idx = Number(sel.dataset.stepMode);
      const newMode = sel.value;
      editingProgramSteps[idx].mode = newMode;
      editingProgramSteps[idx].settings = captureExerciseSettingsSnapshot(newMode);
      renderProgramEditorSteps();
    });
  });

  list.querySelectorAll("[data-step-count]").forEach(inp => {
    inp.addEventListener("change", () => {
      const idx = Number(inp.dataset.stepCount);
      editingProgramSteps[idx].count = Math.min(20, Math.max(1, Number(inp.value) || 1));
      inp.value = String(editingProgramSteps[idx].count);
      renderProgramEditorSteps();
    });
  });

  list.querySelectorAll("[data-step-cfg]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.stepCfg);
      openExerciseDrawerForProgramStep(idx);
    });
  });

  list.querySelectorAll("[data-step-up]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.stepUp);
      if (idx <= 0) return;
      [editingProgramSteps[idx - 1], editingProgramSteps[idx]] = [editingProgramSteps[idx], editingProgramSteps[idx - 1]];
      renderProgramEditorSteps();
    });
  });

  list.querySelectorAll("[data-step-down]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.stepDown);
      if (idx >= editingProgramSteps.length - 1) return;
      [editingProgramSteps[idx], editingProgramSteps[idx + 1]] = [editingProgramSteps[idx + 1], editingProgramSteps[idx]];
      renderProgramEditorSteps();
    });
  });

  list.querySelectorAll("[data-step-remove]").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.stepRemove);
      if (editingProgramSteps.length <= 1) return;
      editingProgramSteps.splice(idx, 1);
      renderProgramEditorSteps();
    });
  });
}

function saveCurrentProgramFromEditor() {
  const name = (document.getElementById("programNameInput")?.value || "").trim();
  const errBox = document.getElementById("programEditorError");
  if (!name) {
    if (errBox) {
      errBox.textContent = "Veuillez donner un nom à votre programme.";
      errBox.classList.remove("hidden");
    }
    return;
  }
  if (!editingProgramSteps.length) {
    if (errBox) {
      errBox.textContent = "Ajoutez au moins une étape.";
      errBox.classList.remove("hidden");
    }
    return;
  }

  if (editingProgramId) {
    const idx = userPrograms.findIndex(p => p.id === editingProgramId);
    if (idx >= 0) {
      userPrograms[idx] = {
        ...userPrograms[idx],
        name,
        steps: JSON.parse(JSON.stringify(editingProgramSteps))
      };
    }
  } else {
    userPrograms.push({
      id: `prog_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      name,
      steps: JSON.parse(JSON.stringify(editingProgramSteps)),
      streak: 0,
      lastCompletedDate: null,
      lastScore: null
    });
  }

  savePrefs();
  renderHomePrograms();
  closeProgramEditor();
  showToast("Programme enregistré.", "ok");
}

function updateProgramSessionPill() {
  const pill = document.getElementById("programSessionPill");
  const label = document.getElementById("programSessionLabel");
  const exitBtn = document.getElementById("exitProgramSessionBtn");
  if (!pill || !label) return;

  if (!activeProgramSession) {
    pill.classList.add("hidden");
    pill.classList.remove("inline-flex");
    return;
  }
  const s = activeProgramSession;
  const step = s.program.steps[s.stepIndex];
  const stepDone = Math.min(step ? step.count : 0, s.stepDone + 1);
  label.textContent = `${s.program.name} · Étape ${s.stepIndex + 1}/${s.program.steps.length} (${stepDone}/${step ? step.count : 0})`;
  pill.classList.remove("hidden");
  pill.classList.add("inline-flex");
  if (exitBtn) exitBtn.textContent = exitProgramArmed ? "Quitter ?" : "Quitter";
}

function startProgramSession(programId) {
  const prog = userPrograms.find(p => p.id === programId);
  if (!prog || !prog.steps || !prog.steps.length) return;

  exitProgramArmed = false;
  activeProgramSession = {
    programId: prog.id,
    program: JSON.parse(JSON.stringify(prog)),
    stepIndex: 0,
    stepDone: 0,
    startedAt: Date.now(),
    stepResults: prog.steps.map(st => ({ mode: st.mode, target: st.count, ok: 0, total: 0 })),
    waitingTransition: false
  };
  launchCurrentProgramStep();
}

function launchCurrentProgramStep() {
  if (!activeProgramSession) return;
  const step = activeProgramSession.program.steps[activeProgramSession.stepIndex];
  if (!step) {
    finishProgramSession();
    return;
  }
  activeProgramSession.waitingTransition = false;
  applyExerciseSettingsSnapshot(step.settings);
  snapshotScoresForTrack();
  updateProgramSessionPill();
  switchView(step.mode);
}

function snapshotScoresForTrack() {
  lastScoreTrack = {};
  for (const k of Object.keys(scores)) {
    lastScoreTrack[k] = { ok: scores[k].ok, total: scores[k].total };
  }
}

function handleProgramProgressTick(mode) {
  if (!activeProgramSession || activeProgramSession.waitingTransition) return;
  const step = activeProgramSession.program.steps[activeProgramSession.stepIndex];
  if (!step || step.mode !== mode) return;

  const prev = lastScoreTrack[mode] || { ok: 0, total: 0 };
  const dTotal = scores[mode].total - prev.total;
  const dOk = scores[mode].ok - prev.ok;
  if (dTotal <= 0) return;

  lastScoreTrack[mode] = { ok: scores[mode].ok, total: scores[mode].total };
  const res = activeProgramSession.stepResults[activeProgramSession.stepIndex];
  res.total += dTotal;
  res.ok += Math.max(0, dOk);
  activeProgramSession.stepDone += dTotal;
  updateProgramSessionPill();

  if (activeProgramSession.stepDone >= step.count) {
    clearAllTimers();
    activeProgramSession.waitingTransition = true;
    const isLast = activeProgramSession.stepIndex >= activeProgramSession.program.steps.length - 1;
    setTimeout(() => {
      if (!activeProgramSession) return;
      if (isLast) finishProgramSession();
      else showProgramTransitionModal();
    }, 950);
  }
}

function showProgramTransitionModal() {
  if (!activeProgramSession) return;
  const prevStep = activeProgramSession.program.steps[activeProgramSession.stepIndex];
  const nextStep = activeProgramSession.program.steps[activeProgramSession.stepIndex + 1];
  const prevRes = activeProgramSession.stepResults[activeProgramSession.stepIndex];
  const prevMeta = WORKSHOP_META[prevStep.mode] || { label: prevStep.mode };
  const nextMeta = WORKSHOP_META[nextStep.mode] || { label: nextStep.mode };

  document.getElementById("progTransCompletedText").textContent =
    `Étape ${activeProgramSession.stepIndex + 1} terminée : ${prevMeta.label} (${prevRes.ok}/${prevRes.total})`;
  document.getElementById("progTransNextTitle").textContent = `Suivante : ${nextMeta.label}`;
  document.getElementById("progTransNextMeta").textContent = summarizeStepSettings(nextStep);
  document.getElementById("programTransitionModal")?.classList.remove("hidden");
}

function finishProgramSession() {
  if (!activeProgramSession) return;
  const sess = activeProgramSession;
  const elapsedMin = Math.max(1, Math.round((Date.now() - sess.startedAt) / 60000));
  const totalOk = sess.stepResults.reduce((a, r) => a + r.ok, 0);
  const totalEx = sess.stepResults.reduce((a, r) => a + r.total, 0);

  const progRef = userPrograms.find(p => p.id === sess.programId);
  let streakVal = 1;
  let streakSub = "Première séance complétée";
  if (progRef) {
    const today = getTodayKey();
    const yesterday = getYesterdayKey();
    if (progRef.lastCompletedDate === today) {
      streakVal = progRef.streak || 1;
      streakSub = "Déjà validé aujourd'hui";
    } else if (progRef.lastCompletedDate === yesterday) {
      streakVal = (progRef.streak || 0) + 1;
      streakSub = "Série prolongée !";
    } else {
      streakVal = 1;
      streakSub = "Nouvelle série démarrée";
    }
    progRef.streak = streakVal;
    progRef.lastCompletedDate = today;
    progRef.lastScore = { ok: totalOk, total: totalEx };
    savePrefs();
    renderHomePrograms();
  }

  document.getElementById("progSumTitle").textContent = sess.program.name;
  document.getElementById("progSumGlobalScore").textContent = `${totalOk} / ${totalEx}`;
  document.getElementById("progSumDuration").textContent = `${elapsedMin} min`;
  document.getElementById("progSumStreak").textContent = `🔥 ${streakVal} j`;
  document.getElementById("progSumStreakSub").textContent = streakSub;

  const list = document.getElementById("progSumStepsList");
  if (list) {
    list.innerHTML = "";
    sess.stepResults.forEach((r, idx) => {
      const m = WORKSHOP_META[r.mode] || { label: r.mode };
      const row = document.createElement("div");
      row.className = "theme-card-alt rounded-xl px-3 py-2 flex items-center justify-between gap-2";
      row.innerHTML = `<span>${idx + 1}. ${escapeHtml(m.label)}</span><span class="font-mono font-semibold">${r.ok} / ${r.total}</span>`;
      list.appendChild(row);
    });
  }

  const finishedId = sess.programId;
  activeProgramSession = null;
  updateProgramSessionPill();
  const modal = document.getElementById("programSummaryModal");
  if (modal) {
    modal.dataset.lastProgramId = finishedId;
    modal.classList.remove("hidden");
  }
}

function exitProgramSession(returnHome = true) {
  clearAllTimers();
  abortCaptureFlag = true;
  exitProgramArmed = false;
  activeProgramSession = null;
  document.getElementById("programTransitionModal")?.classList.add("hidden");
  document.getElementById("programSummaryModal")?.classList.add("hidden");
  updateProgramSessionPill();
  if (returnHome) switchView("home");
}

/* =========================================================================
   CATALOGUE VISUEL SUR PORTÉE (RÉPERTOIRE + MARCHES HARMONIQUES)
   ========================================================================= */
function getModalFilteredCatalog() {
  const q = (document.getElementById("repSearchInput")?.value || "").trim().toLowerCase();
  const comp = document.getElementById("repModalComposer")?.value || "ALL";
  const style = document.getElementById("repModalStyle")?.value || "ALL";
  const mode = document.getElementById("repModalMode")?.value || "ALL";

  return getAllCatalogProgressions().filter(p => {
    if (comp !== "ALL" && p.composer !== comp) return false;
    if (style !== "ALL" && p.style !== style) return false;
    if (mode !== "ALL" && p.mode !== mode) return false;
    if (repModalOnlySelected && !isProgChecked(p)) return false;
    if (q) {
      const hay = `${p.title} ${p.composer} ${p.work} ${p.style} ${p.location}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updateRepertoireModalCounters(filteredCount) {
  const all = getAllCatalogProgressions();
  const checkedTotal = all.filter(p => isProgChecked(p)).length;
  const badge = document.getElementById("repModalCountBadge");
  const info = document.getElementById("repModalFilteredInfo");
  const footer = document.getElementById("repModalFooterSummary");
  if (badge) badge.textContent = `${checkedTotal} / ${all.length}`;
  if (info) info.textContent = `${filteredCount} affichée(s)`;
  if (footer) footer.textContent = `${selectedRepertoireIds.size} répertoire · ${selectedMarcheIds.size} marche(s) sélectionnée(s)`;
}

function renderCatalogPreviewIntoSvg(svg, prog) {
  if (!svg || !prog || typeof renderStaffIntoSvg !== "function") return;
  const refKey = prog.refKeyObj || activeKeyObj;
  const columns = prog.voicings.map((midis, idx) => {
    const info = identifyChordFromMidis(midis, refKey);
    return {
      midis,
      pcSpelling: (prog.spellings && prog.spellings[idx]) || info.pcSpelling,
      topTitle: info.chordName,
      subTitle: info.inversionName,
      noteColor: "#0f172a",
      titleColor: "#0f172a",
      drawStems: true,
      drawBarline: idx > 0
    };
  });
  renderStaffIntoSvg(svg, {
    columns,
    singleClef: null,
    keySigFifths: 0,
    keyObj: { ...refKey, fifths: 0 },
    trackCourtesyAccidentals: true,
    maxWidth: 820
  });
  svg.dataset.rendered = "1";
}

function renderRepertoireModalList() {
  const listEl = document.getElementById("repModalList");
  if (!listEl) return;
  if (repStaffObserver) {
    repStaffObserver.disconnect();
    repStaffObserver = null;
  }

  const items = getModalFilteredCatalog();
  updateRepertoireModalCounters(items.length);
  listEl.innerHTML = "";

  if (!items.length) {
    listEl.innerHTML = `<div class="theme-card-alt rounded-2xl p-6 text-center text-sm text-muted">Aucune progression ne correspond à vos filtres.</div>`;
    return;
  }

  const supportsIO = typeof IntersectionObserver !== "undefined";
  if (supportsIO) {
    repStaffObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const svg = entry.target;
          if (svg.dataset.rendered !== "1") {
            const prog = getAllCatalogProgressions().find(p => p.id === svg.dataset.progId);
            if (prog) renderCatalogPreviewIntoSvg(svg, prog);
          }
          repStaffObserver.unobserve(svg);
        }
      });
    }, { root: listEl, rootMargin: "220px 0px" });
  }

  items.forEach(prog => {
    const checked = isProgChecked(prog);
    const isMarch = prog.category === "march";
    const card = document.createElement("div");
    card.className = "theme-card-alt rounded-2xl p-3 sm:p-4 space-y-2.5";
    card.innerHTML = `
      <div class="flex flex-wrap items-start justify-between gap-2">
        <label class="flex items-start gap-2.5 cursor-pointer flex-1 min-w-[220px]">
          <input type="checkbox" data-rep-check="${escapeHtml(prog.id)}" ${checked ? "checked" : ""} class="mt-1 shrink-0" />
          <div class="min-w-0">
            <div class="font-semibold text-xs sm:text-sm leading-snug">${escapeHtml(prog.title)}</div>
            <div class="text-[11px] text-muted mt-0.5">
              <strong>${escapeHtml(prog.composer)}</strong> · ${escapeHtml(prog.work)} · ${escapeHtml(prog.style)} · ${escapeHtml(prog.refKeyObj ? prog.refKeyObj.label : prog.mode)} (${prog.voicings.length} acc.)
            </div>
            ${prog.location ? `<div class="text-[11px] text-muted mt-0.5 italic">${escapeHtml(prog.location)}</div>` : ""}
          </div>
        </label>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" data-rep-play="${escapeHtml(prog.id)}" class="btn-soft px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer">▶ Écouter</button>
          <button type="button" data-rep-launch="${escapeHtml(prog.id)}" class="btn-accent px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer">${isMarch ? "Travailler" : "Lancer"}</button>
        </div>
      </div>
      <div class="staff-container rounded-xl p-1.5 overflow-hidden">
        <svg data-prog-id="${escapeHtml(prog.id)}" viewBox="0 0 820 260" class="w-full h-auto block"></svg>
      </div>
    `;
    listEl.appendChild(card);

    const svg = card.querySelector("svg");
    if (repStaffObserver) repStaffObserver.observe(svg);
    else renderCatalogPreviewIntoSvg(svg, prog);
  });

  listEl.querySelectorAll("[data-rep-check]").forEach(cb => {
    cb.addEventListener("change", () => {
      const prog = getAllCatalogProgressions().find(p => p.id === cb.dataset.repCheck);
      setProgChecked(prog, cb.checked);
      savePrefs();
      updateRepertoireCountIndicators();
      updateRepertoireModalCounters(items.length);
    });
  });

  listEl.querySelectorAll("[data-rep-play]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const prog = getAllCatalogProgressions().find(p => p.id === btn.dataset.repPlay);
      if (!prog) return;
      const ok = await ensureAudioContext();
      if (!ok) return;
      const now = audioCtx.currentTime + 0.05;
      prog.voicings.forEach((notes, idx) => {
        playPianoChordVoiced(notes, now + idx * 1.25, 1.15);
      });
    });
  });

  listEl.querySelectorAll("[data-rep-launch]").forEach(btn => {
    btn.addEventListener("click", () => {
      const prog = getAllCatalogProgressions().find(p => p.id === btn.dataset.repLaunch);
      if (!prog) return;
      const targetSrc = prog.category === "march" ? "marches" : "custom";
      const srcEl = document.getElementById("progSourceSelect");
      if (srcEl) srcEl.value = targetSrc;
      syncProgSourceUI(targetSrc);
      savePrefs();
      closeRepertoireModal();
      closeExerciseDrawer();
      switchView("progression", prog);
    });
  });
}

function openRepertoireModal() {
  populateProgFilters();
  renderRepertoireModalList();
  document.getElementById("repertoireModal")?.classList.remove("hidden");
}

function closeRepertoireModal() {
  if (repStaffObserver) {
    repStaffObserver.disconnect();
    repStaffObserver = null;
  }
  document.getElementById("repertoireModal")?.classList.add("hidden");
}

/* =========================================================================
   TIROIRS LATÉRAUX (PARAMÈTRES EXERCICE & APPARENCE/AUDIO)
   ========================================================================= */
function openDrawerPair(drawerId, backdropId) {
  const drawer = document.getElementById(drawerId);
  const backdrop = document.getElementById(backdropId);
  if (!drawer || !backdrop) return;
  backdrop.classList.remove("hidden");
  requestAnimationFrame(() => {
    backdrop.classList.remove("opacity-0");
    drawer.classList.remove("translate-x-full");
  });
}

function closeDrawerPair(drawerId, backdropId) {
  const drawer = document.getElementById(drawerId);
  const backdrop = document.getElementById(backdropId);
  if (!drawer || !backdrop) return;
  drawer.classList.add("translate-x-full");
  backdrop.classList.add("opacity-0");
  setTimeout(() => backdrop.classList.add("hidden"), 220);
}

function showExerciseSettingsPane(mode) {
  document.querySelectorAll(".ex-settings-pane").forEach(p => p.classList.add("hidden"));
  const pane = document.getElementById(`settings-${mode}`);
  if (pane) pane.classList.remove("hidden");
  const titleEl = document.getElementById("exerciseDrawerTitle");
  if (titleEl) {
    const meta = WORKSHOP_META[mode];
    titleEl.textContent = meta ? `Paramètres — ${meta.short}` : "Paramètres";
  }
}

function openExerciseDrawer() {
  drawerProgramStepIndex = null;
  drawerSavedSnapshot = null;
  showExerciseSettingsPane(currentView === "home" ? "single_chord" : currentView);
  const applyBtn = document.getElementById("applyExerciseSettingsBtn");
  if (applyBtn) applyBtn.textContent = "Appliquer et lancer un nouvel exercice";
  openDrawerPair("exerciseDrawer", "exerciseDrawerBackdrop");
}

function openExerciseDrawerForProgramStep(stepIndex) {
  const step = editingProgramSteps[stepIndex];
  if (!step) return;
  drawerProgramStepIndex = stepIndex;
  drawerSavedSnapshot = captureExerciseSettingsSnapshot(step.mode);
  applyExerciseSettingsSnapshot(step.settings);
  showExerciseSettingsPane(step.mode);
  const applyBtn = document.getElementById("applyExerciseSettingsBtn");
  if (applyBtn) applyBtn.textContent = `Enregistrer dans l'étape #${stepIndex + 1}`;
  openDrawerPair("exerciseDrawer", "exerciseDrawerBackdrop");
}

function closeExerciseDrawer(restoreIfProgramStep = true) {
  if (restoreIfProgramStep && drawerProgramStepIndex !== null && drawerSavedSnapshot) {
    applyExerciseSettingsSnapshot(drawerSavedSnapshot);
  }
  drawerProgramStepIndex = null;
  drawerSavedSnapshot = null;
  closeDrawerPair("exerciseDrawer", "exerciseDrawerBackdrop");
}

function openGlobalDrawer() {
  updateAudioSlidersUI();
  openDrawerPair("globalDrawer", "globalDrawerBackdrop");
}

function closeGlobalDrawer() {
  closeDrawerPair("globalDrawer", "globalDrawerBackdrop");
}

function syncMelodyVoiceModeUI() {
  const mode = document.getElementById("melodyVoiceModeSelect")?.value || "1";
  document.getElementById("melody1VOptions")?.classList.toggle("hidden", mode === "2");
  document.getElementById("melody2VOptions")?.classList.toggle("hidden", mode !== "2");
}

function syncSightRhythmUI() {
  const mode = document.getElementById("sightRhythmModeSelect")?.value || "free";
  document.getElementById("sightRhythmDrawerOptions")?.classList.toggle("hidden", mode !== "imposed");
}

/* =========================================================================
   NAVIGATION, CYCLE D'EXERCICE, FAUTES & PANNEAU INFO (?)
   ========================================================================= */
function updateProgInfoButtonAndPanel() {
  const btn = document.getElementById("btnProgInfo");
  const panel = document.getElementById("progInfoPanel");
  if (!btn || !panel) return;
  panel.classList.add("hidden");
  const hasInfo = currentView === "progression" && Boolean(currentRepertoireProg);
  btn.classList.toggle("hidden", !hasInfo);
}

function toggleProgInfoPanel() {
  const panel = document.getElementById("progInfoPanel");
  const content = document.getElementById("progInfoContent");
  if (!panel || !content || !currentRepertoireProg) return;

  if (!panel.classList.contains("hidden")) {
    panel.classList.add("hidden");
    return;
  }

  const p = currentRepertoireProg;
  const isMarch = p.category === "march";
  const imslpQuery = encodeURIComponent(`${p.composer} ${p.work}`);
  const imslpLink = !isMarch
    ? ` · <a href="https://imslp.org/wiki/Special:Search?search=${imslpQuery}" target="_blank" rel="noopener noreferrer" class="underline font-semibold" style="color: var(--accent);">Partition sur IMSLP ↗</a>`
    : "";

  content.innerHTML = `
    <div class="font-semibold">${escapeHtml(p.title)}</div>
    <div class="text-muted text-[11px] sm:text-xs">
      <strong>${escapeHtml(p.composer)}</strong> — ${escapeHtml(p.work)} (${escapeHtml(p.style)} · ton original : ${escapeHtml(p.refKeyObj ? p.refKeyObj.label : p.mode)})${imslpLink}
    </div>
    ${p.location ? `<div class="text-[11px] sm:text-xs pt-0.5">${escapeHtml(p.location)}</div>` : ""}
  `;
  panel.classList.remove("hidden");
}

function updateExerciseHeader() {
  const keyPill = document.getElementById("exKeyPill");
  const scoreBadge = document.getElementById("exScoreBadge");
  const isHome = currentView === "home";

  if (keyPill) {
    keyPill.classList.toggle("hidden", isHome);
    if (!isHome && activeKeyObj) keyPill.textContent = activeKeyObj.label;
  }
  if (scoreBadge) {
    scoreBadge.classList.toggle("hidden", isHome);
    if (!isHome && scores[currentView]) {
      scoreBadge.textContent = `${scores[currentView].ok} / ${scores[currentView].total}`;
    }
  }

  if (!isHome && scores[currentView]) {
    if (currentUser) savePrefs();
    handleProgramProgressTick(currentView);
  }
}

function syncExerciseButtons() {
  const isFaults = currentView === "faults";
  const isRhythmicSight = currentView === "sight_singing" && sightTask && sightTask.rhythmMode === "imposed";
  const isVoiceProg = currentView === "progression" && progSubmode === "voice";
  const isVocalMode =
    currentView === "sight_singing" ||
    currentView === "chord_arpeggio" ||
    (currentView === "interval" && intervalSubmode === "voice") ||
    isVoiceProg;

  const vocalBox = document.getElementById("vocalLiveBox");
  const beatBar = document.getElementById("sightBeatBar");
  if (vocalBox) vocalBox.classList.toggle("hidden", !isVocalMode);
  if (beatBar) beatBar.classList.toggle("hidden", !isRhythmicSight);

  const btnReplay = document.getElementById("btnReplayEx");
  const btnNew = document.getElementById("btnNewEx");
  const btnCapture = document.getElementById("btnCaptureEx");
  const btnSkip = document.getElementById("btnSkipEx");
  const btnValFaults = document.getElementById("btnValidateFaults");
  const btnPlayCorr = document.getElementById("btnPlayCorrectFaults");
  const btnPlayFaulty = document.getElementById("btnPlayFaultyAgain");

  if (btnCapture) btnCapture.classList.toggle("hidden", isFaults);
  if (btnSkip) btnSkip.classList.toggle("hidden", isFaults);
  if (btnValFaults) btnValFaults.classList.toggle("hidden", !isFaults || (faultTask && faultTask.validated));
  if (btnPlayCorr) btnPlayCorr.classList.toggle("hidden", !isFaults || !(faultTask && faultTask.validated));
  if (btnPlayFaulty) btnPlayFaulty.classList.toggle("hidden", !isFaults || !(faultTask && faultTask.validated));

  const busy = isPlayingAudio || isCalibrating;
  if (btnReplay) {
    btnReplay.disabled = busy;
    if (isRhythmicSight) {
      btnReplay.textContent = "♪ Note de départ";
    } else if (isVoiceProg) {
      btnReplay.textContent = progStep >= progTasks.length ? "↻ Écouter la progression" : "♪ Note de départ";
    } else {
      btnReplay.textContent = "↻ Réécouter";
    }
  }
  if (btnNew) btnNew.disabled = busy;
  if (btnCapture) {
    btnCapture.disabled = busy || isCapturingLoop || !isMicReady || (!hasPendingWork() && !isRhythmicSight);
    btnCapture.textContent = isRhythmicSight
      ? (sightTask && sightTask.status === "ok" ? "↻ Relancer le décompte" : "▶ Lancer le décompte")
      : (isCapturingLoop ? "🎤 Écoute..." : "🎤 Écouter");
  }
  if (btnSkip) btnSkip.disabled = busy || !hasPendingWork();
  if (btnValFaults) btnValFaults.disabled = busy || !faultTask || faultTask.validated;
  if (btnPlayCorr) btnPlayCorr.disabled = busy;
  if (btnPlayFaulty) btnPlayFaulty.disabled = busy;
}

function switchView(viewId, forcedProg = null) {
  clearAllTimers();
  abortCaptureFlag = true;
  playbackSessionToken += 1;
  isPlayingAudio = false;
  isPlaybackLocked = false;
  isCapturingLoop = false;

  currentView = WORKSHOP_META[viewId] ? viewId : "home";
  const isHome = currentView === "home";

  document.body.classList.toggle("exercise-mode", !isHome);
  document.getElementById("view-home")?.classList.toggle("hidden", !isHome);
  document.getElementById("view-exercise")?.classList.toggle("hidden", isHome);

  document.getElementById("navBrandText")?.classList.toggle("hidden", !isHome);
  const quickNav = document.getElementById("quickNavSelect");
  if (quickNav) {
    quickNav.classList.toggle("hidden", isHome);
    quickNav.value = currentView;
  }
  document.getElementById("openExerciseDrawerBtn")?.classList.toggle("hidden", isHome);
  const listenPill = document.getElementById("listenStatePill");
  if (listenPill) {
    listenPill.classList.toggle("hidden", isHome);
    listenPill.classList.toggle("flex", !isHome);
  }

  if (isHome) {
    releaseScreenWakeLock();
    updateExerciseHeader();
    renderHomePrograms();
    return;
  }

  acquireScreenWakeLock();
  if (WORKSHOP_META[currentView].usesMic && !isMicReady && !isMicActivating) {
    activateMicrophone(true);
  }

  startNewExercise(forcedProg);
}

function startNewExercise(forcedProg = null) {
  clearAllTimers();
  abortCaptureFlag = true;
  playbackSessionToken += 1;
  isPlayingAudio = false;
  isPlaybackLocked = false;
  isCapturingLoop = false;

  const faultExp = document.getElementById("faultExplanations");
  if (faultExp) {
    faultExp.innerHTML = "";
    faultExp.classList.add("hidden");
  }

  if (currentView === "single_chord") generateSingleChordExercise();
  else if (currentView === "progression") generateProgressionExercise(forcedProg);
  else if (currentView === "melody") generateMelodyExercise();
  else if (currentView === "interval") generateIntervalExercise();
  else if (currentView === "sight_singing") generateSightSingingExercise();
  else if (currentView === "faults") generateFaultExercise();
  else if (currentView === "chord_arpeggio") generateChordArpeggioExercise();

  updateProgInfoButtonAndPanel();
  updateExerciseHeader();
  renderMainStaff();
  syncExerciseButtons();

  playExerciseAudio(false, false);
}

function skipCurrentExercise() {
  clearAllTimers();
  abortCaptureFlag = true;
  isCapturingLoop = false;
  setListenState("idle", "Prêt");

  if (currentView === "single_chord" && singleChordTask && singleChordTask.status === "pending") {
    singleChordTask.status = "err";
    singleChordTask.validatedNotes = [...singleChordTask.notes];
    scores.single_chord.total += 1;
    setFeedback(`Solution : <strong>${escapeHtml(singleChordTask.chordName)}</strong> (${escapeHtml(singleChordTask.inversionName)}).`, "info");
  } else if (currentView === "progression" && progStep < progTasks.length) {
    const ch = progTasks[progStep];
    ch.status = "err";
    ch.validatedNotes = [...ch.notes];
    ch.lastAttempt = null;
    if (Array.isArray(ch.singOrder)) ch.voiceIdx = ch.singOrder.length;
    progStep += 1;
    if (progStep >= progTasks.length) {
      scores.progression.total += 1;
      setFeedback(
        progSubmode === "voice"
          ? `Progression passée (${escapeHtml(progMetaLabel)}). Vous pouvez maintenant cliquer sur <strong>↻ Écouter la progression</strong>.`
          : `Progression révélée (${escapeHtml(progMetaLabel)}).`,
        "info"
      );
    } else {
      setFeedback(`Accord #${progStep} passé : <strong>${escapeHtml(ch.chordName)}</strong> (${escapeHtml(ch.inversionName)}). Passez à l'accord #${progStep + 1}.`, "info");
    }
  } else if (currentView === "melody" && melodyTask && melodyTask.status === "pending") {
    melodyTask.validatedMask = melodyTask.validatedMask.map(() => true);
    melodyTask.status = "err";
    scores.melody.total += 1;
    setFeedback("Dictée révélée sur la partition.", "info");
  } else if (currentView === "interval" && intervalTask && intervalTask.status === "pending") {
    intervalTask.status = "err";
    scores.interval.total += 1;
    setFeedback(`Solution : <strong>${escapeHtml(intervalTask.intervalObj.name)} (${escapeHtml(intervalTask.intervalObj.short)})</strong> : ${escapeHtml(intervalTask.note1Name)} → ${escapeHtml(intervalTask.note2Name)}.`, "info");
  } else if (currentView === "sight_singing" && sightTask && sightTask.status === "pending") {
    sightTask.status = "err";
    sightTask.validatedMask = sightTask.validatedMask.map(() => true);
    scores.sight_singing.total += 1;
    setFeedback("Déchiffrage passé. Cliquez sur <strong>Nouveau</strong> pour un autre extrait.", "info");
  } else if (currentView === "chord_arpeggio" && arpTask && arpTask.status === "pending") {
    arpTask.status = "err";
    scores.chord_arpeggio.total += 1;
    setFeedback(`Solution : <strong>${escapeHtml(arpTask.chordName)}</strong> (${escapeHtml(arpTask.inversionName)}) : ${arpTask.singOrder.map(m => midiToName(m)).join(" → ")}.`, "info");
  }

  renderMainStaff();
  updateExerciseHeader();
  syncExerciseButtons();
}

function validateFaults() {
  if (!faultTask || faultTask.validated) return;
  faultTask.validated = true;

  let hits = 0;
  let falsePos = 0;
  faultTask.userSelected.forEach(idx => {
    if (faultTask.faultIndices.has(idx)) hits += 1;
    else falsePos += 1;
  });
  const totalFaults = faultTask.faultIndices.size;
  const perfect = hits === totalFaults && falsePos === 0;

  scores.faults.total += 1;
  if (perfect) scores.faults.ok += 1;

  setFeedback(
    perfect
      ? `Bravo ! Toutes les fautes (${totalFaults}/${totalFaults}) ont été repérées sans erreur.`
      : `Résultat : <strong>${hits}/${totalFaults}</strong> faute(s) trouvée(s)${falsePos ? `, ${falsePos} fausse(s) alerte(s)` : ""}.`,
    perfect ? "ok" : "warn"
  );

  const exp = document.getElementById("faultExplanations");
  if (exp) {
    exp.innerHTML = faultTask.faultDetails
      .map(d => `<div class="text-muted">• ${escapeHtml(d.text)}</div>`)
      .join("");
    exp.classList.remove("hidden");
  }

  renderMainStaff();
  updateExerciseHeader();
  syncExerciseButtons();
}

/* =========================================================================
   OBSERVATEURS VISUELS (ACCORDEUR VOCAL & HALO D'ÉCOUTE)
   ========================================================================= */
function observeListenStateForHalo() {
  const pill = document.getElementById("listenStatePill");
  const textEl = document.getElementById("listenStateText");
  if (!pill || !textEl || typeof MutationObserver === "undefined") return;
  const obs = new MutationObserver(() => {
    const txt = (textEl.textContent || "").toLowerCase();
    const isListening = txt.includes("écoute") || txt.includes("chantez") || txt.includes("note ");
    pill.style.borderColor = isListening ? "var(--accent)" : "";
  });
  obs.observe(textEl, { childList: true, characterData: true, subtree: true });
}

function observeVocalCentsForTuner() {
  const centsEl = document.getElementById("vocalCentsReadout");
  const needle = document.getElementById("vocalTunerNeedle");
  if (!centsEl || !needle || typeof MutationObserver === "undefined") return;
  const obs = new MutationObserver(() => {
    const m = (centsEl.textContent || "").match(/([+-]?\d+)/);
    if (!m) {
      needle.style.left = "50%";
      needle.className = "absolute top-0.5 bottom-0.5 left-1/2 -translate-x-1/2 w-2 rounded-full bg-slate-400 transition-[left,background-color] duration-75";
      return;
    }
    const c = Math.max(-50, Math.min(50, Number(m[1])));
    const pct = 50 + (c / 50) * 44;
    const absC = Math.abs(c);
    const col = absC <= 18 ? "bg-emerald-500" : absC <= 35 ? "bg-amber-500" : "bg-rose-500";
    needle.style.left = `${pct}%`;
    needle.className = `absolute top-0.5 bottom-0.5 -translate-x-1/2 w-2 rounded-full ${col} transition-[left,background-color] duration-75`;
  });
  obs.observe(centsEl, { childList: true, characterData: true, subtree: true });
}

/* =========================================================================
   BRANCHEMENT DES ÉVÉNEMENTS DE L'INTERFACE
   ========================================================================= */
function wireEvents() {
  // Navigation accueil & ateliers
  document.getElementById("navHomeBtn")?.addEventListener("click", () => {
    if (activeProgramSession) {
      exitProgramSession(true);
    } else {
      switchView("home");
    }
  });

  document.querySelectorAll("[data-goto]").forEach(btn => {
    btn.addEventListener("click", () => switchView(btn.dataset.goto));
  });

  document.getElementById("quickNavSelect")?.addEventListener("change", e => {
    if (activeProgramSession) exitProgramSession(false);
    switchView(e.target.value);
  });

  document.getElementById("homeOpenCatalogBtn")?.addEventListener("click", openRepertoireModal);
  document.getElementById("btnOpenRepBrowserFromDrawer")?.addEventListener("click", openRepertoireModal);

  // Micro & tiroirs
  document.getElementById("navMicBtn")?.addEventListener("click", () => {
    if (!isMicReady) activateMicrophone(false);
    else openGlobalDrawer();
  });
  document.getElementById("openExerciseDrawerBtn")?.addEventListener("click", openExerciseDrawer);
  document.getElementById("closeExerciseDrawerBtn")?.addEventListener("click", () => closeExerciseDrawer(true));
  document.getElementById("exerciseDrawerBackdrop")?.addEventListener("click", () => closeExerciseDrawer(true));

  document.getElementById("openGlobalDrawerBtn")?.addEventListener("click", openGlobalDrawer);
  document.getElementById("closeGlobalDrawerBtn")?.addEventListener("click", closeGlobalDrawer);
  document.getElementById("globalDrawerBackdrop")?.addEventListener("click", closeGlobalDrawer);

  // Barre de transport d'exercice
  document.getElementById("btnReplayEx")?.addEventListener("click", () => {
    playExerciseAudio(currentView === "progression" && progStep > 0 && progStep < progTasks.length, false);
  });
  document.getElementById("btnNewEx")?.addEventListener("click", () => startNewExercise());
  document.getElementById("btnCaptureEx")?.addEventListener("click", () => startExerciseCapture(false));
  document.getElementById("btnSkipEx")?.addEventListener("click", skipCurrentExercise);
  document.getElementById("btnValidateFaults")?.addEventListener("click", validateFaults);
  document.getElementById("btnPlayCorrectFaults")?.addEventListener("click", () => playExerciseAudio(false, true));
  document.getElementById("btnPlayFaultyAgain")?.addEventListener("click", () => playExerciseAudio(false, false));

  // Panneau info extrait (?)
  document.getElementById("btnProgInfo")?.addEventListener("click", toggleProgInfoPanel);
  document.getElementById("closeProgInfoBtn")?.addEventListener("click", () => {
    document.getElementById("progInfoPanel")?.classList.add("hidden");
  });

  // Bouton Appliquer dans le tiroir Paramètres
  document.getElementById("applyExerciseSettingsBtn")?.addEventListener("click", () => {
    if (drawerProgramStepIndex !== null) {
      const step = editingProgramSteps[drawerProgramStepIndex];
      if (step) {
        step.settings = captureExerciseSettingsSnapshot(step.mode);
        renderProgramEditorSteps();
      }
      closeExerciseDrawer(true);
      showToast("Réglages enregistrés dans l'étape.", "ok");
      return;
    }

    intervalSubmode = document.getElementById("intervalSubmodeSelect")?.value === "voice" ? "voice" : "piano";
    progSubmode = document.getElementById("progSubmodeSelect")?.value === "voice" ? "voice" : "piano";
    sightWithLyrics = Boolean(document.getElementById("sightWithLyricsToggle")?.checked);
    savePrefs();
    closeExerciseDrawer(false);
    if (currentView !== "home") startNewExercise();
  });

  // Contrôles dynamiques du tiroir Paramètres
  document.getElementById("progSubmodeSelect")?.addEventListener("change", e => {
    syncProgSubmodeUI(e.target.value);
    savePrefs();
  });
  document.getElementById("progVoiceOrderSelect")?.addEventListener("change", savePrefs);
  document.getElementById("progSourceSelect")?.addEventListener("change", e => {
    syncProgSourceUI(e.target.value);
    savePrefs();
  });
  ["progFilterComposer", "progFilterStyle", "progFilterWork"].forEach(id => {
    document.getElementById(id)?.addEventListener("change", updateRepertoireCountIndicators);
  });
  document.getElementById("melodyVoiceModeSelect")?.addEventListener("change", syncMelodyVoiceModeUI);
  document.getElementById("sightRhythmModeSelect")?.addEventListener("change", syncSightRhythmUI);
  document.getElementById("sightMeterSelect")?.addEventListener("change", () => rebuildSightRhythmCellGrid());
  document.getElementById("intervalSubmodeSelect")?.addEventListener("change", e => {
    intervalSubmode = e.target.value === "voice" ? "voice" : "piano";
  });
  document.getElementById("sightWithLyricsToggle")?.addEventListener("change", e => {
    sightWithLyrics = e.target.checked;
  });

  document.querySelectorAll(".qpreset-btn").forEach(btn => {
    btn.addEventListener("click", () => applyQualityPreset(btn.dataset.qtarget, btn.dataset.qpreset));
  });
  document.querySelectorAll(".step-preset-btn").forEach(btn => {
    btn.addEventListener("click", () => applyStepPreset(btn.dataset.stepTarget, btn.dataset.stepPreset));
  });
  document.querySelectorAll(".ipreset-btn").forEach(btn => {
    btn.addEventListener("click", () => applyIntervalPreset(btn.dataset.ipreset));
  });
  document.querySelectorAll(".rpreset-btn").forEach(btn => {
    btn.addEventListener("click", () => applyRhythmPreset(btn.dataset.rpreset));
  });

  // Apparence & Audio
  document.querySelectorAll("[data-set-theme]").forEach(btn => {
    btn.addEventListener("click", () => {
      applyAppearance({ theme: btn.dataset.setTheme });
      savePrefs();
    });
  });
  document.querySelectorAll("[data-set-accent]").forEach(btn => {
    btn.addEventListener("click", () => {
      applyAppearance({ accent: btn.dataset.setAccent });
      savePrefs();
    });
  });
  document.getElementById("uiFontSelect")?.addEventListener("change", e => {
    applyAppearance({ font: e.target.value });
    savePrefs();
  });
  document.getElementById("uiStaffSizeSelect")?.addEventListener("change", e => {
    applyAppearance({ staff: e.target.value });
    savePrefs();
  });

  // Sélecteur d'instrument : préchargement immédiat dès la sélection
  document.getElementById("instrumentSelect")?.addEventListener("change", async e => {
    const inst = e.target.value === "strings" ? "strings" : "piano";
    savePrefs();
    const ok = await ensureAudioContext();
    if (ok) preloadInstrumentSamples(inst);
    showToast(inst === "strings" ? "Ensemble de cordes sélectionné (chargement…)" : "Piano à queue sélectionné.", "info");
  });

  ["volRange", "revRange", "a4Input", "preampRange", "threshRange", "melodyTempoRange", "sightBpmRange", "vocalTolRange"].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("input", updateAudioSlidersUI);
    el.addEventListener("change", () => { updateAudioSlidersUI(); savePrefs(); });
  });
  document.getElementById("autoListenToggle")?.addEventListener("change", savePrefs);
  document.getElementById("calibrateSilenceBtn")?.addEventListener("click", calibrateSilence);
  document.getElementById("resetAudioMicBtn")?.addEventListener("click", resetAudioAndMicrophone);

  // Catalogue visuel sur portée
  document.getElementById("closeRepModalBtn")?.addEventListener("click", closeRepertoireModal);
  document.getElementById("repModalCancelBtn")?.addEventListener("click", closeRepertoireModal);
  document.getElementById("repSearchInput")?.addEventListener("input", renderRepertoireModalList);
  ["repModalComposer", "repModalStyle", "repModalMode"].forEach(id => {
    document.getElementById(id)?.addEventListener("change", renderRepertoireModalList);
  });
  document.getElementById("repSelectFilteredBtn")?.addEventListener("click", () => {
    getModalFilteredCatalog().forEach(p => setProgChecked(p, true));
    savePrefs();
    updateRepertoireCountIndicators();
    renderRepertoireModalList();
  });
  document.getElementById("repDeselectFilteredBtn")?.addEventListener("click", () => {
    getModalFilteredCatalog().forEach(p => setProgChecked(p, false));
    savePrefs();
    updateRepertoireCountIndicators();
    renderRepertoireModalList();
  });
  document.getElementById("repOnlySelectedToggle")?.addEventListener("click", e => {
    repModalOnlySelected = !repModalOnlySelected;
    e.currentTarget.classList.toggle("btn-accent", repModalOnlySelected);
    e.currentTarget.classList.toggle("btn-soft", !repModalOnlySelected);
    renderRepertoireModalList();
  });
  document.getElementById("repModalApplyBtn")?.addEventListener("click", () => {
    const srcEl = document.getElementById("progSourceSelect");
    const targetSrc = (selectedRepertoireIds.size === 0 && selectedMarcheIds.size > 0) ? "marches" : "custom";
    if (srcEl) srcEl.value = targetSrc;
    syncProgSourceUI(targetSrc);
    savePrefs();
    closeRepertoireModal();
    closeExerciseDrawer(false);
    switchView("progression");
  });

  // Programmes d'entraînement
  document.getElementById("homeNewProgramBtn")?.addEventListener("click", () => openProgramEditor(null));
  document.getElementById("homeProgramsLoginBtn")?.addEventListener("click", () => openAuthModal("login"));
  document.getElementById("closeProgramEditorBtn")?.addEventListener("click", closeProgramEditor);
  document.getElementById("cancelProgramEditorBtn")?.addEventListener("click", closeProgramEditor);
  document.getElementById("addProgramStepBtn")?.addEventListener("click", () => {
    editingProgramSteps.push({
      mode: "interval",
      count: 3,
      settings: captureExerciseSettingsSnapshot("interval")
    });
    renderProgramEditorSteps();
  });
  document.getElementById("saveProgramBtn")?.addEventListener("click", saveCurrentProgramFromEditor);

  document.getElementById("exitProgramSessionBtn")?.addEventListener("click", () => {
    if (!exitProgramArmed) {
      exitProgramArmed = true;
      updateProgramSessionPill();
      setTimeout(() => {
        if (exitProgramArmed) {
          exitProgramArmed = false;
          updateProgramSessionPill();
        }
      }, 3500);
      return;
    }
    exitProgramSession(true);
  });

  document.getElementById("progTransQuitBtn")?.addEventListener("click", () => exitProgramSession(true));
  document.getElementById("progTransContinueBtn")?.addEventListener("click", () => {
    document.getElementById("programTransitionModal")?.classList.add("hidden");
    if (!activeProgramSession) return;
    activeProgramSession.stepIndex += 1;
    activeProgramSession.stepDone = 0;
    launchCurrentProgramStep();
  });

  document.getElementById("progSumHomeBtn")?.addEventListener("click", () => {
    document.getElementById("programSummaryModal")?.classList.add("hidden");
    switchView("home");
  });
  document.getElementById("progSumRestartBtn")?.addEventListener("click", () => {
    const modal = document.getElementById("programSummaryModal");
    const lastId = modal ? modal.dataset.lastProgramId : null;
    if (modal) modal.classList.add("hidden");
    if (lastId) startProgramSession(lastId);
  });

  // Compte utilisateur
  document.getElementById("navAccountBtn")?.addEventListener("click", () => openAuthModal("login"));
  document.getElementById("closeAuthModalBtn")?.addEventListener("click", closeAuthModal);
  document.getElementById("authTabLogin")?.addEventListener("click", () => setAuthModalTab("login"));
  document.getElementById("authTabRegister")?.addEventListener("click", () => setAuthModalTab("register"));
  document.getElementById("authForm")?.addEventListener("submit", handleAuthSubmit);
  document.getElementById("authLogoutBtn")?.addEventListener("click", handleLogout);

  document.getElementById("authResetScoresBtn")?.addEventListener("click", e => {
    if (!resetScoresArmed) {
      resetScoresArmed = true;
      e.currentTarget.textContent = "Confirmer la remise à zéro ?";
      return;
    }
    resetScoresArmed = false;
    e.currentTarget.textContent = "Réinitialiser mes scores";
    for (const k of Object.keys(scores)) {
      scores[k].ok = 0;
      scores[k].total = 0;
    }
    savePrefs();
    renderProfileScoresGrid();
    updateExerciseHeader();
    showToast("Scores réinitialisés.", "info");
  });

  document.getElementById("authDeleteAccountBtn")?.addEventListener("click", async e => {
    if (!currentUser) return;
    if (!deleteAccountArmed) {
      deleteAccountArmed = true;
      e.currentTarget.textContent = "Confirmer la suppression définitive ?";
      return;
    }
    deleteAccountArmed = false;
    try {
      if (isCloudEnabled() && currentUser.token) {
        await callSupabaseRpc("delete_user_account", { p_token: currentUser.token });
        safeStorageRemove(STORAGE_KEYS.cloudToken);
      } else {
        const db = loadLocalUsersDB();
        delete db[currentUser.username.toLowerCase()];
        saveLocalUsersDB(db);
        safeStorageRemove(STORAGE_KEYS.localSession);
      }
      currentUser = null;
      userPrograms = [];
      updateAccountUI();
      renderHomePrograms();
      closeAuthModal();
      showToast("Compte supprimé.", "info");
    } catch (_) {
      showToast("Suppression impossible hors-ligne.", "err");
    }
  });

  // Raccourcis clavier (Échap, Espace, Entrée) & redimensionnement
  window.addEventListener("keydown", e => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
    const inField = tag === "input" || tag === "textarea" || tag === "select";

    if (e.key === "Escape") {
      closeExerciseDrawer(true);
      closeGlobalDrawer();
      closeRepertoireModal();
      closeProgramEditor();
      closeAuthModal();
      return;
    }
    if (inField || currentView === "home") return;
    if (e.code === "Space") {
      e.preventDefault();
      document.getElementById("btnReplayEx")?.click();
    } else if (e.key === "Enter") {
      e.preventDefault();
      document.getElementById("btnNewEx")?.click();
    }
  });

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (currentView === "home") return;
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (typeof renderMainStaff === "function") renderMainStaff();
    }, 120);
  });

  const handlePageBackground = () => {
    clearAllTimers();
    playbackSessionToken += 1;
    abortCaptureFlag = true;
    isPlayingAudio = false;
    isPlaybackLocked = false;
    isCapturingLoop = false;
    isCalibrating = false;
    if (typeof updateMainStaffLiveCursor === "function") updateMainStaffLiveCursor(-1);
    if (currentView !== "home") {
      setListenState("idle", "En veille");
      syncExerciseButtons();
    }
  };

  const handlePageForeground = () => {
    if (currentView !== "home") {
      acquireScreenWakeLock();
    }
    if (typeof recoverAudioAndMicOnResume === "function") {
      recoverAudioAndMicOnResume();
    }
  };

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") handlePageBackground();
    else if (document.visibilityState === "visible") handlePageForeground();
  });

  window.addEventListener("pagehide", handlePageBackground);
  window.addEventListener("pageshow", handlePageForeground);
}

/* =========================================================================
   INITIALISATION SÉCURISÉE AU DÉMARRAGE
   ========================================================================= */
function safeStartupCall(label, fn) {
  try {
    fn();
  } catch (err) {
    showRuntimeErrorBanner(label, err);
  }
}

function init() {
  if (appInitialized) return;
  appInitialized = true;

  safeStartupCall("buildCheckboxGrids", buildCheckboxGrids);
  safeStartupCall("loadPrefs", loadPrefs);
  safeStartupCall("populateProgFilters", populateProgFilters);
  safeStartupCall("updateAudioSlidersUI", updateAudioSlidersUI);
  safeStartupCall("updateAccountUI", updateAccountUI);
  safeStartupCall("renderHomePrograms", renderHomePrograms);
  safeStartupCall("wireEvents", wireEvents);
  safeStartupCall("observeListenStateForHalo", observeListenStateForHalo);
  safeStartupCall("observeVocalCentsForTuner", observeVocalCentsForTuner);
  safeStartupCall("switchView", () => switchView("home"));

  restoreAuthSession().then(() => {
    safeStartupCall("updateAccountUI (session)", updateAccountUI);
    safeStartupCall("renderHomePrograms (session)", renderHomePrograms);
    safeStartupCall("updateExerciseHeader (session)", updateExerciseHeader);
  }).catch(err => showRuntimeErrorBanner("restoreAuthSession", err));

  // Service Worker uniquement en HTTPS / localhost (jamais sur file://)
  if (
    "serviceWorker" in navigator &&
    (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
  ) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}