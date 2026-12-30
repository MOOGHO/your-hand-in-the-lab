// Does the AI find the idea behind the sentence of a student? Compared with a simple search of words.
// The first 60 sentences were used to correct the method. The next 60 were written afterwards and used once.
// Limit: the sentences and their labels were written by the authors, not by students.

import { aiUsage } from '../server/ai.js';
import { config } from '../server/config.js';
import { IDEAS, possible, sortReason } from '../server/why.js';
import { askedOf, pricesOf } from '../shared/class.js';
import { quantile, rate, save } from './score.js';

const lab = { type: 'titration', analyte: { product: 'HCl', c: 0.08, mL: 20 }, titrant: { product: 'NaOH', c: 0.1 }, tolerance_mL: 0.2 };
const done = { taken: 20, said: 20, added: 16, reading: 16, turn: 16, late: 0, found: 0.08 };
// What happened on the bench: tap closed too late, too early, or 19 mL taken and 20 written.
const CASES = {
  late: { ...done, added: 17.2, reading: 17.2, found: 0.086 },
  early: { ...done, added: 14.9, reading: 14.9, found: 0.0745 },
  less: { ...done, taken: 19, added: 15.2, reading: 15.2, turn: 15.2, found: 0.076 },
  read: { ...done, reading: 17, found: 0.085 },
};

