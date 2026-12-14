import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import os from 'node:os'

const browser=await chromium.launch({channel:process.env.QA_BROWSER||'chrome',headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']})
const page=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1})
const results={browser:browser.version(),CPU:os.cpus()[0].model,platform:os.platform()+' '+os.release(),ramGB:Math.round(os.totalmem()/2**30),viewport:'1920 x 1080',samples:[]}
const click=id=>page.locator('[data-action="'+id+'"]').last().click()
const key=id=>page.keyboard.press(id)
const wait=ms=>page.waitForTimeout(ms)
try{
  await mkdir('reports',{recursive:true})
  await page.addInitScript(()=>{function first(){if(window.readScene?.().stats.frames>0){window.menuFrame=performance.now();return}requestAnimationFrame(first)}first()})
  await page.goto((process.env.QA_URL||'http://127.0.0.1:4173/')+'?metrics',{waitUntil:'networkidle'})
  await page.waitForFunction(()=>window.readScene?.().mode==='menu')
  results.startup=await page.evaluate(()=>{
    const nav=performance.getEntriesByType('navigation')[0]
    return {domContentLoadedMs:Math.round(nav.domContentLoadedEventEnd),firstMenuFrameMs:Math.round(window.menuFrame||performance.now()),jsHeapMiB:Math.round((performance.memory?.usedJSHeapSize||0)/1048576)}
  })
  results.gpu=await page.evaluate(()=>{
    const gl=document.getElementById('world').getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info')
    return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  })
  console.log(results)
  await click('new');await key('Escape');await click('play')
  for(const [level,name] of [[2,'High'],[1,'Medium'],[0,'Low'],[3,'Ultra'],[4,'Cinematic']]){
    await key('Escape');await click('options');await page.locator('select').selectOption(''+level)
    await click('pause');await click('play')
    await wait(1350)
    const sample=await page.evaluate(async name=>{
      const view=document.getElementById('world'),start=window.readScene(),deltas=[]
      let begin=performance.now(),last=begin
      while(last-begin<4500){
        await new Promise(requestAnimationFrame)
        const now=performance.now()
        deltas.push(now-last);last=now
      }
      let end=window.readScene()
      deltas.sort((a,b)=>a-b)
      return {name,buffer:[view.width,view.height],seconds:+((last-begin)/1000).toFixed(3),frames:deltas.length,
        fps:+(deltas.length*1000/(last-begin)).toFixed(1),medianMs:+deltas[Math.floor(deltas.length*.5)].toFixed(2),p95Ms:+deltas[Math.floor(deltas.length*.95)].toFixed(2),
        triangles:end.stats.triangles,calls:end.stats.draws,jsHeapMiB:Math.round((performance.memory?.usedJSHeapSize||0)/1048576),resources:[start.memory,end.memory]}
    },name)
    results.samples.push(sample);console.log(sample)
  }
  await writeFile('reports/performance.json',JSON.stringify(results,null,2))
}finally{await browser.close()}
