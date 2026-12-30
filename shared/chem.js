// Acid-base chemistry at 25 °C, computed from the charge balance.
// Quantities are in mmol, volumes in mL, concentrations in mol/L.

export const KW = 1e-14;

// An acid-base family is described by its pKa values, from the most to the least
// acidic form, and by the charge of its fully protonated form.
export const FAMILIES = {
  ethanoic: { pKa: [4.76], charge: 0 },
  ammonium: { pKa: [9.25], charge: 1 },
  sulfuric: { pKa: [-3, 1.99], charge: 0 },
  oxalic: { pKa: [1.25, 4.27], charge: 0 },
  carbonic: { pKa: [6.35, 10.33], charge: 0 },
};

// What one mole of each product brings into the solution.
// "ions" is the charge of the spectator ions (Na+ = +1, Cl- = -1).
export const PRODUCTS = {
  HCl: { role: 'acid', ions: -1, protons: 1 },
  HNO3: { role: 'acid', ions: -1, protons: 1 },
  H2SO4: { role: 'acid', family: 'sulfuric', ions: 0, protons: 2 },
  CH3COOH: { role: 'acid', family: 'ethanoic', ions: 0, protons: 1 },
  H2C2O4: { role: 'acid', family: 'oxalic', ions: 0, protons: 2 },
  NaOH: { role: 'base', ions: 1, protons: -1 },
  KOH: { role: 'base', ions: 1, protons: -1 },
  NH3: { role: 'base', family: 'ammonium', ions: 0, protons: -1 },
  Na2CO3: { role: 'base', family: 'carbonic', ions: 2, protons: -2 },
  NaHCO3: { role: 'base', family: 'carbonic', ions: 1, protons: -1 },
};

// Mean charge carried by one mole of a family at a given [H+].
function meanCharge(family, h) {
  let term = 1;
  let sum = 1;
  let weighted = family.charge;
  for (let i = 0; i < family.pKa.length; i++) {
    term *= 10 ** -family.pKa[i] / h;
    sum += term;
    weighted += term * (family.charge - i - 1);
  }
  return weighted / sum;
}

// contents: { [product]: mmol }, volume in mL. Returns the pH.
export function pH(contents, volume) {
  if (!(volume > 0)) return NaN;
  let spectator = 0;
  const families = [];
  for (const [name, mmol] of Object.entries(contents)) {
    const product = PRODUCTS[name];
    if (!product || !(mmol > 0)) continue;
    spectator += (product.ions * mmol) / volume;
    if (product.family) families.push([FAMILIES[product.family], mmol / volume]);
  }
  if (families.length === 0) {
    // Strong acids and bases only: h - Kw/h + spectator = 0 has an exact solution.
    const root = Math.sqrt(spectator * spectator + 4 * KW);
    const h = spectator <= 0 ? (root - spectator) / 2 : (2 * KW) / (root + spectator);
    return -Math.log10(h);
  }
  // The balance decreases when the pH increases, so a bracketed secant always converges.
  const balance = (x) => {
    const h = 10 ** -x;
    let sum = h - KW / h + spectator;
    for (const [family, c] of families) sum += c * meanCharge(family, h);
    return sum;
  };
  let low = -2;
  let high = 16;
  let fLow = balance(low);
  let fHigh = balance(high);
  for (let i = 0; i < 200 && high - low > 1e-9; i++) {
    let x = high - (fHigh * (high - low)) / (fHigh - fLow);
    if (!(x > low && x < high) || i % 3 === 2) x = (low + high) / 2;
    const f = balance(x);
    if (f === 0) return x;
    if (f > 0) [low, fLow] = [x, f];
    else [high, fHigh] = [x, f];
  }
  return (low + high) / 2;
}

// Volume of titrant that brings the solution to the last useful equivalence point.
export function equivalenceVolume({ analyte, analyteC, analyteV, titrant, titrantC }) {
  const a = PRODUCTS[analyte];
  const t = PRODUCTS[titrant];
  if (!a || !t || a.role === t.role) return NaN;
  return (analyteC * analyteV * Math.abs(a.protons)) / (titrantC * Math.abs(t.protons));
}

