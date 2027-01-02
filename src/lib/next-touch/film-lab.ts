export type Point = { x: number; y: number };
export type Shape = { at: number; points: Point[] };
export function angle(points: Point[], ratio: number) {
  if (points.length !== 3 || !Number.isFinite(ratio) || ratio <= 0) return null;
  const [a, b, c] = points as [Point, Point, Point];
  const x = (a.x - b.x) * ratio,
    y = a.y - b.y,
    u = (c.x - b.x) * ratio,
    v = c.y - b.y;
  if (Math.min(Math.hypot(x, y), Math.hypot(u, v)) < 0.005) return null;
  return Math.round((Math.atan2(Math.abs(x * v - y * u), x * u + y * v) * 180) / Math.PI);
}
export const clamp = (n: number, max = 1) => Math.max(0, Math.min(n, max));
export const timeLabel = (s: number) => {
  const n = Math.max(0, Math.round(s * 1000));
  return (
    Math.floor(n / 60000) +
    ":" +
    String(Math.floor(n / 1000) % 60).padStart(2, "0") +
    "." +
    String(n % 1000).padStart(3, "0")
  );
};
type Candidate = {
  id: string;
  context: string;
  team_id: string | null;
  status: string;
  deleted_at: string | null;
};
export function canCompare(a: Candidate, b: Candidate) {
  if (
    a.id === b.id ||
    a.status !== "available" ||
    b.status !== "available" ||
    a.deleted_at ||
    b.deleted_at ||
    a.context !== b.context
  )
    return false;
  return a.context === "team"
    ? !!a.team_id && a.team_id === b.team_id
    : a.context === "adult_private";
}
export const labWords = {
  he: {
    name: "מעבדת וידאו",
    demo: "הדגמה • שני מסלולי כדור",
    try: "לנסות עם סרטוני הדגמה",
    close: "סגירת ההדגמה",
    hint: "עוצרים ברגע המגע, מסמנים את הכיוון ומשווים לביצוע שני.",
    choose: "השוואה עם סרטון נוסף",
    solo: "סרטון אחד",
    none: "להשוואה נדרש סרטון זמין נוסף באותה קבוצה או בספרייה האישית.",
    together: "ניגון יחד",
    stop: "עצירה יחד",
    sync: "עוצרים כל סרטון בנקודת ההתחלה הרצויה ואז מפעילים יחד.",
    play: "ניגון",
    pause: "עצירה",
    prev: "צעד אחורה",
    next: "צעד קדימה",
    seek: "מיקום בסרטון",
    rate: "מהירות",
    step: "צעד זמן משוער לפי קצב הצילום",
    line: "קו",
    angle: "זווית",
    undo: "ביטול",
    points: "יש לסמן שתי נקודות על התמונה.",
    vertex: "יש לסמן שלוש נקודות. השנייה היא קודקוד הזווית.",
    temp: "הסימונים זמניים ונראים בעצירה. הזוויות נמדדות על גבי התמונה בלבד.",
    marks: "חזרה לסימון",
    wait: "הסרטון בטעינה…",
    error: "לא ניתן לנגן את הסרטון. כדאי לבדוק את הגישה ואת תמיכת הדפדפן.",
    bad: "יש לבחור נקודות שונות.",
    open: "פתיחת המעבדה",
    done: "סגירת המעבדה",
    no: "ההדגמה כוללת איור בתנועה בלבד.",
    keys: "אפשר להזיז את הסמן בחצים ולסמן במקש Enter.",
  },
  en: {
    name: "Video lab",
    demo: "Demo • Two ball paths",
    try: "Try the demo clips",
    close: "Close demo",
    hint: "Pause at contact, mark the direction and compare a second attempt.",
    choose: "Compare with another clip",
    solo: "Single clip",
    none: "Comparison needs another available clip from the same team or personal library.",
    together: "Play together",
    stop: "Pause both",
    sync: "Pause each clip at your chosen starting point, then play both.",
    play: "Play",
    pause: "Pause",
    prev: "Step back",
    next: "Step forward",
    seek: "Clip position",
    rate: "Speed",
    step: "Approximate time step by frame rate",
    line: "Line",
    angle: "Angle",
    undo: "Undo",
    points: "Select two points on the image.",
    vertex: "Select three points. The second is the vertex.",
    temp: "Marks are temporary and visible when paused. Angles are measured in the image plane only.",
    marks: "Jump to mark",
    wait: "Loading clip…",
    error: "Cannot play this clip. Check access and browser support.",
    bad: "Choose distinct points.",
    open: "Open video lab",
    done: "Close video lab",
    no: "This demo uses animated illustrations only.",
    keys: "Move with the arrow keys and press Enter to mark.",
  },
  ru: {
    name: "Видеолаборатория",
    demo: "Пример • Две траектории мяча",
    try: "Попробовать на примере",
    close: "Закрыть пример",
    hint: "Остановите видео в момент касания, отметьте направление и сравните две попытки.",
    choose: "Сравнить со вторым видео",
    solo: "Одно видео",
    none: "Для сравнения нужно ещё одно доступное видео той же команды или из личной библиотеки.",
    together: "Запустить вместе",
    stop: "Остановить оба",
    sync: "Выберите точку старта в каждом видео, затем запустите оба.",
    play: "Пуск",
    pause: "Пауза",
    prev: "Шаг назад",
    next: "Шаг вперёд",
    seek: "Позиция видео",
    rate: "Скорость",
    step: "Примерный шаг по частоте кадров",
    line: "Линия",
    angle: "Угол",
    undo: "Отменить",
    points: "Отметьте две точки на изображении.",
    vertex: "Выберите три точки. Вторая точка — вершина угла.",
    temp: "Метки видны на паузе до закрытия видео. Углы измеряются только на плоскости изображения.",
    marks: "К отметке",
    wait: "Загрузка видео…",
    error: "Видео недоступно. Проверьте права доступа и поддержку формата в браузере.",
    bad: "Выберите разные точки.",
    open: "Открыть видеолабораторию",
    done: "Закрыть видеолабораторию",
    no: "В примере используется только анимация.",
    keys: "Перемещайте курсор стрелками и отмечайте точки клавишей Enter.",
  },
};
