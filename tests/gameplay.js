import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.QA_URL||'http://127.0.0.1:4173/'
const channel=process.env.QA_BROWSER||'chrome'
const browser=await chromium.launch({channel,headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:1600,height:900}})
const problems=[],report={browser:browser.version(),channel,steps:[],errors:problems}
page.on('pageerror',e=>problems.push(e.message))
page.on('console',m=>{if(m.type()==='error')problems.push(m.text().slice(0,400))})
page.on('response',r=>{if(!r.ok()&&r.status()!==304)problems.push(r.status()+' '+r.url().split('/').at(-1))})
const wait=t=>page.waitForTimeout(t)
const click=async id=>page.locator('[data-action="'+id+'"]').last().click({timeout:15000})
const press=k=>page.keyboard.press(k)
const state=()=>page.evaluate(()=>window.readScene())
const record=what=>{report.steps.push(what);console.log(what)}
const check=async mode=>{
  await page.waitForFunction(m=>document.body.dataset.mode===m,mode,{timeout:45000})
  assert.equal((await state()).mode,mode)
}
const capture=async name=>{
  if(process.env.QA_NO_CAPTURES)return
  await wait(400)
  await page.screenshot({path:'screenshots/'+name+'.jpg',quality:94})
}
async function move(key,axis,goal){
  let d=Math.sign(goal-(await state()).player[axis])
  await page.keyboard.down(key)
  try{
    await page.waitForFunction(([a,b,sign])=>sign*(window.readScene().player[a]-b)>=0,[axis,goal,d],{timeout:47000})
  }finally{await page.keyboard.up(key)}
  await wait(240)
}
try{
  await mkdir('screenshots',{recursive:true});await mkdir('reports',{recursive:true})
  await page.goto(base+'?metrics',{waitUntil:'networkidle'})
  await check('menu');await wait(1450);await capture('01-title')
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl')
  await click('lang');assert.equal(await page.locator('html').getAttribute('dir'),'ltr')
  await click('options')
  for(let v of ['0','1','3','4','2']){
    await page.locator('select').selectOption(v);await wait(270)
    assert.equal(await page.locator('select').inputValue(),v)
  }
  await click('menu');await click('controls');await click('bind-walk');await press('b')
  assert.equal(await page.locator('[data-action=bind-walk]').innerText(),'B')
  await click('reset');await click('menu');await click('lang')
  record('Arabic RTL and English LTR, five graphics settings, rebind and reset')
  await click('new');await check('film');await wait(1000);await capture('02-coffee')
  await press('Space');await wait(230)
  assert.match(await page.locator('main').innerText(),/500/);await capture('03-messenger')
  await press('Space');await capture('03a-ibrahim');await press('Space');await capture('03b-mohammed')
  await press('Escape');await check('council')
  await page.locator('input[name=order]').fill('اعرض حالة الخزينة');await press('Enter');await check('tribe')
  assert.match(await page.locator('main').innerText(),/8,000/)
  await click('council')
  await page.locator('input[name=order]').fill('خطة سعود');await press('Enter')
  assert.equal(await page.locator('button.active').count(),1)
  await capture('04-council')
  await click('issue');await check('film');await press('Escape');await check('play')
  assert.equal((await state()).stage,'well')
  record('Opening cinematic, subtitles, offline treasury query, canonical order and muster')
  await wait(3100);await capture('05-night-camp')
  await press('m');await check('map')
  await page.locator('[data-place=well]').click();await check('play')
  await page.keyboard.down('Shift');await move('w','z',-41.5);await page.keyboard.up('Shift')
  await capture('06-market')
  await move('d','x',3.2);await press('e');await check('shop')
  await click('buytack');await click('food');await click('camel')
  assert.match(await page.locator('main').innerText(),/7,865/)
  await press('Escape');await press('i');await check('inventory')
  await click('tack');await click('tack');await press('i')
  record('Map target, sprint through gate, buy saddle and dates, sell camel, change tack')
  await move('a','x',-4.7);await press('e');await check('talk')
  assert.equal((await state()).stage,'report')
  await press('Escape');await press('Escape');await check('pause');await click('saves');await click('save')
  const pos=(await state()).player
  await page.reload({waitUntil:'networkidle'});await check('menu');await click('saves');await click('load-manual');await check('play')
  const after=await state()
  assert.equal(after.stage,'report');assert(Math.hypot(pos.x-after.player.x,pos.z-after.player.z)<.25)
  record('Well objective, manual save, browser reload, position and objective restored')
  await press('t');await check('tribe');assert.match(await page.locator('main').innerText(),/7,865/);await press('t')
  // The saved pose faces west after walking left. Use the camera-relative strafe key to go south.
  await move('s','x',-.42)
  await page.keyboard.down('Shift');await move('a','z',-2.9);await page.keyboard.up('Shift')
  await press('e');await check('film');await press('Escape');await check('council')
  await click('choose-question');await click('choose-watch');assert.equal(await page.locator('.choice.active').count(),2)
  await click('choose-plan2');assert.equal(await page.locator('.choice.active').count(),1)
  await click('issue');await check('result');await click('rest');await click('sunset');await check('play')
  assert.equal((await state()).stage,'free')
  record('Return to camp, scout report, combined orders, chapter two ending and rest')
  await wait(1600);await capture('07-sunset')
  await move('w','z',-13);await capture('08-gate')
  await press('p');await check('photo');await press('p')
  await press('j');await check('journal');await click('replay-intro');await check('film');await press('Escape')
  await check('journal');await press('Escape')
  assert.equal((await state()).stage,'free')
  await page.reload({waitUntil:'networkidle'});await check('menu');await click('continue');await check('play')
  assert.equal((await state()).stage,'free')
  record('Photo mode, journal, replay without state loss and continue after reload')
  await press('Escape');await click('saves')
  const exportFile=page.waitForEvent('download')
  await click('export');const file=await exportFile
  const chooser=page.waitForEvent('filechooser');await click('import')
  await (await chooser).setFiles(await file.path());await click('load-import');await check('play')
  assert.equal((await state()).stage,'free')
  record('Portable save download and validated re-import')
  if((await state()).player.z< -4)await move('s','z',-2.94)
  await press('t');await click('farm');await click('farm-invest');await press('Escape')
  await press('t');await click('recruit')
  assert.match(await page.locator('main').innerText(),/355/)
  await press('Escape');await press('e');await check('rest')
  await click('valley');await check('film');await press('Space');await press('Space');await capture('09-salem')
  await press('Escape');await check('play');assert.equal((await state()).stage,'trail')
  await page.keyboard.down('Shift')
  await move('w','z',-91.4);await move('d','x',64)
  await page.keyboard.up('Shift')
  await capture('10-lookout')
  await press('e');await check('talk')
  assert.equal((await state()).stage,'saqr')
  await press('Escape');await page.keyboard.down('Shift')
  await move('a','x',.66);await move('s','z',-2.93)
  await page.keyboard.up('Shift');await press('e');await check('film')
  await press('Escape');await check('result');assert.equal((await state()).chapter,2)
  await click('rest');await click('dawn');await check('play')
  assert.equal((await state()).stage,'free')
  record('Irrigation and recruitment, Salem interview, round trip to Wolf Valley and Saqr report')
  assert.deepEqual(problems,[])
  report.passed=true
}catch(e){
  report.passed=false;report.failure=e.message
  console.error(e,await state().catch(()=>null))
  await page.screenshot({path:'reports/failure-'+channel+'.png'}).catch(()=>{})
  process.exitCode=1
}finally{
  await writeFile('reports/gameplay-'+channel+'.json',JSON.stringify(report,null,2))
  await browser.close()
}
