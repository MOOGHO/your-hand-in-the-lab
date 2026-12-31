// The sheet that the teacher gives back to one student: what went wrong, what it changed, and what to work on.
// Every sentence is written here in advance and chosen by the measures. The AI writes none of them.

import { LINKS } from './class.js';
import { explanationOf, factOf, isAside, linkName, shortOf } from './class-words.js';
import { exercise } from './exercises.js';

const GESTURE = {
  pipette: {
    en: 'Stop when the bottom of the curve touches the line, with your eye at its level. If you took another volume, write that one: the calculation stays right.',
    fr: 'Arrête-toi quand le bas du ménisque touche le trait, l’œil à sa hauteur. Si tu as pris un autre volume, note celui-là : le calcul restera juste.',
    ar: 'توقف عندما يلامس أسفل التقعر الخط، وعينك في مستواه. إذا أخذت حجما آخر فسجله: يبقى الحساب صحيحا.',
  },
  indicator: {
    en: 'Before you begin, look for the pH at the end point and choose the indicator that changes around it. Put two or three drops before you open the tap.',
    fr: 'Avant de commencer, cherche le pH à l’équivalence et choisis l’indicateur qui change autour de cette valeur. Mets deux ou trois gouttes avant d’ouvrir le robinet.',
    ar: 'قبل البدء، ابحث عن pH عند نقطة التكافؤ واختر الكاشف الذي يتغير لونه حولها. ضع قطرتين أو ثلاثا قبل فتح الصنبور.',
  },
  tapHigh: {
    en: 'When the new colour takes longer to disappear, almost close the tap and finish drop by drop. Stop at the first colour that stays.',
    fr: 'Quand la nouvelle couleur met plus de temps à disparaître, ferme presque le robinet et finis goutte à goutte. Arrête-toi à la première couleur qui reste.',
    ar: 'عندما يتأخر اختفاء اللون الجديد، أغلق الصنبور تقريبا وأكمل قطرة قطرة. توقف عند أول لون يبقى.',
  },
  tapLow: {
    en: 'A colour that still disappears means that the reaction is not finished. Continue drop by drop until it stays.',
    fr: 'Une couleur qui disparaît encore veut dire que la réaction n’est pas finie. Continue goutte à goutte jusqu’à ce qu’elle reste.',
    ar: 'اللون الذي ما زال يختفي يعني أن التفاعل لم ينته. تابع قطرة قطرة حتى يبقى.',
  },
  reading: {
    en: 'A burette is read from the top: start from the number above the liquid, then count the small lines down to the bottom of the curve.',
    fr: 'Une burette se lit de haut en bas : pars du nombre situé au-dessus du liquide, puis compte les petits traits jusqu’au bas du ménisque.',
    ar: 'تقرأ السحاحة من الأعلى إلى الأسفل: ابدأ من الرقم الموجود فوق السائل، ثم عد التدريجات الصغيرة حتى أسفل التقعر.',
  },
  sums: {
    en: 'Write the reaction and the equality at the end point first, then put your volumes in it. Check: a larger volume poured must give a higher concentration.',
    fr: 'Écris d’abord la réaction et l’égalité à l’équivalence, puis remplace par tes volumes. Vérifie : un volume versé plus grand doit donner une concentration plus grande.',
    ar: 'اكتب أولا التفاعل والمساواة عند نقطة التكافؤ، ثم عوض بحجومك. تحقق: حجم مسكوب أكبر يجب أن يعطي تركيزا أكبر.',
  },
};

const ASIDE = {
  NO_GOGGLES: { en: 'Put on your goggles before you touch a bottle.', fr: 'Mets tes lunettes avant de toucher un flacon.', ar: 'ضع النظارات الواقية قبل لمس أي قارورة.' },
  SPILL: { en: 'Bring the glass above the container first, then tilt slowly.', fr: 'Place d’abord le verre au-dessus du récipient, puis incline doucement.', ar: 'ضع الزجاجة فوق الإناء أولا ثم أملها ببطء.' },
  PIPETTE_IN_BOTTLE: { en: 'Pour a little into the small beaker and take from it: the bottle stays clean.', fr: 'Verse un peu de solution dans le petit bécher et prélève dedans : le flacon reste propre.', ar: 'اسكب قليلا في الكأس الصغيرة وخذ منها: تبقى القارورة نظيفة.' },
  NOT_MEASURED: { en: 'Never pour from the bottle into the flask: use the pipette.', fr: 'Ne verse jamais du flacon dans l’erlenmeyer : passe par la pipette.', ar: 'لا تسكب أبدا من القارورة في الدورق: استعمل الماصة.' },
  INDICATOR_LATE: { en: 'Put the indicator before you open the tap.', fr: 'Mets l’indicateur avant d’ouvrir le robinet.', ar: 'ضع الكاشف قبل فتح الصنبور.' },
  TOO_MUCH_INDICATOR: { en: 'Two or three drops are enough.', fr: 'Deux ou trois gouttes suffisent.', ar: 'قطرتان أو ثلاث تكفي.' },
};

