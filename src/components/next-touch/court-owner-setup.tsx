import { useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Plus, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { createTeam } from '@/lib/next-touch/admin.functions';
import { assignSelfCourtCoach } from '@/lib/next-touch/court.functions';
import { useLocale } from './locale-provider';

export function CourtOwnerSetup({teams,coachTeamIds,reload,createPlan}:{teams:{id:string;name:string}[];coachTeamIds:string[];reload:()=>Promise<unknown>;createPlan:()=>void}){
 const {t}=useLocale();const create=useServerFn(createTeam);const assign=useServerFn(assignSelfCourtCoach);const [name,setName]=useState('');const [teamId,setTeamId]=useState(teams[0]?.id??'');const [busy,setBusy]=useState(false);const [error,setError]=useState(false);const [invalid,setInvalid]=useState(false);const lock=useRef(false);
 async function act(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);setError(false);try{await fn();await reload();}catch{setError(true);}finally{lock.current=false;setBusy(false);}}
 const selected=teams.find(t=>t.id===teamId)??teams[0];const assigned=!!selected && coachTeamIds.includes(selected.id);
 return <section className="grid gap-4 border-y border-border py-5">{!teams.length?<><p>{t('courtNoTeams')}</p><form className="grid max-w-lg gap-4" onSubmit={e=>{e.preventDefault();if(!name.trim()||name.trim().length>100){setInvalid(true);return;}setInvalid(false);void act(async()=>{const result=await create({data:{name}});setTeamId(result.teamId);});}}><label className="grid gap-2 text-sm">{t('courtTeamName')}<Input aria-label={t('courtTeamName')} value={name} maxLength={100} onChange={e=>setName(e.target.value)} disabled={busy}/></label>{invalid && <p role="alert" className="auth-error">{t('courtTeamRequired')}</p>}<Button type="submit" disabled={busy}><Plus/>{t('courtCreateTeam')}</Button></form></>:<><label className="text-sm">{t('team')}<select aria-label={t('team')} className="admin-select" value={selected?.id??''} onChange={e=>setTeamId(e.target.value)}>{teams.map(team=><option key={team.id} value={team.id}>{team.name}</option>)}</select></label>{!assigned && <><p className="text-sm text-muted-foreground">{t('courtSelfCoachMissing')}</p><Button className="justify-self-start" variant="outline" disabled={busy} onClick={()=>{if(selected)void act(async()=>{await assign({data:{teamId:selected.id}});});}}><UserPlus/>{t('courtSelfCoach')}</Button></>}<Button className="justify-self-start" disabled={busy} onClick={createPlan}><Plus/>{t('courtCreateNext')}</Button></>}{error && <p role="alert" className="auth-error">{t('courtSetupFailed')}</p>}</section>;
}