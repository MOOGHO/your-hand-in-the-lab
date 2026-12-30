// All the words of the interface, in the languages of the classroom.

import { isolate } from './messages.js';

export const NAMES = {
  HCl: { en: 'hydrochloric acid', fr: 'acide chlorhydrique', ar: 'حمض الهيدروكلوريك' },
  HNO3: { en: 'nitric acid', fr: 'acide nitrique', ar: 'حمض النتريك' },
  H2SO4: { en: 'sulfuric acid', fr: 'acide sulfurique', ar: 'حمض الكبريتيك' },
  CH3COOH: { en: 'ethanoic acid', fr: 'acide éthanoïque', ar: 'حمض الإيثانويك' },
  H2C2O4: { en: 'oxalic acid', fr: 'acide oxalique', ar: 'حمض الأكساليك' },
  NaOH: { en: 'sodium hydroxide', fr: 'hydroxyde de sodium', ar: 'هيدروكسيد الصوديوم' },
  KOH: { en: 'potassium hydroxide', fr: 'hydroxyde de potassium', ar: 'هيدروكسيد البوتاسيوم' },
  NH3: { en: 'ammonia', fr: 'ammoniac', ar: 'الأمونياك' },
  Na2CO3: { en: 'sodium carbonate', fr: 'carbonate de sodium', ar: 'كربونات الصوديوم' },
  NaHCO3: { en: 'sodium hydrogencarbonate', fr: 'hydrogénocarbonate de sodium', ar: 'هيدروجينوكربونات الصوديوم' },
  CuSO4: { en: 'copper sulfate', fr: 'sulfate de cuivre', ar: 'كبريتات النحاس' },
  KMnO4: { en: 'potassium permanganate', fr: 'permanganate de potassium', ar: 'برمنغنات البوتاسيوم' },
  methylOrange: { en: 'methyl orange', fr: 'hélianthine', ar: 'الهيليانتين' },
  bromothymolBlue: { en: 'bromothymol blue', fr: 'bleu de bromothymol', ar: 'أزرق البروموتيمول' },
  phenolphthalein: { en: 'phenolphthalein', fr: 'phénolphtaléine', ar: 'الفينول فتالين' },
  water: { en: 'distilled water', fr: 'eau distillée', ar: 'ماء مقطر' },
  goggles: { en: 'goggles', fr: 'lunettes', ar: 'نظارات واقية' },
  small: { en: 'small beaker', fr: 'petit bécher', ar: 'كأس صغيرة' },
  pipette: { en: 'pipette', fr: 'pipette', ar: 'ماصة' },
  cylinderA: { en: 'cylinder', fr: 'éprouvette', ar: 'مخبار مدرج' },
  cylinderB: { en: 'cylinder', fr: 'éprouvette', ar: 'مخبار مدرج' },
  volumetric: { en: 'volumetric flask', fr: 'fiole jaugée', ar: 'حوجلة معيارية' },
  flask: { en: 'flask', fr: 'erlenmeyer', ar: 'دورق مخروطي' },
  beaker: { en: 'beaker', fr: 'bécher', ar: 'كأس' },
  waste: { en: 'waste', fr: 'récupération', ar: 'النفايات' },
};

