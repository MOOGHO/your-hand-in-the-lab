// The labs that are ready to play. A teacher starts a class from a titration, or from the photo of a sheet.

export const LABS = [
  { id: 'titration-hcl', lab: { type: 'titration', analyte: { product: 'HCl', c: 0.08, mL: 20 }, titrant: { product: 'NaOH', c: 0.1 }, tolerance_mL: 0.2 } },
  { id: 'titration-vinegar', lab: { type: 'titration', analyte: { product: 'CH3COOH', c: 0.08, mL: 20 }, titrant: { product: 'NaOH', c: 0.1 }, tolerance_mL: 0.2 } },
  { id: 'titration-ammonia', lab: { type: 'titration', analyte: { product: 'NH3', c: 0.12, mL: 15 }, titrant: { product: 'HCl', c: 0.1 }, tolerance_mL: 0.2 } },
  { id: 'dilution-copper', lab: { type: 'dilution', product: 'CuSO4', stock_c: 0.5, target_c: 0.05, final_mL: 100 } },
  { id: 'dilution-permanganate', lab: { type: 'dilution', product: 'KMnO4', stock_c: 0.01, target_c: 0.001, final_mL: 50 } },
];
