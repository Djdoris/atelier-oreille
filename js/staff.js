/* =========================================================================
   MODULE GRAVURE : BRAVURA (SMuFL) + SECOURS VECTORIEL SVG HORS-LIGNE
   ========================================================================= */
let bravuraReady = false;

const SMUFL = {
  gClef: "\uE050",
  cClef: "\uE05C",
  fClef: "\uE062",
  timeSig0: 0xE080,
  noteheadWhole: "\uE0A2",
  noteheadHalf: "\uE0A3",
  noteheadBlack: "\uE0A4",
  flag8thUp: "\uE240",
  flag8thDown: "\uE241",
  flag16thUp: "\uE242",
  flag16thDown: "\uE243",
  accFlat: "\uE260",
  accNatural: "\uE261",
  accSharp: "\uE262",
  accDoubleSharp: "\uE263",
  accDoubleFlat: "\uE264",
  restWhole: "\uE4E3",
  restHalf: "\uE4E4",
  restQuarter: "\uE4E5",
  rest8th: "\uE4E6",
  rest16th: "\uE4E7"
};

let bravuraInitPromise = null;

function markBravuraReady() {
  if (bravuraReady) return;
  bravuraReady = true;
  if (typeof currentView !== "undefined" && currentView !== "home" && typeof renderMainStaff === "function") {
    renderMainStaff();
  }
}

/**
 * Charge la police musicale Bravura (SMuFL) de manière fiable sur Safari iPadOS :
 * 1) cible explicitement un glyphe SMuFL ("\uE050") pour éviter les faux négatifs WebKit ;
 * 2) bascule sur l'API FontFace si le @font-face CSS n'a pas encore déclenché le chargement.
 */
function initBravuraFont() {
  if (bravuraReady || typeof document === "undefined" || !document.fonts) return;
  if (bravuraInitPromise) return bravuraInitPromise;

  bravuraInitPromise = (async () => {
    try {
      if (document.fonts.ready) {
        await document.fonts.ready;
      }
      if (typeof document.fonts.load === "function") {
        const loaded = await document.fonts.load('40px "Bravura"', SMUFL.gClef);
        if (
          (loaded && loaded.some(f => f.status === "loaded")) ||
          (typeof document.fonts.check === "function" && document.fonts.check('40px "Bravura"', SMUFL.gClef))
        ) {
          markBravuraReady();
          return;
        }
      }
    } catch (_) {}

    // Secours direct via FontFace API (fiable sur iPadOS Safari pour les glyphes SMuFL)
    if (typeof FontFace !== "undefined") {
      const sources = [
        { url: "fonts/Bravura.woff2", format: "woff2" },
        { url: "https://cdn.jsdelivr.net/gh/steinbergmedia/bravura@master/redist/woff/Bravura.woff2", format: "woff2" },
        { url: "https://cdn.jsdelivr.net/gh/steinbergmedia/bravura@master/redist/woff/Bravura.woff", format: "woff" }
      ];
      for (const src of sources) {
        try {
          const face = new FontFace("Bravura", `url("${src.url}") format("${src.format}")`);
          const loadedFace = await face.load();
          document.fonts.add(loadedFace);
          markBravuraReady();
          return;
        } catch (_) {
          // Passe automatiquement à la source suivante
        }
      }
    }

    bravuraInitPromise = null;
  })();

  return bravuraInitPromise;
}

initBravuraFont();
if (typeof window !== "undefined") {
  window.addEventListener("load", () => {
    if (!bravuraReady) initBravuraFont();
  });
}

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function renderSmuflGlyph(svg, glyph, x, y, S, color = "#0f172a", anchor = "middle") {
  const t = createSvgEl("text", {
    x,
    y,
    "font-family": "Bravura",
    "font-size": String(4 * S),
    "text-anchor": anchor,
    fill: color,
    "pointer-events": "none"
  });
  t.textContent = glyph;
  svg.appendChild(t);
  return t;
}

function midiToDiatonicInfo(midi, preferFlats = activeKeyObj.preferFlats, keyObj = activeKeyObj, pcSpelling = null) {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const sigMap = keyObj && keyObj.mode !== "atonal" ? getKeySigAccidentalMap(keyObj.fifths || 0) : [0, 0, 0, 0, 0, 0, 0];

  if (pcSpelling && pcSpelling[pc]) {
    const sp = pcSpelling[pc];
    let octAdj = octave;
    const expectedPc = DIATONIC_NATURAL_PCS[sp.step] + sp.accOffset;
    if (expectedPc < 0) octAdj += 1;
    else if (expectedPc >= 12) octAdj -= 1;
    const neededAcc = sp.accOffset === sigMap[sp.step] ? null : (sp.accOffset === 0 ? "n" : sp.accStr);
    return { diatonicIndex: octAdj * 7 + sp.step, step: sp.step, accOffset: sp.accOffset, accidental: neededAcc, midi };
  }

  for (let step = 0; step < 7; step++) {
    const sounded = (DIATONIC_NATURAL_PCS[step] + sigMap[step] + 12) % 12;
    if (sounded === pc) {
      let octAdj = octave;
      if (DIATONIC_NATURAL_PCS[step] + sigMap[step] < 0) octAdj += 1;
      else if (DIATONIC_NATURAL_PCS[step] + sigMap[step] >= 12) octAdj -= 1;
      return { diatonicIndex: octAdj * 7 + step, step, accOffset: sigMap[step], accidental: null, midi };
    }
  }

  const fallback = preferFlats
    ? [{ s: 0, a: 0 }, { s: 1, a: -1 }, { s: 1, a: 0 }, { s: 2, a: -1 }, { s: 2, a: 0 }, { s: 3, a: 0 }, { s: 4, a: -1 }, { s: 4, a: 0 }, { s: 5, a: -1 }, { s: 5, a: 0 }, { s: 6, a: -1 }, { s: 6, a: 0 }]
    : [{ s: 0, a: 0 }, { s: 0, a: 1 }, { s: 1, a: 0 }, { s: 1, a: 1 }, { s: 2, a: 0 }, { s: 3, a: 0 }, { s: 3, a: 1 }, { s: 4, a: 0 }, { s: 4, a: 1 }, { s: 5, a: 0 }, { s: 5, a: 1 }, { s: 6, a: 0 }];
  const chosen = fallback[pc];
  const accNeeded = chosen.a === sigMap[chosen.s] ? null : (chosen.a === 0 ? "n" : accOffsetToStr(chosen.a));
  return { diatonicIndex: octave * 7 + chosen.s, step: chosen.s, accOffset: chosen.a, accidental: accNeeded, midi };
}

/**
 * Accolade de piano calligraphiée pleine (effilée aux pointes, galbée dans les courbes).
 */
function renderPianoBrace(svg, x, topY, bottomY) {
  const midY = (topY + bottomY) / 2;
  const h = bottomY - topY;
  const w = Math.min(13.5, Math.max(9.5, h * 0.075));
  const d = [
    `M ${x} ${topY}`,
    `C ${x - w * 1.15} ${topY + h * 0.08}, ${x - w * 0.15} ${midY - h * 0.13}, ${x - w} ${midY}`,
    `C ${x - w * 0.15} ${midY + h * 0.13}, ${x - w * 1.15} ${bottomY - h * 0.08}, ${x} ${bottomY}`,
    `C ${x - w * 0.85} ${bottomY - h * 0.09}, ${x + w * 0.12} ${midY + h * 0.14}, ${x - w * 0.72} ${midY}`,
    `C ${x + w * 0.12} ${midY - h * 0.14}, ${x - w * 0.85} ${topY + h * 0.09}, ${x} ${topY}`,
    "Z"
  ].join(" ");
  svg.appendChild(createSvgEl("path", { d, fill: "#0f172a" }));
}

function renderTrebleClef(svg, x, bottomLineY, S) {
  if (bravuraReady) {
    renderSmuflGlyph(svg, SMUFL.gClef, x, bottomLineY - S, S, "#0f172a", "middle");
    return;
  }
  const g = createSvgEl("g", {
    transform: `translate(${x}, ${bottomLineY}) scale(${S / 10})`,
    fill: "#0f172a"
  });
  g.appendChild(createSvgEl("path", {
    d: "M 1.4 -53.2 L 2.9 -52.8 L -0.4 13.6 C -0.8 18.8, -5.6 20.6, -8.8 18.2 C -10.8 16.7, -10.9 13.4, -8.8 11.8 C -6.8 10.4, -4.2 11.6, -4.4 14.0 C -4.6 15.8, -6.2 16.5, -7.2 16.0 C -5.4 18.0, -2.0 16.8, -1.8 13.0 Z"
  }));
  g.appendChild(createSvgEl("path", {
    d: [
      "M 2.2 -53.5",
      "C 8.2 -50.8, 9.6 -40.5, 4.2 -32.2",
      "C 0.6 -26.8, -6.4 -21.2, -9.8 -14.8",
      "C -13.0 -8.8, -11.4 0.8, -2.2 2.4",
      "C 6.2 3.8, 12.6 -2.6, 11.8 -10.4",
      "C 11.1 -17.2, 5.2 -21.4, -1.0 -20.2",
      "C -6.4 -19.2, -8.6 -13.6, -6.2 -9.0",
      "C -4.6 -5.8, -0.8 -4.8, 1.4 -6.6",
      "C -1.2 -6.6, -3.2 -8.6, -3.4 -11.2",
      "C -3.6 -14.4, -0.8 -16.8, 2.4 -16.4",
      "C 6.4 -15.9, 8.8 -12.0, 8.4 -7.8",
      "C 8.0 -2.4, 3.2 0.8, -1.8 0.0",
      "C -7.6 -0.9, -9.6 -7.6, -6.8 -13.2",
      "C -3.8 -19.2, 3.0 -24.4, 6.8 -30.6",
      "C 10.6 -36.8, 10.2 -48.0, 2.2 -53.5",
      "Z"
    ].join(" ")
  }));
  svg.appendChild(g);
}

function renderCClef(svg, x, bottomLineY, S, lineNum = 3) {
  if (bravuraReady) {
    renderSmuflGlyph(svg, SMUFL.cClef, x, bottomLineY - (lineNum - 1) * S, S, "#0f172a", "middle");
    return;
  }
  const cy = -(lineNum - 1) * 10;
  const g = createSvgEl("g", {
    transform: `translate(${x}, ${bottomLineY}) scale(${S / 10})`,
    fill: "#0f172a"
  });
  g.appendChild(createSvgEl("rect", { x: -9.8, y: cy - 20.0, width: 3.6, height: 40.0 }));
  g.appendChild(createSvgEl("rect", { x: -4.4, y: cy - 20.0, width: 1.25, height: 40.0 }));
  [1, -1].forEach(dir => {
    const sy = y => cy - dir * y;
    const d = [
      `M -2.8 ${sy(0)}`,
      `C 0.8 ${sy(1.4)}, 4.2 ${sy(4.6)}, 5.2 ${sy(8.8)}`,
      `C 6.4 ${sy(13.8)}, 4.2 ${sy(17.8)}, 0.8 ${sy(17.6)}`,
      `C -1.2 ${sy(17.5)}, -2.0 ${sy(16.0)}, -1.6 ${sy(14.5)}`,
      `C -0.4 ${sy(15.4)}, 1.6 ${sy(14.8)}, 2.0 ${sy(13.0)}`,
      `C 2.4 ${sy(11.0)}, 0.8 ${sy(9.4)}, -1.2 ${sy(9.8)}`,
      `C -3.2 ${sy(10.2)}, -3.8 ${sy(12.6)}, -3.0 ${sy(15.2)}`,
      `C -1.8 ${sy(18.8)}, 2.2 ${sy(20.6)}, 6.0 ${sy(19.2)}`,
      `C 10.6 ${sy(17.4)}, 11.8 ${sy(11.4)}, 9.2 ${sy(6.2)}`,
      `C 7.0 ${sy(2.0)}, 2.2 ${sy(0.4)}, -2.8 ${sy(0)}`,
      "Z"
    ].join(" ");
    g.appendChild(createSvgEl("path", { d }));
  });
  svg.appendChild(g);
}

