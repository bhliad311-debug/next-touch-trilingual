import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Plus, RefreshCw, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getAdministration, reviewAccount, createTeam, revokeScope } from '@/lib/next-touch/admin.functions';
import type { Database } from '@/integrations/supabase/types';
import { useLocale } from './locale-provider';
type State = Database['public']['Enums']['account_state'];
type Role = Exclude<Database['public']['Enums']['app_role'],'owner'>;
type Data = Awaited<ReturnType<typeof getAdministration>>;

export function OwnerAdministration() {
 const {t,locale}=useLocale(); const client=useQueryClient();
 const load=useServerFn(getAdministration); const add=useServerFn(createTeam); const remove=useServerFn(revokeScope);
 const data=useQuery({queryKey:['owner-administration'],queryFn:()=>load(),refetchInterval:15000});
 const [name,setName]=useState(''); const [busy,setBusy]=useState(false); const [failed,setFailed]=useState(false);
 async function refresh(){await Promise.all([client.invalidateQueries({queryKey:['owner-administration']}),client.invalidateQueries({queryKey:['account-status']})]);}
 async function create(event:FormEvent){event.preventDefault();setBusy(true);setFailed(false);try{await add({data:{name}});setName('');await refresh();}catch{setFailed(true);}finally{setBusy(false);}}
 async function revoke(userId:string,role:Role,teamId?:string){if(!window.confirm(t('revokeConfirm')))return;setBusy(true);setFailed(false);try{await remove({data:{userId,role,teamId}});await refresh();}catch{setFailed(true);}finally{setBusy(false);}}
 if(data.isPending)return <p>{t('loading')}</p>;
 if(data.isError || !data.data)return <div role="alert"><p>{t('adminFailed')}</p><Button variant="outline" onClick={()=>void data.refetch()}><RefreshCw />{t('retry')}</Button></div>;
 const content=data.data;
 return <section className="owner-administration"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-semibold">{t('administration')}</h2><Button variant="ghost" size="icon" aria-label={t('refresh')} title={t('refresh')} onClick={()=>void refresh()}><RefreshCw /></Button></div>
 <p className="notice">{t('separateGates')}</p>
 <form className="grid gap-2" onSubmit={create}><label htmlFor="team-name">{t('teamName')}</label><Input id="team-name" value={name} maxLength={100} onChange={event=>setName(event.target.value)} required /><Button type="submit" disabled={busy || !name.trim()}><Plus />{t('createTeam')}</Button></form>
 {failed && <p role="alert" className="auth-error">{t('adminFailed')}</p>}
 {content.accounts.filter(account=>!content.roles.some(role=>role.user_id===account.user_id && role.role==='owner')).map(account=><AccountReview key={`${account.user_id}-${account.state}`} account={account} content={content} refresh={refresh} revoke={revoke} disabled={busy}/>)}
 {content.accounts.length===1 && <p>{t('noAccounts')}</p>}
 <h3 className="text-lg font-semibold">{t('reviewHistory')}</h3><ul className="grid gap-3">{content.events.map(event=><li key={event.id} className="border-b border-border pb-3 text-sm"><bdi className="break-all">{event.user_id}</bdi><p>{typeof event.details==='object' && event.details && 'state' in event.details && typeof event.details['state']==='string' && ['pending','approved','rejected','suspended'].includes(event.details['state']) ? t(event.details['state'] as State) : event.action==='create_team' ? t('createTeam') : event.action==='revoke_scope' ? t('revokeScope') : t('trustedOwner')}</p><time className="text-muted-foreground">{new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'}).format(new Date(event.created_at))}</time></li>)}</ul>
 </section>;
}
function AccountReview({account,content,refresh,revoke,disabled}:{account:Data['accounts'][number];content:Data;refresh:()=>Promise<void>;revoke:(userId:string,role:Role,teamId?:string)=>Promise<void>;disabled:boolean}) {
 const {t}=useLocale(); const save=useServerFn(reviewAccount);
 const [state,setState]=useState<State>(account.state);const [role,setRole]=useState<Role|''>('');const [team,setTeam]=useState('');const [busy,setBusy]=useState(false);const [result,setResult]=useState<'saved'|'failed'|null>(null);
 async function submit(event:FormEvent){event.preventDefault();setBusy(true);setResult(null);try{await save({data:{userId:account.user_id,state,role:role||undefined,teamId:role && role!=='adult_player' ? team||undefined : undefined}});await refresh();setResult('saved');}catch{setResult('failed');}finally{setBusy(false);}}
 return <article className="account-review"><bdi className="break-all font-mono text-xs">{account.user_id}</bdi><p className="font-semibold">{t(account.state)}</p>
 <ul className="grid gap-2">{content.memberships.filter(item=>item.user_id===account.user_id).map(item=><li key={item.id} className="flex items-center justify-between gap-2"><span>{t(item.role)} · {content.teams.find(team=>team.id===item.team_id)?.name}</span><Button variant="ghost" size="icon" disabled={disabled} title={t('revokeScope')} aria-label={t('revokeScope')} onClick={()=>void revoke(account.user_id,item.role as Role,item.team_id)}><Trash2 /></Button></li>)}{content.roles.filter(item=>item.user_id===account.user_id && item.role==='adult_player').map(item=><li key={item.id} className="flex items-center justify-between gap-2"><span>{t('adult_player')}</span><Button variant="ghost" size="icon" disabled={disabled} aria-label={t('revokeScope')} title={t('revokeScope')} onClick={()=>void revoke(account.user_id,'adult_player')}><Trash2 /></Button></li>)}</ul>
 <form onSubmit={submit} className="grid gap-3"><label>{t('reviewState')}<select aria-label={t('reviewState')} className="admin-select" value={state} onChange={event=>setState(event.target.value as State)}>{(['pending','approved','rejected','suspended'] as const).map(value=><option key={value} value={value}>{t(value)}</option>)}</select></label>
 <label>{t('role')}<select aria-label={t('role')} className="admin-select" value={role} onChange={event=>{setRole(event.target.value as Role|'');setTeam('');}}><option value="">{t('keepScope')}</option>{(['coach','adult_player','trainee','parent'] as const).map(value=><option key={value} value={value}>{t(value)}</option>)}</select></label>
 {role && role!=='adult_player' && <label>{t('teamScope')}<select aria-label={t('teamScope')} className="admin-select" value={team} onChange={event=>setTeam(event.target.value)} required><option value="">{t('chooseTeam')}</option>{content.teams.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
 <Button type="submit" disabled={busy || disabled}><Save />{t('saveReview')}</Button>{result && <p role={result==='failed'?'alert':'status'}>{t(result==='failed'?'adminFailed':'adminSaved')}</p>}</form></article>;
}