// True for everybody, so nothing false is printed if the AI has sorted the sentence badly.
const REASON = {
  dilution: { en: 'The liquid that you add does not change the quantity that you titrate. The calculation uses the volume poured, not the volume in the flask.', fr: 'Le liquide que tu ajoutes ne change pas la quantité que tu doses. Le calcul utilise le volume versé, pas le volume dans la fiole.', ar: 'السائل الذي تضيفه لا يغير الكمية التي تعايرها. يستعمل الحساب الحجم المسكوب وليس حجم الدورق.' },
  noEffect: { en: 'Every mL that you read enters the calculation. A mistake on a volume always moves the result.', fr: 'Chaque mL que tu lis entre dans le calcul. Une erreur sur un volume déplace toujours le résultat.', ar: 'كل mL تقرؤه يدخل في الحساب. الخطأ في الحجم يغير النتيجة دائما.' },
  reversed: { en: 'In the calculation, the volume poured multiplies and the volume taken divides.', fr: 'Dans le calcul, le volume versé multiplie et le volume prélevé divise.', ar: 'في الحساب، الحجم المسكوب يضرب والحجم المأخوذ يقسم.' },
  unknown: { en: 'Write the formula, then look at where the volume stands: it tells which way the mistake goes.', fr: 'Écris la formule, puis regarde où se trouve le volume : elle dit dans quel sens va l’erreur.', ar: 'اكتب الصيغة ثم انظر أين يوجد الحجم: هي التي تبين اتجاه الخطأ.' },
};

const GOOD = { en: 'Explain to a classmate how you saw the end point: it is the hardest gesture.', fr: 'Explique à un camarade comment tu as vu l’équivalence : c’est le geste le plus difficile.', ar: 'اشرح لزميلك كيف رأيت نقطة التكافؤ: إنها أصعب حركة.' };

// pupil: one line of classReport. Null when nothing was measured.
export function sheetOf(pupil, lang) {
  const { prices, asked, foresaw, idea, mistakes } = pupil;
  if (!prices) return null;
  const wrong = prices.wrong.map((link) => {
    const side = prices.share[link] > 0 ? 'high' : 'low';
    return {
      link, name: linkName(link, lang), gap: prices.share[link], fact: factOf(link, prices, pupil, lang),
      effect: link === 'sums' ? '' : explanationOf({ link, side }, lang),
      advice: (GESTURE[link] ?? GESTURE[side === 'high' ? 'tapHigh' : 'tapLow'])[lang],
    };
  });
  const asides = mistakes.filter((m) => isAside(m) && ASIDE[m]).map((m) => ({ code: m, name: shortOf(m, lang), advice: ASIDE[m][lang] }));
  return {
    wrong, asides,
    right: LINKS.filter((link) => !prices.wrong.includes(link) && !(link === 'tap' && prices.unsure)).map((link) => linkName(link, lang)),
    reason: foresaw === false ? { effect: wrong.some((x) => x.link === asked.link) ? '' : explanationOf(asked, lang), advice: REASON[idea]?.[lang] ?? REASON.unknown[lang] } : null,
    good: !wrong.length && !asides.length && !prices.unsure ? GOOD[lang] : null,
  };
}

// The gesture that weighed the most, with the volume that this student really took or poured.
export function homeworkOf({ pupil, prices, taken, said, added, foresaw }, seed) {
  const link = prices?.wrong[0] ?? (foresaw === false ? 'tap' : null);
  if (!link) return null;
  const gap = { tap: prices.wrong.includes('tap') && Math.abs(added - prices.signal), pipette: Math.abs(taken - said) }[link];
  return exercise(link, 100 * seed + pupil, gap ? [gap] : []);
}
