// The words of a class: the questions after a titration, the page of the teacher and the exercises.

import { formatNumber, nameOf } from './i18n.js';
import { isolate } from './messages.js';

const WORDS = {
  // Student
  code: { en: 'Class code', fr: 'Code de la classe', ar: 'رمز القسم' },
  askCode: { en: 'Your teacher shows it on the board.', fr: 'Ton professeur l’affiche au tableau.', ar: 'يعرضه أستاذك على السبورة.' },
  iTeach: { en: 'I am the teacher: open a class', fr: 'Je suis le professeur : ouvrir une classe', ar: 'أنا الأستاذ: افتح قسما' },
  yourClass: { en: 'With my class', fr: 'Avec ma classe', ar: 'مع قسمي' },
  ownFlask: { en: 'Your flask is not the same as your neighbour’s. Find its concentration.', fr: 'Ton flacon n’est pas le même que celui de ton voisin. Trouve sa concentration.', ar: 'قارورتك ليست مثل قارورة جارك. جد تركيزها.' },
  secondFlask: { en: 'Second titration, with another flask.', fr: 'Deuxième dosage, avec un autre flacon.', ar: 'معايرة ثانية بقارورة أخرى.' },
  myNumber: { en: 'My number on the list', fr: 'Mon numéro sur la liste', ar: 'رقمي في اللائحة' },
  begin: { en: 'Begin', fr: 'Commencer', ar: 'ابدأ' },
  alone: { en: 'This mistake alone makes the calculated concentration', fr: 'À elle seule, cette erreur rend la concentration calculée', ar: 'هذا الخطأ وحده يجعل التركيز المحسوب' },
  high: { en: 'too high', fr: 'trop grande', ar: 'أكبر من الحقيقي' },
  low: { en: 'too low', fr: 'trop petite', ar: 'أصغر من الحقيقي' },
  same: { en: 'the same as without it', fr: 'inchangée', ar: 'دون تغيير' },
  why: { en: 'Why? One sentence, without your name.', fr: 'Pourquoi ? Une phrase, sans ton nom.', ar: 'لماذا؟ جملة واحدة، دون اسمك.' },
  goodAnswer: { en: 'You are right: this mistake makes the concentration {side}.', fr: 'Tu as raison : cette erreur rend la concentration {side}.', ar: 'أنت على حق: هذا الخطأ يجعل التركيز {side}.' },
  badAnswer: { en: 'No: this mistake makes the concentration {side}.', fr: 'Non : cette erreur rend la concentration {side}.', ar: 'لا: هذا الخطأ يجعل التركيز {side}.' },
  extra: { en: 'And 1 mL too much?', fr: 'Et 1 mL de trop ?', ar: 'وماذا عن 1 mL زائد؟' },
  yours: { en: 'Gap to the true concentration: {gap}', fr: 'Écart avec la vraie concentration : {gap}', ar: 'الفرق مع التركيز الحقيقي: {gap}' },
  hides: { en: 'Your result looks right, but two wrong gestures hide each other.', fr: 'Ton résultat semble juste, mais deux gestes faux se cachent.', ar: 'تبدو نتيجتك صحيحة، لكن حركتين خاطئتين تخفي إحداهما الأخرى.' },
  unsure: { en: 'The tap: your hand was too fast to be measured. Finish drop by drop.', fr: 'Le robinet : ta main était trop rapide pour être mesurée. Termine goutte à goutte.', ar: 'الصنبور: كانت يدك أسرع من أن تقاس. أكمل قطرة قطرة.' },
  secondTime: { en: 'Do it again with another flask', fr: 'Refaire avec un autre flacon', ar: 'أعد التجربة بقارورة أخرى' },
  nextStudent: { en: 'Next student', fr: 'Élève suivant', ar: 'التلميذ التالي' },
  sent: { en: 'Your teacher has your result.', fr: 'Ton professeur a reçu ton résultat.', ar: 'وصلت نتيجتك إلى أستاذك.' },
  waits: { en: 'No network. Your result will be sent by itself when the connection is back.', fr: 'Pas de réseau. Ton résultat partira tout seul dès que la connexion revient.', ar: 'لا توجد شبكة. سترسل نتيجتك تلقائيا عند عودة الاتصال.' },
  notSent: { en: 'The result could not be sent. Show this screen to your teacher.', fr: 'Le résultat n’est pas parti. Montre cet écran à ton professeur.', ar: 'لم ترسل النتيجة. أر هذه الشاشة لأستاذك.' },
  // Teacher
  teacher: { en: 'Teacher', fr: 'Professeur', ar: 'الأستاذ' },
  open: { en: 'Open a class', fr: 'Ouvrir une classe', ar: 'فتح قسم' },
  openHelp: { en: 'Each student gets a flask with a concentration close to yours. Nobody sees it.', fr: 'Chaque élève reçoit un flacon de concentration proche de la vôtre. Personne ne la voit.', ar: 'يتلقى كل تلميذ قارورة تركيزها قريب من تركيزكم. لا يراه أحد.' },
  pin: { en: 'Teacher PIN', fr: 'Code PIN du professeur', ar: 'الرقم السري للأستاذ' },
  lab: { en: 'Titration', fr: 'Dosage', ar: 'المعايرة' },
  fromSheet: { en: 'Fill in from my paper sheet', fr: 'Remplir avec ma fiche papier', ar: 'املأ انطلاقا من ورقتي' },
  sheetHelp: { en: 'The AI copies the values of the photo. Compare them with the paper.', fr: 'L’IA recopie les valeurs de la photo. Comparez-les avec le papier.', ar: 'ينسخ الذكاء الاصطناعي قيم الصورة. قارنوها بالورقة.' },
  samples: { en: 'Two sheets to try:', fr: 'Deux fiches pour essayer :', ar: 'ورقتان للتجربة:' },
  readingSheet: { en: 'Reading the sheet...', fr: 'Lecture de la fiche...', ar: 'جار قراءة الورقة...' },
  sheetRead: { en: 'Values copied from the sheet. Missing: {list}', fr: 'Valeurs recopiées de la fiche. Il manque : {list}', ar: 'نسخت القيم من الورقة. ينقص: {list}' },
  sheetFull: { en: 'Values copied from the sheet.', fr: 'Valeurs recopiées de la fiche.', ar: 'نسخت القيم من الورقة.' },
  sheetRefused: { en: 'No titration was found on this photo.', fr: 'Aucun dosage trouvé sur cette photo.', ar: 'لا توجد معايرة في هذه الصورة.' },
  recorded: { en: 'recorded answer', fr: 'réponse enregistrée', ar: 'جواب مسجل' },
  noAi: { en: 'The AI does not answer now. Everything else works.', fr: 'L’IA ne répond pas pour le moment. Tout le reste fonctionne.', ar: 'الذكاء الاصطناعي لا يجيب الآن. كل شيء آخر يعمل.' },
  inFlask: { en: 'In the flask', fr: 'Dans la fiole', ar: 'في الدورق' },
  inBurette: { en: 'In the burette', fr: 'Dans la burette', ar: 'في السحاحة' },
  openButton: { en: 'Open the class', fr: 'Ouvrir la classe', ar: 'فتح القسم' },
  before: { en: 'Your classes on this device', fr: 'Vos classes sur cet appareil', ar: 'أقسامكم على هذا الجهاز' },
  warning: { en: 'This address is only for the Wi-Fi of the room. The phone shows a warning the first time: choose Advanced, then Proceed.', fr: 'Cette adresse ne marche que sur le Wi-Fi de la salle. La première fois, le téléphone affiche un avertissement : choisis « Paramètres avancés », puis « Continuer ».', ar: 'يعمل هذا العنوان على شبكة القاعة فقط. يظهر الهاتف تحذيرا في المرة الأولى: اختر إعدادات متقدمة ثم متابعة.' },
  scan: { en: 'Each student opens this with a phone, then types a number from the list.', fr: 'Chaque élève ouvre cette page avec son téléphone, puis tape son numéro sur la liste.', ar: 'يفتح كل تلميذ هذه الصفحة بهاتفه ثم يكتب رقمه في اللائحة.' },
  nobody: { en: 'No result yet.', fr: 'Aucun résultat pour l’instant.', ar: 'لا توجد نتائج بعد.' },
  startWith: { en: 'Start with {link}: it spoiled {n} results out of {all}.', fr: 'Commencez par {link} : ce geste a faussé {n} résultats sur {all}.', ar: 'ابدؤوا بـ{link}: أفسد {n} نتائج من أصل {all}.' },
  allGood: { en: 'No gesture spoiled a result by more than {limit} %.', fr: 'Aucun geste n’a faussé un résultat de plus de {limit} %.', ar: 'لم تفسد أي حركة نتيجة بأكثر من {limit} %.' },
  hidden: { en: 'Right result, but wrong gestures that hide each other: student {list}.', fr: 'Résultat juste, mais des gestes faux qui se cachent : élève {list}.', ar: 'نتيجة صحيحة لكن حركات خاطئة يخفي بعضها بعضا: التلميذ {list}.' },
  again: { en: 'Second titration: {fixed} of {had} students corrected their first wrong gesture. Usual gap: {before}, then {after}.', fr: 'Deuxième dosage : {fixed} élèves sur {had} ont corrigé leur premier geste faux. Écart habituel : {before}, puis {after}.', ar: 'المعايرة الثانية: {fixed} تلاميذ من {had} صححوا أول حركة خاطئة. الفرق المعتاد: {before} ثم {after}.' },
  notions: { en: 'Least understood', fr: 'Notions les moins comprises', ar: 'المفاهيم الأقل فهما' },
  plot: { en: 'Each number is a student: gap to the true concentration, in %', fr: 'Chaque numéro est un élève : écart à la vraie concentration, en %', ar: 'كل رقم تلميذ: الفرق مع التركيز الحقيقي، بـ %' },
  whyTitle: { en: 'Why, in their words', fr: 'Pourquoi, avec leurs mots', ar: 'لماذا، بكلماتهم' },
  sorted: { en: 'Sorted by the AI. Read the sentences: it can be wrong.', fr: 'Phrases triées par l’IA. Relisez-les : elle peut se tromper.', ar: 'جمل رتبها الذكاء الاصطناعي. أعيدوا قراءتها: قد يخطئ.' },
  notSorted: { en: 'Not sorted by the AI', fr: 'Non triées par l’IA', ar: 'لم يرتبها الذكاء الاصطناعي' },
  students: { en: 'Each student', fr: 'Chaque élève', ar: 'كل تلميذ' },
  number: { en: 'student {list}', fr: 'élève {list}', ar: 'التلميذ {list}' },
  numbers: { en: 'students {list}', fr: 'élèves {list}', ar: 'التلاميذ {list}' },
  notMeasured: { en: 'not measured', fr: 'non mesuré', ar: 'غير مقيس' },
  student: { en: 'Student', fr: 'Élève', ar: 'التلميذ' },
  gap: { en: 'Gap', fr: 'Écart', ar: 'الفرق' },
  second: { en: 'Second titration', fr: 'Deuxième dosage', ar: 'المعايرة الثانية' },
  others: { en: 'Also', fr: 'Et aussi', ar: 'وأيضا' },
  sheetTitle: { en: 'Exercises for this class', fr: 'TD pour cette classe', ar: 'تمارين لهذا القسم' },
  explainIt: { en: 'Explain in one sentence.', fr: 'Explique en une phrase.', ar: 'اشرح في جملة واحدة.' },
  answers: { en: 'For the teacher: what each answer says', fr: 'Pour le professeur : ce que dit chaque réponse', ar: 'للأستاذ: ماذا يقول كل جواب' },
  rightAnswer: { en: 'right answer', fr: 'bonne réponse', ar: 'الجواب الصحيح' },
  otherNumbers: { en: 'Other numbers', fr: 'Autres nombres', ar: 'أعداد أخرى' },
  print: { en: 'Print', fr: 'Imprimer', ar: 'طباعة' },
  slips: { en: 'One sheet per student', fr: 'Une fiche par élève', ar: 'ورقة لكل تلميذ' },
  slipsHelp: { en: 'What went wrong, what it changed, and what to work on. Read one here, or print them all and give them back.', fr: 'Ce qui n’a pas marché, ce que cela a changé, et quoi travailler. Lisez-en une ici, ou imprimez-les toutes pour les rendre.', ar: 'ما الذي لم ينجح، وما الذي غيره، وما يجب العمل عليه. اقرؤوا ورقة هنا أو اطبعوها كلها لإرجاعها.' },
  printSlips: { en: 'Print all the sheets', fr: 'Imprimer toutes les fiches', ar: 'طباعة كل الأوراق' },
  foundTrue: { en: 'You found {found} mol/L. The true concentration is {real} mol/L.', fr: 'Tu as trouvé {found} mol/L. La vraie concentration est {real} mol/L.', ar: 'وجدت {found} mol/L. التركيز الحقيقي هو {real} mol/L.' },
  rightGestures: { en: 'Done well: {list}.', fr: 'Bien fait : {list}.', ar: 'أنجز جيدا: {list}.' },
  advice: { en: 'Advice:', fr: 'Conseil :', ar: 'نصيحة:' },
  understand: { en: 'To understand', fr: 'À comprendre', ar: 'للفهم' },
  youWrote: { en: 'You wrote:', fr: 'Tu as écrit :', ar: 'كتبت:' },
  progress: { en: 'Second titration: your gap went from {before} to {after}.', fr: 'Deuxième dosage : ton écart est passé de {before} à {after}.', ar: 'المعايرة الثانية: انتقل الفرق من {before} إلى {after}.' },
  homework: { en: 'To do at home', fr: 'À faire à la maison', ar: 'للإنجاز في البيت' },
  remark: { en: 'Remark of the teacher', fr: 'Remarque du professeur', ar: 'ملاحظة الأستاذ' },
  wrongKey: { en: 'This class cannot be opened with this link.', fr: 'Ce lien n’ouvre pas cette classe.', ar: 'هذا الرابط لا يفتح هذا القسم.' },
};

