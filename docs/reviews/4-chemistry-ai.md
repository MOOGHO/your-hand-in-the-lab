# Review 4: chemistry, teaching, AI

Marks: [read: url], [summary: url] = search summary only, [computed], [code] = seen in `shared/` on 30 December, still changing, [assumed]. Example: 20 mL at 0.1 M, titrant 0.1 M.

## Flaws

| # | Level | What breaks, evidence | Exact fix |
| --- | --- | --- | --- |
| 1 | Fatal | `reaction.js` lets the AI propose a reaction and checks only atoms and charge. It accepts Cu + 2 H+ = Cu2+ + H2 and Zn2+ + Cu = Zn + Cu2+, which do not happen [computed]. `stack.md` says the AI never decides a reaction. | Closed list of approved reactions in code. The AI picks an id. Not in the list = refused. |
| 2 | Fatal | "Solvable" does not mean "read well". Both 0.1 read as 0.01: the end is still 20 mL [computed]. | Photo crop beside each value; teacher confirms each. Missing value stays empty, never a default. |
| 3 | Fatal (danger) | Dilution: stock first, then water, with no order rule and no concentration limit [code]. With concentrated sulfuric acid this rewards water into acid, which splashes [summary: web.stanford.edu lcss82]. | Refuse stock above 1 M. Some water first. Goggles step. Message: "always acid into water". |
| 4 | Fatal (teaching) | No pipette. A 50 mL class B cylinder is ±0.50 mL [summary: thermofisher.com Kimble], a 25 mL class A pipette ±0.03 mL [summary: sigmaaldrich.com]. The code accepts 0.5 mL of error, so 10 drops [code]. | Pipette with filler (never the mouth) for the sample, tolerance 0.1 mL. |
| 5 | Serious | Burette holds 25 mL [code]; H2SO4, oxalic acid and Na2CO3 need 40 mL [computed]. | Validator: equivalence between 5 and 22 mL. |
| 6 | Serious | Wrong indicator: methyl orange with CH3COOH is yellow at 6.07 mL [computed]. A student who follows the colour is told "stopped early" [code]. Weak + weak: no indicator works [read: chemguide.co.uk]. | Refuse the lab when `indicatorFits` is false, or make it a "choose the indicator" lab. |
| 7 | Serious | Two drops (0.05 mL each [assumed]) move pH from 3.90 to 10.10 [computed]. The tap stays where it is left [code]: a lost phone leaves it open. | Close the tap after 200 ms without a pose [assumed, tune it]. "One drop" position. |
| 8 | Serious | Missing steps: rinse with titrant, bubble, meniscus at eye level [read: chem.fsu.edu/chemlab/chm1lab/glassware.html]; results within 0.1 cm3 [summary: edu.rsc.org]. Funnel removed, swirling, white paper [assumed]. | One event and rule per step. Student types the reading. One rough run, two concordant runs. Swirl button: one hand cannot turn and swirl. |
| 9 | Serious | Number filter misses "add more base" after an overshoot, "twenty", wrong units. | Code writes facts, direction, numbers. Reject digits, number words and opposite verbs in GLM text. |
| 10 | Serious | Reading: 0,1 / 0.1 / Arabic digits; mL, cL, cm3; mol.L-1, M, g/L. Arabic handwriting: 17 to 33 % character errors for the best model; 0 to 6 % on two printed sets [read: arxiv.org/html/2502.14949v2]. | Raw string, unit whitelist, range check. g/L only with known molar mass. Read twice; disagreement = ask. Handwriting: teacher types. |
| 11 | Serious | Text on the sheet can command the model; no complete prevention [read: genai.owasp.org LLM01]. | No tools, strict JSON, enums, no free text shown. Test 10 hostile sheets. |
| 12 | Serious | Scores from local qwen3.5 say nothing about DeepSeek on MaaS. | Publish final-model scores only. |
| 13 | Minor | Real 0.1 M HCl: about pH 1.11. Neutral pH at 35 °C: 6.84. Water with air CO2: about 5.6 [computed]. Phenolphthalein fades above pH 12 [read: en.wikipedia.org]. | Show "ideal model, 25 °C". |

## Honest measures

- **Reading:** separate synthetic and real scores (50+ real sheets, several schools, never used for tuning). Value and unit per field, 95 % interval. Main number: wrong values accepted silently. Include sheets to refuse.
- **Detector:** people play with secret cards ("pass the end point"). Two teachers label videos blind. Precision and recall per mistake. Include correct but unusual runs.
- **New lab:** blind teacher compares it with the deterministic generator.
- **Learning:** pre-test, post-test, test after two weeks, paper group with equal time, real burette task. Small group = pilot; do not claim "improves learning".

## Indicator data

| Indicator | Range | pKind | Acid | Middle | Base |
| --- | --- | --- | --- | --- | --- |
| Methyl orange (helianthin) | 3.1-4.4 | 3.7 | red #E03C31 | orange #F28C28 | yellow #F7D038 |
| Bromothymol blue | 6.0-7.6 | 7.1 | yellow #F2D21B | green #4CA64C | blue #1F5FBF |
| Phenolphthalein | 8.2-10.0 | 9.3 | colourless | pale pink #F7A8CF | pink #E0218A |

Ranges and colours [read: LibreTexts Acid-Base Indicators, chemguide.co.uk, www2.chem.wisc.edu]; sources differ by 0.1 to 0.2. pKind: chemguide [read]; bromothymol blue [summary: ChemPRIME]. Hex: my choice [assumed]. The code mixes two colours, so its bromothymol blue middle is grey, rgb(129,146,119) [computed]: use three colours. Write the colour name too.

## What I could not break

- `chem.js` pH: 37 cases in `tests/reference-ph.json`, largest gap 0.0000005 pH. H2SO4 and oxalic acid also match my separate calculation at 13 points.
- `indicatorFits` on the usual pairs.
- Prepared sentence and deterministic generator as fallback.
