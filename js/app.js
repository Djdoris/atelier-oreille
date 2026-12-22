/* =========================================================================
   MODULE APP : COMPTES (CLOUD SUPABASE + LOCAL), PROGRAMMES & ÉVÉNEMENTS UI
   ========================================================================= */

/* --- CONFIGURATION DES COMPTES MULTI-APPAREILS (SUPABASE) ---
   Pour activer les comptes en ligne, suivez le guide "guide_comptes_en_ligne.md"
   puis collez ci-dessous l'URL et la clé publique (anon) de votre projet Supabase.
   Laissez vide pour fonctionner en mode local uniquement. */
const CLOUD_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: ""
};

const ACCOUNTS_STORAGE_KEY = "atelier_oreille_accounts_v1";
const SESSION_STORAGE_KEY = "atelier_oreille_session_v1";
const CLOUD_TOKEN_STORAGE_KEY = "atelier_oreille_cloud_token_v1";

let currentUser = null; // { key, username, createdAt, mode: "cloud" | "local", token? }
let authModalMode = "login"; // "login" | "register"
let resetScoresConfirmTimer = null;
let deleteAccountConfirmTimer = null;
let cloudSaveTimer = null;
let isApplyingRemoteState = false;
let cloudSyncOffline = false;
let cloudSyncDirty = false;
let lastCloudErrorToastAt = 0;

/* --- État des programmes d'entraînement personnalisés --- */
let userPrograms = [];
let editingProgramId = null;
let editingProgramDraft = null;
let editingProgramStepIndex = null;
let savedLiveSettingsSnapshot = null;
let activeProgramSession = null;
let savedPreProgramSettings = null;
let programTransitionTimer = null;
let exitProgramConfirmTimer = null;

/* --- Verrou de veille écran (Wake Lock API) --- */
let screenWakeLock = null;

async function acquireScreenWakeLock() {
  if (typeof navigator === "undefined" || !("wakeLock" in navigator) || document.hidden) return;
  try {
    if (screenWakeLock && !screenWakeLock.released) return;
    screenWakeLock = await navigator.wakeLock.request("screen");
    screenWakeLock.addEventListener("release", () => {
      screenWakeLock = null;
    }, { once: true });
  } catch (_) {
    // Ignoré si le navigateur ou le contexte refuse le Wake Lock
  }
}

async function releaseScreenWakeLock() {
  if (!screenWakeLock) return;
  try {
    await screenWakeLock.release();
  } catch (_) {}
  screenWakeLock = null;
}

let selectedRepertoireIds = new Set(REPERTOIRE_PROGRESSIONS.map(p => p.id));
let repModalOnlySelected = false;
let repStaffObserver = null;

/* --- Client léger Supabase RPC (sans SDK externe) --- */
function isCloudEnabled() {
  return Boolean(
    CLOUD_CONFIG.supabaseUrl &&
    CLOUD_CONFIG.supabaseUrl.trim() &&
    CLOUD_CONFIG.supabaseAnonKey &&
    CLOUD_CONFIG.supabaseAnonKey.trim()
  );
}