const FIRST = {
  fr: [
    ['late', 'high', 'right', 'jai compté plus de soude que necessaire donc n est plus grand'],
    ['late', 'high', 'right', 'V versé est trop grand et on multiplie par V donc ca augmente'],
    ['less', 'low', 'right', 'il y avait moins d’acide dans l’erlen que ce que je crois'],
    ['early', 'low', 'right', 'jai pas assez versé alors dans le calcul le volume est plus petit'],
    ['late', 'low', 'dilution', 'ya plus de liquide donc cest plus dilué'],
    ['late', 'low', 'dilution', 'en ajoutant trop de base on a dilué l’acide'],
    ['late', 'low', 'dilution', 'le volume total dans la fiole augmente donc la solution est moins concentrée'],
    ['late', 'low', 'dilution', 'ca rajoute trop d’eau'],
    ['late', 'same', 'noEffect', 'la couleur avait deja changé donc la suite ca compte plus'],
    ['late', 'same', 'noEffect', 'c juste quelques gouttes ca change rien'],
    ['less', 'same', 'noEffect', '1 mL cest negligeable'],
    ['late', 'same', 'noEffect', 'tout l’acide a deja réagi, le surplus de soude ne joue pas'],
    ['late', 'low', 'reversed', 'on divise par le volume versé donc ca diminue'],
    ['early', 'high', 'reversed', 'V versé est au denominateur, il est plus petit donc c plus grand'],
    ['less', 'high', 'reversed', 'si on prend moins, dans la formule on divise par moins donc ca monte'],
    ['late', 'low', 'reversed', 'dans la formule c’est l’inverse, plus on verse de soude plus le résultat du calcul est petit'],
    ['late', 'high', 'unknown', 'jsp'],
    ['late', 'high', 'unknown', 'parce que cest faux'],
    ['less', 'low', 'unknown', 'elle est trop petite'],
    ['late', 'low', 'unknown', 'jai mal fait la manip monsieur'],
  ],
  en: [
    ['late', 'high', 'right', 'i counted more base than the acid really needed so more moles'],
    ['late', 'high', 'right', 'the volume in the calculation is bigger so the answer is bigger'],
    ['less', 'low', 'right', 'less acid in the flask than 20 mL so it needs less base'],
    ['early', 'low', 'right', 'the acid was not all neutralised, i found fewer moles'],
    ['late', 'low', 'dilution', 'more liquid makes it weaker'],
    ['late', 'low', 'dilution', 'the acid got watered down by the extra'],
    ['late', 'low', 'dilution', 'same acid but in a bigger volume now so less concentrated'],
    ['late', 'low', 'dilution', 'because it is diluted'],
    ['late', 'same', 'noEffect', 'it was already pink so it doesnt matter after'],
    ['late', 'same', 'noEffect', 'only a tiny bit more, wont change the answer'],
    ['less', 'same', 'noEffect', 'concentration is the same whatever volume you take'],
    ['late', 'same', 'noEffect', 'the reaction is finished so extra base does nothing'],
    ['late', 'low', 'reversed', 'you divide by the volume of base so bigger volume smaller answer'],
    ['early', 'high', 'reversed', 'the burette volume goes at the bottom so a small one gives a big c'],
    ['less', 'high', 'reversed', 'in the formula taking less makes the result go up'],
    ['late', 'low', 'reversed', 'c is n over v and v poured is too big'],
    ['late', 'high', 'unknown', 'idk'],
    ['late', 'high', 'unknown', 'because i made a mistake'],
    ['less', 'low', 'unknown', 'too low'],
    ['late', 'same', 'unknown', 'my friend told me'],
  ],
  ar: [
    ['late', 'high', 'right', 'حسبت كمية صودا أكبر من التي يحتاجها الحمض'],
    ['late', 'high', 'right', 'الحجم المسكوب في الحساب اكبر اذن النتيجة اكبر'],
    ['less', 'low', 'right', 'كان في الدورق حمض اقل مما كتبت'],
    ['early', 'low', 'right', 'لم اسكب ما يكفي فعدد المولات المحسوب اصغر'],
    ['late', 'low', 'dilution', 'لأن السائل كثر فصار المحلول مخففا'],
    ['late', 'low', 'dilution', 'حيت كاين بزاف ديال الما'],
    ['late', 'low', 'dilution', 'حجم الخليط ازداد فنقص تركيز الحمض فيه'],
    ['late', 'low', 'dilution', 'الزيادة خففت الحمض'],
    ['late', 'same', 'noEffect', 'اللون تغير من قبل اذن الباقي لا يحسب'],
    ['late', 'same', 'noEffect', 'غير شوية قطرات ما كتبدل والو'],
    ['less', 'same', 'noEffect', 'واحد مليلتر لا يؤثر'],
    ['late', 'same', 'noEffect', 'التفاعل انتهى والزيادة لا تغير شيئا'],
    ['late', 'low', 'reversed', 'نقسم على الحجم المسكوب اذن كلما كبر صغر التركيز'],
    ['early', 'high', 'reversed', 'الحجم المسكوب في المقام واذا نقص يكبر الناتج'],
    ['less', 'high', 'reversed', 'اخذنا حجما اقل وفي القانون العلاقة عكسية فالنتيجة تكبر'],
    ['late', 'low', 'reversed', 'في الحساب كلما سكبنا اكثر نجد تركيزا اصغر لاننا نقسم عليه'],
    ['late', 'high', 'unknown', 'لا أعرف'],
    ['late', 'high', 'unknown', 'لأنه خطأ'],
    ['less', 'low', 'unknown', 'اصغر من الحقيقي'],
    ['late', 'low', 'unknown', 'الأستاذ قال ذلك'],
  ],
};

