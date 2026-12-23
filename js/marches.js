/* =========================================================================
   BASE DE DONNÉES : MARCHES HARMONIQUES À CONDUITE DES VOIX VERROUILLÉE
   =========================================================================
   Ce fichier suit exactement le même format que js/repertoire.js :
     [Titre, Catégorie, Modèle, Style, Tonalité, "Accord 1 | Accord 2 | ...", "Note analytique"]

   RÈGLES DE SAISIE DES ACCORDS (6e élément) :
   - Écrivez chaque accord de la BASSE vers le SOPRANO, séparés par "|".
   - Indiquez l'octave sur chaque note pour une conduite des voix explicite.
   - Le 7e élément (facultatif) détaille la conduite des voix et le rôle
     de la marche, affiché via le bouton "?" dans l'application.
   ========================================================================= */

const MARCHES_RAW = [
  // --- MARCHE 1 : CYCLE DES QUINTES DESCENDANTES (ACCORDS DE 7e) ---
  [
    "Marche de quintes descendantes (I - IV7 - viiø4/3 - iii7 - vi4/3 - ii7 - V4/3 - I)",
    "Marche harmonique", "Modèle classique (enchaînement de 7es)", "Marche harmonique", "C",
    "C3 G3 C4 E4 | F3 A3 C4 E4 | F3 A3 B3 D4 | E3 G3 B3 D4 | E3 G3 A3 C4 | D3 F3 A3 C4 | D3 F3 G3 B3 | C3 E3 G3 C4",
    "Cycle diatonique des quintes descendantes à 4 voix strictes : accords de septième complets alternant état fondamental (7) et 2e renversement (4/3), sur une basse conjointe descendante (Fa3–Mi3–Ré3–Do3). Chaque septième est strictement préparée par note commune dans la même voix (Mi4 dès le 2e accord, puis La3, Ré4, Sol3, Do4, Fa3) et résolue en descendant par degré conjoint ; la sensible Si3 monte à Do4 au soprano sur la cadence finale. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 2 : ROMANESCA / BASSE DE PACHELBEL ---
  [
    "Romanesca / Marche de Pachelbel (I - V - vi - iii - IV - I6 - ii6/5 - V - I)",
    "Marche harmonique", "Modèle baroque (basse de Pachelbel / Romanesca)", "Marche harmonique", "D",
    "D3 A3 D4 F#4 | A2 A3 C#4 E4 | B2 F#3 B3 D4 | F#2 F#3 A3 C#4 | G2 D3 G3 B3 | F#2 D3 A3 D4 | G2 D3 B3 E4 | A2 C#3 A3 E4 | D2 D3 A3 F#4",
    "Marche baroque emblématique à 4 voix strictes : alternance quarte descendante / seconde montante (Ré–La–Si–Fa♯–Sol) suivie de I6, préparation par note commune (Ré3) de la septième de ii6/5 (Mi m7/Sol), résolution de cette septième sur la sensible Do♯3 de la dominante, puis cadence parfaite complète en Ré majeur. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 3 : MARCHE ASCENDANTE 5–6 (PAR SECONDES ASCENDANTES) ---
  [
    "Marche ascendante 5–6 (I - vi6 - ii - vii°6 - iii - I6 - IV - ii - V6/5 - I)",
    "Marche harmonique", "Modèle classique (marche ascendante 5–6)", "Marche harmonique", "Bb",
    "Bb2 D3 F3 Bb3 | Bb2 D3 G3 D4 | C3 Eb3 G3 C4 | C3 Eb3 A3 Eb4 | D3 F3 A3 D4 | D3 F3 Bb3 F4 | Eb3 G3 Bb3 Eb4 | C3 G3 C4 Eb4 | A2 F3 C4 Eb4 | Bb2 F3 Bb3 D4",
    "Marche ascendante par degrés conjoints à 4 voix strictes : l'alternance 5/3 – 6/3 sur chaque degré de la basse (Si♭–Do–Ré–Mi♭) évite toute quinte parallèle tout en faisant monter l'alto et le ténor par degrés conjoints ; le soprano retombe par mouvement contraire sur chaque temps fort, avant la cadence ii – V6/5 – I avec préparation par note commune de la septième Mi♭4 (résolue sur Ré4) et résolution de la sensible La2 sur Si♭2."
  ],

  // --- MARCHE 4 : MARCHE DE QUINTES DESCENDANTES EN MINEUR (MODÈLE BAROQUE) ---
  [
    "Marche de quintes descendantes en mineur (i - iv - VII - III - VI - iiø6/5 - V - i)",
    "Marche harmonique", "Modèle baroque mineur (Vivaldi / Bach / Haendel)", "Marche harmonique", "Em",
    "E3 G3 B3 E4 | A2 A3 C4 E4 | D3 F#3 A3 D4 | G2 G3 B3 D4 | C3 E3 G3 C4 | A2 E3 F#3 C4 | B2 D#3 F#3 B3 | E2 E3 G3 B3",
    "Grand modèle baroque en mineur à 4 voix strictes : enchaînement par quintes descendantes à la basse (Mi–La–Ré–Sol–Do) sous un soprano conjoint descendant (Mi4–Ré4–Do4–Si3), suivi de la préparation par note commune de la septième Mi3 de iiø6/5 (Fa♯ø7/La), sa résolution sur la sensible Ré♯3 de la dominante, puis la cadence parfaite complète en Mi mineur. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 5 : MARCHE DESCENDANTE MODULANTE PAR 4/2 – 6 (« FONTE ») ---
  [
    "Marche descendante modulante par 4/2 – 6 (I - vi - V4/2/iii - iii6 - V4/2/ii - ii6 - V4/2 - I6 - IV - V7 - I)",
    "Marche harmonique", "Modèle classique (Fonte par dominantes secondaires)", "Marche harmonique", "Eb",
    "Eb3 Bb3 Eb4 G4 | C3 C4 Eb4 G4 | C3 A3 D4 F#4 | Bb2 G3 D4 G4 | Bb2 G3 C4 E4 | Ab2 F3 C4 F4 | Ab2 F3 Bb3 D4 | G2 Eb3 Bb3 Eb4 | Ab2 Eb3 Ab3 C4 | Bb2 D3 Ab3 Bb3 | Eb2 Eb3 G3 Bb3",
    "Marche descendante modulante par secondes (type Fonte) à 4 voix strictes : chaque septième de dominante secondaire est préparée par note commune à la basse (Do3, Si♭2, La♭2) puis résolue en descendant sur l'accord de sixte suivant (iii6, ii6, I6), tandis que chaque sensible (Fa♯4, Mi4, Ré4) monte régulièrement au soprano. La phrase s'achève par IV – V7 (septième La♭3 préparée par note commune et résolue sur Sol3) – I sans aucune quinte ni octave parallèle."
  ],

  // --- MARCHE 6 : MARCHE DESCENDANTE 7–6 EN MINEUR ---
  [
    "Marche descendante 7–6 en mineur (i - v6 - VIMaj7 - iv6 - v7 - III6 - iv7 - iiø6/5 - V - i)",
    "Marche harmonique", "Modèle baroque / classique (chaîne de retards 7–6)", "Marche harmonique", "Fm",
    "F3 Ab3 C4 F4 | Eb3 G3 C4 G4 | Db3 Ab3 C4 F4 | Db3 F3 Bb3 F4 | C3 G3 Bb3 Eb4 | C3 Eb3 Ab3 Eb4 | Bb2 F3 Ab3 Db4 | Bb2 F3 G3 Db4 | C3 E3 G3 C4 | F2 F3 Ab3 C4",
    "Chaîne descendante 7–6 en Fa mineur à 4 voix strictes : sur la basse conjointe descendante (Fa3–Mi♭3–Ré♭3–Do3–Si♭2), chaque septième à l'alto (Do4, Si♭3, La♭3) est strictement préparée par note commune puis résolue en descendant sur la sixte (Si♭3, La♭3, Sol3) ; la dernière résolution forme directement iiø6/5 (Solø7/Si♭) avec septième Fa3 préparée, résolue sur la sensible Mi3 de la dominante avant la cadence parfaite complète en Fa mineur. Aucune quinte ni octave parallèle."
  ],

  // --- MARCHE 7 : LA « MONTE » (MARCHE ASCENDANTE MODULANTE PAR SECONDES) ---
  [
    "La Monte — marche ascendante modulante (I - V6/5/IV - IV - V6/5/V - V - V6/5/vi - vi - ii6/5 - V - I)",
    "Marche harmonique", "Modèle classique (Monte par dominantes secondaires)", "Marche harmonique", "G",
    "G2 G3 B3 D4 | B2 G3 D4 F4 | C3 G3 C4 E4 | C#3 A3 E4 G4 | D3 A3 D4 F#4 | D#3 B3 F#4 A4 | E3 B3 E4 G4 | C3 A3 E4 G4 | D3 A3 D4 F#4 | G2 B3 D4 G4",
    "Modèle classique de la Monte (pendant ascendant de la Fonte) à 4 voix strictes en Sol majeur : montée chromatique continue à la basse (Si2–Do3–Do♯3–Ré3–Ré♯3–Mi3) par dominantes secondaires en 1er renversement (V6/5/IV → IV, V6/5/V → V, V6/5/vi → vi). Chaque sensible monte régulièrement à la basse tandis que chaque septième descend par degré conjoint au soprano (Fa4–Mi4, Sol4–Fa♯4, La4–Sol4) en tierces parallèles avec l'alto, avant la cadence ii6/5 (septième Sol4 préparée par note commune) – V – I. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 8 : CHAÎNE DE DOMINANTES SECONDAIRES (ALTERNANCE 6/5 – 4/2) ---
  [
    "Chaîne de dominantes secondaires (I - V - V6/5/vi - V4/2/ii - V6/5/V - V4/2 - I6 - IV - V7 - I)",
    "Marche harmonique", "Modèle baroque / classique (quintes descendantes modulantes)", "Marche harmonique", "F",
    "F3 C4 F4 A4 | C3 C4 E4 G4 | C#3 A3 E4 G4 | C3 A3 D4 F#4 | B2 G3 D4 F4 | Bb2 G3 C4 E4 | A2 F3 C4 F4 | Bb2 Bb3 D4 F4 | C3 Bb3 C4 E4 | F2 A3 C4 F4",
    "Chaîne de dominantes secondaires en cascade par quintes descendantes (La7 → Ré7 → Sol7 → Do7 → Fa) à 4 voix strictes en Fa majeur : l'alternance 6/5 – 4/2 engendre une double descente chromatique entre la basse (Do♯3–Do3–Si2–Si♭2–La2) et le soprano (Sol4–Fa♯4–Fa4–Mi4). Chaque septième (Sol4 préparé par note commune sur V, puis Do3, Fa4, Si♭2) se résout en descendant par demi-ton, tandis que chaque sensible s'abaisse chromatiquement pour devenir la septième suivante, jusqu'à la résolution sur I6 et la cadence parfaite complète IV – V7 – I. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 9 : BASSE « LAMENTO » CHROMATIQUE (PASSACAILLE CHROMATIQUE) ---
  [
    "Basse lamento chromatique (i - V6 - V4/2/iv - IV6 - iv6 - Ger+6 - i6/4 - V7 - i)",
    "Marche harmonique", "Modèle baroque / classique (passacaille chromatique)", "Marche harmonique", "Cm",
    "C3 G3 C4 Eb4 | B2 G3 D4 G4 | Bb2 G3 C4 E4 | A2 F3 C4 F4 | Ab2 F3 C4 F4 | Ab2 F#3 C4 Eb4 | G2 G3 C4 Eb4 | G2 F3 B3 D4 | C3 Eb3 G3 C4",
    "Basse lamento chromatique complète (tétracorde descendant Do3–Si2–Si♭2–La2–La♭2–Sol2) à 4 voix strictes en Do mineur : après V6, le glissement chromatique amène V4/2/iv (Do7/Si♭) résolu régulièrement sur IV6 dorien (Fa/La) puis infléchi en iv6 (Fam/La♭). L'altération ascendante du ténor (Fa3→Fa♯3) forme la sixte augmentée allemande (La♭2–Fa♯3–Do4–Mi♭4), résolue par mouvement contraire sur i6/4 pour éviter les quintes parallèles, suivie de V7 (septième de passage Fa3 résolue sur Mi♭3) et d'une cadence parfaite complète sur la tonique. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 10 : CHAÎNE DE SEPTIÈMES DIMINUÉES CHROMATIQUES ---
  [
    "Chaîne de septièmes diminuées chromatiques (i - vii°4/3/V - V6 - vii°4/3/iv - iv6 - vii°4/3/III - III6 - vii°4/3 - i6 - iiø7 - V7 - i)",
    "Marche harmonique", "Modèle baroque / classique (septièmes diminuées alternées avec 6tes)", "Marche harmonique", "Am",
    "A3 C4 A4 E5 | A3 C4 F#4 D#5 | G#3 B3 E4 E5 | G3 Bb3 E4 C#5 | F3 A3 D4 D5 | F3 Ab3 D4 B4 | E3 G3 C4 C5 | D3 F3 B3 G#4 | C3 E3 A3 A4 | B2 D3 A3 F4 | E2 D3 G#3 E4 | A2 C3 A3 E4",
    "Chaîne dramatique de septièmes diminuées secondaires alternées avec des accords de sixte à 4 voix strictes en La mineur (style Fantaisie chromatique de Bach / développements de Mozart) : sur une longue descente de basse chromatique et conjointe (La3–Sol♯3–Sol3–Fa3–Mi3–Ré3–Do3), chaque septième diminuée en 2e renversement (vii°4/3/V, vii°4/3/iv, vii°4/3/III, vii°4/3) résout strictement sa sensible en montant au soprano (Ré♯5→Mi5, Do♯5→Ré5, Si4→Do5, Sol♯4→La4) et sa septième diminuée en descendant au ténor (Do4→Si3, Si♭3→La3, La♭3→Sol3, Fa3→Mi3). La cadence finale iiø7 – V7 (sans quinte) – i prépare par note commune chaque septième (La3 puis Ré3) et la résout régulièrement. Aucune quinte ni octave parallèle, aucun croisement ni chevauchement de voix."
  ],

  // --- MARCHE 11 : MARCHE PAR TIERCES CHROMATIQUES / MÉDIANTES (CYCLE HEXATONIQUE ROMANTIQUE) ---
  [
    "Marche par tierces chromatiques / médiantes (I - i - bVI - bvi - III# - iii - I - iv6 - I6/4 - V7 - I)",
    "Marche harmonique", "Modèle romantique (cycle hexatonique de médiantes par tierces majeures)", "Marche harmonique", "A",
    "A2 E3 C#4 A4 | A2 E3 C4 A4 | F2 F3 C4 A4 | F2 F3 C4 Ab4 | C#3 E#3 C#4 G#4 | C#3 E3 C#4 G#4 | A2 E3 C#4 A4 | F2 D3 D4 A4 | E2 E3 C#4 A4 | E2 E3 D4 G#4 | A2 E3 C#4 A4",
    "Cycle hexatonique romantique par tierces majeures descendantes (style Schubert, Liszt, Brahms et Wagner) à 4 voix strictes en La majeur : la basse divise symétriquement l'octave (La2 – Fa2 – Do♯3 – La2) tandis que l'alternance majeur/mineur (La → Lam → Fa → Fam → Do♯ → Do♯m → La) fait glisser les trois voix supérieures par demi-tons et notes communes enharmoniques (Fa3=Mi♯3, La♭4=Sol♯4) dans un ambitus d'un seul demi-ton chacune. La phrase se referme par une cadence romantique avec emprunt mineur iv6 (Rém/Fa) – I6/4 – V7 (septième de passage Ré4 résolue sur Do♯4) – I (cadence parfaite authentique). Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 12 : LAMENTO DIATONIQUE / CADENCE ANDALOUSE (PASSACAILLE EN MINEUR) ---
  [
    "Lamento diatonique / Cadence andalouse (i - v6 - VI - iv6 - V - i - i4/2 - iiø4/3 - i6/4 - V - i)",
    "Marche harmonique", "Modèle baroque (tétracorde lamento descendant en mineur)", "Marche harmonique", "Gm",
    "G3 Bb3 D4 G4 | F3 A3 D4 A4 | Eb3 Bb3 Eb4 G4 | Eb3 G3 C4 G4 | D3 A3 D4 F#4 | G3 Bb3 D4 G4 | F3 Bb3 D4 G4 | Eb3 A3 C4 G4 | D3 Bb3 D4 G4 | D3 A3 D4 F#4 | G2 Bb3 D4 G4",
    "Double passacaille diatonique sur le tétracorde descendant en Sol mineur (Sol3–Fa3–Mi♭3–Ré3) à 4 voix strictes (style Monteverdi, Vivaldi, Haendel et Bach) : la première période expose le modèle classique i – v6 – VI – iv6 – V (demi-cadence sur la dominante, avec glissement 5–6 sur Mi♭3 pour préparer V sans quinte parallèle) ; la seconde période reprend le tétracorde avec la septième de passage à la basse (i – i4/2, voix supérieures tenues), résolue sur iiø4/3 (septième Sol4 préparée par note commune et retardée en quarte de i6/4 avant sa résolution sur Fa♯4) puis cadence parfaite authentique complète. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 13 : FAUX-BOURDON / CHAÎNE D'ACCORDS DE SIXTE PARALLÈLES ---
  [
    "Faux-bourdon / Chaîne d'accords de sixte (I - I6 - vii°6 - vi6 - V6 - IV6 - iii6 - ii6 - I6/4 - V7 - I)",
    "Marche harmonique", "Modèle classique (chaîne descendante d'accords de sixte)", "Marche harmonique", "E",
    "E3 B3 G#4 E5 | G#3 B3 E4 E5 | F#3 A3 F#4 D#5 | E3 G#3 G#4 C#5 | D#3 B3 F#4 B4 | C#3 C#4 E4 A4 | B2 G#3 D#4 G#4 | A2 A3 C#4 F#4 | B2 G#3 B3 E4 | B2 A3 B3 D#4 | E2 G#3 B3 E4",
    "Chaîne descendante d'accords de sixte (faux-bourdon) à 4 voix strictes en Mi majeur : la basse et le soprano descendent en sixtes parallèles conjointes sur toute la gamme (Sol♯3–Fa♯3–Mi3–Ré♯3–Do♯3–Si2–La2 face à Mi5–Ré♯5–Do♯5–Si4–La4–Sol♯4–Fa♯4), tandis que l'alto et le ténor alternent les doublements par mouvement contraire (sans jamais doubler la sensible Ré♯ sur vii°6 ni V6). La descente débouche naturellement sur la cadence complète I6/4 – V7 (septième de broderie La3 résolue sur Sol♯3, sensible Ré♯4 résolue sur Mi4) – I. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 14 : MARCHE DESCENDANTE PAR RETARDS 2–3 À LA BASSE (4/2 – 6 DIATONIQUE) ---
  [
    "Marche descendante par retards 2–3 à la basse (I - ii4/2 - V6 - I4/2 - IV6 - viiø4/2 - iii6 - vi4/2 - ii6 - I6/4 - V - I)",
    "Marche harmonique", "Modèle baroque / classique (chaîne diatonique 4/2 – 6)", "Marche harmonique", "F",
    "F3 C4 F4 A4 | F3 Bb3 D4 G4 | E3 G3 C4 G4 | E3 A3 C4 F4 | D3 F3 Bb3 F4 | D3 G3 Bb3 E4 | C3 E3 A3 E4 | C3 F3 A3 D4 | Bb2 D3 G3 D4 | C3 F3 A3 C4 | C3 E3 G3 C4 | F2 F3 A3 C4",
    "Chaîne diatonique descendante par retards 2–3 à la basse (version non modulante de la Fonte) à 4 voix strictes en Fa majeur : chaque septième est strictement préparée par note commune à la basse (Fa3, Mi3, Ré3, Do3) puis résolue en descendant par degré conjoint sur l'accord de sixte suivant (V6, IV6, iii6, ii6), sous une descente conjointe régulière du soprano (La4–Sol4–Fa4–Mi4–Ré4–Do4). La phrase s'achève par une cadence parfaite complète I6/4 – V – I avec résolution de la sensible Mi3 sur Fa3 au ténor. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ],

  // --- MARCHE 15 : MARCHE DE QUINTES ASCENDANTES (CYCLE DES QUARTES DESCENDANTES) ---
  [
    "Marche de quintes ascendantes (I - V6 - ii - vi6 - iii - V6/5/IV - IV - V7 - I)",
    "Marche harmonique", "Modèle baroque / classique (quintes ascendantes)", "Marche harmonique", "C",
    "C3 G3 C4 E4 | B2 D3 G3 D4 | D3 A3 D4 F4 | C3 E3 A3 E4 | E3 B3 E4 G4 | E3 G3 Bb3 C4 | F3 A3 C4 F4 | G2 F3 B3 D4 | C3 E3 G3 C4",
    "Marche de quintes ascendantes à 4 voix strictes en Do majeur : alternance de triades fondamentales et d'accords de sixte (I – V6 – ii – vi6 – iii) montant par quartes justes / quintes ascendantes (Do3–Si2–Ré3–Do3–Mi3), puis inflexion par dominante secondaire V6/5/IV (Do7/Mi, sensible Mi3 résolue à Fa3, septième Si♭3 résolue à La3) vers IV, avant la cadence parfaite complète V7 – I. Aucune quinte ni octave parallèle, aucun croisement de voix."
  ]
];