async function callCloudRpc(fnName, payload = {}) {
  const baseUrl = CLOUD_CONFIG.supabaseUrl.trim().replace(/\/+$/, "");
  const key = CLOUD_CONFIG.supabaseAnonKey.trim();
  const res = await fetch(`${baseUrl}/rest/v1/rpc/${fnName}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: key,
      Authorization: `Bearer ${key}`
    },
    body: JSON.stringify(payload)
  });
  let data = null;
  try {
    data = await res.json();
  } catch (_) {}
  if (!res.ok) {
    const msg = (data && (data.message || data.error)) || `Erreur serveur (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

/* --- Hachage SHA-256 (utilisé uniquement en mode local hors-ligne) --- */
function sha256Fallback(str) {
  const rightRotate = (v, a) => (v >>> a) | (v << (32 - a));
  const maxWord = Math.pow(2, 32);
  let result = "";
  const words = [];
  const asciiBitLength = str.length * 8;
  const hash = [];
  const k = [];
  let primeCounter = 0;
  const isComposite = {};

  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  str += "\x80";
  while ((str.length % 64) - 56) str += "\x00";
  for (let i = 0; i < str.length; i++) {
    const j = str.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15], w2 = w[i - 2];
      const a = hash[0], e = hash[4];
      const temp1 = hash[7]
        + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
        + ((e & hash[5]) ^ (~e & hash[6]))
        + k[i]
        + (w[i] = i < 16 ? w[i] : (
          w[i - 16]
          + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
          + w[i - 7]
          + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
        ) | 0);
      const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
        + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

async function hashPasswordWithSalt(password, salt) {
  const input = `${salt}:${password}`;
  if (typeof crypto !== "undefined" && crypto.subtle && typeof TextEncoder !== "undefined") {
    try {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
    } catch (_) {}
  }
  return sha256Fallback(unescape(encodeURIComponent(input)));
}

function generateSalt() {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const arr = new Uint8Array(12);
    crypto.getRandomValues(arr);
    return Array.from(arr).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`;
}

/* --- Activation contrôlée du microphone --- */
function requestMicIfNeeded(silent = true) {
  ensureAudioContext();
  if (isMicReady || isMicActivating) return;
  Promise.resolve(activateMicrophone(silent)).then(() => {
    if (!isMicReady && !silent && typeof showToast === "function") {
      showToast("Accès au microphone refusé : autorisez le micro dans les réglages de votre navigateur pour utiliser l'écoute.", "warn");
    }
  }).catch(() => {
    if (!silent && typeof showToast === "function") {
      showToast("Impossible d'activer le microphone : vérifiez les autorisations du navigateur.", "warn");
    }
  });
}

/* --- Stockage local & synchronisation Cloud --- */
function loadAccountsStore() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

function saveAccountsStore(store) {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(store));
  } catch (_) {}
}

function getActivePrefsStorageKey() {
  return currentUser ? `${PREFS_KEY}_user_${currentUser.key}` : PREFS_KEY;
}

function collectCurrentPrefs() {
  const root = document.documentElement;
  return {
    theme: root.dataset.theme || "ivory",
    accent: root.dataset.accent || "gold",
    font: root.dataset.font || "sans",
    staffSize: root.dataset.staff || "normal",
    keyId: document.getElementById("keySelect").value,
    instrument: document.getElementById("instrumentSelect") ? document.getElementById("instrumentSelect").value : "piano",
    vol: document.getElementById("volRange").value,
    rev: document.getElementById("revRange").value,
    a4: document.getElementById("a4Input").value,
    preamp: document.getElementById("preampRange").value,
    thresh: document.getElementById("threshRange").value,
    vocalTol: document.getElementById("vocalTolRange").value,
    autoListen: document.getElementById("autoListenToggle").checked,
    sightClef: document.getElementById("sightClefSelect").value,
    sightInternal: document.getElementById("sightInternalSelect").value,
    sightMinNote: document.getElementById("sightMinNoteSelect").value,
    sightMaxNote: document.getElementById("sightMaxNoteSelect").value,
    sightRhythmMode: document.getElementById("sightRhythmModeSelect").value,
    sightMeter: document.getElementById("sightMeterSelect").value,
    sightBpm: document.getElementById("sightBpmRange").value,
    sightRhythmCells: Array.from(document.querySelectorAll(".rhythm-cell-cb:checked")).map(c => c.value),
    sightMetronomeClick: document.getElementById("sightMetronomeClickToggle").checked,
    sightWithLyrics,
    intervalSubmode,
    arpDisplay: document.getElementById("arpDisplaySelect").value,
    arpOrder: document.getElementById("arpOrderSelect").value,
    progSource: document.getElementById("progSourceSelect").value,
    selectedRepertoireIds: Array.from(selectedRepertoireIds),
    programs: currentUser ? userPrograms : []
  };
}

function applyPrefsObject(p) {
  if (!p || typeof p !== "object") return;
  isApplyingRemoteState = true;
  try {
    applyAppearance(p.theme || "ivory", p.accent || "gold", p.font || "sans", p.staffSize || "normal");
    if (p.keyId) document.getElementById("keySelect").value = p.keyId;
    if (p.instrument && document.getElementById("instrumentSelect")) {
      document.getElementById("instrumentSelect").value = p.instrument;
    }
    if (p.vol) document.getElementById("volRange").value = p.vol;
    if (p.rev !== undefined) document.getElementById("revRange").value = p.rev;
    if (p.a4) document.getElementById("a4Input").value = p.a4;
    if (p.preamp) document.getElementById("preampRange").value = p.preamp;
    if (p.thresh) document.getElementById("threshRange").value = p.thresh;
    if (p.vocalTol) document.getElementById("vocalTolRange").value = p.vocalTol;
    if (typeof p.autoListen === "boolean") document.getElementById("autoListenToggle").checked = p.autoListen;
    if (p.sightClef) document.getElementById("sightClefSelect").value = p.sightClef;
    if (p.sightInternal) document.getElementById("sightInternalSelect").value = p.sightInternal;
    if (p.sightMinNote !== undefined) document.getElementById("sightMinNoteSelect").value = p.sightMinNote;
    if (p.sightMaxNote !== undefined) document.getElementById("sightMaxNoteSelect").value = p.sightMaxNote;
    if (p.sightRhythmMode) {
      document.getElementById("sightRhythmModeSelect").value = p.sightRhythmMode;
      syncSightRhythmUI(p.sightRhythmMode);
    }
    if (p.sightMeter) {
      document.getElementById("sightMeterSelect").value = p.sightMeter;
      syncRhythmCellGridVisibility();
    }
    if (p.sightBpm) {
      document.getElementById("sightBpmRange").value = p.sightBpm;
      document.getElementById("sightBpmLabel").textContent = `${p.sightBpm} BPM`;
    }
    if (Array.isArray(p.sightRhythmCells) && p.sightRhythmCells.length) {
      document.querySelectorAll(".rhythm-cell-cb").forEach(cb => {
        cb.checked = p.sightRhythmCells.includes(cb.value);
      });
    }
    if (typeof p.sightMetronomeClick === "boolean") document.getElementById("sightMetronomeClickToggle").checked = p.sightMetronomeClick;
    if (typeof p.sightWithLyrics === "boolean") {
      sightWithLyrics = p.sightWithLyrics;
      document.getElementById("sightWithLyricsToggle").checked = p.sightWithLyrics;
    }
    if (p.intervalSubmode === "voice" || p.intervalSubmode === "piano") {
      intervalSubmode = p.intervalSubmode;
      document.getElementById("intervalSubmodeSelect").value = p.intervalSubmode;
    }
    if (p.arpDisplay) document.getElementById("arpDisplaySelect").value = p.arpDisplay;
    if (p.arpOrder) document.getElementById("arpOrderSelect").value = p.arpOrder;
    if (Array.isArray(p.selectedRepertoireIds)) {
      const validSet = new Set(REPERTOIRE_PROGRESSIONS.map(r => r.id));
      const restored = p.selectedRepertoireIds.filter(id => validSet.has(id));
      if (restored.length > 0) selectedRepertoireIds = new Set(restored);
    }
    if (p.progSource) {
      document.getElementById("progSourceSelect").value = p.progSource;
      syncProgSourceUI(p.progSource);
    }
    if (currentUser) {
      userPrograms = Array.isArray(p.programs) ? p.programs : [];
    } else {
      userPrograms = [];
    }
  } finally {
    isApplyingRemoteState = false;
  }
}

function applyScoresObject(saved) {
  if (typeof scores === "undefined") return;
  Object.keys(scores).forEach(k => {
    if (saved && saved[k] && typeof saved[k].ok === "number" && typeof saved[k].total === "number") {
      scores[k] = { ok: saved[k].ok, total: saved[k].total };
    } else {
      scores[k] = { ok: 0, total: 0 };
    }
  });
}

function notifyCloudSyncIssue(msg) {
  const now = Date.now();
  if (typeof showToast === "function" && now - lastCloudErrorToastAt > 25000) {
    lastCloudErrorToastAt = now;
    showToast(msg, "warn");
  }
}

function scheduleCloudSave(immediate = false) {
  if (isApplyingRemoteState || !isCloudEnabled() || !currentUser || currentUser.mode !== "cloud" || !currentUser.token) return;
  cloudSyncDirty = true;

  const doSync = () => {
    cloudSaveTimer = null;
    if (!currentUser || !currentUser.token) return;
    const prefsPayload = collectCurrentPrefs();
    const scoresPayload = typeof scores !== "undefined" ? JSON.parse(JSON.stringify(scores)) : {};
    callCloudRpc("save_user_state", {
      p_token: currentUser.token,
      p_prefs: prefsPayload,
      p_scores: scoresPayload
    }).then(res => {
      if (res && res.ok) {
        const wasOffline = cloudSyncOffline;
        cloudSyncOffline = false;
        cloudSyncDirty = false;
        if (wasOffline && typeof showToast === "function") {
          showToast("Connexion rétablie : données synchronisées.", "ok");
        }
      } else if (res && res.error === "payload_too_large") {
        cloudSyncDirty = false;
        notifyCloudSyncIssue("Sauvegarde trop volumineuse pour le serveur (limite 150 Ko) : sauvegarde locale uniquement.");
      } else if (res && res.error === "session_expired") {
        cloudSyncDirty = false;
        try { localStorage.removeItem(CLOUD_TOKEN_STORAGE_KEY); } catch (_) {}
        notifyCloudSyncIssue("Session expirée : reconnectez-vous pour synchroniser vos données en ligne.");
      } else {
        cloudSyncOffline = true;
        notifyCloudSyncIssue("Hors-ligne : sauvegarde locale uniquement.");
      }
    }).catch(() => {
      cloudSyncOffline = true;
      notifyCloudSyncIssue("Hors-ligne : sauvegarde locale uniquement.");
    });
  };
  if (cloudSaveTimer) clearTimeout(cloudSaveTimer);
  if (immediate) doSync();
  else cloudSaveTimer = setTimeout(doSync, 650);
}

function saveUserScores(immediateCloud = false) {
  if (!currentUser || typeof scores === "undefined") return;
  if (currentUser.mode === "cloud") {
    scheduleCloudSave(immediateCloud);
    return;
  }
  const store = loadAccountsStore();
  if (!store[currentUser.key]) return;
  store[currentUser.key].scores = JSON.parse(JSON.stringify(scores));
  saveAccountsStore(store);
}

function loadLocalUserScores() {
  if (typeof scores === "undefined") return;
  if (!currentUser) {
    applyScoresObject(null);
    return;
  }
  const store = loadAccountsStore();
  applyScoresObject(store[currentUser.key]?.scores || null);
}

async function restoreAuthSession() {
  if (isCloudEnabled()) {
    let token = null;
    try { token = localStorage.getItem(CLOUD_TOKEN_STORAGE_KEY); } catch (_) {}
    if (!token) return;
    try {
      const res = await callCloudRpc("get_session_profile", { p_token: token });
      if (res && res.ok && res.username) {
        currentUser = {
          key: res.username.toLowerCase(),
          username: res.username,
          createdAt: res.created_at || null,
          mode: "cloud",
          token
        };
        cloudSyncOffline = false;
        if (res.prefs && Object.keys(res.prefs).length > 0) applyPrefsObject(res.prefs);
        else userPrograms = [];
        applyScoresObject(res.scores || null);
        updateAudioSlidersUI();
        updateAccountUI();
        renderHomePrograms();
        updateExerciseHeader();
        if (currentView !== "home" && typeof renderMainStaff === "function") renderMainStaff();
      } else {
        try { localStorage.removeItem(CLOUD_TOKEN_STORAGE_KEY); } catch (_) {}
      }
    } catch (_) {
      notifyCloudSyncIssue("Hors-ligne : impossible de synchroniser le compte pour le moment.");
    }
    return;
  }

  try {
    const key = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!key) return;
    const store = loadAccountsStore();
    if (store[key]) {
      currentUser = {
        key,
        username: store[key].username,
        createdAt: store[key].createdAt || null,
        mode: "local"
      };
      loadLocalUserScores();
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch (_) {}
}

function updateAccountUI() {
  const lbl = document.getElementById("navAccountLabel");
  const btn = document.getElementById("navAccountBtn");
  if (lbl) lbl.textContent = currentUser ? currentUser.username : "Connexion";
  if (btn) {
    btn.classList.toggle("badge-accent", Boolean(currentUser));
    btn.classList.toggle("btn-soft", !currentUser);
  }
}

function setAuthError(msg) {
  const box = document.getElementById("authErrorBox");
  if (!box) return;
  if (!msg) {
    box.textContent = "";
    box.classList.add("hidden");
  } else {
    box.textContent = msg;
    box.classList.remove("hidden");
  }
}

function setAuthModalMode(mode) {
  authModalMode = mode === "register" ? "register" : "login";
  const isReg = authModalMode === "register";
  document.getElementById("authTabLogin").className = `py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${isReg ? "btn-soft" : "btn-accent"}`;
  document.getElementById("authTabRegister").className = `py-2 rounded-lg text-xs sm:text-sm font-semibold cursor-pointer ${isReg ? "btn-accent" : "btn-soft"}`;
  document.getElementById("authPasswordConfirmWrap").classList.toggle("hidden", !isReg);
  document.getElementById("authPasswordConfirmInput").required = isReg;
  document.getElementById("authNoRecoveryNotice").classList.toggle("hidden", !isReg);
  document.getElementById("authSubmitBtn").textContent = isReg ? "Créer mon compte" : "Se connecter";
  setAuthError("");
}

function renderAuthProfileScores() {
  const grid = document.getElementById("authProfileScoresGrid");
  if (!grid || typeof scores === "undefined") return;
  grid.innerHTML = "";
  Object.keys(VIEW_META).forEach(k => {
    const sc = scores[k] || { ok: 0, total: 0 };
    const row = document.createElement("div");
    row.className = "theme-card-alt rounded-xl px-3 py-1.5 flex items-center justify-between gap-2";
    row.innerHTML = `<span class="truncate">${escapeHtml(VIEW_META[k].title)}</span><span class="font-mono font-semibold shrink-0">${sc.ok} / ${sc.total}</span>`;
    grid.appendChild(row);
  });
}

function resetDeleteAccountBtnState() {
  if (deleteAccountConfirmTimer) {
    clearTimeout(deleteAccountConfirmTimer);
    deleteAccountConfirmTimer = null;
  }
  const delBtn = document.getElementById("authDeleteAccountBtn");
  if (delBtn) {
    delBtn.disabled = false;
    delBtn.textContent = "Supprimer mon compte";
    delBtn.className = "btn-soft px-3 py-1.5 rounded-xl text-[11px] font-semibold text-rose-600 dark:text-rose-400 cursor-pointer";
  }
}

function openAuthModal() {
  const modal = document.getElementById("authModal");
  if (!modal) return;
  setAuthError("");
  resetDeleteAccountBtnState();
  const isLogged = Boolean(currentUser);
  document.getElementById("authGuestView").classList.toggle("hidden", isLogged);
  document.getElementById("authProfileView").classList.toggle("hidden", !isLogged);
  document.getElementById("authModalTitle").textContent = isLogged ? "Mon compte" : "Compte utilisateur";

  if (isLogged) {
    document.getElementById("authProfileUsername").textContent = currentUser.username;
    const modeTag = currentUser.mode === "cloud"
      ? (cloudSyncOffline ? "Hors-ligne (sauvegarde locale)" : "Synchronisé en ligne")
      : "Stockage local (cet appareil)";
    const dateStr = currentUser.createdAt
      ? `Inscrit le ${new Date(currentUser.createdAt).toLocaleDateString("fr-FR")} · ${modeTag}`
      : modeTag;
    document.getElementById("authProfileCreatedAt").textContent = dateStr;
    renderAuthProfileScores();
  } else {
    document.getElementById("authForm").reset();
    setAuthModalMode("login");
  }
  modal.classList.remove("hidden");
}

function closeAuthModal() {
  const modal = document.getElementById("authModal");
  if (modal) modal.classList.add("hidden");
  if (resetScoresConfirmTimer) {
    clearTimeout(resetScoresConfirmTimer);
    resetScoresConfirmTimer = null;
    const btn = document.getElementById("authResetScoresBtn");
    if (btn) btn.textContent = "Réinitialiser mes scores";
  }
  resetDeleteAccountBtnState();
}

async function handleAuthFormSubmit(e) {
  e.preventDefault();
  setAuthError("");

  const rawUser = (document.getElementById("authUsernameInput").value || "").trim();
  const password = document.getElementById("authPasswordInput").value || "";
  const confirmPwd = document.getElementById("authPasswordConfirmInput").value || "";
  const userKey = rawUser.toLowerCase();

  if (rawUser.length < 3 || rawUser.length > 24) {
    setAuthError("L'identifiant doit contenir entre 3 et 24 caractères.");
    return;
  }
  if (!/^[a-zA-Z0-9À-ÿ._-]+$/.test(rawUser)) {
    setAuthError("L'identifiant ne peut contenir que des lettres, chiffres, points, tirets ou _.");
    return;
  }
  if (password.length < 6) {
    setAuthError("Le mot de passe doit contenir au moins 6 caractères.");
    return;
  }
  if (authModalMode === "register" && password !== confirmPwd) {
    setAuthError("Les deux mots de passe ne correspondent pas.");
    return;
  }

  const submitBtn = document.getElementById("authSubmitBtn");
  const prevBtnText = submitBtn.textContent;
  submitBtn.disabled = true;
  submitBtn.textContent = "Connexion en cours...";

  try {
    if (isCloudEnabled()) {
      if (authModalMode === "register") {
        userPrograms = [];
        const res = await callCloudRpc("register_user", {
          p_username: rawUser,
          p_password: password,
          p_prefs: collectCurrentPrefs(),
          p_scores: typeof scores !== "undefined" ? JSON.parse(JSON.stringify(scores)) : {}
        });
        if (!res || !res.ok) {
          setAuthError((res && res.error) || "Impossible de créer le compte.");
          return;
        }
        currentUser = {
          key: userKey,
          username: res.username || rawUser,
          createdAt: res.created_at || new Date().toISOString(),
          mode: "cloud",
          token: res.token
        };
        cloudSyncOffline = false;
        cloudSyncDirty = false;
        try { localStorage.setItem(CLOUD_TOKEN_STORAGE_KEY, res.token); } catch (_) {}
        updateAccountUI();
        renderHomePrograms();
        updateExerciseHeader();
        closeAuthModal();
        if (typeof showToast === "function") showToast(`Compte « ${currentUser.username} » créé et synchronisé.`, "ok");
      } else {
        const res = await callCloudRpc("login_user", {
          p_username: rawUser,
          p_password: password
        });
        if (!res || !res.ok) {
          setAuthError((res && res.error) || "Identifiant ou mot de passe incorrect.");
          return;
        }
        currentUser = {
          key: userKey,
          username: res.username || rawUser,
          createdAt: res.created_at || null,
          mode: "cloud",
          token: res.token
        };
        cloudSyncOffline = false;
        cloudSyncDirty = false;
        try { localStorage.setItem(CLOUD_TOKEN_STORAGE_KEY, res.token); } catch (_) {}
        if (res.prefs && Object.keys(res.prefs).length > 0) applyPrefsObject(res.prefs);
        else userPrograms = [];
        applyScoresObject(res.scores || null);
        updateAudioSlidersUI();
        updateAccountUI();
        renderHomePrograms();
        updateExerciseHeader();
        if (currentView !== "home" && typeof renderMainStaff === "function") renderMainStaff();
        closeAuthModal();
        if (typeof showToast === "function") showToast(`Connecté en tant que ${currentUser.username}.`, "ok");
      }
      return;
    }

    // Secours local si CLOUD_CONFIG n'est pas encore renseigné
    const store = loadAccountsStore();
    if (authModalMode === "register") {
      if (store[userKey]) {
        setAuthError("Cet identifiant est déjà utilisé. Choisissez-en un autre.");
        return;
      }
      const salt = generateSalt();
      const passwordHash = await hashPasswordWithSalt(password, salt);
      const createdAt = new Date().toISOString();
      store[userKey] = {
        username: rawUser,
        salt,
        passwordHash,
        createdAt,
        scores: typeof scores !== "undefined" ? JSON.parse(JSON.stringify(scores)) : {}
      };
      saveAccountsStore(store);

      currentUser = { key: userKey, username: rawUser, createdAt, mode: "local" };
      userPrograms = [];
      try { localStorage.setItem(SESSION_STORAGE_KEY, userKey); } catch (_) {}
      savePrefs();
      updateAccountUI();
      renderHomePrograms();
      updateExerciseHeader();
      closeAuthModal();
      if (typeof showToast === "function") showToast(`Compte local « ${rawUser} » créé.`, "ok");
    } else {
      const rec = store[userKey];
      if (!rec) {
        setAuthError("Identifiant ou mot de passe incorrect.");
        return;
      }
      const checkHash = await hashPasswordWithSalt(password, rec.salt);
      if (checkHash !== rec.passwordHash) {
        setAuthError("Identifiant ou mot de passe incorrect.");
        return;
      }
      currentUser = { key: userKey, username: rec.username, createdAt: rec.createdAt || null, mode: "local" };
      try { localStorage.setItem(SESSION_STORAGE_KEY, userKey); } catch (_) {}
      userPrograms = [];
      loadPrefs();
      loadLocalUserScores();
      updateAudioSlidersUI();
      updateAccountUI();
      renderHomePrograms();
      updateExerciseHeader();
      if (currentView !== "home" && typeof renderMainStaff === "function") renderMainStaff();
      closeAuthModal();
      if (typeof showToast === "function") showToast(`Connecté en tant que ${rec.username}.`, "ok");
    }
  } catch (err) {
    setAuthError("Erreur de connexion au serveur. Vérifiez votre connexion Internet.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = prevBtnText;
  }
}

async function logoutCurrentUser() {
  if (activeProgramSession) exitProgramSession(true);

  if (currentUser && currentUser.mode === "cloud" && currentUser.token) {
    const token = currentUser.token;
    scheduleCloudSave(true);
    callCloudRpc("logout_session", { p_token: token }).catch(() => {});
    try { localStorage.removeItem(CLOUD_TOKEN_STORAGE_KEY); } catch (_) {}
  } else {
    saveUserScores();
    savePrefs();
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch (_) {}
  }

  currentUser = null;
  cloudSyncOffline = false;
  cloudSyncDirty = false;
  userPrograms = [];
  loadPrefs();
  applyScoresObject(null);
  updateAudioSlidersUI();
  updateAccountUI();
  renderHomePrograms();
  updateExerciseHeader();
  if (currentView !== "home" && typeof renderMainStaff === "function") renderMainStaff();
  closeAuthModal();
  if (typeof showToast === "function") showToast("Vous êtes déconnecté.", "info");
}

async function deleteCurrentUserAccount() {
  if (!currentUser) return;
  const delBtn = document.getElementById("authDeleteAccountBtn");
  if (delBtn) {
    delBtn.disabled = true;
    delBtn.textContent = "Suppression...";
  }

  try {
    if (currentUser.mode === "cloud" && currentUser.token) {
      if (cloudSaveTimer) {
        clearTimeout(cloudSaveTimer);
        cloudSaveTimer = null;
      }
      const res = await callCloudRpc("delete_user_account", { p_token: currentUser.token });
      if (!res || !res.ok) {
        if (typeof showToast === "function") showToast("Impossible de supprimer le compte sur le serveur.", "warn");
        resetDeleteAccountBtnState();
        return;
      }
      try { localStorage.removeItem(CLOUD_TOKEN_STORAGE_KEY); } catch (_) {}
    } else {
      const store = loadAccountsStore();
      delete store[currentUser.key];
      saveAccountsStore(store);
      try {
        localStorage.removeItem(`${PREFS_KEY}_user_${currentUser.key}`);
        localStorage.removeItem(SESSION_STORAGE_KEY);
      } catch (_) {}
    }

    if (activeProgramSession) exitProgramSession(true);
    currentUser = null;
    cloudSyncOffline = false;
    cloudSyncDirty = false;
    userPrograms = [];
    loadPrefs();
    applyScoresObject(null);
    updateAudioSlidersUI();
    updateAccountUI();
    renderHomePrograms();
    updateExerciseHeader();
    if (currentView !== "home" && typeof renderMainStaff === "function") renderMainStaff();
    closeAuthModal();
    if (typeof showToast === "function") showToast("Votre compte a été définitivement supprimé.", "info");
  } catch (_) {
    if (typeof showToast === "function") showToast("Erreur réseau lors de la suppression du compte.", "warn");
    resetDeleteAccountBtnState();
  }
}

/* =========================================================================
   PROGRAMMES D'ENTRAÎNEMENT PERSONNALISÉS (ÉDITEUR, EXÉCUTION & RÉGULARITÉ)
   ========================================================================= */

function getLocalDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getDayDiff(dayKeyA, dayKeyB) {
  if (!dayKeyA || !dayKeyB) return Infinity;
  const pa = String(dayKeyA).split("-").map(Number);
  const pb = String(dayKeyB).split("-").map(Number);
  if (pa.length !== 3 || pb.length !== 3) return Infinity;
  const da = new Date(pa[0], pa[1] - 1, pa[2], 12, 0, 0);
  const db = new Date(pb[0], pb[1] - 1, pb[2], 12, 0, 0);
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

function getProgramStreakInfo(prog, todayKey = getLocalDayKey()) {
  const bestStreak = Math.max(0, Number(prog?.bestStreak) || 0);
  if (!prog || !prog.lastCompletedDay || !prog.streak) {
    return { activeStreak: 0, bestStreak, doneToday: false, pendingToday: false };
  }
  const diff = getDayDiff(prog.lastCompletedDay, todayKey);
  if (diff === 0) {
    return { activeStreak: prog.streak, bestStreak: Math.max(bestStreak, prog.streak), doneToday: true, pendingToday: false };
  }
  if (diff === 1) {
    return { activeStreak: prog.streak, bestStreak: Math.max(bestStreak, prog.streak), doneToday: false, pendingToday: true };
  }
  if (diff < 0) {
    return { activeStreak: prog.streak, bestStreak: Math.max(bestStreak, prog.streak), doneToday: true, pendingToday: false };
  }
  return { activeStreak: 0, bestStreak, doneToday: false, pendingToday: false };
}

function recordProgramCompletion(progId, totalOk, totalDone) {
  const prog = userPrograms.find(p => p.id === progId);
  if (!prog) return { activeStreak: 0, bestStreak: 0, doneToday: false, counted: false };

  const todayKey = getLocalDayKey();
  if (totalOk <= 0) {
    const cur = getProgramStreakInfo(prog, todayKey);
    return { ...cur, counted: false };
  }

  const diff = prog.lastCompletedDay ? getDayDiff(prog.lastCompletedDay, todayKey) : Infinity;
  if (diff === 0) {
    prog.streak = Math.max(1, Number(prog.streak) || 1);
  } else if (diff === 1) {
    prog.streak = (Number(prog.streak) || 0) + 1;
  } else if (diff > 1 || !prog.lastCompletedDay) {
    prog.streak = 1;
  }

  prog.lastCompletedDay = todayKey;
  prog.bestStreak = Math.max(Number(prog.bestStreak) || 0, prog.streak);
  prog.lastScore = { ok: totalOk, total: totalDone };

  savePrefs();
  scheduleCloudSave(true);
  renderHomePrograms();

  return {
    activeStreak: prog.streak,
    bestStreak: prog.bestStreak,
    doneToday: true,
    counted: true
  };
}

function getCheckedValues(selector) {
  return Array.from(document.querySelectorAll(`${selector}:checked`)).map(el => el.value);
}

function setCheckedValues(selector, values) {
  if (!Array.isArray(values)) return;
  const set = new Set(values.map(String));
  document.querySelectorAll(selector).forEach(el => {
    el.checked = set.has(String(el.value));
  });
}

function captureExerciseSettings(exType) {
  const base = {
    keyId: document.getElementById("keySelect").value
  };
  if (exType === "single_chord") {
    return {
      ...base,
      inversions: getCheckedValues(".single-inv-cb"),
      qualities: getCheckedValues(".single-qual-cb"),
      autoNext: document.getElementById("singleAutoNextToggle").checked
    };
  }
  if (exType === "progression") {
    return {
      ...base,
      source: document.getElementById("progSourceSelect").value,
      length: document.getElementById("progLengthSelect").value,
      inversions: getCheckedValues(".prog-inv-cb"),
      qualities: getCheckedValues(".prog-qual-cb"),
      composer: document.getElementById("progFilterComposer").value,
      style: document.getElementById("progFilterStyle").value,
      work: document.getElementById("progFilterWork").value,
      selectedRepertoireIds: Array.from(selectedRepertoireIds)
    };
  }
  if (exType === "melody") {
    return {
      ...base,
      voices: document.getElementById("melodyVoiceModeSelect").value,
      length: document.getElementById("melodyLengthSelect").value,
      ambitus: document.getElementById("melodyAmbitusSelect").value,
      chromatic: document.getElementById("melodyChromaticSelect").value,
      steps: getCheckedValues(".mel-step-cb"),
      length2v: document.getElementById("melody2VLengthSelect").value,
      tempo: document.getElementById("melodyTempoRange").value
    };
  }
  if (exType === "interval") {
    return {
      ...base,
      submode: document.getElementById("intervalSubmodeSelect").value,
      direction: document.getElementById("intervalDirSelect").value,
      vocalTol: document.getElementById("vocalTolRange").value,
      intervals: getCheckedValues(".interval-cb"),
      autoNext: document.getElementById("intervalAutoNextToggle").checked
    };
  }
  if (exType === "sight_singing") {
    return {
      ...base,
      rhythmMode: document.getElementById("sightRhythmModeSelect").value,
      meter: document.getElementById("sightMeterSelect").value,
      rhythmCells: getCheckedValues(".rhythm-cell-cb"),
      bpm: document.getElementById("sightBpmRange").value,
      metronomeClick: document.getElementById("sightMetronomeClickToggle").checked,
      length: document.getElementById("sightLengthSelect").value,
      clef: document.getElementById("sightClefSelect").value,
      internal: document.getElementById("sightInternalSelect").value,
      chromatic: document.getElementById("sightChromaticSelect").value,
      minNote: document.getElementById("sightMinNoteSelect").value,
      maxNote: document.getElementById("sightMaxNoteSelect").value,
      steps: getCheckedValues(".sight-step-cb"),
      withLyrics: document.getElementById("sightWithLyricsToggle").checked,
      customLyrics: document.getElementById("sightCustomLyricsInput").value || ""
    };
  }
  if (exType === "faults") {
    return {
      ...base,
      submode: document.getElementById("faultSubmodeSelect").value,
      count: document.getElementById("faultCountSelect").value,
      diff: document.getElementById("faultDiffSelect").value
    };
  }
  if (exType === "chord_arpeggio") {
    return {
      ...base,
      display: document.getElementById("arpDisplaySelect").value,
      order: document.getElementById("arpOrderSelect").value,
      inversions: getCheckedValues(".arp-inv-cb"),
      qualities: getCheckedValues(".arp-qual-cb"),
      autoNext: document.getElementById("arpAutoNextToggle").checked
    };
  }
  return base;
}

function applyExerciseSettings(exType, s) {
  if (!s || typeof s !== "object") return;
  const prevFlag = isApplyingRemoteState;
  isApplyingRemoteState = true;
  try {
    if (s.keyId) document.getElementById("keySelect").value = s.keyId;

    if (exType === "single_chord") {
      setCheckedValues(".single-inv-cb", s.inversions);
      setCheckedValues(".single-qual-cb", s.qualities);
      if (typeof s.autoNext === "boolean") document.getElementById("singleAutoNextToggle").checked = s.autoNext;
    } else if (exType === "progression") {
      if (s.source) {
        document.getElementById("progSourceSelect").value = s.source;
        syncProgSourceUI(s.source);
      }
      if (s.length) document.getElementById("progLengthSelect").value = s.length;
      setCheckedValues(".prog-inv-cb", s.inversions);
      setCheckedValues(".prog-qual-cb", s.qualities);
      if (s.composer) document.getElementById("progFilterComposer").value = s.composer;
      if (s.style) document.getElementById("progFilterStyle").value = s.style;
      if (s.work) document.getElementById("progFilterWork").value = s.work;
      if (Array.isArray(s.selectedRepertoireIds) && s.selectedRepertoireIds.length > 0) {
        selectedRepertoireIds = new Set(s.selectedRepertoireIds);
      }
      updateRepertoireCountIndicators();
    } else if (exType === "melody") {
      if (s.voices) {
        document.getElementById("melodyVoiceModeSelect").value = s.voices;
        const is2V = s.voices === "2";
        document.getElementById("melody1VOptions").classList.toggle("hidden", is2V);
        document.getElementById("melody2VOptions").classList.toggle("hidden", !is2V);
      }
      if (s.length) document.getElementById("melodyLengthSelect").value = s.length;
      if (s.ambitus) document.getElementById("melodyAmbitusSelect").value = s.ambitus;
      if (s.chromatic) document.getElementById("melodyChromaticSelect").value = s.chromatic;
      setCheckedValues(".mel-step-cb", s.steps);
      if (s.length2v) document.getElementById("melody2VLengthSelect").value = s.length2v;
      if (s.tempo) {
        document.getElementById("melodyTempoRange").value = s.tempo;
        document.getElementById("melodyTempoLabel").textContent = `${s.tempo} BPM`;
      }
    } else if (exType === "interval") {
      if (s.submode === "voice" || s.submode === "piano") {
        intervalSubmode = s.submode;
        document.getElementById("intervalSubmodeSelect").value = s.submode;
      }
      if (s.direction) document.getElementById("intervalDirSelect").value = s.direction;
      if (s.vocalTol) {
        document.getElementById("vocalTolRange").value = s.vocalTol;
        updateAudioSlidersUI();
      }
      setCheckedValues(".interval-cb", s.intervals);
      if (typeof s.autoNext === "boolean") document.getElementById("intervalAutoNextToggle").checked = s.autoNext;
    } else if (exType === "sight_singing") {
      if (s.rhythmMode) {
        document.getElementById("sightRhythmModeSelect").value = s.rhythmMode;
        syncSightRhythmUI(s.rhythmMode);
      }
      if (s.meter) {
        document.getElementById("sightMeterSelect").value = s.meter;
        syncRhythmCellGridVisibility();
      }
      setCheckedValues(".rhythm-cell-cb", s.rhythmCells);
      if (s.bpm) {
        document.getElementById("sightBpmRange").value = s.bpm;
        document.getElementById("sightBpmLabel").textContent = `${s.bpm} BPM`;
      }
      if (typeof s.metronomeClick === "boolean") document.getElementById("sightMetronomeClickToggle").checked = s.metronomeClick;
      if (s.length) document.getElementById("sightLengthSelect").value = s.length;
      if (s.clef) document.getElementById("sightClefSelect").value = s.clef;
      if (s.internal) document.getElementById("sightInternalSelect").value = s.internal;
      if (s.chromatic) document.getElementById("sightChromaticSelect").value = s.chromatic;
      if (s.minNote !== undefined) document.getElementById("sightMinNoteSelect").value = s.minNote;
      if (s.maxNote !== undefined) document.getElementById("sightMaxNoteSelect").value = s.maxNote;
      setCheckedValues(".sight-step-cb", s.steps);
      if (typeof s.withLyrics === "boolean") {
        sightWithLyrics = s.withLyrics;
        document.getElementById("sightWithLyricsToggle").checked = s.withLyrics;
      }
      if (typeof s.customLyrics === "string") document.getElementById("sightCustomLyricsInput").value = s.customLyrics;
    } else if (exType === "faults") {
      if (s.submode) document.getElementById("faultSubmodeSelect").value = s.submode;
      if (s.count) document.getElementById("faultCountSelect").value = s.count;
      if (s.diff) document.getElementById("faultDiffSelect").value = s.diff;
    } else if (exType === "chord_arpeggio") {
      if (s.display) document.getElementById("arpDisplaySelect").value = s.display;
      if (s.order) document.getElementById("arpOrderSelect").value = s.order;
      setCheckedValues(".arp-inv-cb", s.inversions);
      setCheckedValues(".arp-qual-cb", s.qualities);
      if (typeof s.autoNext === "boolean") document.getElementById("arpAutoNextToggle").checked = s.autoNext;
    }
  } finally {
    isApplyingRemoteState = prevFlag;
  }
}

function captureAllLiveSettings() {
  const snap = {};
  Object.keys(VIEW_META).forEach(k => {
    snap[k] = captureExerciseSettings(k);
  });
  return snap;
}

function restoreAllLiveSettings(snap) {
  if (!snap) return;
  Object.keys(VIEW_META).forEach(k => {
    if (snap[k]) applyExerciseSettings(k, snap[k]);
  });
}

function getKeyLabelById(keyId) {
  if (!keyId || keyId === "random") return "Tonalité aléatoire";
  if (keyId === "atonal") return "Atonal";
  const found = (typeof ALL_KEYS !== "undefined") && ALL_KEYS.find(k => k.id === keyId);
  return found ? found.label : keyId;
}

function summarizeStepSettings(step) {
  const s = step.settings || {};
  const parts = [getKeyLabelById(s.keyId)];
  const t = step.exerciseType;

  if (t === "single_chord") {
    const invCnt = Array.isArray(s.inversions) ? s.inversions.length : 4;
    const qCnt = Array.isArray(s.qualities) ? s.qualities.length : 0;
    parts.push(`${qCnt || "toutes"} qualité(s)`);
    parts.push(`${invCnt} renv.`);
  } else if (t === "progression") {
    if (s.source === "custom") {
      parts.push("Répertoire");
      if (s.composer && s.composer !== "ALL") parts.push(s.composer);
    } else {
      parts.push(`Aléatoire (${s.length || 4} accords)`);
    }
  } else if (t === "melody") {
    if (s.voices === "2") parts.push(`2 voix (${s.length2v || 6} temps)`);
    else parts.push(`1 voix · ${s.length || 5} notes · ${s.chromatic === "chromatic" ? "chrom." : "diat."}`);
  } else if (t === "interval") {
    parts.push(s.submode === "voice" ? "Voix" : "Piano");
    const dirMap = { asc: "asc.", desc: "desc.", mixed: "mixte", harmonic: "harm." };
    parts.push(dirMap[s.direction] || "asc.");
  } else if (t === "sight_singing") {
    const clefMap = { treble: "Sol", ut1: "Ut1", ut2: "Ut2", ut3: "Ut3", ut4: "Ut4", bass3: "Fa3", bass: "Fa4", random: "7 clés" };
    parts.push(`Clé ${clefMap[s.clef] || "Sol"}`);
    parts.push(`${s.length || 8} notes`);
    const hasMin = s.minNote && s.minNote !== "auto" && Number.isFinite(Number(s.minNote));
    const hasMax = s.maxNote && s.maxNote !== "auto" && Number.isFinite(Number(s.maxNote));
    if (hasMin && hasMax) parts.push(`${midiToName(Number(s.minNote))}–${midiToName(Number(s.maxNote))}`);
    else if (hasMin) parts.push(`≥ ${midiToName(Number(s.minNote))}`);
    else if (hasMax) parts.push(`≤ ${midiToName(Number(s.maxNote))}`);
    if (s.rhythmMode === "imposed") parts.push(`${s.meter || "4/4"} · ${s.bpm || 72} BPM`);
    else parts.push("Rythme libre");
    if (s.withLyrics) parts.push("Paroles");
  } else if (t === "faults") {
    const subMap = { melody: "Mélodie", chords: "Accords", chorale: "Choral" };
    parts.push(subMap[s.submode] || "Mélodie");
    parts.push(`${s.count || 2} faute(s)`);
  } else if (t === "chord_arpeggio") {
    parts.push(s.display === "figured" ? "Basse chiffrée" : "Toutes notes");
    parts.push(s.order === "desc" ? "aigu → basse" : "basse → aigu");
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
    grid.innerHTML = "";
    return;
  }

  guestNotice.classList.add("hidden");
  if (!userPrograms.length) {
    emptyBox.classList.remove("hidden");
    grid.classList.add("hidden");
    grid.innerHTML = "";
    return;
  }

  emptyBox.classList.add("hidden");
  grid.classList.remove("hidden");
  grid.innerHTML = "";

  const todayKey = getLocalDayKey();

  userPrograms.forEach(prog => {
    const totalReps = (prog.steps || []).reduce((acc, st) => acc + (Number(st.count) || 1), 0);
    const streakInfo = getProgramStreakInfo(prog, todayKey);
    const dayWord = streakInfo.activeStreak > 1 ? "jours" : "jour";

    let streakStatusHtml = "";
    if (streakInfo.doneToday) {
      streakStatusHtml = `<span class="text-emerald-600 dark:text-emerald-400 font-semibold">✓ Fait aujourd'hui</span>`;
    } else if (streakInfo.pendingToday) {
      streakStatusHtml = `<span class="text-amber-600 dark:text-amber-400 font-semibold">À faire aujourd'hui</span>`;
    } else if (streakInfo.bestStreak > 0) {
      streakStatusHtml = `<span class="text-muted">Record : ${streakInfo.bestStreak} j</span>`;
    }

    const card = document.createElement("div");
    card.className = "theme-card-alt rounded-2xl p-4 flex flex-col justify-between gap-3";

    const stepsPreview = (prog.steps || [])
      .slice(0, 3)
      .map(st => `${st.count}× ${VIEW_META[st.exerciseType]?.title.replace(/^\d+\.\s*/, "") || st.exerciseType}`)
      .join(" → ");
    const moreTxt = (prog.steps || []).length > 3 ? ` +${prog.steps.length - 3}` : "";

    card.innerHTML = `
      <div class="space-y-2 min-w-0">
        <div class="flex items-start justify-between gap-2">
          <h3 class="font-display text-base sm:text-lg font-bold truncate">${escapeHtml(prog.name)}</h3>
          <span class="badge-accent px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0">${(prog.steps || []).length} étape(s) · ${totalReps} ex.</span>
        </div>
        <p class="text-xs text-muted leading-snug">${escapeHtml(stepsPreview + moreTxt)}</p>
        <div class="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 text-[11px]">
          <span class="inline-flex items-center gap-1 font-semibold ${streakInfo.activeStreak > 0 ? "" : "text-muted"}">
            <span>🔥</span>
            <span>${streakInfo.activeStreak} ${dayWord} d'affilée</span>
          </span>
          ${streakStatusHtml}
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-1.5 pt-1">
        <button type="button" data-prog-run="${escapeHtml(prog.id)}" class="btn-accent flex-1 py-2 px-3 rounded-xl text-xs font-semibold cursor-pointer">▶ Lancer</button>
        <button type="button" data-prog-edit="${escapeHtml(prog.id)}" class="btn-soft py-2 px-2.5 rounded-xl text-xs font-semibold cursor-pointer" title="Modifier">✎</button>
        <button type="button" data-prog-del="${escapeHtml(prog.id)}" class="btn-soft py-2 px-2.5 rounded-xl text-xs font-semibold cursor-pointer" title="Supprimer">🗑</button>
      </div>
    `;
    grid.appendChild(card);
  });

  grid.querySelectorAll("[data-prog-run]").forEach(btn => {
    btn.addEventListener("click", () => startProgramSession(btn.dataset.progRun));
  });
  grid.querySelectorAll("[data-prog-edit]").forEach(btn => {
    btn.addEventListener("click", () => openProgramEditor(btn.dataset.progEdit));
  });
  grid.querySelectorAll("[data-prog-del]").forEach(btn => {
    btn.addEventListener("click", () => {
      const progId = btn.dataset.progDel;
      if (btn.dataset.confirming !== "1") {
        btn.dataset.confirming = "1";
        btn.textContent = "Confirmer ?";
        btn.classList.remove("btn-soft");
        btn.classList.add("bg-rose-600", "text-white");
        const prevTimer = Number(btn.dataset.confirmTimer || 0);
        if (prevTimer) clearTimeout(prevTimer);
        const t = setTimeout(() => {
          btn.dataset.confirming = "0";
          btn.textContent = "🗑";
          btn.classList.remove("bg-rose-600", "text-white");
          btn.classList.add("btn-soft");
        }, 4000);
        btn.dataset.confirmTimer = String(t);
        return;
      }
      const prevTimer = Number(btn.dataset.confirmTimer || 0);
      if (prevTimer) clearTimeout(prevTimer);
      deleteProgram(progId);
    });
  });
}

function deleteProgram(progId) {
  const idx = userPrograms.findIndex(p => p.id === progId);
  if (idx === -1) return;
  const name = userPrograms[idx].name;
  userPrograms.splice(idx, 1);
  savePrefs();
  scheduleCloudSave(true);
  renderHomePrograms();
  if (typeof showToast === "function") showToast(`Programme « ${name} » supprimé.`, "info");
}

function openProgramEditor(progId = null) {
  if (!currentUser) {
    if (typeof showToast === "function") showToast("Connectez-vous pour créer et enregistrer vos programmes.", "info");
    openAuthModal();
    return;
  }

  const errBox = document.getElementById("programEditorError");
  errBox.classList.add("hidden");
  errBox.textContent = "";

  if (progId) {
    const existing = userPrograms.find(p => p.id === progId);
    if (!existing) return;
    editingProgramId = progId;
    editingProgramDraft = JSON.parse(JSON.stringify(existing));
    document.getElementById("programEditorTitle").textContent = "Modifier le programme";
  } else {
    editingProgramId = null;
    editingProgramDraft = {
      id: `prog_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: "",
      streak: 0,
      bestStreak: 0,
      lastCompletedDay: null,
      steps: [
        {
          id: `st_${Date.now().toString(36)}`,
          exerciseType: "single_chord",
          count: 3,
          settings: captureExerciseSettings("single_chord")
        }
      ]
    };
    document.getElementById("programEditorTitle").textContent = "Nouveau programme";
  }

  document.getElementById("programNameInput").value = editingProgramDraft.name || "";
  renderProgramEditorSteps();
  document.getElementById("programEditorModal").classList.remove("hidden");
}

function closeProgramEditor() {
  document.getElementById("programEditorModal").classList.add("hidden");
  editingProgramId = null;
  editingProgramDraft = null;
}

function renderProgramEditorSteps() {
  const list = document.getElementById("programStepsList");
  if (!list || !editingProgramDraft) return;
  list.innerHTML = "";

  const exerciseOptionsHtml = Object.keys(VIEW_META)
    .map(k => `<option value="${k}">${escapeHtml(VIEW_META[k].title)}</option>`)
    .join("");

  editingProgramDraft.steps.forEach((step, idx) => {
    const card = document.createElement("div");
    card.className = "theme-card-alt rounded-2xl p-3 space-y-2";

    const topRow = document.createElement("div");
    topRow.className = "flex flex-wrap items-center gap-2";

    const numBadge = document.createElement("span");
    numBadge.className = "badge-accent w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0";
    numBadge.textContent = String(idx + 1);

    const exSelect = document.createElement("select");
    exSelect.className = "input-theme rounded-xl px-2.5 py-1.5 text-xs sm:text-sm font-semibold flex-1 min-w-[160px]";
    exSelect.innerHTML = exerciseOptionsHtml;
    exSelect.value = step.exerciseType;
    exSelect.addEventListener("change", () => {
      step.exerciseType = exSelect.value;
      step.settings = captureExerciseSettings(step.exerciseType);
      renderProgramEditorSteps();
    });

    const countWrap = document.createElement("label");
    countWrap.className = "flex items-center gap-1.5 text-xs font-semibold text-muted shrink-0";
    countWrap.innerHTML = `<span>×</span>`;
    const countInput = document.createElement("input");
    countInput.type = "number";
    countInput.min = "1";
    countInput.max = "30";
    countInput.value = String(step.count || 3);
    countInput.className = "input-theme w-14 rounded-xl px-2 py-1.5 text-xs sm:text-sm text-center font-mono font-bold";
    countInput.addEventListener("change", () => {
      const val = Math.max(1, Math.min(30, parseInt(countInput.value, 10) || 1));
      step.count = val;
      countInput.value = String(val);
    });
    countWrap.appendChild(countInput);

    topRow.append(numBadge, exSelect, countWrap);

    const bottomRow = document.createElement("div");
    bottomRow.className = "flex flex-wrap items-center justify-between gap-2 pt-0.5";

    const summary = document.createElement("div");
    summary.className = "text-[11px] sm:text-xs text-muted flex-1 min-w-[160px]";
    summary.textContent = summarizeStepSettings(step);

    const actions = document.createElement("div");
    actions.className = "flex items-center gap-1 shrink-0";

    const cfgBtn = document.createElement("button");
    cfgBtn.type = "button";
    cfgBtn.className = "btn-soft px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer";
    cfgBtn.textContent = "⚙ Régler";
    cfgBtn.addEventListener("click", () => openStepSettingsDrawer(idx));

    const upBtn = document.createElement("button");
    upBtn.type = "button";
    upBtn.className = "btn-soft w-7 h-7 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-35";
    upBtn.textContent = "↑";
    upBtn.disabled = idx === 0;
    upBtn.addEventListener("click", () => {
      if (idx === 0) return;
      const tmp = editingProgramDraft.steps[idx - 1];
      editingProgramDraft.steps[idx - 1] = editingProgramDraft.steps[idx];
      editingProgramDraft.steps[idx] = tmp;
      renderProgramEditorSteps();
    });

    const downBtn = document.createElement("button");
    downBtn.type = "button";
    downBtn.className = "btn-soft w-7 h-7 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-35";
    downBtn.textContent = "↓";
    downBtn.disabled = idx === editingProgramDraft.steps.length - 1;
    downBtn.addEventListener("click", () => {
      if (idx >= editingProgramDraft.steps.length - 1) return;
      const tmp = editingProgramDraft.steps[idx + 1];
      editingProgramDraft.steps[idx + 1] = editingProgramDraft.steps[idx];
      editingProgramDraft.steps[idx] = tmp;
      renderProgramEditorSteps();
    });

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-soft w-7 h-7 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-35";
    delBtn.textContent = "✕";
    delBtn.disabled = editingProgramDraft.steps.length <= 1;
    delBtn.addEventListener("click", () => {
      if (editingProgramDraft.steps.length <= 1) return;
      editingProgramDraft.steps.splice(idx, 1);
      renderProgramEditorSteps();
    });

    actions.append(cfgBtn, upBtn, downBtn, delBtn);
    bottomRow.append(summary, actions);
    card.append(topRow, bottomRow);
    list.appendChild(card);
  });
}

function openStepSettingsDrawer(stepIdx) {
  if (!editingProgramDraft || !editingProgramDraft.steps[stepIdx]) return;
  const step = editingProgramDraft.steps[stepIdx];
  savedLiveSettingsSnapshot = captureAllLiveSettings();
  editingProgramStepIndex = stepIdx;

  applyExerciseSettings(step.exerciseType, step.settings);
  document.getElementById("exerciseDrawerTitle").textContent = `Étape ${stepIdx + 1} — ${VIEW_META[step.exerciseType].title}`;
  document.querySelectorAll(".ex-settings-pane").forEach(p => p.classList.toggle("hidden", p.id !== `settings-${step.exerciseType}`));
  document.getElementById("applyExerciseSettingsBtn").textContent = "Enregistrer dans l'étape";
  openDrawer("exerciseDrawer", "exerciseDrawerBackdrop");
}

function finishStepSettingsDrawer(saveStep) {
  if (editingProgramStepIndex === null) return;
  if (saveStep && editingProgramDraft && editingProgramDraft.steps[editingProgramStepIndex]) {
    const step = editingProgramDraft.steps[editingProgramStepIndex];
    step.settings = captureExerciseSettings(step.exerciseType);
  }
  editingProgramStepIndex = null;
  if (savedLiveSettingsSnapshot) {
    restoreAllLiveSettings(savedLiveSettingsSnapshot);
    savedLiveSettingsSnapshot = null;
  }
  document.getElementById("applyExerciseSettingsBtn").textContent = "Appliquer et lancer un nouvel exercice";
  renderProgramEditorSteps();
}

function saveProgramFromEditor() {
  if (!editingProgramDraft) return;
  const name = (document.getElementById("programNameInput").value || "").trim();
  const errBox = document.getElementById("programEditorError");

  if (!name) {
    errBox.textContent = "Veuillez donner un nom à votre programme.";
    errBox.classList.remove("hidden");
    return;
  }
  if (!editingProgramDraft.steps.length) {
    errBox.textContent = "Ajoutez au moins une étape au programme.";
    errBox.classList.remove("hidden");
    return;
  }

  editingProgramDraft.name = name;
  if (editingProgramId) {
    const idx = userPrograms.findIndex(p => p.id === editingProgramId);
    if (idx !== -1) userPrograms[idx] = editingProgramDraft;
  } else {
    userPrograms.push(editingProgramDraft);
  }

  savePrefs();
  scheduleCloudSave(true);
  closeProgramEditor();
  renderHomePrograms();
  if (typeof showToast === "function") showToast(`Programme « ${name} » enregistré.`, "ok");
}

/* --- Exécution d'un programme (Mode Séance) --- */
function updateProgramSessionPill() {
  const pill = document.getElementById("programSessionPill");
  const label = document.getElementById("programSessionLabel");
  if (!pill || !label) return;
  if (!activeProgramSession) {
    pill.classList.add("hidden");
    pill.classList.remove("flex");
    return;
  }
  const prog = activeProgramSession.program;
  const stepIdx = activeProgramSession.stepIndex;
  const step = prog.steps[stepIdx];
  const curRep = Math.min(step.count, activeProgramSession.repIndex + 1);
  label.textContent = `${prog.name} · Étape ${stepIdx + 1}/${prog.steps.length} · ${curRep}/${step.count}`;
  pill.classList.remove("hidden");
  pill.classList.add("flex");
}

async function startProgramSession(progId) {
  const prog = userPrograms.find(p => p.id === progId);
  if (!prog || !prog.steps || !prog.steps.length) return;

  if (programTransitionTimer) {
    clearTimeout(programTransitionTimer);
    programTransitionTimer = null;
  }
  document.getElementById("programTransitionModal").classList.add("hidden");
  document.getElementById("programSummaryModal").classList.add("hidden");

  if (!savedPreProgramSettings) {
    savedPreProgramSettings = captureAllLiveSettings();
  }

  activeProgramSession = {
    program: JSON.parse(JSON.stringify(prog)),
    stepIndex: 0,
    repIndex: 0,
    startedAt: Date.now(),
    awaitingTransition: false,
    completionRecorded: false,
    lastSeenTotal: 0,
    lastSeenOk: 0,
    stepResults: prog.steps.map(st => ({
      exerciseType: st.exerciseType,
      target: Number(st.count) || 1,
      done: 0,
      ok: 0
    }))
  };

  await enterProgramStep(0);
}

async function enterProgramStep(stepIdx) {
  if (!activeProgramSession) return;
  const step = activeProgramSession.program.steps[stepIdx];
  if (!step) return;

  activeProgramSession.stepIndex = stepIdx;
  activeProgramSession.repIndex = 0;
  activeProgramSession.awaitingTransition = false;

  applyExerciseSettings(step.exerciseType, step.settings);
  switchView(step.exerciseType, true);

  const sc = scores[step.exerciseType] || { ok: 0, total: 0 };
  activeProgramSession.lastSeenTotal = sc.total;
  activeProgramSession.lastSeenOk = sc.ok;
  updateProgramSessionPill();
  await startNewExercise();
}

function handleProgramProgressCheck() {
  if (!activeProgramSession || activeProgramSession.awaitingTransition) return;
  const step = activeProgramSession.program.steps[activeProgramSession.stepIndex];
  if (!step || currentView !== step.exerciseType) return;

  const sc = scores[step.exerciseType];
  if (!sc || sc.total <= activeProgramSession.lastSeenTotal) return;

  const deltaTotal = sc.total - activeProgramSession.lastSeenTotal;
  const deltaOk = Math.max(0, sc.ok - activeProgramSession.lastSeenOk);
  activeProgramSession.lastSeenTotal = sc.total;
  activeProgramSession.lastSeenOk = sc.ok;

  const res = activeProgramSession.stepResults[activeProgramSession.stepIndex];
  res.done += deltaTotal;
  res.ok += deltaOk;

  // En dépistage de fautes (essai unique), chaque exercice fait avancer l'étape.
  // Dans tous les autres ateliers, seules les réussites font progresser le compteur.
  const isFaultsStep = step.exerciseType === "faults";
  const progressCount = isFaultsStep ? res.done : res.ok;
  activeProgramSession.repIndex = progressCount;
  updateProgramSessionPill();

  if (!isFaultsStep && deltaOk === 0 && typeof showToast === "function") {
    showToast("Exercice passé : il ne compte pas dans l'avancement du programme.", "info");
  }

  if (progressCount >= step.count) {
    activeProgramSession.awaitingTransition = true;
    clearAllTimers();
    if (programTransitionTimer) clearTimeout(programTransitionTimer);
    programTransitionTimer = setTimeout(() => {
      programTransitionTimer = null;
      if (!activeProgramSession) return;
      const nextIdx = activeProgramSession.stepIndex + 1;
      if (nextIdx < activeProgramSession.program.steps.length) {
        showProgramTransitionModal(nextIdx);
      } else {
        showProgramSummaryModal();
      }
    }, 950);
  }
}

function showProgramTransitionModal(nextIdx) {
  if (!activeProgramSession) return;
  const prevRes = activeProgramSession.stepResults[nextIdx - 1];
  const nextStep = activeProgramSession.program.steps[nextIdx];
  const totalSteps = activeProgramSession.program.steps.length;

  document.getElementById("progTransCompletedText").textContent =
    `Étape ${nextIdx}/${totalSteps} terminée · Score : ${prevRes.ok} / ${prevRes.done}`;
  document.getElementById("progTransNextTitle").textContent =
    `Étape ${nextIdx + 1}/${totalSteps} : ${VIEW_META[nextStep.exerciseType].title}`;
  document.getElementById("progTransNextMeta").textContent =
    `${nextStep.count} exercice(s) · ${summarizeStepSettings(nextStep)}`;

  document.getElementById("programTransitionModal").classList.remove("hidden");
}

function showProgramSummaryModal() {
  if (!activeProgramSession) return;
  const prog = activeProgramSession.program;
  const results = activeProgramSession.stepResults;
  const totalOk = results.reduce((s, r) => s + r.ok, 0);
  const totalDone = results.reduce((s, r) => s + r.done, 0);
  const elapsedSec = Math.max(1, Math.round((Date.now() - activeProgramSession.startedAt) / 1000));
  const min = Math.floor(elapsedSec / 60);
  const sec = elapsedSec % 60;
  const durStr = min > 0 ? `${min} min ${String(sec).padStart(2, "0")} s` : `${sec} s`;

  let streakRes = null;
  if (!activeProgramSession.completionRecorded) {
    activeProgramSession.completionRecorded = true;
    streakRes = recordProgramCompletion(prog.id, totalOk, totalDone);
  } else {
    const liveProg = userPrograms.find(p => p.id === prog.id);
    streakRes = { ...getProgramStreakInfo(liveProg), counted: totalOk > 0 };
  }

  document.getElementById("progSumTitle").textContent = prog.name;
  document.getElementById("progSumGlobalScore").textContent = `${totalOk} / ${totalDone}`;
  document.getElementById("progSumDuration").textContent = durStr;

  const streakEl = document.getElementById("progSumStreak");
  const streakSubEl = document.getElementById("progSumStreakSub");
  if (streakEl && streakRes) {
    const sCount = streakRes.activeStreak || 0;
    streakEl.textContent = `🔥 ${sCount} j`;
    if (streakSubEl) {
      if (!streakRes.counted) {
        streakSubEl.textContent = "Réussissez au moins 1 ex.";
      } else if (streakRes.bestStreak > sCount) {
        streakSubEl.textContent = `Record : ${streakRes.bestStreak} j`;
      } else {
        streakSubEl.textContent = sCount > 1 ? "Sans interruption !" : "Série lancée !";
      }
    }
  }

  const listEl = document.getElementById("progSumStepsList");
  listEl.innerHTML = "";
  results.forEach((r, idx) => {
    const row = document.createElement("div");
    row.className = "theme-card-alt rounded-xl px-3 py-2 flex items-center justify-between gap-2";
    row.innerHTML = `
      <span class="truncate"><strong>${idx + 1}.</strong> ${escapeHtml(VIEW_META[r.exerciseType].title)}</span>
      <span class="font-mono font-bold shrink-0">${r.ok} / ${r.done}</span>
    `;
    listEl.appendChild(row);
  });

  document.getElementById("programSummaryModal").classList.remove("hidden");
}

function resetExitProgramBtnState() {
  if (exitProgramConfirmTimer) {
    clearTimeout(exitProgramConfirmTimer);
    exitProgramConfirmTimer = null;
  }
  const btn = document.getElementById("exitProgramSessionBtn");
  if (btn) {
    btn.dataset.confirming = "0";
    btn.textContent = "Quitter";
    btn.classList.remove("bg-rose-600", "text-white");
    btn.classList.add("btn-soft");
  }
}

function exitProgramSession(returnHome = true) {
  resetExitProgramBtnState();
  if (programTransitionTimer) {
    clearTimeout(programTransitionTimer);
    programTransitionTimer = null;
  }
  clearAllTimers();
  if (isCapturingLoop) abortCaptureFlag = true;

  document.getElementById("programTransitionModal").classList.add("hidden");
  document.getElementById("programSummaryModal").classList.add("hidden");

  activeProgramSession = null;
  if (savedPreProgramSettings) {
    restoreAllLiveSettings(savedPreProgramSettings);
    savedPreProgramSettings = null;
  }
  updateProgramSessionPill();
  if (returnHome) switchView("home");
}

/* --- Apparence & Préférences --- */
const THEME_META_COLORS = {
  paper: "#f8fafc",
  ivory: "#f6f1e7",
  slate: "#111827",
  night: "#070b14"
};

function applyAppearance(theme, accent, font, staffSize) {
  const root = document.documentElement;
  if (theme) {
    root.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme && THEME_META_COLORS[theme]) {
      metaTheme.setAttribute("content", THEME_META_COLORS[theme]);
    }
  }
  if (accent) root.dataset.accent = accent;
  if (font) {
    root.dataset.font = font;
    const fontSel = document.getElementById("uiFontSelect");
    if (fontSel) fontSel.value = font;
    if (typeof currentView !== "undefined" && currentView !== "home" && typeof renderMainStaff === "function") {
      renderMainStaff();
    }
  }
  if (staffSize) {
    root.dataset.staff = staffSize;
    const staffSel = document.getElementById("uiStaffSizeSelect");
    if (staffSel) staffSel.value = staffSize;
    if (typeof currentView !== "undefined" && currentView !== "home" && typeof renderMainStaff === "function") {
      renderMainStaff();
    }
  }
  savePrefs();
}

function savePrefs() {
  if (isApplyingRemoteState || editingProgramStepIndex !== null) return;
  try {
    const prefs = collectCurrentPrefs();
    localStorage.setItem(getActivePrefsStorageKey(), JSON.stringify(prefs));
    scheduleCloudSave(false);
  } catch (_) {}
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(getActivePrefsStorageKey());
    if (!raw) return;
    applyPrefsObject(JSON.parse(raw));
  } catch (_) {}
}

/* --- Répertoire de progressions (lu depuis js/repertoire.js) & Catalogue visuel --- */
function getFilteredRepertoireProgressions() {
  const comp = document.getElementById("progFilterComposer").value;
  const style = document.getElementById("progFilterStyle").value;
  const work = document.getElementById("progFilterWork").value;
  const base = REPERTOIRE_PROGRESSIONS.filter(p =>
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

function updateRepertoireCountIndicators() {
  const total = REPERTOIRE_PROGRESSIONS.length;
  const sel = selectedRepertoireIds.size;
  const matchEl = document.getElementById("progCustomMatchCount");
  if (matchEl) {
    matchEl.textContent = `${getFilteredRepertoireProgressions().length} progression(s) active(s) (${sel}/${total} cochée(s) dans le catalogue).`;
  }
}

function syncProgSourceUI(source) {
  const isCustom = source === "custom";
  document.getElementById("progRandomOptions").classList.toggle("hidden", isCustom);
  document.getElementById("progCustomOptions").classList.toggle("hidden", !isCustom);
  updateRepertoireCountIndicators();
}

function populateProgFilters() {
  const fillSel = (id, values, allLabel = "Tous") => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const cur = sel.value || "ALL";
    sel.innerHTML = `<option value="ALL">${allLabel}</option>`;
    Array.from(new Set(values.filter(Boolean))).sort().forEach(v => {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = v;
      sel.appendChild(o);
    });
    if (Array.from(sel.options).some(o => o.value === cur)) sel.value = cur;
  };
  fillSel("progFilterComposer", REPERTOIRE_PROGRESSIONS.map(p => p.composer));
  fillSel("progFilterStyle", REPERTOIRE_PROGRESSIONS.map(p => p.style));
  fillSel("progFilterWork", REPERTOIRE_PROGRESSIONS.map(p => p.work));
  fillSel("repModalComposer", REPERTOIRE_PROGRESSIONS.map(p => p.composer), "Tous les compositeurs");
  fillSel("repModalStyle", REPERTOIRE_PROGRESSIONS.map(p => p.style), "Tous les styles");
  updateRepertoireCountIndicators();
}

function renderRepertoirePreviewStaff(svg, prog) {
  if (!svg || !prog || svg.dataset.rendered === "1") return;
  const refKey = prog.refKeyObj || (prog.mode === "minor"
    ? (ALL_KEYS.find(k => k.id === "A_min") || ALL_KEYS[0])
    : (ALL_KEYS.find(k => k.id === "C_maj") || ALL_KEYS[0]));

  const cols = prog.voicings.map((midis, idx) => {
    const info = identifyChordFromMidis(midis, refKey);
    return {
      midis,
      pcSpelling: (prog.spellings && prog.spellings[idx]) || info.pcSpelling,
      topTitle: info.chordName,
      subTitle: info.inversionName,
      noteColor: "#0f172a",
      titleColor: "#0f172a",
      subColor: "#64748b",
      drawStems: true,
      drawBarline: idx > 0
    };
  });

  renderStaffIntoSvg(svg, {
    columns: cols,
    singleClef: null,
    showLyrics: false,
    keySigFifths: refKey.fifths || 0,
    keyObj: refKey,
    trackCourtesyAccidentals: true
  });
  svg.dataset.rendered = "1";
}

function buildImslpUrl(prog) {
  if (!prog) return "https://imslp.org/";
  if (prog.scoreRef && /^https?:\/\//i.test(prog.scoreRef)) {
    return prog.scoreRef;
  }
  const composerParts = String(prog.composer || "").trim().split(/\s+/);
  const lastName = composerParts.length ? composerParts[composerParts.length - 1] : "";
  const workStr = String(prog.work || prog.title || "").trim();
  const catMatch = workStr.match(/\b(BWV|K\.|KV|Op\.|Hob\.|D\.|RV|HWV|S\.|L\.|Wq\.)\s*\d+[a-z]?/i);
  const query = catMatch
    ? `${lastName} ${catMatch[0].replace(/\s+/g, " ")}`.trim()
    : `${lastName} ${workStr}`.trim();
  return `https://www.google.com/search?q=${encodeURIComponent(`site:imslp.org ${query}`)}`;
}

function buildRepertoireInfoHtml(prog, includeHeader = false) {
  const imslpUrl = buildImslpUrl(prog);
  const origKey = prog.refKeyObj ? prog.refKeyObj.label : (prog.mode === "minor" ? "Mineur" : "Majeur");
  const isLocalImage = Boolean(prog.scoreRef && !/^https?:\/\//i.test(prog.scoreRef));

  const headerHtml = includeHeader
    ? `<div class="font-semibold">${escapeHtml(prog.composer || "—")} — ${escapeHtml(prog.work || prog.title)} <span class="text-muted font-normal">(tonalité d'origine : ${escapeHtml(origKey)})</span></div>`
    : "";

  const locHtml = prog.location
    ? `<div class="text-muted">${includeHeader ? "" : "<strong>Emplacement :</strong> "}${escapeHtml(prog.location)}</div>`
    : `<div class="text-muted">Extrait issu du répertoire harmonique.</div>`;

  const imgHtml = isLocalImage
    ? `<div class="pt-1.5"><img src="${escapeHtml(prog.scoreRef)}" alt="Extrait de partition" class="max-w-full rounded-lg border" style="border-color: var(--border-color);" onerror="this.style.display='none'" /></div>`
    : "";

  const linkHtml = `
    <div class="pt-1">
      <a href="${escapeHtml(imslpUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 font-semibold underline underline-offset-2 hover:opacity-80" style="color: var(--accent);">
        <span>📄 Voir la partition sur IMSLP</span><span aria-hidden="true">↗</span>
      </a>
    </div>
  `;

  return `${headerHtml}${locHtml}${linkHtml}${imgHtml}`;
}

function getModalFilteredProgressions() {
  const q = (document.getElementById("repSearchInput").value || "").trim().toLowerCase();
  const comp = document.getElementById("repModalComposer").value;
  const style = document.getElementById("repModalStyle").value;
  const mode = document.getElementById("repModalMode").value;

  return REPERTOIRE_PROGRESSIONS.filter(p => {
    if (repModalOnlySelected && !selectedRepertoireIds.has(p.id)) return false;
    if (comp && comp !== "ALL" && p.composer !== comp) return false;
    if (style && style !== "ALL" && p.style !== style) return false;
    if (mode && mode !== "ALL" && p.mode !== mode) return false;
    if (q) {
      const hay = `${p.title} ${p.composer} ${p.work} ${p.style}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updateRepModalHeaderAndFooter(shownCount) {
  const total = REPERTOIRE_PROGRESSIONS.length;
  const sel = selectedRepertoireIds.size;
  document.getElementById("repModalCountBadge").textContent = `${sel} / ${total} cochée(s)`;
  document.getElementById("repModalFilteredInfo").textContent = `${shownCount} affichée(s) sur ${total}`;
  document.getElementById("repModalFooterSummary").textContent =
    sel > 0
      ? `${sel} progression(s) sélectionnée(s) pour le tirage du répertoire.`
      : "Aucune progression cochée (toutes seront utilisées par défaut).";
  updateRepertoireCountIndicators();
}

function renderRepertoireCatalog() {
  const listEl = document.getElementById("repModalList");
  if (!listEl) return;
  if (repStaffObserver) {
    repStaffObserver.disconnect();
    repStaffObserver = null;
  }

  const items = getModalFilteredProgressions();
  listEl.innerHTML = "";
  updateRepModalHeaderAndFooter(items.length);

  if (!items.length) {
    listEl.innerHTML = `<div class="text-center py-10 text-sm text-muted">Aucune progression ne correspond à vos filtres.</div>`;
    return;
  }

  const supportsIO = typeof IntersectionObserver !== "undefined";
  if (supportsIO) {
    repStaffObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const svg = entry.target;
          const prog = REPERTOIRE_PROGRESSIONS.find(p => p.id === svg.dataset.progId);
          if (prog) renderRepertoirePreviewStaff(svg, prog);
          repStaffObserver.unobserve(svg);
        }
      });
    }, { root: listEl, rootMargin: "240px 0px" });
  }

  items.forEach(prog => {
    const isChecked = selectedRepertoireIds.has(prog.id);
    const card = document.createElement("div");
    card.className = `rounded-2xl border p-3 sm:p-4 space-y-2.5 transition ${isChecked ? "theme-card" : "theme-card-alt opacity-80"}`;
    if (isChecked) card.style.borderColor = "var(--accent)";

    const header = document.createElement("div");
    header.className = "flex flex-wrap items-center justify-between gap-2";

    const leftLabel = document.createElement("label");
    leftLabel.className = "flex items-start gap-2.5 cursor-pointer min-w-0 flex-1";

    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = isChecked;
    cb.className = "mt-1 w-4 h-4 shrink-0 cursor-pointer";
    cb.addEventListener("change", () => {
      if (cb.checked) selectedRepertoireIds.add(prog.id);
      else selectedRepertoireIds.delete(prog.id);
      card.className = `rounded-2xl border p-3 sm:p-4 space-y-2.5 transition ${cb.checked ? "theme-card" : "theme-card-alt opacity-80"}`;
      card.style.borderColor = cb.checked ? "var(--accent)" : "";
      savePrefs();
      updateRepModalHeaderAndFooter(items.length);
    });

    const meta = document.createElement("div");
    meta.className = "min-w-0";
    const keyBadgeLabel = prog.refKeyObj ? prog.refKeyObj.label : (prog.mode === "minor" ? "Mineur" : "Majeur");
    meta.innerHTML = `
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="text-sm sm:text-base font-bold">${escapeHtml(prog.title)}</span>
        <span class="badge-accent px-2 py-0.5 rounded-full text-[11px] font-semibold">${escapeHtml(keyBadgeLabel)} · ${prog.voicings.length} accords</span>
      </div>
      <div class="text-xs text-muted truncate">
        ${escapeHtml(prog.composer || "—")}${prog.work ? ` · ${escapeHtml(prog.work)}` : ""}${prog.style ? ` · ${escapeHtml(prog.style)}` : ""}
      </div>
    `;
    leftLabel.append(cb, meta);

    const actions = document.createElement("div");
    actions.className = "flex items-center gap-1.5 shrink-0";

    const infoBox = document.createElement("div");
    infoBox.className = "hidden theme-card-alt rounded-xl px-3 py-2 text-xs leading-relaxed border-l-4 space-y-1";
    infoBox.style.borderLeftColor = "var(--accent)";
    if (prog.location || prog.work || prog.composer) {
      infoBox.innerHTML = buildRepertoireInfoHtml(prog, false);
      const infoBtn = document.createElement("button");
      infoBtn.type = "button";
      infoBtn.title = "Voir d'où est tirée cette progression et ouvrir sur IMSLP";
      infoBtn.className = "btn-soft w-7 h-7 rounded-xl text-xs font-bold cursor-pointer flex items-center justify-center";
      infoBtn.textContent = "?";
      infoBtn.addEventListener("click", () => {
        const isOpen = !infoBox.classList.contains("hidden");
        infoBox.classList.toggle("hidden", isOpen);
        infoBtn.classList.toggle("btn-accent", !isOpen);
        infoBtn.classList.toggle("btn-soft", isOpen);
      });
      actions.appendChild(infoBtn);
    }

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "btn-soft px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer";
    playBtn.textContent = "▶ Écouter";
    playBtn.addEventListener("click", async () => {
      const ok = await ensureAudioContext();
      if (!ok) return;
      const now = audioCtx.currentTime + 0.05;
      prog.voicings.forEach((midis, idx) => {
        playPianoChordVoiced(midis, now + idx * 1.25, 1.15);
      });
    });

    const practiceBtn = document.createElement("button");
    practiceBtn.type = "button";
    practiceBtn.className = "btn-accent px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer";
    practiceBtn.textContent = "Travailler";
    practiceBtn.addEventListener("click", async () => {
      document.getElementById("progSourceSelect").value = "custom";
      syncProgSourceUI("custom");
      savePrefs();
      closeRepertoireModal();
      if (currentView !== "progression") switchView("progression");
      if (isPlayingAudio || isCalibrating) return;
      clearAllTimers();
      if (isCapturingLoop) {
        abortCaptureFlag = true;
        await new Promise(r => setTimeout(r, 80));
      }
      document.getElementById("lastCaptureText").textContent = "Dernière analyse : —";
      generateProgressionExercise(prog);
      updateExerciseHeader();
      renderMainStaff();
      syncExerciseButtons();
      await playExerciseAudio(false);
    });

    actions.append(playBtn, practiceBtn);
    header.append(leftLabel, actions);

    const staffWrap = document.createElement("div");
    staffWrap.className = "staff-container w-full overflow-hidden rounded-xl p-1.5";
    const svg = createSvgEl("svg", {
      viewBox: "0 0 820 270",
      className: "w-full h-auto block select-none"
    });
    svg.setAttribute("class", "w-full h-auto block select-none");
    svg.dataset.progId = prog.id;
    staffWrap.appendChild(svg);

    card.append(header, infoBox, staffWrap);
    listEl.appendChild(card);

    if (repStaffObserver) {
      repStaffObserver.observe(svg);
    } else {
      renderRepertoirePreviewStaff(svg, prog);
    }
  });
}

function openRepertoireModal() {
  const modal = document.getElementById("repertoireModal");
  if (!modal) return;
  modal.classList.remove("hidden");
  renderRepertoireCatalog();
}

function closeRepertoireModal() {
  const modal = document.getElementById("repertoireModal");
  if (!modal) return;
  modal.classList.add("hidden");
  if (repStaffObserver) {
    repStaffObserver.disconnect();
    repStaffObserver = null;
  }
}

/* --- Navigation & orchestration UI --- */
const VIEW_META = {
  single_chord:   { title: "1. Accords isolés",          sub: "Reproduisez l'accord entendu avec son renversement exact." },
  progression:    { title: "2. Progressions d'accords",  sub: "Enchaînez chaque accord dans l'ordre avec la bonne basse." },
  melody:         { title: "3. Dictées mélodiques",      sub: "Reproduisez la mélodie note par note (ou à 2 voix) au piano." },
  interval:       { title: "4. Intervalles",             sub: "Identifiez au piano ou chantez l'intervalle demandé." },
  sight_singing:  { title: "5. Déchiffrage chanté",      sub: "Chantez à vue dans l'une des 7 clés, avec ou sans écoute interne." },
  faults:         { title: "6. Dépistage de fautes",     sub: "Touchez sur la partition les colonnes où vous entendez une erreur." },
  chord_arpeggio: { title: "7. Arpèges chantés",         sub: "Chantez successivement chaque note de l'accord affiché (notes ou basse chiffrée)." }
};

function switchView(view, fromProgram = false) {
  if (!fromProgram && activeProgramSession) {
    exitProgramSession(false);
  }
  clearAllTimers();
  if (isCapturingLoop) abortCaptureFlag = true;
  currentView = view;

  const isEx = Boolean(VIEW_META[view]);
  const inProgram = Boolean(activeProgramSession && isEx);

  document.body.classList.toggle("exercise-mode", isEx);
  document.getElementById("view-home").classList.toggle("hidden", isEx);
  document.getElementById("view-exercise").classList.toggle("hidden", !isEx);

  const mainEl = document.getElementById("mainContainer");
  if (mainEl) {
    mainEl.className = isEx
      ? "flex-1 w-full max-w-7xl mx-auto px-2 sm:px-3 py-1.5 sm:py-2 flex flex-col min-h-0"
      : "flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col";
  }

  const brandText = document.getElementById("navBrandText");
  if (brandText) brandText.classList.toggle("sm:inline", !isEx);
  document.getElementById("quickNavSelect").classList.toggle("hidden", !isEx || inProgram);
  document.getElementById("openExerciseDrawerBtn").classList.toggle("hidden", !isEx || inProgram);
  document.getElementById("exKeyPill").classList.toggle("hidden", !isEx);
  document.getElementById("exScoreBadge").classList.toggle("hidden", !isEx);
  updateProgramSessionPill();

  const listenPill = document.getElementById("listenStatePill");
  if (listenPill) {
    listenPill.classList.toggle("hidden", !isEx);
    listenPill.classList.toggle("flex", isEx);
  }

  document.getElementById("quickNavSelect").value = view;

  if (!isEx) {
    releaseScreenWakeLock();
    renderHomePrograms();
  } else {
    acquireScreenWakeLock();
    document.getElementById("exerciseDrawerTitle").textContent = `Paramètres — ${VIEW_META[view].title}`;
    document.querySelectorAll(".ex-settings-pane").forEach(p => p.classList.toggle("hidden", p.id !== `settings-${view}`));

    const progInfoPanel = document.getElementById("progInfoPanel");
    if (progInfoPanel) progInfoPanel.classList.add("hidden");

    const showVocal = view === "sight_singing" || view === "chord_arpeggio" || (view === "interval" && intervalSubmode === "voice");
    document.getElementById("vocalLiveBox").classList.toggle("hidden", !showVocal);
    const showBeatBar = view === "sight_singing" && document.getElementById("sightRhythmModeSelect").value === "imposed";
    document.getElementById("sightBeatBar").classList.toggle("hidden", !showBeatBar);

    const isFaults = view === "faults";
    document.getElementById("btnCaptureEx").classList.toggle("hidden", isFaults);
    document.getElementById("btnSkipEx").classList.toggle("hidden", isFaults);
    document.getElementById("btnValidateFaults").classList.toggle("hidden", !isFaults);
    document.getElementById("btnPlayCorrectFaults").classList.toggle("hidden", !isFaults);
    document.getElementById("btnPlayFaultyAgain").classList.toggle("hidden", !isFaults);
    document.getElementById("faultExplanations").classList.add("hidden");

    if (!isFaults) {
      requestMicIfNeeded(true);
    }

    prepareExerciseForCurrentView();
    updateExerciseHeader();
    renderMainStaff();
    syncExerciseButtons();
    setFeedback("Cliquez sur <strong>Nouveau</strong> pour lancer l'écoute.", "info");
  }
}

function prepareExerciseForCurrentView() {
  if (currentView === "single_chord") generateSingleChordExercise();
  else if (currentView === "progression") generateProgressionExercise();
  else if (currentView === "melody") generateMelodyExercise();
  else if (currentView === "interval") generateIntervalExercise();
  else if (currentView === "sight_singing") generateSightSingingExercise();
  else if (currentView === "faults") generateFaultExercise();
  else if (currentView === "chord_arpeggio") generateChordArpeggioExercise();
}

async function startNewExercise() {
  if (activeProgramSession && activeProgramSession.awaitingTransition) return;
  if (isPlayingAudio || isCalibrating) return;
  clearAllTimers();
  if (isCapturingLoop) {
    abortCaptureFlag = true;
    await new Promise(r => setTimeout(r, 80));
  }
  document.getElementById("faultExplanations").classList.add("hidden");
  const progInfoPanel = document.getElementById("progInfoPanel");
  if (progInfoPanel) progInfoPanel.classList.add("hidden");
  document.getElementById("lastCaptureText").textContent = "Dernière analyse : —";
  prepareExerciseForCurrentView();
  updateExerciseHeader();
  renderMainStaff();
  syncExerciseButtons();
  await playExerciseAudio(false);
}

function skipOrRevealExercise() {
  if (!hasPendingWork() || isPlayingAudio) return;
  clearAllTimers();
  if (isCapturingLoop) abortCaptureFlag = true;

  if (currentView === "single_chord" && singleChordTask) {
    singleChordTask.status = "err";
    singleChordTask.validatedNotes = [...singleChordTask.notes];
    scores.single_chord.total += 1;
    setFeedback(`Révélé : <strong>${escapeHtml(singleChordTask.chordName)}</strong> (${escapeHtml(singleChordTask.inversionName)}).`, "warn");
  } else if (currentView === "progression" && progStep < progTasks.length) {
    const ch = progTasks[progStep];
    ch.status = "err";
    ch.validatedNotes = [...ch.notes];
    progStep += 1;
    if (progStep >= progTasks.length) scores.progression.total += 1;
    setFeedback(`Accord révélé : <strong>${escapeHtml(ch.chordName)}</strong> (${escapeHtml(ch.inversionName)}).`, "warn");
  } else if (currentView === "melody" && melodyTask) {
    melodyTask.status = "err";
    melodyTask.validatedMask = melodyTask.validatedMask.map(() => true);
    scores.melody.total += 1;
    setFeedback("Dictée mélodique révélée sur la portée.", "warn");
  } else if (currentView === "interval" && intervalTask) {
    intervalTask.status = "err";
    scores.interval.total += 1;
    setFeedback(`Intervalle révélé : <strong>${escapeHtml(intervalTask.intervalObj.name)}</strong> (${escapeHtml(intervalTask.note1Name)} – ${escapeHtml(intervalTask.note2Name)}).`, "warn");
  } else if (currentView === "sight_singing" && sightTask) {
    sightTask.status = "err";
    sightTask.validatedMask = sightTask.notes.map(() => true);
    scores.sight_singing.total += 1;
    setFeedback("Déchiffrage passé.", "warn");
  } else if (currentView === "chord_arpeggio" && arpTask) {
    arpTask.status = "err";
    scores.chord_arpeggio.total += 1;
    setFeedback(`Accord révélé : <strong>${escapeHtml(arpTask.chordName)}</strong> (${escapeHtml(arpTask.inversionName)}) — ${arpTask.singOrder.map(m => midiToName(m)).join(" → ")}.`, "warn");
  }
  updateExerciseHeader();
  renderMainStaff();
  syncExerciseButtons();
}

function validateFaultsSelection() {
  if (!faultTask || faultTask.validated) return;
  faultTask.validated = true;
  let exact = faultTask.userSelected.size === faultTask.faultIndices.size;
  if (exact) {
    for (const i of faultTask.faultIndices) if (!faultTask.userSelected.has(i)) exact = false;
  }
  scores.faults.total += 1;
  if (exact) scores.faults.ok += 1;

  const expBox = document.getElementById("faultExplanations");
  expBox.innerHTML = faultTask.faultDetails.map(d => `<div>• ${escapeHtml(d.text)}</div>`).join("");
  expBox.classList.remove("hidden");

  setFeedback(
    exact
      ? "Parfait ! Toutes les fautes ont été repérées sans erreur."
      : `Dépistage terminé : ${faultTask.faultDetails.length} faute(s) au total (vert : trouvées, rouge : manquées ou fausses alertes).`,
    exact ? "ok" : "warn"
  );
  updateExerciseHeader();
  renderMainStaff();
  syncExerciseButtons();
}

function updateExerciseHeader() {
  const keyEl = document.getElementById("exKeyPill");
  if (keyEl) keyEl.textContent = activeKeyObj.label;

  const sc = scores[currentView];
  const scoreEl = document.getElementById("exScoreBadge");
  if (sc && scoreEl) scoreEl.textContent = `${sc.ok} / ${sc.total}`;
  saveUserScores(false);

  const infoBtn = document.getElementById("btnProgInfo");
  if (infoBtn) {
    const hasInfo = currentView === "progression" && Boolean(currentRepertoireProg);
    infoBtn.classList.toggle("hidden", !hasInfo);
  }

  handleProgramProgressCheck();
}

function toggleProgInfoPanel(forceState) {
  const panel = document.getElementById("progInfoPanel");
  const content = document.getElementById("progInfoContent");
  if (!panel || !content) return;
  if (!currentRepertoireProg) {
    panel.classList.add("hidden");
    return;
  }
  const willOpen = typeof forceState === "boolean" ? forceState : panel.classList.contains("hidden");
  if (willOpen) {
    content.innerHTML = buildRepertoireInfoHtml(currentRepertoireProg, true);
  }
  panel.classList.toggle("hidden", !willOpen);
}

function syncExerciseButtons() {
  const busy = isPlayingAudio || isCapturingLoop || isCalibrating;
  const pending = hasPendingWork();
  const isRhythmicSight = currentView === "sight_singing" && sightTask && sightTask.rhythmMode === "imposed";

  const btnReplay = document.getElementById("btnReplayEx");
  const btnCapture = document.getElementById("btnCaptureEx");

  if (isRhythmicSight) {
    btnReplay.textContent = "↻ Départ";
    btnCapture.textContent = sightTask.status === "ok" ? "▶ Relancer" : "▶ Décompte";
    btnCapture.classList.remove("btn-soft");
    btnCapture.classList.add("btn-accent");
  } else {
    btnReplay.textContent = "↻ Réécouter";
    btnCapture.textContent = "🎤 Écouter";
    btnCapture.classList.remove("btn-accent");
    btnCapture.classList.add("btn-soft");
  }

  document.getElementById("btnNewEx").disabled = isPlayingAudio || isCalibrating;
  btnReplay.disabled = isPlayingAudio || isCalibrating;
  btnCapture.disabled = busy || !isMicReady || (!pending && !isRhythmicSight);
  document.getElementById("btnSkipEx").disabled = isPlayingAudio || isCalibrating || !pending;
  document.getElementById("btnValidateFaults").disabled = !faultTask || faultTask.validated || isPlayingAudio;
  document.getElementById("btnPlayCorrectFaults").disabled = !faultTask || isPlayingAudio;
  document.getElementById("btnPlayFaultyAgain").disabled = !faultTask || isPlayingAudio;
}

function openDrawer(drawerId, backdropId) {
  const d = document.getElementById(drawerId);
  const b = document.getElementById(backdropId);
  b.classList.remove("hidden");
  requestAnimationFrame(() => {
    b.classList.remove("opacity-0");
    d.classList.remove("translate-x-full");
  });
}

function closeDrawer(drawerId, backdropId) {
  const d = document.getElementById(drawerId);
  const b = document.getElementById(backdropId);
  b.classList.add("opacity-0");
  d.classList.add("translate-x-full");
  setTimeout(() => b.classList.add("hidden"), 220);
  if (drawerId === "exerciseDrawer" && editingProgramStepIndex !== null) {
    finishStepSettingsDrawer(false);
  }
}

function updateAudioSlidersUI() {
  const vol = Number(document.getElementById("volRange").value) || 1.35;
  const rev = Number(document.getElementById("revRange").value);
  const revVal = Number.isFinite(rev) ? rev : 0.15;
  const pre = Number(document.getElementById("preampRange").value) || 8;
  const thr = Number(document.getElementById("threshRange").value) || 0.03;
  const tol = Number(document.getElementById("vocalTolRange").value) || 70;

  document.getElementById("volLabel").textContent = `${Math.round(vol * 100)} %`;
  document.getElementById("revLabel").textContent = `${Math.round(revVal * 100)} %`;
  document.getElementById("a4Label").textContent = String(getA4Freq());
  document.getElementById("preampLabel").textContent = `×${pre}`;
  const thrPct = rmsToPct(thr);
  document.getElementById("threshLabel").textContent = `${thrPct} %`;
  document.getElementById("drawerThreshText").textContent = `Seuil : ${thrPct} %`;
  document.getElementById("drawerThreshMarker").style.left = `${Math.min(98, Math.max(1, thrPct))}%`;
  document.getElementById("vocalTolLabel").textContent = `±${tol} cents`;
  document.getElementById("vocalToleranceLabel").textContent = `Voix (±${tol} c)`;

  if (masterGainNode && audioCtx) masterGainNode.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.02);
  if (pianoReverbWet && audioCtx) pianoReverbWet.gain.setTargetAtTime(revVal, audioCtx.currentTime, 0.02);
  if (preampGainNode && audioCtx) preampGainNode.gain.setTargetAtTime(pre, audioCtx.currentTime, 0.02);
}

function buildCheckboxGrids() {
  // Remplit les bornes de tessiture du déchiffrage chanté (MIDI 36 à 84, cohérent avec midiToName)
  ["sightMinNoteSelect", "sightMaxNoteSelect"].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    sel.innerHTML = `<option value="auto" selected>Auto (clé)</option>`;
    for (let m = 36; m <= 84; m++) {
      const opt = document.createElement("option");
      opt.value = String(m);
      opt.textContent = midiToName(m);
      sel.appendChild(opt);
    }
  });

  [
    { id: "singleQualityGrid", cls: "single-qual-cb" },
    { id: "progQualityGrid", cls: "prog-qual-cb" },
    { id: "arpQualityGrid", cls: "arp-qual-cb" }
  ].forEach(({ id, cls }) => {
    const c = document.getElementById(id);
    c.innerHTML = "";
    CHORD_QUALITIES.forEach(q => {
      const lbl = document.createElement("label");
      lbl.className = "theme-card-alt rounded-xl px-2.5 py-2 text-xs font-medium flex items-center gap-2 cursor-pointer";
      const cb = document.createElement("input");
      cb.type = "checkbox"; cb.value = q.id; cb.checked = q.defaultChecked; cb.className = cls;
      cb.addEventListener("change", () => { if (!document.querySelectorAll(`.${cls}:checked`).length) cb.checked = true; });
      const sp = document.createElement("span");
      sp.textContent = q.name;
      lbl.append(cb, sp);
      c.appendChild(lbl);
    });
  });

  const ivGrid = document.getElementById("intervalGrid");
  if (ivGrid) {
    ivGrid.innerHTML = "";
    INTERVAL_CATALOG.forEach(iv => {
      const lbl = document.createElement("label");
      lbl.title = iv.name;
      lbl.className = "theme-card-alt rounded-lg px-2 py-1.5 text-xs font-medium flex items-center gap-1.5 cursor-pointer";
      const cb = document.createElement("input");
      cb.type = "checkbox"; cb.value = iv.id; cb.checked = iv.defaultChecked; cb.className = "interval-cb";
      cb.addEventListener("change", () => { if (!document.querySelectorAll(".interval-cb:checked").length) cb.checked = true; });
      const sp = document.createElement("span");
      sp.textContent = iv.short;
      lbl.append(cb, sp);
      ivGrid.appendChild(lbl);
    });
  }

  [
    { id: "melodyStepGrid", cls: "mel-step-cb" },
    { id: "sightStepGrid", cls: "sight-step-cb" }
  ].forEach(({ id, cls }) => {
    const c = document.getElementById(id);
    if (!c) return;
    c.innerHTML = "";
    MELODIC_STEPS.forEach(st => {
      const lbl = document.createElement("label");
      lbl.className = "theme-card-alt rounded-lg px-2 py-1.5 text-[11px] font-medium flex items-center gap-1 cursor-pointer";
      const cb = document.createElement("input");
      cb.type = "checkbox"; cb.value = String(st.semi); cb.checked = st.def; cb.className = cls;
      cb.addEventListener("change", () => { if (!document.querySelectorAll(`.${cls}:checked`).length) cb.checked = true; });
      const sp = document.createElement("span");
      sp.textContent = st.label;
      lbl.append(cb, sp);
      c.appendChild(lbl);
    });
  });

  const cellGrid = document.getElementById("sightRhythmCellGrid");
  if (cellGrid) {
    cellGrid.innerHTML = "";
    RHYTHM_CELLS.forEach(cell => {
      const lbl = document.createElement("label");
      lbl.dataset.meterType = cell.meterType;
      lbl.className = "rhythm-cell-item theme-card-alt rounded-lg px-2 py-1.5 text-[11px] font-medium flex items-center gap-1.5 cursor-pointer";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = cell.id;
      cb.checked = cell.defaultChecked;
      cb.dataset.meterType = cell.meterType;
      cb.className = "rhythm-cell-cb";
      cb.addEventListener("change", () => {
        const sameTypeChecked = document.querySelectorAll(`.rhythm-cell-cb[data-meter-type="${cell.meterType}"]:checked`);
        if (!sameTypeChecked.length) cb.checked = true;
        savePrefs();
      });
      const sp = document.createElement("span");
      sp.textContent = cell.label;
      lbl.append(cb, sp);
      cellGrid.appendChild(lbl);
    });
    syncRhythmCellGridVisibility();
  }
}

function syncRhythmCellGridVisibility() {
  const meterId = document.getElementById("sightMeterSelect").value || "4/4";
  const meter = SIGHT_METERS[meterId] || SIGHT_METERS["4/4"];
  const heading = document.getElementById("sightRhythmCellsHeading");
  if (heading) {
    heading.textContent = meter.type === "compound"
      ? "Cellules rythmiques (ternaire)"
      : "Cellules rythmiques (binaire)";
  }
  document.querySelectorAll(".rhythm-cell-item").forEach(el => {
    el.classList.toggle("hidden", el.dataset.meterType !== meter.type);
  });
}

function syncSightRhythmUI(mode) {
  const isImposed = mode === "imposed";
  document.getElementById("sightRhythmDrawerOptions").classList.toggle("hidden", !isImposed);
  if (currentView === "sight_singing") {
    document.getElementById("sightBeatBar").classList.toggle("hidden", !isImposed);
  }
}

function wireEvents() {
  document.getElementById("navHomeBtn").addEventListener("click", () => switchView("home"));
  document.getElementById("quickNavSelect").addEventListener("change", e => switchView(e.target.value));
  document.querySelectorAll("[data-goto]").forEach(btn => btn.addEventListener("click", () => switchView(btn.dataset.goto)));

  document.getElementById("navMicBtn").addEventListener("click", () => requestMicIfNeeded(false));
  document.getElementById("calibrateSilenceBtn").addEventListener("click", calibrateSilence);

  document.getElementById("openExerciseDrawerBtn").addEventListener("click", () => openDrawer("exerciseDrawer", "exerciseDrawerBackdrop"));
  document.getElementById("closeExerciseDrawerBtn").addEventListener("click", () => closeDrawer("exerciseDrawer", "exerciseDrawerBackdrop"));
  document.getElementById("exerciseDrawerBackdrop").addEventListener("click", () => closeDrawer("exerciseDrawer", "exerciseDrawerBackdrop"));

  document.getElementById("openGlobalDrawerBtn").addEventListener("click", () => openDrawer("globalDrawer", "globalDrawerBackdrop"));

  /* --- Événements Programmes d'entraînement --- */
  document.getElementById("homeNewProgramBtn").addEventListener("click", () => openProgramEditor(null));
  document.getElementById("homeProgramsLoginBtn").addEventListener("click", openAuthModal);
  document.getElementById("closeProgramEditorBtn").addEventListener("click", closeProgramEditor);
  document.getElementById("cancelProgramEditorBtn").addEventListener("click", closeProgramEditor);
  document.getElementById("programEditorModal").addEventListener("click", e => {
    if (e.target.id === "programEditorModal") closeProgramEditor();
  });
  document.getElementById("addProgramStepBtn").addEventListener("click", () => {
    if (!editingProgramDraft) return;
    editingProgramDraft.steps.push({
      id: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      exerciseType: "single_chord",
      count: 3,
      settings: captureExerciseSettings("single_chord")
    });
    renderProgramEditorSteps();
  });
  document.getElementById("saveProgramBtn").addEventListener("click", saveProgramFromEditor);

  const exitProgramBtn = document.getElementById("exitProgramSessionBtn");
  if (exitProgramBtn) {
    exitProgramBtn.addEventListener("click", () => {
      if (exitProgramBtn.dataset.confirming !== "1") {
        exitProgramBtn.dataset.confirming = "1";
        exitProgramBtn.textContent = "Quitter ?";
        exitProgramBtn.classList.remove("btn-soft");
        exitProgramBtn.classList.add("bg-rose-600", "text-white");
        if (exitProgramConfirmTimer) clearTimeout(exitProgramConfirmTimer);
        exitProgramConfirmTimer = setTimeout(() => {
          resetExitProgramBtnState();
        }, 4000);
        return;
      }
      exitProgramSession(true);
    });
  }
  document.getElementById("progTransQuitBtn").addEventListener("click", () => exitProgramSession(true));
  document.getElementById("progTransContinueBtn").addEventListener("click", () => {
    document.getElementById("programTransitionModal").classList.add("hidden");
    if (activeProgramSession) enterProgramStep(activeProgramSession.stepIndex + 1);
  });
  document.getElementById("progSumHomeBtn").addEventListener("click", () => exitProgramSession(true));
  document.getElementById("progSumRestartBtn").addEventListener("click", () => {
    if (!activeProgramSession) return;
    const progId = activeProgramSession.program.id;
    startProgramSession(progId);
  });

  /* --- Événements Comptes utilisateurs --- */
  const navAccountBtn = document.getElementById("navAccountBtn");
  if (navAccountBtn) navAccountBtn.addEventListener("click", openAuthModal);
  const closeAuthModalBtn = document.getElementById("closeAuthModalBtn");
  if (closeAuthModalBtn) closeAuthModalBtn.addEventListener("click", closeAuthModal);
  const authModal = document.getElementById("authModal");
  if (authModal) {
    authModal.addEventListener("click", e => {
      if (e.target.id === "authModal") closeAuthModal();
    });
  }
  const authTabLogin = document.getElementById("authTabLogin");
  if (authTabLogin) authTabLogin.addEventListener("click", () => setAuthModalMode("login"));
  const authTabRegister = document.getElementById("authTabRegister");
  if (authTabRegister) authTabRegister.addEventListener("click", () => setAuthModalMode("register"));
  const authForm = document.getElementById("authForm");
  if (authForm) authForm.addEventListener("submit", handleAuthFormSubmit);
  const authLogoutBtn = document.getElementById("authLogoutBtn");
  if (authLogoutBtn) authLogoutBtn.addEventListener("click", logoutCurrentUser);
  const authResetScoresBtn = document.getElementById("authResetScoresBtn");
  if (authResetScoresBtn) {
    authResetScoresBtn.addEventListener("click", () => {
      if (!resetScoresConfirmTimer) {
        authResetScoresBtn.textContent = "Confirmer la réinitialisation ?";
        resetScoresConfirmTimer = setTimeout(() => {
          resetScoresConfirmTimer = null;
          authResetScoresBtn.textContent = "Réinitialiser mes scores";
        }, 4000);
        return;
      }
      clearTimeout(resetScoresConfirmTimer);
      resetScoresConfirmTimer = null;
      authResetScoresBtn.textContent = "Réinitialiser mes scores";
      Object.keys(scores).forEach(k => { scores[k] = { ok: 0, total: 0 }; });
      saveUserScores(true);
      updateExerciseHeader();
      renderAuthProfileScores();
      if (typeof showToast === "function") showToast("Scores réinitialisés.", "info");
    });
  }
  const authDeleteAccountBtn = document.getElementById("authDeleteAccountBtn");
  if (authDeleteAccountBtn) {
    authDeleteAccountBtn.addEventListener("click", () => {
      if (!deleteAccountConfirmTimer) {
        authDeleteAccountBtn.textContent = "Confirmer la suppression définitive ?";
        authDeleteAccountBtn.className = "px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-600 text-white cursor-pointer";
        deleteAccountConfirmTimer = setTimeout(() => {
          resetDeleteAccountBtnState();
        }, 4500);
        return;
      }
      clearTimeout(deleteAccountConfirmTimer);
      deleteAccountConfirmTimer = null;
      deleteCurrentUserAccount();
    });
  }

  const homeOpenCatalogBtn = document.getElementById("homeOpenCatalogBtn");
  if (homeOpenCatalogBtn) homeOpenCatalogBtn.addEventListener("click", openRepertoireModal);
  document.getElementById("closeGlobalDrawerBtn").addEventListener("click", () => closeDrawer("globalDrawer", "globalDrawerBackdrop"));
  document.getElementById("globalDrawerBackdrop").addEventListener("click", () => closeDrawer("globalDrawer", "globalDrawerBackdrop"));

  /* --- Resynchronisation automatique au retour de la connexion --- */
  window.addEventListener("online", () => {
    if (isCloudEnabled() && currentUser && currentUser.mode === "cloud" && (cloudSyncOffline || cloudSyncDirty)) {
      scheduleCloudSave(true);
    }
  });

  /* --- Raccourcis clavier : Échap (fermer tiroirs/modales), Espace (réécouter), Entrée (nouveau) --- */
  document.addEventListener("keydown", e => {
    const exDrawerOpen = !document.getElementById("exerciseDrawerBackdrop").classList.contains("hidden");
    const glDrawerOpen = !document.getElementById("globalDrawerBackdrop").classList.contains("hidden");
    const repModalOpen = !document.getElementById("repertoireModal").classList.contains("hidden");
    const authModalOpen = !document.getElementById("authModal").classList.contains("hidden");
    const progEditorOpen = !document.getElementById("programEditorModal").classList.contains("hidden");
    const progTransOpen = !document.getElementById("programTransitionModal").classList.contains("hidden");
    const progSumOpen = !document.getElementById("programSummaryModal").classList.contains("hidden");

    if (e.key === "Escape") {
      if (exDrawerOpen) { closeDrawer("exerciseDrawer", "exerciseDrawerBackdrop"); return; }
      if (glDrawerOpen) { closeDrawer("globalDrawer", "globalDrawerBackdrop"); return; }
      if (repModalOpen) { closeRepertoireModal(); return; }
      if (authModalOpen) { closeAuthModal(); return; }
      if (progEditorOpen) { closeProgramEditor(); return; }
      return;
    }

    const anyOverlayOpen = exDrawerOpen || glDrawerOpen || repModalOpen || authModalOpen || progEditorOpen || progTransOpen || progSumOpen;
    if (anyOverlayOpen || currentView === "home") return;

    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON" || tag === "A") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.code === "Space") {
      e.preventDefault();
      if (!isPlayingAudio && !isCalibrating) playExerciseAudio(false);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (!isPlayingAudio && !isCalibrating) startNewExercise();
    }
  });

  let resizeTimer = null;
  const handleViewportResize = () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (currentView !== "home" && typeof renderMainStaff === "function") renderMainStaff();
    }, 120);
  };
  window.addEventListener("resize", handleViewportResize);
  window.addEventListener("orientationchange", handleViewportResize);

  document.getElementById("applyExerciseSettingsBtn").addEventListener("click", () => {
    if (editingProgramStepIndex !== null) {
      finishStepSettingsDrawer(true);
      closeDrawer("exerciseDrawer", "exerciseDrawerBackdrop");
      return;
    }
    savePrefs();
    closeDrawer("exerciseDrawer", "exerciseDrawerBackdrop");
    startNewExercise();
  });

  document.getElementById("btnNewEx").addEventListener("click", startNewExercise);
  document.getElementById("btnReplayEx").addEventListener("click", () => playExerciseAudio(false));
  document.getElementById("btnCaptureEx").addEventListener("click", () => startExerciseCapture(false));
  document.getElementById("btnSkipEx").addEventListener("click", skipOrRevealExercise);
  document.getElementById("btnValidateFaults").addEventListener("click", validateFaultsSelection);
  document.getElementById("btnPlayCorrectFaults").addEventListener("click", () => playExerciseAudio(false, true));
  document.getElementById("btnPlayFaultyAgain").addEventListener("click", () => playExerciseAudio(false, false));

  document.getElementById("intervalSubmodeSelect").addEventListener("change", e => {
    intervalSubmode = e.target.value === "voice" ? "voice" : "piano";
    if (currentView === "interval") {
      document.getElementById("vocalLiveBox").classList.toggle("hidden", intervalSubmode !== "voice");
    }
    savePrefs();
  });

  document.getElementById("sightWithLyricsToggle").addEventListener("change", e => {
    sightWithLyrics = e.target.checked;
    savePrefs();
    if (currentView === "sight_singing") renderMainStaff();
  });
  document.getElementById("sightRhythmModeSelect").addEventListener("change", e => {
    syncSightRhythmUI(e.target.value);
    savePrefs();
  });
  document.getElementById("sightMeterSelect").addEventListener("change", () => {
    syncRhythmCellGridVisibility();
    savePrefs();
  });
  document.getElementById("sightBpmRange").addEventListener("input", e => {
    document.getElementById("sightBpmLabel").textContent = `${e.target.value} BPM`;
    savePrefs();
  });
  document.querySelectorAll(".rpreset-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const meterId = document.getElementById("sightMeterSelect").value || "4/4";
      const meter = SIGHT_METERS[meterId] || SIGHT_METERS["4/4"];
      const preset = btn.dataset.rpreset;
      document.querySelectorAll(`.rhythm-cell-cb[data-meter-type="${meter.type}"]`).forEach(cb => {
        const cell = RHYTHM_CELLS.find(c => c.id === cb.value);
        if (cell) cb.checked = cell.preset.includes(preset);
      });
      savePrefs();
    });
  });
  document.getElementById("sightMetronomeClickToggle").addEventListener("change", savePrefs);
  document.getElementById("sightClefSelect").addEventListener("change", savePrefs);
  document.getElementById("sightInternalSelect").addEventListener("change", savePrefs);
  const sightMinSel = document.getElementById("sightMinNoteSelect");
  const sightMaxSel = document.getElementById("sightMaxNoteSelect");
  if (sightMinSel && sightMaxSel) {
    sightMinSel.addEventListener("change", () => {
      if (sightMinSel.value !== "auto" && sightMaxSel.value !== "auto" && Number(sightMinSel.value) > Number(sightMaxSel.value)) {
        sightMaxSel.value = sightMinSel.value;
      }
      savePrefs();
    });
    sightMaxSel.addEventListener("change", () => {
      if (sightMinSel.value !== "auto" && sightMaxSel.value !== "auto" && Number(sightMaxSel.value) < Number(sightMinSel.value)) {
        sightMinSel.value = sightMaxSel.value;
      }
      savePrefs();
    });
  }

  document.getElementById("arpDisplaySelect").addEventListener("change", () => {
    savePrefs();
    renderMainStaff();
  });
  document.getElementById("arpOrderSelect").addEventListener("change", savePrefs);

  document.querySelectorAll(".qpreset-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const cls = btn.dataset.qtarget === "single" ? "single-qual-cb" : btn.dataset.qtarget === "arp" ? "arp-qual-cb" : "prog-qual-cb";
      const preset = btn.dataset.qpreset;
      document.querySelectorAll(`.${cls}`).forEach(cb => {
        const q = CHORD_QUALITIES.find(x => x.id === cb.value);
        if (q) cb.checked = q.preset.includes(preset);
      });
    });
  });
  document.querySelectorAll(".ipreset-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const preset = btn.dataset.ipreset;
      document.querySelectorAll(".interval-cb").forEach(cb => {
        const iv = INTERVAL_CATALOG.find(x => x.id === cb.value);
        if (iv) cb.checked = iv.preset.includes(preset);
      });
    });
  });
  document.querySelectorAll(".step-preset-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const cls = btn.dataset.stepTarget === "mel" ? "mel-step-cb" : "sight-step-cb";
      const preset = btn.dataset.stepPreset;
      document.querySelectorAll(`.${cls}`).forEach(cb => {
        const st = MELODIC_STEPS.find(x => String(x.semi) === cb.value);
        if (st) cb.checked = st.preset.includes(preset);
      });
    });
  });

  document.getElementById("progSourceSelect").addEventListener("change", e => {
    syncProgSourceUI(e.target.value);
    savePrefs();
  });
  const btnProgInfo = document.getElementById("btnProgInfo");
  if (btnProgInfo) btnProgInfo.addEventListener("click", () => toggleProgInfoPanel());
  const closeProgInfoBtn = document.getElementById("closeProgInfoBtn");
  if (closeProgInfoBtn) closeProgInfoBtn.addEventListener("click", () => toggleProgInfoPanel(false));
  document.getElementById("btnOpenRepBrowserFromDrawer").addEventListener("click", () => {
    if (editingProgramStepIndex === null) {
      closeDrawer("exerciseDrawer", "exerciseDrawerBackdrop");
    }
    openRepertoireModal();
  });
  document.getElementById("closeRepModalBtn").addEventListener("click", closeRepertoireModal);
  document.getElementById("repModalCancelBtn").addEventListener("click", closeRepertoireModal);
  document.getElementById("repertoireModal").addEventListener("click", e => {
    if (e.target.id === "repertoireModal") closeRepertoireModal();
  });
  document.getElementById("repModalApplyBtn").addEventListener("click", () => {
    document.getElementById("progSourceSelect").value = "custom";
    syncProgSourceUI("custom");
    savePrefs();
    closeRepertoireModal();
    if (editingProgramStepIndex === null && currentView === "progression") startNewExercise();
  });
  ["repSearchInput", "repModalComposer", "repModalStyle", "repModalMode"].forEach(id => {
    const evt = id === "repSearchInput" ? "input" : "change";
    document.getElementById(id).addEventListener(evt, renderRepertoireCatalog);
  });
  document.getElementById("repSelectFilteredBtn").addEventListener("click", () => {
    getModalFilteredProgressions().forEach(p => selectedRepertoireIds.add(p.id));
    savePrefs();
    renderRepertoireCatalog();
  });
  document.getElementById("repDeselectFilteredBtn").addEventListener("click", () => {
    getModalFilteredProgressions().forEach(p => selectedRepertoireIds.delete(p.id));
    savePrefs();
    renderRepertoireCatalog();
  });
  document.getElementById("repOnlySelectedToggle").addEventListener("click", () => {
    repModalOnlySelected = !repModalOnlySelected;
    const btn = document.getElementById("repOnlySelectedToggle");
    btn.className = `px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${repModalOnlySelected ? "btn-accent" : "btn-soft"}`;
    renderRepertoireCatalog();
  });
  ["progFilterComposer", "progFilterStyle", "progFilterWork"].forEach(id => {
    document.getElementById(id).addEventListener("change", updateRepertoireCountIndicators);
  });
  document.getElementById("melodyVoiceModeSelect").addEventListener("change", e => {
    const is2V = e.target.value === "2";
    document.getElementById("melody1VOptions").classList.toggle("hidden", is2V);
    document.getElementById("melody2VOptions").classList.toggle("hidden", !is2V);
  });
  document.getElementById("melodyTempoRange").addEventListener("input", e => {
    document.getElementById("melodyTempoLabel").textContent = `${e.target.value} BPM`;
  });

  document.querySelectorAll("[data-set-theme]").forEach(btn => btn.addEventListener("click", () => applyAppearance(btn.dataset.setTheme, null, null, null)));
  document.querySelectorAll("[data-set-accent]").forEach(btn => btn.addEventListener("click", () => applyAppearance(null, btn.dataset.setAccent, null, null)));
  document.getElementById("uiFontSelect").addEventListener("change", e => applyAppearance(null, null, e.target.value, null));
  document.getElementById("uiStaffSizeSelect").addEventListener("change", e => applyAppearance(null, null, null, e.target.value));
  ["volRange", "revRange", "a4Input", "preampRange", "threshRange", "vocalTolRange"].forEach(id => {
    document.getElementById(id).addEventListener("input", () => { updateAudioSlidersUI(); savePrefs(); });
  });
  ["autoListenToggle", "keySelect", "instrumentSelect"].forEach(id => {
    document.getElementById(id).addEventListener("change", savePrefs);
  });

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && audioCtx && (audioCtx.state === "suspended" || audioCtx.state === "interrupted")) {
      audioCtx.resume().catch(() => {});
    }
    if (document.hidden) {
      releaseScreenWakeLock();
    } else if (typeof currentView !== "undefined" && VIEW_META[currentView]) {
      acquireScreenWakeLock();
    }
  });

  /* Déverrouille uniquement la lecture audio au premier toucher (le micro est demandé uniquement à l'entrée d'un atelier d'écoute) */
  document.addEventListener("pointerdown", () => {
    ensureAudioContext();
  }, { once: true });

  const staffContainer = document.querySelector("#view-exercise .staff-container");
  if (staffContainer) {
    let touchStartX = null;
    let touchStartY = null;
    let touchStartTime = 0;

    staffContainer.addEventListener("touchstart", e => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchStartTime = Date.now();
    }, { passive: true });

    staffContainer.addEventListener("touchend", e => {
      if (touchStartX === null || touchStartY === null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStartX;
      const dy = t.clientY - touchStartY;
      const dt = Date.now() - touchStartTime;
      touchStartX = null;
      touchStartY = null;

      if (Math.abs(dx) > 75 && Math.abs(dx) > Math.abs(dy) * 1.6 && dt < 500) {
        if (!isPlayingAudio && !isCalibrating) startNewExercise();
        return;
      }

      if (
        Math.abs(dx) < 12 &&
        Math.abs(dy) < 12 &&
        dt < 300 &&
        currentView !== "faults" &&
        !isPlayingAudio &&
        !isCalibrating
      ) {
        playExerciseAudio(false);
      }
    }, { passive: true });
  }
}

function observeListenStateForHalo() {
  const dot = document.getElementById("listenStateDot");
  const text = document.getElementById("listenStateText");
  if (!dot || !text || typeof MutationObserver === "undefined") return;
  const syncHalo = () => {
    const label = (text.textContent || "").toLowerCase();
    const isListening = label.includes("écoute") || label.includes("chantez") || label.includes("note ");
    dot.classList.toggle("animate-ping", isListening);
    dot.classList.toggle("bg-emerald-500", isListening);
  };
  new MutationObserver(syncHalo).observe(text, { childList: true, characterData: true, subtree: true });
}

function observeVocalCentsForTuner() {
  const centsEl = document.getElementById("vocalCentsReadout");
  const needle = document.getElementById("vocalTunerNeedle");
  if (!centsEl || !needle || typeof MutationObserver === "undefined") return;
  const syncNeedle = () => {
    const raw = (centsEl.textContent || "").replace("c", "").trim();
    const val = parseFloat(raw);
    if (!Number.isFinite(val)) {
      needle.style.left = "50%";
      needle.className = "absolute top-0.5 bottom-0.5 left-1/2 -translate-x-1/2 w-2 rounded-full bg-slate-400 transition-[left,background-color] duration-75";
      return;
    }
    const clamped = Math.max(-50, Math.min(50, val));
    const pct = 50 + (clamped / 50) * 44;
    const isInTune = Math.abs(val) <= 20;
    needle.style.left = `${pct}%`;
    needle.className = `absolute top-0.5 bottom-0.5 -translate-x-1/2 w-2 rounded-full transition-[left,background-color] duration-75 ${isInTune ? "bg-emerald-500" : "bg-amber-500"}`;
  };
  new MutationObserver(syncNeedle).observe(centsEl, { childList: true, characterData: true, subtree: true });
}

function init() {
  buildCheckboxGrids();
  loadPrefs();
  populateProgFilters();
  updateAudioSlidersUI();
  updateAccountUI();
  renderHomePrograms();
  wireEvents();
  observeListenStateForHalo();
  observeVocalCentsForTuner();
  switchView("home");
  restoreAuthSession().then(() => {
    if (!isCloudEnabled() && currentUser) {
      loadPrefs();
      updateAudioSlidersUI();
    }
    updateAccountUI();
    renderHomePrograms();
    updateExerciseHeader();
  });

  // Enregistre le Service Worker pour le mode hors-ligne (HTTPS / localhost uniquement)
  if ("serviceWorker" in navigator && (window.location.protocol === "https:" || window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

window.addEventListener("load", init);