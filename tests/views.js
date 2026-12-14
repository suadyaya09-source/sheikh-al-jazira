/** Browser inspection at deterministic locations via the normal portable save interface. */
import {chromium} from 'playwright'
import {fresh,decide} from '../src/story.js'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.QA_BROWSER||'chrome',headless:true})
const page=await browser.newPage({viewport:{width:1440,height:810}})
const faults=[],samples=[]
page.on('pageerror',e=>faults.push(e.message))
page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,200))})
const click=id=>page.locator('[data-action="'+id+'"]').last().click()
const press=k=>page.keyboard.press(k)
try{
  await mkdir('screenshots',{recursive:true});await mkdir('reports',{recursive:true})
  await page.goto((process.env.QA_URL||'http://127.0.0.1:4173/')+'?metrics',{waitUntil:'networkidle'})
  await click('saves')
  let landmarks=[
    ['interior',13.44,-46.9,1.57,13,'clear'],
    ['caravan-road',0,-18,3.14,6.4,'clear'],
    ['oasis',-47,-39,-1.54,8,'clear'],
    ['wadi',54,-91,1.72,7.2,'clear'],
    ['dust',0,-42,3.14,12,'dust'],
    ['rain',1.5,-12,3.14,6.62,'rain'],
    ['camp',0,1.7,3.14,2,'clear'],
    ['dunes',52,44,1.2,17.6,'clear'],
    ['gardens',25,-11,3.14,12,'clear']
  ]
  for(let [name,x,z,yaw,hour,weather] of landmarks){
    let s=fresh();decide(s,['scout']);Object.assign(s,{at:[x,z,yaw],hour,weather})
    const input=page.waitForEvent('filechooser');await click('import')
    await (await input).setFiles({name:'location.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(s))})
    await page.waitForTimeout(180);await click('load-import')
    await page.waitForFunction(v=>window.readScene().mode==='play'&&window.readScene().weather===v,weather)
    await page.waitForTimeout(3050)
    let sample=await page.evaluate(()=>window.readScene())
    assert(Math.hypot(sample.player.x-x,sample.player.z-z)<2.4,'incorrect spawn '+name)
    samples.push({name,weather,position:[sample.player.x,sample.player.y,sample.player.z],...sample.memory})
    console.log(name,sample.memory)
    await page.screenshot({path:'screenshots/view-'+name+'.jpg',quality:92})
    await press('Escape');await click('saves')
  }
  assert.deepEqual(faults,[])
  await writeFile('reports/views.json',JSON.stringify({browser:browser.version(),samples,faults},null,2))
}finally{await browser.close()}
