/* =========================================================================
   MOTEUR RÉPERTOIRE : LECTURE 24 TONALITÉS, ANALYSE & VÉRIFICATEUR AUTO
   ========================================================================= */
const _REP_NOTE_BASE_PC = {
  c: 0, do: 0,
  d: 2, re: 2, "ré": 2,
  e: 4, mi: 4,
  f: 5, fa: 5,
  g: 7, sol: 7,
  a: 9, la: 9,
  b: 11, si: 11
};

const _REP_NOTE_STEP = {
  c: 0, do: 0,
  d: 1, re: 1, "ré": 1,
  e: 2, mi: 2,
  f: 3, fa: 3,
  g: 4, sol: 4,
  a: 5, la: 5,
  b: 6, si: 6
};

const _REP_ACC_OFFSET = {
  "": 0,
  "#": 1, "♯": 1,
  "##": 2, "x": 2, "𝄪": 2,
  "b": -1, "♭": -1,
  "bb": -2, "𝄫": -2
};

/**
 * Convertit une chaîne d'accord (ex. "C3 G E C" ou "Eb3 Bb G Eb") en tableau MIDI trié
 * tout en conservant l'orthographe diatonique exacte (step + altération) écrite par l'utilisateur.
 */
function parseVoiceLockedChord(chordStr, contextLabel) {
  const tokens = String(chordStr || "").trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2) {
    return { error: `${contextLabel} : accord trop court ("${chordStr}", au moins 2 notes requises).`, midis: [], pcSpelling: null };
  }

  const midis = [];
  const pcSpelling = {};
  let prevMidi = null;

  for (let i = 0; i < tokens.length; i++) {
    const raw = tokens[i];
    const match = raw.match(/^(do|r[eé]|mi|fa|sol|la|si|[a-g])(##|bb|x|𝄪|𝄫|[#♯b♭])?(-?\d)?$/i);
    if (!match) {
      return { error: `${contextLabel} : note inconnue "${raw}" dans "${chordStr}".`, midis: [], pcSpelling: null };
    }

    const nameKey = match[1].toLowerCase();
    const accStr = match[2] || "";
    const octStr = match[3];
    const basePc = _REP_NOTE_BASE_PC[nameKey];
    const step = _REP_NOTE_STEP[nameKey];
    const accOff = _REP_ACC_OFFSET[accStr];
    const pc = ((basePc + accOff) % 12 + 12) % 12;

    let midi;
    if (octStr !== undefined) {
      const oct = Number(octStr);
      midi = (oct + 1) * 12 + basePc + accOff;
    } else if (prevMidi === null) {
      midi = 4 * 12 + basePc + accOff;
    } else {
      const prevPc = ((prevMidi % 12) + 12) % 12;
      let diff = (pc - prevPc + 12) % 12;
      if (diff === 0) diff = 12;
      midi = prevMidi + diff;
    }

    if (midi < 24 || midi > 96) {
      return { error: `${contextLabel} : note "${raw}" hors tessiture piano (MIDI ${midi}).`, midis: [], pcSpelling: null };
    }

    midis.push(midi);
    pcSpelling[pc] = { step, accOffset: accOff, accStr: accOffsetToStr(accOff) };
    prevMidi = midi;
  }

  // Conserve toutes les voix (y compris unissons et octaves) pour le mode vocal vertical
  const voiceMidis = [...midis].sort((a, b) => a - b);
  const uniqueSorted = Array.from(new Set(voiceMidis));
  return { error: null, midis: uniqueSorted, voiceMidis, pcSpelling };
}

/**
 * Retourne le degré diatonique (0..6) et l'altération de la tonique d'une tonalité.
 */
function getKeyTonicSpelling(keyObj) {
  if (!keyObj || keyObj.mode === "atonal") return { step: 0, acc: 0 };
  const cands = ROOT_SPELLING_CANDIDATES[((keyObj.tonicPc % 12) + 12) % 12] || [{ step: 0, acc: 0 }];
  if (cands.length === 1) return cands[0];
  return (keyObj.preferFlats ? cands.find(c => c.acc < 0) : cands.find(c => c.acc > 0)) || cands[0];
}

/**
 * Transpose diatoniquement l'orthographe écrite d'un accord d'une tonalité source vers
 * une tonalité cible afin de préserver les sensibles, napolitaines et sixtes augmentées.
 */
function transposePcSpelling(refSpelling, refMidis, shift, refKeyObj, targetKeyObj) {
  if (!refSpelling || !refKeyObj || !targetKeyObj || targetKeyObj.mode === "atonal") return null;
  if (shift === 0 && refKeyObj.id === targetKeyObj.id) return refSpelling;

  const refTonic = getKeyTonicSpelling(refKeyObj);
  const tgtTonic = getKeyTonicSpelling(targetKeyObj);
  const dStep = (tgtTonic.step - refTonic.step + 7) % 7;
  const out = {};

  for (const m of refMidis) {
    const origPc = ((m % 12) + 12) % 12;
    const sp = refSpelling[origPc];
    if (!sp) continue;
    const newStep = (sp.step + dStep) % 7;
    const newPc = (((m + shift) % 12) + 12) % 12;
    const natPc = DIATONIC_NATURAL_PCS[newStep];
    let newAcc = (newPc - natPc + 12) % 12;
    if (newAcc > 6) newAcc -= 12;
    if (Math.abs(newAcc) >= 3) return null;
    out[newPc] = { step: newStep, accOffset: newAcc, accStr: accOffsetToStr(newAcc) };
  }
  return out;
}

/**
 * Analyse automatiquement un accord verrouillé (après transposition) pour obtenir
 * son nom, son renversement et son orthographe harmonique optimale dans la tonalité active.
 */
function identifyChordFromMidis(midis, keyObj) {
  const sorted = Array.from(new Set(midis)).sort((a, b) => a - b);
  const bassMidi = sorted[0];
  const bassPc = ((bassMidi % 12) + 12) % 12;
  const uniquePcs = Array.from(new Set(sorted.map(m => ((m % 12) + 12) % 12)));
  const sigMap = keyObj && keyObj.mode !== "atonal" ? getKeySigAccidentalMap(keyObj.fifths || 0) : [0, 0, 0, 0, 0, 0, 0];

  const scoreCandidate = (rootPc, qual, spelling) => {
    let cost = 0;
    if (spelling && spelling.pcSpelling) {
      for (const sp of Object.values(spelling.pcSpelling)) {
        if (Math.abs(sp.accOffset) >= 2) cost += 80;
        if (sp.accOffset !== sigMap[sp.step]) cost += 6;
      }
    }
    if (rootPc === bassPc) cost -= 2;
    if (qual.id === "dom7_dim5" || qual.id === "dom7_aug5") cost += 1.5;
    return cost;
  };

  let bestMatch = null;
  let bestCost = Infinity;

  for (const rootPc of uniquePcs) {
    const relSet = uniquePcs.map(pc => (pc - rootPc + 12) % 12).sort((a, b) => a - b);
    for (const qual of CHORD_QUALITIES) {
      const qRel = Array.from(new Set(qual.intervals.map(iv => iv % 12))).sort((a, b) => a - b);
      if (qRel.length === relSet.length && qRel.every((v, i) => v === relSet[i])) {
        const bassRel = (bassPc - rootPc + 12) % 12;
        const invIdx = qual.intervals.findIndex(iv => (iv % 12) === bassRel);
        const effInv = invIdx >= 0 ? Math.min(3, invIdx) : 0;
        const spelling = spellChordHarmonic(rootPc, qual, keyObj.preferFlats);
        const cost = scoreCandidate(rootPc, qual, spelling);
        if (cost < bestCost) {
          bestCost = cost;
          bestMatch = {
            rootPc,
            qualityId: qual.id,
            chordName: `${spelling.rootName} ${qual.symbol}`,
            qualityName: qual.name,
            inversion: effInv,
            inversionName: INV_NAMES[effInv] || `${effInv}e renv.`,
            pcSpelling: spelling.pcSpelling
          };
        }
      }
    }
  }
  if (bestMatch) return bestMatch;

  const incompletePatterns = [
    { rel: [0, 4, 10], qualityId: "dom7" },
    { rel: [0, 3, 10], qualityId: "min7" },
    { rel: [0, 4, 11], qualityId: "maj7" },
    { rel: [0, 2, 4, 10], qualityId: "dom9_maj" },
    { rel: [0, 1, 4, 10], qualityId: "dom9_min" }
  ];
  for (const rootPc of uniquePcs) {
    const relSet = uniquePcs.map(pc => (pc - rootPc + 12) % 12).sort((a, b) => a - b);
    for (const pat of incompletePatterns) {
      if (pat.rel.length === relSet.length && pat.rel.every((v, i) => v === relSet[i])) {
        const qual = CHORD_QUALITIES.find(q => q.id === pat.qualityId);
        if (!qual) continue;
        const bassRel = (bassPc - rootPc + 12) % 12;
        const invIdx = qual.intervals.findIndex(iv => (iv % 12) === bassRel);
        const effInv = invIdx >= 0 ? Math.min(3, invIdx) : 0;
        const spelling = spellChordHarmonic(rootPc, qual, keyObj.preferFlats);
        const cost = scoreCandidate(rootPc, qual, spelling);
        if (cost < bestCost) {
          bestCost = cost;
          bestMatch = {
            rootPc,
            qualityId: qual.id,
            chordName: `${spelling.rootName} ${qual.symbol}`,
            qualityName: qual.name,
            inversion: effInv,
            inversionName: INV_NAMES[effInv] || `${effInv}e renv.`,
            pcSpelling: spelling.pcSpelling
          };
        }
      }
    }
  }
  if (bestMatch) return bestMatch;

  // Reconnaissance des accords enrichis et couleurs impressionnistes (9es, 11es, 13es, add6, 6/9, quartes/quintes, tons entiers)
  const extendedPatterns = [
    { rel: [0, 2, 4, 7, 11],       symbol: "Maj9",    name: "Majeur 9e" },
    { rel: [0, 2, 4, 11],          symbol: "Maj9",    name: "Majeur 9e (sans 5te)" },
    { rel: [0, 2, 3, 7, 10],       symbol: "m9",      name: "Mineur 9e" },
    { rel: [0, 2, 3, 10],          symbol: "m9",      name: "Mineur 9e (sans 5te)" },
    { rel: [0, 2, 3, 5, 7, 10],    symbol: "m11",     name: "Mineur 11e" },
    { rel: [0, 3, 5, 7, 10],       symbol: "m11",     name: "Mineur 11e" },
    { rel: [0, 2, 5, 7, 10],       symbol: "11",      name: "11e de dominante" },
    { rel: [0, 2, 4, 7, 9, 10],    symbol: "13",      name: "13e de dominante" },
    { rel: [0, 4, 7, 9, 10],       symbol: "13",      name: "13e de dominante" },
    { rel: [0, 4, 9, 10],          symbol: "13",      name: "13e de dominante" },
    { rel: [0, 2, 4, 6, 7, 11],    symbol: "Maj9(#11)", name: "Majeur 9e lydien" },
    { rel: [0, 4, 6, 7, 11],       symbol: "Maj7(#11)", name: "Maj7 (#11)" },
    { rel: [0, 2, 4, 8, 10],       symbol: "9(5+)",   name: "9e dom. 5+" },
    { rel: [0, 2, 4, 6, 8, 10],    symbol: "Tons",    name: "Accord par tons" },
    { rel: [0, 2, 4, 6, 10],       symbol: "9(5-)",   name: "9e par tons" },
    { rel: [0, 2, 4, 7, 9],        symbol: "6/9",     name: "Accord 6/9" },
    { rel: [0, 4, 7, 9],           symbol: "6",       name: "Sixte ajoutée" },
    { rel: [0, 3, 7, 9],           symbol: "m6",      name: "Mineur 6te ajoutée" },
    { rel: [0, 2, 4, 7],           symbol: "add9",    name: "Majeur 9e ajoutée" },
    { rel: [0, 2, 3, 7],           symbol: "m(add9)", name: "Mineur 9e ajoutée" },
    { rel: [0, 5, 7, 10],          symbol: "7sus4",   name: "7e sus4" },
    { rel: [0, 2, 5, 7],           symbol: "sus2/4",  name: "Accord par quintes/quartes" },
    { rel: [0, 5, 10],             symbol: "4tes",    name: "Accord par quartes" },
    { rel: [0, 7],                 symbol: "5te",     name: "Quinte à vide" }
  ];
  for (const rootPc of uniquePcs) {
    const relSet = uniquePcs.map(pc => (pc - rootPc + 12) % 12).sort((a, b) => a - b);
    for (const pat of extendedPatterns) {
      if (pat.rel.length === relSet.length && pat.rel.every((v, i) => v === relSet[i])) {
        const isRootPos = rootPc === bassPc;
        const rootName = pcToName(rootPc, keyObj.preferFlats);
        const bassName = pcToName(bassPc, keyObj.preferFlats);
        return {
          rootPc,
          qualityId: "custom",
          chordName: isRootPos ? `${rootName} ${pat.symbol}` : `${rootName} ${pat.symbol} / ${bassName}`,
          qualityName: pat.name,
          inversion: isRootPos ? 0 : 1,
          inversionName: `${sorted.length} voix`,
          pcSpelling: null
        };
      }
    }
  }

  const bassName = pcToName(bassPc, keyObj.preferFlats);
  return {
    rootPc: bassPc,
    qualityId: "custom",
    chordName: `Accord / ${bassName}`,
    qualityName: "Voicing libre",
    inversion: 0,
    inversionName: `${sorted.length} voix`,
    pcSpelling: null
  };
}

/**
 * Interprète une tonalité écrite en notation anglaise ou française
 * (ex. "C", "Eb", "F#m", "Mib", "Do#m", "Si♭ mineur", "M", "m")
 * et retourne { mode, tonicPc, keyObj }.
 */
function parseRepertoireKeySpec(keyRaw) {
  const s = String(keyRaw || "").trim();
  if (!s) return null;

  if (s === "M") {
    const keyObj = ALL_KEYS.find(k => k.id === "C_maj") || ALL_KEYS[0];
    return { mode: "major", tonicPc: 0, keyObj };
  }
  if (s === "m") {
    const keyObj = ALL_KEYS.find(k => k.id === "A_min") || ALL_KEYS.find(k => k.mode === "minor");
    return { mode: "minor", tonicPc: 9, keyObj };
  }

  const m = s.match(/^(do|r[eé]|mi|fa|sol|la|si|[a-g])\s*([#♯b♭])?\s*(m|min|mineur|minor|maj|majeur|major)?$/i);
  if (!m) return null;

  const basePc = _REP_NOTE_BASE_PC[m[1].toLowerCase()];
  if (basePc === undefined) return null;

  const accStr = m[2] || "";
  const accOff = accStr === "#" || accStr === "♯" ? 1 : (accStr === "b" || accStr === "♭" ? -1 : 0);
  const tonicPc = ((basePc + accOff) % 12 + 12) % 12;

  const modeStr = (m[3] || "").toLowerCase();
  const mode = (modeStr === "m" || modeStr === "min" || modeStr === "mineur" || modeStr === "minor") ? "minor" : "major";

  const matches = ALL_KEYS.filter(k => k.mode === mode && k.tonicPc === tonicPc);
  let keyObj = matches[0] || null;
  if (matches.length > 1) {
    if (accOff < 0) keyObj = matches.find(k => k.preferFlats) || matches[0];
    else if (accOff > 0) keyObj = matches.find(k => !k.preferFlats) || matches[0];
  }
  if (!keyObj) {
    keyObj = {
      id: `custom_${tonicPc}_${mode}`,
      label: `${pcToName(tonicPc, accOff < 0)} ${mode === "minor" ? "mineur" : "majeur"}`,
      tonicPc,
      mode,
      preferFlats: accOff < 0,
      fifths: 0
    };
  }

  return { mode, tonicPc, keyObj };
}

/**
 * Compile et vérifie toutes les entrées d'une base brute (répertoire ou marches) au chargement.
 * Signale toute anomalie dans la console (F12) sans bloquer les autres progressions.
 */
function buildValidatedRepertoire(rawEntries, idPrefix = "rep", logLabel = "Répertoire") {
  const valid = [];
  const errors = [];
  const seenKeys = new Set();

  (Array.isArray(rawEntries) ? rawEntries : []).forEach((entry, idx) => {
    const lineTag = `[${logLabel} #${idx + 1}]`;
    if (!Array.isArray(entry) || entry.length < 6) {
      errors.push(`${lineTag} : format invalide (6 éléments attendus : [Titre, Compositeur, Œuvre, Style, Tonalité, Accords]).`);
      return;
    }

    const [title, composer, work, style, keyRaw, chordsStr, locationRaw, scoreRefRaw] = entry;
    const cleanTitle = String(title || "").trim();
    if (!cleanTitle) {
      errors.push(`${lineTag} : titre manquant.`);
      return;
    }

    const keySpec = parseRepertoireKeySpec(keyRaw);
    if (!keySpec) {
      errors.push(`${lineTag} ("${cleanTitle}") : tonalité invalide "${keyRaw}" (ex. "C", "Eb", "F#m", "Mib", "Do#m", "M", "m").`);
      return;
    }

    const chordParts = String(chordsStr || "").split("|").map(s => s.trim()).filter(Boolean);
    if (chordParts.length < 2) {
      errors.push(`${lineTag} ("${cleanTitle}") : au moins 2 accords séparés par "|" sont requis.`);
      return;
    }

    const parsedChords = [];
    const parsedVoiceChords = [];
    const parsedSpellings = [];
    let hasChordErr = false;
    for (let cIdx = 0; cIdx < chordParts.length; cIdx++) {
      const res = parseVoiceLockedChord(chordParts[cIdx], `${lineTag} ("${cleanTitle}", accord #${cIdx + 1})`);
      if (res.error) {
        errors.push(res.error);
        hasChordErr = true;
        break;
      }
      parsedChords.push(res.midis);
      parsedVoiceChords.push(res.voiceMidis || res.midis);
      parsedSpellings.push(res.pcSpelling);
    }
    if (hasChordErr) return;

    const dupKey = `${cleanTitle.toLowerCase()}::${String(composer || "").trim().toLowerCase()}`;
    if (seenKeys.has(dupKey)) {
      console.warn(`[${logLabel}] Doublon détecté : "${cleanTitle}" (${composer || "—"}).`);
    }
    seenKeys.add(dupKey);

    valid.push({
      id: `${idPrefix}_${idx + 1}`,
      category: idPrefix,
      title: cleanTitle,
      composer: String(composer || "").trim(),
      work: String(work || "").trim(),
      style: String(style || "").trim(),
      location: String(locationRaw || "").trim(),
      scoreRef: String(scoreRefRaw || "").trim(),
      mode: keySpec.mode,
      refTonicPc: keySpec.tonicPc,
      refKeyObj: keySpec.keyObj,
      voicings: parsedChords,
      voiceVoicings: parsedVoiceChords,
      spellings: parsedSpellings
    });
  });

  if (errors.length > 0) {
    console.error(`[${logLabel}] ${errors.length} erreur(s) détectée(s) :`);
    errors.forEach(err => console.error("  •", err));
  } else {
    console.info(`[${logLabel}] ${valid.length} progression(s) vérifiée(s) sans erreur.`);
  }

  return valid;
}

const REPERTOIRE_PROGRESSIONS = buildValidatedRepertoire(
  typeof REPERTOIRE_RAW !== "undefined" ? REPERTOIRE_RAW : [],
  "rep",
  "Répertoire"
);
const MARCHES_PROGRESSIONS = buildValidatedRepertoire(
  typeof MARCHES_RAW !== "undefined" ? MARCHES_RAW : [],
  "march",
  "Marches harmoniques"
);
let currentRepertoireProg = null;

/* =========================================================================
   MODULE EXERCICES : GÉNÉRATEURS, LECTURE AUDIO, RYTHME IMPOSÉ & VALIDATION
   ========================================================================= */
function resolveSelectedKey() {
  const val = document.getElementById("keySelect").value;
  if (val === "atonal") return ATONAL_KEY;
  if (val === "random") return ALL_KEYS[Math.floor(Math.random() * ALL_KEYS.length)];
  return ALL_KEYS.find(k => k.id === val) || ALL_KEYS[0];
}

function getCheckedQualities(cls) {
  const ids = Array.from(document.querySelectorAll(`.${cls}:checked`)).map(c => c.value);
  const list = CHORD_QUALITIES.filter(q => ids.includes(q.id));
  return list.length ? list : [CHORD_QUALITIES[0]];
}

function getCheckedInversions(cls) {
  const list = Array.from(document.querySelectorAll(`.${cls}:checked`)).map(c => Number(c.value));
  return list.length ? list : [0];
}

function getCheckedSteps(cls) {
  const list = Array.from(document.querySelectorAll(`.${cls}:checked`)).map(c => Number(c.value));
  return list.length ? list : [1, 2, 3, 4];
}

function getSelectedRhythmCells(meterType) {
  const checkedIds = Array.from(document.querySelectorAll(".rhythm-cell-cb:checked")).map(c => c.value);
  const matching = RHYTHM_CELLS.filter(c => c.meterType === meterType && checkedIds.includes(c.id));
  if (matching.length) return matching;
  return RHYTHM_CELLS.filter(c => c.meterType === meterType && c.defaultChecked);
}
function generateSightRhythmTemplate(meter, approxNotes, selectedCells) {
  const barQ = meter.barQuarters;
  const avgNotesPerBar = Math.max(2, meter.beatsPerBar * 1.15);
  const numMeasures = Math.max(2, Math.min(5, Math.round(approxNotes / avgNotesPerBar)));
  const events = [];
  let currentQ = 0;
  let beamSeq = 1;

  const fallbackCell = meter.type === "compound"
    ? { totalQ: 1.5, items: [{ d: 1.5 }] }
    : { totalQ: 1.0, items: [{ d: 1.0 }] };

  for (let bar = 0; bar < numMeasures; bar++) {
    let remQ = barQ;
    const isLastBar = bar === numMeasures - 1;

    while (remQ > 0.001) {
      const isBarStart = Math.abs(remQ - barQ) < 0.001;
      const prevWasRest = events.length > 0 && events[events.length - 1].isRest;

      const fitting = selectedCells.filter(cell => {
        if (cell.totalQ > remQ + 0.001) return false;
        const startsWithRest = Boolean(cell.items[0] && cell.items[0].r);
        const endsWithRest = Boolean(cell.items[cell.items.length - 1] && cell.items[cell.items.length - 1].r);
        if (bar === 0 && isBarStart && startsWithRest) return false;
        if (prevWasRest && startsWithRest) return false;
        if (isLastBar && Math.abs(remQ - cell.totalQ) < 0.001 && endsWithRest) return false;
        return true;
      });

      let picked = null;
      if (fitting.length) {
        // Favorise légèrement une note tenue en fin de dernière mesure si disponible
        if (isLastBar && isBarStart) {
          const longOnes = fitting.filter(c => c.totalQ >= meter.beatDurationQuarters * 2 && !c.items[0].r);
          if (longOnes.length && Math.random() < 0.25) {
            picked = longOnes[Math.floor(Math.random() * longOnes.length)];
          }
        }
        if (!picked) picked = fitting[Math.floor(Math.random() * fitting.length)];
      } else if (fallbackCell.totalQ <= remQ + 0.001) {
        picked = fallbackCell;
      } else {
        picked = { totalQ: remQ, items: [{ d: remQ }] };
      }

      const bId = picked.items.some(it => it.beam) ? `b_${beamSeq++}` : null;
      for (const item of picked.items) {
        events.push({
          durationBeats: item.d, // durée en noires pour la gravure
          durationQuarters: item.d,
          startQuarter: currentQ,
          startPulse: currentQ / meter.beatDurationQuarters,
          durationPulses: item.d / meter.beatDurationQuarters,
          isRest: Boolean(item.r),
          beamGroupId: item.beam ? bId : null,
          barIndex: bar
        });
        currentQ = Math.round((currentQ + item.d) * 1000) / 1000;
        remQ = Math.round((remQ - item.d) * 1000) / 1000;
      }
    }
  }
  return { events, totalQuarters: currentQ, totalPulses: currentQ / meter.beatDurationQuarters };
}

function buildPianoVoicing(rootPc, intervals, requestedInv) {
  const maxInv = Math.min(3, intervals.length - 1);
  const inversion = Math.min(requestedInv, maxInv);
  const bassPc = (rootPc + intervals[inversion]) % 12;

  // Basse claire entre Do3 (48) et Do4 (60)
  let bassMidi = 48 + bassPc;
  while (bassMidi > 60) bassMidi -= 12;
  while (bassMidi < 48) bassMidi += 12;

  const upper = [];
  for (let i = 0; i < intervals.length; i++) {
    if (i === inversion) continue;
    const semi = intervals[i];
    const pc = (rootPc + semi) % 12;
    let m = bassMidi + (((pc - bassPc) % 12 + 12) % 12);
    if (m <= bassMidi) m += 12;
    if (semi >= 13 && m < bassMidi + 12) m += 12;
    while (m > 81) m -= 12;
    if (m <= bassMidi) m += 12;
    upper.push(m);
  }

  const notes = Array.from(new Set([bassMidi, ...upper])).sort((a, b) => a - b);
  return { notes, effectiveInversion: inversion };
}

function createChordItem(index, keyObj, quals, invs, forceTonic = false) {
  let rootPc;
  let degreeRoman = "—";
  let quality;

  if (keyObj.mode === "atonal") {
    rootPc = Math.floor(Math.random() * 12);
    quality = quals[Math.floor(Math.random() * quals.length)];
  } else {
    const degrees = keyObj.mode === "minor" ? MINOR_DEGREES : MAJOR_DEGREES;
    const deg = forceTonic ? degrees[0] : degrees[Math.floor(Math.random() * degrees.length)];
    degreeRoman = deg.roman;
    rootPc = (keyObj.tonicPc + deg.offset) % 12;
    const compat = quals.filter(q => deg.preferred.includes(q.id));
    const pool = compat.length ? compat : quals;
    quality = pool[Math.floor(Math.random() * pool.length)];
  }

  const rawInv = invs[Math.floor(Math.random() * invs.length)];
  const { notes, effectiveInversion } = buildPianoVoicing(rootPc, quality.intervals, rawInv);
  const spelling = spellChordHarmonic(rootPc, quality, keyObj.preferFlats);

  return {
    index,
    degree: degreeRoman,
    rootPc,
    qualityId: quality.id,
    chordName: `${spelling.rootName} ${quality.symbol}`,
    qualityName: quality.name,
    inversion: effectiveInversion,
    inversionName: INV_NAMES[effectiveInversion] || `${effectiveInversion}e renversement`,
    notes,
    pcSpelling: spelling.pcSpelling,
    status: "pending",
    validatedNotes: null,
    lastAttempt: null
  };
}

function buildScaleMidiPool(keyObj, minM, maxM, allowChromatic) {
  const isAtonal = keyObj.mode === "atonal";
  const offsets = keyObj.mode === "minor" ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 11];
  const out = [];
  for (let m = minM; m <= maxM; m++) {
    if (isAtonal || allowChromatic) {
      out.push(m);
    } else {
      const rel = ((m - keyObj.tonicPc) % 12 + 12) % 12;
      if (offsets.includes(rel)) out.push(m);
    }
  }
  return out;
}

function generateSingleChordExercise() {
  activeKeyObj = resolveSelectedKey();
  const quals = getCheckedQualities("single-qual-cb");
  const invs = getCheckedInversions("single-inv-cb");
  singleChordTask = createChordItem(0, activeKeyObj, quals, invs, false);
}

function generateProgressionExercise(forcedProg = null) {
  activeKeyObj = resolveSelectedKey();
  const source = forcedProg
    ? (forcedProg.category === "march" ? "marches" : "custom")
    : document.getElementById("progSourceSelect").value;
  const voiceOrder = document.getElementById("progVoiceOrderSelect")?.value === "desc" ? "desc" : "asc";
  progTasks = [];
  progStep = 0;
  progPlayHighlightIdx = -1;
  currentRepertoireProg = null;

  const attachVoiceFields = (item, rawVoiceNotes) => {
    const voiceNotes = Array.isArray(rawVoiceNotes) && rawVoiceNotes.length ? [...rawVoiceNotes] : [...item.notes];
    const singOrder = voiceOrder === "desc" ? [...voiceNotes].reverse() : [...voiceNotes];
    return {
      ...item,
      voiceNotes,
      singOrder,
      voiceOrder,
      voiceIdx: 0,
      validatedVoiceIndices: new Set()
    };
  };

  if (source === "custom" || source === "marches") {
    const chosen = forcedProg || (() => {
      const filtered = source === "marches"
        ? getFilteredMarchesProgressions()
        : getFilteredRepertoireProgressions();
      return filtered.length > 0 ? filtered[Math.floor(Math.random() * filtered.length)] : null;
    })();

    if (chosen) {
      currentRepertoireProg = chosen;
      // En mode tonalité aléatoire, choisit une tonalité du même mode que l'extrait (Majeur / Mineur)
      if (document.getElementById("keySelect").value === "random") {
        const sameModeKeys = ALL_KEYS.filter(k => k.mode === chosen.mode);
        if (sameModeKeys.length) {
          activeKeyObj = sameModeKeys[Math.floor(Math.random() * sameModeKeys.length)];
        }
      }

      progMetaLabel = `${chosen.title} (${chosen.composer || (source === "marches" ? "Marche harmonique" : "Répertoire")})`;
      const targetTonicPc = activeKeyObj.mode === "atonal" ? Math.floor(Math.random() * 12) : activeKeyObj.tonicPc;
      const refTonicPc = typeof chosen.refTonicPc === "number" ? chosen.refTonicPc : (chosen.mode === "minor" ? 9 : 0);

      // Transposition minimale (-5 à +6 demi-tons) préservant intégralement la conduite des voix
      let shift = ((targetTonicPc - refTonicPc) % 12 + 12) % 12;
      if (shift > 6) shift -= 12;

      const allRawNotes = chosen.voicings.flat();
      const minRaw = Math.min(...allRawNotes);
      const maxRaw = Math.max(...allRawNotes);
      if (minRaw + shift < 36 && maxRaw + shift + 12 <= 84) shift += 12;
      else if (maxRaw + shift > 84 && minRaw + shift - 12 >= 36) shift -= 12;

      progTasks = chosen.voicings.map((rawMidis, idx) => {
        const notes = rawMidis.map(m => m + shift);
        const rawVoices = (chosen.voiceVoicings && chosen.voiceVoicings[idx]) ? chosen.voiceVoicings[idx] : rawMidis;
        const voiceNotes = rawVoices.map(m => m + shift);
        const info = identifyChordFromMidis(notes, activeKeyObj);
        const exactSpelling = chosen.spellings && chosen.spellings[idx]
          ? transposePcSpelling(chosen.spellings[idx], rawMidis, shift, chosen.refKeyObj, activeKeyObj)
          : null;
        return attachVoiceFields({
          index: idx,
          degree: `#${idx + 1}`,
          rootPc: info.rootPc,
          qualityId: info.qualityId,
          chordName: info.chordName,
          qualityName: info.qualityName,
          inversion: info.inversion,
          inversionName: info.inversionName,
          notes,
          pcSpelling: exactSpelling || info.pcSpelling,
          status: "pending",
          validatedNotes: null,
          lastAttempt: null
        }, voiceNotes);
      });
      return;
    }
  }

  progMetaLabel = "Aléatoire";
  const len = Math.min(10, Math.max(2, Number(document.getElementById("progLengthSelect").value) || 4));
  const quals = getCheckedQualities("prog-qual-cb");
  const invs = getCheckedInversions("prog-inv-cb");
  let prevSig = "";
  for (let i = 0; i < len; i++) {
    let cand = null;
    for (let attempt = 0; attempt < 25; attempt++) {
      cand = createChordItem(i, activeKeyObj, quals, invs, i === 0 && activeKeyObj.mode !== "atonal");
      const sig = `${cand.rootPc}_${cand.qualityId}_${cand.inversion}`;
      if (sig !== prevSig) { prevSig = sig; break; }
    }
    progTasks.push(attachVoiceFields(cand, cand.notes));
  }
}

function generateMelodyExercise() {
  activeKeyObj = resolveSelectedKey();
  const voices = Number(document.getElementById("melodyVoiceModeSelect").value) || 1;

  if (voices === 2) {
    const len = Math.min(8, Math.max(4, Number(document.getElementById("melody2VLengthSelect").value) || 6));
    const sopPool = buildScaleMidiPool(activeKeyObj, 60, 76, false);
    const basPool = buildScaleMidiPool(activeKeyObj, 43, 57, false);
    const startSop = activeKeyObj.mode === "atonal" ? sopPool[Math.floor(Math.random() * sopPool.length)] : (sopPool.find(m => ((m % 12) + 12) % 12 === activeKeyObj.tonicPc) || 64);
    const startBas = activeKeyObj.mode === "atonal" ? basPool[Math.floor(Math.random() * basPool.length)] : (basPool.find(m => ((m % 12) + 12) % 12 === activeKeyObj.tonicPc) || 48);

    const steps = [{ sop: startSop, bas: startBas }];
    let curS = startSop, curB = startBas;
    for (let i = 1; i < len; i++) {
      const sCands = sopPool.filter(m => Math.abs(m - curS) <= 5);
      const bCands = basPool.filter(m => Math.abs(m - curB) <= 5);
      curS = (sCands.length ? sCands : sopPool)[Math.floor(Math.random() * (sCands.length ? sCands.length : sopPool.length))];
      curB = (bCands.length ? bCands : basPool)[Math.floor(Math.random() * (bCands.length ? bCands.length : basPool.length))];
      steps.push({ sop: curS, bas: curB });
    }
    melodyTask = { voices: 2, steps, currentIdx: 1, status: "pending", validatedMask: steps.map((_, i) => i === 0) };
    return;
  }

  const len = Math.min(12, Math.max(3, Number(document.getElementById("melodyLengthSelect").value) || 5));
  const ambitus = Number(document.getElementById("melodyAmbitusSelect").value) || 12;
  const allowChrom = document.getElementById("melodyChromaticSelect").value === "chromatic";
  const allowedSteps = getCheckedSteps("mel-step-cb");

  let startMidi = activeKeyObj.mode === "atonal" ? 60 + Math.floor(Math.random() * 12) : 60 + activeKeyObj.tonicPc;
  while (startMidi > 71) startMidi -= 12;
  while (startMidi < 57) startMidi += 12;

  const minM = Math.max(48, startMidi - Math.floor(ambitus / 2));
  const maxM = Math.min(83, minM + ambitus);
  const pool = buildScaleMidiPool(activeKeyObj, minM, maxM, allowChrom);

  const notes = [startMidi];
  let cur = startMidi;
  for (let i = 1; i < len; i++) {
    const cands = pool.filter(m => allowedSteps.includes(Math.abs(m - cur)));
    const valid = cands.length ? cands : pool;
    cur = valid[Math.floor(Math.random() * valid.length)];
    notes.push(cur);
  }
  melodyTask = { voices: 1, notes, currentIdx: 1, status: "pending", validatedMask: notes.map((_, i) => i === 0) };
}

function generateIntervalExercise() {
  activeKeyObj = resolveSelectedKey();
  const checked = Array.from(document.querySelectorAll(".interval-cb:checked")).map(c => c.value);
  const pool = INTERVAL_CATALOG.filter(iv => checked.includes(iv.id));
  const chosenPool = pool.length ? pool : [INTERVAL_CATALOG[2]];
  const ivObj = chosenPool[Math.floor(Math.random() * chosenPool.length)];

  let dir = document.getElementById("intervalDirSelect").value;
  if (intervalSubmode === "voice" && dir === "harmonic") dir = "asc";
  if (dir === "mixed") dir = Math.random() < 0.5 ? "asc" : "desc";

  const minRef = dir === "desc" ? Math.max(50, 40 + ivObj.semitones) : 50;
  const maxRef = dir === "desc" ? 67 : Math.min(67, 82 - ivObj.semitones);
  const refPool = buildScaleMidiPool(activeKeyObj, minRef, maxRef, false);
  const safePool = refPool.length ? refPool : buildScaleMidiPool(activeKeyObj, 50, 67, true);
  const note1 = safePool[Math.floor(Math.random() * safePool.length)];
  const note2 = dir === "desc" ? note1 - ivObj.semitones : note1 + ivObj.semitones;
  const spelling = spellIntervalHarmonic(note1, note2, ivObj, dir, activeKeyObj);

  intervalTask = {
    intervalObj: ivObj,
    direction: dir,
    note1,
    note2,
    note1Name: spelling.note1Name,
    note2Name: spelling.note2Name,
    pcSpelling: spelling.pcSpelling,
    status: "pending"
  };
}

function renderSightBeatBar(meterNum, activeBeatZeroBased, phaseText, isCountIn = false) {
  const dotsBox = document.getElementById("sightBeatDots");
  const phaseEl = document.getElementById("sightBeatPhaseText");
  if (!dotsBox || !phaseEl) return;
  dotsBox.innerHTML = "";
  for (let i = 0; i < meterNum; i++) {
    const dot = document.createElement("span");
    const isAct = i === activeBeatZeroBased;
    const isDown = i === 0;
    dot.className = `w-3.5 h-3.5 rounded-full transition-transform duration-75 ${
      isAct
        ? (isCountIn ? "bg-amber-500 scale-125 shadow" : isDown ? "bg-emerald-600 scale-125 shadow" : "bg-sky-500 scale-125 shadow")
        : "bg-slate-400/40"
    }`;
    dotsBox.appendChild(dot);
  }
  phaseEl.textContent = phaseText || "";
}

function generateSightSingingExercise() {
  activeKeyObj = resolveSelectedKey();
  const selClef = document.getElementById("sightClefSelect").value;
  const clef = selClef === "random"
    ? ALL_CLEF_IDS[Math.floor(Math.random() * ALL_CLEF_IDS.length)]
    : (CLEF_DEFS[selClef] ? selClef : "treble");
  const clefDef = CLEF_DEFS[clef];

  const len = Math.min(24, Math.max(4, Number(document.getElementById("sightLengthSelect").value) || 8));
  const allowChrom = document.getElementById("sightChromaticSelect").value === "chromatic";
  const allowedSteps = getCheckedSteps("sight-step-cb");
  const internalStep = Math.max(1, Math.min(4, Number(document.getElementById("sightInternalSelect").value) || 1));
  const rhythmMode = document.getElementById("sightRhythmModeSelect").value === "imposed" ? "imposed" : "free";

  const minSel = document.getElementById("sightMinNoteSelect");
  const maxSel = document.getElementById("sightMaxNoteSelect");
  const rawMin = minSel ? minSel.value : "auto";
  const rawMax = maxSel ? maxSel.value : "auto";
  let minM = rawMin !== "auto" && Number.isFinite(Number(rawMin)) ? Number(rawMin) : clefDef.minM;
  let maxM = rawMax !== "auto" && Number.isFinite(Number(rawMax)) ? Number(rawMax) : clefDef.maxM;
  if (minM > maxM) [minM, maxM] = [maxM, minM];

  let pool = buildScaleMidiPool(activeKeyObj, minM, maxM, allowChrom);
  if (!pool.length) pool = buildScaleMidiPool(activeKeyObj, minM, maxM, true);
  if (!pool.length) pool = [minM];

  const tonicCands = activeKeyObj.mode === "atonal"
    ? pool
    : pool.filter(m => ((m % 12) + 12) % 12 === activeKeyObj.tonicPc);
  const startPool = tonicCands.length ? tonicCands : pool;

  const pickNextNote = cur => {
    const stepCands = pool.filter(m => allowedSteps.includes(Math.abs(m - cur)));
    if (stepCands.length) return stepCands[Math.floor(Math.random() * stepCands.length)];
    const nonRepeat = pool.filter(m => m !== cur);
    const fallback = nonRepeat.length ? nonRepeat : pool;
    return fallback[Math.floor(Math.random() * fallback.length)];
  };

  const customRaw = (document.getElementById("sightCustomLyricsInput").value || "").trim();
  const buildLyricsForCount = n => {
    if (customRaw) {
      const tokens = customRaw.replace(/-/g, "- ").split(/\s+/).filter(Boolean);
      const arr = Array.from({ length: n }, (_, i) => tokens[i % tokens.length]);
      if (arr.length > 0) arr[arr.length - 1] = arr[arr.length - 1].replace(/-$/, "");
      return arr;
    }
    return drawNextLyricPhrase(n);
  };

  if (rhythmMode === "imposed") {
    const meterId = document.getElementById("sightMeterSelect").value || "4/4";
    const meter = SIGHT_METERS[meterId] || SIGHT_METERS["4/4"];
    const bpm = Number(document.getElementById("sightBpmRange").value) || 72;
    const selectedCells = getSelectedRhythmCells(meter.type);

    const { events, totalQuarters, totalPulses } = generateSightRhythmTemplate(meter, len, selectedCells);
    const noteCount = events.filter(e => !e.isRest).length;
    const lyrics = buildLyricsForCount(noteCount);

    let cur = startPool[Math.floor(Math.random() * startPool.length)];
    let noteIdx = 0;
    const notes = [];

    events.forEach(ev => {
      ev.evalState = "pending";
      ev.heardInfo = null;
      if (ev.isRest) {
        ev.midi = null;
        ev.lyric = null;
        ev.isSung = false;
      } else {
        if (noteIdx > 0) {
          cur = pickNextNote(cur);
        }
        ev.midi = cur;
        ev.lyric = lyrics[noteIdx] || "";
        ev.isSung = noteIdx % internalStep === 0;
        notes.push(cur);
        noteIdx += 1;
      }
    });

    sightTask = {
      clef,
      rhythmMode: "imposed",
      meter,
      bpm,
      events,
      totalQuarters,
      totalPulses,
      notes,
      lyrics,
      internalStep,
      activeEventIdx: -1,
      status: "pending",
      validatedMask: notes.map(() => false)
    };
    renderSightBeatBar(meter.beatsPerBar, -1, `Prêt · ${meter.num}/${meter.den} à ${bpm} BPM`);
    return;
  }

  let cur = startPool[Math.floor(Math.random() * startPool.length)];
  const notes = [cur];
  for (let i = 1; i < len; i++) {
    cur = pickNextNote(cur);
    notes.push(cur);
  }
  const lyrics = buildLyricsForCount(len);
  const singMask = notes.map((_, i) => i % internalStep === 0);

  sightTask = {
    clef,
    rhythmMode: "free",
    notes,
    lyrics,
    internalStep,
    singMask,
    currentIdx: 0,
    status: "pending",
    validatedMask: notes.map(() => false),
    lastHeardByIdx: {}
  };
}

function generateFaultExercise() {
  activeKeyObj = resolveSelectedKey();
  const submode = document.getElementById("faultSubmodeSelect").value;
  const targetFaultCount = Math.min(4, Math.max(1, Number(document.getElementById("faultCountSelect").value) || 2));
  const diff = document.getElementById("faultDiffSelect").value;

  const writtenCols = [];
  const playedCols = [];
  const faultDetails = [];

  if (submode === "melody") {
    const len = 10;
    const pool = buildScaleMidiPool(activeKeyObj, 57, 74, false);
    let cur = pool.find(m => ((m % 12) + 12) % 12 === activeKeyObj.tonicPc) || pool[3] || 60;
    for (let i = 0; i < len; i++) {
      if (i > 0) {
        const cands = pool.filter(m => Math.abs(m - cur) <= 5 && m !== cur);
        cur = (cands.length ? cands : pool)[Math.floor(Math.random() * (cands.length ? cands.length : pool.length))];
      }
      writtenCols.push([cur]);
      playedCols.push([cur]);
    }
  } else if (submode === "chords") {
    const len = 6;
    const quals = [CHORD_QUALITIES[0], CHORD_QUALITIES[1], CHORD_QUALITIES[6]];
    for (let i = 0; i < len; i++) {
      const ch = createChordItem(i, activeKeyObj, quals, [0, 1, 2], i === 0);
      writtenCols.push([...ch.notes]);
      playedCols.push([...ch.notes]);
    }
  } else {
    const baseProg = [
      { off: 0, q: "maj", inv: 0 },
      { off: 5, q: "maj", inv: 1 },
      { off: 7, q: "maj", inv: 0 },
      { off: 9, q: "min", inv: 0 },
      { off: 2, q: "min", inv: 1 },
      { off: 7, q: "dom7", inv: 0 },
      { off: 0, q: "maj", inv: 0 }
    ];
    const tonic = activeKeyObj.mode === "atonal" ? 0 : activeKeyObj.tonicPc;
    baseProg.forEach(st => {
      const qObj = CHORD_QUALITIES.find(q => q.id === (activeKeyObj.mode === "minor" && st.off === 0 ? "min" : st.q)) || CHORD_QUALITIES[0];
      const rootPc = (tonic + st.off) % 12;
      const v = buildPianoVoicing(rootPc, qObj.intervals, st.inv);
      const four = v.notes.length >= 4 ? v.notes.slice(0, 4) : [...v.notes, v.notes[0] + 12].sort((a, b) => a - b);
      writtenCols.push([...four]);
      playedCols.push([...four]);
    });
  }

  const indices = writtenCols.map((_, i) => i).filter(i => i > 0);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const chosenIdx = indices.slice(0, Math.min(targetFaultCount, indices.length)).sort((a, b) => a - b);
  const shiftPool = diff === "easy" ? [-3, -2, 2, 3] : diff === "subtle" ? [-1, 1] : [-2, -1, 1, 2];

  chosenIdx.forEach(idx => {
    const arr = [...playedCols[idx]];
    const voiceIdx = arr.length > 1 ? (diff === "subtle" ? 1 : arr.length - 1) : 0;
    const shift = shiftPool[Math.floor(Math.random() * shiftPool.length)];
    const orig = arr[voiceIdx];
    arr[voiceIdx] = orig + shift;
    playedCols[idx] = arr.sort((a, b) => a - b);
    faultDetails.push({
      idx,
      text: `Temps #${idx + 1} : ${midiToName(orig)} joué ${midiToName(orig + shift)} (${shift > 0 ? "+" : ""}${shift} demi-ton${Math.abs(shift) > 1 ? "s" : ""}).`
    });
  });

  faultTask = {
    submode,
    writtenCols,
    playedCols,
    faultIndices: new Set(chosenIdx),
    faultDetails,
    userSelected: new Set(),
    validated: false,
    playHighlightIdx: -1
  };
}

function getChordFigureLabel(qualityId, inversion) {
  const triadFigs = { 0: "5", 1: "6", 2: "6/4" };
  const seventhFigs = { 0: "7", 1: "6/5", 2: "4/3", 3: "2" };
  const dom7Figs = { 0: "7/+", 1: "6/5-", 2: "+6", 3: "+4" };
  const qual = CHORD_QUALITIES.find(q => q.id === qualityId);
  const qName = qual ? qual.name : qualityId;

  if (qualityId === "dom7") return { figure: dom7Figs[inversion] || "7/+", detail: qName };
  if (qualityId === "dom7_aug5") return { figure: `${dom7Figs[inversion] || "7/+"} (5+)`, detail: qName };
  if (qualityId === "dom7_dim5") return { figure: `${dom7Figs[inversion] || "7/+"} (5-)`, detail: qName };
  if (qualityId === "dom9_maj") return { figure: inversion === 0 ? "9M" : `9M (${INV_NAMES[inversion]})`, detail: qName };
  if (qualityId === "dom9_min") return { figure: inversion === 0 ? "9m" : `9m (${INV_NAMES[inversion]})`, detail: qName };
  if (["maj7", "min7", "dim7", "hdim7"].includes(qualityId)) return { figure: seventhFigs[inversion] || "7", detail: qName };
  if (qualityId === "sus2" || qualityId === "sus4") return { figure: `${qual.symbol} (${inversion === 0 ? "5" : triadFigs[inversion] || ""})`, detail: qName };
  return { figure: triadFigs[inversion] || "5", detail: qName };
}

function generateChordArpeggioExercise() {
  activeKeyObj = resolveSelectedKey();
  const quals = getCheckedQualities("arp-qual-cb");
  const invs = getCheckedInversions("arp-inv-cb");
  const baseChord = createChordItem(0, activeKeyObj, quals, invs, false);
  const order = document.getElementById("arpOrderSelect").value === "desc" ? "desc" : "asc";
  const singOrder = order === "desc" ? [...baseChord.notes].reverse() : [...baseChord.notes];
  const figInfo = getChordFigureLabel(baseChord.qualityId, baseChord.inversion);

  arpTask = {
    ...baseChord,
    order,
    singOrder,
    figure: figInfo.figure,
    figureDetail: figInfo.detail,
    currentIdx: 0,
    status: "pending",
    validatedMidis: new Set()
  };
}

/* --- Orchestration de lecture & barrière de silence réactive --- */
function clearAllTimers() {
  if (pendingAutoNextTimer) { clearTimeout(pendingAutoNextTimer); pendingAutoNextTimer = null; }
  if (pendingErrorReplayTimer) { clearTimeout(pendingErrorReplayTimer); pendingErrorReplayTimer = null; }
}

async function waitForQuietBarrier(maxWaitMs = 900) {
  if (!isMicReady || !analyserNode) return;
  const thresh = Number(document.getElementById("threshRange").value) || 0.03;
  const quietLimit = thresh * 0.80;
  const td = new Float32Array(analyserNode.fftSize);
  const deadline = performance.now() + maxWaitMs;
  let quietSince = null;

  while (performance.now() < deadline) {
    if (abortCaptureFlag || isPlaybackLocked) return;
    analyserNode.getFloatTimeDomainData(td);
    const rms = computeRms(td);
    if (rms < quietLimit) {
      if (quietSince === null) quietSince = performance.now();
      if (performance.now() - quietSince >= 80) return;
    } else {
      quietSince = null;
      setListenState("play", "Fin de résonance...");
    }
    await new Promise(r => setTimeout(r, 25));
  }
}

async function playExerciseAudio(onlyCurrentStep = false, faultPlayCorrect = false) {
  if (isPlayingAudio) return;
  clearAllTimers();
  const myToken = ++playbackSessionToken;

  if (isCapturingLoop) {
    abortCaptureFlag = true;
    await new Promise(r => setTimeout(r, 80));
  }

  const ok = await ensureAudioContext({ fromUserGesture: true });
  if (!ok || myToken !== playbackSessionToken) {
    if (!ok) {
      setListenState("idle", "Audio en veille");
      setFeedback("L'audio est en veille : touchez l'écran ou cliquez sur <strong>↻ Réécouter</strong>.", "warn");
      syncExerciseButtons();
    }
    return;
  }

  isPlayingAudio = true;
  isPlaybackLocked = true;
  syncExerciseButtons();
  setListenState("play", "Lecture audio...");

  const now = audioCtx.currentTime + 0.05;
  const revLevel = Number(document.getElementById("revRange").value) || 0.15;
  const tailMarginMs = Math.round(90 + revLevel * 220);
  let audioDurationSec = 1.4;

  if (currentView === "single_chord" && singleChordTask) {
    const dur = 1.7;
    setFeedback(`Écoutez l'accord (basse repère : <strong>${midiToName(singleChordTask.notes[0])}</strong>)...`, "warn");
    playPianoChordVoiced(singleChordTask.notes, now, dur);
    audioDurationSec = dur + 0.12;
  } else if (currentView === "progression" && progTasks.length) {
    if (progSubmode === "voice") {
      if (progStep >= progTasks.length) {
        // Progression entièrement chantée : écoute globale avec suivi visuel sur chaque accord
        const dur = 1.50;
        const gap = 0.22;
        setFeedback(`Bravo ! Écoute de la progression complète (${progTasks.length} accords en <strong>${escapeHtml(activeKeyObj.label)}</strong>)...`, "ok");
        progTasks.forEach((ch, idx) => {
          const t = now + idx * (dur + gap);
          playPianoChordVoiced(ch.notes, t, dur);
          setTimeout(() => {
            if (myToken === playbackSessionToken && currentView === "progression" && progSubmode === "voice") {
              progPlayHighlightIdx = idx;
              if (typeof updateMainStaffLiveCursor === "function") updateMainStaffLiveCursor(idx);
            }
          }, Math.max(0, Math.round((t - audioCtx.currentTime) * 1000)));
        });
        audioDurationSec = progTasks.length * (dur + gap) + 0.14;
      } else {
        // Audition intérieure : seule la basse de départ est jouée (jamais la progression à l'avance)
        const refMidi = progTasks[0].notes[0];
        const ordTxt = progTasks[0].voiceOrder === "desc" ? "du soprano vers la basse" : "de la basse vers le soprano";
        setFeedback(
          `Note de départ : <strong>${midiToName(refMidi)}</strong> (${escapeHtml(activeKeyObj.label)}). Chantez chaque accord verticalement (${ordTxt}, doublures incluses) sans accompagnement.`,
          "warn"
        );
        playPianoNote(refMidi, now, 1.25, 0.86);
        audioDurationSec = 1.35;
      }
    } else {
      const dur = 1.55;
      const gap = 0.24;
      if (onlyCurrentStep && progStep < progTasks.length) {
        setFeedback(`Réécoute de l'accord <strong>${progStep + 1} / ${progTasks.length}</strong>...`, "warn");
        playPianoChordVoiced(progTasks[progStep].notes, now, dur);
        audioDurationSec = dur + 0.12;
      } else {
        setFeedback(`Écoute de la progression (${progTasks.length} accords en <strong>${escapeHtml(activeKeyObj.label)}</strong>)...`, "warn");
        progTasks.forEach((ch, idx) => playPianoChordVoiced(ch.notes, now + idx * (dur + gap), dur));
        audioDurationSec = progTasks.length * (dur + gap) + 0.12;
      }
    }
  } else if (currentView === "melody" && melodyTask) {
    const bpm = Number(document.getElementById("melodyTempoRange").value) || 84;
    const beat = 60 / bpm;
    if (melodyTask.voices === 2) {
      setFeedback(`Écoute du contrepoint à 2 voix (${melodyTask.steps.length} temps)...`, "warn");
      melodyTask.steps.forEach((st, idx) => {
        playPianoNote(st.bas, now + idx * beat, beat * 0.92, 0.84);
        playPianoNote(st.sop, now + idx * beat + 0.005, beat * 0.92, 0.84);
      });
      audioDurationSec = melodyTask.steps.length * beat + 0.12;
    } else {
      setFeedback(`Écoute de la dictée (${melodyTask.notes.length} notes, départ : <strong>${midiToName(melodyTask.notes[0])}</strong>)...`, "warn");
      melodyTask.notes.forEach((m, idx) => playPianoNote(m, now + idx * beat, beat * 0.90, idx === 0 ? 0.88 : 0.82));
      audioDurationSec = melodyTask.notes.length * beat + 0.12;
    }
  } else if (currentView === "interval" && intervalTask) {
    if (intervalSubmode === "voice") {
      const dirTxt = intervalTask.direction === "desc" ? "descendante" : "ascendante";
      setFeedback(
        `Note de départ : <strong>${escapeHtml(intervalTask.note1Name)}</strong>. Chantez une <strong>${escapeHtml(intervalTask.intervalObj.name)} (${escapeHtml(intervalTask.intervalObj.short)}) ${dirTxt}</strong>.`,
        "warn"
      );
      playPianoNote(intervalTask.note1, now, 1.35, 0.86);
      audioDurationSec = 1.45;
    } else {
      setFeedback(`Écoute de l'intervalle à partir de <strong>${escapeHtml(intervalTask.note1Name)}</strong>...`, "warn");
      if (intervalTask.direction === "harmonic") {
        playPianoNote(intervalTask.note1, now, 1.75, 0.85);
        playPianoNote(intervalTask.note2, now + 0.007, 1.75, 0.85);
        audioDurationSec = 1.85;
      } else {
        playPianoNote(intervalTask.note1, now, 0.90, 0.85);
        playPianoNote(intervalTask.note2, now + 0.85, 1.15, 0.84);
        audioDurationSec = 2.08;
      }
    }
  } else if (currentView === "sight_singing" && sightTask) {
    if (sightTask.rhythmMode === "imposed") {
      setFeedback(
        `Note de départ : <strong>${midiToName(sightTask.notes[0])}</strong> (${sightTask.meter.num}/${sightTask.meter.den} à ${sightTask.bpm} BPM). Prenez le temps de lire la partition, puis cliquez sur <strong>Lancer le décompte</strong> quand vous êtes prêt.`,
        "info"
      );
      playPianoNote(sightTask.notes[0], now, 1.15, 0.86);
      audioDurationSec = 1.25;
    } else {
      setFeedback(`Note de départ : <strong>${midiToName(sightTask.notes[0])}</strong>. Chantez la partition à votre rythme.`, "warn");
      playPianoNote(sightTask.notes[0], now, 1.25, 0.86);
      audioDurationSec = 1.35;
    }
  } else if (currentView === "chord_arpeggio" && arpTask) {
    const refMidi = arpTask.notes[0];
    const ordTxt = arpTask.order === "desc" ? "de l'aigu vers la basse" : "de la basse vers l'aigu";
    setFeedback(
      `Basse de référence : <strong>${midiToName(refMidi)}</strong>. Chantez successivement les ${arpTask.singOrder.length} notes de l'accord (${ordTxt}).`,
      "warn"
    );
    playPianoNote(refMidi, now, 1.25, 0.86);
    audioDurationSec = 1.35;
  } else if (currentView === "faults" && faultTask) {
    const cols = faultPlayCorrect ? faultTask.writtenCols : faultTask.playedCols;
    const stepSec = faultTask.submode === "melody" ? 0.68 : 1.25;
    setFeedback(
      faultPlayCorrect
        ? "Écoute de la <strong>version correcte</strong> (telle qu'écrite)..."
        : "Écoute de la <strong>version jouée</strong> : touchez sur la partition les colonnes où vous entendez une faute.",
      "warn"
    );
    cols.forEach((midis, idx) => {
      const t = now + idx * stepSec;
      if (midis.length === 1) playPianoNote(midis[0], t, stepSec * 0.92, 0.84);
      else playPianoChordVoiced(midis, t, stepSec * 0.92);
      setTimeout(() => {
        if (myToken === playbackSessionToken && faultTask) {
          faultTask.playHighlightIdx = idx;
          renderMainStaff();
        }
      }, Math.max(0, Math.round((t - audioCtx.currentTime) * 1000)));
    });
    audioDurationSec = cols.length * stepSec + 0.15;
  }

  await new Promise(r => setTimeout(r, Math.ceil(audioDurationSec * 1000) + tailMarginMs));
  if (myToken !== playbackSessionToken) return;

  if (currentView === "faults" && faultTask) {
    faultTask.playHighlightIdx = -1;
    renderMainStaff();
  }
  if (currentView === "progression" && progSubmode === "voice" && progPlayHighlightIdx !== -1) {
    progPlayHighlightIdx = -1;
    if (typeof updateMainStaffLiveCursor === "function") updateMainStaffLiveCursor(-1);
    setFeedback(`Progression chantée et écoutée (${escapeHtml(progMetaLabel)}). Cliquez sur <strong>↻ Écouter la progression</strong> ou <strong>▶ Nouveau</strong>.`, "ok");
  }

  isPlayingAudio = false;
  isPlaybackLocked = false;
  setListenState("idle", "Prêt");
  syncExerciseButtons();

  const isRhythmicSight = currentView === "sight_singing" && sightTask && sightTask.rhythmMode === "imposed";
  if (
    currentView !== "faults" &&
    !isRhythmicSight &&
    isMicReady &&
    document.getElementById("autoListenToggle").checked &&
    hasPendingWork()
  ) {
    startExerciseCapture(true);
  }
}

function scheduleAutoErrorReplay(msgHtml, onlyCurrentStep = true) {
  clearAllTimers();
  setFeedback(`${msgHtml} <span class="opacity-80">Réécoute automatique...</span>`, "err");
  pendingErrorReplayTimer = setTimeout(() => {
    pendingErrorReplayTimer = null;
    if (!isPlayingAudio && !isCalibrating && hasPendingWork()) {
      playExerciseAudio(onlyCurrentStep);
    }
  }, 850);
}

function hasPendingWork() {
  if (currentView === "single_chord") return singleChordTask && singleChordTask.status === "pending";
  if (currentView === "progression") return progStep < progTasks.length;
  if (currentView === "melody") return melodyTask && melodyTask.status === "pending";
  if (currentView === "interval") return intervalTask && intervalTask.status === "pending";
  if (currentView === "sight_singing") return sightTask && sightTask.status === "pending";
  if (currentView === "chord_arpeggio") return arpTask && arpTask.status === "pending";
  return false;
}

/**
 * Construit la représentation visuelle (notes MIDI, nom identifié et diagnostic)
 * de l'accord réellement capté par le micro pour l'afficher en rouge en cas d'erreur.
 */
function buildCapturedChordAttempt(avgChroma, detectedBassMidi, targetChord, extraPcs, missingPcs, sameNotes, sameBass, keyObj) {
  const playedBassPc = ((detectedBassMidi % 12) + 12) % 12;
  const targetPcs = Array.from(new Set(targetChord.notes.map(n => ((n % 12) + 12) % 12)));
  const minTargetVal = targetPcs.length >= 4 ? 0.11 : 0.14;
  const heardTargetPcs = targetPcs.filter(pc => avgChroma[pc] >= minTargetVal);
  const displayPcs = Array.from(new Set([playedBassPc, ...heardTargetPcs, ...extraPcs]));

  const midis = [detectedBassMidi];
  for (const pc of displayPcs) {
    if (pc === playedBassPc) continue;
    const targetMatch = targetChord.notes.find(n => (((n % 12) + 12) % 12) === pc && n > detectedBassMidi);
    if (targetMatch !== undefined) {
      midis.push(targetMatch);
    } else {
      let m = detectedBassMidi + (((pc - playedBassPc) % 12 + 12) % 12);
      if (m <= detectedBassMidi) m += 12;
      while (m < 56) m += 12;
      while (m > 81) m -= 12;
      if (m <= detectedBassMidi) m += 12;
      midis.push(m);
    }
  }

  const sortedMidis = Array.from(new Set(midis)).sort((a, b) => a - b);
  const info = sortedMidis.length >= 2
    ? identifyChordFromMidis(sortedMidis, keyObj)
    : { chordName: midiToName(sortedMidis[0]), inversionName: "1 note", pcSpelling: null };

  const diagParts = [`Basse ${midiToName(detectedBassMidi)}`];
  if (sameNotes && !sameBass) {
    diagParts.push("mauvais renv.");
  } else {
    if (missingPcs.length) diagParts.push(`${missingPcs.length} non captée(s)`);
    if (extraPcs.length) diagParts.push(`+${extraPcs.map(pc => pcToName(pc)).join(",")}`);
  }

  return {
    midis: sortedMidis,
    chordName: info.chordName,
    pcSpelling: info.pcSpelling,
    subTitle: diagParts.join(" · ")
  };
}

/**
 * Évalue une fenêtre glissante (chroma moyen + votes de basse par classe de hauteur)
 * par rapport à l'accord attendu.
 */
function evaluateChordWindow(winFrames, targetPcs, targetPcSet, targetBassPc) {
  const avgChroma = new Float32Array(12);
  const bassPcVotes = new Float64Array(12);
  const bassPcMidis = Array.from({ length: 12 }, () => []);

  for (const f of winFrames) {
    for (let pc = 0; pc < 12; pc++) avgChroma[pc] += f.chroma[pc];
    if (f.bassMidi !== null) {
      const bPc = ((f.bassMidi % 12) + 12) % 12;
      bassPcVotes[bPc] += 1;
      bassPcMidis[bPc].push(f.bassMidi);
    }
  }

  let maxAvg = 0;
  for (let pc = 0; pc < 12; pc++) {
    avgChroma[pc] /= Math.max(1, winFrames.length);
    if (avgChroma[pc] > maxAvg) maxAvg = avgChroma[pc];
  }
  if (maxAvg <= 0) return null;
  for (let pc = 0; pc < 12; pc++) avgChroma[pc] /= maxAvg;

  // Vote de basse par classe de hauteur (évite la division des votes entre Do2 et Do3)
  let playedBassPc = null;
  let bestPcVotes = 0;
  let detectedBassMidi = null;
  for (let pc = 0; pc < 12; pc++) {
    const v = bassPcVotes[pc];
    if (v <= 0) continue;
    const minMidiForPc = Math.min(...bassPcMidis[pc]);
    if (v > bestPcVotes || (v === bestPcVotes && detectedBassMidi !== null && minMidiForPc < detectedBassMidi)) {
      bestPcVotes = v;
      playedBassPc = pc;
      detectedBassMidi = minMidiForPc;
    }
  }
  if (playedBassPc === null || detectedBassMidi === null) return null;

  // Seuil légèrement assoupli sur les voix intérieures pour les accords de 4+ notes (7es, 9es)
  const minTargetVal = targetPcs.length >= 4 ? 0.11 : 0.14;
  const missingPcs = targetPcs.filter(pc => avgChroma[pc] < minTargetVal);
  const extraPcs = [];
  const ignoredHarmonics = [];

  for (let pc = 0; pc < 12; pc++) {
    if (targetPcSet.has(pc)) continue;
    const val = avgChroma[pc];
    if (val >= 0.48) {
      const gen5 = (pc + 5) % 12;
      const gen3 = (pc + 8) % 12;
      const isNatHarm =
        (targetPcSet.has(gen5) && avgChroma[gen5] >= 0.16 && val < 0.66) ||
        (targetPcSet.has(gen3) && avgChroma[gen3] >= 0.16 && val < 0.60);
      if (isNatHarm) ignoredHarmonics.push(pc);
      else extraPcs.push(pc);
    }
  }

  const sameNotes = missingPcs.length === 0 && extraPcs.length === 0;
  const sameBass = playedBassPc === targetBassPc;

  return {
    avgChroma,
    detectedBassMidi,
    playedBassPc,
    missingPcs,
    extraPcs,
    ignoredHarmonics,
    sameNotes,
    sameBass,
    minTargetVal
  };
}

/* --- Capture & validation par atelier --- */
async function startExerciseCapture(isAuto = false) {
  const isRhythmicSight = currentView === "sight_singing" && sightTask && sightTask.rhythmMode === "imposed";
  if (!isMicReady || !analyserNode || isCapturingLoop || isPlayingAudio || isCalibrating || (!hasPendingWork() && !isRhythmicSight)) return;
  if (currentView === "single_chord") await captureChordExercise(singleChordTask, isAuto, "single_chord");
  else if (currentView === "progression") {
    if (progSubmode === "voice") await captureProgressionVoiceExercise(isAuto);
    else await captureChordExercise(progTasks[progStep], isAuto, "progression");
  }
  else if (currentView === "melody") await captureMelodyExercise(isAuto);
  else if (currentView === "interval") await captureIntervalExercise(isAuto);
  else if (currentView === "sight_singing") await captureSightSingingExercise(isAuto);
  else if (currentView === "chord_arpeggio") await captureChordArpeggioExercise(isAuto);
}

async function captureChordExercise(targetChord, isAuto, mode) {
  if (!targetChord) return;
  await ensureAudioContext();
  isCapturingLoop = true;
  abortCaptureFlag = false;
  syncExerciseButtons();

  await waitForQuietBarrier(900);
  if (abortCaptureFlag || isPlaybackLocked) {
    isCapturingLoop = false;
    syncExerciseButtons();
    return;
  }

  setListenState("listen", mode === "progression" ? `Écoute accord ${progStep + 1}...` : "Écoute micro...");
  setFeedback(
    `${isAuto ? "Écoute auto — " : ""}Jouez l'accord ${mode === "progression" ? `<strong>#${progStep + 1} / ${progTasks.length}</strong> ` : ""}au piano et tenez-le brièvement.`,
    "warn"
  );

  const thresh = Number(document.getElementById("threshRange").value) || 0.03;
  const td = new Float32Array(analyserNode.fftSize);
  const deadline = performance.now() + 9500;
  let attacked = false;

  while (performance.now() < deadline) {
    if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
    analyserNode.getFloatTimeDomainData(td);
    if (computeRms(td) >= thresh) { attacked = true; break; }
    await new Promise(r => setTimeout(r, 25));
  }

  if (!attacked) {
    isCapturingLoop = false;
    setListenState("idle", "Prêt");
    syncExerciseButtons();
    setFeedback("Aucune attaque détectée. Cliquez sur <strong>Écouter maintenant</strong> pour réessayer.", "warn");
    return;
  }

  // Délai post-attaque (140 ms) : laisse passer le bruit de marteau et évite les faux départs
  await new Promise(r => setTimeout(r, 140));

  const targetPcs = Array.from(new Set(targetChord.notes.map(n => ((n % 12) + 12) % 12)));
  const targetPcSet = new Set(targetPcs);
  const targetBassPc = ((targetChord.notes[0] % 12) + 12) % 12;

  const winFrames = [];
  const endSample = performance.now() + 1050;
  let consecutiveOk = 0;
  let validatedEval = null;
  let bestFailEval = null;
  let bestFailScore = -Infinity;

  while (performance.now() < endSample) {
    if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
    const sp = analyzeChordFromPowerSpectrum();
    winFrames.push(sp);
    if (winFrames.length > 5) winFrames.shift();

    // Exige au moins 3 trames (~135 ms de tenue réelle) avant toute validation
    if (winFrames.length >= 3) {
      const ev = evaluateChordWindow(winFrames, targetPcs, targetPcSet, targetBassPc);
      if (ev) {
        if (ev.sameNotes && ev.sameBass) {
          consecutiveOk += 1;
          if (consecutiveOk >= 2) {
            validatedEval = ev;
            break;
          }
        } else {
          consecutiveOk = 0;
          const failScore =
            (ev.sameBass ? 2 : 0) -
            ev.missingPcs.length * 3 -
            ev.extraPcs.length * 2;
          if (failScore > bestFailScore) {
            bestFailScore = failScore;
            bestFailEval = ev;
          }
        }
      } else {
        consecutiveOk = 0;
      }
    }
    await new Promise(r => setTimeout(r, 45));
  }

  isCapturingLoop = false;
  setListenState("idle", "Prêt");
  syncExerciseButtons();

  const finalEval = validatedEval || bestFailEval;
  if (!finalEval) {
    document.getElementById("lastCaptureText").textContent = "Dernière analyse : signal trop faible";
    scheduleAutoErrorReplay("Signal trop faible pour identifier l'accord.", true);
    return;
  }

  const {
    avgChroma,
    detectedBassMidi,
    missingPcs,
    extraPcs,
    ignoredHarmonics,
    sameNotes,
    sameBass,
    minTargetVal
  } = finalEval;

  const detectedList = [];
  for (let pc = 0; pc < 12; pc++) {
    if (avgChroma[pc] >= minTargetVal) detectedList.push(`${pcToName(pc)}(${Math.round(avgChroma[pc] * 100)}%)`);
  }
  const missDiag = missingPcs.length ? ` | Manq. : ${missingPcs.map(pc => pcToName(pc)).join(",")}` : "";
  const extraDiag = extraPcs.length ? ` | Trop : ${extraPcs.map(pc => pcToName(pc)).join(",")}` : "";
  const harmDiag = ignoredHarmonics.length ? ` | Harm. ignoré : ${ignoredHarmonics.map(pc => pcToName(pc)).join(",")}` : "";
  document.getElementById("lastCaptureText").textContent =
    `Basse : ${midiToName(detectedBassMidi)} | Notes : ${detectedList.join(" ")}${missDiag}${extraDiag}${harmDiag}`;

  if (sameNotes && sameBass) {
    targetChord.status = "ok";
    targetChord.validatedNotes = [...targetChord.notes];
    targetChord.lastAttempt = null;
    renderMainStaff();

    if (mode === "single_chord") {
      scores.single_chord.ok += 1;
      scores.single_chord.total += 1;
      updateExerciseHeader();
      setFeedback(`Bravo ! Accord validé : <strong>${escapeHtml(targetChord.chordName)}</strong> — <strong>${escapeHtml(targetChord.inversionName)}</strong>.`, "ok");
      if (document.getElementById("singleAutoNextToggle").checked) {
        pendingAutoNextTimer = setTimeout(() => {
          if (currentView === "single_chord" && !isPlayingAudio && !isCapturingLoop) startNewExercise();
        }, 1250);
      }
    } else {
      setFeedback(`Accord ${progStep + 1} validé : <strong>${escapeHtml(targetChord.chordName)}</strong> (${escapeHtml(targetChord.inversionName)}).`, "ok");
      progStep += 1;
      renderMainStaff();
      updateExerciseHeader();
      syncExerciseButtons();

      if (progStep < progTasks.length) {
        if (isMicReady && document.getElementById("autoListenToggle").checked) {
          pendingAutoNextTimer = setTimeout(() => {
            if (currentView === "progression" && !isPlayingAudio && !isCapturingLoop && progStep < progTasks.length) {
              startExerciseCapture(true);
            }
          }, 750);
        }
      } else {
        scores.progression.ok += 1;
        scores.progression.total += 1;
        updateExerciseHeader();
        setFeedback(`Progression complète validée ! Cliquez sur <strong>Nouvel exercice</strong> pour continuer.`, "ok");
      }
    }
  } else {
    targetChord.lastAttempt = buildCapturedChordAttempt(
      avgChroma,
      detectedBassMidi,
      targetChord,
      extraPcs,
      missingPcs,
      sameNotes,
      sameBass,
      activeKeyObj
    );
    renderMainStaff();

    if (sameNotes && !sameBass) {
      scheduleAutoErrorReplay(`Bonnes notes détectées, mais <strong>mauvais renversement</strong> (basse entendue : <strong>${midiToName(detectedBassMidi)}</strong>).`, true);
    } else {
      const extraTxt = extraPcs.length ? ` · en trop : ${extraPcs.map(pc => pcToName(pc)).join(", ")}` : "";
      const missTxt = missingPcs.length ? ` · ${missingPcs.length} note(s) non captée(s)` : "";
      scheduleAutoErrorReplay(`Accord non validé (capté : <strong>${escapeHtml(targetChord.lastAttempt.chordName)}</strong>, basse <strong>${midiToName(detectedBassMidi)}</strong>${missTxt}${extraTxt}).`, true);
    }
  }
}

/**
 * Capture vocale verticale d'une progression complète en audition intérieure :
 * - aucune écoute préalable des accords, aucun accord joué entre deux étapes ;
 * - toutes les voix sont chantées dans l'ordre (octaves et unissons répétés) ;
 * - validation rapide et fiable harmonisée avec Arpèges chantés (0 ms de pause aveugle,
 *   analyse à 16 ms, validation adaptative, filtre anti-glissando, décroissance douce sur
 *   consonnes, 1 seul rendu SVG par transition) ;
 * - réarticulation exigée en cas de même classe de hauteur consécutive (octave, unisson ou note commune) ;
 * - écoute automatique de toute la progression une fois entièrement validée.
 */
async function captureProgressionVoiceExercise(isAuto) {
  if (!progTasks.length || progStep >= progTasks.length) return;
  await ensureAudioContext();
  isCapturingLoop = true;
  abortCaptureFlag = false;
  syncExerciseButtons();

  await waitForQuietBarrier(800);
  if (abortCaptureFlag || isPlaybackLocked) {
    isCapturingLoop = false;
    syncExerciseButtons();
    return;
  }

  const tolCents = Number(document.getElementById("vocalTolRange").value) || 70;
  const holdBar = document.getElementById("vocalHoldBar");
  const liveNoteEl = document.getElementById("vocalLiveNote");
  const centsEl = document.getElementById("vocalCentsReadout");
  const HOLD_TARGET_MS = 130;
  const MAX_GLISS_STEP_SEMI = 0.35;

  let lastValidatedPc = null;
  let lastValidatedVocalMidi = null;

  while (progStep < progTasks.length) {
    if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
    const ch = progTasks[progStep];
    const singOrder = Array.isArray(ch.singOrder) && ch.singOrder.length ? ch.singOrder : ch.notes;
    if (typeof ch.voiceIdx !== "number") ch.voiceIdx = 0;
    if (!(ch.validatedVoiceIndices instanceof Set)) ch.validatedVoiceIndices = new Set();

    const totalVoices = singOrder.length;

    while (ch.voiceIdx < totalVoices) {
      if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
      const vIdx = ch.voiceIdx;
      const targetMidi = singOrder[vIdx];
      const targetPc = ((targetMidi % 12) + 12) % 12;
      const prevInChord = vIdx > 0 ? singOrder[vIdx - 1] : null;
      const isExactUnison = prevInChord !== null && prevInChord === targetMidi;
      const samePcAsPrev = lastValidatedPc !== null && lastValidatedPc === targetPc;

      const posLabel = ch.voiceOrder === "desc"
        ? (vIdx === 0 ? "le soprano" : vIdx === totalVoices - 1 ? "la basse" : `la voix #${vIdx + 1} (en descendant)`)
        : (vIdx === 0 ? "la basse" : vIdx === totalVoices - 1 ? "le soprano" : `la voix #${vIdx + 1} (en montant)`);
      const repeatHint = isExactUnison
        ? " — <strong>unisson : répétez la note</strong>"
        : samePcAsPrev
        ? " — <strong>répétez / réarticulez (octave ou note commune)</strong>"
        : "";

      setListenState("listen", `Acc. ${progStep + 1}/${progTasks.length} · ${vIdx + 1}/${totalVoices}`);
      setFeedback(
        `${isAuto && progStep === 0 && vIdx === 0 ? "Écoute auto — " : ""}Accord <strong>#${progStep + 1} / ${progTasks.length}</strong> : chantez <strong>${posLabel}</strong> (${vIdx + 1}/${totalVoices})${repeatHint}.`,
        "warn"
      );
      if (holdBar) holdBar.style.width = "0%";
      renderMainStaff();

      // Garde-fou anti-double-déclenchement sur octave, unisson ou note commune entre deux accords
      if (samePcAsPrev) {
        let breakMs = 0;
        let lastSepT = performance.now();
        while (true) {
          if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
          const nowT = performance.now();
          const dt = Math.min(48, Math.max(0, nowT - lastSepT));
          lastSepT = nowT;
          const v = detectVocalPitch();
          if (v) {
            if (liveNoteEl) liveNoteEl.textContent = `${midiToName(v.nearestMidi)} (${v.freq.toFixed(1)} Hz)`;
            if (centsEl) centsEl.textContent = `${v.cents >= 0 ? "+" : ""}${Math.round(v.cents)} c`;
            const jumpedOctave = !isExactUnison && lastValidatedVocalMidi !== null && Math.abs(v.nearestMidi - lastValidatedVocalMidi) >= 7 && v.pc === targetPc;
            if (jumpedOctave) break;
            if (v.pc !== targetPc) breakMs += dt;
            else breakMs = 0;
          } else {
            breakMs += dt;
          }
          if (breakMs >= 45) break;
          await new Promise(r => setTimeout(r, 16));
        }
      }

      let holdMs = 0;
      let lastT = performance.now();
      let validatedVoice = false;
      let matchedVocalMidi = null;
      let prevMidiFloat = null;
      let unvoicedMs = 0;

      while (!validatedVoice) {
        if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
        const nowT = performance.now();
        const dt = Math.min(48, Math.max(0, nowT - lastT));
        lastT = nowT;

        const v = detectVocalPitch();
        if (v) {
          unvoicedMs = 0;
          if (liveNoteEl) liveNoteEl.textContent = `${midiToName(v.nearestMidi)} (${v.freq.toFixed(1)} Hz)`;
          if (centsEl) centsEl.textContent = `${v.cents >= 0 ? "+" : ""}${Math.round(v.cents)} c`;

          const isStablePitch = prevMidiFloat !== null && Math.abs(v.midiFloat - prevMidiFloat) <= MAX_GLISS_STEP_SEMI;
          prevMidiFloat = v.midiFloat;

          if (v.pc === targetPc && Math.abs(v.cents) <= tolCents) {
            if (isStablePitch) {
              const isClean = Math.abs(v.cents) <= 35 && v.corr >= 0.72;
              const rate = isClean ? 1.25 : 0.75;
              holdMs = Math.min(HOLD_TARGET_MS, holdMs + dt * rate);
              matchedVocalMidi = v.nearestMidi;
            }
          } else {
            const decayRate = isStablePitch ? 1.4 : 0.45;
            holdMs = Math.max(0, holdMs - dt * decayRate);
          }
        } else {
          prevMidiFloat = null;
          unvoicedMs += dt;
          const decayRate = unvoicedMs <= 45 ? 0.12 : 0.55;
          holdMs = Math.max(0, holdMs - dt * decayRate);
        }
        if (holdBar) holdBar.style.width = `${Math.round((holdMs / HOLD_TARGET_MS) * 100)}%`;

        if (holdMs >= HOLD_TARGET_MS) validatedVoice = true;
        else await new Promise(r => setTimeout(r, 16));
      }

      ch.validatedVoiceIndices.add(vIdx);
      ch.voiceIdx += 1;
      lastValidatedPc = targetPc;
      lastValidatedVocalMidi = matchedVocalMidi;
    }

    // Accord entièrement chanté : validation silencieuse (sans jouer l'accord ni double rendu SVG)
    ch.status = "ok";
    ch.validatedNotes = [...ch.notes];
    progStep += 1;
  }

  if (progStep >= progTasks.length) {
    scores.progression.ok += 1;
    scores.progression.total += 1;
    isCapturingLoop = false;
    setListenState("idle", "Prêt");
    if (holdBar) holdBar.style.width = "100%";
    renderMainStaff();
    updateExerciseHeader();
    syncExerciseButtons();

    // Une fois la progression entièrement chantée correctement, on la fait entendre en entier
    setTimeout(() => {
      if (currentView === "progression" && progSubmode === "voice" && progStep >= progTasks.length && !isPlayingAudio) {
        playExerciseAudio(false, false);
      }
    }, 320);
  }
}

async function captureMelodyExercise(isAuto) {
  if (!melodyTask || melodyTask.status !== "pending") return;
  await ensureAudioContext();
  isCapturingLoop = true;
  abortCaptureFlag = false;
  syncExerciseButtons();

  await waitForQuietBarrier(800);
  const thresh = Number(document.getElementById("threshRange").value) || 0.03;
  const relThresh = thresh * 0.60;
  const td = new Float32Array(analyserNode.fftSize);
  const totalSteps = melodyTask.voices === 2 ? melodyTask.steps.length : melodyTask.notes.length;

  while (melodyTask && melodyTask.currentIdx < totalSteps) {
    if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
    const idx = melodyTask.currentIdx;
    setListenState("listen", `Note ${idx + 1}/${totalSteps}`);
    setFeedback(`${isAuto && idx === 1 ? "Écoute auto — " : ""}Jouez ${melodyTask.voices === 2 ? "les 2 voix du temps" : "la note"} <strong>#${idx + 1} / ${totalSteps}</strong>.`, "warn");

    const relEnd = performance.now() + 900;
    while (performance.now() < relEnd) {
      if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
      analyserNode.getFloatTimeDomainData(td);
      if (computeRms(td) < relThresh) break;
      await new Promise(r => setTimeout(r, 20));
    }

    const deadline = performance.now() + 9500;
    let attacked = false;
    while (performance.now() < deadline) {
      if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
      analyserNode.getFloatTimeDomainData(td);
      if (computeRms(td) >= thresh) { attacked = true; break; }
      await new Promise(r => setTimeout(r, 18));
    }
    if (!attacked) {
      isCapturingLoop = false;
      setListenState("idle", "Prêt");
      syncExerciseButtons();
      setFeedback("Temps d'attente dépassé. Cliquez sur <strong>Écouter maintenant</strong>.", "warn");
      return;
    }

    await new Promise(r => setTimeout(r, melodyTask.voices === 2 ? 180 : 85));

    if (melodyTask.voices === 2) {
      const st = melodyTask.steps[idx];
      const expectedPcs = new Set([((st.bas % 12) + 12) % 12, ((st.sop % 12) + 12) % 12]);
      const acc = new Float64Array(12);
      const sEnd = performance.now() + 360;
      while (performance.now() < sEnd) {
        if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
        const sp = analyzeChordFromPowerSpectrum();
        for (let pc = 0; pc < 12; pc++) acc[pc] += sp.chroma[pc];
        await new Promise(r => setTimeout(r, 45));
      }
      let maxA = 0;
      for (let pc = 0; pc < 12; pc++) if (acc[pc] > maxA) maxA = acc[pc];
      const ok2V = maxA > 0 && Array.from(expectedPcs).every(pc => acc[pc] / maxA >= 0.16);
      document.getElementById("lastCaptureText").textContent = `Temps #${idx + 1} : ${ok2V ? "2 voix validées" : "voix incomplètes"}`;

      if (ok2V) {
        melodyTask.validatedMask[idx] = true;
        melodyTask.currentIdx += 1;
        renderMainStaff();
      } else {
        isCapturingLoop = false;
        setListenState("idle", "Prêt");
        syncExerciseButtons();
        scheduleAutoErrorReplay(`Erreur sur le temps #${idx + 1}.`, false);
        return;
      }
    } else {
      const expectedMidi = melodyTask.notes[idx];
      const votes = new Map();
      const sEnd = performance.now() + 210;
      while (performance.now() < sEnd) {
        if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
        const m = analyzeSingleNoteFast();
        if (m !== null) votes.set(m, (votes.get(m) || 0) + 1);
        await new Promise(r => setTimeout(r, 35));
      }
      let chosen = null, bestV = 0;
      for (const [m, v] of votes.entries()) if (v > bestV) { bestV = v; chosen = m; }
      if (chosen === null) continue;
      document.getElementById("lastCaptureText").textContent = `Note #${idx + 1} captée : ${midiToName(chosen)}`;

      if (chosen === expectedMidi) {
        melodyTask.validatedMask[idx] = true;
        melodyTask.currentIdx += 1;
        renderMainStaff();
      } else {
        isCapturingLoop = false;
        setListenState("idle", "Prêt");
        syncExerciseButtons();
        scheduleAutoErrorReplay(`Fausse note sur #${idx + 1} (capté : <strong>${midiToName(chosen)}</strong>).`, false);
        return;
      }
    }
  }

  if (melodyTask && melodyTask.currentIdx >= totalSteps) {
    melodyTask.status = "ok";
    scores.melody.ok += 1;
    scores.melody.total += 1;
    isCapturingLoop = false;
    setListenState("idle", "Prêt");
    updateExerciseHeader();
    renderMainStaff();
    syncExerciseButtons();
    setFeedback("Bravo ! Dictée mélodique entièrement validée.", "ok");
  }
}

async function captureIntervalExercise(isAuto) {
  if (!intervalTask || intervalTask.status !== "pending") return;
  await ensureAudioContext();
  isCapturingLoop = true;
  abortCaptureFlag = false;
  syncExerciseButtons();
  await waitForQuietBarrier(800);

  if (intervalSubmode === "voice") {
    const tolCents = Number(document.getElementById("vocalTolRange").value) || 70;
    const targetPc = ((intervalTask.note2 % 12) + 12) % 12;
    const holdBar = document.getElementById("vocalHoldBar");
    const liveNoteEl = document.getElementById("vocalLiveNote");
    const centsEl = document.getElementById("vocalCentsReadout");

    setListenState("listen", "Chantez l'intervalle...");
    let holdMs = 0, lastT = performance.now();
    const deadline = performance.now() + 18000;

    while (performance.now() < deadline) {
      if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
      const nowT = performance.now(), dt = nowT - lastT;
      lastT = nowT;

      const v = detectVocalPitch();
      if (v) {
        liveNoteEl.textContent = `${midiToName(v.nearestMidi)} (${v.freq.toFixed(1)} Hz)`;
        centsEl.textContent = `${v.cents >= 0 ? "+" : ""}${Math.round(v.cents)} c`;
        holdMs = (v.pc === targetPc && Math.abs(v.cents) <= tolCents)
          ? Math.min(340, holdMs + dt)
          : Math.max(0, holdMs - dt * 0.7);
      } else {
        holdMs = Math.max(0, holdMs - dt * 0.6);
      }
      holdBar.style.width = `${Math.round((holdMs / 340) * 100)}%`;

      if (holdMs >= 340) {
        intervalTask.status = "ok";
        scores.interval.ok += 1;
        scores.interval.total += 1;
        isCapturingLoop = false;
        setListenState("idle", "Prêt");
        renderMainStaff();
        updateExerciseHeader();
        syncExerciseButtons();
        setFeedback(`Bravo ! Intervalle chanté juste : <strong>${escapeHtml(intervalTask.intervalObj.name)}</strong> (${escapeHtml(intervalTask.note1Name)} → ${escapeHtml(intervalTask.note2Name)}).`, "ok");
        if (document.getElementById("intervalAutoNextToggle").checked) {
          pendingAutoNextTimer = setTimeout(() => {
            if (currentView === "interval" && !isPlayingAudio && !isCapturingLoop) startNewExercise();
          }, 1300);
        }
        return;
      }
      await new Promise(r => setTimeout(r, 35));
    }

    isCapturingLoop = false;
    setListenState("idle", "Prêt");
    syncExerciseButtons();
    setFeedback("Temps d'écoute écoulé. Cliquez sur <strong>Réécouter</strong> pour réessayer.", "warn");
    return;
  }

  const thresh = Number(document.getElementById("threshRange").value) || 0.03;
  const td = new Float32Array(analyserNode.fftSize);
  setListenState("listen", "Écoute piano...");
  setFeedback(
    `${isAuto ? "Écoute auto — " : ""}${intervalTask.direction === "harmonic"
      ? `Plaquez simultanément les 2 notes à partir de <strong>${escapeHtml(intervalTask.note1Name)}</strong>.`
      : `Jouez la <strong>2e note</strong> de l'intervalle au piano (départ : <strong>${escapeHtml(intervalTask.note1Name)}</strong>).`}`,
    "warn"
  );

  const deadline = performance.now() + 9500;
  let attacked = false;
  while (performance.now() < deadline) {
    if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
    analyserNode.getFloatTimeDomainData(td);
    if (computeRms(td) >= thresh) { attacked = true; break; }
    await new Promise(r => setTimeout(r, 20));
  }
  if (!attacked) {
    isCapturingLoop = false;
    setListenState("idle", "Prêt");
    syncExerciseButtons();
    setFeedback("Aucune attaque détectée. Cliquez sur <strong>Écouter maintenant</strong>.", "warn");
    return;
  }

  await new Promise(r => setTimeout(r, intervalTask.direction === "harmonic" ? 180 : 95));
  let success = false;
  if (intervalTask.direction === "harmonic") {
    const expectedPcs = new Set([((intervalTask.note1 % 12) + 12) % 12, ((intervalTask.note2 % 12) + 12) % 12]);
    const acc = new Float64Array(12);
    const sEnd = performance.now() + 450;
    while (performance.now() < sEnd) {
      if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
      const sp = analyzeChordFromPowerSpectrum();
      for (let pc = 0; pc < 12; pc++) acc[pc] += sp.chroma[pc];
      await new Promise(r => setTimeout(r, 45));
    }
    let maxA = 0;
    for (let pc = 0; pc < 12; pc++) if (acc[pc] > maxA) maxA = acc[pc];
    success = maxA > 0 && Array.from(expectedPcs).every(pc => acc[pc] / maxA >= 0.16);
  } else {
    const votes = new Map();
    const sEnd = performance.now() + 260;
    while (performance.now() < sEnd) {
      if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
      const m = analyzeSingleNoteFast();
      if (m !== null) votes.set(m, (votes.get(m) || 0) + 1);
      await new Promise(r => setTimeout(r, 35));
    }
    let chosen = null, bestV = 0;
    for (const [m, v] of votes.entries()) if (v > bestV) { bestV = v; chosen = m; }
    document.getElementById("lastCaptureText").textContent = `Note captée : ${chosen !== null ? midiToName(chosen) : "—"}`;
    success = chosen === intervalTask.note2;
  }

  isCapturingLoop = false;
  setListenState("idle", "Prêt");
  syncExerciseButtons();

  if (success) {
    intervalTask.status = "ok";
    scores.interval.ok += 1;
    scores.interval.total += 1;
    renderMainStaff();
    updateExerciseHeader();
    setFeedback(`Bravo ! Intervalle validé : <strong>${escapeHtml(intervalTask.intervalObj.name)} (${escapeHtml(intervalTask.intervalObj.short)})</strong> : ${escapeHtml(intervalTask.note1Name)} – ${escapeHtml(intervalTask.note2Name)}.`, "ok");
    if (document.getElementById("intervalAutoNextToggle").checked) {
      pendingAutoNextTimer = setTimeout(() => {
        if (currentView === "interval" && !isPlayingAudio && !isCapturingLoop) startNewExercise();
      }, 1250);
    }
  } else {
    scheduleAutoErrorReplay("Intervalle incorrect.", false);
  }
}

async function captureSightSingingExercise(isAuto) {
  if (!sightTask) return;
  if (sightTask.rhythmMode === "imposed") {
    await captureSightSingingRhythmic(isAuto);
    return;
  }
  if (sightTask.status !== "pending") return;
  await ensureAudioContext();
  isCapturingLoop = true;
  abortCaptureFlag = false;
  syncExerciseButtons();

  await waitForQuietBarrier(800);
  const tolCents = Number(document.getElementById("vocalTolRange").value) || 70;
  const holdBar = document.getElementById("vocalHoldBar");
  const liveNoteEl = document.getElementById("vocalLiveNote");
  const centsEl = document.getElementById("vocalCentsReadout");
  if (!sightTask.lastHeardByIdx) sightTask.lastHeardByIdx = {};

  while (sightTask && sightTask.currentIdx < sightTask.notes.length) {
    if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
    const idx = sightTask.currentIdx;
    if (sightTask.singMask && !sightTask.singMask[idx]) {
      sightTask.validatedMask[idx] = true;
      sightTask.currentIdx += 1;
      continue;
    }
    const targetMidi = sightTask.notes[idx];
    const targetPc = ((targetMidi % 12) + 12) % 12;
    const syllable = sightWithLyrics && sightTask.lyrics[idx] ? ` (« ${escapeHtml(sightTask.lyrics[idx])} »)` : "";
    const internalHint = sightTask.internalStep > 1
      ? ` <span class="text-xs opacity-80">(écoute interne 1/${sightTask.internalStep} : pensez les notes entre parenthèses)</span>`
      : "";
    const basePrompt = `${isAuto && idx === 0 ? "Écoute auto — " : ""}Chantez la note <strong>#${idx + 1}</strong>${syllable} (toutes octaves acceptées).${internalHint}`;

    setListenState("listen", `Note ${idx + 1}/${sightTask.notes.length}`);
    setFeedback(basePrompt, "warn");
    holdBar.style.width = "0%";
    renderMainStaff();

    let holdMs = 0, lastT = performance.now(), validatedNote = false;
    let wrongCandMidi = null, wrongMs = 0, wrongCentsSum = 0, wrongCount = 0;
    let lastShownMidi = null, lastShownCents = null, lastRenderTs = 0;

    while (!validatedNote) {
      if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
      const nowT = performance.now(), dt = nowT - lastT;
      lastT = nowT;

      const v = detectVocalPitch();
      if (v) {
        liveNoteEl.textContent = `${midiToName(v.nearestMidi)} (${v.freq.toFixed(1)} Hz)`;
        centsEl.textContent = `${v.cents >= 0 ? "+" : ""}${Math.round(v.cents)} c`;
        const isMatch = v.pc === targetPc && Math.abs(v.cents) <= tolCents;
        if (isMatch) {
          holdMs = Math.min(260, holdMs + dt);
          wrongCandMidi = null;
          wrongMs = 0;
          wrongCentsSum = 0;
          wrongCount = 0;
        } else {
          holdMs = Math.max(0, holdMs - dt * 0.65);
          if (v.nearestMidi === wrongCandMidi) {
            wrongMs += dt;
            wrongCentsSum += v.cents;
            wrongCount += 1;
          } else {
            wrongCandMidi = v.nearestMidi;
            wrongMs = dt;
            wrongCentsSum = v.cents;
            wrongCount = 1;
          }
          if (wrongMs >= 95 && wrongCount > 0) {
            const avgCents = Math.round(wrongCentsSum / wrongCount);
            sightTask.lastHeardByIdx[idx] = {
              midi: v.nearestMidi,
              pc: v.pc,
              cents: avgCents,
              freq: v.freq
            };
            const centsStr = `${avgCents >= 0 ? "+" : ""}${avgCents} c`;
            const changed = v.nearestMidi !== lastShownMidi || lastShownCents === null || Math.abs(avgCents - lastShownCents) >= 10;
            if (changed && (nowT - lastRenderTs >= 160)) {
              lastShownMidi = v.nearestMidi;
              lastShownCents = avgCents;
              lastRenderTs = nowT;
              renderMainStaff();
              setFeedback(
                `${basePrompt} <span class="font-semibold" style="color:#d97706;">· Entendue : ${escapeHtml(midiToName(v.nearestMidi))} (${centsStr})</span>`,
                "warn"
              );
              const lastCapEl = document.getElementById("lastCaptureText");
              if (lastCapEl) {
                lastCapEl.textContent = `Note #${idx + 1} non validée — entendue : ${midiToName(v.nearestMidi)} (${centsStr}, ${v.freq.toFixed(1)} Hz)`;
              }
            }
          }
        }
      } else {
        holdMs = Math.max(0, holdMs - dt * 0.55);
        wrongCandMidi = null;
        wrongMs = 0;
        wrongCentsSum = 0;
        wrongCount = 0;
      }
      holdBar.style.width = `${Math.round((holdMs / 260) * 100)}%`;

      if (holdMs >= 260) validatedNote = true;
      else await new Promise(r => setTimeout(r, 32));
    }

    delete sightTask.lastHeardByIdx[idx];
    sightTask.validatedMask[idx] = true;
    sightTask.currentIdx += 1;
    while (sightTask.currentIdx < sightTask.notes.length && sightTask.singMask && !sightTask.singMask[sightTask.currentIdx]) {
      sightTask.validatedMask[sightTask.currentIdx] = true;
      sightTask.currentIdx += 1;
    }
    renderMainStaff();
    updateExerciseHeader();

    if (sightTask.currentIdx < sightTask.notes.length) {
      const nextMidi = sightTask.notes[sightTask.currentIdx];
      if (((nextMidi % 12) + 12) % 12 === targetPc) {
        await new Promise(r => setTimeout(r, sightTask.internalStep > 1 ? 450 : 220));
      }
    }
  }

  if (sightTask && sightTask.currentIdx >= sightTask.notes.length) {
    sightTask.status = "ok";
    scores.sight_singing.ok += 1;
    scores.sight_singing.total += 1;
    isCapturingLoop = false;
    setListenState("idle", "Prêt");
    holdBar.style.width = "100%";
    renderMainStaff();
    updateExerciseHeader();
    syncExerciseButtons();
    setFeedback("Bravo ! Déchiffrage chanté réussi. Nouvel exercice dans un instant...", "ok");
    pendingAutoNextTimer = setTimeout(() => {
      if (currentView === "sight_singing" && !isPlayingAudio && !isCapturingLoop) startNewExercise();
    }, 1500);
  }
}

/**
 * Capture rythmique synchronisée sur l'horloge matérielle AudioContext (binaires, ternaires & doubles croches).
 */
async function captureSightSingingRhythmic(isAuto) {
  if (!sightTask || sightTask.rhythmMode !== "imposed") return;
  await ensureAudioContext();
  isCapturingLoop = true;
  abortCaptureFlag = false;
  sightTask.status = "pending";
  syncExerciseButtons();

  sightTask.events.forEach(ev => {
    ev.evalState = "pending";
    ev.heardInfo = null;
  });
  sightTask.activeEventIdx = -1;
  const diagBoxStart = document.getElementById("faultExplanations");
  if (diagBoxStart) {
    diagBoxStart.innerHTML = "";
    diagBoxStart.classList.add("hidden");
  }
  renderMainStaff();

  await waitForQuietBarrier(550);
  if (abortCaptureFlag || isPlaybackLocked) {
    isCapturingLoop = false;
    syncExerciseButtons();
    return;
  }

  const beatsPerBar = sightTask.meter.beatsPerBar;
  const beatSec = 60 / sightTask.bpm;
  const tolCents = Number(document.getElementById("vocalTolRange").value) || 70;
  const playClicksDuring = document.getElementById("sightMetronomeClickToggle").checked;
  const holdBar = document.getElementById("vocalHoldBar");
  const liveNoteEl = document.getElementById("vocalLiveNote");
  const centsEl = document.getElementById("vocalCentsReadout");

  const countInStart = audioCtx.currentTime + 0.12;
  const pieceStart = countInStart + beatsPerBar * beatSec;
  const pieceEnd = pieceStart + sightTask.totalPulses * beatSec;

  for (let b = 0; b < beatsPerBar; b++) {
    playMetronomeClick(countInStart + b * beatSec, b === 0, 0.24);
  }
  if (playClicksDuring) {
    const totalFullBeats = Math.ceil(sightTask.totalPulses);
    for (let b = 0; b < totalFullBeats; b++) {
      playMetronomeClick(pieceStart + b * beatSec, b % beatsPerBar === 0, 0.10);
    }
  }

  setListenState("play", "Décompte...");
  setFeedback(
    `${isAuto ? "Décompte — " : ""}Suivez la pulsation (${sightTask.meter.num}/${sightTask.meter.den} · ${sightTask.bpm} BPM) puis chantez dès la mesure 1.`,
    "warn"
  );

  let lastCountBeat = -1;
  const countInWallDeadline = performance.now() + Math.ceil(Math.max(0, pieceStart - audioCtx.currentTime) * 1000) + 1500;
  let lastCountClockVal = audioCtx.currentTime;
  let lastCountClockMoveTs = performance.now();

  while (audioCtx && audioCtx.currentTime < pieceStart) {
    const wallNow = performance.now();
    if (audioCtx.currentTime > lastCountClockVal + 1e-4) {
      lastCountClockVal = audioCtx.currentTime;
      lastCountClockMoveTs = wallNow;
    }
    const clockStalled = (wallNow - lastCountClockMoveTs) > 650;
    if (
      abortCaptureFlag ||
      isPlaybackLocked ||
      document.hidden ||
      audioCtx.state !== "running" ||
      clockStalled ||
      wallNow > countInWallDeadline
    ) {
      isCapturingLoop = false;
      setListenState("idle", "Prêt");
      syncExerciseButtons();
      if (clockStalled && !abortCaptureFlag) {
        setFeedback("Le décompte a été interrompu (veille audio). Cliquez sur <strong>Lancer le décompte</strong> pour reprendre.", "warn");
      }
      return;
    }
    const cb = Math.floor((audioCtx.currentTime - countInStart) / beatSec);
    if (cb >= 0 && cb < beatsPerBar && cb !== lastCountBeat) {
      lastCountBeat = cb;
      renderSightBeatBar(beatsPerBar, cb, `Décompte : ${cb + 1} / ${beatsPerBar}`, true);
    }
    await new Promise(r => setTimeout(r, 20));
  }

  setListenState("listen", "Chantez en rythme !");
  const DEFAULT_LATENCY_SEC = 0.055;
  const minLagSec = -0.030;
  const maxLagSec = Math.min(0.200, beatSec * 0.35);
  const capturedSamples = [];
  let lastRenderedIdx = -1;
  let lastBeatShown = -1;

  // Résume la note réellement entendue (MIDI dominant + déviation moyenne en cents) sur une fenêtre de trames
  const summarizeHeardWindow = windowSamples => {
    const frames = windowSamples.length;
    let voiced = 0;
    const pcCounts = new Int32Array(12);
    const midiStats = new Map();

    for (const s of windowSamples) {
      if (!s.voiced || s.midi === null || s.pc < 0 || s.pc >= 12) continue;
      voiced += 1;
      pcCounts[s.pc] += 1;
      let st = midiStats.get(s.midi);
      if (!st) {
        st = { count: 0, centsSum: 0, freqSum: 0, pc: s.pc };
        midiStats.set(s.midi, st);
      }
      st.count += 1;
      st.centsSum += s.cents;
      st.freqSum += s.freq;
    }

    if (voiced === 0) {
      return { midi: null, pc: -1, cents: null, freq: 0, voiced: 0, frames, dominantCount: 0 };
    }

    let bestPc = -1, bestPcCount = 0;
    for (let pc = 0; pc < 12; pc++) {
      if (pcCounts[pc] > bestPcCount) {
        bestPcCount = pcCounts[pc];
        bestPc = pc;
      }
    }

    let bestMidi = null, bestMidiSt = null;
    for (const [m, st] of midiStats.entries()) {
      if (st.pc !== bestPc) continue;
      if (!bestMidiSt || st.count > bestMidiSt.count) {
        bestMidi = m;
        bestMidiSt = st;
      }
    }

    return {
      midi: bestMidi,
      pc: bestPc,
      cents: bestMidiSt ? Math.round(bestMidiSt.centsSum / bestMidiSt.count) : null,
      freq: bestMidiSt ? (bestMidiSt.freqSum / bestMidiSt.count) : 0,
      voiced,
      frames,
      dominantCount: bestPcCount
    };
  };

  // Piste 1 : assignation exclusive (1 trame = 1 seule note, sans chevauchement grace avant le début)
  // Une légère marge asymétrique de +20 ms en fin de note est autorisée uniquement si elle n'empiète pas sur une note suivante.
  const evaluateEventsForLag = lagSec => {
    const evs = sightTask.events;
    const buckets = Array.from({ length: evs.length }, () => []);
    const tailPulses = Math.min(0.08, 0.020 / beatSec);

    for (const s of capturedSamples) {
      const p = (s.rawSec - lagSec) / beatSec;
      if (p < 0) continue;

      let assignedIdx = -1;
      for (let k = 0; k < evs.length; k++) {
        const ev = evs[k];
        if (p >= ev.startPulse && p < ev.startPulse + ev.durationPulses) {
          assignedIdx = k;
          break;
        }
      }

      // Fin de phrase : +20 ms attribués à la dernière note chantée
      if (assignedIdx === -1 && evs.length > 0 && p >= sightTask.totalPulses && p <= sightTask.totalPulses + tailPulses) {
        const lastEv = evs[evs.length - 1];
        if (!lastEv.isRest && lastEv.isSung) assignedIdx = evs.length - 1;
      }

      // Note suivie d'un silence : +20 ms en fin de note dans la zone morte initiale du silence (sans empiéter sur le silence utile)
      if (assignedIdx > 0 && evs[assignedIdx].isRest) {
        const restEv = evs[assignedIdx];
        const prevEv = evs[assignedIdx - 1];
        const restDeadEnd = restEv.startPulse + Math.min(restEv.durationPulses * 0.18, tailPulses);
        if (!prevEv.isRest && prevEv.isSung && p < restDeadEnd) {
          assignedIdx = assignedIdx - 1;
        }
      }

      if (assignedIdx >= 0) {
        buckets[assignedIdx].push({ p, s });
      }
    }

    return evs.map((ev, k) => {
      if (!ev) return { state: "pending", heardInfo: null };
      const items = buckets[k];

      if (ev.isRest) {
        const rStart = ev.startPulse + ev.durationPulses * 0.18;
        const rEnd = ev.startPulse + ev.durationPulses * 0.85;
        const restSamples = [];
        for (const { p, s } of items) {
          if (p >= rStart && p <= rEnd) restSamples.push(s);
        }
        const heardInfo = summarizeHeardWindow(restSamples);
        const voicedRatio = heardInfo.frames > 0 ? heardInfo.voiced / heardInfo.frames : 0;
        return { state: voicedRatio <= 0.35 ? "ok" : "rhythm_err", heardInfo };
      }

      if (!ev.isSung) return { state: "ok", heardInfo: null };

      const isVeryShort = ev.durationPulses <= 0.35;
      const isShort = ev.durationPulses <= 0.65;
      const winStart = isShort ? ev.startPulse : ev.startPulse + ev.durationPulses * 0.06;
      const targetPc = ((ev.midi % 12) + 12) % 12;

      // Piste 2 : vérifie la dominance (note majoritaire / mode) et la tenue consécutive
      const evalSamples = [];
      let frames = 0, voiced = 0, pitchOk = 0;
      let curPitchStreak = 0, maxPitchStreak = 0;
      const pcCounts = new Int32Array(12);

      for (const { p, s } of items) {
        if (p < winStart) continue;
        evalSamples.push(s);
        frames += 1;
        if (s.voiced) {
          voiced += 1;
          if (s.pc >= 0 && s.pc < 12) pcCounts[s.pc] += 1;
          if (s.pc === targetPc && Math.abs(s.cents) <= tolCents) {
            pitchOk += 1;
            curPitchStreak += 1;
            if (curPitchStreak > maxPitchStreak) maxPitchStreak = curPitchStreak;
          } else {
            curPitchStreak = 0;
          }
        } else {
          curPitchStreak = 0;
        }
      }

      const heardInfo = summarizeHeardWindow(evalSamples);
      let maxOtherPcCount = 0;
      for (let pc = 0; pc < 12; pc++) {
        if (pc !== targetPc && pcCounts[pc] > maxOtherPcCount) {
          maxOtherPcCount = pcCounts[pc];
        }
      }

      const pitchRatio = voiced > 0 ? pitchOk / voiced : 0;
      const isDominant = pitchOk > 0 && pitchOk >= maxOtherPcCount;

      let state;
      if (isVeryShort) {
        const hasVoice = voiced >= 2;
        const pitchGood = maxPitchStreak >= 2 && pitchRatio >= 0.45 && isDominant;
        state = !hasVoice ? "rhythm_err" : (pitchGood ? "ok" : "pitch_warn");
      } else if (isShort) {
        const hasVoice = voiced >= 2 || (frames > 0 && voiced / frames >= 0.16);
        const pitchGood = maxPitchStreak >= 3 && pitchRatio >= 0.50 && isDominant;
        state = !hasVoice ? "rhythm_err" : (pitchGood ? "ok" : "pitch_warn");
      } else {
        const voicedRatio = frames > 0 ? voiced / frames : 0;
        state = voicedRatio < 0.22 ? "rhythm_err" : ((pitchRatio >= 0.35 && isDominant) ? "ok" : "pitch_warn");
      }

      return { state, heardInfo };
    });
  };

  const captureEndAudioSec = pieceEnd + maxLagSec + 0.12;
  const captureWallDeadline = performance.now() + Math.ceil(Math.max(0, captureEndAudioSec - audioCtx.currentTime) * 1000) + 2000;
  let lastCaptureClockVal = audioCtx.currentTime;
  let lastCaptureClockMoveTs = performance.now();

  while (audioCtx && audioCtx.currentTime < captureEndAudioSec) {
    const wallNow = performance.now();
    if (audioCtx.currentTime > lastCaptureClockVal + 1e-4) {
      lastCaptureClockVal = audioCtx.currentTime;
      lastCaptureClockMoveTs = wallNow;
    }
    const clockStalled = (wallNow - lastCaptureClockMoveTs) > 650;
    if (
      abortCaptureFlag ||
      isPlaybackLocked ||
      document.hidden ||
      audioCtx.state !== "running" ||
      clockStalled ||
      wallNow > captureWallDeadline
    ) {
      if (typeof updateMainStaffLiveCursor === "function") updateMainStaffLiveCursor(-1);
      isCapturingLoop = false;
      setListenState("idle", "Prêt");
      syncExerciseButtons();
      if (clockStalled && !abortCaptureFlag) {
        setFeedback("L'horloge audio a été interrompue. Cliquez sur <strong>Relancer le décompte</strong> pour reprendre.", "warn");
      }
      return;
    }

    const nowSec = audioCtx.currentTime;
    const rawSec = nowSec - pieceStart;
    const elapsedPulses = rawSec / beatSec;
    const evalPulses = (rawSec - DEFAULT_LATENCY_SEC) / beatSec;

    const curBeatInt = Math.floor(Math.max(0, elapsedPulses));
    if (curBeatInt !== lastBeatShown && elapsedPulses < sightTask.totalPulses) {
      lastBeatShown = curBeatInt;
      const barNum = Math.floor(curBeatInt / beatsPerBar) + 1;
      const beatInBar = curBeatInt % beatsPerBar;
      renderSightBeatBar(beatsPerBar, beatInBar, `Mesure ${barNum} · Temps ${beatInBar + 1}`, false);
    }

    // Piste 3 : minCorr relevé à 0.56 pour filtrer les consonnes et souffles sans perdre en réactivité
    const v = detectVocalPitch({ minCorr: 0.56, rmsFactor: 0.45 });
    capturedSamples.push({
      rawSec,
      voiced: Boolean(v),
      pc: v ? v.pc : -1,
      midi: v ? v.nearestMidi : null,
      cents: v ? v.cents : 999,
      freq: v ? v.freq : 0
    });

    if (v) {
      liveNoteEl.textContent = `${midiToName(v.nearestMidi)} (${v.freq.toFixed(1)} Hz)`;
      centsEl.textContent = `${v.cents >= 0 ? "+" : ""}${Math.round(v.cents)} c`;
    }

    const evalIdx = sightTask.events.findIndex(ev => evalPulses >= ev.startPulse && evalPulses < ev.startPulse + ev.durationPulses);
    if (evalIdx >= 0) {
      const ev = sightTask.events[evalIdx];
      if (v && !ev.isRest && ev.isSung) {
        const targetPc = ((ev.midi % 12) + 12) % 12;
        holdBar.style.width = (v.pc === targetPc && Math.abs(v.cents) <= tolCents) ? "100%" : "35%";
      } else if (!v) {
        holdBar.style.width = "0%";
      }
    }

    // Piste 4 : déplace uniquement un curseur léger sur le SVG déjà gravé (zéro reconstruction pendant le chant)
    const visIdx = sightTask.events.findIndex(ev => elapsedPulses >= ev.startPulse && elapsedPulses < ev.startPulse + ev.durationPulses);
    if (visIdx !== lastRenderedIdx && visIdx >= 0) {
      lastRenderedIdx = visIdx;
      sightTask.activeEventIdx = visIdx;
      if (typeof updateMainStaffLiveCursor === "function") {
        updateMainStaffLiveCursor(visIdx);
      }
    }

    await new Promise(r => setTimeout(r, 16));
  }

  if (typeof updateMainStaffLiveCursor === "function") updateMainStaffLiveCursor(-1);

  // Piste 2 : recalage global automatique de la latence matérielle sur toute la phrase
  let bestLagSec = DEFAULT_LATENCY_SEC;
  let bestLagScore = -Infinity;
  let bestResults = null;

  for (let candLag = minLagSec; candLag <= maxLagSec + 1e-6; candLag += 0.015) {
    let score = 0;
    const results = evaluateEventsForLag(candLag);
    for (let k = 0; k < sightTask.events.length; k++) {
      const ev = sightTask.events[k];
      const st = results[k].state;
      if (ev.isRest) {
        if (st === "ok") score += 1.8;
      } else if (ev.isSung) {
        if (st === "ok") score += 3.0;
        else if (st === "pitch_warn") score += 1.0;
      }
    }
    // Légère préférence pour la latence nominale en cas d'égalité stricte
    score -= Math.abs(candLag - DEFAULT_LATENCY_SEC) * 0.4;
    if (score > bestLagScore) {
      bestLagScore = score;
      bestLagSec = candLag;
      bestResults = results;
    }
  }

  if (bestResults) {
    for (let k = 0; k < sightTask.events.length; k++) {
      sightTask.events[k].evalState = bestResults[k].state;
      sightTask.events[k].heardInfo = bestResults[k].heardInfo;
    }
  }
  const lastCapEl = document.getElementById("lastCaptureText");
  if (lastCapEl) {
    const lagMs = Math.round(bestLagSec * 1000);
    lastCapEl.textContent = `Déchiffrage rythmique · recalage latence : ${lagMs >= 0 ? "+" : ""}${lagMs} ms`;
  }
  sightTask.activeEventIdx = -1;

  // Résumé compact des notes non validées (attendue vs entendue) pour faciliter le diagnostic
  const diagBox = document.getElementById("faultExplanations");
  if (diagBox) {
    let noteCounter = 0;
    const failedChips = [];
    sightTask.events.forEach(ev => {
      if (!ev.isRest) noteCounter += 1;
      if (ev.evalState !== "pitch_warn" && ev.evalState !== "rhythm_err") return;
      const hi = ev.heardInfo;
      const barLabel = `M${(ev.barIndex || 0) + 1}`;
      const expectedTxt = ev.isRest ? "Silence" : `#${noteCounter} ${midiToName(ev.midi)}`;
      let heardTxt = "silence";
      if (hi && hi.midi !== null) {
        const cStr = typeof hi.cents === "number" ? ` ${hi.cents >= 0 ? "+" : ""}${hi.cents}c` : "";
        heardTxt = `${midiToName(hi.midi)}${cStr} (${hi.voiced}/${hi.frames})`;
      } else if (hi) {
        heardTxt = `silence (0/${hi.frames})`;
      }
      const badgeCls = ev.evalState === "rhythm_err"
        ? "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30"
        : "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30";
      failedChips.push(
        `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-mono ${badgeCls}">${escapeHtml(barLabel)} ${escapeHtml(expectedTxt)} → <strong>${escapeHtml(heardTxt)}</strong></span>`
      );
    });

    if (failedChips.length > 0) {
      diagBox.innerHTML = `<div class="flex flex-wrap gap-1 max-h-20 overflow-y-auto pt-0.5">${failedChips.join("")}</div>`;
      diagBox.classList.remove("hidden");
    } else {
      diagBox.innerHTML = "";
      diagBox.classList.add("hidden");
    }
  }

  const sungEvents = sightTask.events.filter(ev => !ev.isRest && ev.isSung);
  const restEvents = sightTask.events.filter(ev => ev.isRest);
  const pitchOkCount = sungEvents.filter(ev => ev.evalState === "ok").length;
  const rhythmOkCount =
    sungEvents.filter(ev => ev.evalState === "ok" || ev.evalState === "pitch_warn").length +
    restEvents.filter(ev => ev.evalState === "ok").length;
  const totalEvaluated = sungEvents.length + restEvents.length;

  const pitchPct = sungEvents.length ? Math.round((pitchOkCount / sungEvents.length) * 100) : 100;
  const rhythmPct = totalEvaluated ? Math.round((rhythmOkCount / totalEvaluated) * 100) : 100;
  const passed = pitchPct >= 70 && rhythmPct >= 75;

  sightTask.status = "ok";
  scores.sight_singing.total += 1;
  if (passed) scores.sight_singing.ok += 1;

  isCapturingLoop = false;
  setListenState("idle", "Prêt");
  renderSightBeatBar(beatsPerBar, -1, `Terminé · Justesse ${pitchPct} % · Rythme ${rhythmPct} %`, false);
  renderMainStaff();
  updateExerciseHeader();
  syncExerciseButtons();

  setFeedback(
    `${passed ? "<strong>Bravo !</strong> " : "<strong>Bilan du déchiffrage :</strong> "}Justesse : <strong>${pitchPct} %</strong> (${pitchOkCount}/${sungEvents.length} notes justes) · Mise en place rythmique : <strong>${rhythmPct} %</strong>. ` +
    `<span class="text-xs opacity-80">(Vert : juste et en place · Ambre : hauteur à ajuster · Rouge : retard ou silence non respecté. Cliquez sur <strong>Relancer le décompte</strong> pour retenter ou <strong>Nouvel exercice</strong>.)</span>`,
    passed ? "ok" : "warn"
  );
}

async function captureChordArpeggioExercise(isAuto) {
  if (!arpTask || arpTask.status !== "pending") return;
  await ensureAudioContext();
  isCapturingLoop = true;
  abortCaptureFlag = false;
  syncExerciseButtons();

  await waitForQuietBarrier(800);
  if (abortCaptureFlag || isPlaybackLocked) {
    isCapturingLoop = false;
    syncExerciseButtons();
    return;
  }

  const tolCents = Number(document.getElementById("vocalTolRange").value) || 70;
  const holdBar = document.getElementById("vocalHoldBar");
  const liveNoteEl = document.getElementById("vocalLiveNote");
  const centsEl = document.getElementById("vocalCentsReadout");
  const totalNotes = arpTask.singOrder.length;
  const HOLD_TARGET_MS = 130;
  const MAX_GLISS_STEP_SEMI = 0.35;

  let lastValidatedPc = null;
  let lastValidatedVocalMidi = null;

  while (arpTask && arpTask.currentIdx < totalNotes) {
    if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
    const idx = arpTask.currentIdx;
    const targetMidi = arpTask.singOrder[idx];
    const targetPc = ((targetMidi % 12) + 12) % 12;
    const samePcAsPrev = lastValidatedPc !== null && lastValidatedPc === targetPc;
    const posLabel = arpTask.order === "desc"
      ? (idx === 0 ? "la note la plus aiguë" : idx === totalNotes - 1 ? "la basse" : `la note #${idx + 1} (en descendant)`)
      : (idx === 0 ? "la basse" : idx === totalNotes - 1 ? "la note la plus aiguë" : `la note #${idx + 1} (en montant)`);

    setListenState("listen", `Note ${idx + 1}/${totalNotes}`);
    setFeedback(`${isAuto && idx === 0 ? "Écoute auto — " : ""}Chantez <strong>${posLabel}</strong> de l'accord (${idx + 1} / ${totalNotes}, toutes octaves acceptées).`, "warn");
    if (holdBar) holdBar.style.width = "0%";
    // Point 6 : un seul rendu SVG par transition (évite le double renderMainStaff() entre deux notes)
    renderMainStaff();

    // Garde-fou de réarticulation uniquement si deux notes consécutives partagent la même classe de hauteur
    if (samePcAsPrev) {
      let breakMs = 0;
      let lastSepT = performance.now();
      while (true) {
        if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
        const nowT = performance.now();
        const dt = Math.min(48, Math.max(0, nowT - lastSepT));
        lastSepT = nowT;
        const v = detectVocalPitch();
        if (v) {
          if (liveNoteEl) liveNoteEl.textContent = `${midiToName(v.nearestMidi)} (${v.freq.toFixed(1)} Hz)`;
          if (centsEl) centsEl.textContent = `${v.cents >= 0 ? "+" : ""}${Math.round(v.cents)} c`;
          const jumpedOctave = lastValidatedVocalMidi !== null && Math.abs(v.nearestMidi - lastValidatedVocalMidi) >= 7 && v.pc === targetPc;
          if (jumpedOctave) break;
          if (v.pc !== targetPc) breakMs += dt;
          else breakMs = 0;
        } else {
          breakMs += dt;
        }
        if (breakMs >= 45) break;
        await new Promise(r => setTimeout(r, 16));
      }
    }

    let holdMs = 0, lastT = performance.now(), validatedNote = false;
    let matchedVocalMidi = null;
    let prevMidiFloat = null;
    let unvoicedMs = 0;

    while (!validatedNote) {
      if (abortCaptureFlag || isPlaybackLocked) { isCapturingLoop = false; syncExerciseButtons(); return; }
      const nowT = performance.now();
      // Borne dt pour éviter qu'une micro-latence d'affichage ne valide une note en une seule trame
      const dt = Math.min(48, Math.max(0, nowT - lastT));
      lastT = nowT;

      const v = detectVocalPitch();
      if (v) {
        unvoicedMs = 0;
        if (liveNoteEl) liveNoteEl.textContent = `${midiToName(v.nearestMidi)} (${v.freq.toFixed(1)} Hz)`;
        if (centsEl) centsEl.textContent = `${v.cents >= 0 ? "+" : ""}${Math.round(v.cents)} c`;

        // Point 4 : filtre anti-glissando (exige une hauteur posée entre deux trames consécutives)
        const isStablePitch = prevMidiFloat !== null && Math.abs(v.midiFloat - prevMidiFloat) <= MAX_GLISS_STEP_SEMI;
        prevMidiFloat = v.midiFloat;

        if (v.pc === targetPc && Math.abs(v.cents) <= tolCents) {
          if (isStablePitch) {
            // Point 3 : validation adaptative (~105 ms si note nette et centrée, ~170 ms si plus flottante)
            const isClean = Math.abs(v.cents) <= 35 && v.corr >= 0.72;
            const rate = isClean ? 1.25 : 0.75;
            holdMs = Math.min(HOLD_TARGET_MS, holdMs + dt * rate);
            matchedVocalMidi = v.nearestMidi;
          }
        } else {
          // Point 5 : vide franchement la jauge si une autre note stable est chantée, doucement en transition
          const decayRate = isStablePitch ? 1.4 : 0.45;
          holdMs = Math.max(0, holdMs - dt * decayRate);
        }
      } else {
        prevMidiFloat = null;
        unvoicedMs += dt;
        // Point 5 : décroissance très douce pendant une micro-coupure de consonne (<= 45 ms)
        const decayRate = unvoicedMs <= 45 ? 0.12 : 0.55;
        holdMs = Math.max(0, holdMs - dt * decayRate);
      }
      if (holdBar) holdBar.style.width = `${Math.round((holdMs / HOLD_TARGET_MS) * 100)}%`;

      if (holdMs >= HOLD_TARGET_MS) validatedNote = true;
      else await new Promise(r => setTimeout(r, 16));
    }

    arpTask.validatedMidis.add(targetMidi);
    arpTask.currentIdx += 1;
    lastValidatedPc = targetPc;
    lastValidatedVocalMidi = matchedVocalMidi;
  }

  if (arpTask && arpTask.currentIdx >= totalNotes) {
    arpTask.status = "ok";
    scores.chord_arpeggio.ok += 1;
    scores.chord_arpeggio.total += 1;
    isCapturingLoop = false;
    setListenState("idle", "Prêt");
    if (holdBar) holdBar.style.width = "100%";
    renderMainStaff();
    updateExerciseHeader();
    syncExerciseButtons();
    setFeedback(
      `Bravo ! Arpège chanté validé : <strong>${escapeHtml(arpTask.chordName)}</strong> — <strong>${escapeHtml(arpTask.inversionName)}</strong> (${arpTask.singOrder.map(m => midiToName(m)).join(" → ")}).`,
      "ok"
    );
    if (document.getElementById("arpAutoNextToggle").checked) {
      pendingAutoNextTimer = setTimeout(() => {
        if (currentView === "chord_arpeggio" && !isPlayingAudio && !isCapturingLoop) startNewExercise();
      }, 1450);
    }
  }
}