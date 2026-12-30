// Prepared sentences. They are always shown first; the AI may only add a reason after them.
// {name} is replaced by a fact computed by the engine.

export const LANGUAGES = { en: 'English', fr: 'Français', ar: 'العربية' };

export const MISTAKES = {
  NO_GOGGLES: {
    en: 'You handled the products without your goggles. Put them on first.',
    fr: 'Tu as manipulé sans tes lunettes. Mets-les en premier.',
    ar: 'لقد تعاملت مع المواد دون نظارات واقية. ضعها أولا.',
  },
  NOT_MEASURED: {
    en: 'You poured straight from the bottle. Measure the volume first.',
    fr: 'Tu as versé directement depuis le flacon. Mesure d’abord le volume.',
    ar: 'لقد سكبت مباشرة من القارورة. قس الحجم أولا.',
  },
  PIPETTE_IN_BOTTLE: {
    en: 'You dipped the pipette in the bottle. Pour a little into the small beaker, so the bottle stays clean.',
    fr: 'Tu as plongé la pipette dans le flacon. Verse un peu de solution dans le petit bécher, pour garder le flacon propre.',
    ar: 'لقد أدخلت الماصة في القارورة. اسكب قليلا في الكأس الصغيرة حتى تبقى القارورة نظيفة.',
  },
  WRONG_VOLUME: {
    en: 'You took {measured_mL} mL instead of {expected_mL} mL.',
    fr: 'Tu as prélevé {measured_mL} mL au lieu de {expected_mL} mL.',
    ar: 'لقد أخذت {measured_mL} mL بدلا من {expected_mL} mL.',
  },
  NO_INDICATOR: {
    en: 'You forgot the indicator. Without it, you cannot see the end point.',
    fr: 'Tu as oublié l’indicateur coloré. Sans lui, tu ne vois pas l’équivalence.',
    ar: 'لقد نسيت الكاشف الملون. بدونه لا يمكنك رؤية نقطة التكافؤ.',
  },
  WRONG_INDICATOR: {
    en: 'This indicator does not change colour at the end point of this titration. Choose another one.',
    fr: 'Cet indicateur ne change pas de couleur à l’équivalence de ce dosage. Choisis-en un autre.',
    ar: 'هذا الكاشف لا يغير لونه عند نقطة التكافؤ في هذه المعايرة. اختر كاشفا آخر.',
  },
  INDICATOR_LATE: {
    en: 'You added the indicator after opening the tap. Add it before.',
    fr: 'Tu as mis l’indicateur après avoir ouvert le robinet. Mets-le avant.',
    ar: 'لقد أضفت الكاشف بعد فتح الصنبور. أضفه قبل ذلك.',
  },
  TOO_MUCH_INDICATOR: {
    en: 'You added {drops} drops of indicator. Two or three are enough.',
    fr: 'Tu as mis {drops} gouttes d’indicateur. Deux ou trois suffisent.',
    ar: 'لقد أضفت {drops} قطرات من الكاشف. قطرتان أو ثلاث تكفي.',
  },
  OVERSHOOT: {
    en: 'You poured {extra_mL} mL too much: {poured_mL} mL instead of {expected_mL} mL.',
    fr: 'Tu as versé {extra_mL} mL de trop : {poured_mL} mL au lieu de {expected_mL} mL.',
    ar: 'لقد سكبت {extra_mL} mL أكثر من اللازم: {poured_mL} mL بدلا من {expected_mL} mL.',
  },
  STOPPED_EARLY: {
    en: 'You stopped too soon: {missing_mL} mL are missing.',
    fr: 'Tu t’es arrêté trop tôt : il manque {missing_mL} mL.',
    ar: 'لقد توقفت مبكرا: ينقص {missing_mL} mL.',
  },
  FAST_NEAR_END: {
    en: 'The tap was too open near the end. Finish drop by drop.',
    fr: 'Le robinet était trop ouvert près de la fin. Termine goutte à goutte.',
    ar: 'كان الصنبور مفتوحا كثيرا قرب النهاية. أكمل قطرة قطرة.',
  },
  MISREAD: {
    en: 'You read {read_mL} mL, but {poured_mL} mL left the burette. Look at the bottom of the curve.',
    fr: 'Tu as lu {read_mL} mL, mais {poured_mL} mL ont coulé. Regarde le bas du ménisque.',
    ar: 'لقد قرأت {read_mL} mL لكن خرج {poured_mL} mL من السحاحة. انظر إلى أسفل التقعر.',
  },
  MISREAD_SCALE: {
    en: 'You read {read_mL} mL, but {poured_mL} mL left the burette. Its numbers go down: start from the number above the liquid.',
    fr: 'Tu as lu {read_mL} mL, mais {poured_mL} mL ont coulé. La burette se lit du haut vers le bas : pars du nombre situé au-dessus du liquide.',
    ar: 'لقد قرأت {read_mL} mL لكن خرج {poured_mL} mL من السحاحة. تقرأ السحاحة من الأعلى إلى الأسفل: ابدأ من الرقم الموجود فوق السائل.',
  },
  WRONG_RESULT: {
    en: 'You found {found_c} mol/L. With your reading, the calculation gives {right_c} mol/L.',
    fr: 'Tu as trouvé {found_c} mol/L. Avec ta lecture, le calcul donne {right_c} mol/L.',
    ar: 'لقد وجدت {found_c} mol/L. الحساب انطلاقا من قراءتك يعطي {right_c} mol/L.',
  },
  OVER_LINE: {
    en: 'You went over the line by {extra_mL} mL. The solution is now too dilute: start again.',
    fr: 'Tu as dépassé le trait de {extra_mL} mL. La solution est trop diluée : il faut recommencer.',
    ar: 'لقد تجاوزت الخط بمقدار {extra_mL} mL. المحلول أصبح مخففا أكثر من اللازم: أعد التجربة.',
  },
  UNDER_LINE: {
    en: 'You are {missing_mL} mL under the line. The solution is too concentrated.',
    fr: 'Il manque {missing_mL} mL pour atteindre le trait. La solution est trop concentrée.',
    ar: 'ينقص {missing_mL} mL للوصول إلى الخط. المحلول مركز أكثر من اللازم.',
  },
  SPILL: {
    en: 'You spilled {spilled_mL} mL on the bench. Tilt slowly, above the glass.',
    fr: 'Tu as renversé {spilled_mL} mL sur la table. Incline doucement, au-dessus du récipient.',
    ar: 'لقد انسكب {spilled_mL} mL على الطاولة. أمل ببطء فوق الإناء.',
  },
};