export const UI = {
  title: { en: 'Your Hand in the Lab', fr: 'Ta main au labo', ar: 'يدك في المختبر' },
  join: { en: 'Scan with a phone. It becomes your hand.', fr: 'Scanne avec un téléphone. Il devient ta main.', ar: 'امسح الرمز بالهاتف ليصبح يدك.' },
  useCamera: { en: 'Use the camera', fr: 'Utiliser la caméra', ar: 'استعمل الكاميرا' },
  cameraHelp: { en: 'Your hand in front of the camera moves the hand on the bench. The images never leave this device.', fr: 'Ta main devant la caméra bouge la main sur la paillasse. Les images ne quittent jamais cet appareil.', ar: 'يدك أمام الكاميرا تحرك اليد على طاولة المختبر. الصور لا تغادر هذا الجهاز أبدا.' },
  cameraWait: { en: 'Preparing the camera...', fr: 'Préparation de la caméra...', ar: 'جار تحضير الكاميرا...' },
  cameraOpen: { en: 'Point your open hand at the camera.', fr: 'Tends ta main ouverte vers la caméra.', ar: 'وجه يدك المفتوحة نحو الكاميرا.' },
  cameraClose: { en: 'Now close it, as if you held a bottle.', fr: 'Maintenant ferme-la, comme pour tenir un flacon.', ar: 'الآن أغلقها كأنك تمسك قارورة.' },
  cameraReady: { en: 'Close your hand to take, open it to let go, turn your wrist to pour.', fr: 'Ferme la main pour prendre, ouvre-la pour lâcher, tourne le poignet pour verser.', ar: 'أغلق يدك للأخذ، افتحها للترك، وأدر معصمك للسكب.' },
  cameraRefused: { en: 'The browser closed the camera. Allow it, then try again.', fr: 'Le navigateur a bloqué la caméra. Autorise-la, puis réessaie.', ar: 'منع المتصفح الكاميرا. اسمح بها ثم حاول مجددا.' },
  cameraNone: { en: 'The camera does not work on this device. Use a phone as your hand.', fr: 'La caméra ne marche pas sur cet appareil. Utilise un téléphone comme main.', ar: 'الكاميرا لا تعمل على هذا الجهاز. استعمل هاتفا ليكون يدك.' },
  cameraAgain: { en: 'Set the hand again', fr: 'Régler la main à nouveau', ar: 'أعد ضبط اليد' },
  sideways: { en: 'Turn your phone sideways and stand it against a book.', fr: 'Tourne ton téléphone à l’horizontale et cale-le contre un livre.', ar: 'ضع هاتفك أفقيا وأسنده إلى كتاب.' },
  noHand: { en: 'I cannot see your hand. The liquid is stopped.', fr: 'Je ne vois plus ta main. Le liquide est arrêté.', ar: 'لا أرى يدك. توقف السائل.' },
  otherAddress: { en: 'The page does not open? Try another address.', fr: 'La page ne s’ouvre pas ? Essaie une autre adresse.', ar: 'الصفحة لا تفتح؟ جرب عنوانا آخر.' },
  simulator: { en: 'No phone? Use the mouse', fr: 'Pas de téléphone ? Utilise la souris', ar: 'لا يوجد هاتف؟ استعمل الفأرة' },
  robot: { en: 'Watch the robot student', fr: 'Regarder l’élève robot', ar: 'شاهد التلميذ الآلي' },
  chooseLab: { en: 'Choose a lab', fr: 'Choisis un TP', ar: 'اختر تجربة' },
  start: { en: 'Start', fr: 'Commencer', ar: 'ابدأ' },
  restart: { en: 'Start again', fr: 'Recommencer', ar: 'أعد التجربة' },
  back: { en: 'All labs', fr: 'Tous les TP', ar: 'كل التجارب' },
  finish: { en: 'I have finished', fr: 'J’ai fini', ar: 'انتهيت' },
  pause: { en: 'Pause', fr: 'Pause', ar: 'توقف مؤقت' },
  resume: { en: 'Continue', fr: 'Reprendre', ar: 'تابع' },
  sheet: { en: 'Turn a paper sheet into a lab', fr: 'Transformer une fiche papier en TP', ar: 'حول ورقة إلى تجربة' },
  samples: { en: 'Or try with one of these sheets:', fr: 'Ou essaie avec une de ces fiches :', ar: 'أو جرّب إحدى هذه الورقات:' },
  sheetHelp: { en: 'Take a photo of the sheet only: no face, no name.', fr: 'Photographie seulement la fiche : pas de visage, pas de nom.', ar: 'صور الورقة فقط: دون وجوه أو أسماء.' },
  reading: { en: 'Reading the sheet...', fr: 'Lecture de la fiche...', ar: 'جار قراءة الورقة...' },
  printed: { en: 'Printed on the sheet', fr: 'Écrit sur la fiche', ar: 'المكتوب على الورقة' },
  understood: { en: 'Understood', fr: 'Compris', ar: 'المفهوم' },
  check: { en: 'Compare each line with the paper. Correct it if needed.', fr: 'Compare chaque ligne avec le papier. Corrige si besoin.', ar: 'قارن كل سطر بالورقة وصحح إذا لزم الأمر.' },
  pin: { en: 'Teacher PIN', fr: 'Code du professeur', ar: 'رمز الأستاذ' },
  approve: { en: 'Approve and play', fr: 'Valider et jouer', ar: 'صادق وابدأ' },
  mixTitle: { en: 'Mix two products', fr: 'Mélanger deux produits', ar: 'امزج مادتين' },
  mixAsk: { en: 'Ask the AI what happens', fr: 'Demander à l’IA ce qui se passe', ar: 'اسأل الذكاء الاصطناعي عما يحدث' },
  mixKnown: { en: 'This reaction is in the school list.', fr: 'Cette réaction est dans la liste scolaire.', ar: 'هذا التفاعل موجود في القائمة المدرسية.' },
  mixUnknown: { en: 'Atoms and charges balance, but this reaction is not in the school list. A teacher must check that it is real.', fr: 'Les atomes et les charges s’équilibrent, mais cette réaction n’est pas dans la liste scolaire. Un professeur doit vérifier qu’elle existe.', ar: 'الذرات والشحنات متوازنة، لكن هذا التفاعل ليس في القائمة المدرسية. على الأستاذ أن يتحقق منه.' },
  refused: { en: 'Refused', fr: 'Refusé', ar: 'مرفوض' },
  noAi: { en: 'The AI does not answer now. Everything else works.', fr: 'L’IA ne répond pas pour le moment. Tout le reste fonctionne.', ar: 'الذكاء الاصطناعي لا يجيب الآن. كل شيء آخر يعمل.' },
  perfect: { en: 'No mistake. Well done.', fr: 'Aucune erreur. Bravo.', ar: 'لا أخطاء. أحسنت.' },
  mistakes: { en: 'What to correct', fr: 'Ce qu’il faut corriger', ar: 'ما يجب تصحيحه' },
  next: { en: 'Next lab, made for you', fr: 'TP suivant, fait pour toi', ar: 'التجربة التالية، معدة لك' },
  fromAi: { en: 'Reason written by the AI', fr: 'Raison écrite par l’IA', ar: 'سبب كتبه الذكاء الاصطناعي' },
  recorded: { en: 'recorded answer', fr: 'réponse enregistrée', ar: 'جواب مسجل' },
  nextAi: { en: 'Proposed by the AI, checked by the engine.', fr: 'Proposé par l’IA, vérifié par le moteur.', ar: 'اقترحه الذكاء الاصطناعي وتحقق منه المحرك.' },
  nextOwn: { en: 'Made by the generator of the application.', fr: 'Fait par le générateur de l’application.', ar: 'أعده مولد التطبيق.' },
  model: { en: 'Ideal model at 25 °C', fr: 'Modèle idéal à 25 °C', ar: 'نموذج مثالي عند 25 درجة' },
  burette: { en: 'Burette', fr: 'Burette', ar: 'السحاحة' },
  lost: { en: 'Phone lost. The liquid is stopped.', fr: 'Téléphone perdu. Le liquide est arrêté.', ar: 'انقطع الهاتف. توقف السائل.' },
  waiting: { en: 'Use the camera or a phone to begin.', fr: 'Utilise la caméra ou un téléphone pour commencer.', ar: 'استعمل الكاميرا أو هاتفا للبدء.' },
  // Phone
  open: { en: 'Open my hand', fr: 'Ouvrir ma main', ar: 'افتح يدي' },
  hold: { en: 'Press to hold', fr: 'Appuie pour tenir', ar: 'اضغط للإمساك' },
  holding: { en: 'You hold: {item}', fr: 'Tu tiens : {item}', ar: 'أنت تمسك: {item}' },
  tap: { en: 'the tap', fr: 'le robinet', ar: 'الصنبور' },
  center: { en: 'Centre', fr: 'Centrer', ar: 'توسيط' },
  tapHold: { en: 'Hold without pressing', fr: 'Tenir sans appuyer', ar: 'إمساك دون ضغط' },
  point: { en: 'Point the phone at the screen, like a remote control.', fr: 'Pointe le téléphone vers l’écran, comme une télécommande.', ar: 'وجه الهاتف نحو الشاشة مثل جهاز التحكم.' },
  thumb: { en: 'This phone has no gyroscope. Slide your thumb to move sideways, and tilt the phone to pour.', fr: 'Ce téléphone n’a pas de gyroscope. Glisse le pouce pour aller sur les côtés, et incline le téléphone pour verser.', ar: 'هذا الهاتف لا يحتوي على جيروسكوب. حرك إبهامك للجانبين وأمل الهاتف للسكب.' },
  touch: { en: 'Slide to move the hand. Use the bar to tilt.', fr: 'Glisse pour déplacer la main. Utilise la barre pour incliner.', ar: 'مرر لتحريك اليد واستعمل الشريط للإمالة.' },
  useTouch: { en: 'Use the touch screen instead', fr: 'Utiliser plutôt l’écran tactile', ar: 'استعمل شاشة اللمس بدلا من ذلك' },
  readBurette: { en: 'What do you read on the burette, in mL?', fr: 'Que lis-tu sur la burette, en mL ?', ar: 'ماذا تقرأ على السحاحة بـ mL؟' },
  foundC: { en: 'Calculate the concentration marked “?”, in mol/L', fr: 'Calcule la concentration marquée « ? », en mol/L', ar: 'احسب التركيز المشار إليه بـ «؟»، بـ mol/L' },
  send: { en: 'Send', fr: 'Envoyer', ar: 'إرسال' },
  cancel: { en: 'Go back', fr: 'Retour', ar: 'رجوع' },
  photo: { en: 'Photograph a lab sheet', fr: 'Photographier une fiche de TP', ar: 'صور ورقة تجربة' },
  connecting: { en: 'Connecting...', fr: 'Connexion...', ar: 'جار الاتصال...' },
  direct: { en: 'direct link', fr: 'liaison directe', ar: 'اتصال مباشر' },
  relay: { en: 'through the server', fr: 'par le serveur', ar: 'عبر الخادم' },
  aim: { en: 'Point at the middle of the screen, then press here.', fr: 'Vise le milieu de l’écran, puis appuie ici.', ar: 'وجه الهاتف نحو وسط الشاشة، ثم اضغط هنا.' },
  roomFull: { en: 'Four phones are already connected. Close the page on one of them, wait two minutes, then try again.', fr: 'Quatre téléphones sont déjà connectés. Ferme la page sur l’un d’eux, attends deux minutes, puis réessaie.', ar: 'أربعة هواتف متصلة بالفعل. أغلق الصفحة في أحدها وانتظر دقيقتين ثم حاول مجددا.' },
  noRoom: { en: 'This link is no longer valid. Scan the code on the screen again.', fr: 'Ce lien n’est plus valable. Scanne à nouveau le code de l’écran.', ar: 'هذا الرابط لم يعد صالحا. امسح الرمز من جديد.' },
  full: { en: 'Look at the screen.', fr: 'Regarde l’écran.', ar: 'انظر إلى الشاشة.' },
};

