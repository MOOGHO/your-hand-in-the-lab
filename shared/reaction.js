// Reactions proposed by the AI and checked by code.
// The AI says WHICH reaction happens. This file refuses it when atoms or charges
// do not balance, then computes HOW MUCH reacts.

const TOKEN = /([A-Z][a-z]?|\(|\)|\[|\]|\d+)/y;

const ELEMENTS = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr ' +
  'Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pt Au Hg Tl Pb Bi').split(' '));

const SUBSCRIPTS = '₀₁₂₃₄₅₆₇₈₉';
const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

function normalise(text) {
  let superscript = false;
  let out = '';
  for (const ch of text.replace(/\s+/g, '').replace(/−|–/g, '-')) {
    const sup = SUPERSCRIPTS.indexOf(ch);
    if (sup >= 0 || ch === '⁺' || ch === '⁻') {
      if (!superscript) out += '^';
      superscript = true;
      out += sup >= 0 ? sup : ch === '⁺' ? '+' : '-';
    } else {
      const sub = SUBSCRIPTS.indexOf(ch);
      out += sub >= 0 ? sub : ch;
    }
  }
  return out;
}

// "Cu^2+", "SO4^2-", "OH-", "[Cu(NH3)4]^2+", "CuSO4" -> { atoms, charge }
export function parseFormula(raw) {
  const text = normalise(String(raw)).replace(/\((aq|s|l|g)\)$/i, '');
  const m = /^(.*?)(?:\^?(\d*)([+-]))?$/.exec(text);
  let body = m[1];
  const size = m[2];
  // Without "^", only a lone symbol is clear: "Cu2+" is read, "SO42-" is refused.
  if (m[3] && size && !text.includes('^') && !/^[A-Z][a-z]?$/.test(body)) throw new Error(`ambiguous charge in "${raw}"`);
  if (body.endsWith('^')) body = body.slice(0, -1);
  const charge = m[3] ? (m[3] === '+' ? 1 : -1) * Number(size || 1) : 0;
  const stack = [{}];
  TOKEN.lastIndex = 0;
  let last = null;
  let position = 0;
  const merge = (into, from, k) => {
    for (const [el, n] of Object.entries(from)) into[el] = (into[el] || 0) + n * k;
  };
  const flush = (k) => {
    if (last) merge(stack[stack.length - 1], last, k);
    last = null;
  };
  while (position < body.length) {
    TOKEN.lastIndex = position;
    const t = TOKEN.exec(body);
    if (!t) throw new Error(`cannot read "${raw}"`);
    position = TOKEN.lastIndex;
    if (/^\d+$/.test(t[1])) {
      if (!last) throw new Error(`cannot read "${raw}"`);
      flush(Number(t[1]));
    } else if (t[1] === '(' || t[1] === '[') {
      flush(1);
      stack.push({});
    } else if (t[1] === ')' || t[1] === ']') {
      flush(1);
      if (stack.length < 2) throw new Error(`cannot read "${raw}"`);
      last = stack.pop();
    } else {
      flush(1);
      if (!ELEMENTS.has(t[1])) throw new Error(`unknown element "${t[1]}" in "${raw}"`);
      last = { [t[1]]: 1 };
    }
  }
  flush(1);
  if (stack.length !== 1 || Object.keys(stack[0]).length === 0) throw new Error(`cannot read "${raw}"`);
  return { atoms: stack[0], charge };
}

// One way of writing each species, so that "OH-", "OH^-" and "OH⁻" are the same key.
export function canonical(raw) {
  const { charge } = parseFormula(raw);
  const body = normalise(String(raw)).replace(/\((aq|s|l|g)\)$/i, '').replace(/\^?\d*[+-]$/, (tail) => (tail.startsWith('^') ? '' : tail.replace(/\d*[+-]$/, '')));
  if (!charge) return body;
  return `${body}^${Math.abs(charge) > 1 ? Math.abs(charge) : ''}${charge > 0 ? '+' : '-'}`;
}

function total(side) {
  const sum = { atoms: {}, charge: 0 };
  for (const { formula, coef } of side) {
    if (!Number.isInteger(coef) || coef < 1 || coef > 20) throw new Error(`bad coefficient for "${formula}"`);
    const { atoms, charge } = parseFormula(formula);
    for (const [el, n] of Object.entries(atoms)) sum.atoms[el] = (sum.atoms[el] || 0) + n * coef;
    sum.charge += charge * coef;
  }
  return sum;
}

// Returns [] when the equation conserves every atom and the charge, or the list of problems.
export function checkReaction({ reactants, products }) {
  if (!Array.isArray(reactants) || !Array.isArray(products) || !reactants.length || !products.length) {
    return ['a side of the equation is empty'];
  }
  let left;
  let right;
  try {
    left = total(reactants);
    right = total(products);
  } catch (e) {
    return [e.message];
  }
  const problems = [];
  for (const el of new Set([...Object.keys(left.atoms), ...Object.keys(right.atoms)])) {
    const [a, b] = [left.atoms[el] || 0, right.atoms[el] || 0];
    if (a !== b) problems.push(`${el}: ${a} before, ${b} after`);
  }
  if (left.charge !== right.charge) problems.push(`charge: ${left.charge} before, ${right.charge} after`);
  const same = (side) => side.map((s) => `${s.coef}${normalise(s.formula)}`).sort().join('+');
  if (!problems.length && same(reactants) === same(products)) problems.push('nothing changes');
  return problems;
}

