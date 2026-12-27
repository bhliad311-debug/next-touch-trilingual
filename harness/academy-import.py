import asyncio,os
from playwright.async_api import async_playwright,expect
B='http://127.0.0.1:8099'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
  ctx=await browser.new_context(viewport={'width':360,'height':740});page=await ctx.new_page();page.set_default_timeout(8000)
  errors=[]
  page.on('pageerror',lambda error:errors.append(str(error)))
  page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and 'same key' in msg.text else None)
  await page.add_locator_handler(page.get_by_test_id("release-close"), lambda: page.get_by_test_id("release-close").click())
  async def route(r):
   if r.request.url.startswith(B+'/'): await r.continue_()
   else: await r.abort()
  await page.route('**/*',route);await page.goto(B+'/');await page.evaluate("window.__harness.signIn('owner')");await page.evaluate("window.__go('/training')");await page.locator('[data-area=learn]').click()
  box=page.get_by_test_id('academy-draft-import');await expect(box).to_be_visible();await box.locator('summary').click()
  for n in range(1):
   await box.get_by_role('button',name='שמירת טיוטה').first.click()
   await expect(box.get_by_role('button',name='כבר קיים')).to_have_count(n+1)
   await expect(box.get_by_role('status')).to_contain_text('הטיוטה נשמרה')
  batch=box.get_by_test_id('academy-save-all')
  await batch.evaluate('b=>{b.click();b.click()}')
  await expect(box.get_by_role('button',name='כבר קיים')).to_have_count(5)
  await expect(batch).to_be_disabled()
  await expect(box.get_by_test_id('draft-languages').locator('span')).to_have_count(15)
  assert await page.evaluate("window.__harness.state.calls.filter(x=>x==='saveAcademyDraft').length===5")
  assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors,errors
  print('Synthetic owner saved five drafts, duplicates disabled; no real service accessed')
  await browser.close()
asyncio.run(main())