const LINK_NAMES = {
  pipette: { en: 'the pipette', fr: 'la pipette', ar: 'الماصة' },
  indicator: { en: 'the indicator', fr: 'l’indicateur', ar: 'الكاشف' },
  tap: { en: 'the tap', fr: 'le robinet', ar: 'الصنبور' },
  reading: { en: 'the reading', fr: 'la lecture', ar: 'القراءة' },
  sums: { en: 'the calculation', fr: 'le calcul', ar: 'الحساب' },
};

// What a teacher teaches, for each gesture.
const NOTIONS = {
  pipette: { en: 'Take an exact volume', fr: 'Prélever un volume exact', ar: 'أخذ حجم دقيق' },
  indicator: { en: 'Choose an indicator', fr: 'Choisir un indicateur coloré', ar: 'اختيار الكاشف الملون' },
  tap: { en: 'See the end point', fr: 'Repérer l’équivalence', ar: 'تحديد نقطة التكافؤ' },
  reading: { en: 'Read a scale', fr: 'Lire une graduation', ar: 'قراءة التدريجات' },
  sums: { en: 'Calculate a concentration', fr: 'Calculer une concentration', ar: 'حساب التركيز' },
  safety: { en: 'Work safely', fr: 'Travailler en sécurité', ar: 'العمل بأمان' },
  effect: { en: 'Predict the effect of a mistake', fr: 'Prévoir l’effet d’une erreur', ar: 'توقع أثر الخطأ' },
};

