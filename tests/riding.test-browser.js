/**
 * End-to-end test of the alternative opening order, horseback controls and
 * training bout. Start Vite first, or set QA_URL to a running browser build.
 * Inputs go through Playwright. The metrics interface is read-only.
 */
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

const url=new URL(process.env.QA_URL||'http://127.0.0.1:5173/')
url.searchParams.set('metrics','')
const root=fileURLToPath(new URL('../',import.meta.url))
const output=resolve(root,process.env.QA_FRAMES||'screenshots')
await mkdir(output,{recursive:true})
const browser=await chromium.launch({headless:true,channel:process.env.QA_BROWSER||'chrome'})
const recording=process.env.RECORD_DIR
const page=await browser.newPage({viewport:recording?{width:1280,height:720}:{width:1600,height:900},
  recordVideo:recording?{dir:recording,size:{width:1280,height:720}}:undefined})
// Tee the game's own audio output. No microphone or desktop capture is involved.
if(recording)await page.addInitScript(()=>{
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(dest,...rest){
    if(dest===this.context.destination&&!window.audioLog){
      let stream=this.context.createMediaStreamDestination()
      connect.call(this,stream)
      let recorder=new MediaRecorder(stream.stream),chunks=[]
      recorder.ondataavailable=e=>chunks.push(e.data)
      window.audioLog={recorder,chunks,at:performance.now()}
      recorder.start(500)
    }
    return connect.call(this,dest,...rest)
  }
})
const issues=[]
page.on('pageerror',err=>issues.push(err.message))
page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
page.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+r.url())})
const read=()=>page.evaluate(()=>window.readScene())
const action=id=>page.locator('[data-action="'+id+'"]').first().click()
const wait=(check,arg=null,timeout=15000)=>page.waitForFunction(check,arg,{timeout})
const key=id=>page.keyboard.press(id)
const capture=name=>page.screenshot({path:resolve(output,name+'.png')})
const idle=()=>wait(()=>window.readScene().player.speed<.1&&window.readScene().player.grounded)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const log=(label,s)=>console.log(label,JSON.stringify({
  x:+s.player.x.toFixed(2),z:+s.player.z.toFixed(2),y:+s.player.y.toFixed(2),
  speed:+s.player.speed.toFixed(2),hp:s.player.hp,mounted:s.player.mounted,opponent:s.enemy?.hp
}))

