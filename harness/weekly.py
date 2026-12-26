"""Synthetic accounts, local app and in-tab fake responses only."""
import asyncio, os
from playwright.async_api import async_playwright,expect

BASE = 'http://127.0.0.1:8099'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
  for lang in ['he','en','ru']:
   context=await browser.new_context(viewport={'width':360,'height':740},color_scheme='dark' if lang=='he' else 'light')
   page=await context.new_page()
   page.set_default_timeout(9000)
   errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   async def route(r):
    if r.request.url.startswith(BASE+'/'): await r.continue_()
    else: await r.abort()
   await page.route('**/*',route)
   await page.goto(BASE+'/')
   await page.evaluate("window.__harness.signIn('player')")
   await page.locator('.locale-select').select_option(lang)
   card=page.get_by_test_id('weekly-mission')
   personal=card.get_by_test_id('mark-personal')
   team=card.get_by_test_id('mark-together')
   meter=card.get_by_role('progressbar')
   await expect(meter).to_have_attribute('aria-valuenow','2')
   await page.evaluate('window.__harness.state.failNext=true')
   await personal.click()
   await expect(card.get_by_role('alert')).to_be_visible()
   await expect(personal).to_have_attribute('aria-pressed','false')
   await personal.click()
   await expect(personal).to_have_attribute('aria-pressed','true')
   await expect(meter).to_have_attribute('aria-valuenow','2')
   await team.evaluate('b=>{b.click();b.click()}')
   await expect(meter).to_have_attribute('aria-valuenow','3')
   assert await page.evaluate("window.__harness.state.calls.filter(x=>x==='setWeeklyMission').length===3")
   await page.reload()
   await page.locator('.locale-select').select_option(lang)
   await expect(personal).to_have_attribute('aria-pressed','true')
   await expect(team).to_have_attribute('aria-pressed','true')
   await expect(meter).to_have_attribute('aria-valuenow','3')
   assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   await page.set_viewport_size({'width':360,'height':1060})
   await card.evaluate("e=>e.scrollIntoView({block:'center'})")
   await page.wait_for_timeout(350)
   await card.screenshot(path='/tmp/weekly-'+lang+'.png')
   await team.click()
   await expect(meter).to_have_attribute('aria-valuenow','2')
   await page.evaluate("window.__harness.signOut(); window.__harness.signIn('coach')")
   await expect(card.get_by_test_id('mark-personal')).to_have_count(0)
   await expect(meter).to_have_attribute('aria-valuenow','2')
   await expect(team).to_have_count(0)
   await page.evaluate("window.__harness.signOut(); window.__harness.signIn('guardian')")
   await expect(card).to_have_count(0)
   assert not errors,errors
   print(lang,'weekly failure, retry, double click, reload, undo and roles OK')
   await context.close()
  await browser.close()
asyncio.run(main())
