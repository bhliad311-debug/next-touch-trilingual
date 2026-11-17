import { createFileRoute, Link } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/next-touch/auth-provider';
import { useLocale } from '@/components/next-touch/locale-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { pageHead } from '@/lib/next-touch/metadata';
import { authErrorKey } from '@/lib/next-touch/auth-validation';
import type { TranslationKey } from '@/lib/next-touch/locales';
export const Route = createFileRoute('/reset-password')({ head: () => pageHead('איפוס סיסמה', 'עדכון סיסמה לחשבון NEXT TOUCH באמצעות קישור מאובטח.'), component: ResetPassword });
function ResetPassword() {
 const { t } = useLocale(); const { user, recovery, ready } = useAuth(); const [password,setPassword] = useState(''); const [confirm,setConfirm] = useState(''); const [busy,setBusy] = useState(false); const [error,setError] = useState<TranslationKey | null>(null); const [saved,setSaved] = useState(false);
 async function submit(event: FormEvent) { event.preventDefault(); setError(null); if (!user || !recovery) return; if(password.length<8) {setError('weakPassword');return;} if(password!==confirm) {setError('mismatch');return;} setBusy(true); try { const result=await supabase.auth.updateUser({password}); if(result.error) setError(authErrorKey(result.error.code)); else {setSaved(true);setPassword('');setConfirm('');} } catch {setError('authFailed');} finally {setBusy(false);} }
 return <div className="auth-layout"><div className="auth-heading"><h1>{t('resetPassword')}</h1></div>{!ready ? <p>{t('loading')}</p> : saved ? <p role="status">{t('passwordSaved')}</p> : !user || !recovery ? <p className="auth-help">{t('recoveryRequired')}</p> : <form className="auth-form" onSubmit={submit}><label htmlFor="new-password">{t('newPassword')}</label><Input id="new-password" type="password" dir="ltr" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} /><label htmlFor="confirm-new">{t('confirmPassword')}</label><Input id="confirm-new" type="password" dir="ltr" autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)} />{error && <p role="alert" className="auth-error">{t(error)}</p>}<Button disabled={busy}>{t(busy?'working':'savePassword')}</Button></form>}<Button asChild variant="link"><Link to="/auth">{t('account')}</Link></Button></div>;
}