const STEPS = {
  goggles: { en: 'Put on the goggles.', fr: 'Mets les lunettes.', ar: 'ضع النظارات الواقية.' },
  pourSmall: { en: 'Pour some {p} into the small beaker.', fr: 'Verse un peu de la solution ({p}) dans le petit bécher.', ar: 'اسكب قليلا من {p} في الكأس الصغيرة.' },
  pipette: { en: 'With the pipette, take {v} mL and empty it into the flask.', fr: 'Avec la pipette, prélève {v} mL et vide-les dans la fiole.', ar: 'بالماصة، خذ {v} mL وأفرغها في الدورق.' },
  indicator: { en: 'Choose an indicator and add 3 drops.', fr: 'Choisis un indicateur coloré et mets 3 gouttes.', ar: 'اختر كاشفا وأضف 3 قطرات.' },
  tap: { en: 'Hold the tap and turn your wrist. Stop when the colour changes.', fr: 'Tiens le robinet et tourne le poignet. Arrête quand la couleur change.', ar: 'أمسك الصنبور وأدر معصمك. توقف عندما يتغير اللون.' },
  read: { en: 'Read the burette, then press “I have finished”.', fr: 'Lis la burette, puis appuie sur « J’ai fini ».', ar: 'اقرأ السحاحة ثم اضغط «انتهيت».' },
  water: { en: 'Add water up to the line. Slow down in the neck.', fr: 'Ajoute de l’eau jusqu’au trait. Ralentis dans le col.', ar: 'أضف الماء حتى الخط. أبطئ عند العنق.' },
  done: { en: 'Press “I have finished”.', fr: 'Appuie sur « J’ai fini ».', ar: 'اضغط «انتهيت».' },
  measure: { en: 'Measure {v} mL of {p} in a cylinder, then pour it into the beaker.', fr: 'Mesure {v} mL ({p}) dans une éprouvette, puis verse dans le bécher.', ar: 'قس {v} mL من {p} في مخبار ثم اسكبه في الكأس.' },
  look: { en: 'Look at what happens, then press “I have finished”.', fr: 'Observe ce qui se passe, puis appuie sur « J’ai fini ».', ar: 'لاحظ ما يحدث ثم اضغط «انتهيت».' },
};