function renderBassClef(svg, x, bottomLineY, S, lineNum = 4) {
  if (bravuraReady) {
    renderSmuflGlyph(svg, SMUFL.fClef, x, bottomLineY - (lineNum - 1) * S, S, "#0f172a", "middle");
    return;
  }
  const fY = -(lineNum - 1) * 10;
  const g = createSvgEl("g", {
    transform: `translate(${x}, ${bottomLineY}) scale(${S / 10})`,
    fill: "#0f172a"
  });
  g.appendChild(createSvgEl("path", {
    d: [
      `M -5.4 ${fY - 3.6}`,
      `C -7.8 ${fY - 3.6}, -9.2 ${fY - 1.6}, -9.2 ${fY + 0.6}`,
      `C -9.2 ${fY + 3.4}, -6.8 ${fY + 5.0}, -4.4 ${fY + 4.4}`,
      `C -2.0 ${fY + 3.8}, -1.0 ${fY + 1.4}, -1.8 ${fY - 0.8}`,
      `C -2.4 ${fY - 2.4}, -4.2 ${fY - 3.0}, -5.6 ${fY - 2.2}`,
      `C -4.8 ${fY - 5.6}, -1.6 ${fY - 8.2}, 2.0 ${fY - 7.8}`,
      `C 5.8 ${fY - 7.4}, 7.6 ${fY - 3.6}, 7.2 ${fY + 1.4}`,
      `C 6.6 ${fY + 9.2}, 0.6 ${fY + 17.8}, -9.2 ${fY + 23.8}`,
      `L -8.6 ${fY + 25.0}`,
      `C 3.2 ${fY + 19.6}, 10.8 ${fY + 10.6}, 11.4 ${fY + 0.8}`,
      `C 11.9 ${fY - 6.2}, 7.2 ${fY - 10.4}, 1.6 ${fY - 10.2}`,
      `C -3.2 ${fY - 10.0}, -6.6 ${fY - 7.2}, -5.4 ${fY - 3.6}`,
      "Z"
    ].join(" ")
  }));
  g.appendChild(createSvgEl("circle", { cx: 15.2, cy: fY - 4.8, r: 2.1 }));
  g.appendChild(createSvgEl("circle", { cx: 15.2, cy: fY + 4.8, r: 2.1 }));
  svg.appendChild(g);
}

function renderAccidental(svg, type, x, y, S, color = "#0f172a") {
  if (bravuraReady) {
    const map = {
      "#": SMUFL.accSharp,
      "b": SMUFL.accFlat,
      "n": SMUFL.accNatural,
      "##": SMUFL.accDoubleSharp,
      "bb": SMUFL.accDoubleFlat
    };
    if (map[type]) {
      renderSmuflGlyph(svg, map[type], x, y, S, color, "middle");
      return;
    }
  }
  const g = createSvgEl("g", {
    transform: `translate(${x}, ${y}) scale(${S / 10})`,
    fill: color
  });
  if (type === "#") {
    g.appendChild(createSvgEl("rect", { x: -3.2, y: -13.2, width: 1.25, height: 27.8 }));
    g.appendChild(createSvgEl("rect", { x: 1.95, y: -14.6, width: 1.25, height: 27.8 }));
    g.appendChild(createSvgEl("polygon", { points: "-5.2,-6.0 5.2,-8.4 5.2,-5.4 -5.2,-3.0" }));
    g.appendChild(createSvgEl("polygon", { points: "-5.2,5.4 5.2,3.0 5.2,6.0 -5.2,8.4" }));
  } else if (type === "b") {
    g.appendChild(createSvgEl("path", {
      d: [
        "M -4.2 -17.8 L -2.8 -17.8 L -2.8 -2.6",
        "C -0.4 -5.2, 3.8 -5.4, 5.0 -2.2",
        "C 6.2 1.0, 3.2 4.8, -4.2 7.2",
        "Z",
        "M -2.8 -0.6 L -2.8 4.8",
        "C 0.6 3.2, 2.5 0.6, 2.0 -1.6",
        "C 1.6 -3.2, -0.8 -2.4, -2.8 -0.6",
        "Z"
      ].join(" "),
      "fill-rule": "evenodd"
    }));
  } else if (type === "n") {
    g.appendChild(createSvgEl("rect", { x: -3.3, y: -14.2, width: 1.2, height: 21.6 }));
    g.appendChild(createSvgEl("rect", { x: 2.1, y: -7.4, width: 1.2, height: 21.6 }));
    g.appendChild(createSvgEl("polygon", { points: "-3.3,-5.6 3.3,-7.6 3.3,-4.6 -3.3,-2.6" }));
    g.appendChild(createSvgEl("polygon", { points: "-3.3,4.6 3.3,2.6 3.3,5.6 -3.3,7.6" }));
  } else if (type === "##") {
    g.appendChild(createSvgEl("path", {
      d: "M -5.2 -5.2 L -2.0 -5.2 L 0 -2.0 L 2.0 -5.2 L 5.2 -5.2 L 5.2 -2.0 L 2.0 0 L 5.2 2.0 L 5.2 5.2 L 2.0 5.2 L 0 2.0 L -2.0 5.2 L -5.2 5.2 L -5.2 2.0 L -2.0 0 L -5.2 -2.0 Z"
    }));
  } else if (type === "bb") {
    renderAccidental(svg, "b", x - 0.38 * S, y, S, color);
    renderAccidental(svg, "b", x + 0.36 * S, y, S, color);
    return;
  }
  svg.appendChild(g);
}

function renderKeySignature(svg, clefId, fifths, startX, bottomLineY, S) {
  if (!fifths || fifths === 0) return 0;
  const posDef = KEY_SIG_POSITIONS[clefId] || KEY_SIG_POSITIONS.treble;
  const isSharp = fifths > 0;
  const count = Math.min(7, Math.abs(fifths));
  const steps = isSharp ? posDef.sharps : posDef.flats;
  const spacing = isSharp ? 1.12 * S : 0.98 * S;
  for (let i = 0; i < count; i++) {
    const y = bottomLineY - steps[i] * (S / 2);
    renderAccidental(svg, isSharp ? "#" : "b", startX + i * spacing, y, S, "#0f172a");
  }
  return count * spacing + 0.7 * S;
}

function renderMusicDigit(svg, digit, cx, cy, S) {
  const num = Number(digit);
  if (bravuraReady && Number.isInteger(num) && num >= 0 && num <= 9) {
    renderSmuflGlyph(svg, String.fromCharCode(SMUFL.timeSig0 + num), cx, cy, S, "#0f172a", "middle");
    return;
  }
  const dStr = String(digit);
  const g = createSvgEl("g", {
    transform: `translate(${cx}, ${cy}) scale(${S / 10})`,
    fill: "#0f172a"
  });
  if (dStr === "2") {
    g.appendChild(createSvgEl("path", {
      d: "M -6.4 -4.2 C -6.4 -7.8, -3.0 -9.6, 0.8 -9.6 C 4.8 -9.6, 7.2 -7.4, 7.2 -4.2 C 7.2 -1.0, 4.4 1.0, 0.2 3.2 C -1.8 4.2, -3.2 5.2, -3.8 6.2 C -1.6 5.4, 1.4 5.4, 3.8 6.2 C 5.2 6.6, 6.2 5.8, 6.8 4.4 L 7.6 4.8 C 7.0 7.8, 5.2 9.6, 2.4 9.6 C -0.2 9.6, -2.4 8.2, -4.4 8.2 C -5.6 8.2, -6.4 8.8, -6.8 9.6 L -7.4 9.4 C -7.2 6.2, -5.2 3.6, -1.6 1.2 C 1.8 -1.0, 3.4 -2.6, 3.4 -4.8 C 3.4 -7.0, 1.8 -8.2, -0.4 -8.2 C -2.6 -8.2, -4.0 -7.0, -3.8 -5.4 C -2.4 -5.6, -1.4 -4.4, -1.6 -3.0 C -1.8 -1.6, -3.4 -1.0, -4.8 -1.6 C -6.0 -2.0, -6.4 -3.0, -6.4 -4.2 Z"
    }));
  } else if (dStr === "3") {
    g.appendChild(createSvgEl("path", {
      d: "M -5.8 -5.2 C -5.6 -8.0, -2.6 -9.6, 0.8 -9.6 C 4.6 -9.6, 7.0 -7.8, 7.0 -5.0 C 7.0 -2.8, 5.4 -1.2, 2.6 -0.6 C 6.0 0.0, 7.8 2.0, 7.8 4.6 C 7.8 7.8, 4.6 9.8, 0.2 9.8 C -4.0 9.8, -7.2 7.8, -7.2 5.0 C -7.2 3.4, -6.0 2.4, -4.4 2.4 C -3.0 2.4, -2.0 3.4, -2.2 4.8 C -2.4 5.8, -3.4 6.4, -4.4 6.4 C -3.6 7.8, -1.8 8.4, 0.2 8.4 C 2.6 8.4, 4.0 6.8, 4.0 4.4 C 4.0 1.8, 2.2 0.2, -1.2 0.2 L -2.6 0.2 L -2.6 -1.2 L -1.2 -1.2 C 1.8 -1.2, 3.4 -2.6, 3.4 -5.0 C 3.4 -7.0, 2.0 -8.2, 0.0 -8.2 C -2.0 -8.2, -3.4 -7.4, -3.6 -6.2 C -2.4 -6.0, -1.8 -5.0, -2.0 -3.8 C -2.2 -2.6, -3.6 -2.2, -4.8 -2.8 C -5.6 -3.2, -5.8 -4.2, -5.8 -5.2 Z"
    }));
  } else if (dStr === "4") {
    g.appendChild(createSvgEl("path", {
      d: "M 1.2 -9.6 L 4.4 -9.6 L 4.4 2.8 L 7.8 2.8 L 7.8 4.8 L 4.4 4.8 L 4.4 7.0 C 4.4 8.2, 5.2 8.6, 6.8 8.6 L 6.8 9.6 L -1.8 9.6 L -1.8 8.6 C -0.2 8.6, 0.8 8.2, 0.8 7.0 L 0.8 4.8 L -7.6 4.8 L -7.6 3.0 C -4.0 -1.2, -1.0 -5.4, 1.2 -9.6 Z M 0.8 -5.2 C -1.4 -2.2, -3.6 0.4, -5.4 2.8 L 0.8 2.8 Z",
      "fill-rule": "evenodd"
    }));
  } else {
    const t = createSvgEl("text", {
      x: 0, y: 7.4, "text-anchor": "middle",
      "font-size": "21", "font-weight": "800", fill: "#0f172a",
      "font-family": "Georgia, 'Times New Roman', serif"
    });
    t.textContent = dStr;
    g.appendChild(t);
  }
  svg.appendChild(g);
}

function renderTimeSignature(svg, meter, x, bottomLineY, S) {
  if (!meter || !meter.num || !meter.den) return;
  const drawNum = (val, cy) => {
    const str = String(val);
    if (str.length === 1) {
      renderMusicDigit(svg, str, x, cy, S);
    } else {
      const stepX = 1.45 * S;
      const startX = x - ((str.length - 1) * stepX) / 2;
      for (let i = 0; i < str.length; i++) {
        renderMusicDigit(svg, str[i], startX + i * stepX, cy, S);
      }
    }
  };
  drawNum(meter.num, bottomLineY - 3.0 * S);
  drawNum(meter.den, bottomLineY - 1.0 * S);
}

