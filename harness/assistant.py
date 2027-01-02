"""Local synthetic learning data only. Run after starting harness/vite.config.ts."""
import os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:8099'
OUT=Path(__file__).resolve().parents[1]/'public'/'examples'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu','--no-zygote'])
 for lang,width in [('he',390),('ru',320),('en',360),('he',1024)]:
  page=browser.new_page(viewport={'width':width,'height':865},device_scale_factor=1.5,reduced_motion='reduce' if width<500 else 'no-preference')
  page.set_default_timeout(7500)
  problems=[]
  page.on('pageerror',lambda e:problems.append(str(e)))
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
  page.add_init_script("sessionStorage.setItem('next-touch-harness-account','player')")
  page.add_init_script("""sessionStorage.setItem('harness-academy-player', JSON.stringify([{user_id:'synthetic-player',version_id:'00000000-0000-4000-8000-000000000023',quiz_total:2,quiz_correct:1,completed_at:new Date().toISOString(),locale:'%s'}]))"""%lang)
  page.goto(BASE+'/guide')
  page.locator('.locale-select').select_option(lang)
  expect(page.locator('html')).to_have_attribute('lang',lang)
  page.get_by_test_id('update-history').click()
  modal=page.get_by_test_id('release-notes')
  expect(modal).to_contain_text('v4.2')
  item=modal.locator('[data-release-feature="studyAssistant"]')
  expect(item.locator('img')).to_have_count(1)
  item.locator('a').click()
  card=page.locator('#nt-studyAssistant')
  expect(card).to_be_in_viewport()
  result=card.get_by_test_id('study-result')
  expect(result).to_contain_text('1 / 2')
  assert card.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
  if width<500 and os.getenv('GENERATE_STILLS')=='1':
   page.add_style_tag(content="nav,[role=navigation]{visibility:hidden!important}")
   card.evaluate("e=>e.scrollIntoView({block:'center'})")
   data=card.screenshot(animations="disabled")
   path=OUT/('studyAssistant-'+lang+'.webp')
   subprocess.run(['convert','png:-','-strip','-quality','85',str(path)],input=data,check=True)
   assert path.stat().st_size<90000
  card.locator('[data-goal=next]').click()
  expect(result).not_to_contain_text('1 / 2')
  card.locator('[data-goal=ask]').click()
  field=card.locator('input')
  requests=[]
  page.on("request",lambda r:requests.append(r.url+(r.post_data or "")))
  field.fill("privatecheckxyz")
  field.press('Enter')
  expect(result).to_have_count(0)
  assert not page.evaluate("()=>JSON.stringify([localStorage,sessionStorage,location.href]).includes('privatecheckxyz')")
  assert not any('privatecheckxyz' in r for r in requests)
  field.fill({'he':'איך לקבל הגשה?', 'ru':'Как принимать подачу?', 'en':'How do I receive a serve?'}[lang])
  field.press('Enter')
  expect(result).to_contain_text({'he':'קבלת הגשה ביחד','ru':'Приём подачи вместе','en':'Serve receive together'}[lang])
  result.locator('button').first.click()
  expect(page.locator('.nt-reading')).to_be_visible()
  assert 'serve_receive' in page.url and not problems, (page.url,problems)
  page.close()
  print(lang,width,'pass')
 browser.close()
