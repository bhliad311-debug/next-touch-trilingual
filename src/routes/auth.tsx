import { createFileRoute } from '@tanstack/react-router';
import { useEffect } from 'react';
import { parseReturn, type ReturnKey } from '@/lib/next-touch/return-path';
import { useState, type FormEvent } from 'react';
import { Mail, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
import { lovable } from '@/integrations/lovable';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/components/next-touch/auth-provider';
import { AccountSummary } from '@/components/next-touch/account-summary';
import { useLocale } from '@/components/next-touch/locale-provider';
import { pageHead } from '@/lib/next-touch/metadata';
import { authErrorKey, validateCredentials } from '@/lib/next-touch/auth-validation';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { SignupNotice } from '@/components/next-touch/legal-view';
import { activationBlockers, LEGAL_STATUS, signupGate } from '@/lib/next-touch/legal-model';
export const Route = createFileRoute('/auth')({ validateSearch: (search: Record<string, unknown>): { from?: ReturnKey; login?: true } => { const from = parseReturn(search['from']); return { ...(from ? { from } : {}), ...(search['login'] === true ? { login: true as const } : {}) }; }, head: () => pageHead('חשבון', 'הרשמה והתחברות ל־NEXT TOUCH; חשבונות חדשים ממתינים לאישור.'), component: Auth });
function GoogleMark() { return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>; }
function Auth() {
 const { t, locale, theme } = useLocale(); const { user, ready } = useAuth();
 const { from, login } = Route.useSearch(); const navigate = Route.useNavigate();
 // After sign-in, return to the destination the person came from. Only fixed in-app destinations are possible.
 useEffect(() => {
  if (!ready || !user || !from) return;
  if (from === 'today') void navigate({ to: '/', replace: true });
  else if (from === 'ai') void navigate({ to: '/training', search: { mode: 'ai' }, replace: true });
  else if (from === 'training') void navigate({ to: '/training', search: { mode: 'court' }, replace: true });
  else if (from === 'progress') void navigate({ to: '/progress', search: { goal: false }, replace: true });
  else void navigate({ to: from === 'team' ? '/team' : from === 'more' ? '/more' : from === 'habits' ? '/habits' : '/clips', replace: true });
 }, [ready, user, from, navigate]);
 const signupOpen = activationBlockers(LEGAL_STATUS).length === 0;
 const [mode, setMode] = useState<'signIn' | 'signUp' | 'resetPassword'>(!signupOpen || login ? 'signIn' : 'signUp');
 const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState('');
 const [visible, setVisible] = useState(false); const [busy, setBusy] = useState(false); const [error, setError] = useState<TranslationKey | null>(null); const [message, setMessage] = useState<TranslationKey | null>(null);
 // Draft notices: both boxes start unchecked and are held in memory only. They are never sent, stored or put in the address.
 const [ticks, setTicks] = useState({ terms: false, privacy: false }); const [ticksMissing, setTicksMissing] = useState(false);
 const gate = () => { const g = signupGate(LEGAL_STATUS, ticks); setTicksMissing(!g.allowed); return g.allowed; };
 function switchMode(next: typeof mode) { setMode(next); setError(null); setMessage(null); setPassword(''); setConfirm(''); }
 async function submit(event: FormEvent) {
  event.preventDefault(); setError(null); setMessage(null);
  const invalid = validateCredentials(email, mode === 'resetPassword' ? '12345678' : password, mode === 'signUp' ? confirm : undefined);
  if (invalid) { setError(invalid); return; }
  if (mode === 'signUp' && (!signupOpen || !gate())) return;
  setBusy(true);
  try {
   if (mode === 'signUp') {
    const result = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { locale, theme }, emailRedirectTo: `${window.location.origin}/auth` } });
    if (result.error) setError(authErrorKey(result.error.code));
    else if (!result.data.session) { setMessage('confirmEmail'); setPassword(''); setConfirm(''); }
   } else if (mode === 'signIn') {
    const result = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (result.error) setError(authErrorKey(result.error.code));
   } else {
    const result = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    if (result.error) setError(authErrorKey(result.error.code)); else setMessage('resetSent');
   }
  } catch { setError('authFailed'); } finally { setBusy(false); }
 }
 async function social(provider: 'google' | 'lovable') {
  // A provider can create a first-time account, so in sign-up mode the same notices apply before the redirect starts.
  if (mode === 'signUp' && !gate()) return;
  setBusy(true); setError(null);
  try { const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` }); if (result.error) setError('authFailed'); } catch { setError('authFailed'); } finally { setBusy(false); }
 }
 return <div className="auth-layout"><div className="auth-heading"><p className="eyebrow" dir="ltr">NEXT TOUCH / ACCOUNT</p><h1>{user ? t('account') : t('accountTitle')}</h1><p>{t('authIntro')}</p></div>{!ready ? <p>{t('loading')}</p> : user ? <AccountSummary /> : <>
  {!signupOpen && <p className="auth-help">{locale === 'he' ? 'הכניסה לבעלי חשבון קיים. להצטרפות לבטא פונים לליעד יחד עם הורה בהודעה פרטית.' : locale === 'ru' ? 'Вход для зарегистрированных пользователей. Для участия в бета-тестировании напишите Лиаду вместе с родителями.' : 'Existing accounts only. To join the beta, message Liad with a parent.'}</p>}
  {signupOpen && <div className="auth-tabs">{(['signUp','signIn'] as const).map(item => <Button key={item} variant={mode === item ? 'default' : 'ghost'} aria-pressed={mode === item} onClick={() => switchMode(item)}>{t(item)}</Button>)}</div>}
  {mode === 'signUp' && <SignupNotice ticks={ticks} onTicks={next => { setTicks(next); setTicksMissing(false); }} required={LEGAL_STATUS.wordingApproved} missing={ticksMissing} />}
  {mode !== 'resetPassword' && <><div className="social-buttons"><Button variant="outline" className="google-auth" disabled={busy} onClick={() => social('google')}><GoogleMark />{t('google')}</Button><Button variant="outline" disabled={busy} onClick={() => social('lovable')}><LovableMark />{t('lovable')}</Button></div><div className="auth-divider">{t('orEmail')}</div></>}
  <form className="auth-form" onSubmit={submit} noValidate><label htmlFor="email">{t('email')}</label><Input id="email" type="email" autoComplete="email" dir="ltr" value={email} onChange={event => setEmail(event.target.value)} required />
   {mode !== 'resetPassword' && <><label htmlFor="password">{t('password')}</label><div className="password-field"><Input id="password" type={visible ? 'text' : 'password'} dir="ltr" autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'} value={password} onChange={event => setPassword(event.target.value)} required /><Button variant="ghost" size="icon" aria-label={t('password')} aria-pressed={visible} onClick={() => setVisible(!visible)} type="button">{visible ? <EyeOff /> : <Eye />}</Button></div></>}
   {mode === 'signUp' && <><label htmlFor="confirm-password">{t('confirmPassword')}</label><Input id="confirm-password" dir="ltr" type={visible ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} required /></>}
   {error && <p role="alert" className="auth-error">{t(error)}</p>}{message && <p role="status" className="auth-feedback">{t(message)}</p>}
   <Button disabled={busy} type="submit">{busy ? t('working') : t(mode)}{mode === 'resetPassword' ? <Mail /> : <ArrowRight />}</Button>
  </form><Button variant="link" disabled={busy} onClick={() => switchMode(mode === 'resetPassword' ? 'signIn' : 'resetPassword')}>{t(mode === 'resetPassword' ? 'signIn' : 'forgotPassword')}</Button><p className="auth-help">{t('approvalNote')}</p>
 </>}</div>;
}