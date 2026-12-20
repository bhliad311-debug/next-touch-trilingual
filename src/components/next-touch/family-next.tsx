import { useRef, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { acceptNotices } from '@/lib/next-touch/invite.functions';
import { guardianNext, type Actor, type Blocker } from '@/lib/next-touch/family-access-model';
import type { Purpose, PurposeState } from '@/lib/next-touch/legal-model';
import { useLocale } from './locale-provider';

/** Wording for "who acts next" across the entry screen, the Owner center and the guardian panel. Liad is the contact person. */
export const familyCopy = {
  he: {
    next: { you: 'הצעד הבא אצלך: לקרוא ולאשר את תנאי השימוש ואת הודעת הפרטיות. עד אז הבקשה לא עוברת לליעד.', guardian: 'הצעד הבא אצל ההורה: ההורה צריך להיות מקושר ולתת שתי הרשאות חובה, השתתפות ושימוש במידע. עד אז החשבון נשאר סגור.', owner: 'הצעד הבא אצל ליעד: הוא מאמת מי ביקש ומחליט. אין מה לעשות כרגע.' },
    termsTitle: 'אישור תנאים ופרטיות', termsTick: 'קראתי ואני מאשר/ת את תנאי השימוש', privacyTick: 'קראתי ואני מאשר/ת את הודעת הפרטיות', read: 'קריאת הנוסח המלא', accept: 'אישור', sending: 'שומר…', accepted: 'האישור נרשם.', notReady: 'האישור עדיין לא זמין: הנוסח הסופי לא אושר. דבר לא נרשם.', failed: 'האישור לא נשמר. נסו שוב.',
    guardianDecide: 'הצעד הבא אצלך: נדרשת החלטה על {list}. בלי "כן" לשתי הרשאות החובה, החשבון של הילד/ה נשאר סגור.', guardianOwner: 'שתי הרשאות החובה ניתנו. הצעד הבא אצל ליעד: פתיחת החשבון של הילד/ה.', optional: 'צילום פנימי ופרסום הם רשות. סירוב לא חוסם דבר, ואפשר לשנות בכל עת.', purpose: { participation: 'השתתפות', data: 'שימוש במידע', internal_filming: 'צילום פנימי', publication: 'פרסום' },
    blockers: { terms: 'בעל/ת החשבון עוד לא אישר/ה תנאים ופרטיות', athlete_binding: 'ההזמנה לא מקושרת לשחקן/ית פעיל/ה בסגל הקבוצה', guardian_link: 'אין הורה מאומת ומקושר לשחקן/ית', guardian_terms: 'ההורה המקושר לא אישר/ה את הנוסח העדכני', permission_participation: 'ההורה עוד לא נתן/ה הרשאת השתתפות', permission_data: 'ההורה עוד לא נתן/ה הרשאת שימוש במידע', minor_adult_role: 'לחשבון יש הרשאת שחקן בוגר, והיא לא מתאימה לקטין/ה' },
    who: { you: 'ממתין למבקש/ת', guardian: 'ממתין להורה', owner: 'ממתין להחלטה שלך' }, unknown: 'לא ניתן לקרוא מה חסר. האישור חסום עד שהמצב ידוע.', clear: 'כל התנאים מתקיימים.',
  },
  en: {
    next: { you: 'Your step: read and accept the terms of use and the privacy notice. Until then the request does not reach Liad.', guardian: 'A parent’s step: a parent has to be linked and give the two required permissions, participation and use of data. Until then the account stays closed.', owner: 'Liad’s step: he checks who asked and decides. There is nothing for you to do right now.' },
    termsTitle: 'Terms and privacy', termsTick: 'I have read and accept the terms of use', privacyTick: 'I have read and accept the privacy notice', read: 'Read the full wording', accept: 'Accept', sending: 'Saving…', accepted: 'Your acceptance was recorded.', notReady: 'Acceptance is not available yet: the final wording has not been approved. Nothing was recorded.', failed: 'Not saved. Try again.',
    guardianDecide: 'Your step: a decision is needed on {list}. Without a “yes” to both required permissions the child’s account stays closed.', guardianOwner: 'Both required permissions are given. Liad’s step: opening the child’s account.', optional: 'Internal filming and publication are optional. Refusing blocks nothing and can be changed at any time.', purpose: { participation: 'participation', data: 'use of data', internal_filming: 'internal filming', publication: 'publication' },
    blockers: { terms: 'The account holder has not accepted the terms and privacy notice', athlete_binding: 'The invitation is not tied to an active athlete on the team roster', guardian_link: 'No verified parent is linked to the athlete', guardian_terms: 'The linked parent has not accepted the current wording', permission_participation: 'The parent has not given the participation permission', permission_data: 'The parent has not given the data permission', minor_adult_role: 'The account holds the adult-player role, which does not fit a minor' },
    who: { you: 'Waiting for the applicant', guardian: 'Waiting for a parent', owner: 'Waiting for your decision' }, unknown: 'What is missing could not be read. Approval stays blocked until it is known.', clear: 'Every condition is met.',
  },
  ru: {
    next: { you: 'Ваш шаг: прочитать и принять условия использования и уведомление о конфиденциальности. До этого заявка не попадает к Лиаду.', guardian: 'Шаг родителя: родитель должен быть привязан и дать два обязательных разрешения — на участие и на использование данных. До этого аккаунт закрыт.', owner: 'Шаг Лиада: он проверяет, кто отправил заявку, и принимает решение. Сейчас от вас ничего не требуется.' },
    termsTitle: 'Условия и конфиденциальность', termsTick: 'Я прочитал(а) и принимаю условия использования', privacyTick: 'Я прочитал(а) и принимаю уведомление о конфиденциальности', read: 'Читать полный текст', accept: 'Принять', sending: 'Сохранение…', accepted: 'Согласие записано.', notReady: 'Принятие пока недоступно: окончательный текст не утверждён. Ничего не записано.', failed: 'Не сохранено. Повторите.',
    guardianDecide: 'Ваш шаг: нужно решение по пунктам: {list}. Без «да» по обоим обязательным разрешениям аккаунт ребёнка остаётся закрытым.', guardianOwner: 'Оба обязательных разрешения даны. Шаг Лиада: открыть аккаунт ребёнка.', optional: 'Внутренняя съёмка и публикация необязательны. Отказ ничего не блокирует, решение можно изменить в любой момент.', purpose: { participation: 'участие', data: 'использование данных', internal_filming: 'внутренняя съёмка', publication: 'публикация' },
    blockers: { terms: 'Владелец аккаунта ещё не принял условия и уведомление о конфиденциальности', athlete_binding: 'Приглашение не связано с действующим игроком из состава команды', guardian_link: 'К игроку не привязан проверенный родитель', guardian_terms: 'Привязанный родитель не принял актуальный текст', permission_participation: 'Родитель ещё не дал разрешение на участие', permission_data: 'Родитель ещё не дал разрешение на использование данных', minor_adult_role: 'У аккаунта роль взрослого игрока, она не подходит несовершеннолетнему' },
    who: { you: 'Ждём заявителя', guardian: 'Ждём родителя', owner: 'Ждёт вашего решения' }, unknown: 'Не удалось прочитать, чего не хватает. Одобрение закрыто, пока это неизвестно.', clear: 'Все условия выполнены.',
  },
} as const satisfies Record<string, { next: Record<Actor, string>; blockers: Record<Blocker, string>; purpose: Record<Purpose, string>; [k: string]: unknown }>;

/**
 * The waiting applicant's own step: two separate boxes, never pre-ticked, each beside a link to the full wording.
 * Ticks stay in this component; only the server writes a receipt, and it refuses while the wording is a draft.
 */
export function NoticesStep({ onAccepted }: { onAccepted: () => void }) {
  const { locale } = useLocale(); const c = familyCopy[locale]; const send = useServerFn(acceptNotices);
  const [terms, setTerms] = useState(false); const [privacy, setPrivacy] = useState(false); const [busy, setBusy] = useState(false); const guard = useRef(false); const [note, setNote] = useState<'accepted' | 'notReady' | 'failed' | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (!terms || !privacy || guard.current) return; guard.current = true; setBusy(true); setNote(null);
    try { const r = await send({ data: { terms: true, privacy: true, locale } }); setNote(r.ok ? 'accepted' : r.reason); if (r.ok) onAccepted(); } catch { setNote('failed'); } finally { guard.current = false; setBusy(false); }
  }
  const box = 'flex min-h-11 items-start gap-3 leading-relaxed';
  return <form className="mt-4 grid max-w-md gap-3 rounded-2xl bg-white/10 p-4" onSubmit={e => void submit(e)} aria-label={c.termsTitle} data-testid="notices-step">
    <h2 className="font-bold">{c.termsTitle}</h2>
    <label className={box}><input type="checkbox" className="mt-1 size-6 shrink-0" checked={terms} onChange={e => setTerms(e.target.checked)} /><span>{c.termsTick}</span></label>
    <label className={box}><input type="checkbox" className="mt-1 size-6 shrink-0" checked={privacy} onChange={e => setPrivacy(e.target.checked)} /><span>{c.privacyTick}</span></label>
    <Link className="inline-flex min-h-11 items-center justify-self-start underline underline-offset-4" to="/legal">{c.read}</Link>
    <button type="submit" className="inline-flex min-h-12 items-center justify-center justify-self-start rounded-full bg-[#e3ff46] px-6 py-3 font-bold text-[#071331] disabled:opacity-60" disabled={busy || !terms || !privacy}>{busy ? c.sending : c.accept}</button>
    {note && <p role={note === 'accepted' ? 'status' : 'alert'} className="leading-relaxed">{c[note]}</p>}
  </form>;
}

/** One line for a linked guardian, above the per-purpose decisions of one child: who acts next and what is optional. */
export function GuardianNext({ states }: { states: Partial<Record<Purpose, PurposeState>> }) {
  const { locale } = useLocale(); const c = familyCopy[locale]; const g = guardianNext(states);
  return <div className="notice grid gap-1 text-sm" role="status" data-testid="guardian-next" data-next={g.next}>
    <p className="font-semibold">{g.next === 'decide' ? c.guardianDecide.replace('{list}', g.missing.map(p => c.purpose[p]).join(', ')) : c.guardianOwner}</p>
    <p className="text-muted-foreground">{c.optional}</p>
  </div>;
}
