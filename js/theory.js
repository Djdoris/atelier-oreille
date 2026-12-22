/* =========================================================================
   MODULE THÉORIE MUSICALE : 7 CLÉS, 25 TONALITÉS + ATONAL, ACCORDS, INTERVALLES
   ========================================================================= */
const PREFS_KEY = "atelier_oreille_musicale_prefs_v2";

const NOTE_SHARP = ["Do", "Do♯", "Ré", "Ré♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
const NOTE_FLAT  = ["Do", "Ré♭", "Ré", "Mi♭", "Mi", "Fa", "Sol♭", "Sol", "La♭", "La", "Si♭", "Si"];
const INV_NAMES  = { 0: "État fondamental", 1: "1er renversement", 2: "2e renversement", 3: "3e renversement" };

/* Définition des 7 clés musicales (position diatonique de la 1re ligne et tessiture adaptée) */
const CLEF_DEFS = {
  treble: { id: "treble", label: "Clé de Sol (2e ligne)",     short: "Sol 2", type: "G", line: 2, refDiat: 30, minM: 57, maxM: 74 },
  ut1:    { id: "ut1",    label: "Clé d'Ut 1re ligne",        short: "Ut 1",  type: "C", line: 1, refDiat: 28, minM: 57, maxM: 74 },
  ut2:    { id: "ut2",    label: "Clé d'Ut 2e ligne",         short: "Ut 2",  type: "C", line: 2, refDiat: 26, minM: 55, maxM: 72 },
  ut3:    { id: "ut3",    label: "Clé d'Ut 3e ligne (Alto)",  short: "Ut 3",  type: "C", line: 3, refDiat: 24, minM: 52, maxM: 69 },
  ut4:    { id: "ut4",    label: "Clé d'Ut 4e ligne (Ténor)", short: "Ut 4",  type: "C", line: 4, refDiat: 22, minM: 48, maxM: 65 },
  bass3:  { id: "bass3",  label: "Clé de Fa 3e ligne",        short: "Fa 3",  type: "F", line: 3, refDiat: 20, minM: 45, maxM: 62 },
  bass:   { id: "bass",   label: "Clé de Fa 4e ligne",        short: "Fa 4",  type: "F", line: 4, refDiat: 18, minM: 43, maxM: 60 }
};
const ALL_CLEF_IDS = Object.keys(CLEF_DEFS);

const ATONAL_KEY = { id: "atonal", label: "Atonal", tonicPc: 0, mode: "atonal", preferFlats: false, fifths: 0 };

const ALL_KEYS = [
  { id: "C_maj",  label: "Do majeur",   tonicPc: 0,  mode: "major", preferFlats: false, fifths: 0 },
  { id: "G_maj",  label: "Sol majeur",  tonicPc: 7,  mode: "major", preferFlats: false, fifths: 1 },
  { id: "D_maj",  label: "Ré majeur",   tonicPc: 2,  mode: "major", preferFlats: false, fifths: 2 },
  { id: "A_maj",  label: "La majeur",   tonicPc: 9,  mode: "major", preferFlats: false, fifths: 3 },
  { id: "E_maj",  label: "Mi majeur",   tonicPc: 4,  mode: "major", preferFlats: false, fifths: 4 },
  { id: "B_maj",  label: "Si majeur",   tonicPc: 11, mode: "major", preferFlats: false, fifths: 5 },
  { id: "Fs_maj", label: "Fa♯ majeur",  tonicPc: 6,  mode: "major", preferFlats: false, fifths: 6 },
  { id: "F_maj",  label: "Fa majeur",   tonicPc: 5,  mode: "major", preferFlats: true,  fifths: -1 },
  { id: "Bb_maj", label: "Si♭ majeur",  tonicPc: 10, mode: "major", preferFlats: true,  fifths: -2 },
  { id: "Eb_maj", label: "Mi♭ majeur",  tonicPc: 3,  mode: "major", preferFlats: true,  fifths: -3 },
  { id: "Ab_maj", label: "La♭ majeur",  tonicPc: 8,  mode: "major", preferFlats: true,  fifths: -4 },
  { id: "Db_maj", label: "Ré♭ majeur",  tonicPc: 1,  mode: "major", preferFlats: true,  fifths: -5 },
  { id: "Gb_maj", label: "Sol♭ majeur", tonicPc: 6,  mode: "major", preferFlats: true,  fifths: -6 },
  { id: "A_min",  label: "La mineur",   tonicPc: 9,  mode: "minor", preferFlats: false, fifths: 0 },
  { id: "E_min",  label: "Mi mineur",   tonicPc: 4,  mode: "minor", preferFlats: false, fifths: 1 },
  { id: "B_min",  label: "Si mineur",   tonicPc: 11, mode: "minor", preferFlats: false, fifths: 2 },
  { id: "Fs_min", label: "Fa♯ mineur",  tonicPc: 6,  mode: "minor", preferFlats: false, fifths: 3 },
  { id: "Cs_min", label: "Do♯ mineur",  tonicPc: 1,  mode: "minor", preferFlats: false, fifths: 4 },
  { id: "Gs_min", label: "Sol♯ mineur", tonicPc: 8,  mode: "minor", preferFlats: false, fifths: 5 },
  { id: "D_min",  label: "Ré mineur",   tonicPc: 2,  mode: "minor", preferFlats: true,  fifths: -1 },
  { id: "G_min",  label: "Sol mineur",  tonicPc: 7,  mode: "minor", preferFlats: true,  fifths: -2 },
  { id: "C_min",  label: "Do mineur",   tonicPc: 0,  mode: "minor", preferFlats: true,  fifths: -3 },
  { id: "F_min",  label: "Fa mineur",   tonicPc: 5,  mode: "minor", preferFlats: true,  fifths: -4 },
  { id: "Bb_min", label: "Si♭ mineur",  tonicPc: 10, mode: "minor", preferFlats: true,  fifths: -5 },
  { id: "Eb_min", label: "Mi♭ mineur",  tonicPc: 3,  mode: "minor", preferFlats: true,  fifths: -6 }
];

/* Armures standards pour les 7 clés */
const SHARP_STEP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // Fa, Do, Sol, Ré, La, Mi, Si
const FLAT_STEP_ORDER  = [6, 2, 5, 1, 4, 0, 3]; // Si, Mi, La, Ré, Sol, Do, Fa
const KEY_SIG_POSITIONS = {
  treble: { sharps: [8, 5, 9, 6, 3, 7, 4], flats: [4, 7, 3, 6, 2, 5, 1] },
  ut1:    { sharps: [3, 7, 4, 8, 5, 2, 6], flats: [6, 2, 5, 8, 4, 7, 3] },
  ut2:    { sharps: [5, 2, 6, 3, 7, 4, 8], flats: [1, 4, 0, 3, 6, 2, 5] },
  ut3:    { sharps: [7, 4, 8, 5, 2, 6, 3], flats: [3, 6, 2, 5, 1, 4, 0] },
  ut4:    { sharps: [2, 6, 3, 7, 4, 8, 5], flats: [5, 8, 4, 7, 3, 6, 2] },
  bass3:  { sharps: [4, 8, 5, 2, 6, 3, 7], flats: [7, 3, 6, 2, 5, 1, 4] },
  bass:   { sharps: [6, 3, 7, 4, 1, 5, 2], flats: [2, 5, 1, 4, 0, 3, -1] }
};

function getKeySigAccidentalMap(fifths) {
  const map = [0, 0, 0, 0, 0, 0, 0];
  if (fifths > 0) {
    for (let i = 0; i < Math.min(7, fifths); i++) map[SHARP_STEP_ORDER[i]] = 1;
  } else if (fifths < 0) {
    for (let i = 0; i < Math.min(7, -fifths); i++) map[FLAT_STEP_ORDER[i]] = -1;
  }
  return map;
}

const CHORD_QUALITIES = [
  { id: "maj",       name: "Majeur",            symbol: "Maj",    intervals: [0, 4, 7],         diatonicSteps: [0, 2, 4],       preset: ["triads", "all"],    defaultChecked: true },
  { id: "min",       name: "Mineur",            symbol: "min",    intervals: [0, 3, 7],         diatonicSteps: [0, 2, 4],       preset: ["triads", "all"],    defaultChecked: true },
  { id: "dim",       name: "Quinte diminuée",   symbol: "5dim",   intervals: [0, 3, 6],         diatonicSteps: [0, 2, 4],       preset: ["triads", "all"],    defaultChecked: true,  preferFlatRoot: true },
  { id: "aug",       name: "Quinte augmentée",  symbol: "5+",     intervals: [0, 4, 8],         diatonicSteps: [0, 2, 4],       preset: ["triads", "all"],    defaultChecked: false },
  { id: "sus2",      name: "Sus2",              symbol: "sus2",   intervals: [0, 2, 7],         diatonicSteps: [0, 1, 4],       preset: ["all"],              defaultChecked: true },
  { id: "sus4",      name: "Sus4",              symbol: "sus4",   intervals: [0, 5, 7],         diatonicSteps: [0, 3, 4],       preset: ["all"],              defaultChecked: false },
  { id: "dom7",      name: "7e dom.",           symbol: "7",      intervals: [0, 4, 7, 10],     diatonicSteps: [0, 2, 4, 6],    preset: ["dom_alt", "all"],   defaultChecked: true },
  { id: "dom7_aug5", name: "7e dom. 5+",        symbol: "7(5+)",  intervals: [0, 4, 8, 10],     diatonicSteps: [0, 2, 4, 6],    preset: ["dom_alt", "all"],   defaultChecked: false },
  { id: "dom7_dim5", name: "7e dom. 5-",        symbol: "7(5-)",  intervals: [0, 4, 6, 10],     diatonicSteps: [0, 2, 4, 6],    preset: ["dom_alt", "all"],   defaultChecked: false, preferFlatRoot: true },
  { id: "dom9_maj",  name: "9e dom. majeure",   symbol: "9M",     intervals: [0, 4, 7, 10, 14], diatonicSteps: [0, 2, 4, 6, 8], preset: ["dom_alt", "all"],   defaultChecked: false },
  { id: "dom9_min",  name: "9e dom. mineure",   symbol: "9m",     intervals: [0, 4, 7, 10, 13], diatonicSteps: [0, 2, 4, 6, 8], preset: ["dom_alt", "all"],   defaultChecked: false, preferFlatRoot: true },
  { id: "maj7",      name: "Maj7",              symbol: "Maj7",   intervals: [0, 4, 7, 11],     diatonicSteps: [0, 2, 4, 6],    preset: ["all"],              defaultChecked: false },
  { id: "min7",      name: "Mineur 7",          symbol: "m7",     intervals: [0, 3, 7, 10],     diatonicSteps: [0, 2, 4, 6],    preset: ["all"],              defaultChecked: false },
  { id: "dim7",      name: "7e dim.",           symbol: "°7",     intervals: [0, 3, 6, 9],      diatonicSteps: [0, 2, 4, 6],    preset: ["all"],              defaultChecked: true,  preferFlatRoot: true },
  { id: "hdim7",     name: "m7♭5",              symbol: "m7♭5",   intervals: [0, 3, 6, 10],     diatonicSteps: [0, 2, 4, 6],    preset: ["all"],              defaultChecked: false, preferFlatRoot: true }
];

const DIATONIC_NAMES = ["Do", "Ré", "Mi", "Fa", "Sol", "La", "Si"];
const DIATONIC_NATURAL_PCS = [0, 2, 4, 5, 7, 9, 11];
const ROOT_SPELLING_CANDIDATES = {
  0:  [{ step: 0, acc: 0 }],
  1:  [{ step: 0, acc: 1 }, { step: 1, acc: -1 }],
  2:  [{ step: 1, acc: 0 }],
  3:  [{ step: 2, acc: -1 }, { step: 1, acc: 1 }],
  4:  [{ step: 2, acc: 0 }],
  5:  [{ step: 3, acc: 0 }],
  6:  [{ step: 3, acc: 1 }, { step: 4, acc: -1 }],
  7:  [{ step: 4, acc: 0 }],
  8:  [{ step: 5, acc: -1 }, { step: 4, acc: 1 }],
  9:  [{ step: 5, acc: 0 }],
  10: [{ step: 6, acc: -1 }, { step: 5, acc: 1 }],
  11: [{ step: 6, acc: 0 }]
};

function accOffsetToStr(offset) {
  if (offset === 2) return "##";
  if (offset === 1) return "#";
  if (offset === -1) return "b";
  if (offset === -2) return "bb";
  return null;
}

function accOffsetToSymbol(offset) {
  if (offset === 2) return "𝄪";
  if (offset === 1) return "♯";
  if (offset === -1) return "♭";
  if (offset === -2) return "𝄫";
  return "";
}

/**
 * Calcule l'orthographe harmonique rigoureuse d'un accord (degrés diatoniques exacts).
 */
function spellChordHarmonic(rootPc, qual, preferFlats = activeKeyObj.preferFlats) {
  const pcNorm = ((rootPc % 12) + 12) % 12;
  const cands = ROOT_SPELLING_CANDIDATES[pcNorm] || [{ step: 0, acc: 0 }];
  const dSteps = qual.diatonicSteps || qual.intervals.map((_, i) => i * 2);
  const wantFlat = Boolean(qual.preferFlatRoot) || Boolean(preferFlats);

  let best = null;
  let bestCost = Infinity;

  for (const rootCand of cands) {
    const pcSpelling = {};
    let cost = 0;

    for (let i = 0; i < qual.intervals.length; i++) {
      const semi = qual.intervals[i];
      const step = (rootCand.step + dSteps[i]) % 7;
      const targetPc = (pcNorm + semi) % 12;
      const natPc = DIATONIC_NATURAL_PCS[step];
      let acc = (targetPc - natPc + 12) % 12;
      if (acc > 6) acc -= 12;

      if (Math.abs(acc) >= 3) cost += 1000;
      else if (Math.abs(acc) === 2) cost += 40;
      else if (Math.abs(acc) === 1) cost += 2;

      pcSpelling[targetPc] = { step, accOffset: acc, accStr: accOffsetToStr(acc) };
    }

    if (wantFlat && rootCand.acc > 0) cost += 3;
    if (!wantFlat && rootCand.acc < 0) cost += 3;
    if (qual.preferFlatRoot && rootCand.acc < 0) cost -= 2;

    if (cost < bestCost) {
      bestCost = cost;
      best = {
        rootName: `${DIATONIC_NAMES[rootCand.step]}${accOffsetToSymbol(rootCand.acc)}`,
        pcSpelling
      };
    }
  }

  return best || { rootName: pcToName(pcNorm, preferFlats), pcSpelling: null };
}

const MAJOR_DEGREES = [
  { roman: "I", offset: 0, preferred: ["maj", "maj7", "sus2", "sus4", "aug"] },
  { roman: "II", offset: 2, preferred: ["min", "min7", "sus2"] },
  { roman: "III", offset: 4, preferred: ["min", "min7"] },
  { roman: "IV", offset: 5, preferred: ["maj", "maj7", "sus2"] },
  { roman: "V", offset: 7, preferred: ["maj", "dom7", "dom7_aug5", "dom7_dim5", "dom9_maj", "dom9_min", "aug", "sus4"] },
  { roman: "VI", offset: 9, preferred: ["min", "min7"] },
  { roman: "VII", offset: 11, preferred: ["dim", "hdim7", "dim7"] }
];

const MINOR_DEGREES = [
  { roman: "I", offset: 0, preferred: ["min", "min7", "sus2"] },
  { roman: "II", offset: 2, preferred: ["dim", "hdim7", "dim7", "min"] },
  { roman: "III", offset: 3, preferred: ["maj", "aug", "maj7"] },
  { roman: "IV", offset: 5, preferred: ["min", "min7", "sus2"] },
  { roman: "V", offset: 7, preferred: ["maj", "dom7", "dom7_aug5", "dom7_dim5", "dom9_min", "dom9_maj", "aug", "min"] },
  { roman: "VI", offset: 8, preferred: ["maj", "maj7"] },
  { roman: "VII", offset: 11, preferred: ["dim", "dim7", "hdim7"] }
];

const INTERVAL_CATALOG = [
  { id: "2m", short: "2m", name: "Seconde mineure", semitones: 1, diatonicSteps: 1, preset: ["octave", "all"], defaultChecked: true },
  { id: "2M", short: "2M", name: "Seconde majeure", semitones: 2, diatonicSteps: 1, preset: ["octave", "all"], defaultChecked: true },
  { id: "3m", short: "3m", name: "Tierce mineure", semitones: 3, diatonicSteps: 2, preset: ["octave", "all"], defaultChecked: true },
  { id: "3M", short: "3M", name: "Tierce majeure", semitones: 4, diatonicSteps: 2, preset: ["octave", "all"], defaultChecked: true },
  { id: "4J", short: "4J", name: "Quarte juste", semitones: 5, diatonicSteps: 3, preset: ["octave", "all"], defaultChecked: true },
  { id: "TT", short: "4+/5d", name: "Triton", semitones: 6, diatonicSteps: [3, 4], preset: ["octave", "all"], defaultChecked: true },
  { id: "5J", short: "5J", name: "Quinte juste", semitones: 7, diatonicSteps: 4, preset: ["octave", "all"], defaultChecked: true },
  { id: "6m", short: "6m", name: "Sixte mineure", semitones: 8, diatonicSteps: 5, preset: ["octave", "all"], defaultChecked: true },
  { id: "6M", short: "6M", name: "Sixte majeure", semitones: 9, diatonicSteps: 5, preset: ["octave", "all"], defaultChecked: true },
  { id: "7m", short: "7m", name: "Septième mineure", semitones: 10, diatonicSteps: 6, preset: ["octave", "all"], defaultChecked: true },
  { id: "7M", short: "7M", name: "Septième majeure", semitones: 11, diatonicSteps: 6, preset: ["octave", "all"], defaultChecked: true },
  { id: "8J", short: "8J", name: "Octave juste", semitones: 12, diatonicSteps: 7, preset: ["octave", "all"], defaultChecked: true },
  { id: "9m", short: "9m", name: "Neuvième mineure", semitones: 13, diatonicSteps: 8, preset: ["all"], defaultChecked: false },
  { id: "9M", short: "9M", name: "Neuvième majeure", semitones: 14, diatonicSteps: 8, preset: ["all"], defaultChecked: false },
  { id: "10m", short: "10m", name: "Dixième mineure", semitones: 15, diatonicSteps: 9, preset: ["all"], defaultChecked: false },
  { id: "10M", short: "10M", name: "Dixième majeure", semitones: 16, diatonicSteps: 9, preset: ["all"], defaultChecked: false }
];

/**
 * Calcule l'orthographe diatonique exacte d'un intervalle (note1 -> note2)
 * afin d'éviter toute enharmonie fautive (ex. tierce mineure toujours sur 2 degrés).
 */
function spellIntervalHarmonic(note1, note2, ivObj, direction, keyObj = activeKeyObj) {
  const pc1 = ((note1 % 12) + 12) % 12;
  const pc2 = ((note2 % 12) + 12) % 12;
  const sign = direction === "desc" ? -1 : 1;
  const stepOptions = Array.isArray(ivObj.diatonicSteps) ? ivObj.diatonicSteps : [ivObj.diatonicSteps || 1];

  const keyInfo1 = midiToDiatonicInfo(note1, keyObj.preferFlats, keyObj, null);
  const baseCandidates = ROOT_SPELLING_CANDIDATES[pc1] || [{ step: keyInfo1.step, acc: keyInfo1.accOffset }];

  let best = null;
  let bestCost = Infinity;

  for (const c1 of baseCandidates) {
    const oct1 = Math.round((note1 - DIATONIC_NATURAL_PCS[c1.step] - c1.acc) / 12) - 1;
    const diat1 = oct1 * 7 + c1.step;

    for (const dStep of stepOptions) {
      const diat2 = diat1 + sign * dStep;
      const oct2 = Math.floor(diat2 / 7);
      const step2 = ((diat2 % 7) + 7) % 7;
      const natMidi2 = (oct2 + 1) * 12 + DIATONIC_NATURAL_PCS[step2];
      const acc2 = note2 - natMidi2;

      let cost = 0;
      if (Math.abs(acc2) >= 3) cost += 1000;
      else if (Math.abs(acc2) === 2) cost += 60;
      else if (Math.abs(acc2) === 1) cost += 2;

      if (c1.step !== keyInfo1.step || c1.acc !== keyInfo1.accOffset) cost += 8;
      if (keyObj.preferFlats && c1.acc > 0) cost += 2;
      if (!keyObj.preferFlats && c1.acc < 0) cost += 2;

      if (cost < bestCost) {
        bestCost = cost;
        const pcSpelling = {};
        pcSpelling[pc1] = { step: c1.step, accOffset: c1.acc, accStr: accOffsetToStr(c1.acc) };
        pcSpelling[pc2] = { step: step2, accOffset: acc2, accStr: accOffsetToStr(acc2) };
        best = {
          note1Name: `${DIATONIC_NAMES[c1.step]}${accOffsetToSymbol(c1.acc)}${oct1}`,
          note2Name: `${DIATONIC_NAMES[step2]}${accOffsetToSymbol(acc2)}${oct2}`,
          pcSpelling
        };
      }
    }
  }

  return best || {
    note1Name: midiToName(note1, keyObj.preferFlats),
    note2Name: midiToName(note2, keyObj.preferFlats),
    pcSpelling: null
  };
}

const MELODIC_STEPS = [
  { semi: 1,  label: "2m",  def: true,  preset: ["conjoint", "common", "all"] },
  { semi: 2,  label: "2M",  def: true,  preset: ["conjoint", "common", "all"] },
  { semi: 3,  label: "3m",  def: true,  preset: ["common", "all"] },
  { semi: 4,  label: "3M",  def: true,  preset: ["common", "all"] },
  { semi: 5,  label: "4J",  def: true,  preset: ["common", "all"] },
  { semi: 6,  label: "TT",  def: false, preset: ["all"] },
  { semi: 7,  label: "5J",  def: true,  preset: ["common", "all"] },
  { semi: 8,  label: "6m",  def: false, preset: ["all"] },
  { semi: 9,  label: "6M",  def: false, preset: ["all"] },
  { semi: 10, label: "7m",  def: false, preset: ["all"] },
  { semi: 11, label: "7M",  def: false, preset: ["all"] },
  { semi: 12, label: "8J",  def: false, preset: ["all"] }
];

/* Signatures rythmiques binaires et ternaires pour le déchiffrage en rythme imposé */
const SIGHT_METERS = {
  "2/4":  { id: "2/4",  num: 2,  den: 4, type: "simple",   beatsPerBar: 2, beatDurationQuarters: 1.0, barQuarters: 2.0, label: "2/4 (binaire)" },
  "3/4":  { id: "3/4",  num: 3,  den: 4, type: "simple",   beatsPerBar: 3, beatDurationQuarters: 1.0, barQuarters: 3.0, label: "3/4 (3 temps)" },
  "4/4":  { id: "4/4",  num: 4,  den: 4, type: "simple",   beatsPerBar: 4, beatDurationQuarters: 1.0, barQuarters: 4.0, label: "4/4 (4 temps)" },
  "2/2":  { id: "2/2",  num: 2,  den: 2, type: "simple",   beatsPerBar: 2, beatDurationQuarters: 2.0, barQuarters: 4.0, label: "2/2 (alla breve)" },
  "6/8":  { id: "6/8",  num: 6,  den: 8, type: "compound", beatsPerBar: 2, beatDurationQuarters: 1.5, barQuarters: 3.0, label: "6/8 (ternaire · 2 temps)" },
  "9/8":  { id: "9/8",  num: 9,  den: 8, type: "compound", beatsPerBar: 3, beatDurationQuarters: 1.5, barQuarters: 4.5, label: "9/8 (ternaire · 3 temps)" },
  "12/8": { id: "12/8", num: 12, den: 8, type: "compound", beatsPerBar: 4, beatDurationQuarters: 1.5, barQuarters: 6.0, label: "12/8 (ternaire · 4 temps)" }
};

/* Catalogue des cellules rythmiques sélectionnables (durées exprimées en noires) */
const RHYTHM_CELLS = [
  // --- Cellules binaires (mesures simples : 2/4, 3/4, 4/4, 2/2) ---
  { id: "q",         meterType: "simple",   label: "Noire",               totalQ: 1.0,  defaultChecked: true,  preset: ["simple", "moderate", "sixteenths", "all"], items: [{ d: 1 }] },
  { id: "h",         meterType: "simple",   label: "Blanche",             totalQ: 2.0,  defaultChecked: true,  preset: ["simple", "moderate", "sixteenths", "all"], items: [{ d: 2 }] },
  { id: "h_dot",     meterType: "simple",   label: "Blanche pointée",     totalQ: 3.0,  defaultChecked: false, preset: ["simple", "all"],                           items: [{ d: 3 }] },
  { id: "w",         meterType: "simple",   label: "Ronde",               totalQ: 4.0,  defaultChecked: false, preset: ["simple", "all"],                           items: [{ d: 4 }] },
  { id: "rest_q",    meterType: "simple",   label: "Soupir",              totalQ: 1.0,  defaultChecked: true,  preset: ["moderate", "sixteenths", "all"],           items: [{ d: 1, r: true }] },
  { id: "e2",        meterType: "simple",   label: "2 croches",           totalQ: 1.0,  defaultChecked: true,  preset: ["moderate", "sixteenths", "all"],           items: [{ d: 0.5, beam: true }, { d: 0.5, beam: true }] },
  { id: "qdot_e",    meterType: "simple",   label: "Noire p. – croche",   totalQ: 2.0,  defaultChecked: true,  preset: ["moderate", "sixteenths", "all"],           items: [{ d: 1.5 }, { d: 0.5 }] },
  { id: "s4",        meterType: "simple",   label: "4 doubles",           totalQ: 1.0,  defaultChecked: true,  preset: ["sixteenths", "all"],                       items: [{ d: 0.25, beam: true }, { d: 0.25, beam: true }, { d: 0.25, beam: true }, { d: 0.25, beam: true }] },
  { id: "e_s2",      meterType: "simple",   label: "Croche – 2 doubles",  totalQ: 1.0,  defaultChecked: true,  preset: ["sixteenths", "all"],                       items: [{ d: 0.5, beam: true }, { d: 0.25, beam: true }, { d: 0.25, beam: true }] },
  { id: "s2_e",      meterType: "simple",   label: "2 doubles – croche",  totalQ: 1.0,  defaultChecked: true,  preset: ["sixteenths", "all"],                       items: [{ d: 0.25, beam: true }, { d: 0.25, beam: true }, { d: 0.5, beam: true }] },
  { id: "edot_s",    meterType: "simple",   label: "Croche p. – double",  totalQ: 1.0,  defaultChecked: false, preset: ["sixteenths", "all"],                       items: [{ d: 0.75, beam: true }, { d: 0.25, beam: true }] },
  { id: "s_e_s",     meterType: "simple",   label: "Double – croche – d.",totalQ: 1.0,  defaultChecked: false, preset: ["all"],                                     items: [{ d: 0.25, beam: true }, { d: 0.5, beam: true }, { d: 0.25, beam: true }] },
  { id: "rest_e_e",  meterType: "simple",   label: "Demi-soupir – croche",totalQ: 1.0,  defaultChecked: false, preset: ["all"],                                     items: [{ d: 0.5, r: true }, { d: 0.5 }] },

  // --- Cellules ternaires (mesures composées : 6/8, 9/8, 12/8 ; 1 temps = 1,5 noire) ---
  { id: "t_qdot",      meterType: "compound", label: "Noire pointée",        totalQ: 1.5, defaultChecked: true,  preset: ["simple", "moderate", "sixteenths", "all"], items: [{ d: 1.5 }] },
  { id: "t_hdot",      meterType: "compound", label: "Blanche pointée",      totalQ: 3.0, defaultChecked: true,  preset: ["simple", "moderate", "sixteenths", "all"], items: [{ d: 3.0 }] },
  { id: "t_rest_qdot", meterType: "compound", label: "Soupir pointé",        totalQ: 1.5, defaultChecked: true,  preset: ["moderate", "sixteenths", "all"],           items: [{ d: 1.5, r: true }] },
  { id: "t_e3",        meterType: "compound", label: "3 croches",            totalQ: 1.5, defaultChecked: true,  preset: ["simple", "moderate", "sixteenths", "all"], items: [{ d: 0.5, beam: true }, { d: 0.5, beam: true }, { d: 0.5, beam: true }] },
  { id: "t_q_e",       meterType: "compound", label: "Noire – croche",       totalQ: 1.5, defaultChecked: true,  preset: ["moderate", "sixteenths", "all"],           items: [{ d: 1.0 }, { d: 0.5 }] },
  { id: "t_e_q",       meterType: "compound", label: "Croche – noire",       totalQ: 1.5, defaultChecked: false, preset: ["moderate", "sixteenths", "all"],           items: [{ d: 0.5 }, { d: 1.0 }] },
  { id: "t_edot_s_e",  meterType: "compound", label: "Croche p. – d. – cr.", totalQ: 1.5, defaultChecked: true,  preset: ["sixteenths", "all"],                       items: [{ d: 0.75, beam: true }, { d: 0.25, beam: true }, { d: 0.5, beam: true }] },
  { id: "t_e_s2_e",    meterType: "compound", label: "Cr. – 2 d. – cr.",     totalQ: 1.5, defaultChecked: true,  preset: ["sixteenths", "all"],                       items: [{ d: 0.5, beam: true }, { d: 0.25, beam: true }, { d: 0.25, beam: true }, { d: 0.5, beam: true }] },
  { id: "t_e2_s2",     meterType: "compound", label: "2 croches – 2 doubles",totalQ: 1.5, defaultChecked: false, preset: ["sixteenths", "all"],                       items: [{ d: 0.5, beam: true }, { d: 0.5, beam: true }, { d: 0.25, beam: true }, { d: 0.25, beam: true }] },
  { id: "t_s6",        meterType: "compound", label: "6 doubles croches",    totalQ: 1.5, defaultChecked: false, preset: ["sixteenths", "all"],                       items: [{ d: 0.25, beam: true }, { d: 0.25, beam: true }, { d: 0.25, beam: true }, { d: 0.25, beam: true }, { d: 0.25, beam: true }, { d: 0.25, beam: true }] }
];