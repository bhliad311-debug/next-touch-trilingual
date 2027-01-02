"""Local fixtures only. Exercise the family views without sending invitations."""
import os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:8099'
OUT=Path(__file__).resolve().parents[1]/'public'/'examples'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu','--no-zygote'])
 for lang,width in [('he',390),('ru',320),('en',390),('he',1024)]:
  page=browser.new_page(viewport={'width':width,'height':1650},device_scale_factor=1.5,reduced_motion='reduce',color_scheme='dark' if lang=='he' else 'light')
  page.set_default_timeout(10000)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE+'/') else route.abort())
  page.add_init_script("sessionStorage.setItem('next-touch-harness-account','guardian')")
  page.goto(BASE+'/guide')
  page.locator('.locale-select').select_option(lang)
  expect(page.locator('html')).to_have_attribute('lang',lang)
  if not os.getenv("SKIP_HISTORY"):
   page.get_by_test_id('update-history').click()
   modal=page.get_by_test_id('release-notes')
   expect(modal).to_contain_text("v4.2")
   modal.locator("select").select_option("4.1")
   expect(modal).to_contain_text("v4.1")
   expect(modal.locator('select option[value="4.0"]')).to_have_count(0)
   modal.locator("select").select_option("3.9")
   expect(modal).to_contain_text("v3.9")
   expect(modal.locator('[data-release-feature="livePractice"]')).to_have_count(0)
   modal.locator("select").select_option("3.8")
   expect(modal).to_contain_text("v3.8")
   modal.locator("select").select_option("3.7")
   expect(modal).to_contain_text('v3.7')
   expect(modal.locator('[data-release-feature="familyCenter"] img')).to_have_count(1)
   modal.locator('[data-release-feature="familyCenter"] a').click()
  else: page.evaluate("window.__go('/')")
  page.add_locator_handler(page.locator('.nt-welcome-bar button'),lambda:page.locator('.nt-welcome-bar button').click())
  page.add_locator_handler(page.get_by_test_id('release-close'),lambda:page.get_by_test_id('release-close').click())
  panel=page.get_by_test_id('family-center')
  week=page.get_by_test_id('family-week')
  expect(week).to_be_visible()
  expect(week.locator('progress')).to_have_attribute('value','50')
  expect(week).to_contain_text('2/3')
  expect(panel.locator('.fc37-access a')).to_have_attribute("href", __import__('re').compile(r'tab=guardians.*#family-00000000-0000-4000-8000-0000000000b1'))
  expect(panel.locator('.practice-card a')).to_have_count(1)
  assert panel.evaluate("n=>[n,...n.querySelectorAll('a,.fc37-week,.fc37-box,dl,dd,dt')].every(x=>x.scrollWidth<=x.clientWidth+1)"),(lang,width)
  if os.getenv('GENERATE_STILLS')=='1':
   page.add_style_tag(content="nav,[role=navigation]{visibility:hidden!important}")
   page.mouse.move(0,0)
   if width<500:
    data=week.screenshot(animations='disabled')
    path=OUT/f'familyCenter-{lang}.webp'
    subprocess.run(['convert','png:-','-strip','-quality','82',str(path)],input=data,check=True)
    assert path.stat().st_size<90000
   if width==390 and lang=='he':
    panel.screenshot(path='/tmp/family37.png',animations='disabled')
  # Only a verified link for this synthetic family may receive the focus.
  page.evaluate("""window.__harness.family.receipts.push('guardian'); window.__harness.family.links.push({
    id:crypto.randomUUID(),athlete_id:'00000000-0000-4000-8000-0000000000b1',
    team_id:'00000000-0000-4000-8000-0000000000a1',guardian_id:'synthetic-guardian',
    account:'guardian',revoked_at:null,verified_at:new Date().toISOString()
  })""")
  panel.locator('.fc37-access a').click()
  expect(page.locator('article#family-00000000-0000-4000-8000-0000000000b1')).to_be_visible()
  expect(page.locator('article[id^="family-"]')).to_have_count(1)
  page.evaluate("window.__harness.signOut()")
  expect(panel).to_have_count(0)
  page.locator('.locale-select').select_option(lang)
  join=page.locator('.fc37-join')
  join.locator('summary').click()
  expect(join.locator('li')).to_have_count(3)
  join.locator('.fc37-switch button').last.click()
  expect(join.locator('.fc37-message button')).to_be_visible()
  page.evaluate("""Object.defineProperty(navigator,'clipboard',{value:{
    writeText:async text=>{window.testHandoff=text}
  }})""")
  join.locator('.fc37-message button').click()
  handoff=page.evaluate("window.testHandoff")
  assert 'NEXT TOUCH' in handoff and '@' not in handoff and '00000000' not in handoff
  assert join.evaluate("n=>n.scrollWidth<=n.clientWidth+1")
  if os.getenv('GENERATE_STILLS')=='1' and lang=='he' and width==390:
   join.screenshot(path='/tmp/join37.png',animations='disabled')
  join.locator('.fc37-main').click()
  expect(page.get_by_test_id('invite-entry')).to_be_visible()
  assert not errors,errors
  print(lang,width,'ok',flush=True)
  page.close()
 browser.close()
