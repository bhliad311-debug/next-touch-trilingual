import {entryText,recipientEmail} from '@/lib/next-touch/private-entry';
import {INVITES_BACKEND_READY} from '@/lib/next-touch/invite-readiness';
import {activationBlockers, LEGAL_STATUS} from '@/lib/next-touch/legal-model';
import {contact,coachMail} from '@/lib/next-touch/owner-directory';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect } from 'react';
import { parseReturn, type ReturnKey } from '@/lib/next-touch/return-path';
import { useState, type FormEvent } from 'react';
import { Mail, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/components/next-touch/auth-provider';
import { AccountSummary } from '@/components/next-touch/account-summary';
import { useLocale } from '@/components/next-touch/locale-provider';
import { pageHead } from '@/lib/next-touch/metadata';
import { authErrorKey, validateCredentials } from '@/lib/next-touch/auth-validation';
import type { TranslationKey } from '@/lib/next-touch/locales';
export const Route = createFileRoute('/auth')({ validateSearch: (search: Record<string, unknown>): { from?: ReturnKey; login?: true } => { const from = parseReturn(search['from']); return { ...(from ? { from } : {}), ...(search['login'] === true ? { login: true as const } : {}) }; }, head: () => pageHead('חשבון', 'כניסה ל־NEXT TOUCH בהזמנה אישית בלבד.'), component: Auth });
function Auth() {
 const { t, locale } = useLocale(); const { user, ready } = useAuth();
 const { from } = Route.useSearch(); const navigate = Route.useNavigate();
 // After sign-in, return to the destination the person came from. Only fixed in-app destinations are possible.
 useEffect(() => {
  if (!ready || !user || !from) return;
  if (from === 'today') void navigate({ to: '/', replace: true });
  else if (from === 'ai') void navigate({ to: '/training', search: { mode: 'ai' }, replace: true });
  else if (from === 'training') void navigate({ to: '/training', search: { mode: 'court' }, replace: true });
  else if (from === 'progress') void navigate({ to: '/progress', search: { goal: false }, replace: true });
  else void navigate({ to: from === 'team' ? '/team' : from === 'more' ? '/more' : from === 'habits' ? '/habits' : '/clips', replace: true });
 }, [ready, user, from, navigate]);
 const [mode,setMode]=useState<'signIn'|'resetPassword'>('signIn');
 const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
 const [visible, setVisible] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState<TranslationKey | null>(null); const [message, setMessage] = useState<TranslationKey | null>(null);
 const [linkSent,mark]=useState(false);
 async function google(){
   if (busy || !LEGAL_STATUS.signupEnforcedByProvider) return;
   setBusy(true);setError(null);mark(false);setMessage(null);
   try{
     const {lovable}=await import('@/integrations/lovable');
     const result=await lovable.auth.signInWithOAuth('google',{redirect_uri:window.location.origin});
     if(result.error)setError('authFailed');
   } catch {setError('authFailed')} finally {setBusy(false)}
 }
 async function link(){
   if(busy)return;
   const address=recipientEmail.safeParse(email);
   setError(null);setMessage(null);mark(false);
   if(!address.success){setError('invalidEmail');return}
   setBusy(true);
   try{
     const {error}=await supabase.auth.signInWithOtp({email:address.data,options:{shouldCreateUser:false}});
     if(error && error.status!==400 && error.status!==422)setError('authFailed');else mark(true);
   }catch{setError('authFailed')}finally{setBusy(false)}
 }
 function switchMode(next: typeof mode) { mark(false);setMode(next); setError(null); setMessage(null); setPassword(''); }
 async function submit(event: FormEvent) {
  event.preventDefault(); setError(null); setMessage(null);
  const invalid = validateCredentials(email, mode === 'resetPassword' ? '12345678' : password);
  if (invalid) { setError(invalid); return; }
  setBusy(true);
  try {
   if (mode === 'signIn') {
    const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (result.error) setError(authErrorKey(result.error.code));
   } else {
    const result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    if (result.error) setError(authErrorKey(result.error.code)); else setMessage('resetSent');
   }
  } catch { setError('authFailed'); } finally { setBusy(false); }
 }
 return <div className="auth-layout"><div className="auth-heading"><p className="eyebrow" dir="ltr">NEXT TOUCH / ACCOUNT</p><h1>{user ? t('account') : t('accountTitle')}</h1><p>{t('authIntro')}</p></div>{!ready ? <p>{t('loading')}</p> : user ? <AccountSummary /> : <>
  <p className="auth-help">{contact[locale][1]} <a className="underline" href={coachMail(locale)}>{contact[locale][0]}</a></p>
  {mode==='signIn' && LEGAL_STATUS.signupEnforcedByProvider && <Button className="google-auth my-3 min-h-12 w-full" variant="outline" type="button" disabled={busy} onClick={()=>void google()}>{t('google')}</Button>}
  <form className="auth-form" onSubmit={submit} noValidate><label htmlFor="email">{t('email')}</label><Input id="email" disabled={busy} type="email" autoComplete="email" dir="ltr" value={email} onChange={event => {mark(false);setEmail(event.target.value)}} required />
   {mode !== 'resetPassword' && <><label htmlFor="password">{t('password')}</label><div className="password-field"><Input id="password" type={visible ? 'text' : 'password'} dir="ltr" autoComplete={'current-password'} value={password} onChange={event => setPassword(event.target.value)} required /><Button variant="ghost" size="icon" aria-label={t('password')} aria-pressed={visible} onClick={() => setVisible(!visible)} type="button">{visible ? <EyeOff /> : <Eye />}</Button></div></>}
   {error && <p role="alert" className="auth-error">{t(error)}</p>}{message && <p role="status" className="auth-feedback">{t(message)}</p>}
   <Button disabled={busy} type="submit">{busy ? t('working') : t(mode)}{mode === 'resetPassword' ? <Mail /> : <ArrowRight />}</Button>
  </form>
  {mode==='signIn' && <div className="mt-3 grid gap-2">
    {INVITES_BACKEND_READY && !activationBlockers().length && <p className="auth-help">{entryText[locale][11]}</p>}
    <Button type="button" variant="outline" className="h-auto min-h-11 whitespace-normal" disabled={busy||linkSent} onClick={()=>void link()}>{entryText[locale][9]}</Button>
    {linkSent&&<p role="status">{entryText[locale][10]}</p>}
  </div>}
  <Button variant="link" disabled={busy} onClick={() => switchMode(mode === 'resetPassword' ? 'signIn' : 'resetPassword')}>{t(mode === 'resetPassword' ? 'signIn' : 'forgotPassword')}</Button>
 </>}</div>;
}