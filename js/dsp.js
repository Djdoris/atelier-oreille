/* =========================================================================
   MODULE DSP : ANALYSEUR SPECTRAL CHROMA/BASSE & DÉTECTEUR VOCAL
   ========================================================================= */

/**
 * Analyseur polyphonique amélioré pour piano acoustique :
 * - Plage étendue 55 Hz – 2650 Hz (La1 = MIDI 33 à Mi6 = MIDI 88, au-dessus du 50 Hz secteur)
 * - Extraction des pics locaux FFT (±45 cents)
 * - Récupération des secondes serrées uniquement dans le médium/aigu (résolution FFT suffisante)
 * - Filtre anti-fuite spectrale dans le grave (évite les fausses secondes mineures sur la basse)
 * - Atténuation harmonique plafonnée en amplitude (évite d'effacer une vraie voix intérieure)
 * - Détection de basse avec support harmonique (2f0/3f0) et fondamentale obligatoire
 */
function analyzeChordFromPowerSpectrum() {
  const empty = { chroma: new Float32Array(12), bassMidi: null, dominantMidi: null, activeNotes: [] };
  if (!analyserNode || !audioCtx) return empty;

  const bins = new Float32Array(analyserNode.frequencyBinCount);
  analyserNode.getFloatFrequencyData(bins);
  const binHz = audioCtx.sampleRate / analyserNode.fftSize;
  const minBin = Math.max(2, Math.floor(55 / binHz));
  const maxBin = Math.min(bins.length - 3, Math.ceil(2650 / binHz));

  const dbVals = [];
  for (let k = minBin; k <= maxBin; k++) {
    if (Number.isFinite(bins[k]) && bins[k] > -140) dbVals.push(bins[k]);
  }
  if (!dbVals.length) return empty;
  dbVals.sort((a, b) => a - b);
  const medianDb = dbVals[Math.floor(dbVals.length / 2)];
  const gateDb = Math.max(-92, medianDb + 8.5);

  const midiPower = new Float64Array(97);
  const isStrictPeak = new Uint8Array(97);

  // Passe 1 : pics locaux stricts avec interpolation parabolique (tolérance ±45 cents)
  for (let k = minBin + 1; k < maxBin - 1; k++) {
    const y0 = bins[k - 1], y1 = bins[k], y2 = bins[k + 1];
    if (y1 >= gateDb && y1 >= y0 && y1 >= y2) {
      const denom = y0 - 2 * y1 + y2;
      const delta = Math.abs(denom) > 1e-6 ? Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / denom)) : 0;
      const freq = (k + delta) * binHz;
      const mf = freqToMidiFloat(freq);
      const m = Math.round(mf);
      if (Math.abs((mf - m) * 100) <= 45 && m >= 33 && m <= 88) {
        const pwr = Math.pow(10, y1 / 10);
        if (pwr > midiPower[m]) {
          midiPower[m] = pwr;
          isStrictPeak[m] = 1;
        }
      }
    }
  }

  // Passe 2 : récupération des secondes serrées UNIQUEMENT dans le médium/aigu (m >= 58)
  // où l'écart d'un demi-ton dépasse 2,2 bins FFT (évite de lire la jupe d'une basse grave).
  const a4 = typeof getA4Freq === "function" ? getA4Freq() : 440;
  const semiRatio = Math.pow(2, 1 / 12) - 1;
  for (let m = 58; m <= 88; m++) {
    if (isStrictPeak[m]) continue;
    const fTarget = a4 * Math.pow(2, (m - 69) / 12);
    if (fTarget * semiRatio < 2.2 * binHz) continue;

    const kCenter = Math.round(fTarget / binHz);
    if (kCenter <= minBin + 2 || kCenter >= maxBin - 2) continue;

    let bestDb = -Infinity;
    let bestK = kCenter;
    for (let k = kCenter - 1; k <= kCenter + 1; k++) {
      const freqK = k * binHz;
      const cents = Math.abs((freqToMidiFloat(freqK) - m) * 100);
      if (cents <= 32 && bins[k] > bestDb) {
        bestDb = bins[k];
        bestK = k;
      }
    }
    if (bestDb < gateDb + 3.5) continue;

    // Écarte une simple pente d'un bin voisin nettement plus fort (> 6 dB)
    const maxAdjDb = Math.max(bins[bestK - 1], bins[bestK + 1]);
    if (maxAdjDb - bestDb > 6.0) continue;

    let localMin = Infinity;
    for (let j = Math.max(minBin, bestK - 3); j <= Math.min(maxBin, bestK + 3); j++) {
      if (bins[j] < localMin) localMin = bins[j];
    }
    if (bestDb - localMin >= 6.0) {
      midiPower[m] = Math.pow(10, bestDb / 10) * 0.80;
    }
  }

  // Conversion en amplitude
  const midiAmp = new Float64Array(97);
  let maxRawAmp = 0;
  for (let m = 33; m <= 88; m++) {
    if (midiPower[m] > 0) {
      midiAmp[m] = Math.sqrt(midiPower[m]);
      if (midiAmp[m] > maxRawAmp) maxRawAmp = midiAmp[m];
    }
  }
  if (maxRawAmp <= 0) return empty;

  // Filtre anti-fuite spectrale dans le grave (m <= 55) :
  // Si un demi-ton adjacent à une basse plus forte n'a pas son propre 2e harmonique (m+12)
  // bien défini (là où la résolution FFT est doublée), c'est un lobe spectral de la basse.
  const ampBeforeLeakFilter = Float64Array.from(midiAmp);
  for (let m = 33; m <= 55; m++) {
    const a = ampBeforeLeakFilter[m];
    if (a <= 0) continue;
    const leftA = m > 33 ? ampBeforeLeakFilter[m - 1] : 0;
    const rightA = m < 88 ? ampBeforeLeakFilter[m + 1] : 0;
    const strongNeighbor = leftA >= rightA ? m - 1 : m + 1;
    const neighborA = Math.max(leftA, rightA);

    if (neighborA > a) {
      const ownOct = ampBeforeLeakFilter[m + 12];
      const neighborOct = ampBeforeLeakFilter[strongNeighbor + 12];
      const hasOwnOctaveSupport =
        isStrictPeak[m + 12] &&
        ownOct >= maxRawAmp * 0.10 &&
        ownOct >= neighborOct * 0.35;
      if (!hasOwnOctaveSupport) {
        midiAmp[m] = 0;
      }
    }
  }

  // Atténuation harmonique plafonnée en amplitude (ne détruit pas les voix intérieures)
  const cleanedAmp = Float64Array.from(midiAmp);
  const harmRules = [
    { semi: 12, coef: 0.24 }, // Octave (2f0)
    { semi: 19, coef: 0.24 }, // Quinte + octave (3f0)
    { semi: 24, coef: 0.14 }, // Double octave (4f0)
    { semi: 28, coef: 0.12 }, // Tierce majeure + 2 oct. (5f0)
    { semi: 31, coef: 0.08 }  // Quinte + 2 oct. (6f0)
  ];
  for (let m = 33; m <= 76; m++) {
    const baseA = cleanedAmp[m];
    if (baseA <= 0) continue;
    for (const h of harmRules) {
      const hm = m + h.semi;
      if (hm <= 88 && cleanedAmp[hm] > 0) {
        // Si la note supérieure possède elle-même son harmonique d'octave, elle est probablement
        // jouée réellement à la main droite : on réduit la soustraction de moitié.
        const hasOwnOctave = (hm + 12 <= 88) && (midiAmp[hm + 12] >= maxRawAmp * 0.08);
        const effCoef = hasOwnOctave ? h.coef * 0.50 : h.coef;
        cleanedAmp[hm] = Math.max(0, cleanedAmp[hm] - baseA * effCoef);
      }
    }
  }

  // Profil Chroma en amplitude normalisée (énergie combinée par classe de hauteur)
  const chromaEnergy = new Float64Array(12);
  let dominantMidi = null;
  let maxCleanAmp = 0;
  for (let m = 33; m <= 88; m++) {
    const a = cleanedAmp[m];
    if (a <= 0) continue;
    chromaEnergy[m % 12] += a * a;
    if (a > maxCleanAmp) {
      maxCleanAmp = a;
      dominantMidi = m;
    }
  }

  const chroma = new Float32Array(12);
  let maxChromaAmp = 0;
  for (let pc = 0; pc < 12; pc++) {
    chroma[pc] = Math.sqrt(chromaEnergy[pc]);
    if (chroma[pc] > maxChromaAmp) maxChromaAmp = chroma[pc];
  }
  if (maxChromaAmp <= 0) return empty;
  for (let pc = 0; pc < 12; pc++) chroma[pc] /= maxChromaAmp;

  // Détection de basse fiable : fondamentale obligatoire + bonus harmonique borné (2f0/3f0)
  let bassMidi = null;
  for (let m = 33; m <= 72; m++) {
    const rawAmp = midiAmp[m] / maxRawAmp;
    if (rawAmp < 0.065) continue; // Garde-fou anti-basse fantôme (sous-harmonique sans f0)

    const pc = m % 12;
    if (chroma[pc] < 0.12) continue;

    const a2 = (m + 12 <= 88) ? (midiAmp[m + 12] / maxRawAmp) : 0;
    const a3 = (m + 19 <= 88) ? (midiAmp[m + 19] / maxRawAmp) : 0;

    // Écarte un bruit très faible sous une note forte sans support de 3e harmonique
    if (rawAmp < 0.085 && a2 > rawAmp * 6.5 && a3 < 0.05) continue;

    const lowBoost = m < 58 ? 1 + (58 - m) * 0.04 : 1.0;
    const effAmp =
      rawAmp * lowBoost +
      0.28 * Math.min(rawAmp * 3.0, a2) +
      0.18 * Math.min(rawAmp * 2.5, a3);

    const minReq = (a2 >= 0.08 && a3 >= 0.06) ? 0.13 : 0.16;
    if (effAmp >= minReq) {
      bassMidi = m;
      break;
    }
  }
  if (bassMidi === null) bassMidi = dominantMidi;

  const activeNotes = [];
  for (let pc = 0; pc < 12; pc++) {
    if (chroma[pc] >= 0.14) activeNotes.push(pcToName(pc));
  }

  return { chroma, bassMidi, dominantMidi, activeNotes };
}

