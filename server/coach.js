// The three other jobs of the AI: give a reason, propose the next lab, know a reaction.
// Code always has the last word, and always has an answer of its own.

import { AiError, ask } from './ai.js';
import { canBeFinished } from '../shared/bot.js';
import { INDICATORS, PRODUCTS, equivalenceVolume } from '../shared/chem.js';
import { COLOURED, checkLab, mixLab } from '../shared/lab.js';
import { KNOWN } from '../shared/known.js';
import { LANGUAGES, MISTAKES, REASONS, say } from '../shared/messages.js';
import { focusOf, generateLab, typeFor } from '../shared/next.js';
import { balance, canonical, composition, dissociate } from '../shared/reaction.js';
import { productOf } from './sheet.js';

// --- 1. A reason ---------------------------------------------------------

const NUMBER_WORDS = {
  en: /\b(two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|hundred|half|twice|double)\b/i,
  fr: /\b(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|vingt|trente|cent|moitié|double)\b/i,
  ar: /(اثنان|اثنين|ثلاث|أربع|خمس|ستة|سبع|ثماني|تسع|عشر|نصف|ضعف)/,
};
const MORE = /\b(add more|pour more|keep pouring|continue pouring|ajoute(r|z)? (plus|encore)|verse(r|z)? (plus|encore)|continue(r|z)? (à|de) verser)\b|أضف المزيد|اسكب المزيد/i;
const LESS = /\b(too much|poured too|trop versé|versé trop|dépassé)\b|أكثر من اللازم/i;
const TOO_MUCH = ['OVERSHOOT', 'OVER_LINE', 'TOO_MUCH_INDICATOR', 'FAST_NEAR_END'];
const TOO_LITTLE = ['STOPPED_EARLY', 'UNDER_LINE'];

// Returns null when the sentence may be shown, or why it is refused.
export function refuseReason(text, code, lang) {
  if (typeof text !== 'string') return 'not a text';
  const s = text.trim();
  if (s.length < 15 || s.length > 280) return 'length';
  if (/[<>{}[\]]|https?:|www\./i.test(s)) return 'markup or link';
  if (/[0-9٠-٩۰-۹]/.test(s)) return 'a number';
  if (NUMBER_WORDS[lang].test(s)) return 'a number in words';
  if (TOO_MUCH.includes(code) && MORE.test(s)) return 'opposite advice';
  if (TOO_LITTLE.includes(code) && LESS.test(s)) return 'opposite advice';
  if (lang === 'ar' && !/[\u0600-\u06ff]/.test(s)) return 'wrong language';
  if (lang !== 'ar' && /[\u0600-\u06ff\u4e00-\u9fff]/.test(s)) return 'wrong language';
  const french = (s.match(/\b(le|la|les|des|du|une?|et|est|que|qui|dans|pour|avec|ton|ta|tes|tu)\b/gi) ?? []).length;
  const english = (s.match(/\b(the|and|is|are|of|to|with|your|you|that|this|for|in)\b/gi) ?? []).length;
  if ((lang === 'fr' && english > 0 && english >= french) || (lang === 'en' && french > english)) return 'wrong language';
  return null;
}

const describe = (lab) => ({
  titration: () => `titration of ${lab.analyte.product} by ${lab.titrant.product}, with a burette`,
  dilution: () => `dilution of a ${lab.product} solution in a volumetric flask`,
  mix: () => `mixing ${lab.a.formula} and ${lab.b.formula} solutions`,
}[lab.type]());

// spend: called just before the AI. When it throws, the code answers alone.
export async function explain(mistake, lab, lang, spend = () => {}) {
  const code = mistake.code;
  if (!MISTAKES[code]) throw new AiError('unknown mistake');
  const prepared = { text: say(REASONS, code, lang), source: 'prepared' };
  try {
    spend();
    const { answer, recorded, ms } = await ask('reason', { code, lab: describe(lab), lang }, {
      system: `You are a kind chemistry teacher speaking to a 15-year-old student in ${{ en: 'English', fr: 'French, using "tu"', ar: 'simple Modern Standard Arabic' }[lang]}. Return only JSON: {"reason": "..."}. One short sentence, 25 words at most, that tells the student WHY this mistake matters. You receive the true reason: say the same thing for this lab, in your own words. Never add another cause or another fact. No number, no digit, no greeting, no blame.`,
      user: `Lab: ${describe(lab)}.\nMistake: ${say(MISTAKES, code, lang, mistake)}\nTrue reason: ${prepared.text}`,
      schema: { type: 'object', properties: { reason: { type: 'string' } }, required: ['reason'] },
      maxTokens: 160,
    });
    const refused = refuseReason(answer.reason, code, lang);
    return refused ? { ...prepared, refused } : { text: answer.reason.trim(), source: recorded ? 'recorded' : 'ai', ms };
  } catch (e) {
    if (!(e instanceof AiError)) throw e;
    return { ...prepared, refused: e.message };
  }
}