// What the student did, said before the question. Volumes in mL.
const FACTS = {
  pipette: { en: 'You took {taken} mL, and you wrote {said} mL.', fr: 'Tu as prélevé {taken} mL, et tu as noté {said} mL.', ar: 'أخذت {taken} mL وسجلت {said} mL.' },
  indicator: { en: 'With this indicator, the colour changed at {signal} mL. The end point is at {needed} mL.', fr: 'Avec cet indicateur, la couleur a changé à {signal} mL. L’équivalence est à {needed} mL.', ar: 'مع هذا الكاشف تغير اللون عند {signal} mL. نقطة التكافؤ عند {needed} mL.' },
  blind: { en: 'Without an indicator, you stopped at {signal} mL. The end point is at {needed} mL.', fr: 'Sans indicateur, tu t’es arrêté à {signal} mL. L’équivalence est à {needed} mL.', ar: 'دون كاشف توقفت عند {signal} mL. نقطة التكافؤ عند {needed} mL.' },
  tapHigh: { en: 'You poured {gap} mL after the colour change.', fr: 'Tu as versé {gap} mL après le changement de couleur.', ar: 'سكبت {gap} mL بعد تغير اللون.' },
  tapLow: { en: 'You closed the tap {gap} mL before the colour change.', fr: 'Tu as fermé le robinet {gap} mL avant le changement de couleur.', ar: 'أغلقت الصنبور {gap} mL قبل تغير اللون.' },
  reading: { en: 'You read {reading} mL, and {added} mL left the burette.', fr: 'Tu as lu {reading} mL, et {added} mL ont coulé.', ar: 'قرأت {reading} mL وخرج {added} mL من السحاحة.' },
  sums: { en: 'With your three volumes, the calculation gives {right} mol/L. You wrote {found} mol/L.', fr: 'Avec tes volumes, le calcul donne {right} mol/L. Tu as écrit {found} mol/L.', ar: 'بحجومك يعطي الحساب {right} mol/L. كتبت {found} mol/L.' },
  other: { en: 'You made no wrong gesture. Now imagine: a student pours 1 mL too much, and calculates with it.', fr: 'Aucun geste faux. Imagine maintenant : un élève verse 1 mL de trop, et calcule avec.', ar: 'لا توجد حركة خاطئة. تخيل الآن: سكب تلميذ 1 mL أكثر من اللازم وحسب به.' },
};