// Buffer temporel réutilisé pour lire la fin de analyserNode (évite le retard de fftSize = 16384 et les allocations GC)
let _vocalTdBuf = null;

/**
 * Détecteur vocal par autocorrélation avec interpolation parabolique (80 Hz – 1050 Hz).
 * Lit uniquement la fin du buffer temporel (les ~28 ms les plus récentes) afin d'éliminer
 * le retard lié au grand fftSize (16384) utilisé pour la reconnaissance d'accords au piano.
 */
function detectVocalPitch(options = {}) {
  if (!analyserNode || !audioCtx) return null;
  const minCorr = typeof options.minCorr === "number" ? options.minCorr : 0.62;
  const rmsFactor = typeof options.rmsFactor === "number" ? options.rmsFactor : 0.55;

  const fftSize = analyserNode.fftSize;
  if (!_vocalTdBuf || _vocalTdBuf.length !== fftSize) {
    _vocalTdBuf = new Float32Array(fftSize);
  }
  analyserNode.getFloatTimeDomainData(_vocalTdBuf);

  const sr = audioCtx.sampleRate;
  const minLag = Math.floor(sr / 1050);
  const maxLag = Math.ceil(sr / 80);
  const corrWin = Math.min(768, Math.max(512, Math.round(sr * 0.016))); // ~16 ms
  const winLen = Math.min(fftSize, corrWin + maxLag + 2);
  const effMaxLag = Math.min(maxLag, winLen - corrWin - 1);
  if (effMaxLag <= minLag + 1) return null;

  // Vue sans copie sur les échantillons les plus récents
  const recent = _vocalTdBuf.subarray(fftSize - winLen);
  const rms = computeRms(recent);
  const thresh = Math.max(0.006, (Number(document.getElementById("threshRange").value) || 0.03) * rmsFactor);
  if (rms < thresh) return null;

  let bestLag = -1;
  let bestCorr = 0;
  let norm0 = 0;
  for (let i = 0; i < corrWin; i++) {
    const a = recent[i];
    norm0 += a * a;
  }
  if (norm0 < 1e-7) return null;

  const corrs = new Float32Array(effMaxLag + 2);
  for (let lag = minLag; lag <= effMaxLag; lag++) {
    let sum = 0;
    let normLag = 0;
    for (let i = 0; i < corrWin; i++) {
      const a = recent[i];
      const b = recent[i + lag];
      sum += a * b;
      normLag += b * b;
    }
    const denom = Math.sqrt(norm0 * normLag);
    const c = denom > 1e-8 ? sum / denom : 0;
    corrs[lag] = c;
    if (c > bestCorr) {
      bestCorr = c;
      bestLag = lag;
    }
  }

  if (bestCorr < minCorr || bestLag <= minLag || bestLag >= effMaxLag) return null;

  const y0 = corrs[bestLag - 1];
  const y1 = corrs[bestLag];
  const y2 = corrs[bestLag + 1];
  const denom = y0 - 2 * y1 + y2;
  const delta = Math.abs(denom) > 1e-6 ? Math.max(-0.5, Math.min(0.5, (0.5 * (y0 - y2)) / denom)) : 0;
  const freq = sr / (bestLag + delta);
  if (freq < 80 || freq > 1050) return null;

  const midiFloat = freqToMidiFloat(freq);
  const nearestMidi = Math.round(midiFloat);
  const cents = (midiFloat - nearestMidi) * 100;
  return { freq, midiFloat, nearestMidi, cents, pc: ((nearestMidi % 12) + 12) % 12, rms, corr: bestCorr };
}

function analyzeSingleNoteFast() {
  const sp = analyzeChordFromPowerSpectrum();
  if (sp.dominantMidi !== null) return sp.dominantMidi;
  return sp.bassMidi;
}