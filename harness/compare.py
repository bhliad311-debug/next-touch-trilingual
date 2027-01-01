"""Synthetic walkthrough and staff match views on loopback only."""
import os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:8099'
OUT=Path(__file__).resolve().parents[1]/'public'/'examples'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
 for lang,width in [('he',390),('ru',320),('en',390),('he',1024)]:
  page=browser.new_page(viewport={'width':width,'height':1080},device_scale_factor=1.5,reduced_motion='reduce')
  page.set_default_timeout(8000)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE+'/') else route.abort())
  page.add_init_script("sessionStorage.setItem('next-touch-harness-account','coach')")
  page.goto(BASE+'/training?mode=match&team=00000000-0000-4000-8000-0000000000a1')
  page.locator('.locale-select').select_option(lang)
  expect(page.locator('html')).to_have_attribute('lang',lang)
  page.locator('.mc-demo-secondary > summary').click()
  box=page.locator('.mc-demo-launch .mb35')
  box.locator('summary').click()
  expect(box.locator('.mb35-zones button')).to_have_count(12)
  def fit():
   assert box.evaluate("n=>[n,...n.querySelectorAll('article,button,.mb35-data,.mb35-rot')].every(x=>x.scrollWidth<=x.clientWidth+1)"),(lang,width)
  fit()
  if width<500 and os.getenv('GENERATE_STILLS')=='1':
   page.add_style_tag(content="nav,[role=navigation]{visibility:hidden!important}")
   page.mouse.move(0,0)
   data=box.locator('.mb35-data').screenshot(animations='disabled')
   path=OUT/f'matchLab-{lang}.webp'
   subprocess.run(['convert','png:-','-strip','-quality','82',str(path)],input=data,check=True)
   assert path.stat().st_size<90000
  before=box.locator('.mb35-value strong').first.inner_text()
  box.locator('.mb35-pick button').click()
  expect(box.locator('.mb35-value strong').last).to_have_text(before)
  box.locator('.mb35-pick select').first.select_option('1')
  box.locator('.mb35-zones button').first.click()
  expect(box.locator('.mb35-zones button[aria-pressed=true]')).to_have_count(2)
  fit()
  box.locator('.mb35-tabs button').nth(1).click()
  expect(box.locator('.mb35-zones button[aria-pressed=true]')).to_have_count(0)
  fit()
  box.locator('.mb35-tabs button').nth(2).click()
  expect(box.locator('.mb35-line')).to_have_count(12)
  box.locator('.mb35-tabs button').last.click()
  fit()
  staff=page.locator('.mc[data-demo=false] .mb35')
  staff.locator('summary').click()
  expect(staff.locator('.mb35-data')).to_be_visible()
  expect(staff.locator('[role=alert]')).to_have_count(0)
  page.evaluate("window.__harness.signOut()")
  page.locator('.locale-select').select_option(lang)
  guest=page.locator('#match-demo .mb35')
  guest.locator('summary').click()
  expect(guest.locator('.mb35-value strong').first).to_have_text('66.7%')
  expect(guest.locator('.mb35-change')).to_contain_text('+22.7')
  fit_guest = guest.evaluate("x=>x.scrollWidth<=x.clientWidth+1")
  assert fit_guest,(lang,width)
  if width==1024 and os.getenv('COMPARE_PREVIEW'):
   guest.screenshot(path=os.environ['COMPARE_PREVIEW'],animations='disabled')
  assert not errors,errors
  print(lang,width,'passed',flush=True)
  page.close()
 browser.close()
