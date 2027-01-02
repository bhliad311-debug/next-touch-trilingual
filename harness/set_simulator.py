"""Local synthetic simulator only. Run after starting harness/vite.config.ts."""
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
  page.add_init_script("sessionStorage.setItem('next-touch-harness-account','coach')")
  page.goto(BASE+'/guide')
  page.locator('.locale-select').select_option(lang)
  expect(page.locator('html')).to_have_attribute('lang',lang)
  page.get_by_test_id('update-history').click()
  modal=page.get_by_test_id('release-notes')
  expect(modal).to_contain_text('v4.2')
  modal.locator("select").select_option("4.1")
  expect(modal).to_contain_text('v4.1')
  item=modal.locator('[data-release-feature="tactics"]')
  expect(item.locator('img')).to_have_count(1)
  item.locator('a').click()
  page.locator('.sim-launch').click()
  sim=page.get_by_test_id('set-sim')
  sim.locator('[data-sim=start]').click()
  game=page.get_by_test_id('sim-game')
  expect(game.locator('[data-team]')).to_have_count(12)
  if width>500:
   game.locator('[data-sim=run]').click()
   expect(game).to_have_attribute('data-phase','3')
  else:
   for i in range(3): game.locator('[data-sim=step]').click()
  choices=game.locator('[data-sim=choice]')
  expect(choices).to_have_count(2)
  assert game.evaluate("e=>e.scrollWidth<=e.clientWidth+1")
  if width<500 and os.getenv('GENERATE_STILLS')=='1':
   page.add_style_tag(content="nav,[role=navigation]{visibility:hidden!important}.sim-game{background:var(--card);padding:8px}")
   game.evaluate("e=>e.scrollIntoView({block:'center'})")
   data=game.screenshot(animations="disabled")
   path=OUT/('set41-'+lang+'.webp')
   subprocess.run(['convert','png:-','-strip','-quality','85',str(path)],input=data,check=True)
   assert path.stat().st_size<90000
  choices.filter(has_text={'he':'באלכסון','en':'Cross-court','ru':'По диагонали'}[lang]).click()
  expect(game.locator('.sim-score b')).to_have_text('1 : 0')
  game.locator('.sim-prompt button').last.click()
  game.locator('[data-sim=result]').click()
  expect(game.locator('.sim-score b')).to_have_text('1 : 0')
  game.locator('[data-sim=advance]').click()
  expect(game.locator('.sim-tags strong')).to_contain_text('R2')
  game.locator('.sim-reset').click()
  sim.locator('select').select_option('L')
  sim.locator('.sim-rot button').nth(2).click()
  sim.locator('.sim-pair').first.locator('button').last.click()
  sim.locator('[data-sim=start]').click()
  expect(game.locator('[data-team="0"][data-sim-role="L"]')).to_have_count(0)
  for i in range(3):game.locator('[data-sim=step]').click()
  choices.filter(has_text={'he':'באמצע המהלך','en':'During the rally','ru':'Во время розыгрыша'}[lang]).click()
  expect(game.locator('[data-sim=swap]')).to_contain_text('MB2')
  game.locator('[data-sim=advance]').click()
  expect(game.locator('[data-team="0"][data-sim-role="L"]')).to_have_attribute('data-start-zone','1')
  sim.locator('header button').click()
  expect(page.get_by_test_id('tb-caption')).to_be_visible()
  assert not problems,problems
  print(lang,width,'setup, play, replay, score, rotation, libero, exit passed',flush=True)
  page.close()
