// Local synthetic match rehearsal against production CSS. No backend, credentials, or external requests.
import { readFileSync, readdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
const dir = mkdtempSync(join(tmpdir(), 'nt-demo-'));
try {
  const assets = '.output/public/assets';
  const style = readdirSync(assets).find(f => /^styles-.*\.css$/.test(f));
  if (!style) throw Error('Build the app first');
  const css = readFileSync(join(assets,style),'utf8');
  const result = await Bun.build({
    entrypoints:['scripts/preview-match-entry.jsx'],target:'browser',format:'iife',minify:true,
    plugins:[{name:'synthetic',setup(build){
      build.onLoad({filter:/\/(auth|locale)-provider\.tsx$/},()=>({
        loader:'js',contents:"export const useAuth=()=>({user:{id:window.actor}}); export const useLocale=()=>({locale:document.documentElement.lang,t:k=>window.words[k]})"
      }))
    }}]
  });
  if(!result.success) throw Error(String(result.logs));
  const js=await result.outputs[0].text();
  for(const [lang,width] of [['he',360],['ru',390],['en',430]]){
    const file=join(dir,lang+'.html');
    writeFileSync(file, '<!doctype html><html lang="'+lang+'" dir="'+(lang==='he'?'rtl':'ltr')+'"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'"><style>'+css+'</style><body><main style="width:'+width+'px;padding:16px"></main><script>'+js.replaceAll('</script','<\\/script')+'</script></body></html>');
    const html=execFileSync('google-chrome',['--headless','--disable-background-networking','--disable-gpu','--user-data-dir='+join(dir,lang),'--virtual-time-budget=5000','--dump-dom',pathToFileURL(file).href],{encoding:'utf8',timeout:30000,maxBuffer:5000000});
    if(!html.includes('data-outcome="pass"')) throw Error('Match smoke failed '+lang+' at '+(html.match(/data-phase="([a-z-]+)"/)?.[1]??'startup'));
    console.log('Match and rotations passed',lang,width);
  }
} finally { rmSync(dir,{recursive:true,force:true}) }
