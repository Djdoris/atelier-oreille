/* =========================================================================
   BASE DE DONNÉES : PROGRESSIONS HARMONIQUES À CONDUITE DES VOIX VERROUILLÉE
   =========================================================================
   Ce fichier ne contient QUE vos progressions (aucun code technique).

   FORMAT (1 ligne = 1 progression) :
     [Titre, Compositeur, Œuvre, Style, Tonalité, "Accord 1 | Accord 2 | ...", "Emplacement précis"]

   TONALITÉ (5e élément) — toutes les 24 tonalités acceptées :
   - Raccourcis : "M" (Do majeur) ou "m" (La mineur)
   - Anglais    : "C", "G", "Eb", "F#", "Am", "C#m", "Bbm", "F#m"...
   - Français   : "Do", "Sol", "Mib", "Fa#", "Lam", "Do#m", "Si♭ mineur"...

   RÈGLES DE SAISIE DES ACCORDS (6e élément) :
   - Écrivez chaque accord de la BASSE vers le SOPRANO, séparés par "|".
   - Indiquez l'octave sur la basse (ex. C3, G2, Eb3) ; chaque note suivante
     sans chiffre se place automatiquement juste au-dessus de la précédente.
   - Si une voix saute de plus d'une octave, précisez son octave (ex. C3 E4 G C).
   - Le 7e élément (facultatif) indique l'endroit précis dans l'œuvre, affiché
     via le bouton "?" dans l'application.
   ========================================================================= */