export const REASONS = {
  NO_GOGGLES: { en: 'A splash can hurt your eyes in a second.', fr: 'Une projection peut blesser tes yeux en une seconde.', ar: 'قد تؤذي قطرة متطايرة عينيك في لحظة.' },
  NOT_MEASURED: { en: 'If you do not know the volume, you cannot calculate the concentration.', fr: 'Sans connaître le volume, tu ne peux pas calculer la concentration.', ar: 'إذا لم تعرف الحجم فلن تستطيع حساب التركيز.' },
  PIPETTE_IN_BOTTLE: { en: 'What is on the pipette would pollute the whole bottle.', fr: 'Ce qui se trouve sur la pipette polluerait tout le flacon.', ar: 'ما يوجد على الماصة قد يلوث القارورة كلها.' },
  WRONG_VOLUME: { en: 'The calculation uses the volume of the sheet, so the result will be wrong.', fr: 'Le calcul utilise le volume de la fiche, donc le résultat sera faux.', ar: 'الحساب يعتمد على الحجم المكتوب في الورقة، لذلك ستكون النتيجة خاطئة.' },
  NO_INDICATOR: { en: 'The solution stays clear while its pH changes suddenly.', fr: 'La solution reste incolore alors que le pH change brusquement.', ar: 'يبقى المحلول عديم اللون بينما يتغير pH فجأة.' },
  WRONG_INDICATOR: { en: 'Its colour range must fall inside the sudden pH change.', fr: 'Sa zone de virage doit se trouver dans le saut de pH.', ar: 'يجب أن يقع مجال تغير لونه داخل قفزة pH.' },
  INDICATOR_LATE: { en: 'The colour change could already be behind you.', fr: 'Le changement de couleur est peut-être déjà passé.', ar: 'ربما حدث تغير اللون من قبل.' },
  TOO_MUCH_INDICATOR: { en: 'An indicator is itself a weak acid or base: too much of it shifts the result.', fr: 'Un indicateur est lui-même un acide ou une base faible : trop en mettre décale le résultat.', ar: 'الكاشف نفسه حمض أو قاعدة ضعيفة، والإكثار منه يغير النتيجة.' },
  OVERSHOOT: { en: 'The volume is too large, so the concentration that you calculate will be too high.', fr: 'Le volume est trop grand, donc la concentration calculée sera trop élevée.', ar: 'الحجم أكبر من اللازم، لذلك سيكون التركيز المحسوب أعلى من الحقيقي.' },
  STOPPED_EARLY: { en: 'Some product has not reacted yet, so the concentration that you calculate will be too low.', fr: 'Une partie du produit n’a pas encore réagi, donc la concentration calculée sera trop faible.', ar: 'جزء من المادة لم يتفاعل بعد، لذلك سيكون التركيز المحسوب أقل من الحقيقي.' },
  FAST_NEAR_END: { en: 'The pH jumps there, and your hand is slower than the liquid.', fr: 'Le pH y fait un saut, et ta main est plus lente que le liquide.', ar: 'هناك يقفز pH، ويدك أبطأ من السائل.' },
  MISREAD: { en: 'The liquid climbs a little along the glass, so the edge is higher than the real level.', fr: 'Le liquide remonte un peu le long du verre : le bord est plus haut que le vrai niveau.', ar: 'يرتفع السائل قليلا على الزجاج، لذلك الحافة أعلى من المستوى الحقيقي.' },
  MISREAD_SCALE: { en: 'On a burette, zero is at the top: the number shows what has left, not what remains.', fr: 'Sur une burette, le zéro est en haut : le nombre donne ce qui a coulé, pas ce qui reste.', ar: 'في السحاحة يوجد الصفر في الأعلى: الرقم يدل على ما خرج، لا على ما بقي.' },
  WRONG_RESULT: { en: 'At the end point, the acid and the base have reacted in the proportions of the equation.', fr: 'À l’équivalence, l’acide et la base ont réagi dans les proportions de l’équation.', ar: 'عند نقطة التكافؤ يكون الحمض والقاعدة قد تفاعلا بنسب المعادلة.' },
  OVER_LINE: { en: 'You cannot take the water out again: the product would leave with it.', fr: 'Tu ne peux pas retirer l’eau : le produit partirait avec elle.', ar: 'لا يمكنك سحب الماء، لأن المادة ستخرج معه.' },
  UNDER_LINE: { en: 'The same quantity of product sits in less liquid.', fr: 'La même quantité de produit se trouve dans moins de liquide.', ar: 'الكمية نفسها من المادة موجودة في سائل أقل.' },
  SPILL: { en: 'A spilled product can hurt the skin. In the real lab, tell the teacher and wipe it.', fr: 'Un produit renversé peut blesser la peau. Au vrai labo, préviens le professeur et essuie.', ar: 'قد تؤذي المادة المسكوبة الجلد. في المختبر الحقيقي أخبر الأستاذ وامسحها.' },
};

// In Arabic text, "2.9 mL" must stay in this order: the two marks isolate it.
export const isolate = (text, lang) => (lang === 'ar' ? text.replace(/\d[\d.,]*\s*(mL|mol\/L)/g, '\u2066$&\u2069') : text);

export function say(table, code, lang, facts = {}) {
  const text = table[code]?.[lang] ?? table[code]?.en ?? '';
  const number = (v) => (typeof v === 'number' && lang === 'fr' ? String(v).replace('.', ',') : String(v));
  return isolate(text.replace(/\{(\w+)\}/g, (_, key) => number(facts[key] ?? '')), lang);
}