// Transition range, pH of the half-way colour, and colours seen on a white background (r, g, b, opacity).
// "stop" is the pH at which a student sees the end point, when a base or an acid is added.
export const INDICATORS = {
  methylOrange: { range: [3.1, 4.4], middlePH: 3.7, acid: [224, 60, 49, 0.62], middle: [242, 140, 40, 0.62], base: [247, 208, 56, 0.6], stop: { base: 4.4, acid: 3.7 } },
  bromothymolBlue: { range: [6.0, 7.6], middlePH: 7.1, acid: [242, 210, 27, 0.6], middle: [76, 166, 76, 0.6], base: [31, 95, 191, 0.66], stop: { base: 7.6, acid: 6.0 } },
  phenolphthalein: { range: [8.2, 10.0], middlePH: 9.3, acid: [247, 168, 207, 0], middle: [247, 168, 207, 0.4], base: [224, 33, 138, 0.66], stop: { base: 8.2, acid: 8.2 } },
};

// 0 for the acid colour, 0.5 at the half-way colour, 1 for the basic colour.
export function indicatorFraction(name, x) {
  const { range: [low, high], middlePH } = INDICATORS[name];
  const t = x < middlePH ? (0.5 * (x - low)) / (middlePH - low) : 0.5 + (0.5 * (x - middlePH)) / (high - middlePH);
  return Math.max(0, Math.min(1, t));
}

export function indicatorColour(name, x) {
  const { acid, middle, base } = INDICATORS[name];
  const f = indicatorFraction(name, x);
  const [from, to, k] = f < 0.5 ? [acid, middle, f * 2] : [middle, base, f * 2 - 1];
  const out = from.map((v, i) => v + (to[i] - v) * k);
  return [...out.slice(0, 3).map(Math.round), Number(out[3].toFixed(3))];
}

// Volume of titrant at which a student sees the colour change, or null when it never comes.
export function colourChange(name, setup) {
  const rising = PRODUCTS[setup.titrant].role === 'base';
  const stop = INDICATORS[name].stop[rising ? 'base' : 'acid'];
  const passed = (v) => (rising ? titrationPH(setup, v) >= stop : titrationPH(setup, v) <= stop);
  let [low, high] = [0, 4 * equivalenceVolume(setup)];
  if (!passed(high)) return null;
  for (let i = 0; i < 40; i++) {
    const v = (low + high) / 2;
    if (passed(v)) high = v;
    else low = v;
  }
  return high;
}

// An indicator fits when its visible end point falls within 0.1 mL (or 1 %) of the equivalence.
export function indicatorFits(name, setup) {
  const eq = equivalenceVolume(setup);
  if (!Number.isFinite(eq)) return false;
  const kind = PRODUCTS[setup.titrant].role;
  const stop = INDICATORS[name].stop[kind];
  const gap = Math.max(0.1, eq * 0.01);
  const before = titrationPH(setup, eq - gap);
  const after = titrationPH(setup, eq + gap);
  return Math.min(before, after) <= stop && stop <= Math.max(before, after);
}

// Among the indicators that fit, the one whose end point is the closest to the equivalence.
export function bestIndicator(setup) {
  const kind = PRODUCTS[setup.titrant].role;
  const target = titrationPH(setup, equivalenceVolume(setup));
  return Object.keys(INDICATORS)
    .filter((name) => indicatorFits(name, setup))
    .sort((a, b) => Math.abs(INDICATORS[a].stop[kind] - target) - Math.abs(INDICATORS[b].stop[kind] - target))[0] ?? null;
}

export function titrationPH({ analyte, analyteC, analyteV, titrant, titrantC, water = 0 }, added) {
  return pH({ [analyte]: analyteC * analyteV, [titrant]: titrantC * added }, analyteV + water + added);
}
