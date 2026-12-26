import { formatCode, normalizeCode, type InviteRole } from "./invite-model";
import type { Locale } from "./locales";

const instructions = {
  he: {
    new: "פותחים את ההזמנה שהגיעה למייל ונכנסים עם החשבון שהוזמן.",
    pending: "נכנסים ל־NEXT TOUCH עם החשבון שהוזמן.",
    enter: "לוחצים על ״יש לי קוד הזמנה״. אפשר להעתיק את כל ההודעה הזאת ולהדביק בשדה הקוד.",
    trainee:
      "אחרי השליחה ממשיכים לפי ההסבר במסך. מתחת לגיל 18 צריך גם הזמנה נפרדת להורה ואישור שלו.",
    parent:
      "את ההזמנה הזו ממלאים בחשבון ההורה. אחרי שליעד יאמת את הקשר ויאשר את החשבון, נכנסים לאזור ההורים ובוחרים הרשאות.",
    coach: "אחרי שליחת הקוד ממשיכים לפי ההסבר במסך וממתינים לאישור ליעד.",
    private: "הקוד אישי. אין להעביר אותו לאף אחד.",
  },
  en: {
    new: "Open the invitation in your email and sign in with the invited account.",
    pending: "Sign in to NEXT TOUCH with the invited account.",
    enter:
      "Tap “I have an invitation code”. You can paste this entire message into the code field.",
    trainee:
      "Follow the next step on the screen. Players under 18 also need a separate parent invitation and parental consent.",
    parent:
      "Use your own parent account. When Liad verifies the relationship and approves your account, open the parent section to choose permissions.",
    coach: "Follow the next step on the screen and wait for Liad’s approval.",
    private: "This is your personal code. Please do not forward it.",
  },
  ru: {
    new: "Откройте приглашение в электронной почте и войдите в приглашённый аккаунт.",
    pending: "Войдите в NEXT TOUCH с приглашённого аккаунта.",
    enter:
      "Нажмите «У меня есть код приглашения». В поле кода можно вставить это сообщение целиком.",
    trainee:
      "После отправки следуйте подсказке на экране. Игрокам до 18 лет нужны отдельное приглашение для родителя и его согласие.",
    parent:
      "Используйте свой родительский аккаунт. Когда Лиад проверит родство и одобрит аккаунт, откройте раздел для родителей и выберите разрешения.",
    coach: "Следуйте подсказке на экране и дождитесь одобрения Лиада.",
    private: "Это ваш личный код. Не пересылайте его другим.",
  },
} as const;

// The owner explicitly copies plain text to share privately, outside the email channel.
// Never put a code into a URL, OS share intent, analytics or browser storage.
export function privateInviteText(
  locale: Locale,
  issued: { role: InviteRole; delivery: "pending" | "new"; code: string },
) {
  const c = instructions[locale];
  return [
    "NEXT TOUCH 🏐",
    c[issued.delivery],
    c.enter,
    c[issued.role],
    c.private,
    formatCode(issued.code),
  ].join("\n");
}

// Recognise only a single, complete code or our plain message. Never guess from a paragraph.
export function pastedCode(raw: string) {
  if (raw.length > 2500) return null;
  if (normalizeCode(raw)) return formatCode(raw);
  const lines = raw
    .trim()
    .split(/\r?\n/)
    .map((t) => t.trim());
  if (lines[0] !== "NEXT TOUCH 🏐") return null;
  const codes = lines.filter((t) => normalizeCode(t));
  return codes.length === 1 && codes[0] && codes[0] === lines.at(-1) ? formatCode(codes[0]) : null;
}
