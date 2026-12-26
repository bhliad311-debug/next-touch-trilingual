// Fictional opponents seen from our end line. Points in the far half, net at y=90.
export const targets = [
  [15, 15],
  [45, 15],
  [75, 15],
  [15, 75],
  [45, 75],
  [75, 75],
] as const;
export const plays = [
  { from: 12, open: 0, block: [32, 44] },
  { from: 12, open: 5, block: [12, 24] },
  { from: 78, open: 2, block: [52, 40] },
  { from: 45, open: 1, block: [22, 68] },
  { from: 78, open: 3, block: [68, 80] },
  { from: 45, open: 4, block: [18, 72] },
] as const;
export function readCourt(day: number) {
  // Anchor to Sunday. Day zero was a Thursday.
  return { first: day % plays.length, week: Math.floor((day + 4) / 7) % 4 };
}
export const playText = {
  he: {
    title: "קוראים את המגרש",
    sub: "שישה מהלכים · איפה השטח הפנוי?",
    net: "רשת",
    hint: "הכדור אצלנו למטה. העיגולים הם שחקני הגנה, הפסים הם חסימה. בוחרים את היעד הפנוי במגרש היריב.",
    zones: ["קו שמאל עמוק", "אמצע עמוק", "קו ימין עמוק", "שמאל קצר", "אמצע קצר", "ימין קצר"],
    why: [
      "החסימה זזה פנימה. הקו השמאלי פתוח מאחור.",
      "החסימה סוגרת קו. האלכסון הקצר פנוי מאחוריה.",
      "החסימה נמשכה למרכז. יש מקום לאורך הקו הימני.",
      "שתי החסימות רחוקות זו מזו. מאחוריהן נפתח שטח בעומק האמצע.",
      "הקו הימני סגור. בצד שמאל ההגנה עומדת עמוק ומשאירה שטח קצר.",
      "ההגנה נסוגה. הנחה קצרה בין החוסמים יכולה להפתיע.",
    ],
    yes: "מצאת את הפער!",
    no: "כאן מחכה שחקן הגנה.",
    next: "למהלך הבא",
    again: "לנסות שוב",
    summary: "סיכום הסיבוב",
    badge: "עין של מוסר",
    note: "תרגול דוגמה בלבד. התוצאה נשארת במסך הזה.",
    mission: "משימת השבוע",
    team: "ביחד באימון",
    me: "היעד שלי",
    weeks: [
      [
        "לפני כל אחת מחמש קבלות, לזהות מי מכסה את התפר.",
        "בזוגות, מסכמים לפני כל הגשה מי לוקח כדור בין שניכם. סופרים חמש קריאות ברורות.",
      ],
      [
        "לפני שלוש התקפות, לחפש איפה עומדת ההגנה האחורית.",
        "בזוגות, אחד בוחר יעד פנוי והשני מתאר מה ראה. מתחלפים אחרי שלושה כדורים.",
      ],
      [
        "לזהות מי יגיש אחרי מעבר ההגשה בשלושה סבבים.",
        "לפני סיבוב, כל השישייה מצביעה על המגיש הבא. בודקים יחד מול הלוח.",
      ],
      [
        "לפני שלושה כדורים חופשיים, לקרוא בקול מי מקבל.",
        "מנסים לבנות שלוש התקפות בשלוש נגיעות. מתחילים בכדור קל ומשנים תפקידים.",
      ],
    ],
  },
  en: {
    title: "Read the court",
    sub: "Six plays · Find the gap",
    net: "Net",
    hint: "Our ball is at the bottom. Circles defend and bars block. Pick the open target on the other side.",
    zones: ["Deep left", "Deep middle", "Deep right", "Short left", "Short middle", "Short right"],
    why: [
      "The block drifted inside. The left line is open deep.",
      "The block covers the line. The short cross-court target is free.",
      "The block moved inside. The right line is open.",
      "The blockers split. Find the space deep down the middle.",
      "The right line is closed. The left defender is deep, leaving room short.",
      "The defence dropped back. A tip between the blockers could surprise them.",
    ],
    yes: "You found the gap!",
    no: "A defender is waiting there.",
    next: "Next play",
    again: "Play again",
    summary: "Round recap",
    badge: "Setter’s eye",
    note: "Practice only. Your score stays on this screen.",
    mission: "This week’s mission",
    team: "Together at practice",
    me: "My focus",
    weeks: [
      [
        "Before five serves, identify who covers the seam.",
        "In pairs, agree who takes the ball between you. Count five clear calls.",
      ],
      [
        "Locate the back row before three attacks.",
        "One partner picks a free target, the other describes the defence. Switch after three balls.",
      ],
      [
        "Predict the next server on three side-outs.",
        "Before rotating, all six point to the next server. Check on the board together.",
      ],
      [
        "Call who takes the first touch on three free balls.",
        "Build three attacks using three contacts each. Start with an easy ball and swap roles.",
      ],
    ],
  },
  ru: {
    title: "Читаем площадку",
    sub: "Шесть розыгрышей · Найди свободное место",
    net: "Сетка",
    hint: "Наш мяч внизу. Кружки — защитники, полоски — блок. Выбери свободную цель на стороне соперника.",
    zones: [
      "Слева далеко",
      "По центру далеко",
      "Справа далеко",
      "Слева близко",
      "По центру близко",
      "Справа близко",
    ],
    why: [
      "Блок сместился к центру. Слева свободно по линии в глубину.",
      "Блок закрывает линию. Можно сыграть по короткой диагонали.",
      "Блок сместился к центру. Справа открыта линия.",
      "Блокирующие разошлись. В глубине по центру свободно.",
      "Справа линия закрыта. Слева защитник стоит далеко, можно сыграть коротко.",
      "Защита отошла назад. Можно сделать скидку между блокирующими.",
    ],
    yes: "Свободное место найдено!",
    no: "Там уже есть защитник.",
    next: "Дальше",
    again: "Ещё раз",
    summary: "Итог раунда",
    badge: "Взгляд связующего",
    note: "Тренировочный пример. Счёт остаётся только на этом экране.",
    mission: "Задание недели",
    team: "Вместе на тренировке",
    me: "Моя цель",
    weeks: [
      [
        "Перед пятью подачами определи, кто отвечает за стык.",
        "В паре договоритесь, кто берёт мяч между вами. Посчитайте пять чётких подсказок.",
      ],
      [
        "Перед тремя атаками найди игроков задней линии.",
        "Один выбирает свободную цель, другой описывает защиту. Поменяйтесь после трёх мячей.",
      ],
      [
        "При трёх переходах подачи назови следующего подающего.",
        "Перед переходом вся шестёрка показывает на следующего подающего. Сверьтесь со схемой.",
      ],
      [
        "На трёх лёгких мячах вслух скажи, кто принимает.",
        "Проведите три атаки в три касания. Начните с простого мяча и меняйтесь ролями.",
      ],
    ],
  },
} as const;