// --- 2. The next lab -------------------------------------------------------

const number = { type: 'number' };
const string = { type: 'string' };
const NEXT_SCHEMAS = {
  titration: {
    type: 'object',
    properties: {
      analyte: { type: 'object', properties: { product: { type: 'string', enum: Object.keys(PRODUCTS) }, c: number, mL: number }, required: ['product', 'c', 'mL'] },
      titrant: { type: 'object', properties: { product: { type: 'string', enum: ['NaOH', 'KOH', 'HCl', 'HNO3'] }, c: number }, required: ['product', 'c'] },
      tolerance_mL: number,
    },
    required: ['analyte', 'titrant', 'tolerance_mL'],
  },
  dilution: {
    type: 'object',
    properties: { product: { type: 'string', enum: COLOURED }, stock_c: number, target_c: number, final_mL: { type: 'number', enum: [50, 100, 200, 250] } },
    required: ['product', 'stock_c', 'target_c', 'final_mL'],
  },
  mix: {
    type: 'object',
    properties: { id: { type: 'string', enum: KNOWN.map((k) => k.id) }, a_mL: number, b_mL: number, a_c: number, b_c: number },
    required: ['id', 'a_mL', 'b_mL', 'a_c', 'b_c'],
  },
};
const RULES = {
  titration: 'An acid must meet a base, never weak with weak. Concentrations from 0.02 to 0.5 mol/L. Analyte volume from 5 to 25 mL. The end point must need between 5 and 22 mL of titrant: (c analyte x mL analyte x acidic or basic sites) / c titrant.',
  dilution: 'The pipette must take between 2 and 25 mL: target_c x final_mL / stock_c. Stock from 0.001 to 1 mol/L.',
  mix: 'Volumes from 3 to 22 mL, concentrations from 0.02 to 0.5 mol/L.',
};

export async function nextLab(history, previous, seed, spend = () => {}) {
  const focus = focusOf(history);
  const own = { lab: generateLab(history, seed, previous?.type), source: 'generator' };
  if (!focus) return own;
  const type = typeFor(focus, previous?.type);
  const counts = {};
  for (const { code } of history) counts[code] = (counts[code] || 0) + 1;
  try {
    spend();
    const { answer, recorded, ms } = await ask('next', { type, counts, previous }, {
      system: `You design a school chemistry exercise of type "${type}" that trains a student on one mistake. ${RULES[type]} Choose values different from the previous exercise, and slightly harder for this mistake. Return only JSON.`,
      user: `Mistake to train: ${say(MISTAKES, focus, 'en', {}).replace(/ mL/g, ' some mL')}\nMistakes counted so far: ${JSON.stringify(counts)}\nPrevious exercise: ${JSON.stringify(previous ?? null)}`,
      schema: NEXT_SCHEMAS[type],
      maxTokens: 300,
      temperature: 0.4,
    });
    // A copy: the corrections below must not change the recorded answer of the AI.
    const lab = type === 'mix' ? fromKnown(answer) : { ...structuredClone(answer), type };
    if (type === 'titration' && typeof lab.tolerance_mL === 'number') lab.tolerance_mL = Math.max(0.15, Math.min(0.5, lab.tolerance_mL));
    const repaired = type === 'titration' && fitBurette(lab);
    const problems = checkLab(lab);
    if (!problems.length && !canBeFinished(lab)) problems.push('the robot student cannot finish it');
    if (problems.length) return { ...own, refused: problems };
    return { lab: { ...lab, focus }, source: recorded ? 'recorded' : 'ai', repaired, ms };
  } catch (e) {
    if (!(e instanceof AiError)) throw e;
    return { ...own, refused: [e.message] };
  }
}

// The model often forgets to compute the end point. The code corrects the concentration of the titrant.
function fitBurette(lab) {
  const { analyte, titrant } = lab;
  if (!PRODUCTS[analyte?.product] || !PRODUCTS[titrant?.product] || !(analyte.c > 0) || !(analyte.mL > 0) || !(titrant.c > 0)) return false;
  const mL = equivalenceVolume({ analyte: analyte.product, analyteC: analyte.c, analyteV: analyte.mL, titrant: titrant.product, titrantC: titrant.c });
  if (mL >= 5 && mL <= 22) return false;
  titrant.c = Number(((titrant.c * mL) / 15).toPrecision(2));
  return true;
}