const EXPLAIN = {
  high: { en: 'A larger volume poured gives more product in the calculation, so a higher concentration.', fr: 'Un volume versé plus grand donne plus de matière dans le calcul, donc une concentration plus grande.', ar: 'حجم مسكوب أكبر يعطي كمية مادة أكبر في الحساب، إذن تركيزا أكبر.' },
  low: { en: 'A smaller volume poured gives less product in the calculation, so a lower concentration.', fr: 'Un volume versé plus petit donne moins de matière dans le calcul, donc une concentration plus petite.', ar: 'حجم مسكوب أصغر يعطي كمية مادة أقل في الحساب، إذن تركيزا أصغر.' },
  pipetteHigh: { en: 'There was more product in the flask than you count, so the concentration seems higher.', fr: 'Il y avait plus de produit dans la fiole que tu n’en comptes, donc la concentration paraît plus grande.', ar: 'كانت كمية المادة في الدورق أكبر مما تحسب، لذلك يبدو التركيز أكبر.' },
  pipetteLow: { en: 'There was less product in the flask than you count, so the concentration seems lower.', fr: 'Il y avait moins de produit dans la fiole que tu n’en comptes, donc la concentration paraît plus petite.', ar: 'كانت كمية المادة في الدورق أقل مما تحسب، لذلك يبدو التركيز أصغر.' },
};