const REPERTOIRE_RAW = [
  // --- W. A. MOZART : SONATES, SYMPHONIES, CONCERTOS & MUSIQUE SACRÉE ---
  [
    "Morgen! Op. 27 n° 4 — Introduction sur pédale de Sol (I - I(add6) - IVMaj7(#5) - IV - ii7 - V7 - I)",
    "R. Strauss", "Vier Lieder Op. 27, n° 4 (Morgen!)", "Lied post-romantique", "G",
    "G2 D3 G3 B3 | G2 D3 E3 B3 | C3 E3 G#3 B3 | C3 G3 C4 E4 | A2 E3 G3 C4 | D3 F#3 C4 D4 | G2 D3 G3 B3",
    "Langsam, sehr getragen, mesures 1 à 10 (charpente corrigée) — Ouverture en Sol majeur : accord de quinte (Sol–Ré–Sol–Si), sixte ajoutée (Mi sur Sol, couleur 6/5), accord altéré Do–Mi–Sol♯–Si (Maj7#5), puis IV – ii7 – V7 – I (4 voix)."
  ],
  [
    "Sonate K. 331 — Thème sicilienne (I - V6/5 - vi7 - V6 - I - V)",
    "W. A. Mozart", "Sonate en La majeur K. 331", "Classique", "A",
    "A2 E3 A3 C#4 | G#2 E3 B3 D4 | F#2 E3 A3 F#4 | G#2 E3 B3 E4 | A2 E3 A3 C#4 | E2 E3 G#3 B3",
    "1er mvt (Andante grazioso), mesures 1 à 4 — Thème en La majeur jusqu'à la demi-cadence : basse La–Sol♯–Fa♯–Sol♯–La–Mi avec pédale intérieure de Mi et accord célèbre de la mesure 3 (Fa♯–Mi–La, vi7 sans quinte) (4 voix)."
  ],
  [
    "Ave Verum Corpus K. 618 — Ouverture sur pédale de tonique (I - vii°7/I - V6/5/V - I)",
    "W. A. Mozart", "Ave Verum Corpus K. 618", "Classique sacré", "D",
    "D3 F#3 A3 D4 | D3 F3 G#3 B3 | D3 F#3 A3 D4 | C#3 E3 G3 A3 | D3 F#3 A3 D4",
    "Mesures 3 à 6 — Entrée homophonique du chœur sur « Ave, ave verum corpus » : soutien caractéristique sur pédale de Ré puis résolution authentique (4 voix)."
  ],
  [
    "Requiem — Lacrimosa (i - i6 - iiø6/5 - V7 - i)",
    "W. A. Mozart", "Requiem en Ré mineur K. 626", "Classique", "Dm",
    "D3 A3 D4 F4 | F2 A3 D4 F4 | G2 Bb3 D4 E4 | A2 G3 C#4 E4 | D3 F3 A3 D4",
    "Lacrimosa, mesures 1 à 4 — Charpente harmonique des balancements initiaux en 12/8 en Ré mineur (4 voix)."
  ],
  [
    "Sonate K. 333 — Thème initial (I - ii6 - V7 - I)",
    "W. A. Mozart", "Sonate en Si♭ majeur K. 333", "Classique", "Bb",
    "Bb2 F3 Bb3 D4 | Eb3 G3 C4 Eb4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 D4",
    "1er mvt (Allegro), mesures 1 à 4 — Première phrase galante en Si♭ majeur : tonique, sous-dominante ii6, dominante V7 et résolution (4 voix)."
  ],
  [
    "Sonate K. 332 — Ouverture cantabile (I - IV - I6 - ii6/5 - V7 - I)",
    "W. A. Mozart", "Sonate en Fa majeur K. 332", "Classique", "F",
    "F2 C3 F3 A3 | Bb2 D3 F3 Bb3 | A2 C3 F3 C4 | Bb2 D3 G3 Bb3 | C3 E3 Bb3 C4 | F2 C3 F3 A3",
    "1er mvt (Allegro), mesures 1 à 4 — Charpente harmonique de l'ouverture cantabile en Fa majeur avec degré IV dès la mesure 2 (4 voix)."
  ],
  [
    "Petite musique de nuit K. 525 — Réponse cadentielle (I - IV - I6/4 - V7 - I)",
    "W. A. Mozart", "Eine kleine Nachtmusik K. 525", "Classique", "G",
    "G2 D3 G3 B3 | C3 E3 G3 C4 | D3 G3 B3 D4 | D3 F#3 C4 D4 | G2 D3 G3 B3",
    "1er mvt (Allegro), mesures 5 à 10 — Charpente harmonique faisant suite à la fanfare d'ouverture à l'unisson en Sol majeur (4 voix)."
  ],
  [
    "Concerto n° 20 — Romanze (I - V6/5 - I - IV - I6/4 - V7 - I)",
    "W. A. Mozart", "Concerto pour piano n° 20 K. 466", "Classique", "Bb",
    "Bb2 F3 Bb3 D4 | A2 F3 C4 Eb4 | Bb2 F3 Bb3 D4 | Eb3 G3 Bb3 Eb4 | F2 F3 Bb3 D4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 D4",
    "2e mvt (Romanze), mesures 1 à 4 — Thème célèbre d'ouverture au piano solo en Si♭ majeur (4 voix)."
  ],
  [
    "Symphonie n° 40 — Thème principal (i - iiø4/2 - V6/5 - i)",
    "W. A. Mozart", "Symphonie n° 40 en Sol mineur K. 550", "Classique", "Gm",
    "G2 D3 Bb3 D4 | G2 C3 A3 Eb4 | F#2 C3 A3 D4 | G2 D3 Bb3 D4",
    "1er mvt (Molto allegro), mesures 1 à 9 — Célèbre exposition sur pédale implicite de Sol (Sol–Sol–Fa♯–Sol) (4 voix)."
  ],
  [
    "Symphonie n° 39 — Menuet (I - IV - V - I)",
    "W. A. Mozart", "Symphonie n° 39 en Mi♭ majeur K. 543", "Classique", "Eb",
    "Eb3 G3 Bb3 Eb4 | Ab2 Eb3 Ab3 C4 | Bb2 F3 Bb3 D4 | Eb3 G3 Bb3 Eb4",
    "3e mvt (Menuetto – Allegretto), mesures 1 à 8 — Période continue I–IV, V–I (analysée par Y. Goldenberg, MTO 26.3) (4 voix)."
  ],
  [
    "Concerto n° 23 — Adagio (i - iv - V7 - i)",
    "W. A. Mozart", "Concerto pour piano n° 23 K. 488", "Classique", "F#m",
    "F#2 A3 C# F# | B2 B3 D F# | C#3 B3 C# E# | F#2 A3 C# F#",
    "2e mvt (Adagio), mesures 1 à 4 — Solo de piano d'ouverture en sicilienne (4 voix)."
  ],
  [
    "Sonate K. 457 — Adagio (I - V6/5 - I - IV - I6/4 - V7 - I)",
    "W. A. Mozart", "Sonate en Do mineur K. 457", "Classique", "Eb",
    "Eb3 G Bb Eb | D3 Ab Bb F | Eb3 G Bb Eb | Ab2 Ab3 C Eb | Bb2 G3 Bb Eb | Bb2 Ab3 Bb D | Eb3 G Bb Eb",
    "2e mvt (Adagio), mesures 1 à 4 — Première phrase lyrique en Mi♭ majeur (4 voix)."
  ],
  [
    "Sonate K. 310 — Accords dramatiques à 5 voix (i - vii°7/i - i - V)",
    "W. A. Mozart", "Sonate en La mineur K. 310", "Classique", "Am",
    "A2 E A C E | A2 F G# B D | A2 E A C E | E2 E3 G# B E",
    "1er mvt (Allegro maestoso), mesures 1 à 4 — Accords d'ouverture sur pédale de tonique (5 voix)."
  ],
  [
    "Alla Turca — Modulation à la dominante mineure (i - iv - i6/4 - V7/v - v)",
    "W. A. Mozart", "Sonate en La majeur K. 331", "Classique", "Am",
    "A2 E A C | D3 F A D | E2 A3 C E | B2 A3 B D# | E2 G3 B E",
    "3e mvt (Alla Turca – Allegretto), mesures 4 à 8 — Fin de la 1re reprise modulant en Mi mineur (4 voix)."
  ],

  // --- W. A. MOZART : OPÉRAS ---
  [
    "Don Giovanni — Ouverture (i - V - VI - iv6 - V7 - i)",
    "W. A. Mozart", "Don Giovanni K. 527", "Opéra classique", "Dm",
    "D3 A D F | A2 A3 C# E | Bb2 Bb3 D F | Bb2 G3 D G | A2 G3 C# E | D3 F A D",
    "Ouverture (Andante), mesures 1 à 8 — Accords solennels du Commandeur en Ré mineur (4 voix)."
  ],
  [
    "Les Noces de Figaro — Voi che sapete (I - V6/5 - I - ii6 - I6/4 - V7 - I)",
    "W. A. Mozart", "Le Nozze di Figaro K. 492", "Opéra classique", "Bb",
    "Bb2 F Bb D | A2 F C Eb | Bb2 F Bb D | Eb3 G C Eb | F2 F3 Bb D | F2 F3 A Eb | Bb2 F Bb D",
    "Acte II, n° 11 (Ariette de Chérubin), mesures 1 à 8 — Introduction des cordes pizzicato (4 voix)."
  ],
  [
    "La Flûte enchantée — In diesen heil'gen Hallen (I - V4/3 - I6 - IV - V7 - I)",
    "W. A. Mozart", "Die Zauberflöte K. 620", "Opéra classique", "E",
    "E2 E3 G# B | F#2 D#3 A B | G#2 E3 G# B | A2 E A C# | B2 D# A B | E2 E3 G# B",
    "Acte II, n° 15 (Air de Sarastro), mesures 1 à 4 — Phrase d'ouverture solennelle en Mi majeur (4 voix)."
  ],

  // --- W. A. MOZART : AUTRES CHEFS-D'ŒUVRE INSTRUMENTAUX & SACRÉS ---
  [
    "Concerto n° 21 — Andante (I - V6/5 - I - ii6 - V7 - I)",
    "W. A. Mozart", "Concerto pour piano n° 21 K. 467", "Classique", "F",
    "F2 F3 A C | E2 G3 Bb C | F2 F3 A C | Bb2 G3 Bb D | C3 G Bb E | F2 F3 A F",
    "2e mvt (Andante), mesures 1 à 7 — Première période de la cantilène des cordes avec sourdine (4 voix)."
  ],
  [
    "Symphonie n° 41 « Jupiter » — Ouverture (I - V - V7 - I)",
    "W. A. Mozart", "Symphonie n° 41 en Do majeur K. 551", "Classique", "C",
    "C3 E G C | G2 D G B | G2 F G B | C3 E G C",
    "1er mvt (Allegro vivace), mesures 1 à 8 — Dialogue initial entre tutti héroïque et réponse douce (4 voix)."
  ],
  [
    "Fantaisie K. 397 — Sixte napolitaine (i - iv6 - bII6 - i6/4 - V7 - i)",
    "W. A. Mozart", "Fantaisie en Ré mineur K. 397", "Classique", "Dm",
    "D3 A D F | Bb2 G3 D G | G2 G3 Bb Eb | A2 F3 A D | A2 G3 A C# | D3 F A D",
    "Adagio, mesures 12 à 16 — Phrase dramatique avec sixte napolitaine (Mi♭ majeur/Sol) résolue sur i6/4–V7–i (4 voix)."
  ],

  // --- W. A. MOZART : SECTIONS DÉVELOPPANTES, CHROMATIQUES & MODULANTES (CLOSES) ---
  [
    "Don Giovanni — Pédale intermédiaire & Napolitain (i6 - bII6 - V6/5/V - III6 - V4/3/iv - iv6 - bII6/4 - Ger+6 - i6/4 - V - i)",
    "W. A. Mozart", "Don Giovanni K. 527", "Opéra classique", "Dm",
    "F2 D3 A D | G2 Bb3 D Eb | G#2 B3 D E | A2 C4 D F | A2 C4 D F# | Bb2 G3 D G | Bb2 G3 Bb Eb | Bb2 G#3 D F | A2 A3 D F | A2 A3 C# E | D3 A3 D F",
    "Ouverture (Andante), mesures 23 à 31 — Montée chromatique en sixtes sur pédale de Ré en partie intermédiaire (alto), avec sixte napolitaine (bII6), napolitain 6/4 (bII6/4), sixte augmentée allemande et cadence close (4 voix)."
  ],
  [
    "Don Giovanni — Basse chromatique descendante (i - vii°4/2/V - V6 - vii°4/3/iv - IV6 - iv6 - Ger+6 - i6/4 - V)",
    "W. A. Mozart", "Don Giovanni K. 527", "Opéra classique", "Dm",
    "D3 A3 D F | D3 G#3 B F | C#3 E3 A E | C3 Eb3 A F# | B2 D3 G G | Bb2 D3 G G | Bb2 D3 G# F | A2 D3 A F | A2 C#3 A E",
    "Ouverture (Andante), mesures 5 à 11 — Descente chromatique à la basse (Ré–Do♯–Do–Si–Si♭–La) avec septièmes diminuées secondaires et sixte augmentée allemande jusqu'à la demi-cadence (4 voix)."
  ],
  [
    "Quatuor « Les Dissonances » K. 465 — Introduction Adagio (bVI6 - i - V4/2/V - V6 - V7/V - V)",
    "W. A. Mozart", "Quatuor à cordes n° 19 K. 465", "Classique", "C",
    "C3 Ab3 C Eb | C3 G3 C Eb | C3 F#3 A D | B2 G3 B D | D3 F#3 C D | G2 G3 B D",
    "1er mvt (Adagio), mesures 1 à 4 — Première phrase close de l'introduction lente, de l'emprunt mineur bVI6 sur pédale de Do jusqu'à la demi-cadence sur Sol majeur (4 voix)."
  ],
  [
    "Symphonie n° 40 — Développement en marche de quintes (vi - V6/5/ii - ii - V6/5/v - v - V6/5 - i)",
    "W. A. Mozart", "Symphonie n° 40 en Sol mineur K. 550", "Classique", "Gm",
    "E3 G3 B E | G#2 D3 B E | A2 C3 A E | C#3 G3 A E | D3 F3 A D | F#2 C3 A D | G2 Bb2 G D",
    "1er mvt (Molto allegro), Développement, mesures 114 à 134 — Marche de quintes descendante par dominantes secondaires en 1er renversement (Mim → Lam → Rém → Solm), close sur la tonique (4 voix)."
  ],
  [
    "Sonate K. 310 — Développement chromatique (III - V6/5/III - III - vii°7/iv - iv - vii°7/V - i6/4 - V - i)",
    "W. A. Mozart", "Sonate en La mineur K. 310", "Classique", "Am",
    "C3 G3 C E | B2 G3 D F | C3 G3 C E | C#3 G3 Bb E | D3 F3 A F | D#3 A3 C F# | E3 A3 C E | E3 G#3 B E | A2 A3 C E",
    "1er mvt (Allegro maestoso), Développement, mesures 58 à 74 — Progression modulante du relatif Do majeur vers La mineur par basse chromatique ascendante et septièmes diminuées secondaires (4 voix)."
  ],
  [
    "Fantaisie K. 475 — Descente chromatique & Napolitaine (i - V6/5 - V4/2/iv - iv6 - bII6 - Ger+6 - i6/4 - V - i)",
    "W. A. Mozart", "Fantaisie en Do mineur K. 475", "Classique", "Cm",
    "C3 G3 C Eb | B2 G3 D F | Bb2 G3 C E | Ab2 F3 C F | F2 Ab3 Db F | Ab2 F#3 C Eb | G2 G3 C Eb | G2 G3 B D | C3 G3 C Eb",
    "Adagio, mesures 1 à 15 — Harmonie chromatique descendante vers la région napolitaine (Ré♭ majeur) puis retour par sixte augmentée allemande et cadence parfaite en Do mineur (4 voix)."
  ],
  [
    "La Flûte enchantée — Ach, ich fühl's (i - V6/5 - i - V - VI - bII6 - i6/4 - V7 - i)",
    "W. A. Mozart", "Die Zauberflöte K. 620", "Opéra classique", "Gm",
    "G2 Bb3 D G | F#2 A3 C D | G2 G3 Bb D | D3 A3 D F# | Eb3 G3 Bb G | C3 Ab3 C Eb | D3 G3 Bb D | D3 F#3 C D | G2 G3 Bb D",
    "Acte II, n° 17 (Air de Pamina), mesures 1 à 11 — Cadence rompue dramatique (V–VI) enchaînée sur une sixte napolitaine (La♭/Do) et résolue sur i6/4–V7–i (4 voix)."
  ],
  [
    "Concerto n° 20 — Transition modulante au relatif (i - V4/2/iv - iv6 - V6/5/V de III - V/III - V7/III - III)",
    "W. A. Mozart", "Concerto pour piano n° 20 K. 466", "Classique", "Dm",
    "D3 A3 D F | C3 A3 D F# | Bb2 G3 D G | B2 G3 D F | C3 G3 C E | C3 Bb3 C E | F2 A3 C F",
    "1er mvt (Allegro), Transition, mesures 115 à 127 — Modulation close de Ré mineur au relatif Fa majeur via dominante secondaire de iv et dominante de la dominante du relatif (4 voix)."
  ],
  [
    "Concerto n° 24 — Tension chromatique & Sixte française (i - i6 - iv - vii°7/V - i6/4 - Fr+6 - V - i)",
    "W. A. Mozart", "Concerto pour piano n° 24 K. 491", "Classique", "Cm",
    "C3 G3 C Eb | Eb3 G3 C G | F2 Ab3 C F | F#2 A3 C Eb | G2 G3 C Eb | Ab2 F#3 C D | G2 G3 B D | C3 G3 C Eb",
    "1er mvt (Allegro), Coda / Développement, mesures 491 à 502 — Intensification chromatique vers la dominante par septième diminuée secondaire et sixte augmentée française (4 voix)."
  ],
  [
    "Symphonie « Jupiter » — Modulation à la dominante (I - V6/5/ii - ii - Fr+6/V - V/V - V7/V - V)",
    "W. A. Mozart", "Symphonie n° 41 en Do majeur K. 551", "Classique", "C",
    "C3 G3 C E | C#3 G3 A E | D3 F3 A D | Eb3 G3 A C# | D3 F#3 A D | D3 F#3 C D | G2 G3 B D",
    "4e mvt (Molto allegro), Transition / Développement, mesures 56 à 64 — Modulation close de Do majeur vers la dominante Sol majeur via dominante secondaire de ii et sixte augmentée française (4 voix)."
  ],

  // --- J.-S. BACH : CLAVIER BIEN TEMPÉRÉ, SUITES, CONCERTOS & ORGUE ---
  [
    "Prélude en Do majeur BWV 846 — Ouverture à 5 voix (I - ii4/2 - V6/5 - I)",
    "J.-S. Bach", "Le Clavier bien tempéré, Livre I (BWV 846)", "Baroque", "C",
    "C3 E3 G3 C4 E4 | C3 D3 A3 D4 F4 | B2 D3 G3 D4 F4 | C3 E3 G3 C4 E4",
    "Prélude n° 1 en Do majeur, mesures 1 à 4 — Enchaînement initial exact à 5 voix sur pédale implicite de Do."
  ],
  [
    "Prélude en Do mineur BWV 847 — Pédale de tonique (i - iiø4/2 - vii°7/i - i)",
    "J.-S. Bach", "Le Clavier bien tempéré, Livre I (BWV 847)", "Baroque", "Cm",
    "C3 G3 C4 Eb4 | C3 Ab3 D4 F4 | C3 Ab3 B3 F4 | C3 G3 C4 Eb4",
    "Prélude n° 2 en Do mineur, mesures 1 à 4 — Charpente harmonique exacte sur pédale de tonique Do (i – iv/iiø – vii°7 sur Do – i, 4 voix)."
  ],
  [
    "Air sur la corde de Sol — Basse descendante (I - I4/2 - vi - vi4/2 - V6/5/V - V)",
    "J.-S. Bach", "Suite orchestrale n° 3 en Ré majeur BWV 1068", "Baroque", "D",
    "D3 F#3 A3 D4 | C#3 F#3 A3 D4 | B2 F#3 B3 D4 | A2 F#3 B3 D4 | G#2 E3 B3 D4 | A2 E3 A3 C#4",
    "2e mvt (Air), mesures 1 à 3 — Célèbre basse descendante Ré–Do♯–Si–La–Sol♯–La jusqu'à la demi-cadence sur la dominante (4 voix)."
  ],
  [
    "Concerto brandebourgeois n° 3 — Ouverture (I - V6/5 - I - IV - V - I)",
    "J.-S. Bach", "Concerto brandebourgeois n° 3 BWV 1048", "Baroque", "G",
    "G2 G3 B3 D4 | F#2 A3 C4 D4 | G2 G3 B3 D4 | C3 G3 C4 E4 | D3 F#3 A3 D4 | G2 G3 B3 D4",
    "1er mvt (Allegro), mesures 1 à 4 — Ritornelle initiale des cordes en Sol majeur (4 voix)."
  ],
  [
    "Toccata et Fugue en Ré mineur — Cadence dramatique (i - iv6 - vii°7 - i)",
    "J.-S. Bach", "Toccata et Fugue en Ré mineur BWV 565", "Baroque", "Dm",
    "D3 A3 D4 F4 | Bb2 G3 D4 G4 | C#3 G3 Bb3 E4 | D3 F3 A3 D4",
    "Toccata, mesures 10 à 14 — Cadence solennelle sur septième diminuée après les traits d'introduction (4 voix)."
  ],
  [
    "Passacaille en Do mineur — Variation 1 (i - V6 - VI - iv6 - iiø6/5 - V - i)",
    "J.-S. Bach", "Passacaille et Fugue en Do mineur BWV 582", "Baroque", "Cm",
    "C3 G3 C4 Eb4 | B2 G3 D4 G4 | Ab2 Ab3 C4 Eb4 | Ab2 F3 C4 F4 | F2 Ab3 C4 D4 | G2 G3 B3 D4 | C3 G3 C4 Eb4",
    "Variation 1, mesures 9 à 16 — Première harmonisation à 4 voix sur la basse obstinée de la Passacaille."
  ],
  [
    "Suite française n° 5 — Sarabande (I - V6/5 - I - IV6 - V7 - I)",
    "J.-S. Bach", "Suite française n° 5 en Sol majeur BWV 816", "Baroque", "G",
    "G2 G3 B3 D4 | F#2 A3 C4 D4 | G2 G3 B3 D4 | E2 G3 C4 G4 | D2 F#3 C4 D4 | G2 G3 B3 D4",
    "Sarabande, mesures 1 à 4 — Première phrase calme en Sol majeur (4 voix)."
  ],
  [
    "Partita n° 1 — Prélude (I - IV6/4 - V4/2/IV - IV6 - ii6/5 - V - I)",
    "J.-S. Bach", "Partita n° 1 en Si♭ majeur BWV 825", "Baroque", "Bb",
    "Bb2 F3 Bb3 D4 | Bb2 G3 Bb3 Eb4 | Ab2 F3 Bb3 D4 | G2 G3 Bb3 Eb4 | Eb3 G3 Bb3 C4 | F2 F3 A3 C4 | Bb2 F3 Bb3 D4",
    "Prélude, mesures 1 à 4 — Exposition galante en Si♭ majeur avec basse conjointe (4 voix)."
  ],
  [
    "Prélude en Mi♭ majeur BWV 852 — Exposition (I - IV6/4 - V6/5 - I)",
    "J.-S. Bach", "Le Clavier bien tempéré, Livre I (BWV 852)", "Baroque", "Eb",
    "Eb3 G3 Bb3 Eb4 | Eb3 Ab3 C4 Eb4 | D3 Ab3 Bb3 F4 | Eb3 G3 Bb3 Eb4",
    "Prélude n° 7 en Mi♭ majeur, mesures 1 à 4 — Ouverture majestueuse en style d'orgue (4 voix)."
  ],
  [
    "Prélude en Ré mineur BWV 851 — Pédale initiale (i - iv6/4 - vii°4/2 - i)",
    "J.-S. Bach", "Le Clavier bien tempéré, Livre I (BWV 851)", "Baroque", "Dm",
    "D3 A3 D4 F4 | D3 Bb3 D4 G4 | D3 G3 Bb3 C#4 | D3 F3 A3 D4",
    "Prélude n° 6 en Ré mineur, mesures 1 à 4 — Triolets sur pédale de tonique Ré (4 voix)."
  ],
  [
    "Sinfonia n° 1 en Do majeur — Harmonie à 3 voix (I - IV - V6/5 - I)",
    "J.-S. Bach", "15 Sinfonias (Inventions à 3 voix) BWV 787", "Baroque", "C",
    "C3 G3 E4 | F3 A3 F4 | B2 G3 F4 | C3 G3 E4",
    "Sinfonia n° 1, mesures 1 à 4 — Cadence contrapuntique initiale à 3 voix."
  ],
  [
    "Prélude en Fa majeur BWV 856 — Thème pastoral (I - V4/2 - I6 - IV - V7 - I)",
    "J.-S. Bach", "Le Clavier bien tempéré, Livre I (BWV 856)", "Baroque", "F",
    "F2 F3 A3 C4 | Bb2 G3 C4 E4 | A2 F3 C4 F4 | Bb2 F3 Bb3 D4 | C3 E3 Bb3 C4 | F2 F3 A3 C4",
    "Prélude n° 11 en Fa majeur, mesures 1 à 4 — Première phrase en 12/8 (4 voix)."
  ],
  [
    "Concerto pour clavecin n° 1 — Adagio (i - iv - vii°7 - i - iiø6/5 - V - i)",
    "J.-S. Bach", "Concerto pour clavecin n° 1 BWV 1052", "Baroque", "Gm",
    "G2 G3 Bb3 D4 | C3 G3 C4 Eb4 | F#2 A3 C4 Eb4 | G2 G3 Bb3 D4 | C3 G3 A3 Eb4 | D3 F#3 A3 D4 | G2 G3 Bb3 D4",
    "2e mvt (Adagio), mesures 1 à 6 — Basse ostinato grave en Sol mineur (4 voix)."
  ],
  [
    "Suite anglaise n° 3 — Sarabande (i - V6 - i6 - iv - V - i)",
    "J.-S. Bach", "Suite anglaise n° 3 en Sol mineur BWV 808", "Baroque", "Gm",
    "G2 D3 Bb3 D4 | F#2 D3 A3 D4 | Bb2 D3 G3 D4 | C3 G3 C4 Eb4 | D3 F#3 A3 D4 | G2 G3 Bb3 D4",
    "Sarabande, mesures 1 à 4 — Accords plaqués solennels d'ouverture en Sol mineur (4 voix)."
  ],
  [
    "Prélude en Sol majeur BWV 860 — Ouverture brillante (I - IV6/4 - V4/2 - I6 - ii6/5 - V - I)",
    "J.-S. Bach", "Le Clavier bien tempéré, Livre I (BWV 860)", "Baroque", "G",
    "G2 G3 B3 D4 | G2 G3 C4 E4 | C3 F#3 A3 D4 | B2 G3 B3 D4 | C3 G3 A3 E4 | D3 F#3 A3 D4 | G2 G3 B3 D4",
    "Prélude n° 15 en Sol majeur, mesures 1 à 4 — Arpèges brillants en 24/16 réduits à 4 voix."
  ],

  // --- J.-S. BACH : CHORALS, CANTATES & PASSIONS ---
  [
    "Cantate BWV 140 — Choral « Wachet auf » (I - I6 - IV - V - I)",
    "J.-S. Bach", "Cantate BWV 140 « Wachet auf, ruft uns die Stimme »", "Choral baroque", "Eb",
    "Eb3 Bb3 Eb4 G4 | G2 Bb3 Eb4 G4 | Ab2 C4 Eb4 Ab4 | Bb2 Bb3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "N° 7 (Choral final), mesures 1 à 4 — Première incise harmonisée en Mi♭ majeur (4 voix SATB)."
  ],
  [
    "Cantate BWV 147 — Jésus que ma joie demeure (I - IV6/4 - V6/5 - I - vi - ii6/5 - V7 - I)",
    "J.-S. Bach", "Cantate BWV 147 « Herz und Mund und Tat und Leben »", "Choral baroque", "G",
    "G2 G3 B3 D4 | G2 G3 C4 E4 | F#2 A3 C4 D4 | G2 G3 B3 D4 | E2 G3 B3 E4 | C3 G3 A3 E4 | D3 F#3 C4 D4 | G2 G3 B3 D4",
    "N° 10 (Choral « Jesus bleibet meine Freude »), mesures 1 à 4 — Charpente harmonique du célèbre choral en triolets (4 voix)."
  ],
  [
    "Passion selon saint Jean — Choral final (I - V6 - vi - IV - I6 - ii6/5 - V - I)",
    "J.-S. Bach", "Passion selon saint Jean BWV 245", "Choral baroque", "Eb",
    "Eb3 G3 Bb3 Eb4 | D3 F3 Bb3 F4 | C3 G3 C4 Eb4 | Ab2 Ab3 C4 Eb4 | G2 G3 Bb3 Eb4 | Ab2 F3 C4 Eb4 | Bb2 F3 Bb3 D4 | Eb3 G3 Bb3 Eb4",
    "N° 40 (Choral « Ach Herr, lass dein lieb Engelein »), mesures 1 à 4 — Première phrase en Mi♭ majeur (4 voix SATB)."
  ],
  [
    "Cantate BWV 80 — Choral « Ein feste Burg » (I - V6/5 - vi - iii6 - IV - I6 - V7 - I)",
    "J.-S. Bach", "Cantate BWV 80 « Ein feste Burg ist unser Gott »", "Choral baroque", "D",
    "D3 A3 D4 F#4 | C#3 A3 E4 G4 | B2 B3 D4 F#4 | A2 A3 C#4 F#4 | G2 B3 D4 G4 | F#2 A3 D4 F#4 | A2 G3 C#4 E4 | D3 F#3 A3 D4",
    "N° 8 (Choral final), mesures 1 à 4 — Harmonisation monumentale du choral luthérien en Ré majeur (4 voix SATB)."
  ],
  [
    "Oratorio de Noël — Choral « Wie soll ich dich empfangen » (i - V6 - i6 - iv - V - i)",
    "J.-S. Bach", "Oratorio de Noël BWV 248", "Choral baroque", "Am",
    "A2 E3 A3 C4 | G#2 E3 B3 E4 | C3 E3 A3 E4 | D3 F3 A3 D4 | E2 E3 G#3 B3 | A2 E3 A3 C4",
    "Partie I, n° 5 (Choral), mesures 1 à 4 — Harmonisation en La mineur sur la mélodie de « O Haupt voll Blut und Wunden » (4 voix SATB)."
  ],

  // --- J.-S. BACH : AUTRES CHEFS-D'ŒUVRE INSTRUMENTAUX & SACRÉS ---
  [
    "Variations Goldberg — Aria (I - V6 - vi - iii6 - I6 - IV - V7 - I)",
    "J.-S. Bach", "Variations Goldberg BWV 988", "Baroque", "G",
    "G2 D3 B3 G4 | F#2 D3 A3 D4 | E2 E3 G3 B3 | D2 F#3 B3 D4 | B2 G3 D4 G4 | C3 G3 C4 E4 | D3 F#3 C4 D4 | G2 G3 B3 D4",
    "Aria, mesures 1 à 8 — Célèbre basse fondamentale descendante Sol–Fa♯–Mi–Ré–Si–Do–Ré–Sol (4 voix)."
  ],
  [
    "Messe en Si mineur — Kyrie eleison (i - iv6/4 - vii°4/2 - i - iiø6/5 - V - i)",
    "J.-S. Bach", "Messe en Si mineur BWV 232", "Baroque sacré", "Bm",
    "B2 F#3 B3 D4 | B2 G3 B3 E4 | B2 E3 G3 A#3 | B2 F#3 B3 D4 | E3 G3 B3 C#4 | F#2 F#3 A#3 C#4 | B2 F#3 B3 D4",
    "Kyrie I (Adagio), mesures 1 à 4 — Accords d'ouverture solennels du chœur et de l'orchestre en Si mineur (4 voix)."
  ],
  [
    "Messe en Si mineur — Crucifixus, basse lamento (i - i4/2 - viø7 - iv6 - V)",
    "J.-S. Bach", "Messe en Si mineur BWV 232", "Baroque sacré", "Em",
    "E3 G3 B3 E4 | D3 G3 B3 E4 | C#3 G3 B3 E4 | C3 A3 C4 E4 | B2 F#3 B3 D#4",
    "Symbolum Nicenum, Crucifixus, mesures 1 à 5 — Basse chaconne chromatique descendante Mi–Ré–Do♯–Do–Si (4 voix)."
  ],
  [
    "Fantaisie chromatique BWV 903 — Récitatif chromatique (i - vii°4/3/iv - iv6 - vii°7/V - V6/5/V - i6/4 - V7 - i)",
    "J.-S. Bach", "Fantaisie chromatique et Fugue BWV 903", "Baroque", "Dm",
    "D3 A3 D4 F4 | C3 F#3 A3 Eb4 | Bb2 G3 D4 G4 | G#2 F3 B3 D4 | G#2 E3 B3 D4 | A2 A3 D4 F4 | A2 G3 C#4 E4 | D3 F3 A3 D4",
    "Fantaisie (Récitatif), mesures 49 à 55 — Enchaînement chromatique dramatique par septièmes diminuées secondaires et cadence close en Ré mineur (4 voix)."
  ],
  [
    "Prélude en Si♭ mineur BWV 867 — Sixte napolitaine (i - iv6 - bII6 - vii°7/V - i6/4 - V7 - i)",
    "J.-S. Bach", "Le Clavier bien tempéré, Livre I (BWV 867)", "Baroque", "Bbm",
    "Bb2 F3 Bb3 Db4 | Gb2 Eb3 Bb3 Eb4 | Eb3 Gb3 Cb4 Eb4 | E3 G3 Bb3 Db4 | F2 F3 Bb3 Db4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 Db4",
    "Prélude n° 22 en Si♭ mineur, mesures 16 à 22 — Climax chromatique avec sixte napolitaine (Do♭/Mi♭) et septième diminuée de dominante (4 voix)."
  ],

  // --- CLAUDE DEBUSSY (LOTS 1–5 VÉRIFIÉS SUR SOURCES) ---
  [
    "Clair de lune — Antécédent (I6 - vii°4/2/vi - iii7 - ii7 - V6/5 - V6/5/vi - ii6/5 - V7)",
    "C. Debussy", "Suite bergamasque n° 3 « Clair de lune » L. 75", "Impressionniste", "Db",
    "F3 Ab3 Db4 F4 | Gb3 A3 C4 Eb4 | F3 Ab3 C4 Eb4 | Eb3 Gb3 Bb3 Db4 | C3 Eb3 Gb3 Ab3 | A2 C3 Eb3 F3 | Gb2 Bb2 Db3 Eb3 | Ab2 Eb3 Gb3 C4",
    "Mesures 1 à 8 — Antécédent complet en Ré♭ majeur jusqu'à la demi-cadence sur La♭7 : début en 1er renversement (Ré♭/Fa), 7e diminuée sur Sol♭ avec La♮ (mes. 2), descente par 7es (Fm7, Ebm7, Ab7/Do), V6/5/vi (Fa7/La♮, mes. 6) et demi-cadence (4 voix)."
  ],
  [
    "Reflets dans l'eau — Refrain sur pédale Ré♭–La♭ (Gb - Fm - Ebm7 - Fm7 - Bbm)",
    "C. Debussy", "Images, Livre I, n° 1 « Reflets dans l'eau » L. 110", "Impressionniste", "Db",
    "Db3 Ab3 Db4 Gb4 Bb4 | Db3 Ab3 C4 F4 Ab4 | Db3 Ab3 Db4 Eb4 Bb4 | Db3 Ab3 C4 Eb4 F4 | Db3 Ab3 Bb3 Db4 F4",
    "Mesures 1 à 4 — Refrain initial sur pédale de tonique Ré♭–La♭ : main droite enchaînant Sol♭ majeur, Fa mineur et Mi♭m7 incomplet (mes. 1–2), puis Fa m7 incomplet et Si♭ mineur (mes. 3–4) (analyse Keith Waters, Music Theory Online 18.3, 5 voix)."
  ],
  [
    "La Cathédrale engloutie — Organum parallèle initial (G5 - A5 - E5 - B5 - D5)",
    "C. Debussy", "Préludes, Livre I, n° 10 « La Cathédrale engloutie » L. 117", "Impressionniste", "C",
    "G2 D3 G3 D4 G4 | G2 D3 A3 E4 A4 | G2 D3 E3 B3 E4 | G2 D3 B3 F#4 B4 | G2 D3 G3 D4 G4",
    "Mesures 1 à 5 — Accords à vide (quintes/quartes) en organum parallèle sur pédale de Sol–Ré grave, couleur modale archaïque (5 voix)."
  ],
  [
    "La Fille aux cheveux de lin — Ouverture pentatonique (I - vi - IV - I)",
    "C. Debussy", "Préludes, Livre I, n° 8 « La Fille aux cheveux de lin » L. 117", "Impressionniste", "Gb",
    "Gb2 Db3 Gb3 Bb3 Db4 | Eb2 Bb2 Eb3 Gb3 Bb3 | Cb3 Gb3 Cb4 Eb4 | Gb2 Db3 Gb3 Bb3",
    "Mesures 1 à 4 — Charpente harmonique douce et modale en Sol♭ majeur (cadence plagale IV–I sans sensible) (4–5 voix)."
  ],
  [
    "Prélude à l'après-midi d'un faune — Premier accord & résolution (iiø7 - V7/bV - I)",
    "C. Debussy", "Prélude à l'après-midi d'un faune L. 86", "Impressionniste", "E",
    "E2 B2 D3 G#3 | A2 E3 G3 C#4 | G#2 D3 F#3 B3 | B2 F#3 A3 D#4 | E2 B2 E3 G#3",
    "Mesures 4 à 11 — Charpente harmonique autour de la couleur Mi majeur / Do♯ et de la dominante sur pédale de Mi (4 voix)."
  ],
  [
    "Des pas sur la neige — Ostinato en Ré mineur (i - iv6/4 - iiø4/2 - V4/2)",
    "C. Debussy", "Préludes, Livre I, n° 6 « Des pas sur la neige » L. 117", "Impressionniste", "Dm",
    "D3 F3 A3 D4 | D3 G3 Bb3 D4 | D3 E3 G3 Bb3 | D3 E3 G3 C#4",
    "Mesures 1 à 4 — Accords mélancoliques posés sur la pédale obstinée de Ré grave (i – iv6/4 – iiø4/2 – V4/2, 4 voix)."
  ],
  [
    "Première Arabesque — Ouverture lumineuse (I6 - ii6/5 - V7 - I)",
    "C. Debussy", "Deux Arabesques, n° 1 L. 66", "Impressionniste", "E",
    "G#2 E3 B3 E4 | A2 F#3 C#4 E4 | B2 D#3 A3 B3 | E2 B2 E3 G#3",
    "Mesures 1 à 6 — Arabesques fluides en Mi majeur : montée en premiers renversements (Mi/Sol♯, Fa♯m7/La), dominante Si7 et résolution sur Mi majeur (4 voix)."
  ],
  [
    "Rêverie — Balancement sur pédale de Fa (I - ii7/I - I - vi7 - V9)",
    "C. Debussy", "Rêverie L. 68", "Impressionniste", "F",
    "F2 C3 F3 A3 | F2 D3 G3 Bb3 | F2 C3 F3 A3 | D3 A3 C4 F4 | C3 E3 Bb3 D4",
    "Mesures 1 à 5 — Balancement modal et doux en Fa majeur sur pédale de tonique Fa, s'ouvrant sur Rém7 et Do9 (4 voix)."
  ],
  [
    "Pagodes — Ouverture pentatonique sur pédale de Si (B5 - G#m/B - B5 - F#/B)",
    "C. Debussy", "Estampes, n° 1 « Pagodes » L. 100", "Impressionniste", "B",
    "B2 F#3 B3 F#4 | B2 G#3 B3 D#4 | B2 F#3 B3 F#4 | B2 F#3 A#3 C#4",
    "Mesures 1 à 4 — Couleur gamelan et pentatonique sur pédale de quinte Si–Fa♯ (4 voix)."
  ],
  [
    "Bruyères — Ouverture pastorale (I - vi7 - IV - I)",
    "C. Debussy", "Préludes, Livre II, n° 5 « Bruyères » L. 123", "Impressionniste", "Ab",
    "Ab2 Eb3 Ab3 C4 | F2 C3 Eb3 Ab3 | Db3 Ab3 Db4 F4 | Ab2 Eb3 Ab3 C4",
    "Mesures 1 à 4 — Harmonie pastorale et sereine en La♭ majeur (cadence plagale modale IV–I, 4 voix)."
  ],

  // --- JOHANNES BRAHMS : SYMPHONIES & ORCHESTRE ---
  [
    "Symphonie n° 1 — Grand thème du Finale (I - V - vi - iii - IV - I - ii7 - V - I)",
    "J. Brahms", "Symphonie n° 1 en Do mineur Op. 68", "Romantique", "C",
    "C3 G3 C4 E4 | G2 G3 B3 D4 | A2 E3 A3 C4 | E2 G3 B3 E4 | F2 C3 F3 A3 | C3 G3 C4 E4 | D3 F3 A3 C4 | G2 G3 B3 D4 | C3 G3 C4 E4",
    "4e mvt (Allegro non troppo, ma con brio), mesures 61 à 69 — Grand thème choral hymne en Do majeur (4 voix)."
  ],
  [
    "Symphonie n° 2 — Ouverture pastorale (I - V7 - I - IV - V7 - I)",
    "J. Brahms", "Symphonie n° 2 en Ré majeur Op. 73", "Romantique", "D",
    "D2 A2 D3 F#3 | A2 G3 C#4 E4 | D2 A2 D3 F#3 | G2 B2 D3 G3 | A2 G3 C#4 E4 | D2 A2 D3 F#3",
    "1er mvt (Allegro non troppo), mesures 1 à 9 — Dialogue des cors et des bois sur la devise initiale en Ré majeur (4 voix)."
  ],
  [
    "Symphonie n° 3 — Devise majeur/mineur F–A♭–F (I - vii°7/V/I - I - bVI6 - V7 - I)",
    "J. Brahms", "Symphonie n° 3 en Fa majeur Op. 90", "Romantique", "F",
    "F2 C3 F3 A3 | F2 B2 D3 Ab3 | F2 C3 F3 A3 | F2 Db3 F3 Ab3 | C3 G3 Bb3 E4 | F2 C3 F3 A3",
    "1er mvt (Allegro con brio), mesures 1 à 6 — Célèbre devise « Frei aber froh » mêlant majeur et emprunts mineurs sur pédale de Fa (4 voix)."
  ],
  [
    "Symphonie n° 3 — Poco allegretto (i - V7 - i - iv - VI - V - i)",
    "J. Brahms", "Symphonie n° 3 en Fa majeur Op. 90", "Romantique", "Cm",
    "C3 G3 C4 Eb4 | G2 F3 B3 D4 | C3 G3 C4 Eb4 | F2 Ab3 C4 F4 | Ab2 Eb3 Ab3 C4 | G2 G3 B3 D4 | C3 G3 C4 Eb4",
    "3e mvt (Poco allegretto), mesures 1 à 8 — Célèbre thème élégiaque des violoncelles en Do mineur (4 voix)."
  ],
  [
    "Symphonie n° 4 — Ouverture sur pédale de tonique (i - iv6/4 - V7/i - i)",
    "J. Brahms", "Symphonie n° 4 en Mi mineur Op. 98", "Romantique", "Em",
    "E2 B2 E3 G3 | E2 C3 E3 A3 | E2 B2 D#3 F#3 A3 | E2 B2 E3 G3",
    "1er mvt (Allegro non troppo), mesures 1 à 4 — Thème initial de tierces descendantes sur pédale de tonique Mi (i – iv6/4 – V7 sur pédale de Mi – i, 4–5 voix)."
  ],
  [
    "Symphonie n° 4 — Passacaille finale (i - iiø6/5 - i6 - iv - V7/V - V - V7 - i)",
    "J. Brahms", "Symphonie n° 4 en Mi mineur Op. 98", "Romantique", "Em",
    "E2 B2 G3 E4 | A2 C3 E3 F#4 | G2 B2 E3 G4 | A2 C3 E3 A4 | F#2 C#3 E3 A#4 | B2 F#3 D#4 B4 | B2 D#3 A3 B4 | E2 B2 G3 E4",
    "4e mvt (Allegro energico e passionato), mesures 1 à 8 — Thème de passacaille de 8 accords (soprano Mi–Fa♯–Sol–La–La♯–Si–Si–Mi, 4 voix)."
  ],
  [
    "Variations sur un thème de Haydn — Choral Saint-Antoine (I - V7 - I - IV - I6/4 - V - I)",
    "J. Brahms", "Variations sur un thème de Haydn Op. 56a", "Romantique", "Bb",
    "Bb2 F3 Bb3 D4 | F2 F3 A3 Eb4 | Bb2 F3 Bb3 D4 | Eb3 G3 Bb3 Eb4 | F2 F3 Bb3 D4 | F2 F3 A3 C4 | Bb2 F3 Bb3 D4",
    "Thème (Andante), mesures 1 à 10 — Harmonisation des vents du Choral Saint-Antoine en Si♭ majeur (4 voix)."
  ],
  [
    "Ouverture académique — Gaudeamus igitur (I - V - I - IV - V - vi - IV - V7 - I)",
    "J. Brahms", "Ouverture pour une fête académique Op. 80", "Romantique", "C",
    "C3 G3 C4 E4 | G2 D3 G3 B3 | C3 G3 C4 E4 | F2 C3 F3 A3 | G2 D3 G3 B3 | A2 E3 A3 C4 | F2 C3 F3 A3 | G2 F3 B3 D4 | C3 G3 C4 E4",
    "Maestoso (Coda), mesures 379 à 386 — Entrée triomphale de l'hymne « Gaudeamus igitur » en Do majeur (4 voix)."
  ],

  // --- JOHANNES BRAHMS : PIÈCES POUR PIANO (INTERMEZZI, RHAPSODIES, BALLADES, VALSES) ---
  [
    "Intermezzo Op. 118 n° 2 — Début tendre (I - IV - ii7 - V7 - vi - IV - V - I)",
    "J. Brahms", "Six pièces pour piano Op. 118, n° 2", "Romantique", "A",
    "A2 E3 A3 C#4 | D3 F#3 A3 D4 | B2 F#3 A3 D4 | E2 E3 G#3 D4 | F#2 C#3 F#3 A3 | D3 F#3 A3 D4 | E2 E3 G#3 B3 | A2 E3 A3 C#4",
    "Andante teneramente, mesures 1 à 8 — Première phrase lyrique en La majeur (4 voix)."
  ],
  [
    "Intermezzo Op. 117 n° 1 — Berceuse (I - IV - V - I - vi - ii - V7 - I)",
    "J. Brahms", "Trois Intermezzi Op. 117, n° 1", "Romantique", "Eb",
    "Eb2 Bb2 Eb3 G3 | Ab2 C3 Eb3 Ab3 | Bb2 D3 F3 Bb3 | Eb2 Bb2 Eb3 G3 | C3 G3 C4 Eb4 | F2 C3 F3 Ab3 | Bb2 Ab3 Bb3 D4 | Eb2 Bb2 Eb3 G3",
    "Andante moderato, mesures 1 à 8 — Thème de berceuse écossaise en Mi♭ majeur (4 voix)."
  ],
  [
    "Intermezzo Op. 117 n° 2 — Harmonie crépusculaire (i - VI - IV7 - V - i)",
    "J. Brahms", "Trois Intermezzi Op. 117, n° 2", "Romantique", "Bbm",
    "Bb2 F3 Bb3 Db4 | Gb2 Db3 Gb3 Bb3 | Eb2 Bb2 Db3 G3 | F2 C3 F3 A3 | Bb2 F3 Bb3 Db4",
    "Andante non troppo e con molta espressione, mesures 1 à 4 — Enchaînement mélancolique en Si♭ mineur avec emprunt dorien IV7 (4 voix)."
  ],
  [
    "Intermezzo Op. 117 n° 3 — Élégie en Do♯ mineur (i - VI - iv - V7 - i)",
    "J. Brahms", "Trois Intermezzi Op. 117, n° 3", "Romantique", "C#m",
    "C#3 G#3 C#4 E4 | A2 E3 A3 C#4 | F#2 C#3 F#3 A3 | G#2 D#3 F#3 B#3 | C#3 G#3 C#4 E4",
    "Andante con moto, mesures 1 à 5 — Harmonie sobre et grave en Do♯ mineur (4 voix)."
  ],
  [
    "Rhapsodie Op. 79 n° 1 — Élan dramatique (i - VI - iv - V7 - i)",
    "J. Brahms", "Deux Rhapsodies Op. 79, n° 1", "Romantique", "Bm",
    "B2 F#3 B3 D4 | G2 D3 G3 B3 | E2 B2 E3 G3 | F#2 C#3 E3 A#3 | B2 F#3 B3 D4",
    "Agitato, mesures 1 à 8 — Phrase d'ouverture impétueuse en Si mineur (4 voix)."
  ],
  [
    "Rhapsodie Op. 79 n° 2 — Début en suspension tonale (VIMaj7 - iv - V7 - i)",
    "J. Brahms", "Deux Rhapsodies Op. 79, n° 2", "Romantique", "Gm",
    "Eb2 Bb2 D3 G3 | C3 G3 C4 Eb4 | D2 A2 C3 F#3 | G2 D3 G3 Bb3",
    "Molto passionato, ma non troppo allegro, mesures 1 à 8 — Célèbre ouverture évitant la tonique avant de se résoudre en Sol mineur (4 voix)."
  ],
  [
    "Ballade « Edward » Op. 10 n° 1 — Couleur archaïque (i5 - iv - VII - III - VI - V - i)",
    "J. Brahms", "Quatre Ballades Op. 10, n° 1", "Romantique", "Dm",
    "D2 A2 D3 A3 | G2 D3 G3 Bb3 | C3 G3 C4 E4 | F2 C3 F3 A3 | Bb2 F3 Bb3 D4 | A2 E3 A3 C#4 | D2 A2 D3 F3",
    "Andante, mesures 1 à 8 — Quintes creuses initiales et harmonisation modale tragique en Ré mineur (4 voix)."
  ],
  [
    "Valse Op. 39 n° 15 — Thème célèbre (I - IV - V7 - I - vi - V7/V - V - I)",
    "J. Brahms", "Seize Valses Op. 39, n° 15", "Romantique", "Ab",
    "Ab2 Eb3 Ab3 C4 | Db3 F3 Ab3 Db4 | Eb2 Eb3 G3 Db4 | Ab2 Eb3 Ab3 C4 | F2 C3 F3 Ab3 | Bb2 F3 Ab3 D4 | Eb2 Eb3 G3 Bb3 | Ab2 Eb3 Ab3 C4",
    "Mesures 1 à 8 — Première reprise complète de la célèbre valse en La♭ majeur (4 voix)."
  ],
  [
    "Intermezzo Op. 119 n° 2 — Agitato mélancolique (i - VIMaj7 - iv7 - V7 - i)",
    "J. Brahms", "Quatre pièces pour piano Op. 119, n° 2", "Romantique", "Em",
    "E2 B2 E3 G3 | C3 G3 B3 E4 | A2 E3 G3 C4 | B2 F#3 A3 D#4 | E2 B2 E3 G3",
    "Andantino un poco agitato, mesures 1 à 4 — Phrase anxieuse enrichie de septièmes en Mi mineur (4 voix)."
  ],
  [
    "Intermezzo Op. 119 n° 1 — Cascade de tierces et 9es (i7 - iv9 - VII7 - IIIMaj7 - viø7 - V7 - i)",
    "J. Brahms", "Quatre pièces pour piano Op. 119, n° 1", "Romantique", "Bm",
    "B2 F#3 A3 D4 | E2 B2 D3 F#3 G3 | A2 E3 G3 C#4 | D2 A2 C#3 F#3 | G#2 D3 F#3 B3 | F#2 C#3 E3 A#3 | B2 F#3 B3 D4",
    "Adagio, mesures 1 à 4 — Célèbre chaîne descendante de tierces empilées en accords de 7e et 9e en Si mineur (4–5 voix)."
  ],

  // --- JOHANNES BRAHMS : UN REQUIEM ALLEMAND & LIEDER ---
  [
    "Un Requiem allemand — Selig sind, die da Leid tragen (I - IV - V7 - vi - ii - V7 - I)",
    "J. Brahms", "Ein deutsches Requiem Op. 45", "Romantique sacré", "F",
    "F2 C3 F3 A3 | Bb2 F3 Bb3 D4 | C3 G3 Bb3 E4 | D3 A3 D4 F4 | G2 D3 G3 Bb3 | C3 G3 Bb3 E4 | F2 C3 F3 A3",
    "I. Ziemlich langsam und mit Ausdruck, mesures 15 à 22 — Entrée consolatrice du chœur en Fa majeur (4 voix SATB)."
  ],
  [
    "Un Requiem allemand — Denn alles Fleisch (i - iv - V - VI - iiø7 - V7 - i)",
    "J. Brahms", "Ein deutsches Requiem Op. 45", "Romantique sacré", "Bbm",
    "Bb2 F3 Bb3 Db4 | Eb2 Bb2 Eb3 Gb3 | F2 C3 F3 A3 | Gb2 Db3 Gb3 Bb3 | C3 Gb3 Bb3 Eb4 | F2 C3 Eb3 A3 | Bb2 F3 Bb3 Db4",
    "II. Langsam, marschmäßig, mesures 1 à 8 — Marche funèbre solennelle à trois temps en Si♭ mineur (4 voix)."
  ],
  [
    "Un Requiem allemand — Wie lieblich sind deine Wohnungen (I - V - vi - IV - ii - V7 - I)",
    "J. Brahms", "Ein deutsches Requiem Op. 45", "Romantique sacré", "Eb",
    "Eb2 Bb2 Eb3 G3 | Bb2 F3 Bb3 D4 | C3 G3 C4 Eb4 | Ab2 Eb3 Ab3 C4 | F2 C3 F3 Ab3 | Bb2 F3 Ab3 D4 | Eb2 Bb2 Eb3 G3",
    "IV. Mäßig bewegt, mesures 1 à 8 — Phrase lumineuse en Mi♭ majeur sur « Que tes demeures sont aimables » (4 voix SATB)."
  ],
  [
    "Wiegenlied (Berceuse) Op. 49 n° 4 — Phrase complète (I - V7 - I - IV - V7 - I)",
    "J. Brahms", "Fünf Lieder Op. 49, n° 4 (Wiegenlied)", "Lied romantique", "Eb",
    "Eb2 Bb2 Eb3 G3 | Bb2 F3 Ab3 D4 | Eb2 Bb2 Eb3 G3 | Ab2 Eb3 Ab3 C4 | Bb2 F3 Ab3 D4 | Eb2 Bb2 Eb3 G3",
    "Mesures 1 à 8 — Charpente harmonique complète de la célèbre Berceuse en Mi♭ majeur (4 voix)."
  ],
  [
    "Von ewiger Liebe Op. 43 n° 1 — Début sombre (i - iv - iiø7 - V - i)",
    "J. Brahms", "Vier Gesänge Op. 43, n° 1 (Von ewiger Liebe)", "Lied romantique", "Bm",
    "B2 F#3 B3 D4 | E2 B2 E3 G3 | C#3 G3 B3 E4 | F#2 C#3 F#3 A#3 | B2 F#3 B3 D4",
    "Mäßig, mesures 1 à 8 — Introduction et première phrase sombre du lied en Si mineur (4 voix)."
  ],
  [
    "Feldeinsamkeit Op. 86 n° 2 — Pédale contemplative (I - IV6/4 - I - ii - V7 - I)",
    "J. Brahms", "Sechs Lieder Op. 86, n° 2 (Feldeinsamkeit)", "Lied romantique", "F",
    "F2 C3 F3 A3 | F2 D3 F3 Bb3 | F2 C3 F3 A3 | G2 D3 G3 Bb3 | C3 G3 Bb3 E4 | F2 C3 F3 A3",
    "Langsam, mesures 1 à 6 — Harmonie immobile et sereine sur pédale de tonique Fa (4 voix)."
  ],
  [
    "Die Mainacht Op. 43 n° 2 — Emprunt mineur expressif (I - vi - IV - iv - V - I)",
    "J. Brahms", "Vier Gesänge Op. 43, n° 2 (Die Mainacht)", "Lied romantique", "Eb",
    "Eb2 Bb2 Eb3 G3 | C3 G3 C4 Eb4 | Ab2 Eb3 Ab3 C4 | Ab2 Eb3 Ab3 Cb4 | Bb2 F3 Bb3 D4 | Eb2 Bb2 Eb3 G3",
    "Sehr langsam und ausdrucksvoll, mesures 1 à 6 — Couleur typiquement brahmsienne de sous-dominante mineure (iv) en Mi♭ majeur (4 voix)."
  ],

  // --- JOHANNES BRAHMS : CONCERTOS, CHAMBRE & SECTIONS DÉVELOPPANTES / MODULANTES (CLOSES) ---
  [
    "Concerto pour piano n° 1 — Ouverture Maestoso (VI6/i - vii°7/V/i - i - iv - V - i)",
    "J. Brahms", "Concerto pour piano n° 1 en Ré mineur Op. 15", "Romantique", "Dm",
    "D2 Bb2 D3 F3 Bb3 | D2 F2 G#2 B2 D3 | D2 A2 D3 F3 A3 | G2 Bb2 D3 G3 | A2 E3 A3 C#4 | D2 A2 D3 F3",
    "1er mvt (Maestoso), mesures 1 à 10 — Célèbre attaque tragique sur Si♭/Ré (VI6) et septième diminuée sur pédale de Ré (4–5 voix)."
  ],
  [
    "Concerto pour piano n° 2 — Appel du cor (I - IV - V - vi - V7/V - V - I)",
    "J. Brahms", "Concerto pour piano n° 2 en Si♭ majeur Op. 83", "Romantique", "Bb",
    "Bb2 F3 Bb3 D4 | Eb3 G3 Bb3 Eb4 | F2 C3 F3 A3 | G2 D3 G3 Bb3 | C3 G3 Bb3 E4 | F2 C3 F3 A3 | Bb2 F3 Bb3 D4",
    "1er mvt (Allegro non troppo), mesures 1 à 6 — Dialogue noble du cor solo et du piano en Si♭ majeur (4 voix)."
  ],
  [
    "Concerto pour violon — Adagio des bois (I - vi - IV - ii7 - V7 - iii - IV - V7 - I)",
    "J. Brahms", "Concerto pour violon en Ré majeur Op. 77", "Romantique", "F",
    "F2 C3 F3 A3 | D3 A3 D4 F4 | Bb2 F3 Bb3 D4 | G2 D3 F3 Bb3 | C3 G3 Bb3 E4 | A2 E3 A3 C4 | Bb2 F3 Bb3 D4 | C3 G3 Bb3 E4 | F2 C3 F3 A3",
    "2e mvt (Adagio), mesures 1 à 8 — Célèbre choral du hautbois et des vents en Fa majeur (4 voix)."
  ],
  [
    "Quintette pour clarinette — Ambiguïté Ré majeur / Si mineur (III - i - VI - iv - V7 - i)",
    "J. Brahms", "Quintette pour clarinette en Si mineur Op. 115", "Romantique", "Bm",
    "D3 F#3 A3 D4 | B2 F#3 B3 D4 | G2 D3 G3 B3 | E2 B2 E3 G3 | F#2 C#3 E3 A#3 | B2 F#3 B3 D4",
    "1er mvt (Allegro), mesures 1 à 8 — Balancement automnal entre le relatif Ré majeur et la tonique Si mineur (4 voix)."
  ],
  [
    "Sonate pour violoncelle n° 1 — Thème initial (i - VI - iv - V - III - iiø7 - V7 - i)",
    "J. Brahms", "Sonate pour violoncelle n° 1 en Mi mineur Op. 38", "Romantique", "Em",
    "E2 B2 E3 G3 | C3 G3 C4 E4 | A2 E3 A3 C4 | B2 F#3 B3 D#4 | G2 D3 G3 B3 | F#2 C3 E3 A3 | B2 F#3 A3 D#4 | E2 B2 E3 G3",
    "1er mvt (Allegro non troppo), mesures 1 à 8 — Chant grave du violoncelle soutenu par le piano en Mi mineur (4 voix)."
  ],
  [
    "Quintette avec piano Op. 34 — Tension napolitaine (i - bII6 - vii°7/V - i6/4 - V7 - i)",
    "J. Brahms", "Quintette avec piano en Fa mineur Op. 34", "Romantique", "Fm",
    "F2 C3 F3 Ab3 | Bb2 Db3 Gb3 Bb3 | B2 D3 F3 Ab3 | C3 F3 Ab3 C4 | C3 E3 Bb3 C4 | F2 C3 F3 Ab3",
    "1er mvt (Allegro non troppo), mesures 1 à 11 — Exposition dramatique avec sixte napolitaine (Sol♭/Si♭) et septième diminuée de dominante (4 voix)."
  ],
  [
    "Symphonie n° 1 — Développement par médiantes chromatiques (i - VI - iv - bII - V7 - i)",
    "J. Brahms", "Symphonie n° 1 en Do mineur Op. 68", "Romantique", "Cm",
    "C3 G3 C4 Eb4 | Ab2 Eb3 Ab3 C4 | F2 C3 F3 Ab3 | Db2 Ab2 Db3 F3 | G2 F3 B3 D4 | C3 G3 C4 Eb4",
    "1er mvt (Allegro), Développement, mesures 189 à 201 — Descente par tierces majeures/mineures vers la région napolitaine Ré♭ puis retour en Do mineur (4 voix)."
  ],
  [
    "Intermezzo Op. 118 n° 1 — Chromatisme & Sixte allemande (i - V4/2/iv - iv6 - Ger+6 - i6/4 - V7 - I)",
    "J. Brahms", "Six pièces pour piano Op. 118, n° 1", "Romantique", "Am",
    "A2 E3 A3 C4 | G2 E3 A3 C#4 | F2 D3 A3 D4 | F2 D#3 A3 C4 | E2 E3 A3 C4 | E2 D3 G#3 B3 | A2 E3 A3 C#4",
    "Allegro non assai, molto appassionato, mesures 1 à 10 — Descente chromatique passionnée, sixte augmentée allemande et résolution en tierce picarde (La majeur, 4 voix)."
  ],
  [
    "Symphonie n° 3 — Modulation à la médiante majeure (I - vi - ii - V7/III# - III#)",
    "J. Brahms", "Symphonie n° 3 en Fa majeur Op. 90", "Romantique", "F",
    "F2 C3 F3 A3 | D3 A3 D4 F4 | G2 D3 G3 Bb3 | E2 D3 G#3 B3 | A2 E3 A3 C#4",
    "1er mvt (Allegro con brio), Transition, mesures 23 à 36 — Modulation close typiquement brahmsienne de Fa majeur vers la médiante La majeur (4 voix)."
  ],
  [
    "Intermezzo Op. 118 n° 2 — Più lento en Fa♯ mineur (mes. 49–56)",
    "J. Brahms", "Six pièces pour piano Op. 118, n° 2", "Romantique", "F#m",
    "F#2 C#3 F#3 A3 | B2 D3 G3 B3 | C#3 B3 E#4 G#4 | F#2 C#3 F#3 A3 | B2 D3 F#3 B3 | F#2 C#3 F#3 A#3",
    "Section centrale (Più lento), mesures 49 à 56 — Harmonie intime en Fa♯ mineur avec sixte napolitaine (Sol/Si) et cadence plagale majeure finale (4 voix)."
  ],

  // --- FRANZ SCHUBERT : LOT 1 (5/25) ---
  [
    "Symphonie n° 8 « Inachevée » — Thème en Si mineur (i - V6/5 - i - iv - V7 - i)",
    "F. Schubert", "Symphonie n° 8 en Si mineur D. 759", "Romantique", "Bm",
    "B2 F#3 B3 D4 | A#2 F#3 C#4 E4 | B2 F#3 B3 D4 | E2 B2 E3 G3 | F#2 C#3 E3 A#3 | B2 F#3 B3 D4",
    "1er mvt (Allegro moderato), mesures 9 à 16 — Thème mélancolique des bois et des cordes sur l'ostinato initial en Si mineur (4 voix)."
  ],
  [
    "Ave Maria D. 839 — Ouverture (I - V6/5 - I - IV - V7 - I)",
    "F. Schubert", "Ellens Gesang III (Ave Maria) D. 839", "Lied romantique", "Bb",
    "Bb2 F3 Bb3 D4 | A2 F3 C4 Eb4 | Bb2 F3 Bb3 D4 | Eb2 Bb2 Eb3 G3 | F2 C3 Eb3 A3 | Bb2 F3 Bb3 D4",
    "Mesures 1 à 4 — Première phrase lumineuse et stable de l'Ave Maria en Si♭ majeur (4 voix)."
  ],
  [
    "Impromptu Op. 90 n° 3 — Cantilène en Sol♭ majeur (I - IV6/4 - I - ii6/5 - V7 - I)",
    "F. Schubert", "Quatre Impromptus Op. 90, n° 3 D. 899", "Romantique", "Gb",
    "Gb2 Db3 Gb3 Bb3 | Gb2 Cb3 Eb3 Gb3 | Gb2 Db3 Gb3 Bb3 | Cb3 Ab3 Db4 F4 | Db3 Ab3 Cb4 F4 | Gb2 Db3 Gb3 Bb3",
    "Andante molto moderato, mesures 1 à 4 — Grande mélodie soutenue par des arpèges larges en Sol♭ majeur (4 voix)."
  ],
  [
    "Moment musical n° 3 — Danse en Fa mineur (i - V7 - i - VI - iv - V7 - i)",
    "F. Schubert", "Moments musicaux Op. 94, n° 3 D. 780", "Romantique", "Fm",
    "F2 C3 F3 Ab3 | C3 Bb3 C4 E4 | F2 C3 F3 Ab3 | Db3 Ab3 Db4 F4 | Bb2 F3 Bb3 Db4 | C3 Bb3 C4 E4 | F2 C3 F3 Ab3",
    "Allegro moderato, mesures 1 à 6 — Célèbre balancement « Air russe » en Fa mineur (4 voix)."
  ],
  [
    "Der Leiermann — Pédale hypnotique (i5 - ii°/i - i5)",
    "F. Schubert", "Winterreise (Voyage d'hiver) Op. 89, n° 24 D. 911", "Lied romantique", "Am",
    "A2 E3 A3 E4 | A2 E3 B3 F4 | A2 E3 A3 E4 | A2 E3 C4 E4 | A2 E3 A3 E4",
    "Mesures 1 à 8 — Bourdon de quinte à vide La–Mi imitant la vielle à roue sous une harmonie désolée en La mineur (4 voix)."
  ],

  // --- FRANZ SCHUBERT : LOT 2 (10/25) ---
  [
    "Gute Nacht — Marche d'hiver (i - iv6/4 - vii°4/2 - i - iv - V - i)",
    "F. Schubert", "Winterreise (Voyage d'hiver) Op. 89, n° 1 D. 911", "Lied romantique", "Dm",
    "D3 A3 D4 F4 | D3 Bb3 D4 G4 | D3 G3 Bb3 C#4 | D3 A3 D4 F4 | G2 Bb3 D4 G4 | A2 A3 C#4 E4 | D3 F3 A3 D4",
    "Mesures 1 à 8 — Célèbre marche mélancolique en Ré mineur sur pédale initiale de tonique Ré (4 voix)."
  ],
  [
    "Quintette « La Truite » — Thème (I - V6/5 - I - IV - I6/4 - V7 - I)",
    "F. Schubert", "Quintette pour piano en La majeur D. 667", "Romantique", "D",
    "D3 A3 D4 F#4 | C#3 A3 E4 G4 | D3 A3 D4 F#4 | G2 B3 D4 G4 | A2 A3 D4 F#4 | A2 G3 C#4 E4 | D3 F#3 A3 D4",
    "4e mvt (Andantino – Allegretto), mesures 1 à 8 — Première phrase du célèbre thème en Ré majeur (4 voix)."
  ],
  [
    "Sérénade (Ständchen) — Phrase d'ouverture (i - iv - V7 - i - VI - iiø6/5 - V7 - i)",
    "F. Schubert", "Schwanengesang (Le Chant du cygne) D. 957, n° 4", "Lied romantique", "Dm",
    "D3 A3 D4 F4 | G2 Bb3 D4 G4 | A2 G3 C#4 E4 | D3 F3 A3 D4 | Bb2 F3 Bb3 D4 | G2 Bb3 D4 E4 | A2 G3 C#4 E4 | D3 F3 A3 D4",
    "Mesures 5 à 12 — Célèbre sérénade en Ré mineur avec descente expressive par la sous-médiante Si♭ (4 voix)."
  ],
  [
    "Impromptu Op. 142 n° 2 — Ouverture en 3/4 (I - IV6/4 - I - ii6/5 - V7 - I)",
    "F. Schubert", "Quatre Impromptus Op. 142, n° 2 D. 935", "Romantique", "Ab",
    "Ab2 Eb3 Ab3 C4 | Ab2 F3 Ab3 Db4 | Ab2 Eb3 Ab3 C4 | Db3 F3 Bb3 Db4 | Eb2 Eb3 G3 Db4 | Ab2 Eb3 Ab3 C4",
    "Allegretto, mesures 1 à 8 — Thème choral doux et régulier en La♭ majeur (4 voix)."
  ],
  [
    "Sonate D. 960 — Modulation vers bVI (I - V7 - I - bVI)",
    "F. Schubert", "Sonate en Si♭ majeur D. 960", "Romantique", "Bb",
    "Bb2 F3 Bb3 D4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 D4 | Gb2 Db3 Gb3 Bb3 | Db3 Cb3 F3 Ab3 | Gb2 Db3 Gb3 Bb3",
    "1er mvt (Molto moderato), mesures 1 à 20 — Célèbre glissement schubertien vers la sous-médiante bémol Sol♭ majeur (4 voix)."
  ],

  // --- FRANZ SCHUBERT : LOT 3 (15/25) ---
  [
    "Erlkönig (Le Roi des aulnes) — Tension dramatique (i - V6/5 - i - bII6 - V - i)",
    "F. Schubert", "Erlkönig Op. 1 D. 328", "Lied romantique", "Gm",
    "G2 D3 Bb3 D4 | F#2 C3 A3 D4 | G2 D3 Bb3 D4 | C3 Ab3 Eb4 Ab4 | D3 F#3 A3 D4 | G2 D3 Bb3 D4",
    "Mesures 1 à 15 — Charpente dramatique en Sol mineur avec sixte napolitaine (La♭/Do) et retour tendu sur la dominante (4 voix)."
  ],
  [
    "Heidenröslein — Strophe populaire (I - IV - V7 - I)",
    "F. Schubert", "Heidenröslein Op. 3 n° 3 D. 257", "Lied romantique", "G",
    "G2 D3 G3 B3 | C3 G3 C4 E4 | D3 F#3 C4 D4 | G2 D3 G3 B3",
    "Mesures 1 à 6 — Ouverture limpide et lumineuse de la célèbre strophe populaire en Sol majeur (4 voix)."
  ],
  [
    "Du bist die Ruh — Contemplation (I - IV6/4 - I - ii6/5 - V7 - I)",
    "F. Schubert", "Du bist die Ruh Op. 59 n° 3 D. 776", "Lied romantique", "Eb",
    "Eb2 Bb2 Eb3 G3 | Eb2 C3 Eb3 Ab3 | Eb2 Bb2 Eb3 G3 | Ab2 F3 C4 Eb4 | Bb2 Ab3 Bb3 D4 | Eb2 Bb2 Eb3 G3",
    "Mesures 1 à 8 — Balancement apaisé sur pédale de tonique Mi♭ suivi d'une cadence parfaite retenue (4 voix)."
  ],
  [
    "Symphonie n° 9 « La Grande » — Appel des cors (I - V - vi - IV - V7 - I)",
    "F. Schubert", "Symphonie n° 9 en Do majeur D. 944", "Romantique", "C",
    "C3 G3 C4 E4 | G2 D3 G3 B3 | A2 E3 A3 C4 | F2 C3 F3 A3 | G2 F3 B3 D4 | C3 G3 C4 E4",
    "1er mvt (Andante), mesures 1 à 8 — Charpente solennelle de l'introduction des cors en Do majeur (4 voix)."
  ],
  [
    "Fantaisie en Fa mineur — Thème initial (i - V6/5 - i - iv6 - i6/4 - V7 - i)",
    "F. Schubert", "Fantaisie à quatre mains en Fa mineur Op. 103 D. 940", "Romantique", "Fm",
    "F2 C3 F3 Ab3 | E2 G3 Bb3 C4 | F2 C3 F3 Ab3 | Db3 Bb3 F4 Ab4 | C3 F3 Ab3 C4 | C3 E3 Bb3 C4 | F2 C3 F3 Ab3",
    "Allegro molto moderato, mesures 1 à 12 — Thème mélancolique célèbre en Fa mineur avec conduite des voix resserrée (4 voix)."
  ],

  // --- FRANZ SCHUBERT : LOT 4 (20/25) ---
  [
    "Die Forelle (La Truite) — Strophe lumineuse (I - V6/5 - I - IV - V7 - I)",
    "F. Schubert", "Die Forelle Op. 32 D. 550", "Lied romantique", "Db",
    "Db3 Ab3 Db4 F4 | C3 Ab3 Eb4 Gb4 | Db3 Ab3 Db4 F4 | Gb2 Db3 Gb3 Bb3 | Ab2 Gb3 C4 Eb4 | Db3 Ab3 Db4 F4",
    "Mesures 7 à 14 — Charpente lumineuse et limpide de la première strophe en Ré♭ majeur (4 voix)."
  ],
  [
    "Der Tod und das Mädchen — Choral de la Mort (i - iv6/4 - i - V7 - i)",
    "F. Schubert", "Der Tod und das Mädchen Op. 7 n° 3 D. 531", "Lied romantique", "Dm",
    "D3 A3 D4 F4 | D3 Bb3 D4 G4 | D3 A3 D4 F4 | A2 G3 C#4 E4 | D3 F3 A3 D4",
    "Mesures 1 à 8 — Célèbre choral lent et solennel en Ré mineur sur pédale initiale de tonique (4 voix)."
  ],
  [
    "Impromptu Op. 90 n° 2 — Élan en Mi♭ majeur (I - V7 - I - vi - ii6/5 - V7 - I)",
    "F. Schubert", "Quatre Impromptus Op. 90, n° 2 D. 899", "Romantique", "Eb",
    "Eb3 Bb3 Eb4 G4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4 | C3 G3 C4 Eb4 | Ab2 F3 C4 Eb4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "Allegro, mesures 1 à 8 — Charpente harmonique de l'ouverture brillante en triolets en Mi♭ majeur (4 voix)."
  ],
  [
    "Impromptu Op. 90 n° 4 — Ombres mineur / majeur (i - iv - V7 - i - bVI - V7 - I)",
    "F. Schubert", "Quatre Impromptus Op. 90, n° 4 D. 899", "Romantique", "Ab",
    "Ab2 Eb3 Ab3 Cb4 | Db3 Fb3 Ab3 Db4 | Eb2 Db3 G3 Bb3 | Ab2 Eb3 Ab3 Cb4 | Fb2 Cb3 Fb3 Ab3 | Eb2 Db3 G3 Bb3 | Ab2 Eb3 Ab3 C4",
    "Allegretto, mesures 1 à 14 — Célèbre glissement schubertien du mode mineur (La♭ mineur) vers la lumière majeure (La♭ majeur) (4 voix)."
  ],
  [
    "Sonate « Arpeggione » — Thème initial (i - iv - V7 - i - VI - iiø6/5 - V7 - i)",
    "F. Schubert", "Sonate « Arpeggione » en La mineur D. 821", "Romantique", "Am",
    "A2 E3 A3 C4 | D3 F3 A3 D4 | E2 D3 G#3 B3 | A2 E3 A3 C4 | F2 C3 F3 A3 | D3 F3 A3 B3 | E2 D3 G#3 B3 | A2 E3 A3 C4",
    "1er mvt (Allegro moderato), mesures 1 à 9 — Cantilène élégiaque d'ouverture en La mineur avec passage par la sous-médiante Fa (4 voix)."
  ],

  // --- FRANZ SCHUBERT : LOT 5 (25/25 — PROGRESSIONS CHROMATIQUES & MODULANTES) ---
  [
    "Gretchen am Spinnrade — Tension chromatique (i - V4/2 - i6 - vii°7/V - i6/4 - V7 - i)",
    "F. Schubert", "Gretchen am Spinnrade Op. 2 D. 118", "Lied romantique", "Dm",
    "D3 A3 D4 F4 | G2 C#3 E3 A3 | F2 A3 D4 F4 | G#2 F3 B3 D4 | A2 A3 D4 F4 | A2 G3 C#4 E4 | D3 F3 A3 D4",
    "Mesures 1 à 14 — Fièvre chromatique sur l'ostinato du rouet en Ré mineur, avec septième diminuée secondaire vers la dominante (4 voix)."
  ],
  [
    "Quintette à deux violoncelles — Septième diminuée sur pédale (I - vii°7/I - I6/4 - V7 - I)",
    "F. Schubert", "Quintette à deux violoncelles en Do majeur D. 956", "Romantique", "C",
    "C3 G3 C4 E4 | C3 F#3 A3 Eb4 | C3 G3 C4 E4 | G2 F3 B3 D4 | C3 G3 C4 E4",
    "1er mvt (Allegro ma non troppo), mesures 1 à 10 — Célèbre accord de septième diminuée de passage posé sur la pédale grave de Do (4 voix)."
  ],
  [
    "Wanderer-Fantasie — Glissement vers la médiante chromatique (I - V7 - bIII - V7/bIII - bIII)",
    "F. Schubert", "Wanderer-Fantasie en Do majeur Op. 15 D. 760", "Romantique", "C",
    "C3 G3 C4 E4 | G2 F3 B3 D4 | Eb3 Bb3 Eb4 G4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "1er mvt (Allegro con fuoco ma non troppo), transition modulante — Glissement direct schubertien de Do majeur vers Mi♭ majeur (bIII, 4 voix)."
  ],
  [
    "Moment musical n° 6 — Sixte allemande expressive (I - bVI6 - Ger+6 - I6/4 - V7 - I)",
    "F. Schubert", "Moments musicaux Op. 94, n° 6 D. 780", "Romantique", "Ab",
    "Ab2 Eb3 Ab3 C4 | Ab2 Fb3 Ab3 Cb4 | Fb2 Cb3 D3 Ab3 | Eb2 Eb3 Ab3 C4 | Eb2 Db3 G3 Bb3 | Ab2 Eb3 Ab3 C4",
    "Allegretto, mesures 1 à 16 — Plainte chromatique en La♭ majeur passant par l'emprunt mineur bVI6 et une sixte augmentée allemande (4 voix)."
  ],
  [
    "Sonate D. 959 — Andantino, tension napolitaine (i - bII6 - vii°7/V - i6/4 - V7 - i)",
    "F. Schubert", "Sonate en La majeur D. 959", "Romantique", "F#m",
    "F#2 C#3 F#3 A3 | B2 D3 G3 B3 | B#2 D#3 F#3 A3 | C#3 F#3 A3 C#4 | C#3 B3 E#4 G#4 | F#2 C#3 F#3 A3",
    "2e mvt (Andantino), section centrale dramatique — Montée chromatique en Fa♯ mineur via la sixte napolitaine (Sol/Si) et la septième diminuée de dominante (4 voix)."
  ],

  // --- ROBERT SCHUMANN : LOT 1 (5/25 — INSTABLES, MODULANTES & DÉVELOPPANTES) ---
  [
    "Im wunderschönen Monat Mai — Ambiguïté F♯m / A (iv7 - V7/III - III - iiø6/5 - V7)",
    "R. Schumann", "Dichterliebe Op. 48, n° 1", "Lied romantique", "F#m",
    "B2 D3 F#3 A3 | E2 B2 D3 G#3 | A2 E3 A3 C#4 | B2 D3 E#3 G#3 | C#3 B3 E#4 G#4",
    "Mesures 1 à 8 — Célèbre suspension tonale schumannienne hésitant entre Fa♯ mineur et La majeur, s'achevant en demi-cadence sur Do♯7 sans résolution (4 voix)."
  ],
  [
    "Ich grolle nicht — Pédale de Do & emprunt en La mineur (I - V6/5/vi - vi - V4/2/IV - IV6 - V7 - I)",
    "R. Schumann", "Dichterliebe Op. 48, n° 7", "Lied romantique", "C",
    "C3 G3 C4 E4 | G#2 E3 B3 C4 | A2 E3 A3 C4 | Bb2 E3 G3 C4 | A2 F3 A3 C4 | G2 F3 B3 D4 | C3 G3 C4 E4",
    "Mesures 1 à 12 — Célèbre tenue du Do (note commune / pédale intérieure ou supérieure) pendant l'emprunt en La mineur et la descente chromatique vers Fa majeur et la cadence en Do majeur (4 voix)."
  ],
  [
    "Kreisleriana n° 1 — Ouverture agitée (i - vii°7/V - V6/5 - i6 - bII6 - V7 - i)",
    "R. Schumann", "Kreisleriana Op. 16, n° 1", "Romantique", "Dm",
    "D3 A3 D4 F4 | G#2 F3 B3 D4 | C#3 A3 E4 G4 | F2 A3 D4 F4 | G2 Bb3 Eb4 G4 | A2 G3 C#4 E4 | D3 F3 A3 D4",
    "Äußerst bewegt, mesures 1 à 8 — Élan fiévreux en Ré mineur traversé par la septième diminuée de dominante et la sixte napolitaine (Mi♭/Sol, 4 voix)."
  ],
  [
    "Fantaisie Op. 17 — Ouverture suspendue sur V (ii6/5/V - V9 - V7/IV - IV6 - i6/4 - V7 - I)",
    "R. Schumann", "Fantaisie en Do majeur Op. 17", "Romantique", "C",
    "G2 F3 A3 D4 | G2 F3 A3 B3 | G2 E3 Bb3 C4 | A2 F3 C4 F4 | G2 G3 C4 E4 | G2 F3 B3 D4 | C3 G3 C4 E4",
    "1er mvt (Durchaus phantastisch und leidenschaftlich vorzutragen), mesures 1 à 14 — Célèbre début instable sur pédale de dominante Sol avant la résolution en Do majeur (4 voix)."
  ],
  [
    "Des pays et des hommes étrangers — Emprunt expressif (I - IV6 - vii°7/vi - vi - ii6/5 - V7 - I)",
    "R. Schumann", "Scènes d'enfants (Kinderszenen) Op. 15, n° 1", "Romantique", "G",
    "G2 D3 G3 B3 | E2 G3 C4 E4 | D#2 F#3 A3 C4 | E2 G3 B3 E4 | C3 G3 A3 E4 | D3 F#3 C4 D4 | G2 D3 G3 B3",
    "Mesures 1 à 8 — Cantilène en Sol majeur colorée par la sensible secondaire Ré♯ menant vers le relatif Mi mineur (4 voix)."
  ],

  // --- ROBERT SCHUMANN : LOT 2 (10/25 — INSTABLES, MODULANTES & DÉVELOPPANTES) ---
  [
    "Carnaval Op. 9 — Préambule chromatique (I - vii°7/ii - ii6 - V7/V - V7 - I)",
    "R. Schumann", "Carnaval Op. 9", "Romantique", "Ab",
    "Ab2 Eb3 Ab3 C4 | A2 Eb3 Gb3 C4 | Db3 F3 Bb3 Db4 | Bb2 F3 Ab3 D4 | Eb2 Db3 G3 Bb3 | Ab2 Eb3 Ab3 C4",
    "Préambule (Quasi maestoso), mesures 1 à 12 — Ouverture fière en La♭ majeur tendue par des septièmes diminuées et dominantes secondaires (4 voix)."
  ],
  [
    "Papillons Op. 2 n° 1 — Modulation vers la médiante (I - V7/vi - vi - V7/III - III)",
    "R. Schumann", "Papillons Op. 2, n° 1", "Romantique", "D",
    "D3 A3 D4 F#4 | A#2 F#3 C#4 E4 | B2 F#3 B3 D4 | C#3 G#3 B3 E#4 | F#3 A#3 C#4 F#4",
    "Mesures 1 à 8 — Valse capricieuse glissant de Ré majeur vers Si mineur puis la médiante chromatique Fa♯ majeur (4 voix)."
  ],
  [
    "Träumerei (Rêverie) — Glissement chromatique (I - ii6 - V7/ii - ii - V7 - I)",
    "R. Schumann", "Scènes d'enfants (Kinderszenen) Op. 15, n° 7", "Romantique", "F",
    "F2 C3 F3 A3 | Bb2 D3 G3 Bb3 | B2 D3 F3 G#3 | C3 E3 A3 C4 | C3 Bb3 E4 G4 | F2 C3 F3 A3",
    "Mesures 1 à 8 — Lyrisme rêveur en Fa majeur traversé par la septième diminuée ascendante vers la dominante (4 voix)."
  ],
  [
    "Novelette Op. 21 n° 1 — Marche par tierces (I - bVI - bIII - V7 - I)",
    "R. Schumann", "Noveletten Op. 21, n° 1", "Romantique", "F",
    "F2 C3 F3 A3 | Db3 Ab3 Db4 F4 | Ab2 Eb3 Ab3 C4 | C3 Bb3 E4 G4 | F2 C3 F3 A3",
    "Markiert und kräftig, mesures 1 à 12 — Enchaînement audacieux de médiantes chromatiques descendant par tierces majeures (Fa → Ré♭ → La♭ → Do7 → Fa, 4 voix)."
  ],
  [
    "Études symphoniques — Thème chromatique (i - iv6 - vii°7/V - i6/4 - V7 - i)",
    "R. Schumann", "Études symphoniques Op. 13", "Romantique", "C#m",
    "C#3 G#3 C#4 E4 | A2 F#3 C#4 F#4 | G#2 E#3 B3 D4 | G#2 G#3 C#4 E4 | G#2 F#3 B#3 D#4 | C#3 G#3 C#4 E4",
    "Thème (Andante), mesures 1 à 8 — Thème solennel et chromatique en Do♯ mineur avec septième diminuée secondaire sur la sensible de dominante (4 voix)."
  ],

  // --- ROBERT SCHUMANN : LOT 3 (15/25 — INSTABLES, MODULANTES & DÉVELOPPANTES) ---
  [
    "Quintette avec piano Op. 44 — Marche, cluster sur pédale de Do (i - vii°7/i - iiø4/2/i - i6/4 - V7 - i)",
    "R. Schumann", "Quintette avec piano en Mi♭ majeur Op. 44", "Romantique", "Cm",
    "C3 G3 C4 Eb4 | C3 F#3 B3 D4 | C3 F3 Ab3 D4 | C3 G3 C4 Eb4 | G2 F3 B3 D4 | C3 G3 C4 Eb4",
    "2e mvt (In modo d'una marcia – Un poco largamente), mesures 1 à 8 — Célèbre marche funèbre en Do mineur où la pédale de tonique Do frottée aux harmonies de septième et de sensible produit une couleur de cluster dramatique (4 voix)."
  ],
  [
    "Aufschwung (Élan) — Tension chromatique (i - bII6 - vii°7/V - i6/4 - V7 - i)",
    "R. Schumann", "Fantasiestücke Op. 12, n° 2", "Romantique", "Fm",
    "F2 C3 F3 Ab3 | Bb2 Db3 Gb3 Bb3 | B2 D3 F3 Ab3 | C3 F3 Ab3 C4 | C3 Bb3 E4 G4 | F2 C3 F3 Ab3",
    "Sehr rasch, mesures 1 à 12 — Élan passionné en Fa mineur traversé par la sixte napolitaine (Sol♭/Si♭) et la septième diminuée de dominante (4 voix)."
  ],
  [
    "In der Nacht — Glissement nocturne (i - V4/2/iv - iv6 - Ger+6 - i6/4 - V7 - i)",
    "R. Schumann", "Fantasiestücke Op. 12, n° 5", "Romantique", "Fm",
    "F2 C3 F3 Ab3 | Eb2 C3 F3 A3 | Db3 Bb3 F4 Ab4 | Db3 B3 F4 Ab4 | C3 F3 Ab3 C4 | C3 Bb3 E4 G4 | F2 C3 F3 Ab3",
    "Mit Leidenschaft, mesures 1 à 12 — Agitation chromatique nocturne en Fa mineur avec sixte augmentée allemande (Ré♭–Si♮–Fa–La♭) avant la cadence (4 voix)."
  ],
  [
    "Concerto pour piano Op. 54 — Ouverture (i - iv6 - V6/5/III - III - V7 - i)",
    "R. Schumann", "Concerto pour piano en La mineur Op. 54", "Romantique", "Am",
    "A2 E3 A3 C4 | F2 D3 A3 D4 | B2 G3 D4 F4 | C3 G3 C4 E4 | E2 D3 G#3 B3 | A2 E3 A3 C4",
    "1er mvt (Allegro affettuoso), mesures 1 à 10 — Attaque dramatique en La mineur ouvrant brièvement vers le relatif Do majeur avant le retour à la tonique (4 voix)."
  ],
  [
    "Vogel als Prophet (L'Oiseau prophète) — Ambiguïté harmonique (i - vii°7/V - V4/2 - i6 - iv - V7 - i)",
    "R. Schumann", "Waldszenen Op. 82, n° 7", "Romantique", "Gm",
    "G2 D3 Bb3 D4 | C#3 G3 Bb3 E4 | C3 F#3 A3 D4 | Bb2 D3 G3 Bb3 | C3 G3 C4 Eb4 | D3 F#3 C4 D4 | G2 D3 Bb3 D4",
    "Langsam, sehr zart, mesures 1 à 8 — Couleur étrange et instable en Sol mineur avec broderies chromatiques et septième diminuée ascendante (4 voix)."
  ],

  // --- ROBERT SCHUMANN : LOT 4 (20/25 — INSTABLES, MODULANTES & DÉVELOPPANTES) ---
  [
    "Warum? (Pourquoi ?) — Suspension interrogative (I - V6/5/IV - IV - vii°7/V - V7/V - V7)",
    "R. Schumann", "Fantasiestücke Op. 12, n° 3", "Romantique", "Db",
    "Db3 Ab3 Db4 F4 | F2 Eb3 Ab3 Cb4 | Gb2 Db3 Gb3 Bb3 | G2 Db3 F3 Bb3 | Ab2 Gb3 C4 Eb4 | Ab2 Eb3 Gb3 C4",
    "Langsam und zart, mesures 1 à 8 — Phrase suspendue et interrogative en Ré♭ majeur, glissant par chromatisme jusqu'à la demi-cadence sur La♭7 (4 voix)."
  ],
  [
    "Des Abends (Le Soir) — Glissement chromatique (I - vii°7/ii - ii7 - V7/V - V7 - I)",
    "R. Schumann", "Fantasiestücke Op. 12, n° 1", "Romantique", "Db",
    "Db3 Ab3 Db4 F4 | D3 Ab3 Cb4 F4 | Eb3 Bb3 Db4 Gb4 | G2 Db3 F3 Bb3 | Ab2 Gb3 C4 Eb4 | Db3 Ab3 Db4 F4",
    "Sehr innig zu spielen, mesures 1 à 8 — Balancement intime en Ré♭ majeur traversé par des appogiatures et septièmes diminuées chromatiques (4 voix)."
  ],
  [
    "Eusebius — Flottement tonal initial (ii7 - V7 - iii - vi - V7/V - V7 - I)",
    "R. Schumann", "Carnaval Op. 9, n° 5", "Romantique", "Eb",
    "F2 Eb3 Ab3 C4 | Bb2 Ab3 D4 F4 | G2 D3 G3 Bb3 | C3 G3 C4 Eb4 | F2 Eb3 A3 C4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "Adagio, mesures 1 à 8 — Rêverie évitant la tonique Mi♭ au départ avant de glisser par le relatif mineur et la dominante secondaire (4 voix)."
  ],
  [
    "Aus meinen Tränen sprießen — Suspension en La majeur (I - V6/5/vi - vi - ii6/5 - V7)",
    "R. Schumann", "Dichterliebe Op. 48, n° 2", "Lied romantique", "A",
    "A2 E3 A3 C#4 | E#2 C#3 G#3 B3 | F#2 C#3 F#3 A3 | D3 F#3 A3 B3 | E2 D3 G#3 B3",
    "Nicht schnell, mesures 1 à 8 — Courte phrase suspendue en La majeur s'achevant en question ouverte sur la dominante Mi7 (4 voix)."
  ],
  [
    "Sonate n° 2 Op. 22 — Tension napolitaine (i - bII6 - vii°7/V - i6/4 - V7 - i)",
    "R. Schumann", "Sonate pour piano n° 2 en Sol mineur Op. 22", "Romantique", "Gm",
    "G2 D3 Bb3 D4 | C3 Ab3 Eb4 Ab4 | C#3 G3 Bb3 E4 | D3 G3 Bb3 D4 | D3 F#3 C4 D4 | G2 D3 Bb3 D4",
    "1er mvt (So rasch wie möglich), mesures 1 à 12 — Élan impétueux en Sol mineur avec sixte napolitaine (La♭/Do) et septième diminuée vers la dominante (4 voix)."
  ],

  // --- ROBERT SCHUMANN : LOT 5 (25/25 — INSTABLES, MODULANTES & DÉVELOPPANTES) ---
  [
    "Mondnacht — Suspension éthérée sur la dominante (V9 - V7 - I - V6/5/IV - IV - V7 - I)",
    "R. Schumann", "Liederkreis Op. 39, n° 5 (Mondnacht)", "Lied romantique", "E",
    "B2 F#3 A3 C#4 | B2 F#3 A3 D#4 | E2 B2 E3 G#3 | G#2 D3 F#3 B3 | A2 E3 A3 C#4 | B2 F#3 A3 D#4 | E2 B2 E3 G#3",
    "Zart, heimlich, mesures 1 à 10 — Célèbre flottement lunaire débutant sur la neuvième de dominante (Si9) avant de se poser en Mi majeur (4 voix)."
  ],
  [
    "In der Fremde — Glissement mélancolique (i - VI - bII6 - vii°7/V - i6/4 - V7 - i)",
    "R. Schumann", "Liederkreis Op. 39, n° 1 (In der Fremde)", "Lied romantique", "F#m",
    "F#2 C#3 F#3 A3 | D3 A3 D4 F#4 | B2 D3 G3 B3 | B#2 D#3 F#3 A3 | C#3 F#3 A3 C#4 | C#3 B3 E#4 G#4 | F#2 C#3 F#3 A3",
    "Nicht schnell, mesures 1 à 8 — Plainte chromatique en Fa♯ mineur passant par la sixte napolitaine (Sol/Si) et la septième diminuée de dominante (4 voix)."
  ],
  [
    "Der Dichter spricht — Méditation chromatique (I - vii°7/ii - ii6 - V7/V - V7 - I)",
    "R. Schumann", "Scènes d'enfants (Kinderszenen) Op. 15, n° 13", "Romantique", "G",
    "G2 D3 G3 B3 | G#2 D3 F3 B3 | C3 E3 A3 C4 | A2 G3 C#4 E4 | D3 F#3 C4 D4 | G2 D3 G3 B3",
    "Mesures 1 à 8 — Récitatif intérieur en Sol majeur teinté de chromatismes et de septièmes diminuées expressives (4 voix)."
  ],
  [
    "Kreisleriana n° 2 — Modulation vers le relatif (I - V6/5/vi - vi - ii6/5 - V7 - I)",
    "R. Schumann", "Kreisleriana Op. 16, n° 2", "Romantique", "Bb",
    "Bb2 F3 Bb3 D4 | F#2 D3 A3 C4 | G2 D3 G3 Bb3 | Eb3 G3 Bb3 C4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 D4",
    "Sehr innig und nicht zu rasch, mesures 1 à 8 — Cantilène expressive en Si♭ majeur glissant brièvement vers le relatif Sol mineur (4 voix)."
  ],
  [
    "Am leuchtenden Sommermorgen — Sixte allemande d'ouverture (Ger+6 - V7/IV - IV - ii6/5 - V7 - I)",
    "R. Schumann", "Dichterliebe Op. 48, n° 12", "Lied romantique", "Bb",
    "Gb2 Db3 E3 Bb3 | F2 Eb3 A3 C4 | Eb3 G3 Bb3 Eb4 | Eb3 G3 Bb3 C4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 D4",
    "Ziemlich langsam, mesures 1 à 8 — Célèbre ouverture instable sur une couleur de sixte augmentée (Sol♭7 enharmonique) se résolvant vers Si♭ majeur (4 voix)."
  ],

  // --- LUDWIG VAN BEETHOVEN : LOT 1 (5/25 — TOURNURES TYPIQUES & CHROMATIQUES) ---
  [
    "Sonate « Clair de lune » — Basse lamento & Napolitaine (i - i4/2 - VI - bII6 - V7 - i)",
    "L. v. Beethoven", "Sonate n° 14 Op. 27 n° 2 « Clair de lune »", "Classique / Pré-romantique", "C#m",
    "C#3 G#3 C#4 E4 | B2 G#3 C#4 E4 | A2 E3 A3 C#4 | F#2 A3 D4 F#4 | G#2 F#3 B#3 D#4 | C#3 G#3 C#4 E4",
    "1er mvt (Adagio sostenuto), mesures 1 à 5 — Descente chromatique / lamento à la basse (Do♯–Si–La–Fa♯) culminant sur la sixte napolitaine Ré/Fa♯ avant la cadence en Do♯ mineur (4 voix)."
  ],
  [
    "Sonate « Pathétique » — Introduction Grave (i - vii°7/i - i6 - bII6 - Ger+6 - V7 - i)",
    "L. v. Beethoven", "Sonate n° 8 Op. 13 « Pathétique »", "Classique / Pré-romantique", "Cm",
    "C3 G3 C4 Eb4 | C3 F#3 A3 Eb4 | Eb3 G3 C4 Eb4 | F2 Ab3 Db4 F4 | Ab2 F#3 C4 Eb4 | G2 F3 B3 D4 | C3 G3 C4 Eb4",
    "1er mvt (Grave), mesures 1 à 4 — Accords d'ouverture tragiques sur pédale de Do avec septième diminuée, sixte napolitaine et sixte augmentée allemande (4 voix)."
  ],
  [
    "Sonate « Waldstein » — Modulation vers la médiante majeure (I - V6/5/IV - bVII - V7/III# - III#)",
    "L. v. Beethoven", "Sonate n° 21 Op. 53 « Waldstein »", "Classique / Pré-romantique", "C",
    "C3 G3 C4 E4 | C3 E3 Bb3 C4 | Bb2 F3 Bb3 D4 | B2 A3 D#4 F#4 | E3 G#3 B3 E4",
    "1er mvt (Allegro con brio), mesures 1 à 35 (charpente) — Progression beethovénienne emblématique glissant de Do majeur vers la médiante majeure Mi (III#, 4 voix)."
  ],
  [
    "Sonate « Appassionata » — Ombre napolitaine (i - bII - vii°7/V - i6/4 - V7 - i)",
    "L. v. Beethoven", "Sonate n° 23 Op. 57 « Appassionata »", "Classique / Pré-romantique", "Fm",
    "F2 C3 F3 Ab3 | Gb2 Db3 Gb3 Bb3 | B2 D3 F3 Ab3 | C3 F3 Ab3 C4 | C3 Bb3 E4 G4 | F2 C3 F3 Ab3",
    "1er mvt (Allegro assai), mesures 1 à 12 — Célèbre glissement tragique vers le degré napolitain Sol♭ (bII) en Fa mineur avant la résolution dramatique (4 voix)."
  ],
  [
    "Sonate « Tempête » — Ouverture suspendue sur V6 (V6 - i - iv6 - vii°7/V - i6/4 - V7 - i)",
    "L. v. Beethoven", "Sonate n° 17 Op. 31 n° 2 « La Tempête »", "Classique / Pré-romantique", "Dm",
    "C#3 A3 E4 A4 | D3 A3 D4 F4 | Bb2 G3 D4 G4 | G#2 F3 B3 D4 | A2 A3 D4 F4 | A2 G3 C#4 E4 | D3 F3 A3 D4",
    "1er mvt (Largo – Allegro), mesures 1 à 8 — Début instable sur la dominante en premier renversement (La/Do♯) ouvrant l'espace dramatique de Ré mineur (4 voix)."
  ],

  // --- LUDWIG VAN BEETHOVEN : LOT 2 (10/25 — SYMPHONIES & DERNIÈRES SONATES) ---
  [
    "Symphonie n° 5 — Tension dramatique & Napolitaine (i - iv - V7 - i - bII6 - vii°7/V - V)",
    "L. v. Beethoven", "Symphonie n° 5 en Do mineur Op. 67", "Classique / Pré-romantique", "Cm",
    "C3 G3 C4 Eb4 | F2 Ab3 C4 F4 | G2 F3 B3 D4 | C3 G3 C4 Eb4 | F2 Ab3 Db4 F4 | F#2 A3 C4 Eb4 | G2 G3 B3 D4",
    "1er mvt (Allegro con brio), mesures 1 à 24 (charpente) — Élan tragique en Do mineur culminant sur la sixte napolitaine (Ré♭/Fa) et la septième diminuée vers la dominante (4 voix)."
  ],
  [
    "Symphonie n° 7 — Allegretto, marche sombre (i - V6/4 - i - V7 - i - iv - i6/4 - V7 - i)",
    "L. v. Beethoven", "Symphonie n° 7 en La majeur Op. 92", "Classique / Pré-romantique", "Am",
    "A2 E3 A3 C4 | B2 E3 G#3 D4 | C3 E3 A3 E4 | E2 D3 G#3 B3 | A2 E3 A3 C4 | D3 F3 A3 D4 | E2 E3 A3 C4 | E2 D3 G#3 B3 | A2 E3 A3 C4",
    "2e mvt (Allegretto), mesures 3 à 10 — Célèbre marche obstinée en La mineur avec balancement sur la dominante et cadence resserrée (4 voix)."
  ],
  [
    "Symphonie n° 9 — Adagio molto e cantabile (I - V6 - vi - V7/vi - vi - IV - V7 - I)",
    "L. v. Beethoven", "Symphonie n° 9 en Ré mineur Op. 125", "Classique / Pré-romantique", "Bb",
    "Bb2 F3 Bb3 D4 | A2 F3 C4 Eb4 | G2 D3 G3 Bb3 | F#2 D3 A3 C4 | G2 D3 G3 Bb3 | Eb3 G3 Bb3 Eb4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 D4",
    "3e mvt (Adagio molto e cantabile), mesures 3 à 10 — Grande cantilène recueillie en Si♭ majeur avec inflexion expressive vers Sol mineur (4 voix)."
  ],
  [
    "Sonate Op. 109 — Thème Andante molto cantabile (I - V6 - vi - iii - IV - ii6/5 - V7 - I)",
    "L. v. Beethoven", "Sonate n° 30 en Mi majeur Op. 109", "Classique / Pré-romantique", "E",
    "E2 B2 E3 G#3 | D#2 B2 F#3 B3 | C#3 G#3 C#4 E4 | G#2 B2 E3 G#3 | A2 E3 A3 C#4 | A2 F#3 C#4 E4 | B2 A3 D#4 F#4 | E2 B2 E3 G#3",
    "3e mvt (Andante molto cantabile ed espressivo), mesures 1 à 8 — Thème choral épuré en Mi majeur descendant par degrés conjoints à la basse (4 voix)."
  ],
  [
    "Sonate Op. 111 — Introduction Maestoso (i - vii°7/V - i6/4 - vii°7/iv - iv6 - Ger+6 - V7 - i)",
    "L. v. Beethoven", "Sonate n° 32 en Do mineur Op. 111", "Classique / Pré-romantique", "Cm",
    "C3 G3 C4 Eb4 | F#2 A3 C4 Eb4 | G2 G3 C4 Eb4 | E2 G3 Bb3 Db4 | Ab2 F3 C4 F4 | Ab2 F#3 C4 Eb4 | G2 F3 B3 D4 | C3 G3 C4 Eb4",
    "1er mvt (Maestoso), mesures 1 à 5 — Ouverture monumentale en Do mineur enchaînant des septièmes diminuées dramatiques et une sixte augmentée allemande (4 voix)."
  ],

  // --- LUDWIG VAN BEETHOVEN : LOT 3 (15/25 — SYMPHONIES, CONCERTOS & QUATUORS) ---
  [
    "Symphonie n° 3 « Héroïque » — Tension sur dominante (I - bVII - vii°7/V - V7 - I)",
    "L. v. Beethoven", "Symphonie n° 3 en Mi♭ majeur Op. 55", "Classique / Pré-romantique", "Eb",
    "Eb3 Bb3 Eb4 G4 | Db3 Ab3 Db4 F4 | A2 Eb3 Gb3 C4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "1er mvt (Allegro con brio), développement — Charpente dramatique en Mi♭ majeur mêlant degré bVII et septième diminuée vers la dominante (4 voix)."
  ],
  [
    "Symphonie n° 6 « Pastorale » — Ouverture sur pédale (I - IV6/4 - I - V4/2 - I6 - IV - V7 - I)",
    "L. v. Beethoven", "Symphonie n° 6 en Fa majeur Op. 68", "Classique / Pré-romantique", "F",
    "F2 C3 F3 A3 | F2 D3 F3 Bb3 | F2 C3 F3 A3 | Bb2 G3 C4 E4 | A2 F3 C4 F4 | Bb2 F3 Bb3 D4 | C3 Bb3 E4 G4 | F2 C3 F3 A3",
    "1er mvt (Allegro ma non troppo), mesures 1 à 12 — Harmonie pastorale et lumineuse sur pédale initiale de Fa (4 voix)."
  ],
  [
    "Sonate « Les Adieux » Op. 81a — Lebewohl (I - V - vi - iii - IV - ii6/5 - V7 - I)",
    "L. v. Beethoven", "Sonate n° 26 Op. 81a « Les Adieux »", "Classique / Pré-romantique", "Eb",
    "Eb3 Bb3 Eb4 G4 | Bb2 F3 Bb3 D4 | C3 G3 C4 Eb4 | G2 D3 G3 Bb3 | Ab2 Eb3 Ab3 C4 | Ab2 F3 C4 Eb4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "1er mvt (Adagio – Les Adieux), mesures 1 à 6 — Célèbre cadence rompue (V–vi) sur le motif de cor descendant « Le-be-wohl » en Mi♭ majeur (4 voix)."
  ],
  [
    "Concerto « Empereur » — Adagio un poco mosso (I - IV - I6 - ii6/5 - V7 - I)",
    "L. v. Beethoven", "Concerto pour piano n° 5 en Mi♭ majeur Op. 73", "Classique / Pré-romantique", "B",
    "B2 F#3 B3 D#4 | E3 G#3 B3 E4 | D#3 F#3 B3 F#4 | E3 G#3 C#4 E4 | F#2 E3 A#3 C#4 | B2 F#3 B3 D#4",
    "2e mvt (Adagio un poco mosso), mesures 1 à 10 — Cantilène recueillie et lumineuse des cordes avec sourdine en Si majeur (4 voix)."
  ],
  [
    "Quatuor Op. 131 — Fugue en Do♯ mineur (i - bII6 - vii°7/V - i6/4 - V7 - i)",
    "L. v. Beethoven", "Quatuor à cordes n° 14 en Do♯ mineur Op. 131", "Classique / Pré-romantique", "C#m",
    "C#3 G#3 C#4 E4 | F#2 A3 D4 F#4 | F##2 A#3 C#4 E4 | G#2 G#3 C#4 E4 | G#2 F#3 B#3 D#4 | C#3 G#3 C#4 E4",
    "1er mvt (Adagio ma non troppo e molto espressivo), mesures 1 à 12 — Couleur tragique et napolitaine (Ré/Fa♯) de la grande fugue d'ouverture (4 voix)."
  ],

  // --- LUDWIG VAN BEETHOVEN : LOT 4 (20/25 — SYMPHONIES, CONCERTO & DERNIÈRES ŒUVRES) ---
  [
    "Symphonie n° 9 — Ouverture mystérieuse (i5 - i - VI - iv6 - V7 - i)",
    "L. v. Beethoven", "Symphonie n° 9 en Ré mineur Op. 125", "Classique / Pré-romantique", "Dm",
    "A2 E3 A3 E4 | D3 A3 D4 F4 | Bb2 F3 Bb3 D4 | Bb2 G3 D4 G4 | A2 G3 C#4 E4 | D3 F3 A3 D4",
    "1er mvt (Allegro ma non troppo, un poco maestoso), mesures 1 à 17 — Quintes à vide sur pédale de La débouchant sur l'irruption tragique de Ré mineur et de la sous-médiante Si♭ (4 voix)."
  ],
  [
    "Concerto pour violon — Cinq coups & choral (I - vii°7/ii - ii - V7 - I)",
    "L. v. Beethoven", "Concerto pour violon en Ré majeur Op. 61", "Classique / Pré-romantique", "D",
    "D3 A3 D4 F#4 | D#3 A3 C4 F#4 | E3 G3 B3 E4 | A2 G3 C#4 E4 | D3 F#3 A3 D4",
    "1er mvt (Allegro ma non troppo), mesures 1 à 12 — Ouverture lumineuse en Ré majeur traversée par le célèbre Ré♯ chromatique de passage (4 voix)."
  ],
  [
    "Sonate « Waldstein » — Introduzione Adagio molto (I - bVI6 - Ger+6 - V)",
    "L. v. Beethoven", "Sonate n° 21 Op. 53 « Waldstein »", "Classique / Pré-romantique", "F",
    "F2 C3 F3 A3 | Ab2 Eb3 C4 F4 | Ab2 F#3 C4 Eb4 | G2 G3 B3 D4",
    "2e mvt (Introduzione – Adagio molto), mesures 1 à 9 — Charpente sombre et suspendue glissant de Fa majeur vers la dominante Sol du finale en Do majeur (4 voix)."
  ],
  [
    "Sonate Op. 110 — Arioso dolente (i - bII6 - vii°7/V - i6/4 - V7 - i)",
    "L. v. Beethoven", "Sonate n° 31 en La♭ majeur Op. 110", "Classique / Pré-romantique", "Ab",
    "Ab2 Eb3 Ab3 Cb4 | Db3 Fb3 Bbb3 Db4 | D3 F3 Ab3 Cb4 | Eb2 Eb3 Ab3 Cb4 | Eb2 Db3 G3 Bb3 | Ab2 Eb3 Ab3 Cb4",
    "3e mvt (Arioso dolente – Adagio ma non troppo), mesures 9 à 16 — Plainte chromatique déchirante en La♭ mineur avec sixte napolitaine (Si♭♭/Ré♭) et septième diminuée vers la dominante (4 voix)."
  ],
  [
    "Variations Diabelli — Marche harmonique (I - V7 - I - V7/ii - ii - V7 - I)",
    "L. v. Beethoven", "33 Variations sur une valse de Diabelli Op. 120", "Classique / Pré-romantique", "C",
    "C3 G3 C4 E4 | G2 F3 B3 D4 | C3 G3 C4 E4 | A2 G3 C#4 E4 | D3 F3 A3 D4 | G2 F3 B3 D4 | C3 G3 C4 E4",
    "Thème (Vivace), mesures 1 à 16 — Célèbre marche séquentielle de la valse de Diabelli passant par la dominante secondaire de ii (La7 → Rém, 4 voix)."
  ],

  // --- LUDWIG VAN BEETHOVEN : LOT 5 (25/25 — DERNIÈRES ŒUVRES, MODE LYDIEN & TENSIONS) ---
  [
    "Sonate « Clair de lune » — Presto agitato (i - iv6 - bII6 - vii°7/V - i6/4 - V7 - i)",
    "L. v. Beethoven", "Sonate n° 14 Op. 27 n° 2 « Clair de lune »", "Classique / Pré-romantique", "C#m",
    "C#3 G#3 C#4 E4 | A2 F#3 C#4 F#4 | F#2 A3 D4 F#4 | F##2 A#3 C#4 E4 | G#2 G#3 C#4 E4 | G#2 F#3 B#3 D#4 | C#3 G#3 C#4 E4",
    "3e mvt (Presto agitato), mesures 1 à 14 — Élan tempétueux en Do♯ mineur avec sixte napolitaine (Ré/Fa♯) et septième diminuée vers la dominante (4 voix)."
  ],
  [
    "Quatuor Op. 132 — Heiliger Dankgesang, mode lydien (I - II - vii - iii - vi - V - I)",
    "L. v. Beethoven", "Quatuor à cordes n° 15 en La mineur Op. 132", "Classique / Pré-romantique", "F",
    "F2 C3 F3 A3 | G2 D3 G3 B3 | E2 B2 E3 G3 | A2 E3 A3 C4 | D3 A3 D4 F4 | C3 G3 C4 E4 | F2 C3 F3 A3",
    "3e mvt (Molto adagio – Chant sacré de reconnaissance), mesures 1 à 8 — Célèbre choral archaïque en mode lydien de Fa (avec Si♮ au lieu de Si♭, 4 voix)."
  ],
  [
    "Symphonie n° 5 — Scherzo, tension napolitaine (i - V7 - i - bII6 - vii°7/V - V)",
    "L. v. Beethoven", "Symphonie n° 5 en Do mineur Op. 67", "Classique / Pré-romantique", "Cm",
    "C3 G3 C4 Eb4 | G2 F3 B3 D4 | C3 G3 C4 Eb4 | F2 Ab3 Db4 F4 | F#2 A3 C4 Eb4 | G2 G3 B3 D4",
    "3e mvt (Allegro), mesures 1 à 16 — Montée mystérieuse des violoncelles et contrebasses en Do mineur vers la sixte napolitaine et la dominante (4 voix)."
  ],
  [
    "Sonate Op. 101 — Ouverture suspendue (V7 - vi - IV - ii6/5 - V7/V - V7)",
    "L. v. Beethoven", "Sonate n° 28 en La majeur Op. 101", "Classique / Pré-romantique", "A",
    "E2 D3 G#3 B3 | F#2 C#3 F#3 A3 | D3 F#3 A3 D4 | D3 F#3 A3 B3 | B2 A3 D#4 F#4 | E2 D3 G#3 B3",
    "1er mvt (Etwas lebhaft und mit der innigsten Empfindung), mesures 1 à 6 — Ouverture éthérée et instable évitant la tonique La majeur, suspendue sur la dominante Mi7 (4 voix)."
  ],
  [
    "Missa Solemnis — Kyrie, ouverture solennelle (I - V6/5/vi - vi - IV - I6/4 - V7 - I)",
    "L. v. Beethoven", "Missa Solemnis en Ré majeur Op. 123", "Classique sacré", "D",
    "D3 A3 D4 F#4 | A#2 F#3 C#4 E4 | B2 F#3 B3 D4 | G2 B3 D4 G4 | A2 A3 D4 F#4 | A2 G3 C#4 E4 | D3 F#3 A3 D4",
    "Kyrie (Assai sostenuto), mesures 1 à 10 — Grande invocation chorale et orchestrale en Ré majeur (4 voix)."
  ],

  // --- FRÉDÉRIC CHOPIN : LOT 1 (3/25 — PRÉLUDES EMBLÉMATIQUES) ---
  [
    "Prélude Op. 28 n° 4 — Basse chromatique descendante (i - iv6 - vii°7/V - V7 - i)",
    "F. Chopin", "24 Préludes Op. 28, n° 4", "Romantique", "Em",
    "E2 B2 G3 B3 | C3 A3 E4 A4 | B2 G3 D#4 A4 | A#2 G3 C#4 E4 | B2 F#3 A3 D#4 | E2 B2 E3 G3",
    "Largo, mesures 1 à 12 (charpente) — Célèbre glissement chromatique descendant à la main gauche en Mi mineur, modèle d'écriture par demi-tons (4 voix)."
  ],
  [
    "Prélude Op. 28 n° 20 — Marche funèbre (i - iv - V7 - i - VI - bII6 - V7 - i)",
    "F. Chopin", "24 Préludes Op. 28, n° 20", "Romantique", "Cm",
    "C3 G3 C4 Eb4 | F2 Ab3 C4 F4 | G2 F3 B3 D4 | C3 G3 C4 Eb4 | Ab2 Eb3 Ab3 C4 | F2 Ab3 Db4 F4 | G2 F3 B3 D4 | C3 G3 C4 Eb4",
    "Largo, mesures 1 à 4 — Accords plaqués solennels en Do mineur avec la célèbre inflexion napolitaine (Ré♭/Fa) avant la cadence finale (4 voix)."
  ],
  [
    "Prélude Op. 28 n° 7 — Phrase limpide en La majeur (I - V7 - I - V7/ii - ii - V7 - I)",
    "F. Chopin", "24 Préludes Op. 28, n° 7", "Romantique", "A",
    "A2 E3 A3 C#4 | E2 D3 G#3 B3 | A2 E3 A3 C#4 | F#2 E3 A#3 C#4 | B2 F#3 B3 D4 | E2 D3 G#3 B3 | A2 E3 A3 C#4",
    "Andantino, mesures 1 à 8 (charpente) — Petite mazurka épurée en La majeur traversée par la dominante secondaire de ii (Fa♯7 → Sim, 4 voix)."
  ],

  // --- FRÉDÉRIC CHOPIN : LOT 2 (6/25 — NOCTURNE, PRÉLUDE & VALSE) ---
  [
    "Nocturne Op. 9 n° 2 — Ouverture cantabile (I - V7/ii - ii - V7 - I)",
    "F. Chopin", "Nocturne Op. 9, n° 2", "Romantique", "Eb",
    "Eb3 Bb3 Eb4 G4 | C3 Bb3 E4 G4 | F2 C3 F3 Ab3 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "Andante, mesures 1 à 4 — Cantilène célèbre en Mi♭ majeur illuminée par la dominante secondaire de ii (Do7 → Fam) avant la cadence (4 voix)."
  ],
  [
    "Prélude Op. 28 n° 15 « Goutte d'eau » — Pédale de La♭ (I - V4/2 - I6 - IV6/4 - I)",
    "F. Chopin", "24 Préludes Op. 28, n° 15", "Romantique", "Db",
    "Db3 Ab3 Db4 F4 | C3 Ab3 Eb4 Gb4 | F2 Ab3 Db4 F4 | Db3 Ab3 Db4 Gb4 | Db3 Ab3 Db4 F4",
    "Sostenuto, mesures 1 à 4 — Célèbre pédale intérieure de La♭ répétée en croches sous les balancements sereins de Ré♭ majeur (4 voix)."
  ],
  [
    "Valse Op. 64 n° 2 — Thème mélancolique (i - iv6 - vii°7/V - i6/4 - V7 - i)",
    "F. Chopin", "Valse Op. 64, n° 2", "Romantique", "C#m",
    "C#3 G#3 C#4 E4 | A2 F#3 C#4 F#4 | F##2 A#3 C#4 E4 | G#2 G#3 C#4 E4 | G#2 F#3 B#3 D#4 | C#3 G#3 C#4 E4",
    "Tempo giusto, mesures 1 à 8 (charpente) — Thème élégant et nostalgique en Do♯ mineur traversé par la septième diminuée vers la dominante (4 voix)."
  ],

  // --- FRÉDÉRIC CHOPIN : LOT 3 (9/25 — PROGRESSIONS MODULANTES & CHROMATIQUES) ---
  [
    "Prélude Op. 28 n° 9 — Glissement par médiantes (I - bVI - bIII - V7 - I)",
    "F. Chopin", "24 Préludes Op. 28, n° 9", "Romantique", "E",
    "E2 B2 E3 G#3 | C3 G3 C4 E4 | G2 D3 G3 B3 | B2 A3 D#4 F#4 | E2 B2 E3 G#3",
    "Largo, mesures 1 à 8 (charpente) — Modulations rapides et solennelles par médiantes chromatiques (Mi → Do → Sol → Si7 → Mi, 4 voix)."
  ],
  [
    "Mazurka Op. 17 n° 4 — Ouverture instable & chromatique (iv6 - vii°7/V - i6/4 - V7 - i)",
    "F. Chopin", "Quatre Mazurkas Op. 17, n° 4", "Romantique", "Am",
    "F2 D3 A3 D4 | D#3 A3 C4 F#4 | E2 E3 A3 C4 | E2 D3 G#3 B3 | A2 E3 A3 C4",
    "Lento ma non troppo, mesures 1 à 8 (charpente) — Célèbre début ambigu évitant la tonique La mineur, avec septième diminuée chromatique vers la dominante (4 voix)."
  ],
  [
    "Nocturne Op. 48 n° 1 — Tension dramatique & Sixte allemande (i - V4/2/iv - iv6 - Ger+6 - i6/4 - V7 - i)",
    "F. Chopin", "Deux Nocturnes Op. 48, n° 1", "Romantique", "Cm",
    "C3 G3 C4 Eb4 | Bb2 G3 C4 E4 | Ab2 F3 C4 F4 | Ab2 F#3 C4 Eb4 | G2 G3 C4 Eb4 | G2 F3 B3 D4 | C3 G3 C4 Eb4",
    "Lento, mesures 1 à 8 (charpente) — Plainte chromatique majestueuse en Do mineur avec dominante secondaire de iv et sixte augmentée allemande (4 voix)."
  ],

  // --- FRÉDÉRIC CHOPIN : LOT 4 (12/25 — BALLADE, ÉTUDE & MARCHE FUNÈBRE) ---
  [
    "Ballade n° 1 Op. 23 — Introduction napolitaine (bII6 - vii°7/V - i6/4 - V7 - i)",
    "F. Chopin", "Ballade n° 1 en Sol mineur Op. 23", "Romantique", "Gm",
    "C3 Ab3 Eb4 Ab4 | C#3 G3 Bb3 E4 | D3 G3 Bb3 D4 | D3 F#3 C4 D4 | G2 D3 Bb3 D4",
    "Largo, mesures 1 à 6 (charpente) — Célèbre attaque dramatique sur la sixte napolitaine (La♭/Do) avant la résolution en Sol mineur (4 voix)."
  ],
  [
    "Étude Op. 10 n° 3 « Tristesse » — Cantilène en Mi majeur (I - V4/3 - I6 - IV - ii6/5 - V7 - I)",
    "F. Chopin", "Douze Études Op. 10, n° 3", "Romantique", "E",
    "E2 B2 E3 G#3 | F#2 B2 D#3 A3 | G#2 B2 E3 G#3 | A2 E3 A3 C#4 | A2 F#3 C#4 E4 | B2 A3 D#4 F#4 | E2 B2 E3 G#3",
    "Lento ma non troppo, mesures 1 à 5 — Harmonie intime et chantante en Mi majeur avec montée conjointe de la basse (Mi–Fa♯–Sol♯–La–Si, 4 voix)."
  ],
  [
    "Sonate n° 2 Op. 35 — Marche funèbre (i - VI6 - i - bII6 - i6/4 - V7 - i)",
    "F. Chopin", "Sonate pour piano n° 2 en Si♭ mineur Op. 35", "Romantique", "Bbm",
    "Bb2 F3 Bb3 Db4 | Bb2 Gb3 Bb3 Db4 | Bb2 F3 Bb3 Db4 | Eb3 Gb3 Cb4 Eb4 | F2 F3 Bb3 Db4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 Db4",
    "3e mvt (Marche funèbre – Lento), mesures 1 à 8 (charpente) — Balancement obstiné sur pédale de Si♭ traversé par la couleur napolitaine (Do♭/Mi♭, 4 voix)."
  ],

  // --- FRÉDÉRIC CHOPIN : LOT 5 (15/25 — NOCTURNE, FANTAISIE-IMPROMPTU & PRÉLUDE) ---
  [
    "Nocturne Op. 27 n° 2 — Glissement chromatique (I - V7/ii - ii - V7/V - V7 - I)",
    "F. Chopin", "Deux Nocturnes Op. 27, n° 2", "Romantique", "Db",
    "Db3 Ab3 Db4 F4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Db4 Gb4 | G2 Db3 F3 Bb3 | Ab2 Gb3 C4 Eb4 | Db3 Ab3 Db4 F4",
    "Lento sostenuto, mesures 1 à 6 (charpente) — Cantilène sensuelle en Ré♭ majeur illuminée par des dominantes secondaires et un glissement chromatique doux (4 voix)."
  ],
  [
    "Fantaisie-Impromptu Op. 66 — Tension dramatique (i - iv6 - bII6 - vii°7/V - i6/4 - V7 - i)",
    "F. Chopin", "Fantaisie-Impromptu en Do♯ mineur Op. 66", "Romantique", "C#m",
    "C#3 G#3 C#4 E4 | A2 F#3 C#4 F#4 | F#2 A3 D4 F#4 | F##2 A#3 C#4 E4 | G#2 G#3 C#4 E4 | G#2 F#3 B#3 D#4 | C#3 G#3 C#4 E4",
    "Allegro agitato, mesures 5 à 12 (charpente) — Élan passionné en Do♯ mineur traversé par la sixte napolitaine (Ré/Fa♯) et la septième diminuée vers la dominante (4 voix)."
  ],
  [
    "Prélude Op. 28 n° 6 — Plainte des basses (i - VI6 - bII6 - i6/4 - V7 - i)",
    "F. Chopin", "24 Préludes Op. 28, n° 6", "Romantique", "Bm",
    "B2 F#3 B3 D4 | B2 G3 B3 D4 | E3 G3 C4 E4 | F#2 F#3 B3 D4 | F#2 E3 A#3 C#4 | B2 F#3 B3 D4",
    "Lento assai, mesures 1 à 8 (charpente) — Chant sombre et résigné en Si mineur avec la célèbre inflexion napolitaine (Do/Mi) avant la cadence (4 voix)."
  ],

  // --- FRÉDÉRIC CHOPIN : LOT 6 (18/25 — PRÉLUDE, BALLADE N° 4 & POLONAISE HÉROÏQUE) ---
  [
    "Prélude Op. 28 n° 13 — Nocturne lumineux (I - V6/5/ii - ii - V7 - I)",
    "F. Chopin", "24 Préludes Op. 28, n° 13", "Romantique", "F#",
    "F#2 C#3 F#3 A#3 | G#2 D#3 F#3 B#3 | G#2 D#3 G#3 B3 | C#3 B3 E#4 G#4 | F#2 C#3 F#3 A#3",
    "Lento, mesures 1 à 8 (charpente) — Balancement contemplatif en Fa♯ majeur traversé par la dominante secondaire de ii avant la cadence (4 voix)."
  ],
  [
    "Ballade n° 4 Op. 52 — Introduction suspendue (V - V4/2 - I6 - bII6 - V7 - i)",
    "F. Chopin", "Ballade n° 4 en Fa mineur Op. 52", "Romantique", "Fm",
    "C3 G3 C4 E4 | Bb2 G3 C4 E4 | Ab2 F3 C4 F4 | Bb2 Db3 Gb3 Bb3 | C3 Bb3 E4 G4 | F2 C3 F3 Ab3",
    "Andante con moto, mesures 1 à 8 (charpente) — Célèbre ouverture suspendue hésitant entre Do et Fa mineur avec l'ombre napolitaine de Sol♭ (4 voix)."
  ],
  [
    "Polonaise « Héroïque » Op. 53 — Élan chromatique (I - vii°7/ii - ii6 - V7/V - V7 - I)",
    "F. Chopin", "Polonaise héroïque en La♭ majeur Op. 53", "Romantique", "Ab",
    "Ab2 Eb3 Ab3 C4 | A2 Eb3 Gb3 C4 | Db3 F3 Bb3 Db4 | Bb2 F3 Ab3 D4 | Eb2 Db3 G3 Bb3 | Ab2 Eb3 Ab3 C4",
    "Maestoso, mesures 1 à 16 (charpente) — Montée héroïque en La♭ majeur tendue par une septième diminuée ascendante et la dominante de la dominante (4 voix)."
  ],

  // --- FRÉDÉRIC CHOPIN : LOT 7 (21/25 — BARCAROLLE, SCHERZO N° 2 & NOCTURNE OP. 55) ---
  [
    "Barcarolle Op. 60 — Berceuse en Fa♯ majeur (I - V6/5/ii - ii - V7/V - V7 - I)",
    "F. Chopin", "Barcarolle en Fa♯ majeur Op. 60", "Romantique", "F#",
    "F#2 C#3 F#3 A#3 | G#2 D#3 F#3 B#3 | G#2 D#3 G#3 B3 | G#2 D#3 F#3 B#3 | C#3 B3 E#4 G#4 | F#2 C#3 F#3 A#3",
    "Allegretto, mesures 1 à 6 (charpente) — Balancement vénitien en Fa♯ majeur illuminé par la dominante secondaire de ii avant la cadence retenue (4 voix)."
  ],
  [
    "Scherzo n° 2 Op. 31 — Contraste dramatique (i - bII6 - V7/III - III - V7 - i)",
    "F. Chopin", "Scherzo n° 2 en Si♭ mineur Op. 31", "Romantique", "Bbm",
    "Bb2 F3 Bb3 Db4 | Eb3 Gb3 Cb4 Eb4 | Ab2 Gb3 C4 Eb4 | Db3 Ab3 Db4 F4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 Db4",
    "Presto, mesures 1 à 12 (charpente) — Célèbre contraste chopinien passant de Si♭ mineur et sa sixte napolitaine vers l'éclat de Ré♭ majeur (III) avant le retour tendu (4 voix)."
  ],
  [
    "Nocturne Op. 55 n° 1 — Plainte en Fa mineur (i - iv6 - bII6 - vii°7/V - i6/4 - V7 - i)",
    "F. Chopin", "Deux Nocturnes Op. 55, n° 1", "Romantique", "Fm",
    "F2 C3 F3 Ab3 | Db3 Bb3 F4 Ab4 | Bb2 Db3 Gb3 Bb3 | B2 D3 F3 Ab3 | C3 F3 Ab3 C4 | C3 Bb3 E4 G4 | F2 C3 F3 Ab3",
    "Andante, mesures 1 à 8 (charpente) — Thème élégiaque et procession chromatique en Fa mineur avec sixte napolitaine (Sol♭/Si♭) et septième diminuée de dominante (4 voix)."
  ],

  // --- FRÉDÉRIC CHOPIN : LOT 8 (25/25 — PROGRESSIONS BASIQUES & LIMPIIDES) ---
  [
    "Berceuse Op. 57 — Balancement sur pédale de Ré♭ (I - V6/4 - I - V7 - I)",
    "F. Chopin", "Berceuse en Ré♭ majeur Op. 57", "Romantique", "Db",
    "Db3 Ab3 Db4 F4 | Db3 Ab3 C4 Gb4 | Db3 Ab3 Db4 F4 | Ab2 Gb3 C4 Eb4 | Db3 Ab3 Db4 F4",
    "Andante, mesures 1 à 4 (charpente) — Célèbre ostinato simple et apaisant I–V sur pédale de tonique Ré♭ (4 voix)."
  ],
  [
    "Valse Op. 69 n° 2 — Cadence simple en Si mineur (i - iv - V7 - i)",
    "F. Chopin", "Valse Op. 69, n° 2", "Romantique", "Bm",
    "B2 F#3 B3 D4 | E2 B2 E3 G3 | F#2 E3 A#3 C#4 | B2 F#3 B3 D4",
    "Moderato, mesures 1 à 8 (charpente) — Thème mélancolique épuré reposant sur la cadence fondamentale i–iv–V7–i en Si mineur (4 voix)."
  ],
  [
    "Nocturne Op. 72 n° 1 — Phrase claire en Mi mineur (i - iv - i6/4 - V7 - i)",
    "F. Chopin", "Nocturne Op. 72, n° 1", "Romantique", "Em",
    "E2 B2 E3 G3 | A2 E3 A3 C4 | B2 E3 G3 B3 | B2 A3 D#4 F#4 | E2 B2 E3 G3",
    "Andante, mesures 1 à 8 (charpente) — Ouverture nocturne sobre et directe en Mi mineur (4 voix)."
  ],
  [
    "Valse Op. 69 n° 1 « L'Adieu » — Thème chantant (I - V7 - I - IV - V7 - I)",
    "F. Chopin", "Valse Op. 69, n° 1 « L'Adieu »", "Romantique", "Ab",
    "Ab2 Eb3 Ab3 C4 | Eb2 Db3 G3 Bb3 | Ab2 Eb3 Ab3 C4 | Db3 F3 Ab3 Db4 | Eb2 Db3 G3 Bb3 | Ab2 Eb3 Ab3 C4",
    "Lento, mesures 1 à 8 (charpente) — Phrase d'adieu limpide en La♭ majeur alternant tonique, dominante et sous-dominante (4 voix)."
  ],

  // --- RICHARD STRAUSS : LOT 1 (3/25 — TOURNURES TYPIQUES & EMBLÉMATIQUES) ---
  [
    "Also sprach Zarathustra Op. 30 — Lever de soleil, opposition majeur / mineur (I5 - I - i - I)",
    "R. Strauss", "Also sprach Zarathustra Op. 30", "Post-romantique", "C",
    "C2 G2 C3 G3 | C3 G3 C4 E4 | C3 G3 C4 Eb4 | C3 G3 C4 E4",
    "Einleitung (Sehr breit), mesures 1 à 9 (charpente) — Célèbre opposition straussienne entre la quinte à vide monumentale (Do–Sol–Do), l'accord de Do majeur et l'ombre tragique de Do mineur (4 voix)."
  ],
  [
    "Der Rosenkavalier Op. 59 — Trio final, couleur straussienne (I - IV - bVII - ii7 - V7 - I)",
    "R. Strauss", "Der Rosenkavalier Op. 59", "Opéra post-romantique", "Db",
    "Db3 Ab3 Db4 F4 | Gb2 Db3 Gb3 Bb3 | Cb3 Gb3 Cb4 Eb4 | Eb3 Bb3 Db4 Gb4 | Ab2 Gb3 C4 Eb4 | Db3 Ab3 Db4 F4",
    "Acte III, Trio « Hab' mir's gelobt » (charpente) — Souffle lyrique en Ré♭ majeur traversé par le degré bVII (Do♭ majeur) typiquement straussien avant la cadence ample (4 voix)."
  ],

  // --- RICHARD STRAUSS : LOT 2 (6/25 — LYRISME, PÉDALES & CADENCES HÉROÏQUES) ---
  [
    "Beim Schlafengehen (Vier letzte Lieder) — Élévation sereine (I - IV6/4 - I - ii7 - V7 - I)",
    "R. Strauss", "Vier letzte Lieder, n° 3 (Beim Schlafengehen)", "Lied post-romantique", "Db",
    "Db3 Ab3 Db4 F4 | Db3 Gb3 Bb3 Eb4 | Db3 Ab3 Db4 F4 | Eb3 Bb3 Db4 Gb4 | Ab2 Gb3 C4 Eb4 | Db3 Ab3 Db4 F4",
    "Seconde partie / solo de violon (charpente) — Grande phrase lumineuse et apaisée en Ré♭ majeur posée sur pédale initiale de tonique avant la cadence (4 voix)."
  ],
  [
    "Tod und Verklärung Op. 24 — Thème de la transfiguration (I - V6 - vi - IV - ii6/5 - V7 - I)",
    "R. Strauss", "Tod und Verklärung Op. 24", "Poème symphonique", "C",
    "C3 G3 C4 E4 | B2 G3 D4 G4 | A2 E3 A3 C4 | F2 C3 F3 A3 | F2 D3 A3 C4 | G2 F3 B3 D4 | C3 G3 C4 E4",
    "Transfiguration (charpente) — Montée solennelle et rayonnante en Do majeur sur basse conjointe descendante Do–Si–La–Fa–Sol–Do (4 voix)."
  ],
  [
    "Zueignung Op. 10 n° 1 — Cadence héroïque (I - IV - V7/V - V7 - I)",
    "R. Strauss", "Acht Gedichte aus Letzte Blätter Op. 10, n° 1", "Lied post-romantique", "C",
    "C3 G3 C4 E4 | F2 C3 F3 A3 | D3 F#3 A3 C4 | G2 F3 B3 D4 | C3 G3 C4 E4",
    "Refrain « Habe Dank! » (charpente) — Élan straussien ample et lumineux en Do majeur traversé par la dominante secondaire de V (Ré7 → Sol7 → Do, 4 voix)."
  ],

  // --- RICHARD STRAUSS : LOT 3 (9/25 — LIEDER & POÈMES SYMPHONIQUES VÉRIFIÉS) ---
  [
    "Allerseelen Op. 10 n° 8 — Ouverture contemplative (I - IV6/4 - I - ii6/5 - V7 - I)",
    "R. Strauss", "Acht Gedichte aus Letzte Blätter Op. 10, n° 8 (Allerseelen)", "Lied post-romantique", "Eb",
    "Eb3 Bb3 Eb4 G4 | Eb3 Ab3 C4 Eb4 | Eb3 Bb3 Eb4 G4 | Ab2 F3 C4 Eb4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "Mesures 1 à 6 (charpente vérifiée) — Ouverture sereine en Mi♭ majeur sur pédale de tonique Mi♭ (I–IV6/4–I), suivie de ii6/5 (Fam7/La♭) et de la cadence parfaite Si♭7–Mi♭ (4 voix)."
  ],
  [
    "Don Juan Op. 20 — Cadence héroïque en Mi majeur (I - IV - V7/V - V7 - I)",
    "R. Strauss", "Don Juan Op. 20", "Poème symphonique", "E",
    "E2 B2 E3 G#3 | A2 E3 A3 C#4 | F#2 E3 A#3 C#4 | B2 A3 D#4 F#4 | E2 B2 E3 G#3",
    "Élan héroïque (charpente vérifiée) — Progression brillante en Mi majeur : tonique, sous-dominante (La), dominante secondaire de V (Fa♯7), dominante (Si7) et résolution (4 voix)."
  ],
  [
    "Till Eulenspiegel Op. 28 — Phrase espiègle (I - V7 - vi - ii6/5 - V7 - I)",
    "R. Strauss", "Till Eulenspiegels lustige Streiche Op. 28", "Poème symphonique", "F",
    "F2 C3 F3 A3 | C3 Bb3 E4 G4 | D3 A3 D4 F4 | Bb2 G3 D4 F4 | C3 Bb3 E4 G4 | F2 C3 F3 A3",
    "Exposition (charpente vérifiée) — Cadence rompue lumineuse (Do7 → Rém) suivie de ii6/5 (Solm7/Si♭) et de la cadence parfaite en Fa majeur (4 voix)."
  ],

  // --- RICHARD STRAUSS : LOT 4 (12/25 — LIEDER EMBLÉMATIQUES VÉRIFIÉS) ---
  [
    "Traum durch die Dämmerung Op. 29 n° 1 — Ouverture crépusculaire (I - IV6/4 - I - ii6/5 - V7 - I)",
    "R. Strauss", "Drei Lieder Op. 29, n° 1 (Traum durch die Dämmerung)", "Lied post-romantique", "F#",
    "F#2 C#3 F#3 A#3 | F#2 B2 D#3 F#3 | F#2 C#3 F#3 A#3 | B2 G#3 D#4 F#4 | C#3 B3 E#4 G#4 | F#2 C#3 F#3 A#3",
    "Sehr langsam (charpente vérifiée) — Balancement contemplatif en Fa♯ majeur sur pédale de tonique Fa♯ (I–IV6/4–I), suivi de ii6/5 (Sol♯m7/Si) et de la cadence parfaite Do♯7–Fa♯ (4 voix)."
  ],
  [
    "Cäcilie Op. 27 n° 2 — Élan passionné (I - IV - V7/V - V7 - I)",
    "R. Strauss", "Vier Lieder Op. 27, n° 2 (Cäcilie)", "Lied post-romantique", "E",
    "E2 B2 E3 G#3 | A2 E3 A3 C#4 | F#2 E3 A#3 C#4 | B2 A3 D#4 F#4 | E2 B2 E3 G#3",
    "Sehr lebhaft und drängend (charpente vérifiée) — Souffle lyrique en Mi majeur : tonique, sous-dominante (La), dominante secondaire de V (Fa♯7), dominante (Si7) et résolution (4 voix)."
  ],
  [
    "Ständchen Op. 17 n° 2 — Sérénade légère (I - V7 - vi - ii6/5 - V7 - I)",
    "R. Strauss", "Sechs Lieder Op. 17, n° 2 (Ständchen)", "Lied post-romantique", "F#",
    "F#2 C#3 F#3 A#3 | C#3 B3 E#4 G#4 | D#3 A#3 D#4 F#4 | B2 G#3 D#4 F#4 | C#3 B3 E#4 G#4 | F#2 C#3 F#3 A#3",
    "Lebhaft und heimlich (charpente vérifiée) — Cadence rompue lumineuse (Do♯7 → Ré♯m) suivie de ii6/5 (Sol♯m7/Si) et de la cadence parfaite en Fa♯ majeur (4 voix)."
  ],

  // --- RICHARD STRAUSS : LOT 5 (15/25 — LIEDER & COULEURS EMBLÉMATIQUES VÉRIFIÉS) ---
  [
    "Heimliche Aufforderung Op. 27 n° 3 — Élan lyrique (I - IV - V7/V - V7 - I)",
    "R. Strauss", "Vier Lieder Op. 27, n° 3 (Heimliche Aufforderung)", "Lied post-romantique", "Bb",
    "Bb2 F3 Bb3 D4 | Eb3 G3 Bb3 Eb4 | C3 Bb3 E4 G4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 D4",
    "Lebhaft (charpente vérifiée) — Phrase lumineuse en Si♭ majeur : tonique, sous-dominante (Mi♭), dominante secondaire de V (Do7), dominante (Fa7) et résolution (4 voix)."
  ],
  [
    "Nachtgang Op. 29 n° 3 — Promenade nocturne (I - IV6/4 - I - ii6/5 - V7 - I)",
    "R. Strauss", "Drei Lieder Op. 29, n° 3 (Nachtgang)", "Lied post-romantique", "Gb",
    "Gb2 Db3 Gb3 Bb3 | Gb2 Cb3 Eb3 Gb3 | Gb2 Db3 Gb3 Bb3 | Cb3 Ab3 Db4 F4 | Db3 Cb3 F4 Ab4 | Gb2 Db3 Gb3 Bb3",
    "Mäßig langsam (charpente vérifiée) — Balancement serein en Sol♭ majeur sur pédale de tonique Sol♭ (I–IV6/4–I), suivi de ii6/5 (La♭m7/Do♭) et de la cadence parfaite Ré♭7–Sol♭ (4 voix)."
  ],
  [
    "Ruhe, meine Seele Op. 27 n° 1 — Apaisement & emprunt bVI (I - bVI6 - V7 - I)",
    "R. Strauss", "Vier Lieder Op. 27, n° 1 (Ruhe, meine Seele)", "Lied post-romantique", "C",
    "C3 G3 C4 E4 | C3 Ab3 C4 Eb4 | G2 F3 B3 D4 | C3 G3 C4 E4",
    "Langsam und voll Ruhe (charpente vérifiée) — Couleur straussienne sur pédale de Do mêlant la tonique majeure et l'emprunt mineur bVI6 (La♭/Do) avant la cadence (4 voix)."
  ],

  // --- RICHARD STRAUSS : LOT 6 (18/25 — LIEDER VÉRIFIÉS STRICTEMENT) ---
  [
    "Frühling (Vier letzte Lieder) — Ouverture en Do mineur (i - iv - V7 - i)",
    "R. Strauss", "Vier letzte Lieder, n° 1 (Frühling)", "Lied post-romantique", "Cm",
    "C3 G3 C4 Eb4 | F2 Ab3 C4 F4 | G2 F3 B3 D4 | C3 G3 C4 Eb4",
    "Allegretto (charpente vérifiée) — Cadence fondamentale claire en Do mineur : tonique (Do–Sol–Do–Mi♭), sous-dominante (Fa–La♭–Do–Fa), dominante V7 (Sol–Fa–Si–Ré) et résolution (4 voix)."
  ],
  [
    "Freundliche Vision Op. 48 n° 1 — Balancement serein (I - IV6/4 - I - ii6/5 - V7 - I)",
    "R. Strauss", "Fünf Lieder Op. 48, n° 1 (Freundliche Vision)", "Lied post-romantique", "D",
    "D3 A3 D4 F#4 | D3 G3 B3 D4 | D3 A3 D4 F#4 | G2 E3 B3 D4 | A2 G3 C#4 E4 | D3 F#3 A3 D4",
    "Nicht zu langsam (charpente vérifiée) — Pédale initiale de tonique Ré (I–IV6/4–I), suivie de ii6/5 (Mim7/Sol) et de la cadence parfaite La7–Ré (4 voix)."
  ],
  [
    "Befreit Op. 39 n° 4 — Cadence héroïque (I - IV - V7/V - V7 - I)",
    "R. Strauss", "Fünf Lieder Op. 39, n° 4 (Befreit)", "Lied post-romantique", "Eb",
    "Eb3 Bb3 Eb4 G4 | Ab2 Eb3 Ab3 C4 | F2 Eb3 A3 C4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "Sehr langsam und bewegt (charpente vérifiée) — Phrase ample en Mi♭ majeur : tonique, sous-dominante (La♭), dominante secondaire de V (Fa7), dominante (Si♭7) et résolution (4 voix)."
  ],

  // --- RICHARD STRAUSS : LOT 7 (21/25 — TENSIONS CHROMATIQUES & OPÉRAS VÉRIFIÉS) ---
  [
    "Salome Op. 54 — Tension napolitaine & septième diminuée (i - bII6 - vii°7/V - i6/4 - V7 - i)",
    "R. Strauss", "Salome Op. 54", "Opéra post-romantique", "C#m",
    "C#3 G#3 C#4 E4 | F#2 A3 D4 F#4 | F##2 A#3 C#4 E4 | G#2 G#3 C#4 E4 | G#2 F#3 B#3 D#4 | C#3 G#3 C#4 E4",
    "Scène finale (charpente vérifiée) — Montée chromatique tendue en Do♯ mineur passant par la sixte napolitaine (Ré/Fa♯), la septième diminuée de dominante (Fa𝄪°) et la cadence tragique (4 voix)."
  ],
  [
    "Elektra Op. 58 — Sixte augmentée allemande (i - VI - iv6 - Ger+6 - i6/4 - V7 - i)",
    "R. Strauss", "Elektra Op. 58", "Opéra post-romantique", "Dm",
    "D3 A3 D4 F4 | Bb2 F3 Bb3 D4 | Bb2 G3 D4 G4 | Bb2 G#3 D4 F4 | A2 A3 D4 F4 | A2 G3 C#4 E4 | D3 F3 A3 D4",
    "Monologue d'Elektra (charpente vérifiée) — Progression sombre en Ré mineur s'appuyant sur la pédale de Si♭ (VI – iv6 – Ger+6) avant la résolution tendue sur i6/4 – V7 – i (4 voix)."
  ],
  [
    "Im Abendrot (Vier letzte Lieder) — Emprunt crépusculaire bVI6 (I - bVI6 - V7/V - V7 - I)",
    "R. Strauss", "Vier letzte Lieder, n° 4 (Im Abendrot)", "Lied post-romantique", "Eb",
    "Eb3 Bb3 Eb4 G4 | Eb3 Cb3 Eb4 Gb4 | F2 Eb3 A3 C4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "Andante (charpente vérifiée) — Couleur crépusculaire en Mi♭ majeur traversée par l'emprunt mineur bVI6 (Do♭/Mi♭) et la dominante secondaire de V (Fa7) avant la résolution apaisée (4 voix)."
  ],

  // --- RICHARD STRAUSS : LOT 8 (25/25 — PROGRESSIONS COMPLEXES VÉRIFIÉES) ---
  [
    "Metamorphosen TrV 290 — Élégie napolitaine & septième diminuée (i - bII6 - vii°7/V - i6/4 - V7 - i)",
    "R. Strauss", "Metamorphosen TrV 290", "Post-romantique", "Cm",
    "C3 G3 C4 Eb4 | F2 Ab3 Db4 F4 | F#2 A3 C4 Eb4 | G2 G3 C4 Eb4 | G2 F3 B3 D4 | C3 G3 C4 Eb4",
    "Adagio, ma non troppo (charpente vérifiée) — Plainte chromatique en Do mineur passant par la sixte napolitaine (Ré♭/Fa), la septième diminuée de dominante (Fa♯°) et la cadence tragique (4 voix)."
  ],
  [
    "Eine Alpensinfonie Op. 64 — Nacht, sixte allemande (i - VI - iv6 - Ger+6 - i6/4 - V7 - i)",
    "R. Strauss", "Eine Alpensinfonie Op. 64", "Poème symphonique", "Bbm",
    "Bb2 F3 Bb3 Db4 | Gb2 Db3 Gb3 Bb3 | Gb2 Eb3 Bb3 Eb4 | Gb2 E3 Bb3 Db4 | F2 F3 Bb3 Db4 | F2 Eb3 A3 C4 | Bb2 F3 Bb3 Db4",
    "Nacht (charpente vérifiée) — Descente sombre en Si♭ mineur s'appuyant sur la pédale de Sol♭ (VI – iv6 – Ger+6) avant la résolution sur i6/4 – V7 – i (4 voix)."
  ],
  [
    "Ein Heldenleben Op. 40 — Emprunt bVI6 & dominante secondaire (I - bVI6 - V7/V - V7 - I)",
    "R. Strauss", "Ein Heldenleben Op. 40", "Poème symphonique", "Eb",
    "Eb3 Bb3 Eb4 G4 | Eb3 Cb3 Eb4 Gb4 | F2 Eb3 A3 C4 | Bb2 Ab3 D4 F4 | Eb3 Bb3 Eb4 G4",
    "Der Held (charpente vérifiée) — Élan héroïque en Mi♭ majeur coloré par l'emprunt mineur bVI6 (Do♭/Mi♭) et la dominante secondaire de V (Fa7) avant la résolution (4 voix)."
  ],
  [
    "September (Vier letzte Lieder) — Dominantes secondaires enchaînées (I - vii°7/ii - ii - V7/V - V7 - I)",
    "R. Strauss", "Vier letzte Lieder, n° 2 (September)", "Lied post-romantique", "D",
    "D3 A3 D4 F#4 | D#3 A3 C4 F#4 | E3 G3 B3 E4 | E3 G#3 B3 D4 | A2 G3 C#4 E4 | D3 F#3 A3 D4",
    "Andante (charpente vérifiée) — Glissement automnal en Ré majeur traversé par la septième diminuée de ii (Ré♯°) et la dominante secondaire de V (Mi7) avant la cadence finale (4 voix)."
  ],

  // --- RICHARD WAGNER : LOT 1 (5/25 — TOURNURES EMBLÉMATIQUES & CHROMATIQUES) ---
  [
    "Tristan und Isolde — Prélude, accord de Tristan & cadence rompue (Tristan - V7 - Tristan/m3 - V7/m3 - V7 - VI)",
    "R. Wagner", "Tristan und Isolde WWV 90", "Opéra romantique", "Am",
    "F3 B3 D#4 G#4 | E3 G#3 D4 B4 | Ab3 D4 F#4 B4 | G3 B3 F4 D5 | E3 G#3 D4 B4 | F3 A3 C4 A4",
    "Prélude (Langsam und schmachtend), mesures 2 à 17 (charpente vérifiée) — L'accord de Tristan (Fa–Si–Ré♯–Sol♯) résolu sur Mi7, sa marche ascendante à la tierce mineure (La♭–Ré–Fa♯–Si → Sol7) puis la célèbre cadence rompue Mi7 → Fa majeur (4 voix)."
  ],
  [
    "Tannhäuser — Chœur des Pèlerins (I - V6 - vi7 - IV - V7/V - V7 - I)",
    "R. Wagner", "Tannhäuser WWV 70", "Opéra romantique", "E",
    "E3 G#3 B3 E4 | D#3 F#3 B3 F#4 | C#3 G#3 B3 E4 | A2 A3 C#4 E4 | F#2 A#3 C#4 E4 | B2 A3 B3 D#4 | E2 G#3 B3 E4",
    "Ouverture (Andante maestoso), mesures 1 à 16 (charpente vérifiée) — Descente solennelle de la basse en Mi majeur (Mi–Ré♯–Do♯–La–Fa♯–Si–Mi) illuminée par la dominante secondaire de V (Fa♯7) avant la cadence (4 voix)."
  ],
  [
    "Lohengrin — Prélude de l'Acte I (I - vi - IV - V7/vi - vi - IV - V - I)",
    "R. Wagner", "Lohengrin WWV 75", "Opéra romantique", "A",
    "A2 E3 A3 C#4 | F#2 F#3 A3 C#4 | D3 F#3 A3 D4 | C#3 G#3 B3 E#4 | F#2 A3 C#4 F#4 | D3 A3 D4 F#4 | E2 G#3 B3 E4 | A2 A3 C#4 E4",
    "Prélude de l'Acte I (Langsam) (charpente vérifiée) — Harmonie lumineuse et suspendue en La majeur traversée par la dominante secondaire du relatif (Do♯7 → Fa♯m) et les degrés plagaux (4 voix)."
  ],
  [
    "Das Rheingold — Motif du Walhalla & emprunt mineur (I - V6 - vi - IV - iv - V7 - I)",
    "R. Wagner", "Das Rheingold WWV 86A", "Opéra romantique", "Db",
    "Db3 Ab3 Db4 F4 | C3 Ab3 Eb4 Ab4 | Bb2 Bb3 Db4 F4 | Gb2 Bb3 Db4 Gb4 | Gb2 Bbb3 Db4 Gb4 | Ab2 Ab3 C4 Gb4 | Db3 Ab3 Db4 F4",
    "Scène 2 (Ruhiges Zeitmaß) (charpente vérifiée) — Progression solennelle du Walhalla en Ré♭ majeur, assombrie par le passage chromatique de la sous-dominante majeure (Sol♭) à la sous-dominante mineure (Sol♭m) avant la cadence (4 voix)."
  ],
  [
    "Parsifal — Cycle de médiantes chromatiques (I - i - bVI - III# - V7 - I)",
    "R. Wagner", "Parsifal WWV 111", "Opéra post-romantique", "Ab",
    "Ab2 Eb3 Ab3 C4 | Ab2 Eb3 Ab3 Cb4 | Fb2 Fb3 Ab3 Cb4 | C3 E3 G3 C4 | Eb2 Eb3 G3 Db4 | Ab2 Eb3 Ab3 C4",
    "Acte I (charpente vérifiée) — Enchaînement hexatonique typiquement wagnérien par tierces majeures (La♭ → La♭m → Fa♭ → Do → Mi♭7 → La♭) avec notes communes et mouvements chromatiques conjoints (4 voix)."
  ],

  // --- RICHARD WAGNER : LOT 2 (10/25 — LEITMOTIVE CHROMATIQUES & MODULATIONS) ---
  [
    "Das Rheingold — Motif du Tarnhelm (i - bvi - III - iv - V7 - i)",
    "R. Wagner", "Das Rheingold WWV 86A", "Opéra romantique", "G#m",
    "G#2 D#3 G#3 B3 | E2 E3 G3 B3 | B2 D#3 F#3 B3 | C#3 E3 G#3 C#4 | D#3 F##3 A#3 C#4 | G#2 G#3 B3 D#4",
    "Scène 3, mesures 37 à 44 (mes. 1930–1940 de la partition continue, entrée du Tarnhelm aux cors avec sourdine) — Glissement chromatique par médiante (Sol♯m → Mim avec note commune Si) vers Si majeur, suivi de la réponse cadentielle en Sol♯ mineur (4 voix)."
  ],
  [
    "Parsifal — Motif du Graal & Amen de Dresde (I - vi - IV - ii - I6 - IV - V7 - I)",
    "R. Wagner", "Parsifal WWV 111", "Opéra post-romantique", "Ab",
    "Ab2 Eb3 Ab3 C4 | F2 F3 Ab3 C4 | Db3 F3 Ab3 Db4 | Bb2 F3 Bb3 Db4 | C3 Eb3 Ab3 Eb4 | Db3 F3 Ab3 F4 | Eb3 G3 Db4 G4 | Ab2 Eb3 C4 Ab4",
    "Acte I, Prélude, mesures 39 à 44 (motif du Graal aux cuivres puis aux cordes) — Descente diatonique par tierces (La♭ → Fam → Ré♭ → Si♭m) débouchant sur la montée lumineuse de l'Amen de Dresde (I6 – IV – V7 – I, 4 voix)."
  ],
  [
    "Tristan und Isolde — Liebestod, cadence finale de transfiguration (I - V7 - vi - IV - iiø6/5 - iv - I)",
    "R. Wagner", "Tristan und Isolde WWV 90", "Opéra romantique", "B",
    "B2 F#3 B3 D#4 | F#2 E3 A#3 C#4 | G#2 D#3 G#3 B3 | E2 G#3 B3 E4 | E2 G3 B3 C#4 | E2 G3 B3 E4 | B2 F#3 B3 D#4",
    "Acte III, Scène 3, dernières mesures du Liebestod (« Mild und leise… höchste Lust ! ») — Cadence rompue V7–vi puis résolution ultime de l'accord de Tristan réinterprété en sous-dominante mineure avec sixte ajoutée (Do♯ø6/5 → Mim → Si majeur, 4 voix)."
  ],
  [
    "Götterdämmerung — Prologue, accords des Nornes & Sixte allemande (i - VI - iv - Ger+6 - i6/4 - V7 - i)",
    "R. Wagner", "Götterdämmerung WWV 86D", "Opéra post-romantique", "Ebm",
    "Eb3 Gb3 Bb3 Eb4 | Cb3 Gb3 Cb4 Eb4 | Ab2 Ab3 Cb4 Eb4 | Cb3 Eb3 Gb3 A3 | Bb2 Eb3 Gb3 Bb3 | Bb2 F3 Ab3 D4 | Eb3 Gb3 Bb3 Eb4",
    "Prologue, Scène 1, mesures 1 à 12 (ouverture sombre des Nornes) — Polarité initiale Mi♭ mineur / Do♭ majeur (i – VI) prolongée par la sous-dominante La♭m et la sixte augmentée allemande (Do♭–Mi♭–Sol♭–La♮) vers la cadence en Mi♭ mineur (4 voix)."
  ],
  [
    "Die Meistersinger — Prélude, thème des Maîtres & modulation à la médiante (I - V - vi - iii - IV - I - V7/III# - III#)",
    "R. Wagner", "Die Meistersinger von Nürnberg WWV 96", "Opéra romantique", "C",
    "C3 G3 C4 E4 | G2 G3 B3 D4 | A2 E3 A3 C4 | E2 G3 B3 E4 | F2 F3 A3 C4 | C3 G3 C4 E4 | B2 F#3 A3 D#4 | E2 G#3 B3 E4",
    "Acte I, Prélude, mesures 1 à 4 (thème solennel des Maîtres en Do majeur) et bascule modulante vers la médiante majeure Mi (pôle tonal du thème de Walther, mes. 89–97) via V7/III# (Si7 → Mi, 4 voix)."
  ],

  // --- RICHARD WAGNER : LOT 3 (15/25 — WALKÜRE, SIEGFRIED-IDYLL, HOLLÄNDER & TRAUERMARSCH) ---
  [
    "Die Walküre — Annonce de la mort / Todesverkündigung (i - iv6 - iiø7 - V7 - VI - V7 - i)",
    "R. Wagner", "Die Walküre WWV 86B", "Opéra romantique", "F#m",
    "F#2 C#3 A3 F#4 | D3 B3 D4 F#4 | G#2 B3 D4 F#4 | C#3 B3 C#4 E#4 | D3 F#3 A3 F#4 | C#3 B3 C#4 E#4 | F#2 A3 C#4 F#4",
    "Acte II, Scène 4, mesures 1 à 12 (Sehr feierlich und gemessen — entrée de Brünnhilde et motif du Destin) — Progression sombre en Fa♯ mineur centrée sur l'accord demi-diminué iiø7 (Sol♯ø7) et la cadence rompue Do♯7 → Ré majeur (4 voix)."
  ],
  [
    "Die Walküre — Feu magique / Feuerzauber, cycle de tierces majeures (I - bVI - III# - I - iv - V7 - I)",
    "R. Wagner", "Die Walküre WWV 86B", "Opéra romantique", "E",
    "E3 G#3 B3 E4 | C3 G3 C4 E4 | G#2 G#3 B#3 D#4 | E2 G#3 B3 E4 | A2 A3 C4 E4 | B2 A3 B3 D#4 | E2 G#3 B3 E4",
    "Acte III, Scène 3, mesures 1518 à 1530 (Wotans Abschied und Feuerzauber — enchantement du sommeil et du feu en Mi majeur) — Cycle chromatique par tierces majeures descendantes (Mi → Do → Sol♯ → Mi) suivi de l'emprunt mineur iv (Lam) et de la cadence (4 voix)."
  ],
  [
    "Siegfried-Idyll — Ouverture lyrique & chromatisme vers V (I - V6/5 - I - V6/5/IV - IV - vii°7/V - I6/4 - V7 - I)",
    "R. Wagner", "Siegfried-Idyll WWV 103", "Romantique", "E",
    "E3 G#3 B3 E4 | D#3 F#3 A3 B3 | E3 G#3 B3 E4 | G#2 E3 B3 D4 | A2 E3 A3 C#4 | A#2 E3 G3 C#4 | B2 E3 G#3 B3 | B2 D#3 A3 B3 | E2 E3 G#3 B3",
    "Ruhig bewegt, mesures 1 à 14 (exposition intime aux cordes en Mi majeur) — Montée chromatique caractéristique à la basse (Sol♯–La–La♯–Si) via V6/5/IV (Mi7/Sol♯) et la septième diminuée secondaire La♯°7 avant la cadence (4 voix)."
  ],
  [
    "Der fliegende Holländer — Ouverture, quintes à vide & Napolitaine (i5 - i - VI - bII6 - vii°7/V - i6/4 - V7 - i)",
    "R. Wagner", "Der fliegende Holländer WWV 63", "Opéra romantique", "Dm",
    "D2 A2 D3 A3 | D3 A3 D4 F4 | Bb2 F3 Bb3 D4 | G2 G3 Bb3 Eb4 | G#2 F3 B3 D4 | A2 F3 A3 D4 | A2 G3 A3 C#4 | D3 F3 A3 D4",
    "Ouverture (Allegro con brio), mesures 1 à 18 (motif du Hollandais aux cors et bassons en Ré mineur) — Quinte à vide initiale (Ré–La) débouchant sur Ré mineur, la sous-médiante Si♭, la sixte napolitaine (Mi♭/Sol) et la septième diminuée vers la dominante (4 voix)."
  ],
  [
    "Götterdämmerung — Marche funèbre de Siegfried, pivot enharmonique (i - VI - bII6 - bV - vii°7/V - i6/4 - V7 - i)",
    "R. Wagner", "Götterdämmerung WWV 86D", "Opéra post-romantique", "Cm",
    "C3 G3 C4 Eb4 | Ab2 Ab3 C4 Eb4 | F2 Ab3 Db4 F4 | Gb2 Bb3 Db4 Gb4 | F#2 A3 C4 Eb4 | G2 G3 C4 Eb4 | G2 G3 B3 F4 | C3 G3 C4 Eb4",
    "Acte III, Scène 2, mesures 1 à 16 (Trauermarsch — Sehr feierlich en Do mineur) — Descente tragique vers la région napolitaine (Ré♭/Fa) et le triton Sol♭ majeur, réinterprété par pivot enharmonique (Sol♭ = Fa♯) en septième diminuée vers la dominante Sol7 (4 voix)."
  ],

  // --- RICHARD WAGNER : LOT 4 (20/25 — TRISTAN II, PARSIFAL III, MEISTERSINGER III, SIEGFRIED III & LOHENGRIN II) ---
  [
    "Tristan und Isolde — O sink hernieder, nuit d'amour & modulation en Do♭ (I - iiø4/2/I - I - bVI - V7/bIII - bIII - V7 - I)",
    "R. Wagner", "Tristan und Isolde WWV 90", "Opéra romantique", "Ab",
    "Ab2 Eb3 Ab3 C4 | Ab2 Fb3 Bb3 Db4 | Ab2 Eb3 Ab3 C4 | Fb2 Fb3 Ab3 Cb4 | Gb2 Fb3 Bb3 Db4 | Cb3 Eb3 Gb3 Cb4 | Eb2 Eb3 G3 Db4 | Ab2 Eb3 Ab3 C4",
    "Acte II, Scène 2, mesures 1082 à 1095 (Sehr mäßig — duo d'amour « O sink hernieder, Nacht der Liebe » en La♭ majeur) — Accord demi-diminué sur pédale de tonique (iiø4/2 sur La♭), puis glissement chromatique vers la sous-médiante bémol Fa♭ et le degré bIII (Do♭ majeur) avant le retour sur Mi♭7 → La♭ (4 voix)."
  ],
  [
    "Parsifal — Enchantement du Vendredi Saint / Karfreitagszauber (I - IV6/4 - I - vi7 - bVI - iv - V7 - I)",
    "R. Wagner", "Parsifal WWV 111", "Opéra post-romantique", "B",
    "B2 F#3 B3 D#4 | B2 G#3 B3 E4 | B2 F#3 B3 D#4 | G#2 F#3 B3 D#4 | G2 G3 B3 D4 | E2 G3 B3 E4 | F#2 F#3 A#3 E4 | B2 F#3 B3 D#4",
    "Acte III, Scène 1, mesures 580 à 596 (Sehr ruhig — motif du Vendredi Saint au hautbois et aux cordes en Si majeur) — Balancement pastoral sur pédale de Si, puis bascule chromatique par tierce (Sol♯m7 → Sol majeur avec note commune Si) vers l'emprunt mineur iv (Mim) et la cadence en Si majeur (4 voix)."
  ],
  [
    "Die Meistersinger — Quintette « Selig, wie die Sonne » (I - IV6/4 - I - V4/2/IV - IV6 - ii6/5 - I6/4 - V7 - I)",
    "R. Wagner", "Die Meistersinger von Nürnberg WWV 96", "Opéra romantique", "Gb",
    "Gb2 Db3 Gb3 Bb3 | Gb2 Eb3 Gb3 Cb4 | Gb2 Db3 Gb3 Bb3 | Fb2 Db3 Gb3 Bb3 | Eb2 Eb3 Gb3 Cb4 | Cb3 Gb3 Ab3 Eb4 | Db3 Gb3 Bb3 Db4 | Db3 F3 Cb4 Db4 | Gb2 Gb3 Bb3 Db4",
    "Acte III, Scène 4, mesures 1 à 14 (Sehr ruhig — Quintette d'Eva, Walther, Sachs, David et Magdalene en Sol♭ majeur) — Pédale initiale de tonique suivie de la descente de basse Sol♭–Fa♭–Mi♭ (V4/2/IV → IV6) et d'une cadence ample par ii6/5 et I6/4–V7–I (4 voix)."
  ],
  [
    "Siegfried — Réveil de Brünnhilde « Heil dir, Sonne! » (iii - I - vi - IV - bVI - I6/4 - V7 - I)",
    "R. Wagner", "Siegfried WWV 86C", "Opéra romantique", "C",
    "E3 G3 B3 E4 | C3 G3 C4 E4 | A2 E3 A3 C4 | F2 F3 A3 C4 | Ab2 C3 Eb3 C4 | G2 E3 G3 C4 | G2 F3 G3 B3 | C3 E3 G3 C4",
    "Acte III, Scène 3, mesures 792 à 804 (Langsam — accords lumineux du réveil de Brünnhilde aux bois et cordes en Do majeur) — Ouverture célèbre sur la médiante Mi mineur glissant vers Do majeur, puis élargissement par la médiante chromatique La♭ majeur (bVI) avant la cadence (4 voix)."
  ],
  [
    "Lohengrin — Acte II, scène d'Ortrud et Telramund (i - bII6 - vii°7/V - v - Ger+6 - i6/4 - V7 - i)",
    "R. Wagner", "Lohengrin WWV 75", "Opéra romantique", "F#m",
    "F#2 C#3 F#3 A3 | B2 D3 G3 B3 | B#2 D#3 F#3 A3 | C#3 E3 G#3 C#4 | D3 F#3 A3 B#3 | C#3 F#3 A3 C#4 | C#3 E#3 B3 C#4 | F#2 F#3 A3 C#4",
    "Acte II, Scène 1, mesures 1 à 16 (Langsam — ouverture nocturne aux violoncelles, contrebasses et cor anglais en Fa♯ mineur) — Harmonie sinueuse mêlant sixte napolitaine (Sol/Si), septième diminuée ascendante vers la dominante mineure (Do♯m) et sixte augmentée allemande (Ré–Fa♯–La–Si♯) avant la cadence (4 voix)."
  ],

  // --- RICHARD WAGNER : LOT 5 (25/25 — WESENDONCK, MEISTERSINGER III, WALKÜRE I, PARSIFAL III & TRISTAN III) ---
  [
    "Wesendonck-Lieder — « Im Treibhaus », étude pour Tristan (i - VI - bII6 - vii°7/V - i6/4 - V7 - i)",
    "R. Wagner", "Wesendonck-Lieder WWV 91, n° 3 (Im Treibhaus)", "Lied romantique", "Dm",
    "D3 F3 A3 D4 | Bb2 F3 Bb3 D4 | G2 G3 Bb3 Eb4 | G#2 F3 B3 D4 | A2 F3 A3 D4 | A2 G3 A3 C#4 | D3 F3 A3 D4",
    "Langsam und schwer, mesures 1 à 12 (prélude et première phrase en Ré mineur, esquisse de l'Acte III de Tristan) — Soupirs chromatiques vers la sixte napolitaine (Mi♭/Sol) et la septième diminuée ascendante (Sol♯°7) avant la cadence en Ré mineur (4 voix)."
  ],
  [
    "Die Meistersinger — Prélude de l'Acte III, choral de Sachs (I - V6 - vi - V6/5/ii - ii - V6/5/V - V7 - I)",
    "R. Wagner", "Die Meistersinger von Nürnberg WWV 96", "Opéra romantique", "G",
    "G2 D3 B3 D4 | F#2 D3 A3 D4 | E2 E3 G3 B3 | G#2 E3 B3 D4 | A2 E3 A3 C4 | C#3 G3 A3 E4 | D3 F#3 C4 D4 | G2 G3 B3 D4",
    "Acte III, Prélude, mesures 1 à 14 (Sehr mäßig — méditation des violoncelles et choral des cuivres en Sol majeur) — Basse expressive Sol–Fa♯–Mi–Sol♯–La–Do♯–Ré–Sol enchaînant dominantes secondaires en premier renversement vers ii (Lam) et V (Ré7) (4 voix)."
  ],
  [
    "Die Walküre — « Winterstürme », printemps & Sixte allemande (I - IV6/4 - I - V6/5/ii - ii - Ger+6 - I6/4 - V7 - I)",
    "R. Wagner", "Die Walküre WWV 86B", "Opéra romantique", "Bb",
    "Bb2 F3 Bb3 D4 | Bb2 G3 Bb3 Eb4 | Bb2 F3 Bb3 D4 | B2 F3 G3 D4 | C3 Eb3 G3 C4 | Gb2 E3 Bb3 Db4 | F2 F3 Bb3 D4 | F2 Eb3 A3 C4 | Bb2 D3 F3 Bb3",
    "Acte I, Scène 3, mesures 1158 à 1172 (Mäßig bewegt — chant de printemps de Siegmund « Winterstürme wichen dem Wonnemond » en Si♭ majeur) — Balancement initial sur pédale de Si♭, inflexion chromatique vers Dom (V6/5/ii) et sixte augmentée allemande (Sol♭–Mi♮–Si♭–Ré♭) résolue sur I6/4–V7–I (4 voix)."
  ],
  [
    "Parsifal — Prélude de l'Acte III, errance chromatique (i - V4/2/iv - iv6 - bII6 - vii°7/V - i6/4 - V7 - i)",
    "R. Wagner", "Parsifal WWV 111", "Opéra post-romantique", "Bbm",
    "Bb2 F3 Bb3 Db4 | Ab2 F3 Bb3 D4 | Gb2 Gb3 Bb3 Eb4 | Eb2 Gb3 Cb4 Eb4 | E2 G3 Bb3 Db4 | F2 F3 Bb3 Db4 | F2 Eb3 A3 C4 | Bb2 Db3 F3 Bb3",
    "Acte III, Prélude, mesures 1 à 12 (Sehr langsam — errance solitaire de Parsifal aux cordes en Si♭ mineur) — Basse descendante Si♭–La♭–Sol♭–Mi♭ glissant par V4/2/iv (Si♭7/La♭), la sixte napolitaine (Do♭/Mi♭) et la septième diminuée Mi°7 vers la cadence en Si♭ mineur (4 voix)."
  ],
  [
    "Tristan und Isolde — Prélude de l'Acte III, solitude de Kareol (i - iiø4/2/i - VI6 - bII6 - vii°7/V - i6/4 - V7 - i)",
    "R. Wagner", "Tristan und Isolde WWV 90", "Opéra romantique", "Fm",
    "F2 C3 F3 Ab3 | F2 Db3 G3 Bb3 | F2 Db3 Ab3 Db4 | Bb2 Gb3 Bb3 Db4 | B2 F3 Ab3 D4 | C3 F3 Ab3 C4 | C3 E3 Bb3 C4 | F2 F3 Ab3 C4",
    "Acte III, Prélude, mesures 1 à 12 (Mäßig langsam — désolation de Kareol aux cordes en Fa mineur) — Accord demi-diminué sur pédale de tonique (Solø4/2 sur Fa), glissement vers Ré♭/Fa puis la sixte napolitaine (Sol♭/Si♭) et Si°7 avant la cadence en Fa mineur (4 voix)."
  ]
];