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
  volumetric: { en: 'volumetric flask', fr: 'fiole jaugée', ar: 'حوجلة معيارية' },
  flask: { en: 'flask', fr: 'erlenmeyer', ar: 'دورق مخروطي' },
  waste: { en: 'waste', fr: 'récupération', ar: 'النفايات' },
};

export const UI = {
  title: { en: 'Cora, your hand in the lab', fr: 'Cora, ta main au labo', ar: 'كورا، يدك في المختبر' },
  join: { en: 'Scan with a phone. It becomes your hand.', fr: 'Scanne avec un téléphone. Il devient ta main.', ar: 'امسح الرمز بالهاتف ليصبح يدك.' },
  useCamera: { en: 'Use the camera', fr: 'Utiliser la caméra', ar: 'استعمل الكاميرا' },
  cameraHelp: { en: 'Your two hands in front of the camera move the hands on the bench. The images never leave this device.', fr: 'Tes deux mains devant la caméra bougent les mains sur la paillasse. Les images ne quittent jamais cet appareil.', ar: 'يداك أمام الكاميرا تحركان اليدين على طاولة المختبر. الصور لا تغادر هذا الجهاز أبدا.' },
  cameraWait: { en: 'Preparing the camera...', fr: 'Préparation de la caméra...', ar: 'جار تحضير الكاميرا...' },
  cameraOpen: { en: 'Raise your two open hands, side by side. One hand works too.', fr: 'Lève tes deux mains ouvertes, côte à côte. Une seule marche aussi.', ar: 'ارفع يديك مفتوحتين جنبا إلى جنب. يد واحدة تكفي أيضا.' },
  cameraOpenOne: { en: 'On this device, one hand is enough. Show it open, fingers up.', fr: 'Sur cet appareil, une seule main suffit. Montre-la ouverte, les doigts vers le haut.', ar: 'على هذا الجهاز تكفي يد واحدة. أظهرها مفتوحة والأصابع إلى أعلى.' },
  cameraClose: { en: 'Now close it, as if you held a bottle.', fr: 'Maintenant ferme-la, comme pour tenir un flacon.', ar: 'الآن أغلقها كأنك تمسك قارورة.' },
  cameraCloseTwo: { en: 'Now close both hands, as if you held a bottle in each.', fr: 'Maintenant ferme les deux mains, comme pour tenir un flacon dans chacune.', ar: 'الآن أغلق يديك معا كأنك تمسك قارورة في كل يد.' },
  cameraReady: { en: 'Close your hand to take, open it to let go, turn your wrist to pour.', fr: 'Ferme la main pour prendre, ouvre-la pour lâcher, tourne le poignet pour verser.', ar: 'أغلق يدك للأخذ، افتحها للترك، وأدر معصمك للسكب.' },
  cameraRefused: { en: 'The browser closed the camera. Allow it, then try again.', fr: 'Le navigateur a bloqué la caméra. Autorise-la, puis réessaie.', ar: 'منع المتصفح الكاميرا. اسمح بها ثم حاول مجددا.' },
  cameraNone: { en: 'The camera does not work on this device. Use a phone as your hand.', fr: 'La caméra ne marche pas sur cet appareil. Utilise un téléphone comme main.', ar: 'الكاميرا لا تعمل على هذا الجهاز. استعمل هاتفا ليكون يدك.' },
  cameraAgain: { en: 'Set my hands again', fr: 'Régler mes mains à nouveau', ar: 'أعد ضبط يدي' },
  sideways: { en: 'Turn your phone sideways and stand it against a book.', fr: 'Tourne ton téléphone à l’horizontale et cale-le contre un livre.', ar: 'ضع هاتفك أفقيا وأسنده إلى كتاب.' },
  unknownClass: { en: 'This class code does not exist. It is shown on the page of the teacher, and it is not the PIN.', fr: 'Ce code de classe n’existe pas. Il s’affiche sur la page du professeur, et ce n’est pas le PIN.', ar: 'رمز القسم هذا غير موجود. يظهر في صفحة الأستاذ، وليس هو الرقم السري.' },
  noHand: { en: 'I cannot see your hand. The liquid is stopped.', fr: 'Je ne vois plus ta main. Le liquide est arrêté.', ar: 'لا أرى يدك. توقف السائل.' },
  otherAddress: { en: 'The page does not open? Try another address.', fr: 'La page ne s’ouvre pas ? Essaie une autre adresse.', ar: 'الصفحة لا تفتح؟ جرب عنوانا آخر.' },
  simulator: { en: 'No phone? Use the mouse', fr: 'Pas de téléphone ? Utilise la souris', ar: 'لا يوجد هاتف؟ استعمل الفأرة' },
  chooseLab: { en: 'Practise alone', fr: 'S’entraîner seul', ar: 'تدرب وحدك' },
  showMe: { en: 'Show me first', fr: 'Montre-moi d’abord', ar: 'أرني أولا' },
  restart: { en: 'Start again', fr: 'Recommencer', ar: 'أعد التجربة' },
  back: { en: 'All labs', fr: 'Tous les TP', ar: 'كل التجارب' },
  finish: { en: 'I have finished', fr: 'J’ai fini', ar: 'انتهيت' },
  pause: { en: 'Pause', fr: 'Pause', ar: 'توقف مؤقت' },
  resume: { en: 'Continue', fr: 'Reprendre', ar: 'تابع' },
  perfect: { en: 'No mistake. Well done.', fr: 'Aucune erreur. Bravo.', ar: 'لا أخطاء. أحسنت.' },
  mistakes: { en: 'What to correct', fr: 'Ce qu’il faut corriger', ar: 'ما يجب تصحيحه' },
  model: { en: 'Ideal model at 25 °C', fr: 'Modèle idéal à 25 °C', ar: 'نموذج مثالي عند 25 درجة' },
  burette: { en: 'Burette', fr: 'Burette', ar: 'السحاحة' },
  slowCamera: { en: 'This device sees your hand late. Move gently, and close the tap drop by drop.', fr: 'Cet appareil voit ta main en retard. Bouge doucement, et ferme le robinet goutte à goutte.', ar: 'هذا الجهاز يرى يدك متأخرا. تحرك ببطء وأغلق الصنبور قطرة قطرة.' },
  lost: { en: 'Phone lost. The liquid is stopped.', fr: 'Téléphone perdu. Le liquide est arrêté.', ar: 'انقطع الهاتف. توقف السائل.' },
  waiting: { en: 'Use a phone or the camera to begin.', fr: 'Utilise un téléphone ou la caméra pour commencer.', ar: 'استعمل هاتفا أو الكاميرا للبدء.' },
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
  tookVolume: { en: 'Which volume did you take with the pipette, in mL?', fr: 'Quel volume as-tu prélevé à la pipette, en mL ?', ar: 'ما الحجم الذي أخذته بالماصة، بـ mL؟' },
  readBurette: { en: 'What do you read on the burette, in mL?', fr: 'Que lis-tu sur la burette, en mL ?', ar: 'ماذا تقرأ على السحاحة بـ mL؟' },
  foundC: { en: 'Calculate the concentration marked “?”, in mol/L', fr: 'Calcule la concentration marquée « ? », en mol/L', ar: 'احسب التركيز المشار إليه بـ «؟»، بـ mol/L' },
  send: { en: 'Send', fr: 'Envoyer', ar: 'إرسال' },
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
  pipette: { en: 'With the pipette, take {v} mL, write down the volume seen in the magnifier, then empty it into the flask.', fr: 'Avec la pipette, prélève {v} mL, note le volume lu dans la loupe, puis vide-la dans la fiole.', ar: 'بالماصة، خذ {v} mL، وسجل الحجم الظاهر في العدسة، ثم أفرغها في الدورق.' },
  indicator: { en: 'Choose an indicator and add 3 drops.', fr: 'Choisis un indicateur coloré et mets 3 gouttes.', ar: 'اختر كاشفا وأضف 3 قطرات.' },
  tap: { en: 'Hold the tap and turn your wrist. Stop when the colour changes.', fr: 'Tiens le robinet et tourne le poignet. Arrête quand la couleur change.', ar: 'أمسك الصنبور وأدر معصمك. توقف عندما يتغير اللون.' },
  read: { en: 'Read the burette, then press “I have finished”.', fr: 'Lis la burette, puis appuie sur « J’ai fini ».', ar: 'اقرأ السحاحة ثم اضغط «انتهيت».' },
  water: { en: 'Add water up to the line. Slow down in the neck.', fr: 'Ajoute de l’eau jusqu’au trait. Ralentis dans le col.', ar: 'أضف الماء حتى الخط. أبطئ عند العنق.' },
  done: { en: 'Press “I have finished”.', fr: 'Appuie sur « J’ai fini ».', ar: 'اضغط «انتهيت».' },
};

