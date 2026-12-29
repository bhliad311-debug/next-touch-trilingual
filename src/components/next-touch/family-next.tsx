import {club} from './club';
import { useRef, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { acceptChildDocuments, acceptNotices, acknowledgeExplanation, getChildDocuments } from '@/lib/next-touch/invite.functions';
import { LegalText } from './legal-view';
import { useAuth } from './auth-provider';
import { guardianNext, type AccessStatus, type Actor, type Blocker } from '@/lib/next-touch/family-access-model';
import type { Purpose, PurposeState } from '@/lib/next-touch/legal-model';
import { useLocale } from './locale-provider';

/** Wording for "who acts next" across the entry screen, the Owner center and the guardian panel. Liad is the contact person. */
export const familyCopy = {
  he: {
    next: { you: 'הצעד הבא אצלך: לקרוא ולאשר את תנאי השימוש ואת הודעת הפרטיות. עד אז הבקשה לא עוברת לליעד.', guardian: 'עכשיו תור ההורה. אחרי שליעד מאמת את הקשר, נכנסים בחשבון ההורה לאזור ההורים, מאשרים את מסמכי הילד ובוחרים אם לאשר השתתפות ושימוש במידע. שתיהן נדרשות לכניסה. חסרה הזמנה נפרדת להורה? פונים לליעד בפרטי.', owner: 'הצעד הבא אצל ליעד: הוא מאמת מי ביקש ומחליט. אין מה לעשות כרגע.' },
    termsTitle: 'אישור תנאים ופרטיות', termsTick: 'קראתי ואישרתי את תנאי השימוש', privacyTick: 'קראתי ואישרתי את הודעת הפרטיות', read: 'קריאת הנוסח המלא', accept: 'אישור', sending: 'שומר…', accepted: 'האישור נרשם.', notReady: 'האישור עדיין לא זמין: הנוסח הסופי לא אושר. דבר לא נרשם.', failed: 'האישור לא נשמר. נסו שוב.',
    guardianDecide: 'הצעד הבא אצלך: נדרשת החלטה על {list}. בלי "כן" לשתי הרשאות החובה, חשבון הילד או הילדה נשאר סגור.', guardianOwner: 'שתי הרשאות החובה ניתנו. הצעד הבא אצל ליעד: פתיחת חשבון הילד או הילדה.', optional: 'צילום פנימי ופרסום הם רשות. סירוב לא חוסם דבר, ואפשר לשנות בכל עת.', purpose: { participation: 'השתתפות', data: 'שימוש במידע', internal_filming: 'צילום פנימי', publication: 'פרסום' },
    blockers: { terms: 'התנאים והפרטיות עוד לא אושרו בחשבון הזה', athlete_binding: 'ההזמנה לא מקושרת לרשומה פעילה בסגל הקבוצה', guardian_link: 'אין הורה מאומת שמקושר לרשומה בסגל', guardian_terms: 'אין אישור של ההורה המקושר לנוסח העדכני', permission_participation: 'עוד לא ניתנה הרשאת השתתפות מההורה', permission_data: 'עוד לא ניתנה הרשאת שימוש במידע מההורה', minor_adult_role: 'לחשבון יש הרשאת שחקן בוגר, והיא לא מתאימה לגיל מתחת ל־18', eligibility: 'ליעד עוד לא אימת את טווח הגיל (10–17 או 18 ומעלה)', guardian_documents: 'עוד אין אישור של ההורה למסמכי הילד או הילדה', guardian_conflict: 'שני הורים החליטו אחרת. נדרשת בדיקה של ליעד', child_acknowledgement: 'עוד אין אישור קריאה של ההסבר הקצר מהילד או מהילדה' },
    who: { you: 'ממתין לצד המבקש', guardian: 'ממתין להורה', owner: 'ממתין להחלטה שלך' }, unknown: 'לא ניתן לקרוא מה חסר. האישור חסום עד שהמצב ידוע.', clear: 'כל התנאים מתקיימים.',
  },
  en: {
    next: { you: 'Your step: read and accept the terms of use and the privacy notice. Until then the request does not reach Liad.', guardian: 'Next, a parent needs a separate invitation from Liad. Once Liad verifies the link, the parent opens the family section in their own account to review the child’s documents and choose permissions. Access requires acceptance of the documents and permission for participation and data use.', owner: 'Liad’s step: he checks who asked and decides. There is nothing for you to do right now.' },
    termsTitle: 'Terms and privacy', termsTick: 'I have read and accept the terms of use', privacyTick: 'I have read and accept the privacy notice', read: 'Read the full wording', accept: 'Accept', sending: 'Saving…', accepted: 'Your acceptance was recorded.', notReady: 'Acceptance is not available yet: the final wording has not been approved. Nothing was recorded.', failed: 'Not saved. Try again.',
    guardianDecide: 'Your step: a decision is needed on {list}. Without a “yes” to both required permissions the child’s account stays closed.', guardianOwner: 'Both required permissions are given. Liad’s step: opening the child’s account.', optional: 'Internal filming and publication are optional. Refusing blocks nothing and can be changed at any time.', purpose: { participation: 'participation', data: 'use of data', internal_filming: 'internal filming', publication: 'publication' },
    blockers: { terms: 'The account holder has not accepted the terms and privacy notice', athlete_binding: 'The invitation is not tied to an active athlete on the team roster', guardian_link: 'No verified parent is linked to the athlete', guardian_terms: 'The linked parent has not accepted the current wording', permission_participation: 'The parent has not given the participation permission', permission_data: 'The parent has not given the data permission', minor_adult_role: 'The account holds the adult-player role, which does not fit a minor', eligibility: 'Liad has not yet verified the athlete’s age band (10–17, or 18 and over)', guardian_documents: 'The parent has not accepted the child’s documents on the child’s behalf', guardian_conflict: 'Two parents decided differently. Liad needs to review', child_acknowledgement: 'The child has not confirmed reading the short explanation' },
    who: { you: 'Waiting for the applicant', guardian: 'Waiting for a parent', owner: 'Waiting for your decision' }, unknown: 'What is missing could not be read. Approval stays blocked until it is known.', clear: 'Every condition is met.',
  },
  ru: {
    next: { you: 'Ваш шаг: прочитать и принять условия использования и уведомление о конфиденциальности. До этого заявка не попадает к Лиаду.', guardian: 'Родителю нужно отдельное приглашение от Лиада. После подтверждения связи с ребёнком откройте раздел для родителей в своём родительском аккаунте. Для доступа нужно принять документы ребёнка и разрешить участие и использование данных.', owner: 'Шаг Лиада: он проверяет, кто отправил заявку, и принимает решение. Сейчас от вас ничего не требуется.' },
    termsTitle: 'Условия и конфиденциальность', termsTick: 'Я прочитал(а) и принимаю условия использования', privacyTick: 'Я прочитал(а) и принимаю уведомление о конфиденциальности', read: 'Читать полный текст', accept: 'Принять', sending: 'Сохранение…', accepted: 'Согласие записано.', notReady: 'Принятие пока недоступно: окончательный текст не утверждён. Ничего не записано.', failed: 'Не сохранено. Повторите.',
    guardianDecide: 'Ваш шаг: нужно решение по пунктам: {list}. Без «да» по обоим обязательным разрешениям аккаунт ребёнка остаётся закрытым.', guardianOwner: 'Оба обязательных разрешения даны. Шаг Лиада: открыть аккаунт ребёнка.', optional: 'Внутренняя съёмка и публикация необязательны. Отказ ничего не блокирует, решение можно изменить в любой момент.', purpose: { participation: 'участие', data: 'использование данных', internal_filming: 'внутренняя съёмка', publication: 'публикация' },
    blockers: { terms: 'Владелец аккаунта ещё не принял условия и уведомление о конфиденциальности', athlete_binding: 'Приглашение не связано с действующим игроком из состава команды', guardian_link: 'К игроку не привязан проверенный родитель', guardian_terms: 'Привязанный родитель не принял актуальный текст', permission_participation: 'Родитель ещё не дал разрешение на участие', permission_data: 'Родитель ещё не дал разрешение на использование данных', minor_adult_role: 'У аккаунта роль взрослого игрока, она не подходит несовершеннолетнему', eligibility: 'Лиад ещё не проверил возрастную группу игрока (10–17 или 18 и старше)', guardian_documents: 'Родитель ещё не принял документы ребёнка от его имени', guardian_conflict: 'Двое родителей решили по-разному. Нужна проверка Лиада', child_acknowledgement: 'Ребёнок ещё не подтвердил, что прочитал короткое объяснение' },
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
    <h4 className="font-extrabold">{club[locale].parent}</h4>
    <p className="font-semibold">{g.next === 'decide' ? c.guardianDecide.replace('{list}', g.missing.map(p => c.purpose[p]).join(', ')) : c.guardianOwner}</p>
    <p className="text-muted-foreground">{c.optional}</p>
  </div>;
}

/** Wording added in build 02B: the child's own step, the guardian's step for a named child, and a closed account. */
export const stepCopy = {
  he: { ackTitle: 'הסבר קצר בשבילך', ackTick: 'קראתי את ההסבר והבנתי אותו', ackHint: 'זה לא אישור של תנאים. את התנאים מאשרים ההורים שלך בשבילך.', ack: 'קראתי', docsTitle: 'מסמכי הילד או הילדה', docsFor: 'אישור בשם {name}', docsTerms: 'קראתי ואישרתי את תנאי השימוש בשם הילד או הילדה', docsPrivacy: 'קראתי ואישרתי את הודעת הפרטיות בשם הילד או הילדה', docsDone: 'אישרת את מסמכי הילד או הילדה בנוסח העדכני.', docsConflict: 'הורה מקושר נוסף חזר בו מהאישור. ליעד צריך לבדוק.', docsUnavailable: 'אישור מסמכי הילד או הילדה עדיין לא זמין.', childAck: 'התקבל אישור קריאה של ההסבר הקצר מהילד או מהילדה.', childNoAck: 'עוד אין אישור קריאה של ההסבר הקצר מהילד או מהילדה. זה צעד של הילד או הילדה, מהחשבון האישי.',
    blockedTitle: 'הגישה סגורה כרגע', reason: { terms: 'פורסם נוסח חדש של התנאים או של הודעת הפרטיות. כדי להמשיך צריך לקרוא ולאשר אותו.', acknowledge: 'יש הסבר קצר חדש. כדי להמשיך צריך לקרוא אותו ולאשר.', guardian: 'הצעד הבא אצל ההורה שלך: חסר אישור או הרשאה שרק הורה מקושר יכול לתת. אין מה לעשות מהחשבון הזה.', review: 'הצעד הבא אצל ליעד: נדרשת בדיקה שלו לפני שהגישה נפתחת מחדש.', unknown: 'לא הצלחנו לקרוא את מצב הגישה. עד שהמצב ידוע, הגישה נשארת סגורה.' },
    contact: 'לבירור: ליעד. פרטי הקשר נמצאים במסך התנאים והפרטיות.', contactLink: 'תנאים, פרטיות ופרטי קשר', recheck: 'בדיקה מחדש' },
  en: { ackTitle: 'A short explanation for you', ackTick: 'I read the explanation and understood it', ackHint: 'This is not accepting terms. Your parent accepts the terms for you.', ack: 'I read it', docsTitle: 'The child’s documents', docsFor: 'Accepting on behalf of {name}', docsTerms: 'I have read and accept the terms of use on the child’s behalf', docsPrivacy: 'I have read and accept the privacy notice on the child’s behalf', docsDone: 'You accepted the child’s documents in their current wording.', docsConflict: 'Another linked parent withdrew their acceptance. Liad needs to review.', docsUnavailable: 'Accepting the child’s documents is not available yet.', childAck: 'The child confirmed reading the short explanation.', childNoAck: 'The child has not yet confirmed reading the short explanation. That is the child’s step, in their own account.',
    blockedTitle: 'Access is closed for now', reason: { terms: 'A new version of the terms or the privacy notice was published. Read and accept it to continue.', acknowledge: 'There is a new short explanation. Read and confirm it to continue.', guardian: 'Your parent’s step: an acceptance or a permission is missing that only a linked parent can give. There is nothing to do from this account.', review: 'Liad’s step: he needs to review before access opens again.', unknown: 'The access status could not be read. Until it is known, access stays closed.' },
    contact: 'Questions: Liad. Contact details are on the terms and privacy screen.', contactLink: 'Terms, privacy and contact', recheck: 'Check again' },
  ru: { ackTitle: 'Короткое объяснение для тебя', ackTick: 'Я прочитал(а) объяснение и понял(а) его', ackHint: 'Это не принятие условий. Условия за тебя принимает родитель.', ack: 'Прочитано', docsTitle: 'Документы ребёнка', docsFor: 'Принятие от имени: {name}', docsTerms: 'Я прочитал(а) и принимаю условия использования от имени ребёнка', docsPrivacy: 'Я прочитал(а) и принимаю уведомление о конфиденциальности от имени ребёнка', docsDone: 'Вы приняли документы ребёнка в актуальной редакции.', docsConflict: 'Другой привязанный родитель отозвал своё согласие. Нужна проверка Лиада.', docsUnavailable: 'Принятие документов ребёнка пока недоступно.', childAck: 'Ребёнок подтвердил, что прочитал короткое объяснение.', childNoAck: 'Ребёнок ещё не подтвердил, что прочитал короткое объяснение. Это шаг ребёнка, в его аккаунте.',
    blockedTitle: 'Доступ сейчас закрыт', reason: { terms: 'Опубликована новая редакция условий или уведомления о конфиденциальности. Чтобы продолжить, прочитайте и примите её.', acknowledge: 'Появилось новое короткое объяснение. Чтобы продолжить, прочитай и подтверди его.', guardian: 'Шаг твоего родителя: не хватает согласия или разрешения, которое может дать только привязанный родитель. В этом аккаунте делать ничего не нужно.', review: 'Шаг Лиада: нужна его проверка, прежде чем доступ откроется снова.', unknown: 'Не удалось прочитать состояние доступа. Пока оно неизвестно, доступ закрыт.' },
    contact: 'Вопросы: Лиад. Контакты — на экране условий и конфиденциальности.', contactLink: 'Условия, конфиденциальность и контакты', recheck: 'Проверить снова' },
} as const;

/** The child's own step: the short explanation in full, one unticked box, one button. Only the server records it. */
export function ChildAckStep({ onDone }: { onDone: () => void }) {
  const { locale } = useLocale(); const c = stepCopy[locale]; const f = familyCopy[locale]; const send = useServerFn(acknowledgeExplanation);
  const [tick, setTick] = useState(false); const [busy, setBusy] = useState(false); const guard = useRef(false); const [note, setNote] = useState<'accepted' | 'notReady' | 'failed' | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault(); if (!tick || guard.current) return; guard.current = true; setBusy(true); setNote(null);
    try { const r = await send({ data: { understood: true, locale } }); setNote(r.ok ? 'accepted' : r.reason); if (r.ok) onDone(); } catch { setNote('failed'); } finally { guard.current = false; setBusy(false); }
  }
  return <form className="mt-4 grid max-w-md gap-3 rounded-2xl bg-white/10 p-4" onSubmit={e => void submit(e)} aria-label={c.ackTitle} data-testid="ack-step">
    <h2 className="font-bold">{c.ackTitle}</h2><div className="legal-kids text-sm leading-relaxed"><LegalText doc="kids" level={3} /></div>
    <label className="flex min-h-11 items-start gap-3 leading-relaxed"><input type="checkbox" className="mt-1 size-6 shrink-0" checked={tick} onChange={e => setTick(e.target.checked)} /><span>{c.ackTick}</span></label>
    <p className="text-sm opacity-80">{c.ackHint}</p>
    <button type="submit" className="inline-flex min-h-12 items-center justify-center justify-self-start rounded-full bg-[#e3ff46] px-6 py-3 font-bold text-[#071331] disabled:opacity-60" disabled={busy || !tick}>{busy ? f.sending : c.ack}</button>
    {note && <p role={note === 'accepted' ? 'status' : 'alert'} className="leading-relaxed">{f[note]}</p>}
  </form>;
}

/** A linked guardian's step for one named child: both child documents, two separate unticked boxes. Separate from the per-purpose decisions. */
export function ChildDocumentsStep({ athleteId, name }: { athleteId: string; name: string }) {
  const { locale } = useLocale(); const c = stepCopy[locale]; const f = familyCopy[locale]; const { user } = useAuth(); const client = useQueryClient();
  const load = useServerFn(getChildDocuments); const send = useServerFn(acceptChildDocuments);
  const q = useQuery({ queryKey: ['child-documents', user?.id, athleteId], enabled: Boolean(user), queryFn: () => load({ data: { athleteId } }), gcTime: 0 });
  const [terms, setTerms] = useState(false); const [privacy, setPrivacy] = useState(false); const [busy, setBusy] = useState(false); const guard = useRef(false); const [note, setNote] = useState<'notReady' | 'failed' | null>(null);
  if (!q.data || q.data.state === 'unavailable') return q.data ? <p className="text-sm text-muted-foreground" data-testid="child-docs" data-state="unavailable">{c.docsUnavailable}</p> : null;
  async function submit(e: FormEvent) {
    e.preventDefault(); if (!terms || !privacy || guard.current) return; guard.current = true; setBusy(true); setNote(null);
    try { const r = await send({ data: { athleteId, terms: true, privacy: true, locale } }); if (!r.ok) setNote(r.reason); await client.invalidateQueries({ queryKey: ['child-documents'] }); } catch { setNote('failed'); } finally { guard.current = false; setBusy(false); }
  }
  const box = 'flex min-h-11 items-start gap-3 text-sm leading-relaxed';
  return <section className="notice grid gap-2" aria-label={c.docsTitle} data-testid="child-docs" data-state={q.data.state}>
    <h4 className="font-semibold">{c.docsTitle} · <bdi>{c.docsFor.replace('{name}', name)}</bdi></h4>
    {q.data.state === 'current' ? <p role="status" className="text-sm">{c.docsDone}</p> : <form className="grid gap-2" onSubmit={e => void submit(e)}>
      {q.data.state === 'conflict' && <p role="alert" className="text-sm">{c.docsConflict}</p>}
      <label className={box}><input type="checkbox" className="mt-1 size-6 shrink-0" checked={terms} onChange={e => setTerms(e.target.checked)} /><span>{c.docsTerms}</span></label>
      <label className={box}><input type="checkbox" className="mt-1 size-6 shrink-0" checked={privacy} onChange={e => setPrivacy(e.target.checked)} /><span>{c.docsPrivacy}</span></label>
      <Link className="inline-flex min-h-11 items-center justify-self-start text-sm underline underline-offset-4" to="/legal">{f.read}</Link>
      <button type="submit" className="sheet-action justify-self-start disabled:opacity-60" disabled={busy || !terms || !privacy}>{busy ? f.sending : f.accept}</button>
      {note && <p role="alert" className="text-sm">{f[note]}</p>}</form>}
    <p className="text-sm text-muted-foreground" data-testid="child-ack-state">{q.data.acknowledged ? c.childAck : c.childNoAck}</p>
  </section>;
}

/** An approved account the rule has closed: the reason this viewer may know, the next step, the contact and sign-out. No one else's details. */
export function AccessBlocked({ status, onRecheck, onSignOut, busy }: { status: Extract<AccessStatus, { open: false }>; onRecheck: () => void; onSignOut: () => void; busy: boolean }) {
  const { locale, t } = useLocale(); const c = stepCopy[locale];
  return <div data-testid="access-blocked" data-reason={status.reason} data-next={status.next}>
    <h1 role="status" className="my-5 text-3xl font-bold">{c.blockedTitle}</h1>
    <p className="max-w-md leading-relaxed">{c.reason[status.reason]}</p>
    {status.reason === 'terms' && <NoticesStep onAccepted={onRecheck} />}
    {status.reason === 'acknowledge' && <ChildAckStep onDone={onRecheck} />}
    <p className="mt-4 max-w-md text-sm text-blue-100">{c.contact}</p>
    <div className="mt-4 flex flex-wrap items-center gap-5">
      <button type="button" className="inline-flex min-h-12 items-center justify-center rounded-full bg-[#e3ff46] px-6 py-3 font-bold text-[#071331] disabled:opacity-60" disabled={busy} onClick={onRecheck}>{c.recheck}</button>
      <Link className="inline-flex min-h-12 items-center underline underline-offset-4" to="/legal">{c.contactLink}</Link>
      <button type="button" className="min-h-12 py-3" onClick={onSignOut}>{t('signOut')}</button>
    </div>
  </div>;
}