// Feedback control uses world coordinates instead of sleeps, so walking and
// braking run at the game clock's pace even when the browser draws slowly.
async function move(axis,destination){
  const dir=Math.sign(destination-(await read()).player[axis])
  const code=axis==='x'?(dir>0?'d':'a'):(dir>0?'s':'w')
  await page.keyboard.down(code)
  await wait(([axis,dest,dir])=>(window.readScene().player[axis]-dest)*dir>=-.24,[axis,destination,dir])
  await page.keyboard.up(code)
  await idle()
}
try{
  await page.goto(url.href,{waitUntil:'domcontentloaded'})
  await wait(()=>window.readScene?.().mode==='menu',null,60000)
  if(recording)await page.waitForTimeout(2600)
  await action('new')
  if(recording){
    await page.waitForTimeout(3800)
    await key('Space');await page.waitForTimeout(3700)
    await key('Space');await page.waitForTimeout(2600)
    await key('Space');await page.waitForTimeout(2600)
  }
  await action('skip')
  if(recording)await page.waitForTimeout(1600)
  await action('choose-scout')
  await action('issue')
  await action('rest')
  await action('dawn')
  await wait(()=>window.readScene().mode==='play')
  const start=await read()
  assert.equal(start.stage,'free')
  assert.ok(start.hour>=6&&start.hour<7)

  // Walk past the hearth and poles to the horse, then jump while moving.
  if(recording)await page.waitForTimeout(2100)
  await move('x',2.63)
  await move('z',-4.93)
  const approach=await read()
  log('approach',approach)
  assert.ok(distance(approach.player,approach.horse)<2.9)
  await key('f')
  await wait(()=>window.readScene().player.mounted)
  await page.mouse.move(670,450)
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('w')
  await wait(()=>window.readScene().player.z< -5.33)
  await key('Space')
  await wait(()=>!window.readScene().player.grounded&&window.readScene().player.y>.44)
  await wait(()=>window.readScene().player.z< -6.34)
  const ride=await read()
  await page.keyboard.up('w')
  await page.keyboard.up('ShiftLeft')
  await page.mouse.down({button:'middle'})
  await page.mouse.move(200,392,{steps:3})
  await wait(n=>window.readScene().stats.frames>=n,ride.stats.frames+6)
  if(!recording)await capture('horseback')
  await page.mouse.move(670,450,{steps:3})
  await page.mouse.up({button:'middle'})
  await key('Escape')
  await action('play')
  log('riding jump',ride)
  assert.ok(ride.player.mounted&&!ride.player.grounded&&ride.player.speed>3)
  assert.ok(ride.player.horseStamina<90)
  assert.ok(distance(ride.player,ride.horse)<.04)
  await idle()
  await key('f')
  await wait(()=>!window.readScene().player.mounted)
  const foot=await read()
  log('dismount',foot)
  assert.ok(distance(foot.player,foot.horse)>.75)
  if(Math.abs(foot.player.z+10.35)>.35)await move('z',-10.35)
  await move('x',10.78)
  const ring=await read()
  log('training ring',ring)
  assert.ok(distance(ring.player,{x:13,z:-10})<3.7)
  await key('e')
  await wait(()=>window.readScene().enemy?.hp===80)
  await page.mouse.move(1040,450)
  await page.mouse.down({button:'right'})
  await wait(()=>window.readScene().player.block>.9)
  await wait(()=>window.readScene().player.stamina<=92)
  const guard=await read()
  assert.equal(guard.player.hp,ring.player.hp)
  log('defended',guard)
  await page.mouse.move(475,392,{steps:5})
  await page.mouse.wheel(0,-120)
  await page.locator('#toast.show').waitFor({state:'hidden'})
  await page.mouse.up({button:'right'})
  // The first swing is a normal mouse attack. Subsequent presses exercise
  // recovery, repeated heavy attacks and the actual bout-completion event.
  await page.mouse.down({button:'left'})
  await page.mouse.up({button:'left'})
  await wait(()=>window.readScene().player.attack>.29)
  if(!recording)await capture('sparring')
  await wait(()=>window.readScene().enemy?.hp<80)
  log('first contact',await read())
  let attacks=1
  while(attacks<12){
    await wait(()=>!window.readScene().enemy||!window.readScene().player.attack)
    const current=await read()
    if(!current.enemy||current.enemy.hp<=0)break
    await key('r')
    await wait(()=>!window.readScene().enemy||window.readScene().player.attack>0)
    attacks++
  }
  await wait(()=>!window.readScene().enemy)
  const end=await read()
  assert.equal(end.mode,'play')
  assert.ok(end.player.hp>0)
  assert.match(await page.locator('#toast').innerText(),/ازدادت|Bout won/)
  assert.deepEqual(issues,[])
  log('bout won',end)
  console.log('PASS',browser.version(),attacks+' inputs',end.stats.frames+' rendered frames')
}catch(err){
  console.error(issues,await read().catch(()=>null))
  throw err
}finally{
  if(recording){
    await page.waitForTimeout(1800)
    const result=await page.evaluate(async()=>{
      const {recorder,chunks,at}=window.audioLog
      await new Promise(resolve=>{recorder.onstop=resolve;recorder.stop()})
      const src=await new Promise(resolve=>{
        let reader=new FileReader()
        reader.onloadend=()=>resolve(reader.result)
        reader.readAsDataURL(new Blob(chunks))
      })
      return {src,at,now:performance.now()}
    }).catch(()=>null)
    if(result){
      await writeFile(resolve(recording,'sound.webm'),Buffer.from(result.src.split(',')[1],'base64'))
      await writeFile(resolve(recording,'time.json'),JSON.stringify({at:result.at,now:result.now}))
    }
    await page.close()
    await page.video().saveAs(resolve(recording,'play.webm'))
  }
  await browser.close()
}