const NEW = {
  fr: [
    ['late', 'high', 'right', 'j ai mis trop de NaOH et apres je calcule avec ce volume la donc la conc monte'],
    ['read', 'high', 'right', 'jai lu un volume au dessus du vrai et la formule le multiplie'],
    ['less', 'low', 'right', 'la pipette etait pas remplie jusquau trait, y avait moins de moles dedans mais moi jai fait comme si c’etait 20'],
    ['early', 'low', 'right', 'il restait encore de l’acide pas neutralisé que jai pas compté'],
    ['late', 'low', 'dilution', 'le mélange est devenu plus clair et moins fort'],
    ['late', 'low', 'dilution', 'quand on rajoute du liquide la solution s’affaiblit'],
    ['late', 'low', 'dilution', 'l’acide se retrouve mélangé dans un volume plus gros a la fin'],
    ['late', 'low', 'dilution', 'les ions sont plus eloignés les uns des autres vu quil ya plus de solution'],
    ['late', 'same', 'noEffect', 'l’équivalence etait passée, apres il se passe plus rien'],
    ['late', 'same', 'noEffect', 'c’est que 1 mL sur 17 franchement'],
    ['read', 'same', 'noEffect', 'la lecture c pas la chimie, la solution elle reste pareille'],
    ['less', 'same', 'noEffect', 'une concentration ca depend pas de la quantité quon prend'],
    ['late', 'low', 'reversed', 'c = n/V, V augmente, c descend'],
    ['early', 'high', 'reversed', 'V plus petit en bas de la fraction'],
    ['less', 'high', 'reversed', 'c’est proportionnel a l’envers entre le volume pris et c'],
    ['read', 'low', 'reversed', 'plus le volume lu est grand plus la fraction est petite'],
    ['late', 'high', 'unknown', 'c logique'],
    ['late', 'high', 'unknown', 'car la concentration est plus grande que la vraie'],
    ['early', 'low', 'unknown', 'je me suis trompé de moment'],
    ['late', 'low', 'unknown', 'au hasard'],
  ],
  en: [
    ['late', 'high', 'right', 'I used the big burette number, so it looks like there was more acid than there really is'],
    ['read', 'high', 'right', 'reading too far down the scale adds moles that never went in'],
    ['less', 'low', 'right', 'I worked it out for 20 but only 19 was really there to react'],
    ['early', 'low', 'right', 'stopped before all the acid was used up so i counted too little base'],
    ['late', 'low', 'dilution', 'the flask is fuller so everything is spread out more'],
    ['late', 'low', 'dilution', 'adding more solution thins it out'],
    ['late', 'low', 'dilution', 'its like putting too much water in juice'],
    ['late', 'low', 'dilution', 'total volume went up, acid stayed, so weaker acid'],
    ['late', 'same', 'noEffect', 'after the end point nothing else happens anyway'],
    ['late', 'same', 'noEffect', '1 mL is nothing compared to 20'],
    ['read', 'same', 'noEffect', 'i only read it wrong, the acid in the flask is still the same acid'],
    ['less', 'same', 'noEffect', 'a cup or a spoon of the same solution has the same strength'],
    ['late', 'low', 'reversed', 'c = n / V and V went up'],
    ['early', 'high', 'reversed', 'dividing by a small volume gives a large number'],
    ['less', 'high', 'reversed', 'volume and concentration go opposite ways in the equation'],
    ['read', 'low', 'reversed', 'bigger reading on the bottom of the fraction'],
    ['late', 'high', 'unknown', 'it just is'],
    ['late', 'high', 'unknown', 'the concentration is higher than it should be'],
    ['early', 'low', 'unknown', 'i was not paying attention'],
    ['late', 'low', 'unknown', 'guess'],
  ],
  ar: [
    ['late', 'high', 'right', 'استعملت في الحساب حجما يفوق الحجم الذي تفاعل حقا'],
    ['read', 'high', 'right', 'قرأت رقما أعلى من الحقيقي ونحن نضرب فيه'],
    ['less', 'low', 'right', 'حسبت على 20 لكن الماصة أخذت 19 فقط'],
    ['early', 'low', 'right', 'بقي حمض لم يتفاعل ولم أحسبه'],
    ['late', 'low', 'dilution', 'الدورق امتلأ أكثر فضعف الحمض'],
    ['late', 'low', 'dilution', 'بحال إلا زدنا الما فالعصير'],
    ['late', 'low', 'dilution', 'المحلول ولى خفيف'],
    ['late', 'low', 'dilution', 'نفس كمية الحمض موزعة في حجم أكبر'],
    ['late', 'same', 'noEffect', 'بعد التكافؤ لا يحدث أي شيء'],
    ['late', 'same', 'noEffect', 'مليلتر واحد قليل جدا مقارنة مع 17'],
    ['read', 'same', 'noEffect', 'أخطأت في القراءة فقط والمحلول بقي كما هو'],
    ['less', 'same', 'noEffect', 'التركيز لا يتعلق بالكمية التي نأخذها'],
    ['late', 'low', 'reversed', 'c = n/V و V زاد'],
    ['early', 'high', 'reversed', 'القسمة على عدد صغير تعطي عددا كبيرا'],
    ['less', 'high', 'reversed', 'الحجم والتركيز يتناسبان عكسيا'],
    ['read', 'low', 'reversed', 'الرقم الكبير يوجد تحت خط الكسر'],
    ['late', 'high', 'unknown', 'هكذا فقط'],
    ['late', 'high', 'unknown', 'لأن التركيز أكبر من الحقيقي'],
    ['early', 'low', 'unknown', 'لم أكن منتبها'],
    ['late', 'low', 'unknown', 'ما عرفتش'],
  ],
};