// How the AI may sort the sentence of a student.
const REASONING = {
  right: { en: 'Right reason', fr: 'Bonne raison', ar: 'سبب صحيح' },
  dilution: { en: 'Thinks that the extra liquid dilutes the solution', fr: 'Croit que le liquide en plus dilue la solution', ar: 'يظن أن السائل الزائد يخفف المحلول' },
  noEffect: { en: 'Thinks that this mistake changes nothing', fr: 'Croit que cette erreur ne change rien', ar: 'يظن أن هذا الخطأ لا يغير شيئا' },
  reversed: { en: 'Turns the calculation upside down', fr: 'Renverse le calcul', ar: 'يعكس الحساب' },
  unknown: { en: 'No clear reason', fr: 'Pas de raison claire', ar: 'لا يوجد سبب واضح' },
};

const QUESTIONS = {
  sums: {
    en: '{taken_mL} mL of a solution of {analyte} are titrated by {titrant} at {titrant_c} mol/L. The colour changes after {poured_mL} mL. Calculate the concentration of the {analyte} solution.',
    fr: 'On dose {taken_mL} mL d’une solution ({analyte}) par une solution ({titrant}) à {titrant_c} mol/L. La couleur change après {poured_mL} mL. Calcule la concentration de la solution dosée.',
    ar: 'نعاير {taken_mL} mL من محلول {analyte} بواسطة {titrant} تركيزه {titrant_c} mol/L. يتغير اللون بعد {poured_mL} mL. احسب تركيز محلول {analyte}.',
  },
  tap: {
    en: 'A solution of {analyte} is at {true_c} mol/L. {needed_mL} mL of {titrant} are needed to reach the end point. A student closes the tap {extra_mL} mL too late and does everything else well. Which concentration does this student find?',
    fr: 'Une solution ({analyte}) est à {true_c} mol/L. Il faut {needed_mL} mL de la solution titrante ({titrant}) pour atteindre l’équivalence. Un élève ferme le robinet {extra_mL} mL trop tard, et fait bien tout le reste. Quelle concentration trouve-t-il ?',
    ar: 'تركيز محلول {analyte} هو {true_c} mol/L. يلزم {needed_mL} mL من {titrant} للوصول إلى نقطة التكافؤ. أغلق تلميذ الصنبور بعد فوات الأوان بمقدار {extra_mL} mL وأنجز الباقي جيدا. ما التركيز الذي يجده؟',
  },
  pipette: {
    en: 'A solution of {analyte} is at {true_c} mol/L. The sheet asks for {asked_mL} mL. A student takes {taken_mL} mL without seeing it, calculates with {asked_mL} mL and does everything else well. Which concentration does this student find?',
    fr: 'Une solution ({analyte}) est à {true_c} mol/L. La fiche demande d’en prélever {asked_mL} mL. Un élève en prélève {taken_mL} mL sans le voir, calcule avec {asked_mL} mL, et fait bien tout le reste. Quelle concentration trouve-t-il ?',
    ar: 'تركيز محلول {analyte} هو {true_c} mol/L. تطلب الورقة أخذ {asked_mL} mL. أخذ تلميذ {taken_mL} mL دون أن ينتبه، وحسب باستعمال {asked_mL} mL، وأنجز الباقي جيدا. ما التركيز الذي يجده؟',
  },
  reading: {
    en: 'This burette was filled to zero before the titration. Which volume left it?',
    fr: 'Cette burette était remplie au zéro avant le dosage. Quel volume a coulé ?',
    ar: 'كانت هذه السحاحة مملوءة إلى الصفر قبل المعايرة. ما الحجم الذي خرج منها؟',
  },
  indicator: {
    en: 'A solution of {analyte} is titrated by {titrant}. At the end point, the pH is {end_pH}. Which indicator do you choose: {choices}?',
    fr: 'On dose une solution ({analyte}) par une solution ({titrant}). À l’équivalence, le pH vaut {end_pH}. Quel indicateur choisis-tu : {choices} ?',
    ar: 'نعاير محلول {analyte} بواسطة {titrant}. عند نقطة التكافؤ يكون pH هو {end_pH}. أي كاشف تختار: {choices}؟',
  },
};