function renderRestGlyph(svg, durationBeats, x, bottomLineY, S, color = "#0f172a") {
  const dur = durationBeats || 1;
  const isDotted = dur === 0.75 || dur === 1.5 || dur === 3;

  if (bravuraReady) {
    if (dur >= 4) {
      renderSmuflGlyph(svg, SMUFL.restWhole, x, bottomLineY - 3.0 * S, S, color, "middle");
    } else if (dur >= 2) {
      renderSmuflGlyph(svg, SMUFL.restHalf, x, bottomLineY - 2.0 * S, S, color, "middle");
    } else if (dur >= 1) {
      renderSmuflGlyph(svg, SMUFL.restQuarter, x, bottomLineY - 2.0 * S, S, color, "middle");
    } else if (dur >= 0.5) {
      renderSmuflGlyph(svg, SMUFL.rest8th, x, bottomLineY - 2.0 * S, S, color, "middle");
    } else {
      renderSmuflGlyph(svg, SMUFL.rest16th, x, bottomLineY - 2.0 * S, S, color, "middle");
    }
    if (isDotted) {
      svg.appendChild(createSvgEl("circle", {
        cx: x + 0.92 * S, cy: bottomLineY - 2.5 * S, r: 0.21 * S, fill: color
      }));
    }
    return;
  }

  if (dur >= 4) {
    svg.appendChild(createSvgEl("rect", {
      x: x - 0.62 * S, y: bottomLineY - 3.0 * S, width: 1.24 * S, height: 0.48 * S, rx: String(0.05 * S), fill: color
    }));
    return;
  }
  if (dur >= 2) {
    svg.appendChild(createSvgEl("rect", {
      x: x - 0.62 * S, y: bottomLineY - 2.48 * S, width: 1.24 * S, height: 0.48 * S, rx: String(0.05 * S), fill: color
    }));
    if (isDotted) {
      svg.appendChild(createSvgEl("circle", { cx: x + 0.96 * S, cy: bottomLineY - 2.5 * S, r: 0.21 * S, fill: color }));
    }
    return;
  }
  if (dur >= 1) {
    const cy = bottomLineY - 2.0 * S;
    const d = [
      `M ${x - 0.22 * S} ${cy - 1.46 * S}`,
      `C ${x + 0.04 * S} ${cy - 1.16 * S}, ${x + 0.34 * S} ${cy - 0.82 * S}, ${x + 0.44 * S} ${cy - 0.60 * S}`,
      `C ${x + 0.14 * S} ${cy - 0.34 * S}, ${x + 0.04 * S} ${cy - 0.08 * S}, ${x + 0.12 * S} ${cy + 0.16 * S}`,
      `C ${x + 0.20 * S} ${cy + 0.36 * S}, ${x + 0.34 * S} ${cy + 0.54 * S}, ${x + 0.46 * S} ${cy + 0.70 * S}`,
      `L ${x + 0.38 * S} ${cy + 0.78 * S}`,
      `C ${x + 0.16 * S} ${cy + 0.60 * S}, ${x - 0.06 * S} ${cy + 0.56 * S}, ${x - 0.16 * S} ${cy + 0.72 * S}`,
      `C ${x - 0.26 * S} ${cy + 0.88 * S}, ${x - 0.14 * S} ${cy + 1.18 * S}, ${x + 0.10 * S} ${cy + 1.38 * S}`,
      `L ${x + 0.02 * S} ${cy + 1.46 * S}`,
      `C ${x - 0.36 * S} ${cy + 1.24 * S}, ${x - 0.54 * S} ${cy + 0.90 * S}, ${x - 0.38 * S} ${cy + 0.58 * S}`,
      `C ${x - 0.26 * S} ${cy + 0.36 * S}, ${x - 0.02 * S} ${cy + 0.32 * S}, ${x + 0.18 * S} ${cy + 0.42 * S}`,
      `L ${x - 0.42 * S} ${cy - 0.14 * S}`,
      `C ${x - 0.06 * S} ${cy - 0.44 * S}, ${x + 0.04 * S} ${cy - 0.66 * S}, ${x - 0.04 * S} ${cy - 0.92 * S}`,
      `C ${x - 0.10 * S} ${cy - 1.10 * S}, ${x - 0.20 * S} ${cy - 1.26 * S}, ${x - 0.28 * S} ${cy - 1.40 * S}`,
      "Z"
    ].join(" ");
    svg.appendChild(createSvgEl("path", { d, fill: color }));
    if (isDotted) {
      svg.appendChild(createSvgEl("circle", { cx: x + 0.84 * S, cy: bottomLineY - 2.5 * S, r: 0.21 * S, fill: color }));
    }
    return;
  }
  const g = createSvgEl("g", { fill: color });
  g.appendChild(createSvgEl("circle", { cx: x - 0.22 * S, cy: bottomLineY - 2.46 * S, r: 0.27 * S }));
  if (dur < 0.5) {
    g.appendChild(createSvgEl("circle", { cx: x - 0.34 * S, cy: bottomLineY - 1.56 * S, r: 0.25 * S }));
  }
  g.appendChild(createSvgEl("path", {
    d: `M ${x - 0.18 * S} ${bottomLineY - 2.22 * S} C ${x + 0.08 * S} ${bottomLineY - 2.18 * S}, ${x + 0.26 * S} ${bottomLineY - 2.38 * S}, ${x + 0.38 * S} ${bottomLineY - 2.68 * S} L ${x - 0.14 * S} ${bottomLineY - 0.82 * S}`,
    fill: "none", stroke: color, "stroke-width": String(0.19 * S), "stroke-linecap": "round", "stroke-linejoin": "round"
  }));
  svg.appendChild(g);
}

function renderNotehead(svg, x, y, S, dur, color, isInternal = false) {
  const isWhole = dur >= 4;
  const isHalf = dur >= 2 && dur < 4;

  if (bravuraReady) {
    const glyph = isWhole ? SMUFL.noteheadWhole : (isHalf || isInternal) ? SMUFL.noteheadHalf : SMUFL.noteheadBlack;
    renderSmuflGlyph(svg, glyph, x, y, S, color, "middle");
  } else {
    const g = createSvgEl("g", { transform: `translate(${x}, ${y}) scale(${S / 10})` });
    if (isWhole) {
      g.appendChild(createSvgEl("ellipse", { cx: 0, cy: 0, rx: 8.3, ry: 5.0, fill: color }));
      g.appendChild(createSvgEl("ellipse", { cx: 0, cy: 0, rx: 4.7, ry: 3.1, transform: "rotate(26)", fill: "var(--staff-bg, #fffdf8)" }));
    } else if (isHalf || isInternal) {
      g.appendChild(createSvgEl("ellipse", { cx: 0, cy: 0, rx: 6.55, ry: 4.85, transform: "rotate(-22)", fill: color }));
      g.appendChild(createSvgEl("ellipse", { cx: 0, cy: 0, rx: 5.2, ry: 2.25, transform: "rotate(-27)", fill: "var(--staff-bg, #fffdf8)" }));
    } else {
      g.appendChild(createSvgEl("ellipse", { cx: 0, cy: 0, rx: 6.35, ry: 4.85, transform: "rotate(-22)", fill: color }));
    }
    svg.appendChild(g);
  }

  if (isInternal) {
    const parenL = createSvgEl("text", {
      x: x - 1.06 * S, y: y + 0.42 * S, "text-anchor": "middle",
      "font-size": String(1.55 * S), "font-weight": "500", fill: color,
      "font-family": "Georgia, 'Times New Roman', serif"
    });
    parenL.textContent = "(";
    svg.appendChild(parenL);
    const parenR = createSvgEl("text", {
      x: x + 1.06 * S, y: y + 0.42 * S, "text-anchor": "middle",
      "font-size": String(1.55 * S), "font-weight": "500", fill: color,
      "font-family": "Georgia, 'Times New Roman', serif"
    });
    parenR.textContent = ")";
    svg.appendChild(parenR);
  }
}

function renderNoteFlag(svg, stemX, endY, stemDown, S, color, isSixteenth = false) {
  if (bravuraReady) {
    const glyph = isSixteenth
      ? (stemDown ? SMUFL.flag16thDown : SMUFL.flag16thUp)
      : (stemDown ? SMUFL.flag8thDown : SMUFL.flag8thUp);
    renderSmuflGlyph(svg, glyph, stemX - 0.05 * S, endY, S, color, "start");
    return;
  }
  const drawSingle = yOffset => {
    const sy = stemDown ? -(S / 10) : (S / 10);
    const g = createSvgEl("g", {
      transform: `translate(${stemX}, ${endY + yOffset}) scale(${S / 10}, ${sy})`,
      fill: color
    });
    g.appendChild(createSvgEl("path", {
      d: "M -0.4 0 C 1.8 4.4, 8.2 7.8, 9.2 14.4 C 9.8 18.4, 7.6 22.8, 4.4 25.8 L 3.4 25.2 C 6.0 21.8, 7.4 18.0, 6.8 14.8 C 5.8 10.4, 1.8 8.2, -0.4 6.6 Z"
    }));
    svg.appendChild(g);
  };
  drawSingle(0);
  if (isSixteenth) drawSingle(stemDown ? -0.72 * S : 0.72 * S);
}

/**
 * Calcule l'orientation de hampe conventionnelle d'un groupe de notes sur une portée
 * (selon la note la plus éloignée de la 3e ligne, stepOffset = 4).
 */
function computeGroupStemDown(group) {
  if (!group || !group.length) return false;
  const lowest = group[0].stepOffset;
  const highest = group[group.length - 1].stepOffset;
  return (highest - 4) >= (4 - lowest);
}

/**
 * Place les secondes conjointes du bon côté de la hampe :
 * - hampe montante : note supérieure décalée à droite (+1,16 S)
 * - hampe descendante : note inférieure décalée à gauche (-1,16 S)
 */
function layoutGroupSeconds(group, stemDown, S) {
  if (!group || group.length < 2) return;
  if (!stemDown) {
    for (let i = 1; i < group.length; i++) {
      if (Math.abs(group[i].stepOffset - group[i - 1].stepOffset) <= 1 && group[i - 1].xOffset === 0) {
        group[i].xOffset = 1.16 * S;
      }
    }
  } else {
    for (let i = group.length - 2; i >= 0; i--) {
      if (Math.abs(group[i + 1].stepOffset - group[i].stepOffset) <= 1 && group[i + 1].xOffset === 0) {
        group[i].xOffset = -1.16 * S;
      }
    }
  }
}

function getProportionalAdvance(durationBeats, showLyrics, lyric) {
  const dur = Math.max(0.25, durationBeats || 1);
  const baseQuarterW = 62;
  let w = Math.max(28, baseQuarterW * Math.pow(dur, 0.62));
  if (dur === 0.75 || dur === 1.5 || dur === 3) w += 10;
  if (showLyrics && lyric) {
    const cleanLen = lyric.replace(/-$/, "").length;
    w = Math.max(w, Math.max(52, cleanLen * 9.0 + 26));
  }
  return w;
}

/* --- Répartition intelligente des voix sur la double portée (Piano / SATB) ---
   Limites strictes de lisibilité (au plus 2 lignes supplémentaires) :
   - Clé de Sol (réf. Mi4 = 30) : ne pas descendre jusqu'au Fa3 (24) → minimum Sol3 (25)
   - Clé de Fa  (réf. Sol2 = 18) : ne pas monter au-dessus du Fa4 (31) → maximum Fa4 (31) */
const GRAND_TREBLE_MIN_DIAT = 25; // Sol3 (G3) — Fa3 (24) interdit en clé de Sol
const GRAND_BASS_MAX_DIAT = 31;   // Fa4  (F4) — Sol4 (32) interdit en clé de Fa
const GRAND_SWITCH_PENALTY = 14.0;
const GRAND_BALANCE_WEIGHT = 0.6;
const GRAND_EMPTY_STAFF_PENALTY = 1.5;

function getTrebleNoteCost(diat) {
  if (diat < GRAND_TREBLE_MIN_DIAT) return Infinity;
  if (diat >= 30) return 0;      // Mi4 et au-dessus (dans la portée de Sol)
  if (diat === 29) return 0.2;   // Ré4 (sous la 1re ligne, 0 ligne suppl.)
  if (diat === 28) return 0.89;  // Do4 (1re ligne suppl., léger départage vers Sol à égalité)
  if (diat === 27) return 1.8;   // Si3 (espace sous la 1re ligne suppl.)
  if (diat === 26) return 3.2;   // La3 (2e ligne suppl.)
  return 5.0;                    // Sol3 (espace sous la 2e ligne suppl.)
}

