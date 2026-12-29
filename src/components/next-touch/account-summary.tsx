import { FlightArt, arenaCopy } from './arena';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { getOwnerAccess } from '@/lib/next-touch/admin.functions';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Copy, Check, LogOut, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
export function AccountSummary() {
 const { user, signOut } = useAuth(); const { t, locale } = useLocale();
 const tech = { he: ['פרטים טכניים', 'המזהה משמש לאימות החשבון מול ליעד, רק כשמתבקשים.'], en: ['Technical details', 'This ID is used to verify the account with Liad, only when asked.'], ru: ['Технические данные', 'Этот ID нужен для проверки аккаунта у Лиада, только по запросу.'] }[locale];
 const [exitFailed, setExitFailed] = useState(false); const [copied, setCopied] = useState(false); const [failed, setFailed] = useState(false);
 const checkOwner=useServerFn(getOwnerAccess);
 const owner=useQuery({queryKey:['owner-access',user?.id],enabled:Boolean(user),queryFn:()=>checkOwner(),refetchInterval:15000});
 const status = useQuery({ queryKey: ['account-status', user?.id], enabled: Boolean(user), queryFn: async () => {
  const { data, error } = await supabase.from('account_access').select('state').eq('user_id',user?.id ?? '').single();
  if (error) throw error;
  return data.state;
 }});
 if (!user) return null;
 async function copy() { if (!user) return; try { await navigator.clipboard.writeText(user.id); setCopied(true); setFailed(false); } catch { setCopied(false); setFailed(true); } }
 return <section className="account-summary"><div className="nt-collection"><div><strong>{arenaCopy[locale].profile}</strong><div className="account-state" data-state={status.isError ? 'unknown' : status.data ?? 'unknown'}><ShieldCheck /><strong>{status.isError ? t('statusFailed') : status.data ? t(status.data) : t('loading')}</strong></div></div><FlightArt/></div>{status.isError && <Button variant="outline" onClick={() => void status.refetch()}>{t('retry')}</Button>}{!status.isError && status.data === 'pending' && <p className="notice">{t('approvalNote')}</p>}
 {owner.data && <Button asChild className="min-h-12"><Link to="/owner"><ShieldCheck />{t('administration')}</Link></Button>}
 <details className="nt-identity"><summary>{tech[0]}</summary><div><label className="nt-tech-label" htmlFor="user-id">{t('userId')}</label><textarea id="user-id" className="user-id" dir="ltr" readOnly rows={2} value={user.id} onFocus={event => event.target.select()} /><Button onClick={copy} variant="outline">{copied ? <Check /> : <Copy />}{t(copied ? 'copied' : 'copyId')}</Button>{/* Ownership hand-over instructions belong to an account that is still waiting; an approved account never sees them. */}<p className="auth-help">{owner.data ? t('trustedOwner') : status.data === 'pending' ? t('ownerNote') : tech[1]}</p></div></details>{failed && <p role="alert">{t("copyFailed")}</p>}<Button variant="ghost" onClick={() => { void signOut().catch(() => setExitFailed(true)); }}><LogOut />{t('signOut')}</Button>{exitFailed && <p role="alert">{t('authFailed')}</p>}</section>;
}