// amounts: { [formula]: mmol }. Applies the reaction to completion and returns the extent in mmol.
export function react(amounts, { reactants, products }) {
  let extent = Infinity;
  for (const { formula, coef } of reactants) extent = Math.min(extent, (amounts[formula] || 0) / coef);
  if (!(extent > 1e-12) || extent === Infinity) return 0;
  for (const { formula, coef } of reactants) amounts[formula] = Math.max(0, amounts[formula] - extent * coef);
  for (const { formula, coef } of products) amounts[formula] = (amounts[formula] || 0) + extent * coef;
  return extent;
}

export function writeEquation({ reactants, products }) {
  const side = (s) => s.map(({ formula, coef }) => (coef === 1 ? formula : `${coef} ${formula}`)).join(' + ');
  return `${side(reactants)} = ${side(products)}`;
}

const ANIONS = { CH3COO: 1, MnO4: 1, HCO3: 1, CrO4: 2, S2O3: 2, NO3: 1, SCN: 1, SO4: 2, SO3: 2, CO3: 2, PO4: 3, OH: 1, Cl: 1, Br: 1, I: 1, F: 1, S: 2 };
const CATIONS = { NH4: [1], H: [1], Li: [1], Na: [1], K: [1], Ag: [1], Mg: [2], Ca: [2], Sr: [2], Ba: [2], Mn: [2], Co: [2], Ni: [2], Cu: [2], Zn: [2], Pb: [2], Sn: [2], Fe: [2, 3], Al: [3], Cr: [3] };
const WHOLE = ['NH3', 'CH3COOH'];

// "FeCl3" -> Fe^3+ and 3 Cl^-. Returns null for a product that this table does not know.
export function dissociate(raw) {
  const formula = canonical(raw);
  if (WHOLE.includes(formula)) return [{ formula, coef: 1 }];
  for (const [anion, z] of Object.entries(ANIONS)) {
    const m = new RegExp(`^([A-Z][a-z]?|NH4|\\(NH4\\))(\\d*)(?:${anion}|\\(${anion}\\)(\\d+))$`).exec(formula)
      ?? (anion.length <= 2 && new RegExp(`^([A-Z][a-z]?|NH4)(\\d*)${anion}(\\d+)$`).exec(formula));
    if (!m) continue;
    const cation = m[1].replace(/[()]/g, '');
    const [n, k] = [Number(m[2] || 1), Number(m[3] || 1)];
    const charge = (k * z) / n;
    if (!CATIONS[cation]?.includes(charge)) continue;
    const size = (c) => (c > 1 ? c : '');
    return [{ formula: `${cation}^${size(charge)}+`, coef: n }, { formula: `${anion}^${size(z)}-`, coef: k }];
  }
  return null;
}

// The same species written in two ways ("FeSCN^2+" and "[Fe(SCN)]^2+") has the same key.
export function composition(raw) {
  const { atoms, charge } = parseFormula(raw);
  return `${Object.keys(atoms).sort().map((el) => el + atoms[el]).join('')}/${charge}`;
}

const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

// Finds the coefficients. The AI only has to name the species. Whole numbers all along, no rounding.
// Returns null when there is no answer, or more than one.
export function balance({ reactants, products }) {
  const species = [...reactants, ...products].map(({ formula }, i) => ({ ...parseFormula(formula), sign: i < reactants.length ? 1 : -1 }));
  const n = species.length;
  if (!reactants.length || !products.length || n > 8) return null;
  const elements = [...new Set(species.flatMap((s) => Object.keys(s.atoms)))];
  const rows = [...elements.map((el) => species.map((s) => s.sign * (s.atoms[el] ?? 0))), species.map((s) => s.sign * s.charge)];
  const pivots = [];
  for (let col = 0; col < n; col++) {
    const r = pivots.length;
    const at = rows.findIndex((row, i) => i >= r && row[col]);
    if (at < 0) continue;
    [rows[r], rows[at]] = [rows[at], rows[r]];
    for (const [i, row] of rows.entries()) {
      if (i === r || !row[col]) continue;
      const [p, q] = [rows[r][col], row[col]];
      const next = row.map((v, k) => v * p - rows[r][k] * q);
      const d = next.reduce(gcd, 0) || 1;
      rows[i] = next.map((v) => v / d);
    }
    pivots.push(col);
  }
  if (pivots.length !== n - 1) return null;
  const free = [...Array(n).keys()].find((c) => !pivots.includes(c));
  const scale = pivots.reduce((m, col, r) => (m * Math.abs(rows[r][col])) / gcd(m, rows[r][col]), 1);
  const coef = Array(n).fill(scale);
  pivots.forEach((col, r) => (coef[col] = (-rows[r][free] * scale) / rows[r][col]));
  const d = coef.reduce(gcd, 0);
  const whole = coef.map((v) => v / d);
  if (whole.some((v) => v < 1 || v > 20)) return null;
  const give = (list, from) => list.map(({ formula }, i) => ({ formula, coef: whole[from + i] }));
  return { reactants: give(reactants, 0), products: give(products, reactants.length) };
}