function getBassNoteCost(diat) {
  if (diat > GRAND_BASS_MAX_DIAT) return Infinity;
  if (diat <= 26) return 0;      // La3 et en dessous (dans la portée de Fa)
  if (diat === 27) return 0.2;   // Si3 (au-dessus de la 5e ligne, 0 ligne suppl.)
  if (diat === 28) return 0.9;   // Do4 (1re ligne suppl.)
  if (diat === 29) return 1.8;   // Ré4 (espace au-dessus de la 1re ligne suppl.)
  if (diat === 30) return 3.2;   // Mi4 (2e ligne suppl.)
  return 5.0;                    // Fa4 (espace au-dessus de la 2e ligne suppl.)
}

/**
 * Apparie de façon monotone les voix de deux accords consécutifs (triés du grave à l'aigu)
 * afin de suivre la continuité de chaque voix même si le nombre de notes change.
 */
function computeMonotonicVoiceMatch(prevMidis, curMidis) {
  const n = prevMidis.length;
  const m = curMidis.length;
  if (n === 0 || m === 0) return [];
  if (n === m) {
    return Array.from({ length: n }, (_, i) => [i, i]);
  }

  const swapped = n < m;
  const shortArr = swapped ? prevMidis : curMidis;
  const longArr = swapped ? curMidis : prevMidis;
  const S = shortArr.length;
  const L = longArr.length;

  const dp = Array.from({ length: S + 1 }, () => new Float64Array(L + 1).fill(Infinity));
  const take = Array.from({ length: S + 1 }, () => new Uint8Array(L + 1));
  for (let j = 0; j <= L; j++) dp[0][j] = 0;

  for (let i = 1; i <= S; i++) {
    for (let j = i; j <= L; j++) {
      const skipCost = j > i ? dp[i][j - 1] : Infinity;
      const matchCost = dp[i - 1][j - 1] + Math.abs(shortArr[i - 1] - longArr[j - 1]);
      if (matchCost <= skipCost) {
        dp[i][j] = matchCost;
        take[i][j] = 1;
      } else {
        dp[i][j] = skipCost;
        take[i][j] = 0;
      }
    }
  }

  const pairs = [];
  let i = S;
  let j = L;
  while (i > 0 && j > 0) {
    if (take[i][j] === 1) {
      pairs.push(swapped ? [i - 1, j - 1] : [j - 1, i - 1]);
      i -= 1;
      j -= 1;
    } else {
      j -= 1;
    }
  }
  return pairs.reverse();
}

/**
 * Calcule par programmation dynamique la coupure optimale clé de Fa / clé de Sol
 * sur toute la progression (en choisissant dès le 1er accord la portée la plus stable).
 */
function computeGrandStaffSplits(chordInfos) {
  const T = chordInfos.length;
  if (T === 0) return [];

  const validSplitsPerChord = [];
  const emissionCostsPerChord = [];

  for (let t = 0; t < T; t++) {
    const notes = chordInfos[t];
    const k = notes.length;
    if (k === 0) {
      validSplitsPerChord.push([0]);
      emissionCostsPerChord.push([0]);
      continue;
    }

    let minSplit = 0;
    let maxSplit = k;
    for (let i = 0; i < k; i++) {
      if (notes[i].diatonicIndex < GRAND_TREBLE_MIN_DIAT) minSplit = i + 1;
      if (notes[i].diatonicIndex > GRAND_BASS_MAX_DIAT && i < maxSplit) maxSplit = i;
    }
    if (minSplit > maxSplit) {
      minSplit = Math.min(k, minSplit);
      maxSplit = minSplit;
    }

    const splits = [];
    const costs = [];
    for (let s = minSplit; s <= maxSplit; s++) {
      let cost = 0;
      for (let i = 0; i < s; i++) cost += getBassNoteCost(notes[i].diatonicIndex);
      for (let i = s; i < k; i++) cost += getTrebleNoteCost(notes[i].diatonicIndex);
      if (k >= 2) {
        cost += GRAND_BALANCE_WEIGHT * Math.abs((k - s) - s);
        if (s === 0 || s === k) cost += GRAND_EMPTY_STAFF_PENALTY;
      }
      splits.push(s);
      costs.push(cost);
    }
    validSplitsPerChord.push(splits);
    emissionCostsPerChord.push(costs);
  }

  const dp = [emissionCostsPerChord[0].slice()];
  const back = [new Int32Array(validSplitsPerChord[0].length).fill(-1)];

  for (let t = 1; t < T; t++) {
    const prevSplits = validSplitsPerChord[t - 1];
    const curSplits = validSplitsPerChord[t];
    const prevMidis = chordInfos[t - 1].map(n => n.midi);
    const curMidis = chordInfos[t].map(n => n.midi);
    const links = computeMonotonicVoiceMatch(prevMidis, curMidis);

    const curDp = new Array(curSplits.length).fill(Infinity);
    const curBack = new Int32Array(curSplits.length).fill(0);

    for (let ci = 0; ci < curSplits.length; ci++) {
      const sCur = curSplits[ci];
      const emit = emissionCostsPerChord[t][ci];
      for (let pi = 0; pi < prevSplits.length; pi++) {
        const sPrev = prevSplits[pi];
        let switches = 0;
        for (let li = 0; li < links.length; li++) {
          const [pIdx, cIdx] = links[li];
          if ((pIdx >= sPrev) !== (cIdx >= sCur)) switches += 1;
        }
        const total = dp[t - 1][pi] + switches * GRAND_SWITCH_PENALTY + emit;
        if (total < curDp[ci]) {
          curDp[ci] = total;
          curBack[ci] = pi;
        }
      }
    }
    dp.push(curDp);
    back.push(curBack);
  }

  const chosenSplitIndices = new Array(T).fill(0);
  let bestLast = 0;
  let bestCost = Infinity;
  for (let i = 0; i < dp[T - 1].length; i++) {
    if (dp[T - 1][i] < bestCost) {
      bestCost = dp[T - 1][i];
      bestLast = i;
    }
  }
  chosenSplitIndices[T - 1] = bestLast;
  for (let t = T - 1; t >= 1; t--) {
    chosenSplitIndices[t - 1] = back[t][chosenSplitIndices[t]];
  }

  return chosenSplitIndices.map((si, t) => validSplitsPerChord[t][si]);
}

function computeGrandStaffPlanFromEntries(entries, keyObj) {
  const safeKey = keyObj || activeKeyObj;
  const chordInfos = entries.map(entry => {
    const sorted = Array.from(new Set(entry.midis || [])).sort((a, b) => a - b);
    return sorted.map(m => ({
      midi: m,
      diatonicIndex: midiToDiatonicInfo(m, safeKey.preferFlats, safeKey, entry.pcSpelling || null).diatonicIndex
    }));
  });
  const splits = computeGrandStaffSplits(chordInfos);
  return chordInfos.map((notes, idx) => {
    const map = {};
    const s = splits[idx];
    notes.forEach((n, i) => { map[n.midi] = i >= s; });
    return map;
  });
}