export function fill(text, facts = {}) {
  return text.replace(/\{(\w+)\}/g, (_, k) => facts[k] ?? '');
}

export const ui = (key, lang, facts) => fill(UI[key]?.[lang] ?? UI[key]?.en ?? key, facts);
export const nameOf = (id, lang) => NAMES[id]?.[lang] ?? NAMES[id]?.en ?? id;
export const formatNumber = (x, lang) => (lang === 'fr' ? String(x).replace('.', ',') : String(x));

const sideName = (side, lang) => side.name?.[lang] ?? side.name?.en ?? side.formula;

export function titleOf(lab, lang) {
  const n = (x) => formatNumber(x, lang);
  if (lab.type === 'titration') {
    const [a, b] = [nameOf(lab.analyte.product, lang), nameOf(lab.titrant.product, lang)];
    return { en: `Titration of ${a} by ${b}`, fr: `Dosage : ${a} par ${b}`, ar: `معايرة ${a} بواسطة ${b}` }[lang];
  }
  if (lab.type === 'dilution') {
    const p = nameOf(lab.product, lang);
    return { en: `Dilution of ${p} to ${n(lab.target_c)} mol/L`, fr: `Dilution : ${p} à ${n(lab.target_c)} mol/L`, ar: isolate(`تخفيف ${p} إلى ${n(lab.target_c)} mol/L`, 'ar') }[lang];
  }
  const [a, b] = [sideName(lab.a, lang), sideName(lab.b, lang)];
  return { en: `Mix ${a} and ${b}`, fr: `Mélange : ${a} et ${b}`, ar: `مزج ${a} مع ${b}` }[lang];
}

