import { pastedCode } from '@/lib/next-touch/invite-handoff';
import {contact,coachMail} from '@/lib/next-touch/owner-directory';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useRef, useState, type FormEvent } from 'react';
import { claimInvitation } from '@/lib/next-touch/invite.functions';
import { formatCode, normalizeCode, type ClaimResult, type EntryInvite } from '@/lib/next-touch/invite-model';
import { useLocale } from './locale-provider';

export const inviteCopy = {
  he: { open: 'יש לי קוד הזמנה', title: 'קוד הזמנה', explain: 'הקוד מקשר את הבקשה שלך לקבוצה. הוא לא פותח את האפליקציה: ליעד מאשר כל בקשה בנפרד, אחרי שהוא מוודא מי ביקש.', contact: 'ההצטרפות בהזמנה אישית מליעד. הזנת קודים עדיין סגורה. אפשר לפנות במייל עם הורה. אם כבר קיבלת קוד, יש לשמור אותו פרטי.', notReady: 'החשבון שלך ממתין. הזנת קודים עדיין סגורה. אין צורך להירשם שוב או לשלוח את הקוד במייל.', signIn: 'קוד מתקבל רק מחשבון מחובר. נכנסים לחשבון, ואז חוזרים לכאן ומזינים את הקוד.', signInLink: 'כניסה לחשבון', label: 'הקוד שקיבלת', paste: 'הדבקה', submit: 'שליחת הקוד', sending: 'שולח…', back: 'חזרה', received: 'הקוד התקבל. הגישה תיפתח רק באישור ליעד. אם אין עדכון, אפשר לבדוק שוב את מצב הבקשה.', invalid: 'הקוד לא התקבל. ייתכן שהוא שגוי, שפג תוקפו או שכבר נעשה בו שימוש. כדאי לבדוק אותו מול ליעד.', tooMany: 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד רבע שעה.', unavailable: 'אי אפשר לשלוח קוד מהחשבון הזה כרגע.', failed: 'השליחה נכשלה ודבר לא נשמר. נסו שוב.', pasteFailed: 'ההדבקה לא זמינה בדפדפן הזה. אפשר להקליד את הקוד.', waiting: 'קוד ההזמנה התקבל' },
  en: { open: 'I have an invitation code', title: 'Invitation code', explain: 'The code connects your request to a team. It does not open the app: Liad approves each request separately, after checking who asked.', contact: 'Joining requires a personal invitation from Liad. Code entry is paused. Email Liad with a parent if you need help. Keep any code private.', notReady: 'Your account is pending. Code entry is paused. No need to register again or email your code.', signIn: 'A code is accepted only from a signed-in account. Sign in, then come back here and enter the code.', signInLink: 'Sign in', label: 'The code you received', paste: 'Paste', submit: 'Send code', sending: 'Sending…', back: 'Back', received: 'Code received. Access requires Liad’s approval. If nothing changes, check the request again.', invalid: 'The code was not accepted. It may be wrong, expired or already used. Check it with Liad.', tooMany: 'Too many attempts. Try again in fifteen minutes.', unavailable: 'A code cannot be sent from this account right now.', failed: 'Sending failed and nothing was saved. Try again.', pasteFailed: 'Paste is not available in this browser. You can type the code.', waiting: 'Invitation code accepted' },
  ru: { open: 'У меня есть код приглашения', title: 'Код приглашения', explain: 'Код связывает вашу заявку с командой. Он не открывает приложение: Лиад одобряет каждую заявку отдельно, проверив, кто её отправил.', contact: 'Для участия нужно личное приглашение от Лиада. Ввод кодов пока закрыт. Вместе с родителем напишите Лиаду. Никому не передавайте код.', notReady: 'Аккаунт ожидает подтверждения. Ввод кодов пока закрыт. Не регистрируйтесь повторно и не отправляйте код по почте.', signIn: 'Код принимается только из аккаунта, в который выполнен вход. Войдите, затем вернитесь сюда и введите код.', signInLink: 'Войти', label: 'Полученный код', paste: 'Вставить', submit: 'Отправить код', sending: 'Отправка…', back: 'Назад', received: 'Код принят. Доступ откроется после одобрения Лиада. Если ничего не меняется, проверьте статус ещё раз.', invalid: 'Код не принят. Возможно, он неверный, просрочен или уже использован. Уточните его у Лиада.', tooMany: 'Слишком много попыток. Повторите через пятнадцать минут.', unavailable: 'С этого аккаунта сейчас нельзя отправить код.', failed: 'Не удалось отправить, ничего не сохранено. Повторите.', pasteFailed: 'Вставка недоступна в этом браузере. Код можно ввести вручную.', waiting: 'Код приглашения принят' },
} as const;

/**
 * The "I have an invitation code" screen inside the entry gate. The code lives in this component's memory only: it is
 * never put in the address, a query key or browser storage, and it is cleared as soon as it is accepted.
 */
export function InviteEntry({ mode, onBack, onReceived }: { mode: Exclude<EntryInvite, 'none'>; onBack: () => void; onReceived: () => void }) {
  const { locale } = useLocale(); const c = inviteCopy[locale]; const send = useServerFn(claimInvitation);
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const guard = useRef(false);
  const [result, setResult] = useState<ClaimResult | null>(null); const [pasteFailed, setPasteFailed] = useState(false);
  const ready = normalizeCode(code) !== null;
  function insert(raw: string) {
    const parsed = pastedCode(raw);
    setCode(parsed ?? ''); setPasteFailed(!parsed); setResult(null);
  }
  async function paste() { setPasteFailed(false); try { const text = await navigator.clipboard.readText(); insert(text); } catch { setPasteFailed(true); } }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (!ready || guard.current) return; guard.current = true; setBusy(true); setResult(null);
    try { const r = await send({ data: { code } }); setResult(r); if (r.ok) { setCode(''); onReceived(); } } catch { setResult({ ok: false, reason: 'failed' }); } finally { guard.current = false; setBusy(false); }
  }
  const paused = mode==='contact'||mode==='notReady';
  const heading = {he:'הצטרפות לבטא',en:'Joining the beta',ru:'Участие в бета-тесте'};
  const button = 'inline-flex min-h-12 items-center justify-center rounded-full px-6 py-3 font-bold';
  return <div className="my-5 grid max-w-md gap-4" data-testid="invite-entry">
    <h1 className="text-3xl font-bold">{paused?heading[locale]:c.title}</h1>
    {!paused && <p className="leading-relaxed">{c.explain}</p>}
    {mode === 'contact' && <p className="leading-relaxed text-blue-100">{c.contact}</p>}
    {mode === 'notReady' && <p className="leading-relaxed text-blue-100">{c.notReady}</p>}
    {paused && <div className="grid gap-2">
      <a className={`${button} bg-[#e3ff46] text-[#071331]`} href={coachMail(locale)}>{contact[locale][0]}</a>
      {mode==='contact' && <Link className={`${button} bg-white/10`} to="/auth" search={{login:true,from:'today'}}>{c.signInLink}</Link>}
    </div>}
    {mode === 'signIn' && <><p className="leading-relaxed text-blue-100">{c.signIn}</p><Link className={`${button} justify-self-start bg-[#e3ff46] text-[#071331]`} to="/auth" search={{ login: true, from: 'today' }}>{c.signInLink}</Link></>}
    {mode === 'form' && !result?.ok && <p className="text-sm text-blue-100">{{he:'אפשר להדביק גם את כל ההודעה הפרטית מליעד.',en:'You can paste the entire private message from Liad.',ru:'Можно вставить личное сообщение от Лиада целиком.'}[locale]}</p>}
    {mode === 'form' && (result?.ok ? <p role="status" className="rounded-2xl bg-white/10 p-4 font-semibold leading-relaxed">{c.received}</p> : <form className="grid gap-3" onSubmit={e => void submit(e)} noValidate>
      <label htmlFor="invite-code" className="font-semibold">{c.label}</label>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <input id="invite-code" dir="ltr" lang="en" inputMode="text" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={24} placeholder="XXXX-XXXX-XXXX"
          className="min-h-12 min-w-0 rounded-xl border border-white/40 bg-white px-3 text-center font-mono text-lg tracking-[0.12em] text-[#071331] placeholder:text-slate-400"
          onPaste={e => { e.preventDefault(); insert(e.clipboardData.getData('text/plain')); }}
          value={code} onChange={e => { setPasteFailed(false); setCode(formatCode(e.target.value)); setResult(null); }} aria-describedby="invite-feedback" />
        <button type="button" className={`${button} border border-white/50 px-4`} disabled={busy} onClick={() => void paste()}>{c.paste}</button>
      </div>
      <div id="invite-feedback" className="grid gap-1">
        {result && !result.ok && <p role="alert" className="rounded-xl bg-white/10 p-3 leading-relaxed">{c[result.reason]}</p>}
        {pasteFailed && <p role="status" className="text-sm text-blue-100">{c.pasteFailed}</p>}
      </div>
      <button type="submit" className={`${button} bg-[#e3ff46] text-[#071331] disabled:opacity-60`} disabled={busy || !ready}>{busy ? c.sending : c.submit}</button>
    </form>)}
    <button type="button" className={`${button} justify-self-start border border-white/50`} onClick={onBack}>{result?.ok ? {he:'בדיקת מצב הבקשה',en:'Check request status',ru:'Проверить статус заявки'}[locale] : c.back}</button>
  </div>;
}