function renderStaffIntoSvg(svg, options) {
  svg.innerHTML = "";
  svg._colBoxes = [];
  const {
    columns = [],
    singleClef = null,
    showLyrics = false,
    keySigFifths = 0,
    keyObj = activeKeyObj,
    timeSignature = null,
    trackCourtesyAccidentals = false,
    onColumnClick = null
  } = options;

  const S = 10;
  const halfStep = S / 2;
  const isGrand = !singleClef;
  const fontPref = (typeof document !== "undefined" && document.documentElement.dataset.font) || "sans";
  const fontMap = {
    serif: "Georgia, 'Times New Roman', serif",
    editorial: "'Lora', Georgia, serif",
    rounded: "'Nunito', sans-serif",
    mono: "'JetBrains Mono', monospace",
    sans: "Inter, sans-serif"
  };
  const uiTextFont = fontMap[fontPref] || fontMap.sans;
  const clefDef = singleClef ? (CLEF_DEFS[singleClef] || CLEF_DEFS.treble) : CLEF_DEFS.treble;
  const staffKeyObj = keySigFifths === 0 ? { ...keyObj, fifths: 0 } : keyObj;
  const sigMap = staffKeyObj && staffKeyObj.mode !== "atonal" ? getKeySigAccidentalMap(staffKeyObj.fifths || 0) : [0, 0, 0, 0, 0, 0, 0];

  // Suivi d'altérations à la mesure (avec altération de précaution après barre de mesure)
  const hasBarlines = Boolean(timeSignature || columns.some((c, i) => i > 0 && (c.barlineBefore || c.drawBarline)));
  const useBarAccidentalRules = Boolean(trackCourtesyAccidentals && hasBarlines);
  let stepAccState = trackCourtesyAccidentals ? sigMap.slice() : null;
  let prevBarOverrides = new Set();

  // Passe 1 : pré-calcul diatonique, altérations et placement des secondes conjointes
  const preparedCols = columns.map((col, globalIdx) => {
    const isBarBoundary = globalIdx > 0 && Boolean(col.barlineBefore || col.drawBarline);
    if (useBarAccidentalRules && isBarBoundary) {
      if (timeSignature) prevBarOverrides = new Set();
      for (let s = 0; s < 7; s++) {
        if (stepAccState[s] !== sigMap[s]) prevBarOverrides.add(s);
      }
      stepAccState = sigMap.slice();
    }

    if (col.emptySlotLabel || col.isRest) {
      return { col, globalIdx, placedMeta: [], stemDownMap: {}, leftExtra: col.isInternal ? 12 : 0 };
    }

    const sortedMidis = Array.from(new Set(col.midis || [])).sort((a, b) => a - b);
    const colAccUpdates = [];
    const placedMeta = sortedMidis.map(m => {
      const info = midiToDiatonicInfo(m, staffKeyObj.preferFlats, staffKeyObj, col.pcSpelling || null);
      let accidental = info.accidental;

      if (stepAccState) {
        if (stepAccState[info.step] !== info.accOffset) {
          accidental = info.accOffset === 0 ? "n" : accOffsetToStr(info.accOffset);
        } else if (useBarAccidentalRules && prevBarOverrides.has(info.step)) {
          // Altération de précaution après changement dans un accord ou une mesure précédente
          accidental = info.accOffset === 0 ? "n" : accOffsetToStr(info.accOffset);
        } else {
          accidental = null;
        }
        colAccUpdates.push({ step: info.step, accOffset: info.accOffset });
      }

      const useTreble = !isGrand;
      const refDiat = isGrand ? 30 : clefDef.refDiat;
      const stepOffset = info.diatonicIndex - refDiat;
      return { midi: m, diatonicIndex: info.diatonicIndex, useTreble, stepOffset, accidental, xOffset: 0 };
    });

    if (stepAccState && colAccUpdates.length) {
      colAccUpdates.forEach(u => {
        stepAccState[u.step] = u.accOffset;
        prevBarOverrides.delete(u.step);
      });
    }

    return { col, globalIdx, placedMeta, stemDownMap: {}, leftExtra: 0 };
  });

  // Affectation globale des portées sur la double portée (évite les sauts de voix)
  if (isGrand) {
    const autoItems = [];
    preparedCols.forEach(item => {
      if (item.col.emptySlotLabel || item.col.isRest || !item.placedMeta.length) return;
      if (item.col.grandStaffMap) {
        item.placedMeta.forEach(n => {
          const hasAssigned = Object.prototype.hasOwnProperty.call(item.col.grandStaffMap, n.midi);
          n.useTreble = hasAssigned ? Boolean(item.col.grandStaffMap[n.midi]) : (n.diatonicIndex >= 28);
          n.stepOffset = n.diatonicIndex - (n.useTreble ? 30 : 18);
        });
      } else if (item.col.ignoreVoiceTracking) {
        const [s] = computeGrandStaffSplits([item.placedMeta]);
        item.placedMeta.forEach((n, i) => {
          n.useTreble = i >= s;
          n.stepOffset = n.diatonicIndex - (n.useTreble ? 30 : 18);
        });
      } else {
        autoItems.push(item);
      }
    });

    if (autoItems.length > 0) {
      const splits = computeGrandStaffSplits(autoItems.map(it => it.placedMeta));
      autoItems.forEach((item, t) => {
        const s = splits[t];
        item.placedMeta.forEach((n, i) => {
          n.useTreble = i >= s;
          n.stepOffset = n.diatonicIndex - (n.useTreble ? 30 : 18);
        });
      });
    }
  }

  // Finalise les hampes, les secondes conjointes et la marge gauche après répartition des portées
  preparedCols.forEach(item => {
    if (item.col.emptySlotLabel || item.col.isRest) return;
    const { placedMeta, stemDownMap, col } = item;
    if (isGrand) {
      const tGrp = placedMeta.filter(n => n.useTreble);
      const bGrp = placedMeta.filter(n => !n.useTreble);
      stemDownMap.treble = computeGroupStemDown(tGrp);
      stemDownMap.bass = computeGroupStemDown(bGrp);
      layoutGroupSeconds(tGrp, stemDownMap.treble, S);
      layoutGroupSeconds(bGrp, stemDownMap.bass, S);
    } else {
      stemDownMap.single = computeGroupStemDown(placedMeta);
      layoutGroupSeconds(placedMeta, stemDownMap.single, S);
    }

    const hasAcc = placedMeta.some(n => Boolean(n.accidental));
    const hasLeftShift = placedMeta.some(n => n.xOffset < 0);
    item.leftExtra = (hasAcc ? 18 : 0) + (hasLeftShift ? 11 : 0) + (col.isInternal ? 10 : 0);
  });

  const keySigWidth = keySigFifths ? Math.abs(keySigFifths) * 1.12 * S + 16 : 0;
  const timeSigWidth = timeSignature ? (String(timeSignature.num).length > 1 ? 42 : 30) : 0;
  const baseLeftMargin = 70 + keySigWidth;
  const firstSysLeftMargin = baseLeftMargin + timeSigWidth;
  const rightMargin = 24;
  // Largeur réelle disponible (zéro défilement horizontal, s'adapte à la taille de portée et aux petits écrans)
  const isCompactPhone = typeof window !== "undefined" && window.innerWidth < 640;
  const isDenseSingleStaff = !isGrand && preparedCols.length >= 16;
  const staffSizePref = (typeof document !== "undefined" && document.documentElement.dataset.staff) || "normal";
  const staffZoom = staffSizePref === "compact" ? 1.18 : staffSizePref === "large" ? 0.82 : 1.0;
  const parentW = svg.parentElement ? Math.floor(svg.parentElement.clientWidth - (isCompactPhone ? 8 : 20)) : 0;
  const rawViewportW = options.maxWidth || (parentW > 220 ? parentW : Math.min((typeof window !== "undefined" ? window.innerWidth : 900) - 24, 1080));
  const densePhoneBoost = (isCompactPhone && isDenseSingleStaff) ? 1.45 : (isCompactPhone ? 1.18 : 1.0);
  const targetWidth = Math.max(350, Math.min(1260, Math.round(rawViewportW * staffZoom * densePhoneBoost)));

  const useProportionalLayout = Boolean(timeSignature && !isGrand && preparedCols.length > 0);
  const systems = [];
  let totalWidth = targetWidth;

  if (useProportionalLayout) {
    const measures = [];
    let idx = 0;
    let measureNum = 1;
    while (idx < preparedCols.length) {
      const mItems = [preparedCols[idx]];
      idx += 1;
      while (idx < preparedCols.length && !preparedCols[idx].col.barlineBefore) {
        mItems.push(preparedCols[idx]);
        idx += 1;
      }
      const barStartPad = 20;
      let fixedW = barStartPad + mItems[0].leftExtra;
      let springW = 0;
      const advances = mItems.map((it, k) => {
        const adv = getProportionalAdvance(it.col.durationBeats, showLyrics, it.col.lyric);
        springW += adv;
        if (k + 1 < mItems.length) fixedW += mItems[k + 1].leftExtra;
        return adv;
      });
      measures.push({ measureNum: measureNum++, items: mItems, advances, barStartPad, fixedW, springW, naturalW: fixedW + springW });
    }

    let curMeasures = [];
    let curW = 0;
    measures.forEach(m => {
      const avail = targetWidth - (systems.length === 0 ? firstSysLeftMargin : baseLeftMargin) - rightMargin;
      if (curMeasures.length > 0 && (curW + m.naturalW > avail || curMeasures.length >= 4)) {
        systems.push({ measures: curMeasures, startMeasureNum: curMeasures[0].measureNum, naturalW: curW });
        curMeasures = [];
        curW = 0;
      }
      curMeasures.push(m);
      curW += m.naturalW;
    });
    if (curMeasures.length > 0) {
      systems.push({ measures: curMeasures, startMeasureNum: curMeasures[0].measureNum, naturalW: curW });
    }

    totalWidth = targetWidth;
  } else {
    // Retour à la ligne automatique sur portée simple ET double portée (progressions, fautes...)
    const minColW = showLyrics ? (isCompactPhone && isDenseSingleStaff ? 52 : 76) : (isGrand ? 94 : (isCompactPhone && isDenseSingleStaff ? 42 : 62));
    const maxColW = showLyrics ? (isCompactPhone && isDenseSingleStaff ? 66 : 96) : (isGrand ? 132 : (isCompactPhone && isDenseSingleStaff ? 54 : 84));
    const availW = Math.max(minColW, targetWidth - firstSysLeftMargin - rightMargin);
    const maxPerSystem = Math.max(isGrand ? 2 : (isDenseSingleStaff ? 8 : 3), Math.floor(availW / minColW));

    for (let i = 0; i < Math.max(1, preparedCols.length); i += maxPerSystem) {
      const slice = preparedCols.slice(i, i + maxPerSystem);
      const count = Math.max(1, slice.length);
      const isSingleSystem = preparedCols.length <= maxPerSystem;
      const colW = isSingleSystem
        ? Math.min(maxColW, availW / count)
        : Math.min(maxColW, availW / Math.max(count, maxPerSystem));
      systems.push({ items: slice, colW });
    }
    totalWidth = targetWidth;
  }

  const sysHeight = isGrand ? 278 : (showLyrics ? (isCompactPhone && isDenseSingleStaff ? 148 : 186) : (isCompactPhone && isDenseSingleStaff ? 118 : 150));
  const totalHeight = Math.max(isGrand ? 294 : 152, systems.length * sysHeight + (isCompactPhone && isDenseSingleStaff ? 8 : 20));

  svg.setAttribute("viewBox", `0 0 ${totalWidth} ${totalHeight}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  svg.removeAttribute("width");
  svg.removeAttribute("height");

  systems.forEach((sys, sysIdx) => {
    const yOffset = sysIdx * sysHeight;
    const trebleBottomY = yOffset + (isGrand ? 106 : 98);
    const bassBottomY = yOffset + 234;
    const isLastSystem = sysIdx === systems.length - 1;
    const sysLeftMargin = (useProportionalLayout && sysIdx > 0) ? baseLeftMargin : firstSysLeftMargin;

    const layoutEntries = [];
    const barlinesX = [];
    let staffEndX = totalWidth - rightMargin;

    if (useProportionalLayout) {
      const availW = Math.max(120, staffEndX - sysLeftMargin);
      const totalFixed = sys.measures.reduce((s, m) => s + m.fixedW, 0);
      const totalSpring = sys.measures.reduce((s, m) => s + m.springW, 0);
      let springScale = 1.0;

      if (totalSpring > 0) {
        const rawScale = (availW - totalFixed) / totalSpring;
        if (!isLastSystem) {
          springScale = Math.max(0.52, Math.min(1.55, rawScale));
        } else if (sys.naturalW >= availW * 0.62) {
          springScale = Math.max(0.52, Math.min(1.45, rawScale));
        } else {
          springScale = Math.max(0.52, Math.min(1.18, rawScale));
        }
      }

      let cursorX = sysLeftMargin;
      sys.measures.forEach((m, mIdx) => {
        if (mIdx > 0) barlinesX.push({ x: cursorX, isDouble: false });
        cursorX += m.barStartPad;
        m.items.forEach((item, k) => {
          cursorX += item.leftExtra;
          const adv = m.advances[k] * springScale;
          layoutEntries.push({ item, xCenter: cursorX, slotW: adv });
          cursorX += adv;
        });
      });

      barlinesX.push({ x: Math.min(staffEndX, cursorX), isDouble: isLastSystem });
      if (isLastSystem && cursorX < staffEndX - 16) staffEndX = cursorX;
    } else {
      const colW = sys.colW;
      sys.items.forEach((item, localIdx) => {
        const xCenter = sysLeftMargin + colW * 0.5 + localIdx * colW;
        if (item.col.drawBarline && localIdx > 0) {
          barlinesX.push({ x: xCenter - colW / 2, isDouble: false, soft: true });
        }
        layoutEntries.push({ item, xCenter, slotW: colW });
      });
    }

    // Accolade calligraphiée pleine & barre initiale
    if (isGrand) {
      renderPianoBrace(svg, 21, trebleBottomY - 4 * S, bassBottomY);
      svg.appendChild(createSvgEl("line", { x1: 24, y1: trebleBottomY - 4 * S, x2: 24, y2: bassBottomY, stroke: "#0f172a", "stroke-width": "1.5" }));
    } else {
      svg.appendChild(createSvgEl("line", { x1: 24, y1: trebleBottomY - 4 * S, x2: 24, y2: trebleBottomY, stroke: "#0f172a", "stroke-width": "1.5" }));
    }

    // Numéro de mesure discret en début de système (mode mesuré)
    if (useProportionalLayout && sys.startMeasureNum) {
      const mNumEl = createSvgEl("text", {
        x: 24,
        y: trebleBottomY - 4 * S - 8,
        "font-size": "10",
        "font-style": "italic",
        "font-weight": "600",
        fill: "#64748b",
        "font-family": "Georgia, 'Times New Roman', serif"
      });
      mNumEl.textContent = String(sys.startMeasureNum);
      svg.appendChild(mNumEl);
    }

    // 5 lignes de portée affinées (0,85 px) pour faire ressortir les notes et lignes supplémentaires
    for (let i = 0; i < 5; i++) {
      svg.appendChild(createSvgEl("line", { x1: 24, y1: trebleBottomY - i * S, x2: staffEndX, y2: trebleBottomY - i * S, stroke: "#475569", "stroke-width": "0.85" }));
      if (isGrand) {
        svg.appendChild(createSvgEl("line", { x1: 24, y1: bassBottomY - i * S, x2: staffEndX, y2: bassBottomY - i * S, stroke: "#475569", "stroke-width": "0.85" }));
      }
    }

    // Clés, armures et chiffrage de mesure (uniquement au 1er système)
    if (isGrand) {
      renderTrebleClef(svg, 44, trebleBottomY, S);
      renderBassClef(svg, 44, bassBottomY, S, 4);
      const ksW = renderKeySignature(svg, "treble", keySigFifths, 68, trebleBottomY, S);
      renderKeySignature(svg, "bass", keySigFifths, 68, bassBottomY, S);
      if (timeSignature && sysIdx === 0) {
        renderTimeSignature(svg, timeSignature, 70 + ksW + 10, trebleBottomY, S);
        renderTimeSignature(svg, timeSignature, 70 + ksW + 10, bassBottomY, S);
      }
    } else {
      if (clefDef.type === "G") renderTrebleClef(svg, 44, trebleBottomY, S);
      else if (clefDef.type === "C") renderCClef(svg, 44, trebleBottomY, S, clefDef.line);
      else renderBassClef(svg, 44, trebleBottomY, S, clefDef.line);
      const ksW = renderKeySignature(svg, clefDef.id, keySigFifths, 68, trebleBottomY, S);
      if (timeSignature && sysIdx === 0) {
        renderTimeSignature(svg, timeSignature, 70 + ksW + 10, trebleBottomY, S);
      }
    }

    // Barres de mesure
    barlinesX.forEach(b => {
      const yTop = trebleBottomY - 4 * S;
      const yBot = isGrand ? bassBottomY : trebleBottomY;
      if (b.isDouble) {
        svg.appendChild(createSvgEl("line", { x1: b.x - 4.8, y1: yTop, x2: b.x - 4.8, y2: yBot, stroke: "#0f172a", "stroke-width": "1.2" }));
        svg.appendChild(createSvgEl("line", { x1: b.x, y1: yTop, x2: b.x, y2: yBot, stroke: "#0f172a", "stroke-width": "3.2" }));
      } else {
        svg.appendChild(createSvgEl("line", {
          x1: b.x, y1: yTop, x2: b.x, y2: yBot,
          stroke: b.soft ? "#cbd5e1" : "#334155",
          "stroke-width": b.soft ? "1.05" : "1.25"
        }));
      }
    });

    const lyricsY = showLyrics ? trebleBottomY + 52 : null;
    const beamGroups = new Map();

    layoutEntries.forEach((entry, entryIdx) => {
      const { item, xCenter, slotW } = entry;
      const { col, globalIdx, placedMeta, stemDownMap } = item;

      const hlW = useProportionalLayout ? Math.min(44, Math.max(30, slotW * 0.72)) : slotW * 0.88;
      const hlX = xCenter - hlW / 2;
      const hlY = yOffset + 12;
      const hlH = isGrand ? 255 : (showLyrics ? 158 : 124);
      svg._colBoxes[globalIdx] = { x: hlX, y: hlY, width: hlW, height: hlH };

      if (col.highlight) {
        const fillCol = col.highlight === "active"
          ? "rgba(180, 83, 9, 0.13)"
          : col.highlight === "selected"
          ? "rgba(29, 78, 216, 0.14)"
          : col.highlight === "ok"
          ? "rgba(4, 120, 87, 0.15)"
          : col.highlight === "err"
          ? "rgba(225, 29, 72, 0.16)"
          : "rgba(180, 83, 9, 0.10)";
        svg.appendChild(createSvgEl("rect", {
          x: hlX,
          y: hlY,
          width: hlW,
          height: hlH,
          rx: "10",
          fill: fillCol
        }));
      }

      if (col.topTitle) {
        const tSize = (useProportionalLayout && slotW < 42) ? "9.5" : "11.5";
        const tEl = createSvgEl("text", {
          x: xCenter, y: yOffset + 22, "text-anchor": "middle", "font-size": tSize, "font-weight": "700",
          fill: col.titleColor || "#0f172a", "font-family": uiTextFont
        });
        tEl.textContent = col.topTitle;
        svg.appendChild(tEl);
      }
      if (col.subTitle) {
        const sSize = (useProportionalLayout && slotW < 42) ? "8.5" : "10";
        const sEl = createSvgEl("text", {
          x: xCenter, y: yOffset + 35, "text-anchor": "middle", "font-size": sSize, "font-weight": "600",
          fill: col.subColor || "#475569", "font-family": uiTextFont
        });
        sEl.textContent = col.subTitle;
        svg.appendChild(sEl);
      }

      if (col.emptySlotLabel) {
        const eEl = createSvgEl("text", {
          x: xCenter, y: yOffset + 28, "text-anchor": "middle", "font-size": "11", "font-weight": "600",
          fill: "#94a3b8", "font-family": uiTextFont
        });
        eEl.textContent = col.emptySlotLabel;
        svg.appendChild(eEl);
        return;
      }

      const noteColor = col.noteColor || "#0f172a";

      if (col.isRest) {
        renderRestGlyph(svg, col.durationBeats || 1, xCenter, trebleBottomY, S, noteColor);
        return;
      }

      const placed = placedMeta.map(meta => {
        const refY = isGrand ? (meta.useTreble ? trebleBottomY : bassBottomY) : trebleBottomY;
        return { ...meta, y: refY - meta.stepOffset * halfStep };
      });

      // Lignes supplémentaires (plus marquées que les lignes de portée : 1,35 px)
      placed.forEach(n => {
        const nx = xCenter + n.xOffset;
        const refY = isGrand ? (n.useTreble ? trebleBottomY : bassBottomY) : trebleBottomY;
        for (let s = -2; s >= n.stepOffset; s -= 2) {
          const ly = refY - s * halfStep;
          svg.appendChild(createSvgEl("line", { x1: nx - 1.05 * S, y1: ly, x2: nx + 1.05 * S, y2: ly, stroke: noteColor, "stroke-width": "1.35" }));
        }
        for (let s = 10; s <= n.stepOffset; s += 2) {
          const ly = refY - s * halfStep;
          svg.appendChild(createSvgEl("line", { x1: nx - 1.05 * S, y1: ly, x2: nx + 1.05 * S, y2: ly, stroke: noteColor, "stroke-width": "1.35" }));
        }
      });

      // Altérations alignées sans chevauchement (en tenant compte d'éventuelles secondes décalées à gauche)
      const minNoteXOffset = placed.reduce((minX, n) => Math.min(minX, n.xOffset), 0);
      const accCols = [];
      placed.slice().reverse().forEach(n => {
        if (!n.accidental) return;
        let lane = 0;
        while (accCols.some(a => a.lane === lane && Math.abs(a.y - n.y) < 1.75 * S)) lane += 1;
        accCols.push({ lane, y: n.y });
        const baseAccOffset = (col.isInternal ? 2.15 * S : 1.65 * S) - minNoteXOffset;
        const accX = xCenter - baseAccOffset - lane * 1.28 * S;
        const accColor = (col.perNoteColors && col.perNoteColors[n.midi]) || noteColor;
        renderAccidental(svg, n.accidental, accX, n.y, S, accColor);
      });

      const dur = col.durationBeats || 1;
      const isWhole = dur >= 4;
      const isDotted = dur === 0.75 || dur === 1.5 || dur === 3;

      placed.forEach(n => {
        const nx = xCenter + n.xOffset;
        const headColor = (col.perNoteColors && col.perNoteColors[n.midi]) || noteColor;
        renderNotehead(svg, nx, n.y, S, dur, headColor, col.isInternal);

        if (isDotted) {
          const dotY = n.stepOffset % 2 === 0 ? n.y - 0.35 * S : n.y;
          svg.appendChild(createSvgEl("circle", {
            cx: nx + (col.isInternal ? 1.55 * S : 1.08 * S), cy: dotY, r: 0.21 * S, fill: headColor
          }));
        }
      });

      // Hampes orientées automatiquement (portée simple et accords sur double portée)
      if (col.drawStems && !isWhole) {
        const drawChordStem = (grp, stemDown, midLineY) => {
          if (!grp.length) return;
          const lowest = grp[0];
          const highest = grp[grp.length - 1];
          const stemX = stemDown ? (xCenter - 0.59 * S) : (xCenter + 0.59 * S);
          const startY = stemDown ? (highest.y + 0.14 * S) : (lowest.y - 0.14 * S);
          let endY = stemDown ? (lowest.y + 3.45 * S) : (highest.y - 3.45 * S);
          if (stemDown && endY < midLineY) endY = midLineY;
          if (!stemDown && endY > midLineY) endY = midLineY;

          svg.appendChild(createSvgEl("line", {
            x1: stemX, y1: startY, x2: stemX, y2: endY,
            stroke: noteColor, "stroke-width": "1.15"
          }));
          if (!isGrand && (dur === 0.5 || dur === 0.25)) {
            renderNoteFlag(svg, stemX, endY, stemDown, S, noteColor, dur === 0.25);
          }
        };

        if (isGrand) {
          drawChordStem(placed.filter(n => n.useTreble), stemDownMap.treble, trebleBottomY - 2 * S);
          drawChordStem(placed.filter(n => !n.useTreble), stemDownMap.bass, bassBottomY - 2 * S);
        } else if (col.beamGroupId && placed.length > 0) {
          if (!beamGroups.has(col.beamGroupId)) beamGroups.set(col.beamGroupId, []);
          beamGroups.get(col.beamGroupId).push({
            xCenter, noteY: placed[0].y, stepOffset: placed[0].stepOffset, color: noteColor, dur
          });
        } else {
          drawChordStem(placed, stemDownMap.single, trebleBottomY - 2 * S);
        }
      }

      // Gravure vocale des paroles : traits d'union centrés à mi-distance entre deux syllabes
      if (showLyrics && col.lyric && lyricsY !== null) {
        const hasHyphen = /-$/.test(col.lyric);
        const cleanSyllable = col.lyric.replace(/-$/, "");
        const lEl = createSvgEl("text", {
          x: xCenter, y: lyricsY, "text-anchor": "middle",
          "font-size": String(1.48 * S),
          "font-weight": col.isInternal ? "500" : "600",
          "font-style": col.isInternal ? "italic" : "normal",
          fill: col.lyricColor || "#0f172a", "font-family": uiTextFont
        });
        lEl.textContent = col.isInternal ? `(${cleanSyllable})` : cleanSyllable;
        svg.appendChild(lEl);

        if (hasHyphen) {
          let nextLyricEntry = null;
          for (let k = entryIdx + 1; k < layoutEntries.length; k++) {
            if (layoutEntries[k].item.col.lyric) {
              nextLyricEntry = layoutEntries[k];
              break;
            }
          }
          const hyphX = nextLyricEntry ? (xCenter + nextLyricEntry.xCenter) / 2 : (xCenter + Math.min(28, slotW * 0.45));
          const hyphEl = createSvgEl("text", {
            x: hyphX, y: lyricsY, "text-anchor": "middle",
            "font-size": String(1.42 * S), "font-weight": "600",
            fill: col.lyricColor || "#475569", "font-family": uiTextFont
          });
          hyphEl.textContent = "–";
          svg.appendChild(hyphEl);
        }
      }

      if (onColumnClick) {
        const hitW = useProportionalLayout ? Math.min(46, Math.max(30, slotW * 0.85)) : slotW * 0.90;
        const hit = createSvgEl("rect", {
          x: xCenter - hitW / 2, y: yOffset + 10, width: hitW,
          height: isGrand ? 258 : 126, rx: "10", fill: "transparent", class: "fault-col-hit"
        });
        hit.addEventListener("click", () => onColumnClick(globalIdx));
        svg.appendChild(hit);
      }
    });

    // Ligatures simples (croches) et doubles (doubles croches + demi-ligatures)
    beamGroups.forEach(items => {
      const midLineY = trebleBottomY - 2 * S;
      if (items.length < 2) {
        const it = items[0];
        const stemDown = it.stepOffset >= 4;
        const sx = stemDown ? (it.xCenter - 0.59 * S) : (it.xCenter + 0.59 * S);
        const sy = stemDown ? (it.noteY + 0.14 * S) : (it.noteY - 0.14 * S);
        let endY = stemDown ? (it.noteY + 3.45 * S) : (it.noteY - 3.45 * S);
        if (stemDown && endY < midLineY) endY = midLineY;
        if (!stemDown && endY > midLineY) endY = midLineY;
        svg.appendChild(createSvgEl("line", { x1: sx, y1: sy, x2: sx, y2: endY, stroke: it.color, "stroke-width": "1.15" }));
        renderNoteFlag(svg, sx, endY, stemDown, S, it.color, it.dur === 0.25);
        return;
      }

      const hasSixteenth = items.some(it => it.dur === 0.25);
      const stemLen = hasSixteenth ? 3.70 * S : 3.45 * S;
      const minStemLen = hasSixteenth ? 3.20 * S : 3.0 * S;
      const avgStep = items.reduce((acc, it) => acc + it.stepOffset, 0) / items.length;
      const stemDown = avgStep >= 4;
      const pts = items.map(it => ({
        ...it,
        sx: stemDown ? (it.xCenter - 0.59 * S) : (it.xCenter + 0.59 * S),
        sy: stemDown ? (it.noteY + 0.14 * S) : (it.noteY - 0.14 * S)
      }));

      const first = pts[0];
      const last = pts[pts.length - 1];
      const dxTotal = Math.max(1, last.sx - first.sx);
      const rawSlope = (last.noteY - first.noteY) / dxTotal;
      const slope = Math.max(-0.18, Math.min(0.18, rawSlope));

      let anchorY = first.noteY + (stemDown ? stemLen : -stemLen);
      pts.forEach(p => {
        const beamAtP = anchorY + slope * (p.sx - first.sx);
        if (stemDown) {
          const minY = p.noteY + minStemLen;
          if (beamAtP < minY) anchorY += (minY - beamAtP);
        } else {
          const maxY = p.noteY - minStemLen;
          if (beamAtP > maxY) anchorY -= (beamAtP - maxY);
        }
      });

      const yStart = anchorY;
      const yEnd = anchorY + slope * dxTotal;
      pts.forEach(p => {
        const by = yStart + slope * (p.sx - first.sx);
        svg.appendChild(createSvgEl("line", { x1: p.sx, y1: p.sy, x2: p.sx, y2: by, stroke: p.color, "stroke-width": "1.15" }));
      });

      const beamThick = 0.46 * S;
      const dy = stemDown ? -beamThick : beamThick;
      const allSameColor = pts.every(p => p.color === pts[0].color);
      const beamColor = allSameColor ? pts[0].color : "#0f172a";

      const drawBeamSegment = (x1, x2, yShift, color) => {
        const by1 = yStart + slope * (x1 - first.sx) + yShift;
        const by2 = yStart + slope * (x2 - first.sx) + yShift;
        const polyPts = `${x1 - 0.58},${by1} ${x2 + 0.58},${by2} ${x2 + 0.58},${by2 + dy} ${x1 - 0.58},${by1 + dy}`;
        svg.appendChild(createSvgEl("polygon", { points: polyPts, fill: color }));
      };

      // Ligature principale (croches)
      drawBeamSegment(first.sx, last.sx, 0, beamColor);

      // Ligatures secondaires et demi-ligatures (doubles croches)
      if (hasSixteenth) {
        const secShift = stemDown ? -0.76 * S : 0.76 * S;
        let i = 0;
        while (i < pts.length) {
          if (pts[i].dur !== 0.25) { i += 1; continue; }
          let j = i;
          while (j + 1 < pts.length && pts[j + 1].dur === 0.25) j += 1;
          if (j > i) {
            drawBeamSegment(pts[i].sx, pts[j].sx, secShift, beamColor);
          } else {
            // Double croche isolée dans le groupe (ex. croche pointée - double ou double - croche - double)
            const cur = pts[i];
            const prev = i > 0 ? pts[i - 1] : null;
            const next = i + 1 < pts.length ? pts[i + 1] : null;
            let pointLeft = false;
            if (!next) pointLeft = true;
            else if (!prev) pointLeft = false;
            else if (prev.dur === 0.75) pointLeft = true;
            const stubLen = Math.min(0.95 * S, (pointLeft ? (cur.sx - prev.sx) : (next.sx - cur.sx)) * 0.46);
            if (pointLeft) drawBeamSegment(cur.sx - stubLen, cur.sx, secShift, cur.color);
            else drawBeamSegment(cur.sx, cur.sx + stubLen, secShift, cur.color);
          }
          i = j + 1;
        }
      }
    });
  });
}

function renderMainStaff() {
  const svg = document.getElementById("mainStaffSvg");
  const columns = [];
  let singleClef = null;
  let showLyrics = false;
  let keySigFifths = 0;
  let timeSignature = null;
  let trackCourtesyAccidentals = false;
  let onColClick = null;

  if (currentView === "single_chord" && singleChordTask) {
    const done = (singleChordTask.status === "ok" || singleChordTask.status === "err") && singleChordTask.validatedNotes;
    document.getElementById("staffProgressBadge").textContent = done
      ? "Accord validé"
      : (singleChordTask.lastAttempt ? "Non validé — accord capté" : "Repère de basse");
    if (done) {
      columns.push({
        midis: singleChordTask.validatedNotes,
        pcSpelling: singleChordTask.pcSpelling,
        topTitle: singleChordTask.chordName,
        subTitle: singleChordTask.inversionName,
        noteColor: singleChordTask.status === "ok" ? "#0f172a" : "#9f1239",
        titleColor: singleChordTask.status === "ok" ? "#047857" : "#9f1239",
        drawStems: true
      });
    } else {
      const b = singleChordTask.notes[0];
      columns.push({
        midis: [b],
        pcSpelling: singleChordTask.pcSpelling,
        topTitle: `Basse : ${midiToName(b)}`,
        subTitle: "Repère",
        noteColor: "#b45309",
        titleColor: "#b45309",
        drawStems: false
      });
      if (singleChordTask.lastAttempt) {
        const att = singleChordTask.lastAttempt;
        columns.push({
          midis: att.midis,
          pcSpelling: att.pcSpelling,
          topTitle: `Capté : ${att.chordName}`,
          subTitle: att.subTitle,
          noteColor: "#dc2626",
          titleColor: "#dc2626",
          subColor: "#b91c1c",
          highlight: "err",
          drawStems: att.midis.length > 1,
          drawBarline: true,
          ignoreVoiceTracking: true
        });
      }
    }
  } else if (currentView === "progression") {
    trackCourtesyAccidentals = true;
    // Planifie dès le début l'affectation des voix sur l'ensemble de la progression
    const progStaffPlan = progTasks.length
      ? computeGrandStaffPlanFromEntries(
          progTasks.map(ch => ({ midis: ch.notes, pcSpelling: ch.pcSpelling })),
          { ...activeKeyObj, fifths: 0 }
        )
      : [];

    if (progSubmode === "voice") {
      const doneChords = progTasks.filter(t => t.status === "ok" || t.status === "err").length;
      if (progStep >= progTasks.length) {
        document.getElementById("staffProgressBadge").textContent = `Chantée (${doneChords}/${progTasks.length})`;
      } else {
        const curCh = progTasks[progStep];
        const curSing = (curCh && curCh.singOrder) ? curCh.singOrder : (curCh ? curCh.notes : []);
        const curDoneV = (curCh && curCh.validatedVoiceIndices) ? curCh.validatedVoiceIndices.size : 0;
        document.getElementById("staffProgressBadge").textContent = `Acc. ${progStep + 1}/${progTasks.length} · ${curDoneV}/${curSing.length} voix`;
      }

      progTasks.forEach((ch, idx) => {
        const isDone = ch.status === "ok" || ch.status === "err";
        const isActive = !isDone && idx === progStep;
        const singOrder = Array.isArray(ch.singOrder) && ch.singOrder.length ? ch.singOrder : ch.notes;
        const valSet = ch.validatedVoiceIndices instanceof Set ? ch.validatedVoiceIndices : new Set();
        const curVIdx = typeof ch.voiceIdx === "number" ? ch.voiceIdx : 0;
        const curTargetMidi = isActive && curVIdx < singOrder.length ? singOrder[curVIdx] : null;
        const isUnisonNext = isActive && curVIdx > 0 && curVIdx < singOrder.length && singOrder[curVIdx] === singOrder[curVIdx - 1];

        const perNoteColors = {};
        ch.notes.forEach(m => {
          if (ch.status === "ok") {
            perNoteColors[m] = "#047857";
          } else if (ch.status === "err") {
            const idxs = [];
            singOrder.forEach((sm, k) => { if (sm === m) idxs.push(k); });
            const allVal = idxs.length > 0 && idxs.every(k => valSet.has(k));
            perNoteColors[m] = allVal ? "#047857" : "#9f1239";
          } else if (isActive) {
            if (m === curTargetMidi) {
              perNoteColors[m] = "#b45309";
            } else {
              const idxs = [];
              singOrder.forEach((sm, k) => { if (sm === m) idxs.push(k); });
              const allVal = idxs.length > 0 && idxs.every(k => valSet.has(k));
              perNoteColors[m] = allVal ? "#047857" : "#0f172a";
            }
          } else {
            perNoteColors[m] = "#0f172a";
          }
        });

        const topTitle = isDone
          ? ch.chordName
          : isActive
          ? `#${idx + 1} (${valSet.size}/${singOrder.length})`
          : `#${idx + 1}`;
        const subTitle = isDone
          ? ch.inversionName
          : isActive
          ? (isUnisonNext ? "Unisson ×2" : idx === 0 ? `Basse ${midiToName(ch.notes[0])}` : "En cours")
          : "";
        const titleColor = ch.status === "ok"
          ? "#047857"
          : ch.status === "err"
          ? "#9f1239"
          : isActive
          ? "#b45309"
          : "#64748b";

        columns.push({
          midis: ch.notes,
          pcSpelling: ch.pcSpelling,
          grandStaffMap: progStaffPlan[idx],
          perNoteColors,
          topTitle,
          subTitle,
          noteColor: ch.status === "ok" ? "#047857" : "#0f172a",
          titleColor,
          subColor: isUnisonNext ? "#b45309" : "#475569",
          highlight: (progPlayHighlightIdx === idx || isActive) ? "active" : null,
          drawStems: true,
          drawBarline: idx > 0
        });
      });
    } else {
      const doneCnt = progTasks.filter(t => t.status === "ok").length;
      document.getElementById("staffProgressBadge").textContent = `${doneCnt} / ${progTasks.length} accords`;
      progTasks.forEach((ch, idx) => {
        if ((ch.status === "ok" || ch.status === "err") && ch.validatedNotes) {
          columns.push({
            midis: ch.validatedNotes,
            pcSpelling: ch.pcSpelling,
            grandStaffMap: progStaffPlan[idx],
            topTitle: ch.chordName,
            subTitle: ch.inversionName,
            noteColor: ch.status === "ok" ? "#0f172a" : "#9f1239",
            titleColor: ch.status === "ok" ? "#047857" : "#9f1239",
            drawStems: true,
            drawBarline: true
          });
        } else if (idx === progStep && ch.lastAttempt) {
          const att = ch.lastAttempt;
          columns.push({
            midis: att.midis,
            pcSpelling: att.pcSpelling,
            topTitle: `Capté : ${att.chordName}`,
            subTitle: att.subTitle,
            noteColor: "#dc2626",
            titleColor: "#dc2626",
            subColor: "#b91c1c",
            highlight: "err",
            drawStems: att.midis.length > 1,
            drawBarline: idx > 0,
            ignoreVoiceTracking: true
          });
        } else if (idx === 0) {
          const b = ch.notes[0];
          columns.push({
            midis: [b],
            pcSpelling: ch.pcSpelling,
            grandStaffMap: progStaffPlan[idx],
            topTitle: `Basse : ${midiToName(b)}`,
            subTitle: "Départ",
            noteColor: "#b45309",
            titleColor: "#b45309",
            drawStems: false
          });
        } else {
          columns.push({ emptySlotLabel: `#${idx + 1}`, drawBarline: true, highlight: idx === progStep ? "active" : null });
        }
      });
    }
  } else if (currentView === "melody" && melodyTask) {
    keySigFifths = activeKeyObj.mode === "atonal" ? 0 : (activeKeyObj.fifths || 0);
    if (melodyTask.voices === 1) {
      singleClef = "treble";
      trackCourtesyAccidentals = true;
      const doneCnt = melodyTask.validatedMask.filter(Boolean).length;
      document.getElementById("staffProgressBadge").textContent = `${doneCnt} / ${melodyTask.notes.length} notes`;
      melodyTask.notes.forEach((m, idx) => {
        if (melodyTask.validatedMask[idx]) {
          columns.push({
            midis: [m],
            topTitle: midiToName(m),
            subTitle: idx === 0 ? "Départ" : `#${idx + 1}`,
            noteColor: idx === 0 ? "#b45309" : "#0f172a",
            titleColor: idx === 0 ? "#b45309" : "#047857",
            drawStems: true
          });
        } else {
          columns.push({ emptySlotLabel: `#${idx + 1}`, highlight: idx === melodyTask.currentIdx ? "active" : null });
        }
      });
    } else {
      const doneCnt = melodyTask.validatedMask.filter(Boolean).length;
      document.getElementById("staffProgressBadge").textContent = `${doneCnt} / ${melodyTask.steps.length} temps`;
      const melStaffPlan = computeGrandStaffPlanFromEntries(
        melodyTask.steps.map(st => ({ midis: [st.bas, st.sop], pcSpelling: null })),
        { ...activeKeyObj, fifths: 0 }
      );
      melodyTask.steps.forEach((st, idx) => {
        if (melodyTask.validatedMask[idx]) {
          columns.push({
            midis: [st.bas, st.sop],
            grandStaffMap: melStaffPlan[idx],
            topTitle: `${midiToName(st.bas)} + ${midiToName(st.sop)}`,
            subTitle: idx === 0 ? "Départ" : `#${idx + 1}`,
            noteColor: idx === 0 ? "#b45309" : "#0f172a",
            titleColor: idx === 0 ? "#b45309" : "#047857",
            drawStems: true,
            drawBarline: true
          });
        } else {
          columns.push({ emptySlotLabel: `#${idx + 1}`, drawBarline: true, highlight: idx === melodyTask.currentIdx ? "active" : null });
        }
      });
    }
  } else if (currentView === "interval" && intervalTask) {
    const done = intervalTask.status === "ok" || intervalTask.status === "err";
    document.getElementById("staffProgressBadge").textContent = done ? intervalTask.intervalObj.short : "En cours";
    if (done) {
      if (intervalTask.direction === "harmonic") {
        columns.push({
          midis: [intervalTask.note1, intervalTask.note2],
          pcSpelling: intervalTask.pcSpelling,
          topTitle: intervalTask.intervalObj.name,
          subTitle: `${intervalTask.note1Name} + ${intervalTask.note2Name}`,
          noteColor: intervalTask.status === "ok" ? "#0f172a" : "#9f1239",
          titleColor: intervalTask.status === "ok" ? "#047857" : "#9f1239",
          drawStems: true
        });
      } else {
        columns.push({
          midis: [intervalTask.note1],
          pcSpelling: intervalTask.pcSpelling,
          topTitle: intervalTask.note1Name,
          subTitle: "Départ",
          noteColor: "#b45309",
          titleColor: "#b45309",
          drawStems: true
        });
        columns.push({
          midis: [intervalTask.note2],
          pcSpelling: intervalTask.pcSpelling,
          topTitle: `${intervalTask.note2Name} (${intervalTask.intervalObj.short})`,
          subTitle: intervalTask.intervalObj.name,
          noteColor: intervalTask.status === "ok" ? "#0f172a" : "#9f1239",
          titleColor: intervalTask.status === "ok" ? "#047857" : "#9f1239",
          drawStems: true
        });
      }
    } else {
      columns.push({
        midis: [intervalTask.note1],
        pcSpelling: intervalTask.pcSpelling,
        topTitle: `Départ : ${intervalTask.note1Name}`,
        subTitle: "Référence",
        noteColor: "#b45309",
        titleColor: "#b45309",
        drawStems: false
      });
      if (intervalTask.direction !== "harmonic") columns.push({ emptySlotLabel: "2e note" });
    }
  } else if (currentView === "sight_singing" && sightTask) {
    singleClef = sightTask.clef || "treble";
    showLyrics = sightWithLyrics;
    keySigFifths = activeKeyObj.mode === "atonal" ? 0 : (activeKeyObj.fifths || 0);
    trackCourtesyAccidentals = true;

    if (sightTask.rhythmMode === "imposed" && Array.isArray(sightTask.events)) {
      timeSignature = sightTask.meter;
      const evs = sightTask.events;
      const doneEvs = evs.filter(e => e.evalState === "ok" || e.evalState === "pitch_warn" || e.evalState === "rhythm_err").length;
      document.getElementById("staffProgressBadge").textContent =
        sightTask.status === "ok"
          ? `Terminé · ${sightTask.bpm} BPM`
          : `${sightTask.meter.num}/${sightTask.meter.den} · ${sightTask.bpm} BPM (${doneEvs}/${evs.length})`;

      evs.forEach((ev, idx) => {
        const isCurrent = idx === sightTask.activeEventIdx;
        let noteColor = "#0f172a";
        let hl = isCurrent ? "active" : null;
        if (!ev.isRest && !ev.isSung) {
          noteColor = ev.evalState === "ok" ? "#64748b" : "#94a3b8";
        } else if (ev.evalState === "ok") {
          noteColor = "#047857";
        } else if (ev.evalState === "pitch_warn") {
          noteColor = "#d97706";
        } else if (ev.evalState === "rhythm_err") {
          noteColor = "#e11d48";
        } else if (isCurrent) {
          noteColor = "#b45309";
        }

        // Affiche au-dessus de la note ce qui a été entendu par le logiciel en cas de non-validation
        let topTitle = null;
        let subTitle = null;
        let titleColor = "#475569";
        let subColor = "#64748b";
        if (ev.evalState === "pitch_warn" || ev.evalState === "rhythm_err") {
          const hi = ev.heardInfo;
          const errCol = ev.evalState === "rhythm_err" ? "#e11d48" : "#d97706";
          titleColor = errCol;
          subColor = errCol;
          if (hi && hi.midi !== null) {
            topTitle = midiToName(hi.midi);
            if (ev.isRest) {
              subTitle = "sur sil.";
            } else if (typeof hi.cents === "number" && Number.isFinite(hi.cents)) {
              subTitle = `${hi.cents >= 0 ? "+" : ""}${hi.cents}c`;
            }
          } else {
            topTitle = "Sil.";
            subTitle = ev.isRest ? null : "0 voix";
          }
        }

        columns.push({
          midis: ev.isRest ? [] : [ev.midi],
          isRest: ev.isRest,
          isInternal: !ev.isRest && !ev.isSung,
          durationBeats: ev.durationBeats,
          beamGroupId: ev.beamGroupId || null,
          barlineBefore: idx > 0 && ev.barIndex !== evs[idx - 1].barIndex,
          barlineAfterDouble: idx === evs.length - 1,
          topTitle,
          subTitle,
          titleColor,
          subColor,
          noteColor,
          highlight: hl,
          drawStems: true,
          lyric: !ev.isRest && sightWithLyrics ? ev.lyric : null,
          lyricColor: !ev.isSung ? "#94a3b8" : noteColor
        });
      });
    } else {
      const step = sightTask.internalStep || 1;
      const singMask = sightTask.singMask || sightTask.notes.map(() => true);
      if (step > 1) {
        const totalSung = singMask.filter(Boolean).length;
        const doneSung = sightTask.validatedMask.filter((v, i) => v && singMask[i]).length;
        document.getElementById("staffProgressBadge").textContent = `${doneSung} / ${totalSung} chantées (1/${step})`;
      } else {
        const doneCount = sightTask.validatedMask.filter(Boolean).length;
        document.getElementById("staffProgressBadge").textContent = `${doneCount} / ${sightTask.notes.length} notes`;
      }
      sightTask.notes.forEach((m, idx) => {
        const isSung = singMask[idx];
        const isValidated = sightTask.validatedMask[idx];
        const isCurrent = isSung && sightTask.status === "pending" && idx === sightTask.currentIdx;
        const heard = (!isValidated && sightTask.lastHeardByIdx) ? sightTask.lastHeardByIdx[idx] : null;
        let topTitle = null;
        let subTitle = null;
        if (heard && heard.midi !== null) {
          topTitle = midiToName(heard.midi);
          if (typeof heard.cents === "number" && Number.isFinite(heard.cents)) {
            subTitle = `${heard.cents >= 0 ? "+" : ""}${heard.cents}c`;
          }
        }
        columns.push({
          midis: [m],
          isInternal: !isSung,
          topTitle,
          subTitle,
          titleColor: "#d97706",
          subColor: "#d97706",
          noteColor: !isSung
            ? (isValidated ? "#64748b" : "#94a3b8")
            : (isValidated ? "#047857" : isCurrent ? "#b45309" : "#0f172a"),
          highlight: isCurrent ? "active" : null,
          drawStems: true,
          drawBarline: false,
          lyric: sightWithLyrics ? sightTask.lyrics[idx] : null,
          lyricColor: !isSung
            ? "#94a3b8"
            : (isValidated ? "#047857" : isCurrent ? "#b45309" : "#1e293b")
        });
      });
    }
  } else if (currentView === "faults" && faultTask) {
    singleClef = faultTask.submode === "melody" ? "treble" : null;
    keySigFifths = activeKeyObj.mode === "atonal" ? 0 : (activeKeyObj.fifths || 0);
    document.getElementById("staffProgressBadge").textContent = faultTask.validated
      ? "Corrigé"
      : `${faultTask.userSelected.size} sélection(s)`;
    faultTask.writtenCols.forEach((midis, idx) => {
      let hl = null;
      if (faultTask.playHighlightIdx === idx) hl = "active";
      else if (faultTask.validated) {
        const isFault = faultTask.faultIndices.has(idx);
        const picked = faultTask.userSelected.has(idx);
        if (isFault && picked) hl = "ok";
        else if (isFault || picked) hl = "err";
      } else if (faultTask.userSelected.has(idx)) {
        hl = "selected";
      }
      columns.push({
        midis,
        topTitle: `#${idx + 1}`,
        noteColor: "#0f172a",
        titleColor: "#475569",
        drawStems: true,
        drawBarline: faultTask.submode !== "melody",
        highlight: hl
      });
    });
    if (!faultTask.validated) {
      onColClick = idx => {
        if (faultTask.userSelected.has(idx)) faultTask.userSelected.delete(idx);
        else faultTask.userSelected.add(idx);
        renderMainStaff();
      };
    }
  } else if (currentView === "chord_arpeggio" && arpTask) {
    const displayMode = document.getElementById("arpDisplaySelect").value;
    const done = arpTask.status === "ok" || arpTask.status === "err";
    const totalN = arpTask.singOrder.length;
    const curTargetMidi = arpTask.status === "pending" && arpTask.currentIdx < totalN ? arpTask.singOrder[arpTask.currentIdx] : null;

    document.getElementById("staffProgressBadge").textContent = done
      ? "Accord chanté"
      : `${arpTask.validatedMidis.size} / ${totalN} notes`;

    const visibleMidis = (displayMode === "figured" && !done)
      ? Array.from(new Set([arpTask.notes[0], ...arpTask.validatedMidis])).sort((a, b) => a - b)
      : [...arpTask.notes];

    const perNoteColors = {};
    visibleMidis.forEach(m => {
      if (arpTask.status === "err" && !arpTask.validatedMidis.has(m)) perNoteColors[m] = "#9f1239";
      else if (arpTask.validatedMidis.has(m)) perNoteColors[m] = "#047857";
      else if (m === curTargetMidi) perNoteColors[m] = "#b45309";
      else perNoteColors[m] = "#0f172a";
    });

    const topTitle = done
      ? `${arpTask.chordName} (${arpTask.inversionName})`
      : displayMode === "figured"
      ? `Chiffrage : ${arpTask.figure}`
      : `Accord (${arpTask.order === "desc" ? "aigu → basse" : "basse → aigu"})`;
    const subTitle = done
      ? arpTask.singOrder.map(m => midiToName(m)).join(" → ")
      : displayMode === "figured"
      ? `${arpTask.figureDetail} · Basse : ${midiToName(arpTask.notes[0])}`
      : `Basse : ${midiToName(arpTask.notes[0])}`;

    columns.push({
      midis: visibleMidis,
      pcSpelling: arpTask.pcSpelling,
      perNoteColors,
      topTitle,
      subTitle,
      noteColor: "#0f172a",
      titleColor: arpTask.status === "ok" ? "#047857" : arpTask.status === "err" ? "#9f1239" : "#b45309",
      subColor: "#475569",
      drawStems: visibleMidis.length > 1
    });
  }

  renderStaffIntoSvg(svg, { columns, singleClef, showLyrics, keySigFifths, keyObj: activeKeyObj, timeSignature, trackCourtesyAccidentals, onColumnClick: onColClick });
}

/**
 * Déplace un curseur léger (<rect>) en arrière-plan de la partition déjà gravée
 * sans reconstruire le SVG (évite les gels de trame sur iPad en rythme imposé).
 */
function updateMainStaffLiveCursor(activeIdx) {
  const svg = document.getElementById("mainStaffSvg");
  if (!svg || !Array.isArray(svg._colBoxes)) return;
  let cursor = svg.querySelector("#mainStaffLiveCursor");
  const box = activeIdx >= 0 ? svg._colBoxes[activeIdx] : null;

  if (!box) {
    if (cursor) cursor.setAttribute("visibility", "hidden");
    return;
  }
  if (!cursor) {
    cursor = createSvgEl("rect", {
      id: "mainStaffLiveCursor",
      rx: "10",
      fill: "rgba(180, 83, 9, 0.16)",
      "pointer-events": "none"
    });
    svg.insertBefore(cursor, svg.firstChild);
  }
  cursor.setAttribute("x", String(box.x));
  cursor.setAttribute("y", String(box.y));
  cursor.setAttribute("width", String(box.width));
  cursor.setAttribute("height", String(box.height));
  cursor.setAttribute("visibility", "visible");
}