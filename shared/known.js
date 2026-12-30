// Reactions that a school book confirms. The AI may propose others, but a teacher must approve them:
// conserving atoms and charge does not prove that a reaction really happens (Cu + 2 H+ would pass).

const ion = (formula, coef = 1) => ({ formula, coef });
const solution = (name, formula, ions, tint) => ({ name, formula, ions, ...(tint && { tint }) });

const copper = solution({ en: 'copper(II) sulfate', fr: 'sulfate de cuivre(II)', ar: 'كبريتات النحاس' }, 'CuSO4', [ion('Cu^2+'), ion('SO4^2-')], [52, 128, 214, 0.55]);
const soda = solution({ en: 'sodium hydroxide', fr: 'hydroxyde de sodium', ar: 'هيدروكسيد الصوديوم' }, 'NaOH', [ion('Na^+'), ion('OH^-')]);
const iron3 = solution({ en: 'iron(III) chloride', fr: 'chlorure de fer(III)', ar: 'كلوريد الحديد الثلاثي' }, 'FeCl3', [ion('Fe^3+'), ion('Cl^-', 3)], [206, 138, 40, 0.55]);
const iron2 = solution({ en: 'iron(II) sulfate', fr: 'sulfate de fer(II)', ar: 'كبريتات الحديد الثنائي' }, 'FeSO4', [ion('Fe^2+'), ion('SO4^2-')], [168, 206, 160, 0.4]);
const zinc = solution({ en: 'zinc sulfate', fr: 'sulfate de zinc', ar: 'كبريتات الزنك' }, 'ZnSO4', [ion('Zn^2+'), ion('SO4^2-')]);
const silver = solution({ en: 'silver nitrate', fr: "nitrate d'argent", ar: 'نترات الفضة' }, 'AgNO3', [ion('Ag^+'), ion('NO3^-')]);
const salt = solution({ en: 'sodium chloride', fr: 'chlorure de sodium', ar: 'كلوريد الصوديوم' }, 'NaCl', [ion('Na^+'), ion('Cl^-')]);
const iodide = solution({ en: 'potassium iodide', fr: 'iodure de potassium', ar: 'يوديد البوتاسيوم' }, 'KI', [ion('K^+'), ion('I^-')]);
const lead = solution({ en: 'lead(II) nitrate', fr: 'nitrate de plomb(II)', ar: 'نترات الرصاص' }, 'Pb(NO3)2', [ion('Pb^2+'), ion('NO3^-', 2)]);
const barium = solution({ en: 'barium chloride', fr: 'chlorure de baryum', ar: 'كلوريد الباريوم' }, 'BaCl2', [ion('Ba^2+'), ion('Cl^-', 2)]);
const sulfate = solution({ en: 'sodium sulfate', fr: 'sulfate de sodium', ar: 'كبريتات الصوديوم' }, 'Na2SO4', [ion('Na^+', 2), ion('SO4^2-')]);
const calcium = solution({ en: 'calcium chloride', fr: 'chlorure de calcium', ar: 'كلوريد الكالسيوم' }, 'CaCl2', [ion('Ca^2+'), ion('Cl^-', 2)]);
const carbonate = solution({ en: 'sodium carbonate', fr: 'carbonate de sodium', ar: 'كربونات الصوديوم' }, 'Na2CO3', [ion('Na^+', 2), ion('CO3^2-')]);
const acid = solution({ en: 'hydrochloric acid', fr: 'acide chlorhydrique', ar: 'حمض الهيدروكلوريك' }, 'HCl', [ion('H^+'), ion('Cl^-')]);
const thiocyanate = solution({ en: 'potassium thiocyanate', fr: 'thiocyanate de potassium', ar: 'ثيوسيانات البوتاسيوم' }, 'KSCN', [ion('K^+'), ion('SCN^-')]);

// c: the usual concentrations of a and b, in mol/L.
const reaction = (id, a, b, reactants, products, effect, c = [0.1, 0.1]) => ({ id, a, b, reaction: { reactants, products }, effect, c });
const solid = (rgb) => ({ kind: 'precipitate', rgb });

export const KNOWN = [
  reaction('copper-hydroxide', copper, soda, [ion('Cu^2+'), ion('OH^-', 2)], [ion('Cu(OH)2')], solid([70, 150, 214])),
  reaction('iron3-hydroxide', iron3, soda, [ion('Fe^3+'), ion('OH^-', 3)], [ion('Fe(OH)3')], solid([168, 78, 34])),
  reaction('iron2-hydroxide', iron2, soda, [ion('Fe^2+'), ion('OH^-', 2)], [ion('Fe(OH)2')], solid([112, 148, 112])),
  reaction('zinc-hydroxide', zinc, soda, [ion('Zn^2+'), ion('OH^-', 2)], [ion('Zn(OH)2')], solid([240, 240, 238])),
  reaction('silver-chloride', silver, salt, [ion('Ag^+'), ion('Cl^-')], [ion('AgCl')], solid([244, 244, 246])),
  reaction('silver-iodide', silver, iodide, [ion('Ag^+'), ion('I^-')], [ion('AgI')], solid([238, 230, 150])),
  reaction('lead-iodide', lead, iodide, [ion('Pb^2+'), ion('I^-', 2)], [ion('PbI2')], solid([248, 206, 30])),
  reaction('barium-sulfate', barium, sulfate, [ion('Ba^2+'), ion('SO4^2-')], [ion('BaSO4')], solid([246, 246, 246])),
  reaction('calcium-carbonate', calcium, carbonate, [ion('Ca^2+'), ion('CO3^2-')], [ion('CaCO3')], solid([244, 243, 238])),
  reaction('carbon-dioxide', acid, carbonate, [ion('H^+', 2), ion('CO3^2-')], [ion('CO2'), ion('H2O')], { kind: 'gas' }, [1, 0.2]),
  reaction('iron-thiocyanate', iron3, thiocyanate, [ion('Fe^3+'), ion('SCN^-')], [ion('FeSCN^2+')], { kind: 'colour', rgb: [150, 14, 20] }),
];