// The worksheet: the text of each step, and how the bench knows that it is done.
export function stepsOf(lab, lang) {
  const n = (x) => formatNumber(x, lang);
  const step = (key, done, facts) => ({ key, text: isolate(fill(STEPS[key][lang], facts), lang), done });
  const first = step('goggles', (b) => b.goggles);
  if (lab.type === 'titration') {
    const p = nameOf(lab.analyte.product, lang);
    return [first,
      step('pourSmall', (b) => b.items.get('small').volume > 5 || (b.poured['small>pipette'] ?? 0) > 1, { p }),
      step('pipette', (b) => (b.items.get('flask').contents['~a'] ?? 0) > 1 && b.items.get('pipette').volume < 0.2, { v: n(lab.analyte.mL) }),
      step('indicator', (b) => Object.values(b.items.get('flask').drops).some((d) => d >= 2)),
      step('tap', (b) => b.added() > 1 && b.items.get('tap').open < 0.06),
      step('read', (b) => Boolean(b.finished))];
  }
  if (lab.type === 'dilution') {
    const p = nameOf(lab.product, lang);
    const v = Number(((lab.target_c * lab.final_mL) / lab.stock_c).toFixed(1));
    return [first,
      step('pourSmall', (b) => b.items.get('small').volume > 5 || (b.poured['small>pipette'] ?? 0) > 1, { p }),
      step('pipette', (b) => (b.items.get('volumetric').contents['~a'] ?? 0) > 1 && b.items.get('pipette').volume < 0.2, { v: n(v) }),
      step('water', (b) => b.items.get('volumetric').volume > lab.final_mL * 0.99),
      step('done', (b) => Boolean(b.finished))];
  }
  return [first,
    step('measure', (b) => (b.items.get('beaker').contents['~a'] ?? 0) > 1, { v: n(lab.a.mL), p: sideName(lab.a, lang) }),
    step('measure', (b) => (b.items.get('beaker').contents['~b'] ?? 0) > 1, { v: n(lab.b.mL), p: sideName(lab.b, lang) }),
    step('look', (b) => Boolean(b.finished))];
}