// What a program without AI could do. These words were chosen on the first list.
const WORDS = [
  ['dilution', /dilu|water|weaker|liquid|\beau\b|مخفف|خفف|ماء|الما|سائل/i],
  ['noEffect', /rien|neglig|négl|compte plus|matter|nothing|wont|same|لا يؤثر|لا تغير|لا يحسب|والو/i],
  ['reversed', /divis|dénom|denom|invers|formul|over|قسم|المقام|عكس/i],
  ['right', /plus|moins|trop|more|less|bigger|fewer|اكبر|أكبر|اقل|اصغر/i],
];
const byWords = (text, ideas) => WORDS.find(([idea, r]) => ideas.includes(idea) && r.test(text))?.[0] ?? 'unknown';

const rows = [];
for (const [set, sentences] of Object.entries({ first: FIRST, new: NEW })) for (const [lang, list] of Object.entries(sentences)) {
  for (const [what, side, idea, text] of list) {
    const written = CASES[what];
    const prices = pricesOf(lab, written);
    const start = performance.now();
    const ai = await sortReason(text, { asked: askedOf(prices), side, prices, written }, lang).catch((e) => `error: ${e.message}`);
    rows.push({ set, lang, what, side, text, idea, ai, words: byWords(text, possible(side, askedOf(prices))), ms: Math.round(performance.now() - start) });
    if (ai !== idea) console.log(set, lang, `${idea}, AI says ${ai}:`, text);
  }
}
const good = (list, who) => rate(list.filter((r) => r[who] === r.idea).length, list.length);
const false_ = ['dilution', 'noEffect', 'reversed'];
const summarise = (rows) => ({
  sentences: rows.length,
  ai: good(rows, 'ai'), words: good(rows, 'words'),
  byLanguage: Object.fromEntries(Object.keys(FIRST).map((l) => [l, good(rows.filter((r) => r.lang === l), 'ai')])),
  // The worst error for a teacher: a right reason shown as a false idea.
  rightReasonAccused: `${rows.filter((r) => r.idea === 'right' && false_.includes(r.ai)).length}/${rows.filter((r) => r.idea === 'right').length}`,
  falseIdeaCalledRight: `${rows.filter((r) => false_.includes(r.idea) && r.ai === 'right').length}/${rows.filter((r) => false_.includes(r.idea)).length}`,
  confusion: Object.fromEntries(IDEAS.map((i) => [i, Object.fromEntries(IDEAS.map((j) => [j, rows.filter((r) => r.idea === i && r.ai === j).length]))])),
});
const summary = { model: config.ai.model, first: summarise(rows.filter((r) => r.set === 'first')), new: summarise(rows.filter((r) => r.set === 'new')), medianMs: quantile(rows.map((r) => r.ms), 0.5), meanTokens: { in: Math.round(aiUsage().tokensIn / rows.length), out: Math.round(aiUsage().tokensOut / rows.length) } };
console.dir(summary, { depth: 5 });
save('why', { limit: 'sentences and labels written by the authors, no real student', summary, rows });