export function fill(text, facts = {}) {
  return text.replace(/\{(\w+)\}/g, (_, k) => facts[k] ?? '');
}

export const ui = (key, lang, facts) => fill(UI[key]?.[lang] ?? UI[key]?.en ?? key, facts);
export const nameOf = (id, lang) => NAMES[id]?.[lang] ?? NAMES[id]?.en ?? id;
export const formatNumber = (x, lang) => (lang === 'fr' ? String(x).replace('.', ',') : String(x));

export function titleOf(lab, lang) {
  const n = (x) => formatNumber(x, lang);
  if (lab.type === 'titration') {
    const [a, b] = [nameOf(lab.analyte.product, lang), nameOf(lab.titrant.product, lang)];
    return { en: `Titration of ${a} by ${b}`, fr: `Dosage : ${a} par ${b}`, ar: `معايرة ${a} بواسطة ${b}` }[lang];
  }
  const p = nameOf(lab.product, lang);
  return { en: `Dilution of ${p} to ${n(lab.target_c)} mol/L`, fr: `Dilution : ${p} à ${n(lab.target_c)} mol/L`, ar: isolate(`تخفيف ${p} إلى ${n(lab.target_c)} mol/L`, 'ar') }[lang];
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
  const p = nameOf(lab.product, lang);
  const v = Number(((lab.target_c * lab.final_mL) / lab.stock_c).toFixed(1));
  return [first,
    step('pourSmall', (b) => b.items.get('small').volume > 5 || (b.poured['small>pipette'] ?? 0) > 1, { p }),
    step('pipette', (b) => (b.items.get('volumetric').contents['~a'] ?? 0) > 1 && b.items.get('pipette').volume < 0.2, { v: n(v) }),
    step('water', (b) => b.items.get('volumetric').volume > lab.final_mL * 0.99),
    step('done', (b) => Boolean(b.finished))];
}
