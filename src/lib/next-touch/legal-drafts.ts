/**
 * DRAFT terms, privacy notice and child-friendly explanation, versioned with LEGAL_VERSION in legal-model.ts.
 * Not approved wording and not binding. Everything in [[double brackets]] is unknown and must be supplied or
 * decided by the operator and a legal reviewer; nothing here invents an operator, contact, retention period,
 * legal basis, age limit or effective date. The same section ids exist in all three languages (tested).
 */
export type LegalDoc = 'terms' | 'privacy' | 'kids';
export const LEGAL_DOCS: LegalDoc[] = ['terms', 'privacy', 'kids'];
export type LegalSection = { id: string; h: string; p: string[] };
export type LegalText = { title: string; sections: LegalSection[] };
const s = (id: string, h: string, ...p: string[]): LegalSection => ({ id, h, p });

export const LEGAL_DRAFTS: Record<'he' | 'ru' | 'en', Record<LegalDoc, LegalText>> = {
  he: {
    terms: { title: 'תנאי שימוש — טיוטה', sections: [
      s('status', 'מעמד המסמך', 'זו טיוטה לעיון בלבד. היא לא אושרה, אינה מחייבת, ואין לה תאריך תחילה: [[תאריך תחילה — לקביעת המפעיל]].'),
      s('operator', 'מי מפעיל את השירות', 'ליעד מפעיל את הבטא הפרטית למתאמנים שלו. [[פרטי זיהוי מלאים להשלמה]]. דרך פנייה: הודעה פרטית לליעד בערוץ הקשר של המשפחה עם המאמן.'),
      s('accounts', 'חשבון', 'נרשמים עם אימייל וסיסמה, או דרך Google או Lovable. שמרו על הסיסמה ואל תשתפו חשבון.', 'גיל מינימלי לחשבון עצמאי: [[לקביעת המפעיל ולבדיקה משפטית]]. לקטינים, הרשאות ניתנות רק על ידי הורה או אפוטרופוס שאומת וקושר לילד/ה על ידי צוות הקבוצה.'),
      s('approval', 'אישור חשבון', 'חשבון חדש ממתין לאישור של בעל/ת המועדון. עד האישור לא מוצג מידע קבוצתי. אישור החשבון נפרד מקבלת התנאים ומהסכמות ההורים.'),
      s('conduct', 'התנהגות', 'משתמשים בשירות בכבוד. אין להעלות תוכן פוגעני, אין להתחזות, ואין לנסות לגשת למידע של אחרים. אין בשירות הודעות פרטיות בין מבוגר לקטין.'),
      s('guidance', 'גבולות ההדרכה הספורטיבית', 'התרגילים, התוכניות וההסברים הם מידע כללי לאימון. הם אינם ייעוץ רפואי ואינם תחליף למאמן/ת במקום או לאיש מקצוע.', 'אם משהו כואב או מרגיש לא בטוח — מפסיקים ופונים למאמן/ת או להורה. חלק מהתוכן עדיין ממתין לבדיקה מקצועית ומסומן כך.'),
      s('media', 'תמונות ווידאו', 'צילום והעלאת קטעים של שחקנים תלויים בהסכמה נפרדת לכל מטרה. סירוב לצילום או לפרסום אינו מונע השתתפות באימונים או שימוש בשאר השירות.'),
      s('ai', 'עוזר AI למאמנים', 'צוות מורשה יכול לקבל הצעות תכנון ממודל AI. ההצעות נבדקות על ידי אדם; ה-AI אינו שומר, אינו מאשר ואינו מפרסם דבר.'),
      s('ending', 'סיום שימוש', 'אפשר לבקש לסגור חשבון בהודעה פרטית לליעד. המפעיל רשאי להשעות חשבון שמפר את התנאים: [[הליך ותנאים — לבדיקה משפטית]].'),
      s('changes', 'שינויים ואחריות', 'שינוי בתנאים יוצג כגרסה חדשה ויידרש לאשר אותה מחדש. היקף האחריות של המפעיל: [[לניסוח על ידי יועץ משפטי]]. המסמך אינו שולל זכויות שהחוק מעניק.'),
    ] },
    privacy: { title: 'הודעת פרטיות — טיוטה', sections: [
      s('status', 'מעמד המסמך', 'זו טיוטה לעיון בלבד, לא מאושרת ולא מחייבת. הבסיס המשפטי לכל שימוש: [[לקביעה על ידי יועץ משפטי]].'),
      s('operator', 'מי אחראי למידע', 'ליעד מפעיל את הבטא הפרטית. [[פרטי זיהוי מלאים להשלמה]]. פנייה בנושאי פרטיות: הודעה פרטית לליעד בערוץ הקשר של המשפחה עם המאמן.'),
      s('collected', 'איזה מידע נאסף', 'חשבון: אימייל, אמצעי כניסה, שפה ותצוגה, ומצב אישור החשבון.', 'קבוצה: שם השחקן/ית, שכבת גיל (קטין/בוגר) וכיתה אם הוזנה, אימונים ונוכחות, עדכוני קבוצה.', 'התקדמות: הערכות, מטרות ומשימות שהצוות רושם; יומן אישי, אימוני כוח והרגלים — פרטיים למשתמש/ת.', 'הורים: קישור מאומת בין הורה לילד/ה והיסטוריית ההסכמות לפי מטרה.', 'וידאו: קטעים פרטיים שהועלו. לא נאספים תאריך לידה, תמונת פרופיל או משקל גוף.'),
      s('why', 'למה המידע נאסף', 'כדי לנהל אימונים ונוכחות, להציג לשחקן/ית את ההתקדמות שפורסמה לו/לה, לאפשר להורה לראות ולאשר מה שנוגע לילד/ה, ולשמור על גישה מורשית בלבד.'),
      s('recipients', 'מי מקבל את המידע', 'צוות הקבוצה רואה את סגל הקבוצה, הנוכחות וההערכות. שחקן/ית רואה רק מה שפורסם לו/לה. הורה מקושר רואה רק מה שפורסם על הילד/ה.', 'ספקים שנמצאו בקוד: Lovable Cloud (מסד נתונים, כניסה ואחסון קבצים) ואירוח האתר; Google — אם בוחרים כניסה עם Google, וכן טעינת גופן האתר משרתי Google; שער ה-AI של Lovable וספק המודל — רק בשימוש צוות בעוזר ה-AI.', 'נתוני ביקורים שהאירוח רושם באתר המפורסם, ורשימת ספקים מלאה ומקומם: [[לאימות על ידי המפעיל]]. המידע אינו נמכר.'),
      s('storage', 'איפה ואיך נשמר', 'המידע נשמר אצל ספק הענן. מיקום השרתים: [[לאימות]]. הגישה מוגבלת לפי תפקיד וקבוצה ונבדקת בשרת.', 'במכשיר נשמרות רק בחירות לא רגישות: שפה, תצוגה וסימון שהסיור הוצג.'),
      s('retention', 'כמה זמן נשמר', 'תקופות השמירה לכל סוג מידע: [[לקביעת המפעיל]]. היסטוריית הסכמות ושינויים נשמרת כדי שאפשר יהיה להראות מה אושר ומתי.'),
      s('choices', 'בחירות ותוצאותיהן', 'קריאת התנאים והודעת הפרטיות נדרשת כדי להשתמש בשירות. זו אינה הסכמה לשימושים רשותיים.', 'הסכמות ההורים ניתנות לכל מטרה בנפרד: השתתפות, שימוש במידע, צילום פנימי ופרסום. צילום ופרסום הם רשות. סירוב להם אינו משפיע על השתתפות, נוכחות או מעקב התקדמות.'),
      s('media', 'וידאו ותמונות', 'קטעים נשמרים באחסון פרטי ונצפים רק דרך קישור קצר־מועד למי שמורשה. קטע של קטין דורש הסכמה תקפה של הורה מאומת למטרה המתאימה.'),
      s('ai', 'שימוש ב-AI', 'עוזר ה-AI זמין לצוות בלבד. אילו שדות בדיוק נשלחים למודל: [[לאימות מול הקוד לפני הפעלה]]. אין החלטה אוטומטית על שחקן/ית.'),
      s('children', 'ילדים ובני נוער', 'גיל אינו נקבע לפי הצהרה עצמית בלבד, לפי קבוצה או לפי החזקת קישור. רק הורה או אפוטרופוס מחובר, שאומת וקושר לילד/ה הנכון/ה, יכול לאשר שימוש למטרה מסוימת.', 'אופן אימות הגיל והאפוטרופסות: [[לקביעת המפעיל ולבדיקה משפטית]].'),
      s('rights', 'הזכויות שלך ואיך מבקשים', 'אפשר לבקש לעיין במידע, לתקן אותו, לקבל עותק, למחוק אותו, ולחזור בך מהסכמה. הורה יכול לבקש זאת עבור ילד/ה מקושר/ת.', 'כרגע אין באפליקציה כפתור לבקשות כאלה. שולחים הודעה פרטית לליעד בערוץ הקשר של המשפחה עם המאמן. זמן המענה: [[לקביעת המפעיל]]. חזרה מהסכמת הורה אפשרית כבר היום במסך ההורים.'),
      s('changes', 'שינויים', 'שינוי בהודעה יוצג כגרסה חדשה. גרסה נוכחית של הטיוטה מופיעה בראש המסך.'),
    ] },
    kids: { title: 'בקצרה, לשחקנים ולשחקניות — טיוטה', sections: [
      s('what', 'מה זה NEXT TOUCH', 'מקום שבו רואים מתי האימון הבא, על מה לעבוד, ואיך מתקדמים.'),
      s('who', 'מי רואה מה', 'המאמנים של הקבוצה שלך רואים את השם שלך, אם הגעת לאימון, ומה הם כתבו לך. ההורה שלך רואה מה שפורסם עליך. שחקנים אחרים לא רואים את ההתקדמות שלך.'),
      s('private', 'מה רק שלך', 'היומן האישי וההרגלים שלך נשארים שלך, אלא אם בחרת לשתף.'),
      s('media', 'צילום', 'מצלמים או מפרסמים אותך רק אם ההורה שלך הסכים. אם לא הסכים — ממשיכים להתאמן כרגיל.'),
      s('ask', 'אם משהו לא ברור או לא נעים', 'פונים למאמן/ת או להורה. אפשר תמיד לשאול מה שמור עליך.'),
      s('safe', 'לשמור על עצמך', 'אם כואב או מרגיש לא בטוח באימון — עוצרים ואומרים למאמן/ת. האפליקציה לא מחליפה מאמן/ת או רופא/ה.'),
    ] },
  },
  en: {
    terms: { title: 'Terms of use — draft', sections: [
      s('status', 'Status of this document', 'This is a draft for review only. It is not approved, not binding, and has no effective date: [[effective date — to be set by the operator]].'),
      s('operator', 'Who runs the service', 'Liad runs this private beta for his players. [[full identifying details pending]]. Contact: a private message to Liad through the family’s existing contact with the coach.'),
      s('accounts', 'Your account', 'You sign up with email and password, or through Google or Lovable. Keep your password safe and do not share an account.', 'Minimum age for an independent account: [[to be decided by the operator and legal review]]. For minors, permissions are given only by a parent or guardian who was verified and linked to the child by team staff.'),
      s('approval', 'Account approval', 'A new account waits for approval by the club owner. Until then no team information is shown. Approval is separate from accepting these terms and from guardian consents.'),
      s('conduct', 'Conduct', 'Use the service respectfully. Do not upload harmful content, impersonate anyone or try to reach other people\'s information. There is no private messaging between an adult and a minor.'),
      s('guidance', 'Limits of the sporting guidance', 'Exercises, plans and explanations are general training information. They are not medical advice and do not replace a coach on site or a professional.', 'If something hurts or feels unsafe, stop and tell a coach or parent. Some content still awaits professional review and is labelled so.'),
      s('media', 'Photos and video', 'Filming and uploading clips of players depend on a separate consent for each purpose. Refusing filming or publication does not prevent taking part in practice or using the rest of the service.'),
      s('ai', 'AI assistant for coaches', 'Authorised staff can get planning suggestions from an AI model. A person checks them; the AI does not save, approve or publish anything.'),
      s('ending', 'Ending use', 'You can ask to close your account by messaging Liad privately. The operator may suspend an account that breaks these terms: [[procedure and conditions — for legal review]].'),
      s('changes', 'Changes and responsibility', 'A change to the terms appears as a new version that must be accepted again. The scope of the operator\'s responsibility: [[to be drafted by legal counsel]]. This document does not remove rights the law gives you.'),
    ] },
    privacy: { title: 'Privacy notice — draft', sections: [
      s('status', 'Status of this document', 'This is a draft for review only, not approved and not binding. The legal basis for each use: [[to be determined by legal counsel]].'),
      s('operator', 'Who is responsible for the information', 'Liad runs this private beta for his players. [[full identifying details pending]]. Privacy contact: a private message to Liad through the family’s existing contact with the coach.'),
      s('collected', 'What is collected', 'Account: email, sign-in method, language and appearance, and account approval status.', 'Team: player name, age group (minor/adult) and grade if entered, practices and attendance, team updates.', 'Progress: assessments, goals and tasks recorded by staff; personal journal, strength workouts and habits — private to the user.', 'Guardians: the verified link between a guardian and a child, and the consent history per purpose.', 'Video: private clips that were uploaded. Date of birth, profile photo and body weight are not collected.'),
      s('why', 'Why it is collected', 'To run practices and attendance, to show a player the progress published to them, to let a guardian see and approve what concerns their child, and to keep access limited to those permitted.'),
      s('recipients', 'Who receives it', 'Team staff see the roster, attendance and assessments. A player sees only what was published to them. A linked guardian sees only what was published about their child.', 'Providers found in the code: Lovable Cloud (database, sign-in and file storage) and site hosting; Google — if you choose Google sign-in, and for loading the site font from Google servers; the Lovable AI gateway and its model provider — only when staff use the AI assistant.', 'Visit data recorded by hosting on the published site, and the full provider list with locations: [[to be verified by the operator]]. Information is not sold.'),
      s('storage', 'Where and how it is kept', 'Information is kept with the cloud provider. Server location: [[to be verified]]. Access is limited by role and team and checked on the server.', 'Only non-sensitive choices are kept on the device: language, appearance and a mark that the tour was shown.'),
      s('retention', 'How long it is kept', 'Retention periods for each kind of information: [[to be set by the operator]]. Consent and change history is kept so that what was approved, and when, can be shown.'),
      s('choices', 'Your choices and what follows', 'Reading the terms and this notice is required to use the service. That is not consent to optional uses.', 'Guardian consents are given per purpose: participation, use of information, internal filming and publication. Filming and publication are optional. Refusing them does not affect participation, attendance or progress tracking.'),
      s('media', 'Video and photos', 'Clips are kept in private storage and viewed only through a short-lived link by those permitted. A clip of a minor needs a valid consent from a verified guardian for the matching purpose.'),
      s('ai', 'Use of AI', 'The AI assistant is available to staff only. Exactly which fields are sent to the model: [[to be verified against the code before activation]]. No automated decision is made about a player.'),
      s('children', 'Children and teenagers', 'Age is not established from self-declaration alone, from a team, or from holding a link. Only a signed-in parent or guardian who was verified and linked to the right child can approve a use for a given purpose.', 'How age and guardianship are verified: [[to be decided by the operator and legal review]].'),
      s('rights', 'Your rights and how to ask', 'You can ask to see your information, correct it, receive a copy, delete it, and withdraw a consent. A guardian can ask on behalf of a linked child.', 'There is currently no button in the app for these requests. Send a private message to Liad through the family’s existing contact with the coach. Response time: [[to be set by the operator]]. Withdrawing a guardian consent is already possible on the guardians screen.'),
      s('changes', 'Changes', 'A change to this notice appears as a new version. The current draft version is shown at the top of the screen.'),
    ] },
    kids: { title: 'In short, for players — draft', sections: [
      s('what', 'What NEXT TOUCH is', 'A place to see when your next practice is, what to work on, and how you are getting on.'),
      s('who', 'Who sees what', 'Your team\'s coaches see your name, whether you came to practice, and what they wrote for you. Your parent sees what was published about you. Other players do not see your progress.'),
      s('private', 'What is only yours', 'Your personal journal and habits stay yours unless you choose to share.'),
      s('media', 'Filming', 'You are filmed or shown publicly only if your parent agreed. If they did not, you keep training as usual.'),
      s('ask', 'If something is unclear or uncomfortable', 'Talk to your coach or parent. You can always ask what is kept about you.'),
      s('safe', 'Looking after yourself', 'If something hurts or feels unsafe in practice, stop and tell your coach. The app does not replace a coach or a doctor.'),
    ] },
  },
  ru: {
    terms: { title: 'Условия использования — черновик', sections: [
      s('status', 'Статус документа', 'Это черновик только для ознакомления. Он не утверждён, не имеет юридической силы и даты вступления в силу: [[дата вступления — определяет оператор]].'),
      s('operator', 'Кто управляет сервисом', 'Лиад проводит закрытое бета-тестирование для своих игроков. [[уточнить полные данные оператора]]. Контакт: личное сообщение Лиаду по привычному для семьи каналу связи с тренером.'),
      s('accounts', 'Аккаунт', 'Регистрация — по почте и паролю либо через Google или Lovable. Храни пароль в тайне и не передавай аккаунт другим.', 'Минимальный возраст для самостоятельного аккаунта: [[определяют оператор и юрист]]. Для несовершеннолетних разрешения даёт только родитель или опекун, проверенный и связанный с ребёнком тренерами команды.'),
      s('approval', 'Подтверждение аккаунта', 'Новый аккаунт ждёт подтверждения владельцем клуба. До этого данные команды не показываются. Подтверждение аккаунта отделено от принятия условий и от согласий родителей.'),
      s('conduct', 'Поведение', 'Пользуйся сервисом уважительно. Нельзя загружать оскорбительный контент, выдавать себя за другого и пытаться получить чужие данные. Личных сообщений между взрослым и несовершеннолетним в сервисе нет.'),
      s('guidance', 'Границы спортивных рекомендаций', 'Упражнения, планы и объяснения — общая информация о тренировках. Это не медицинская консультация и не замена тренеру на площадке или специалисту.', 'Если что-то болит или кажется небезопасным — остановись и скажи тренеру или родителю. Часть материалов ещё ждёт профессиональной проверки и помечена.'),
      s('media', 'Фото и видео', 'Съёмка и загрузка фрагментов с игроками зависят от отдельного согласия на каждую цель. Отказ от съёмки или публикации не мешает тренироваться и пользоваться остальным сервисом.'),
      s('ai', 'AI-помощник для тренеров', 'Уполномоченные тренеры могут получать от AI-модели предложения по планированию. Их проверяет человек; AI ничего не сохраняет, не утверждает и не публикует.'),
      s('ending', 'Прекращение использования', 'Закрыть аккаунт можно в личном сообщении Лиаду. Оператор может приостановить аккаунт за нарушение условий: [[порядок и условия — на юридическую проверку]].'),
      s('changes', 'Изменения и ответственность', 'Изменение условий появится как новая версия, которую нужно принять заново. Объём ответственности оператора: [[формулирует юрист]]. Документ не отменяет прав, данных законом.'),
    ] },
    privacy: { title: 'Уведомление о конфиденциальности — черновик', sections: [
      s('status', 'Статус документа', 'Это черновик только для ознакомления, не утверждён и не имеет силы. Правовое основание каждого использования: [[определяет юрист]].'),
      s('operator', 'Кто отвечает за данные', 'Лиад проводит закрытое бета-тестирование для своих игроков. [[уточнить полные данные оператора]]. Контакт по вопросам конфиденциальности: личное сообщение Лиаду по привычному для семьи каналу связи с тренером.'),
      s('collected', 'Какие данные собираются', 'Аккаунт: почта, способ входа, язык и оформление, статус подтверждения.', 'Команда: имя игрока, возрастная группа (несовершеннолетний/взрослый) и класс, если указан, тренировки и посещаемость, сообщения команды.', 'Прогресс: оценки, цели и задания, записанные тренерами; личный дневник, силовые тренировки и привычки — только для самого пользователя.', 'Родители: подтверждённая связь родителя с ребёнком и история согласий по целям.', 'Видео: загруженные личные фрагменты. Дата рождения, фото профиля и вес тела не собираются.'),
      s('why', 'Зачем они собираются', 'Чтобы вести тренировки и посещаемость, показывать игроку опубликованный для него прогресс, дать родителю видеть и подтверждать то, что касается ребёнка, и ограничивать доступ только разрешённым.'),
      s('recipients', 'Кто получает данные', 'Тренеры команды видят состав, посещаемость и оценки. Игрок видит только опубликованное для него. Связанный родитель видит только опубликованное о ребёнке.', 'Поставщики, найденные в коде: Lovable Cloud (база данных, вход и хранение файлов) и хостинг сайта; Google — при входе через Google и при загрузке шрифта сайта с серверов Google; AI-шлюз Lovable и поставщик модели — только когда тренеры пользуются AI-помощником.', 'Данные о посещениях, которые хостинг записывает на опубликованном сайте, и полный список поставщиков с местоположением: [[проверяет оператор]]. Данные не продаются.'),
      s('storage', 'Где и как хранятся', 'Данные хранятся у облачного поставщика. Расположение серверов: [[проверить]]. Доступ ограничен ролью и командой и проверяется на сервере.', 'На устройстве хранятся только нечувствительные настройки: язык, оформление и отметка о показе тура.'),
      s('retention', 'Сколько хранятся', 'Сроки хранения для каждого вида данных: [[определяет оператор]]. История согласий и изменений хранится, чтобы можно было показать, что и когда было подтверждено.'),
      s('choices', 'Твой выбор и его последствия', 'Чтобы пользоваться сервисом, нужно прочитать условия и это уведомление. Это не согласие на необязательные цели.', 'Согласия родителей даются по каждой цели отдельно: участие, использование данных, внутренняя съёмка и публикация. Съёмка и публикация необязательны. Отказ от них не влияет на участие, посещаемость и отслеживание прогресса.'),
      s('media', 'Видео и фото', 'Фрагменты хранятся в закрытом хранилище и доступны только по краткосрочной ссылке тем, кому разрешено. Для фрагмента с несовершеннолетним нужно действующее согласие проверенного родителя на соответствующую цель.'),
      s('ai', 'Использование AI', 'AI-помощник доступен только тренерам. Какие именно поля отправляются модели: [[сверить с кодом до запуска]]. Автоматических решений об игроке не принимается.'),
      s('children', 'Дети и подростки', 'Возраст не определяется только по собственному заявлению, по команде или по наличию ссылки. Подтвердить использование для конкретной цели может только вошедший в систему родитель или опекун, проверенный и связанный именно с этим ребёнком.', 'Как проверяются возраст и опекунство: [[определяют оператор и юрист]].'),
      s('rights', 'Твои права и как обратиться', 'Можно попросить показать данные, исправить их, получить копию, удалить и отозвать согласие. Родитель может обратиться от имени связанного ребёнка.', 'Сейчас в приложении нет кнопки для таких запросов. Отправь личное сообщение Лиаду по привычному для семьи каналу связи с тренером. Срок ответа: [[определяет оператор]]. Отозвать согласие родителя уже можно на экране родителей.'),
      s('changes', 'Изменения', 'Изменение уведомления появится как новая версия. Текущая версия черновика указана вверху экрана.'),
    ] },
    kids: { title: 'Коротко для игроков — черновик', sections: [
      s('what', 'Что такое NEXT TOUCH', 'Место, где видно, когда следующая тренировка, над чем работать и как идут дела.'),
      s('who', 'Кто что видит', 'Тренеры твоей команды видят твоё имя, был ли ты на тренировке и что они тебе написали. Родитель видит то, что о тебе опубликовано. Другие игроки твой прогресс не видят.'),
      s('private', 'Что только твоё', 'Личный дневник и привычки остаются твоими, пока ты сам не решишь поделиться.'),
      s('media', 'Съёмка', 'Тебя снимают или показывают публично, только если родитель согласился. Если нет — ты тренируешься как обычно.'),
      s('ask', 'Если что-то непонятно или неприятно', 'Скажи тренеру или родителю. Всегда можно спросить, что о тебе хранится.'),
      s('safe', 'Береги себя', 'Если на тренировке больно или небезопасно — остановись и скажи тренеру. Приложение не заменяет тренера или врача.'),
    ] },
  },
};