const IDEAS = {
  equalVolumes: { en: 'thinks that both concentrations are always equal', fr: 'croit que les deux concentrations sont toujours égales', ar: 'يظن أن التركيزين متساويان دائما' },
  upsideDown: { en: 'swaps the two volumes', fr: 'inverse les deux volumes', ar: 'يعكس الحجمين' },
  amount: { en: 'stops at the amount in moles', fr: 's’arrête à la quantité de matière, en moles', ar: 'يتوقف عند كمية المادة بالمول' },
  otherSide: { en: 'gets the direction of the error wrong', fr: 'se trompe sur le sens de l’erreur', ar: 'يخطئ في اتجاه الخطأ' },
  noEffect: { en: 'thinks that this mistake changes nothing', fr: 'croit que cette erreur ne change rien', ar: 'يظن أن هذا الخطأ لا يغير شيئا' },
  fromBelow: { en: 'starts from the number under the liquid', fr: 'part du nombre situé sous le niveau', ar: 'ينطلق من الرقم الموجود تحت المستوى' },
  whatIsLeft: { en: 'gives what is left in the burette', fr: 'donne ce qui reste dans la burette', ar: 'يعطي ما بقي في السحاحة' },
  always7: { en: 'thinks that the end point is always at pH 7', fr: 'croit que l’équivalence est toujours à pH 7', ar: 'يظن أن التكافؤ يكون دائما عند pH 7' },
  sameSide: { en: 'looks at the pH of the start, not of the end point', fr: 'regarde le pH du départ, pas celui de l’équivalence', ar: 'ينظر إلى pH البداية وليس عند التكافؤ' },
};