function fromKnown({ id, a_mL, b_mL, a_c, b_c }) {
  const k = KNOWN.find((r) => r.id === id);
  if (!k) return { type: 'mix' };
  return { type: 'mix', known: id, a: { ...k.a, c: a_c, mL: a_mL }, b: { ...k.b, c: b_c, mL: b_mL }, reaction: k.reaction, effect: k.effect };
}

// --- 3. A reaction ----------------------------------------------------------

const species = { type: 'array', items: { type: 'object', properties: { formula: string, coef: { type: 'integer' } }, required: ['formula', 'coef'] } };
const REACTION_SCHEMA = {
  type: 'object',
  properties: {
    happens: { type: 'boolean' },
    a: string,
    b: string,
    reactants: species,
    products: species,
    effect: { type: 'string', enum: ['precipitate', 'gas', 'colour', 'none'] },
    colour: string,
  },
  required: ['a', 'b', 'happens', 'reactants', 'products', 'effect', 'colour'],
};

const REACTION_SYSTEM = `You know school chemistry. Two dilute aqueous solutions are mixed at room temperature. Return only JSON.
"a" and "b": the formula of the product in solution A and in solution B before mixing, for example "MgCl2".
"happens": is there a visible reaction?
"reactants" and "products": the net ionic equation, balanced in atoms and in charge, without spectator ions.
"effect": precipitate, gas, colour or none. "colour": hex colour of the precipitate or of the new solution, "#000000" for a gas.
Write charges with a caret: "Cu^2+", "OH^-", "SO4^2-", "Fe^3+". If nothing happens, reactants and products are empty lists.`;

export async function askReaction(nameA, nameB) {
  const clean = (s) => String(s).replace(/[^\p{L}\p{N}()+\-^ ',.]/gu, '').slice(0, 60);
  const input = [clean(nameA), clean(nameB)];
  return ask('reaction', input, { system: REACTION_SYSTEM, user: `Solution A: ${input[0]}\nSolution B: ${input[1]}`, schema: REACTION_SCHEMA, maxTokens: 500 });
}

// The AI names the species, the code finds the coefficients.
// The proposal becomes a lab only if the formulas can be read, the atoms and the charges balance,
// and the reactants really are in the two bottles. The ions of each bottle come from a table, not from the AI.
export function labFromReaction(answer, names = [], { a = 10, b = 10, cA = 0.1, cB = 0.1 } = {}) {
  if (!answer.happens) return { lab: null, problems: ['the AI says that nothing visible happens'] };
  try {
    const list = (s) => s.map(({ formula, coef }) => ({ formula: canonical(formula), coef }));
    const rgb = [1, 3, 5].map((i) => parseInt(answer.colour?.slice(i, i + 2), 16));
    const bottle = (i, c, mL) => {
      const formula = productOf(names[i]) ?? canonical([answer.a, answer.b][i]);
      const ions = dissociate(formula);
      if (!ions) throw new Error(`${formula} is not in the table of solutions`);
      return { formula, name: { en: formula }, ions, c, mL };
    };
    const effect = { kind: answer.effect, ...(rgb.every(Number.isFinite) && answer.effect !== 'gas' && { rgb }) };
    const lab = {
      type: 'mix',
      a: bottle(0, cA, a),
      b: bottle(1, cB, b),
      reaction: { reactants: list(answer.reactants), products: list(answer.products) },
      effect,
    };
    lab.reaction = balance(lab.reaction) ?? lab.reaction;
    const book = KNOWN.find((k) => sameReaction(k, lab));
    if (book) return { lab: { ...mixLab(book.id, { cA, cB, a, b }) }, problems: [], known: true };
    const problems = checkLab(lab);
    if (lab.reaction.products.some((p) => [lab.a.formula, lab.b.formula].includes(p.formula))) problems.push('a product is already in a bottle');
    return { lab: problems.length ? null : lab, problems, known: false };
  } catch (e) {
    return { lab: null, problems: [e.message] };
  }
}

// Same bottles and same species as a reaction of the school list: its equation and its colour come from the book.
function sameReaction(k, lab) {
  const bottles = [lab.a.formula, lab.b.formula].sort().join();
  const key = (side) => side.map(({ formula }) => composition(formula)).sort().join();
  return [k.a.formula, k.b.formula].sort().join() === bottles
    && key(k.reaction.reactants) === key(lab.reaction.reactants) && key(k.reaction.products) === key(lab.reaction.products);
}

export const indicators = Object.keys(INDICATORS);
export const languages = Object.keys(LANGUAGES);
