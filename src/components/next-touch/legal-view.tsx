import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { FileText, Lock, Smartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DRAFT_CONTACT, LEGAL_DOCS, LEGAL_DRAFTS, type LegalDoc } from '@/lib/next-touch/legal-drafts';
import { LEGAL_VERSION, activationBlockers } from '@/lib/next-touch/legal-model';
import { useLocale } from './locale-provider';

export const docLabel = { terms: 'legalDocTerms', privacy: 'legalDocPrivacy', kids: 'legalDocKids' } as const;
function DraftBadge() { const { t } = useLocale(); return <p className="legal-badge"><FileText aria-hidden />{t('legalDraft')} · {t('legalVersion')} <bdi dir="ltr">{LEGAL_VERSION}</bdi></p>; }
/** One draft document, read-only. It records nothing. */
export function LegalText({ doc, level = 2 }: { doc: LegalDoc; level?: 2 | 3 }) {
  const { locale } = useLocale(); const text = LEGAL_DRAFTS[locale][doc]; const H = level === 2 ? 'h2' : 'h3'; const Sub = level === 2 ? 'h3' : 'h4';
  return <article className="legal-text"><H>{text.title}</H>{text.sections.map(section => <section key={section.id}><Sub>{section.h}</Sub>{section.p.map((p, i) => <p key={i}>{p}</p>)}</section>)}</article>;
}
export function LegalPage({ doc, onDoc }: { doc: LegalDoc; onDoc: (doc: LegalDoc) => void }) {
  const { t } = useLocale();
  return <div className="legal"><DraftBadge /><p className="text-sm text-muted-foreground">{t('legalReview')}</p>
    <div className="legal-tabs" role="group" aria-label={t('legalTitle')}>{LEGAL_DOCS.map(d => <Button key={d} variant={doc === d ? 'default' : 'outline'} aria-pressed={doc === d} onClick={() => onDoc(d)}>{t(docLabel[d])}</Button>)}</div>
    <LegalText doc={doc} /><ReviewRequest /><ActivationStatus /></div>;
}
const reviewCopy = {
  he: { title: 'בקשת בדיקה או מחיקה של חשבון', text: 'הורה או בעל/ת חשבון יכולים לבקש מליעד לבדוק חשבון, לתקן מידע או למחוק אותו. כותבים לכתובת הזאת מתיבת הדוא"ל שלכם. האפליקציה לא שולחת דבר בשמכם, ואין כאן אישור שהבקשה התקבלה.', what: 'בהודעה אפשר לציין במה מדובר. אין צורך לשלוח מסמכים.', copy: 'העתקת הכתובת', copied: 'הכתובת הועתקה', failed: 'ההעתקה נכשלה. אפשר לסמן את הכתובת ולהעתיק ידנית.', open: 'פתיחת הודעת דוא"ל ריקה' },
  en: { title: 'Ask for an account to be reviewed or deleted', text: 'A parent or account holder can ask Liad to review an account, correct information or delete it. Write to this address from your own mailbox. The app sends nothing on your behalf, and nothing here confirms that a request was received.', what: 'Say in the message what it is about. There is no need to send documents.', copy: 'Copy the address', copied: 'Address copied', failed: 'Copy failed. Select the address and copy it manually.', open: 'Open an empty email' },
  ru: { title: 'Запрос на проверку или удаление аккаунта', text: 'Родитель или владелец аккаунта может попросить Лиада проверить аккаунт, исправить данные или удалить их. Напишите на этот адрес со своей почты. Приложение ничего не отправляет от вашего имени, и здесь нет подтверждения, что запрос получен.', what: 'В письме укажите, о чём идёт речь. Документы отправлять не нужно.', copy: 'Скопировать адрес', copied: 'Адрес скопирован', failed: 'Не удалось скопировать. Выделите адрес и скопируйте вручную.', open: 'Открыть пустое письмо' },
} as const;
/**
 * How a parent asks for review or deletion. It only shows the contact address: nothing is sent, nothing is recorded,
 * and the mail link carries no subject, body or any detail of a child or account.
 */
