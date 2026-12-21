import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {WifiOff} from 'lucide-react';
import {useLocale} from './locale-provider';
import {canRegisterPwa,isStandalone,type InstallPromptEvent} from '@/lib/next-touch/pwa-model';

type InstallState = {standalone:boolean; canInstall:boolean; install:()=>Promise<void>};
const PwaContext=createContext<InstallState>({standalone:false,canInstall:false,install:async()=>{}});
const offlineCopy={
 he:'אין חיבור לרשת. לפני ניסיון חוזר יש לבדוק אם הפעולה האחרונה נשמרה.',
 en:'No network connection. Check whether the last action saved before retrying.',
 ru:'Нет подключения. Перед повтором проверьте, сохранилось ли последнее действие.',
};
export function PwaProvider({children}:{children:ReactNode}){
 const {locale}=useLocale();
 const [offline,setOffline]=useState(false),[standalone,setStandalone]=useState(false),[canInstall,setCanInstall]=useState(false);
 const prompt=useRef<InstallPromptEvent|null>(null);
 useEffect(()=>{
   const display=window.matchMedia('(display-mode: standalone)');
   const checkDisplay=()=>setStandalone(isStandalone(display.matches,(navigator as Navigator & {standalone?:boolean}).standalone));
   const checkNetwork=()=>setOffline(!navigator.onLine);
   const ready=(event:Event)=>{event.preventDefault();prompt.current=event as InstallPromptEvent;setCanInstall(true);};
   const installed=()=>{prompt.current=null;setCanInstall(false);checkDisplay();};
   checkDisplay();checkNetwork();
   display.addEventListener?.('change',checkDisplay);
   window.addEventListener('online',checkNetwork);window.addEventListener('offline',checkNetwork);
   window.addEventListener('beforeinstallprompt',ready);window.addEventListener('appinstalled',installed);
   if(canRegisterPwa(window.isSecureContext,window.top===window,'serviceWorker' in navigator,import.meta.env.PROD)){
     // A registration failure leaves the ordinary online app working; never reload or clear other workers/caches.
     void navigator.serviceWorker.register('/service-worker.js',{scope:'/'}).catch(()=>undefined);
   }
   return()=>{display.removeEventListener?.('change',checkDisplay);window.removeEventListener('online',checkNetwork);window.removeEventListener('offline',checkNetwork);window.removeEventListener('beforeinstallprompt',ready);window.removeEventListener('appinstalled',installed);};
 },[]);
 async function install(){
   const event=prompt.current;
   if(!event)return;
   prompt.current=null;setCanInstall(false);
   // The browser owns consent to install; cancellation does not show success.
   try{await event.prompt();}catch{/* Manual instructions remain available. */}
 }
 return <PwaContext.Provider value={{standalone,canInstall:canInstall&&!standalone,install}}>
   <div role="status" aria-live="polite" className={offline?'nt-network-notice':'sr-only'}>{offline&&<><WifiOff aria-hidden size={18}/><span>{offlineCopy[locale]}</span></>}</div>
   {children}
 </PwaContext.Provider>;
}
export const usePwa=()=>useContext(PwaContext);