// Mistakes that do not change the result here, in a few words, for the table of the teacher.
const SHORT = {
  NO_GOGGLES: { en: 'no goggles', fr: 'sans lunettes', ar: 'دون نظارات' },
  SPILL: { en: 'liquid spilled', fr: 'liquide renversé', ar: 'سائل مسكوب' },
  PIPETTE_IN_BOTTLE: { en: 'pipette in the bottle', fr: 'pipette dans le flacon', ar: 'الماصة في القارورة' },
  NOT_MEASURED: { en: 'poured without measuring', fr: 'versé sans mesurer', ar: 'سكب دون قياس' },
  NO_INDICATOR: { en: 'no indicator', fr: 'sans indicateur', ar: 'دون كاشف' },
  WRONG_INDICATOR: { en: 'wrong indicator', fr: 'mauvais indicateur', ar: 'كاشف غير مناسب' },
  INDICATOR_LATE: { en: 'indicator added late', fr: 'indicateur mis trop tard', ar: 'كاشف متأخر' },
  TOO_MUCH_INDICATOR: { en: 'too much indicator', fr: 'trop d’indicateur', ar: 'كاشف كثير' },
};
export const isAside = (mistake) => Object.hasOwn(SHORT, mistake);

const written = (v, lang) => (typeof v === 'number' ? formatNumber(v, lang) : v ?? '');
const put = (text, facts, lang) => isolate(text.replace(/\{(\w+)\}/g, (_, k) => written(facts[k], lang)), lang);
const of = (table) => (key, lang) => table[key]?.[lang] ?? table[key]?.en ?? key;

export const word = (key, lang, facts = {}) => put(of(WORDS)(key, lang), facts, lang);
export const linkName = of(LINK_NAMES);
export const notionName = of(NOTIONS);
export const ideaOf = of(IDEAS);
export const reasoningOf = of(REASONING);
export const shortOf = of(SHORT);

export const signed = (x, lang) => `\u2066${x > 0 ? '+' : x < 0 ? '\u2212' : ''}${formatNumber(Math.abs(Math.round(x * 1000) / 10), lang)}\u00a0%\u2069`;

export function factOf(link, prices, written, lang) {
  const mL = (v) => Number(v.toFixed(link === 'pipette' ? 1 : 2));
  const high = prices?.share[link] > 0;
  const key = link === 'tap' ? (high ? 'tapHigh' : 'tapLow') : link === 'indicator' && !(written.turn > 0.5) ? 'blind' : link;
  if (link === 'other') return FACTS.other[lang];
  return put(FACTS[key][lang], {
    taken: mL(written.taken), said: mL(written.said), signal: mL(prices.signal), needed: mL(prices.needed), gap: mL(Math.abs(written.added - prices.signal)),
    reading: mL(written.reading), added: mL(written.added), found: written.found, right: Number(prices.right.toPrecision(3)),
  }, lang);
}

export const explanationOf = ({ link, side }, lang) => EXPLAIN[link === 'pipette' ? (side === 'high' ? 'pipetteHigh' : 'pipetteLow') : side][lang];

export const questionOf = ({ kind, facts, choices }, lang) => put(QUESTIONS[kind][lang], {
  ...facts, analyte: nameOf(facts.analyte, lang), titrant: nameOf(facts.titrant, lang), choices: choices?.map((c) => nameOf(c, lang)).join(', '),
}, lang);

export const answerOf = ({ unit }, value, lang) => (typeof value === 'number' ? isolate(`${formatNumber(value, lang)} ${unit}`, lang) : nameOf(value, lang));
