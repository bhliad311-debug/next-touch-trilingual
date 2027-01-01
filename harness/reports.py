"""Synthetic walkthrough and staff match views on loopback only."""
import os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
BASE='http://127.0.0.1:8099'
OUT=Path(__file__).resolve().parents[1]/'public'/'examples'
with sync_playwright() as p:
 for lang,width in [('he',390),('ru',320),('en',390),('he',1024)]:
  browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-gpu','--no-zygote','--disable-dev-shm-usage'])
  page=browser.new_page(viewport={'width':width,'height':1080},device_scale_factor=1.5,reduced_motion='reduce')
  page.set_default_timeout(8000)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE+'/') else route.abort())
  page.add_init_script("sessionStorage.setItem('next-touch-harness-account','coach')")
  page.goto(BASE+'/training?mode=match&team=00000000-0000-4000-8000-0000000000a1')
  page.locator('.locale-select').select_option(lang)
  expect(page.locator('html')).to_have_attribute('lang',lang)
  staff=page.locator('.mc[data-demo=false] .cr36')
  staff.locator('summary').first.click()
  expect(staff.locator('.cr36-panel')).to_be_visible()
  expect(staff.locator('[role=alert]')).to_have_count(0)
  expect(staff.locator('.cr36-head')).not_to_contain_text('demo7')
  page.evaluate("window.__harness.signOut()")
  page.locator('.locale-select').select_option(lang)
  expect(staff).to_have_count(0)
  guest=page.locator('#match-demo .cr36')
  guest.locator('summary').first.click()
  panel=guest.locator('.cr36-panel')
  rows=panel.locator('button')
  expect(rows).to_have_count(5)
  expect(rows.first.locator("bdi")).to_have_text("42.9%")
  expect(panel.locator('.cr36-stats bdi').last).to_have_text('-6.4')
  def fit():
   assert guest.evaluate("n=>[n,...n.querySelectorAll('button,.cr36-panel,.cr36-stats,.cr36-goal')].every(x=>x.scrollWidth<=x.clientWidth+1)"),(lang,width)
  fit()
  if os.getenv('GENERATE_STILLS')=='1':
   page.add_style_tag(content="nav,[role=navigation]{visibility:hidden!important}")
   page.mouse.move(0,0)
   if width<500:
    data=panel.screenshot(animations='disabled')
    path=OUT/f'coachReports-{lang}.webp'
    subprocess.run(['convert','png:-','-strip','-quality','82',str(path)],input=data,check=True)
    assert path.stat().st_size<90000
   elif lang=='he':
    guest.screenshot(path='/tmp/coach36.png',animations='disabled')
  guest.locator('select').last.select_option(index=1)
  expect(panel.locator('.cr36-head strong')).to_have_text('#7')
  for i in range(5):
   rows.nth(i).click()
   expect(rows.nth(i)).to_have_attribute("aria-pressed","true")
   fit()
  guest.locator('select').nth(1).select_option("5")
  guest.locator('.cr36-list summary').click()
  expect(guest.locator('.cr36-list div')).to_have_count(5)
  guest.locator('select').first.select_option('4')
  expect(guest.locator('.cr36-stats bdi').last).to_have_text('—')
  assert not errors,errors
  print(lang,width,'ok',flush=True)
  page.close()
  browser.close()
