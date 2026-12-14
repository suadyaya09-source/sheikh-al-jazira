/**
 * Run from the package root after npm install with node tests/settlement-qa.js
 * Set QA_BROWSER to msedge or chromium for alternative Playwright channels.
 * Optional QA_FRAMES names a folder for unpopulated scene inspection frames.
 * The in-memory fixture loads the same terrain, sky and architectural assets as the game.
 */
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root=fileURLToPath(new URL('../',import.meta.url))
const channel=process.env.QA_BROWSER || 'chrome'
const cacheDir=process.env.QA_CACHEDIR || resolve(root,'node_modules/.vite-scene-qa-'+channel)
const frames=process.env.QA_FRAMES
let fixture
const server=await createServer({
  root,configFile:false,cacheDir,
  server:{host:'127.0.0.1',port:15717,hmr:false},
  plugins:[{
    name:'scene-test-document',
    configureServer(server) {
      server.middlewares.use('/__scene-test.html',(req,res)=>{
        res.setHeader('Content-Type','text/html')
        res.end(fixture)
      })
    }
  }],
  optimizeDeps:{entries:['src/land.js','src/sky.js','src/settlement.js','src/sim-navigation.js']},
  logLevel:'error'
})
let browser
try {
  await server.listen()
  const port=server.httpServer.address().port
  browser=await chromium.launch({headless:true,channel})
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
    if(message.type()==='error'||message.text().includes('Multiple instances of Three'))errors.push(message.text())
  })
  page.on('response',response=>{ if(response.status()>=400) errors.push(response.status()+' '+response.url()) })
  fixture=await server.transformIndexHtml('/__scene-test.html',`
    <style>body{margin:0}canvas{display:block}</style>
    <link rel="icon" href="data:,">
    <script type="module">
      import * as T from 'three'
      import { landscape, height } from '/src/land.js'
      import { buildSettlement } from '/src/settlement.js'
      import { atmosphere } from '/src/sky.js'
      import { createNavigation } from '/src/sim-navigation.js'
      window.modules={T,landscape,height,buildSettlement,atmosphere,createNavigation}
    </script>
  `)
  await page.goto('http://127.0.0.1:'+port+'/__scene-test.html',{waitUntil:'networkidle'})
  assert.deepEqual(errors,[],'Loading scene modules '+errors.join(' '))
  const setup=await page.evaluate(async()=>{
    const {T,landscape,height,buildSettlement,atmosphere,createNavigation}=window.modules
    const scene=new T.Scene()
    const camera=new T.PerspectiveCamera(53,16/9,.075,650)
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    renderer.toneMapping=T.ACESFilmicToneMapping
    renderer.shadowMap.type=T.PCFSoftShadowMap
    renderer.setSize(960,540)
    document.body.appendChild(renderer.domElement)
    const boxes=[]
    const add=(x,z,w,d,h,ry=0,y=height(x,z))=>boxes.push({x,z,w,d,h,ry,y})
    const sky=atmosphere(scene,renderer)
    const land=await landscape(scene,add)
    const began=performance.now()
    const town=buildSettlement(scene,height,add)
    const buildMs=performance.now()-began
    const nav=createNavigation(height,boxes)
    const checks=[],failure=[]
    const check=(condition,name)=>{checks.push(name);if(!condition) failure.push(name)}
    check(boxes.every(b=>Object.values(b).every(Number.isFinite)&&b.w>0&&b.d>0&&b.h>0),'positive finite world colliders')
    let triangles=0
    const textures=new Set()
    for(const mesh of town.group.children) {
      const g=mesh.geometry
      const positions=g.attributes.position
      g.computeBoundingSphere()
      if(!Number.isFinite(g.boundingSphere.radius)||!positions.array.every(Number.isFinite))failure.push('invalid coordinates on '+mesh.name)
      if(g.index&&!g.index.array.every(index=>index<positions.count))failure.push('invalid indices on '+mesh.name)
      if(g.attributes.normal&&!g.attributes.normal.array.every(Number.isFinite))failure.push('invalid normals on '+mesh.name)
      if(mesh.material.map)textures.add(mesh.material.map)
      if(mesh.isMesh) triangles+=(g.index?.count||positions.count)/3
    }
    check(triangles>10000&&triangles<260000,'architectural triangle budget')
    check(textures.size>=7&&Array.from(textures).every(t=>t.image.width>=256&&t.image.height>=256),'procedural cloth and surface maps')
    const routes=[
      ['mounted through both gates',0,-3,0,-81,.71],
      ['north exit to valley',0,-80,66,-93,.75],
      ['approach camp horse',0,-3,5,-5,.64],
      ['enter training ground',0,-3,13,-10,.34],
      ['reach merchant',0,-42,4,-42,.34],
      ['reach well from east',0,-45,-5.3,-45,.34],
      ['enter west hall',-9.4,-46.92,-14,-46.92,.34],
      ['enter east hall',9.4,-46.92,14,-46.92,.34],
      ['walk inside council tent',1.5,3.9,1.5,9.6,.34],
      ['stable aisle',8,-16.7,8,-20.1,.64]
    ]
    for(const [name,...route] of routes)check(nav.clear(...route),name)
    const barriers=[
      ['well masonry',-4.9,-45,-9,-45,.34],
      ['western gate tower',-5.93,-24,-5.93,-32,.34],
      ['eastern gate tower',5.93,-24,5.93,-32,.34],
      ['outer wall',31,-42,37,-42,.34],
      ['council tent back wall',1.5,9.6,1.5,13,.34],
      ['training rail',13,-10,22,-10,.34],
      ['merchant counter',4,-42,7,-42,.34],
      ['valley watchtower',74,-101,85,-101,.34]
    ]
    for(const [name,...route] of barriers)check(!nav.clear(...route),'blocks '+name)
    for(const [name,x,z,X,Z,radius] of [
      ['rider travels from camp horse to arena',5,-5,13,-10,.64],
      ['pedestrian enters the market',0,-5,4,-42,.35],
      ['walk around the well',-5,-45,-9.3,-45,.35],
      ['traveller from the valley to the council',66,-93,0,-3,.35]
    ]) {
      const e={x,z,radius,yaw:0}
      let steps=0,visited=true
      while(Math.hypot(e.x-X,e.z-Z)>.09&&steps++<1000) {
        nav.navigate(e,X,Z,4,.12)
        if(visited&&!nav.clear(e.x,e.z,e.x,e.z,radius)) {
          visited=false
          failure.push('obstructed '+e.x+','+e.z+' nearby: '+JSON.stringify(boxes.filter(b=>Math.hypot(b.x-e.x,b.z-e.z)<Math.hypot(b.w*.5,b.d*.5)+radius*1.5)))
        }
      }
      check(visited&&Math.hypot(e.x-X,e.z-Z)<=.09,name+' stopped at '+[e.x,e.z]+' after '+steps+' frames, unobstructed='+visited)
    }
    const gl=renderer.getContext()
    const sample=document.createElement('canvas')
    sample.width=120;sample.height=68
    const ctx=sample.getContext('2d',{willReadFrequently:true})
    window.checkView=([x,y,z,X,Y,Z,hour,preset,weather])=>{
      const player=new T.Vector3(X,Y,Z)
      camera.position.set(x,y,z)
      camera.lookAt(player)
      const night=sky(13,hour,camera,player,weather,preset,true)
      land(13,.72,camera.position,preset)
      town.update(13,.72,night)
      renderer.render(scene,camera)
      ctx.drawImage(renderer.domElement,0,0,sample.width,sample.height)
      const {data}=ctx.getImageData(0,0,sample.width,sample.height)
      let sum=0,sum2=0,warm=0,black=0
      for(let i=0;i<data.length;i+=4){
        const l=(data[i]*.299+data[i+1]*.587+data[i+2]*.114)
        sum+=l;sum2+=l*l
        if(data[i]>data[i+2]+24)warm++
        if(l<4)black++
      }
      const n=data.length/4
      return {luma:sum/n,contrast:Math.sqrt(sum2/n-(sum/n)**2),warm:warm/n,black:black/n,
        calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
        textures:renderer.info.memory.textures,geometry:renderer.info.memory.geometries,
        lost:gl.isContextLost(),glError:gl.getError()}
    }
    return {checks:checks.length,failure,boxes:boxes.length,meshes:town.group.children.length,
      triangles,materialMaps:textures.size,buildMs:Math.round(buildMs)}
  })
  console.log(channel,browser.version(),JSON.stringify(setup))
  assert.deepEqual(setup.failure,[],'Generated world regressions '+setup.failure.join(', '))
  const views={
    'camp-day':[.3,2.3,3.8,0,1.67,-8,7.1,2,'clear'],
    'camp-night':[.3,2.3,3.8,0,1.67,-8,1,2,'clear'],
    'council':[1.7,1.3,-3.5,0,1.64,3,1,1,'clear'],
    'gate':[-1.8,2,-16,0,4.71,-28,9,2,'clear'],
    'market':[1,2,-32,-2,2,-44,8,1,'clear'],
    'pottery':[-1,1.4,-37,-7,1.31,-35,8,2,'clear'],
    'interior':[10.7,1.52,-46.9,14,1.36,-47,12,1,'clear'],
    'well':[-2,1.6,-41,-7,1.4,-45,10,2,'clear'],
    'training':[5,2.1,-11,14,1.5,-10,9,0,'clear'],
    'valley':[51,2,-89,72,4,-94,7.4,2,'clear'],
    'valley-night':[51,2,-89,72,4,-94,2.4,1,'clear'],
    'dust':[.3,2.3,3.8,0,1.67,-8,7.1,1,'dust'],
    'rain':[.3,2.3,3.8,0,1.67,-8,7.1,1,'rain']
  }
  if(frames)await mkdir(frames,{recursive:true})
  const metrics={}
  for(const [name,args] of Object.entries(views)) {
    const m=await page.evaluate(a=>window.checkView(a),args)
    metrics[name]=m
    assert.equal(m.glError,0,name+' WebGL error')
    assert.ok(!m.lost&&m.calls>10&&m.triangles>10000,name+' incomplete renderer')
    assert.ok(m.contrast>8&&m.luma>8&&m.luma<245&&m.black<.6,name+' image is blank or badly exposed')
    if(frames)await page.screenshot({path:resolve(frames,name+'.png')})
  }
  assert.ok(metrics['camp-day'].luma>metrics['camp-night'].luma+20,'night and day should be distinct')
  assert.ok(metrics['camp-day'].warm>metrics['camp-night'].warm,'warm daytime palette')
  assert.ok(metrics.dust.contrast<metrics['camp-day'].contrast,'dust should reduce visibility')
  assert.ok(Math.abs(metrics.rain.luma-metrics['camp-day'].luma)>3,'rain should change illumination')
  const repeat=await page.evaluate(a=>window.checkView(a),views['camp-day'])
  assert.ok(Math.abs(repeat.luma-metrics['camp-day'].luma)<1.5,'deterministic daylight after quality switches')
  const last=await page.evaluate(a=>{
    let m
    for(let i=0;i<8;i++)m=window.checkView(a)
    return m
  },views['camp-day'])
  assert.equal(last.geometry,repeat.geometry,'geometry leaked during steady rendering')
  assert.equal(last.textures,repeat.textures,'texture leaked during steady rendering')
  assert.deepEqual(errors,[],'Browser errors '+errors.join(' '))
  console.log('PASS',setup.checks,'layout checks,',Object.keys(views).length,'rendered views, day/night/weather contrast, preset recovery and stable renderer resource counts')
} finally {
  await browser?.close()
  await server.close()
}
