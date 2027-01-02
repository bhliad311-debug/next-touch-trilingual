import asyncio, os, json
from pathlib import Path
from playwright.async_api import async_playwright,expect
B='http://127.0.0.1:8099'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(**({'executable_path': os.environ['CHROMIUM_PATH']} if os.environ.get('CHROMIUM_PATH') else {}))
  for lang in ['he','en','ru']:
   ctx=await browser.new_context(viewport={'width':360,'height':740});page=await ctx.new_page();page.set_default_timeout(7000);errors=[]
   await page.add_locator_handler(page.get_by_test_id("release-close"), lambda: page.get_by_test_id("release-close").click())
   await page.add_locator_handler(page.locator('.nt-welcome-bar button'), lambda: page.locator('.nt-welcome-bar button').click())
   page.on('pageerror',lambda e:errors.append(str(e)))
   async def route(r):
    if r.request.url.startswith(B+'/'): await r.continue_()
    else: await r.abort()
   await page.route('**/*',route);await page.goto(B+'/');await page.evaluate("window.__harness.signIn('player')")
   await page.locator('.locale-select').select_option(lang)
   await page.evaluate("window.__go('/training')")
   await page.locator('[data-area=learn]').click()
   names={'he':['הכדור הראשון','למה מסתובבים?','קבלת הגשה ביחד','תפקידים בכדורעף','מתחילים לתקוף'],'en':['The first rally','Why rotate?','Serve receive together','Volleyball roles','Starting to attack'],'ru':['Первый розыгрыш','Зачем нужен переход?','Приём подачи вместе','Амплуа в волейболе','Начинаем атаковать']}
   path=page.get_by_test_id('beginner-path');await expect(path.locator('li')).to_have_count(5)
   meter=path.get_by_role('progressbar')
   await expect(meter).to_have_attribute('aria-valuenow','0')
   await expect(meter).to_have_attribute('aria-valuemax','5')
   await path.get_by_test_id('academy-next').click()
   slugs=['first_rally','rotation_basics','serve_receive','roles','attack_foundations']
   for index,title in enumerate(names[lang]):
    quiz=json.loads((Path(__file__).resolve().parents[1]/'docs'/'academy'/(slugs[index]+'.json')).read_text())[lang]['quiz'][0]
    second=json.loads((Path(__file__).resolve().parents[1]/'docs'/'academy'/(slugs[index]+'.json')).read_text())[lang]['quiz'][1]
    other=page.get_by_role('radio',name=second['o'][second['a']],exact=True)
    right=page.get_by_role('radio',name=quiz['o'][quiz['a']],exact=True)
    wrong=page.get_by_role('radio',name=quiz['o'][(quiz['a']+1)%len(quiz['o'])],exact=True)
    await expect(page.locator('fieldset input:checked')).to_have_count(0)
    await expect(page.get_by_role('heading',name=title)).to_be_visible()
    if title==names[lang][1]:
     illustration=page.get_by_test_id('rotation-illustration');await expect(illustration).to_be_visible();await expect(illustration.locator('[role=img]')).to_have_attribute('dir','ltr')
     practice=page.get_by_test_id('court-challenge');await expect(practice).to_be_visible();await practice.locator('button').first.click();await expect(practice.locator('[data-zone]')).to_have_count(6);await practice.locator('[data-zone="2"]').click()
    if title==names[lang][2]:
     illustration=page.get_by_test_id('illustration-receive');await expect(illustration).to_be_visible();await expect(illustration.locator('figcaption')).not_to_be_empty();await expect(illustration.locator('[role=img]')).to_have_attribute('dir','ltr')
    if title==names[lang][4]:
     illustration=page.get_by_test_id('illustration-attack');await expect(illustration).to_be_visible();
     if lang=='he': await illustration.screenshot(path='../academy-attack-visual.png')
     await expect(illustration.locator('figcaption')).not_to_be_empty();await expect(illustration.locator('[role=img]')).to_have_attribute('dir','ltr')
     practice=page.get_by_test_id('play-lab');await expect(practice).to_be_visible();await practice.locator('button').first.click();await expect(practice.locator('[data-target]')).to_have_count(6);await practice.locator('[data-target="2"]').click()
    submit=page.get_by_role('button',name={'he':'סיום השיעור','en':'Complete lesson','ru':'Завершить урок'}[lang],exact=True)
    await expect(submit).to_be_disabled()
    if index==0:
     await wrong.check()
     await expect(submit).to_be_disabled()
     await other.check()
     await page.evaluate('window.__harness.state.failNext=true')
     await submit.click()
     await expect(page.locator('article [role=alert]')).to_be_visible()
     await expect(page.get_by_test_id('academy-action')).to_have_count(0)
     await submit.click()
     await expect(page.locator('text=1/2')).to_be_visible()
     await page.get_by_test_id('academy-retry').click()
     await expect(submit).to_be_disabled()
    # Leave a mistake outstanding to check targeted review after the fifth lesson.
    await other.check()
    await (wrong if index==2 else right).check()
    await submit.click()
    await expect(page.locator('text=1/2' if index==2 else 'text=2/2')).to_be_visible()
    action=page.get_by_test_id('academy-action')
    await expect(action.get_by_role('progressbar')).to_have_attribute('aria-valuenow',str(index+1))
    assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if index==0:
     await page.evaluate("window.__go('/')")
     today=page.get_by_test_id('academy-today')
     await expect(today.get_by_test_id('academy-next')).to_contain_text(names[lang][1])
     await today.get_by_test_id('academy-next').click()
     await expect(page.get_by_role('heading',name=names[lang][1])).to_be_visible()
     await page.reload()
     await page.locator('.locale-select').select_option(lang)
     await expect(page.get_by_role('heading',name=names[lang][1])).to_be_visible()
    elif index<4:
     await expect(action.get_by_test_id('academy-next')).to_contain_text(names[lang][index+1])
     await action.get_by_test_id('academy-next').click()
    else:
     await expect(action.get_by_role('status')).to_be_visible()
     await expect(action.get_by_test_id('academy-next')).to_contain_text(names[lang][2])
     await action.get_by_test_id('academy-next').click()
     await expect(page.get_by_role('heading',name=names[lang][2])).to_be_visible()
     review=json.loads((Path(__file__).resolve().parents[1]/'docs'/'academy'/'serve_receive.json').read_text())[lang]['quiz'][0]
     await page.get_by_role('radio',name=review['o'][review['a']],exact=True).check()
     followup=json.loads((Path(__file__).resolve().parents[1]/'docs'/'academy'/'serve_receive.json').read_text())[lang]['quiz'][1]
     await page.get_by_role('radio',name=followup['o'][followup['a']],exact=True).check()
     await submit.click()
     await expect(action.get_by_role('status')).to_be_visible()
     await expect(action.get_by_test_id('academy-next')).to_have_count(0)
     await action.get_by_role('button').click()
   await expect(meter).to_have_attribute('aria-valuenow','5')
   await page.reload()
   await page.locator('.locale-select').select_option(lang)
   await expect(meter).to_have_attribute('aria-valuenow','5')
   await expect(path.get_by_test_id('academy-next')).to_have_count(0)
   await expect(path.locator('li')).to_have_count(5)
   assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   await page.set_viewport_size({'width':390,'height':1000})
   await path.evaluate("node=>node.scrollIntoView({block:'center'})")
   await page.wait_for_timeout(400)
   await path.screenshot(path='/tmp/academy-done-'+lang+'.png')
   assert not errors,errors
   print(lang,'five lessons, failure, retry, home, reload, progress and layout passed')
   await ctx.close()
  await browser.close()
asyncio.run(main())
