import type { releases } from "./releases";
import type { Locale } from "./locales";

type Version = (typeof releases)[number]["version"];
const note = (he: string, en: string, ru: string): Record<Locale, string> => ({ he, en, ru });
// Historical summaries stay independent of current guide copy and access-filtered links.
export const stories = {
  "4.2": note(
    "באקדמיה אפשר לחזור על חידון עם טעויות, להתקדם ליעד השבועי או לשאול שאלה. העוזר מוצא קטעים משיעורים מאושרים בשפה שבחרת, ישירות במכשיר.",
    "Review a missed quiz question, work toward the weekly goal or ask a question. The academy assistant finds passages from approved lessons in your language on your device.",
    "Повторите материал теста, двигайтесь к цели недели или задайте вопрос. Помощник академии ищет отрывки из одобренных уроков на вашем языке прямо на устройстве.",
  ),
  "4.1": note(
    "בוחרים תפקיד בלוח הטקטי ומשחקים עד 7 או 25. עוקבים אחרי הכדור, קוראים את החסימה ומקבלים החלטה. אחרי כל נקודה רואים מי מגיש ומתי הליברו מתחלף.",
    "Choose a role on the tactics board and play to 7 or 25. Follow the ball, read the block and decide. See who serves next and when the libero swaps.",
    "Выберите роль на доске и играйте до 7 или 25. Следите за мячом, читайте блок и принимайте решения. После розыгрыша видно, кто подаёт и когда меняется либеро.",
  ),
  "4.0": note(
    "עוצרים ברגע המגע, מסמנים קו או זווית ומשווים שני סרטונים מורשים. אפשר להתחיל בהדגמה עם שני מסלולי כדור. הסימונים זמניים.",
    "Pause at contact, draw a line or angle and compare two permitted clips. Try it first with two animated ball paths. Marks are temporary.",
    "Остановите видео в момент касания, отметьте линию или угол и сравните два доступных видео. Попробуйте на примере двух траекторий мяча. Метки временные.",
  ),
  "3.9": note(
    "במסך ״עוד״ אפשר להשוות את הגרסה הפתוחה לגרסת האתר. באימון חי, לפני סימון נוכחות קבוצתי נבדק מה כבר נשמר לכל שחקן.",
    "Compare your open app with the site version under More. During live practice, group attendance checks each player’s saved mark before writing.",
    "В разделе «Ещё» можно сравнить версии приложения и сайта. На тренировке при групповой отметке посещаемости сначала проверяем запись каждого игрока.",
  ),
  "3.8": note(
    "מסך הכניסה קל יותר. כשאין קליטה מופיעה הודעה, ובמסך ״עוד״ אפשר לבדוק אם האתר זמין. בניסיון חוזר לסמן נוכחות נבדק קודם מה כבר נשמר.",
    "Sign-in loads less code. An alert shows when you go offline. Check the site under More. Retrying an attendance mark checks what was saved first.",
    "Вход загружает меньше кода. При потере сети появится сообщение. Связь с сайтом можно проверить в разделе «Ещё». Перед повторной отправкой отметки посещаемости проверяем данные на сервере.",
  ),
  "3.7": note(
    "במסך ״היום״ בוחרים ילד או ילדה ורואים אימון קרוב, נוכחות, יעד ואישורים. במסך הכניסה יש הסבר נפרד להורה ולילד.",
    "Choose a child on Today to see the next practice, attendance, goal and permissions. Sign-in now has separate instructions for parents and children.",
    "Выберите ребёнка на экране «Сегодня», чтобы увидеть тренировку, посещаемость, цель и разрешения. На экране входа есть инструкции для родителей и детей.",
  ),
  "3.6": note(
    "צוות הקבוצה יכול לבדוק חמש מיומנויות לקבוצה או לשחקן לאורך עד חמישה משחקים, לראות כמה ניסיונות תועדו ולבחור דגש לאימון הבא. בהדגמה הנתונים מומצאים.",
    "Staff can review five skills for a team or player across up to five matches, check attempt counts and choose a practice focus. The demo uses fictional data.",
    "Тренеры могут оценить пять навыков команды или игрока за период до пяти матчей, проверить число попыток и выбрать задачу на тренировку. В демо данные вымышленные.",
  ),
  "3.5": note(
    "צוות הקבוצה יכול להשוות משחקים שהסתיימו לפי אזורי מגע, קבלה, יעילות התקפה ורוטציות בהגשה ובקבלה. בהדגמה אפשר להתנסות עם נתונים מומצאים.",
    "Staff can compare finished matches by contact zone, reception, attack efficiency and rotation on serve or receive. Try fictional data in the demo.",
    "Тренеры могут сравнить завершённые матчи по зонам касания, приёму, эффективности атаки и расстановкам на подаче и приёме. В демо доступны вымышленные данные.",
  ),
  "3.4.1": note(
    "שלב רביעי באקדמיה עם הסבר לכל בחירה וצילומים חדשים במדריך. לצוות נוספו סבב תחנות, תכנון לארבעה שבועות ומעקב יעדים.",
    "A fourth academy stage explains each pick. Explore new screenshots in the guide. Staff can rotate stations, review four weeks and follow team goals.",
    "На четвёртом этапе академии есть пояснения к ответам. В гиде новые снимки экранов. Тренерам доступны станции, обзор четырёх недель и контроль целей.",
  ),
  "3.4": note(
    "בלוח הקבוצה פותחים אימון חי, מסמנים נוכחות ועוברים בין קבוצות תצפית. התצפיות האישיות זמניות. אפשר לשמור סיכום קבוצתי ויעד שבועי לצוות.",
    "Open Live practice in the team calendar to record attendance and rotate groups. Observations are temporary. Save a group recap and a weekly goal for staff.",
    "В календаре команды отмечайте явку и наблюдайте за игроками по группам. Личные отметки временные. Для штаба можно сохранить итог группы и цель недели.",
  ),
  "3.3": note(
    "אפשר לסנן תרגילים לפי מטרה, ציוד וחלוקה, לראות כל מסלול בנפרד ולהוסיף תרגיל מגרש לטיוטת אימון.",
    "Filter by goal, equipment and grouping. Follow each route on the court and add a drill to a session draft.",
    "Выберите цель, инвентарь и группы. Просмотрите этапы на схеме и добавьте упражнение в черновик тренировки.",
  ),
  "3.2": note(
    "בוחרים מטרת אימון וחלוקת זמן. מפת הקבוצות מציגה במי להתמקד בכל חלון תצפית ועל מה להסתכל.",
    "Choose a goal and training mix. The court map shows which group to watch, when and what to look for.",
    "Выберите цель и баланс времени. Схема площадки подскажет, за какой группой наблюдать, когда и на что смотреть.",
  ),
  "3.1.6": note(
    "חמישה תפקידים, שלושה שלבים ומגרש אחד. בוחרים אזור, מקבלים משוב ומתרגלים מעבר מהגנה להתקפה.",
    "Five positions and three stages. Pick a zone, get feedback and work through a transition rally.",
    "Пять амплуа и три этапа. Выбирайте зоны, проверяйте решения и тренируйте переход от защиты к атаке.",
  ),
  "3.1.5": note(
    "מסך היום מציע פעולה לפי התפקיד. לשחקנים מחכה אתגר גם ביום בלי אימון או משימה.",
    "Today highlights one action for your role. Players can start a challenge on days without practice or tasks.",
    "Экран «Сегодня» подсказывает следующий шаг для вашей роли. В дни без тренировок и заданий игрокам доступна задача на площадке.",
  ),
  "3.1.4": note(
    "הסיור קיבל בחירת כלי לפי תפקיד. לכל עדכון נוספה המחשה.",
    "The tour added tool choices by role and every update gained a visual.",
    "В туре появился выбор инструментов по роли, а в истории — иллюстрации.",
  ),
  "3.1.3": note(
    "המדריך קיבל כרטיסי דוגמה, סינון לפי נושא ודפדוף.",
    "Explore introduced visual cards, topic filters and browsing.",
    "В справке появились карточки, фильтры по темам и просмотр примеров.",
  ),
  "3.1.2": note(
    "סרגל הפעולות הותאם לתפקיד שנבחר במסך היום.",
    "Navigation began adapting to the role selected on Today.",
    "Навигация стала учитывать роль на экране «Сегодня».",
  ),
  "3.1.1": note(
    "נוספה דרך מהירה לחזור להיסטוריה ותוקן הקישור למשחקי הקבוצה.",
    "Added a shortcut to history and corrected the team match link.",
    "Добавили быстрый доступ к истории и исправили ссылку на матчи команды.",
  ),
  "3.1": note(
    "נוספו סיכום תרגול שבועי ומגמות מנתוני משחקים.",
    "Added a weekly practice recap and match trends.",
    "Появились итоги недели и динамика показателей в матчах.",
  ),
  "3.0": note(
    "מרכז השחקן חיבר בין נתוני המשחק, משימות ותרגול.",
    "Player Hub connected match data, tasks and practice.",
    "Центр игрока объединил данные матчей, задания и практику.",
  ),
  "2.9": note(
    "היסטוריית התרגול הורחבה לשמונה שבועות.",
    "Practice history expanded to eight weeks.",
    "История практики расширилась до восьми недель.",
  ),
  "2.8": note(
    "נוספה תוכנית שבועית לפי מוקד מהמשחק.",
    "A weekly plan linked practice to a match focus.",
    "Появился недельный план на основе игровых задач.",
  ),
  "2.7": note(
    "פרופיל Player DNA ריכז חמש מיומנויות בגרף אחד.",
    "Player DNA brought five skills together in one chart.",
    "В Player DNA пять навыков объединили на одном графике.",
  ),
  "2.6": note(
    "נוספו עשרה מצבי החלטה בחמישה תפקידים.",
    "Added ten decisions across five positions.",
    "Добавили десять игровых ситуаций для пяти амплуа.",
  ),
  "2.5": note(
    "לוח המגרש קיבל הדמיה של שלוש נגיעות עד להתקפה.",
    "The board gained a three-touch rally simulation.",
    "На доске появилась симуляция атаки в три касания.",
  ),
  "2.4": note(
    "בלוח 5–1 נוספו מסלולי תנועה ואפשרות לבטל מהלך.",
    "The 5–1 board added movement paths and undo.",
    "На доске 5–1 появились траектории и отмена хода.",
  ),
  "2.3": note(
    "אתגר הקבלה הוסיף בחירת שחקן ויעד למסירה.",
    "Serve receive added a choice of receiver and pass target.",
    "В приёме подачи появился выбор игрока и цели передачи.",
  ),
  "2.2": note(
    "האתגר היומי התמקד בזיהוי שטח פנוי בהגנה.",
    "The daily challenge introduced finding gaps in defense.",
    "В ежедневном задании появился поиск свободной зоны в защите.",
  ),
  "2.1.4": note(
    "נוספה תצוגת הנקודות האחרונות ושופרו מסכי הספריות.",
    "Added a recent-points view and refreshed the libraries.",
    "Добавили последние очки и обновили библиотеки.",
  ),
  "2.1.3": note(
    "מסכי הגישה הבהירו מי צריך לבצע את הצעד הבא.",
    "Access screens clarified who needs to act next.",
    "На экранах доступа стало понятнее, от кого зависит следующий шаг.",
  ),
  "2.1.2": note(
    "שופר המעבר בין האימון, הלוח וההתקדמות.",
    "Updated navigation between training, calendar and progress.",
    "Упростили переход между тренировкой, календарём и прогрессом.",
  ),
  "2.1.1": note(
    "יומן ההרגלים והגדרות התצוגה קיבלו עיצוב חדש.",
    "Refreshed the habit log and display settings.",
    "Обновили дневник привычек и настройки экрана.",
  ),
  "2.1": note(
    "לתרגול לפי תפקיד נוסף משוב על בחירת אזור.",
    "Position practice added feedback on zone choice.",
    "Добавили обратную связь по выбору зоны.",
  ),
  "2.0": note(
    "נוסף תרגול החלטות לפי תפקיד במגרש.",
    "Introduced court decisions by position.",
    "Появились задания по игровым амплуа.",
  ),
  "1.9": note(
    "מוקד מהמשחק התחבר לתרגול אישי.",
    "A match focus became a starting point for practice.",
    "Игровая задача стала основой для личной практики.",
  ),
  "1.8": note(
    "נוספה השוואת אפשרויות התקפה מעמדות 2 ו־4.",
    "Added attack options from both wings of the front row.",
    "Добавили варианты атаки с обоих краёв передней линии.",
  ),
  "1.7": note(
    "המחשה חדשה הציגה מעבר מקבלה להתקפה.",
    "A new diagram followed the ball from reception to attack.",
    "На схеме показали путь мяча от приёма до атаки.",
  ),
  "1.6": note(
    "נוספו מדליות שבועיות ומפת מיומנויות.",
    "Added weekly medals and a skill map.",
    "Появились медали недели и карта навыков.",
  ),
  "1.5": note(
    "מטרות ותרגול יומי קיבלו מקום במסך היום.",
    "Goals and daily practice came to Today.",
    "Цели и ежедневные задания появились на экране «Сегодня».",
  ),
  "1.4": note(
    "נוספו דוגמאות למסכים עם נתוני תרגול.",
    "Added sample screens with practice data.",
    "Появились примеры экранов с учебными данными.",
  ),
  "1.3": note(
    "נוספו החלטות יומיות והישגים על משימות.",
    "Added daily decisions and mission achievements.",
    "Добавили ежедневные ситуации и достижения за задания.",
  ),
  "1.2": note(
    "נוסף מבט שבועי על משימות ותרגול.",
    "Introduced a weekly view of tasks and practice.",
    "Появился обзор заданий и практики на неделю.",
  ),
  "1.1": note(
    "נוספו עדכוני גרסה עם קישורים לכלים באפליקציה.",
    "Introduced release notes with links to tools.",
    "Появились заметки о версиях со ссылками на инструменты.",
  ),
  "1.0": note(
    "הבטא הסגורה ריכזה את הלוח, האימונים וההתקדמות.",
    "The closed beta brought together the calendar, training and progress.",
    "Закрытая бета объединила календарь, тренировки и прогресс.",
  ),
} satisfies Record<Version, Record<Locale, string>>;
