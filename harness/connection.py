"""Local-only mobile checks. Synthetic staff account, no real writes or credentials."""
import os, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE="http://127.0.0.1:8099"
OUT=Path(__file__).resolve().parents[1]/"public"/"examples"
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu','--no-zygote'])
 for lang,width in [('he',390),('en',360),('ru',320)]:
  ctx=browser.new_context(viewport={'width':width,'height':875},device_scale_factor=1.5,reduced_motion='reduce')
  page=ctx.new_page()
  errors=[]
  page.on("pageerror",lambda e:errors.append(str(e)))
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else r.abort())
  page.add_init_script("sessionStorage.setItem('next-touch-harness-account','coach')")
  page.goto(BASE+'/guide')
  page.locator('.locale-select').select_option(lang)
  expect(page.locator("html")).to_have_attribute("lang",lang)
  page.get_by_test_id('update-history').click()
  modal=page.get_by_test_id('release-notes')
  expect(modal).to_contain_text('v4.2')
  modal.locator("select").select_option("4.1")
  expect(modal).to_contain_text('v4.1')
  modal.locator('select').select_option('3.9')
  expect(modal).to_contain_text('v3.9')
  link=modal.locator('[data-release-feature="connection"]')
  expect(link.locator('img')).to_have_count(1)
  link.locator('a').click()
  expect(modal).to_have_count(0)
  panel=page.get_by_test_id('connection-panel')
  check=panel.locator('button')
  expect(check).to_be_in_viewport()
  assert page.url.endswith("#nt-connection")
  check.click()
  result=page.get_by_test_id("version-check")
  expect(result).to_have_attribute("data-version-state","match")
  expect(panel.get_by_role('status')).to_contain_text({"he":"האתר זמין","en":"Site reachable","ru":"Сайт доступен"}[lang])
  assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
  if os.getenv('GENERATE_STILLS')=='1':
   page.add_style_tag(content="nav,[role=navigation]{visibility:hidden!important}")
   panel.evaluate("e=>e.scrollIntoView({block:'center'})")
   data=panel.screenshot(animations="disabled")
   path=OUT/('connection-'+lang+'.webp')
   subprocess.run(['convert','png:-','-strip','-quality','84',str(path)],input=data,check=True)
   assert path.stat().st_size<90000
  url=page.url
  for v,want in [('9.9','different'),(None,'unknown')]:
   page.route(BASE+'/manifest.webmanifest',lambda r:r.fulfill(json={'short_name':'NEXT TOUCH','next_touch_version':v}))
   check.click()
   expect(result).to_have_attribute('data-version-state',want)
   assert page.url==url
   assert panel.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
   page.unroute(BASE+'/manifest.webmanifest')
  ctx.set_offline(True)
  expect(check).to_be_disabled()
  expect(page.locator('.nt-network-notice')).to_be_visible()
  ctx.set_offline(False)
  expect(check).to_be_enabled()
  expect(page.locator('[data-restored=true]')).to_be_visible()
  page.evaluate("window.__go('/team?tab=calendar&date=2027-01-03&session=00000000-0000-4000-8000-0000000000c1')")
  row=page.locator('.att-row').nth(7)
  tap=row.locator('[data-mark=attended]')
  expect(tap).to_have_attribute('aria-pressed','false')
  ctx.set_offline(True)
  expect(tap).to_be_disabled()
  assert page.evaluate('window.__harness.state.writes')==0
  ctx.set_offline(False)
  expect(tap).to_be_enabled()
  page.evaluate('window.__harness.state.failNext=true')
  tap.click()
  retry=row.locator('.att-failed button')
  expect(retry).to_be_visible()
  if os.getenv('GENERATE_STILLS')=='1' and lang=='he':
   row.evaluate("e=>e.scrollIntoView({block:'center'})")
   row.screenshot(path='/tmp/row38.png')
  assert page.evaluate('window.__harness.state.writes')==0
  assert row.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
  retry.click()
  expect(tap).to_have_attribute('aria-pressed','true')
  expect(retry).to_have_count(0)
  assert page.evaluate('window.__harness.state.writes')==1
  for index,state in [(9,"attended"),(10,"absent")]:
   other=page.locator('.att-row').nth(index)
   page.evaluate('window.__harness.state.failNext=true')
   other.locator('[data-mark=attended]').click()
   check_again=other.locator('.att-failed button')
   expect(check_again).to_be_visible()
   page.evaluate("""([n,s])=>window.__harness.call('saveTeamAction',{data:{kind:'attendance',sessionId:'00000000-0000-4000-8000-0000000000c1',athleteId:'athlete-'+n,state:s}})""",[index+1,state])
   check_again.click()
   expect(other.locator('[data-mark='+state+']')).to_have_attribute('aria-pressed','true')
   expect(check_again).to_have_count(0)
   expect(other.locator('.att-failed')).to_have_count(int(state=='absent'))
   assert page.evaluate('window.__harness.state.writes')==index-7
  assert not errors, errors
  print(lang,width,"connectivity, offline guard and manual retry passed",flush=True)
  ctx.close()
 browser.close()
