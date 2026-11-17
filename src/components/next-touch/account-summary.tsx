import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { getOwnerAccess } from '@/lib/next-touch/admin.functions';
import { OwnerAdministration } from './owner-administration';
import { useQuery } from '@tanstack/react-query';
import { Copy, Check, LogOut, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
export function AccountSummary() {
 const { user, signOut } = useAuth(); const { t } = useLocale();
 const [copied, setCopied] = useState(false); const [failed, setFailed] = useState(false);
 const [adminOpen,setAdminOpen]=useState(false); const checkOwner=useServerFn(getOwnerAccess);
 const owner=useQuery({queryKey:['owner-access',user?.id],enabled:Boolean(user),queryFn:()=>checkOwner(),refetchInterval:15000});
 const status = useQuery({ queryKey: ['account-status', user?.id], enabled: Boolean(user), queryFn: async () => {
  const { data, error } = await supabase.from('account_access').select('state').eq('user_id',user?.id ?? '').single();
  if (error) throw error;
  return data.state;
 }});
 if (!user) return null;
 async function copy() { if (!user) return; try { await navigator.clipboard.writeText(user.id); setCopied(true); setFailed(false); } catch { setFailed(true); } }
 return <section className="account-summary"><div className="account-state"><ShieldCheck /><strong>{status.isError ? t('statusFailed') : status.data ? t(status.data) : t('loading')}</strong></div>{status.isError && <Button variant="outline" onClick={() => void status.refetch()}>{t('retry')}</Button>}<p className="notice">{t('approvalNote')}</p><label className="auth-label" htmlFor="user-id">{t('userId')}</label><textarea id="user-id" className="user-id" dir="ltr" readOnly rows={2} value={user.id} onFocus={event => event.target.select()} /><Button onClick={copy} variant="outline">{copied ? <Check /> : <Copy />}{t(copied ? 'copied' : 'copyId')}</Button>{failed && <p role="alert">{t('copyFailed')}</p>}<p className="auth-help">{t(owner.data ? 'trustedOwner' : 'ownerNote')}</p>{owner.data && <><Button variant="outline" aria-expanded={adminOpen} onClick={()=>setAdminOpen(!adminOpen)}><ShieldCheck />{t('administration')}</Button>{adminOpen && <OwnerAdministration />}</>}<Button variant="ghost" onClick={() => { void signOut().catch(() => setFailed(true)); }}><LogOut />{t('signOut')}</Button></section>;
}