export function ReviewRequest() {
  const { locale } = useLocale(); const c = reviewCopy[locale]; const [note, setNote] = useState<'copied' | 'failed' | null>(null);
  async function copy() { try { await navigator.clipboard.writeText(DRAFT_CONTACT.email); setNote('copied'); } catch { setNote('failed'); } }
  return <section className="notice grid grid-cols-[minmax(0,1fr)] gap-2" aria-labelledby="review-request-title" data-testid="review-request"><h2 id="review-request-title" className="font-semibold">{c.title}</h2><p className="text-sm">{c.text}</p>
    <p><bdi dir="ltr" className="select-all break-all font-mono font-semibold">{DRAFT_CONTACT.email}</bdi></p><p className="text-sm text-muted-foreground">{c.what}</p>
    <div className="flex flex-wrap items-center gap-2"><Button variant="outline" className="min-h-11" onClick={() => void copy()}>{c.copy}</Button><Button asChild variant="ghost" className="min-h-11"><a href={`mailto:${DRAFT_CONTACT.email}`}>{c.open}</a></Button>{note && <span role={note === 'copied' ? 'status' : 'alert'} className="text-sm">{c[note]}</span>}</div></section>;
}
/** What still blocks consent-dependent activation. Static facts from source; nothing here can be switched on from a screen. */
export function ActivationStatus() {
  const { t } = useLocale(); const blockers = activationBlockers();
  return <section className="notice grid grid-cols-[minmax(0,1fr)] gap-2" aria-labelledby="activation-title"><h2 id="activation-title" className="font-semibold"><Lock className="inline size-4" aria-hidden /> {t('lgBlockers')}</h2><p className="text-sm">{t('lgLocked')}</p><ol className="grid list-decimal gap-1 ps-5 text-sm">{blockers.map(b => <li key={b}>{t(b)}</li>)}</ol><Button asChild variant="outline" className="h-auto min-h-11 max-w-full justify-self-start whitespace-normal"><Link to="/legal">{t('legalOpen')}</Link></Button></section>;
}
/**
 * Shown on the sign-up form before any field or provider button. The documents open in place, so the form is never left
 * and nothing is put in the address. Both boxes start unchecked and are separate from each other and from optional uses.
 */
export function SignupNotice({ ticks, onTicks, required, missing }: { ticks: { terms: boolean; privacy: boolean }; onTicks: (next: { terms: boolean; privacy: boolean }) => void; required: boolean; missing: boolean }) {
  const { t } = useLocale();
  return <fieldset className="legal-signup"><legend>{t('legalRead')}</legend><DraftBadge /><p className="text-sm text-muted-foreground">{t('legalReadHint')}</p>
    {LEGAL_DOCS.map(d => <details key={d}><summary>{t(docLabel[d])}</summary><LegalText doc={d} level={3} /></details>)}
    <label className="legal-tick"><input type="checkbox" checked={ticks.terms} onChange={event => onTicks({ ...ticks, terms: event.target.checked })} aria-required={required} /><span>{t('legalTickTerms')}</span></label>
    <label className="legal-tick"><input type="checkbox" checked={ticks.privacy} onChange={event => onTicks({ ...ticks, privacy: event.target.checked })} aria-required={required} /><span>{t('legalTickPrivacy')}</span></label>
    {!required && <p className="text-xs text-muted-foreground">{t('legalTickDraft')}</p>}
    {missing && <p role="alert" className="auth-error">{t('legalTickNeeded')}</p>}
    <p className="text-xs text-muted-foreground">{t('legalOptional')}</p></fieldset>;
}
type InstallEvent = Event & { prompt: () => Promise<unknown> };
/** Install help that states only what the platform does. The native prompt is offered only when the browser has actually made it available. */
export function InstallHelp() {
  const { t } = useLocale(); const [prompt, setPrompt] = useState<InstallEvent | null>(null); const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    const ready = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); }; const installed = () => setPrompt(null);
    setStandalone(typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
    window.addEventListener('beforeinstallprompt', ready); window.addEventListener('appinstalled', installed);
    return () => { window.removeEventListener('beforeinstallprompt', ready); window.removeEventListener('appinstalled', installed); };
  }, []);
  return <section className="appearance-block" aria-labelledby="install-title"><div><h2 id="install-title"><Smartphone className="inline size-4" aria-hidden /> {t('installTitle')}</h2><p>{t('installHint')}</p></div>
    {standalone ? <p role="status">{t('installOpened')}</p> : <><ul className="grid list-disc gap-1 ps-5 text-sm"><li>{t('installIos')}</li><li>{t('installAndroid')}</li></ul>
      {prompt && <Button className="min-h-11 justify-self-start" onClick={() => { void prompt.prompt().catch(() => undefined); setPrompt(null); }}>{t('installNow')}</Button>}</>}</section>;
}
