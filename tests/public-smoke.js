import {chromium} from 'playwright'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const root=process.env.QA_URL||'https://suadyaya09-source.github.io/sheikh-al-jazira/'
const channel=process.env.QA_BROWSER||'chrome'
const b=await chromium.launch({headless:true,channel})
const p=await b.newPage({viewport:{width:1440,height:810}})
const faults=[],assets={},detail={root,channel,version:b.version(),assets,faults}
const click=id=>p.locator('[data-action="'+id+'"]').last().click({timeout:40000})
const key=k=>p.keyboard.press(k)
p.on('response',r=>{
  if(!r.ok()&&r.status()!==304)faults.push([r.url(),r.status()])
  assets[new URL(r.url()).pathname.split('/').at(-1)]=r.status()
})
p.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,200))})
p.on('pageerror',e=>faults.push(e.message))
await p.addInitScript(()=>{
  let Base=window.AudioContext
  window.AudioContext=class extends Base{constructor(...args){super(...args);window.gameAudio=this}}
})
try{
  await mkdir('reports',{recursive:true});await mkdir('screenshots',{recursive:true})
  const response=await p.goto(root,{waitUntil:'networkidle',timeout:60000})
  detail.httpStatus=response.status()
  assert.equal(detail.httpStatus,200)
  await p.waitForSelector('[data-action="new"]',{timeout:45000})
  detail.entry=await p.locator('script[type=module]').getAttribute('src')
  const bundle=await p.request.get(new URL(detail.entry,root).href)
  const digest=a=>createHash('sha256').update(a).digest('hex')
  detail.sha256=digest(await bundle.body())
  detail.matchesLocalBundle=detail.sha256===digest(await readFile('dist/'+detail.entry))
  assert(detail.matchesLocalBundle)
  await p.waitForTimeout(850)
  await click('new')
  await p.waitForSelector('.film')
  await p.waitForTimeout(1450)
  detail.audio=await p.evaluate(()=>window.gameAudio?.state)
  assert.equal(detail.audio,'running')
  await key('Escape')
  await click('choose-plan');await click('issue')
  await p.waitForSelector('.film');await key('Escape')
  await p.waitForSelector('#hud:not([hidden])')
  assert.match(await p.locator('#objective').innerText(),/الذئاب/)
  await p.keyboard.down('w');await p.waitForTimeout(3200);await p.keyboard.up('w')
  await p.waitForTimeout(300)
  await p.screenshot({path:'screenshots/live-'+channel+'.jpg',quality:93})
  await key('Escape');await click('saves');await click('save')
  const state=()=>p.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('sheikh.1215.manual')).data))
  const pos=await state()
  detail.savedPosition=pos.at
  assert(pos.at[1]<-1)
  await p.reload({waitUntil:'networkidle',timeout:60000})
  await click('saves');await click('load-manual')
  await p.waitForSelector('#hud:not([hidden])')
  await key('Escape');await click('saves');await click('save')
  detail.restoredPosition=(await state()).at
  assert(Math.abs(detail.savedPosition[1]-detail.restoredPosition[1])<.4)
  for(let file of ['wadi.glb','wind.png','sand.png','emblem.svg'])assert(assets[file]===200||assets[file]===304,file)
  assert(Object.keys(assets).some(k=>k.endsWith('.woff2')))
  assert.deepEqual(faults,[])
  detail.passed=true
}finally{
  await b.close()
  await writeFile('reports/public-'+channel+'.json',JSON.stringify(detail,null,2))
  console.log(detail)
}
