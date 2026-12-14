/**
 * Deterministic black-box scenarios against the production physics world.
 * Each test names its geometry, input sequence and/or expected gameplay rule.
 * Run: node --test --test-reporter=dot tests/simulation.test.js
 */
import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Object3D} from 'three'
import {createSim} from '../src/simulation.js'

const dt=1/60
const close=(a,b,tolerance,msg='')=>assert.ok(Math.abs(a-b)<=tolerance,
  (msg?msg+' | ':'')+a+' differs from '+b+' by more than '+tolerance)
const dir=yaw=>({x:Math.sin(yaw),z:Math.cos(yaw)})
const headings=Array.from({length:8},(_,i)=>i*Math.PI/4)
const rate=[30,60,90,120]
const wallSet=headings.map((_,i)=>({x:-100+i*28,z:55,w:6,d:.42,h:4,y:0,ry:i*.37}))
const steps=[.12,.19,.25,.29,.45]
const field=await createSim(()=>0,[
  ...wallSet,
  ...steps.flatMap((h,i)=>[0,1,2].map(s=>({x:-60+i*20,z:-55+s,h:h*(s+1),w:4,d:1}))),
  {x:55,z:-65,w:3,h:.4,d:6,y:1.48},
  {x:80,z:-65,w:6,h:3,d:.13}
])
const slope=(x,z)=>1.75*Math.sin(x*.105)+1.4*Math.cos(z*.15)+.03*x-.02*z
const hills=await createSim(slope,[])
after(()=>{field.dispose(); hills.dispose()})

function reset(sim,x=0,z=0,yaw=0,mounted=false) {
  sim.setMounted(false)
  sim.teleport(x,z)
  const p=sim.player
  Object.assign(p,{yaw,hp:100,stamina:100,horseStamina:100})
  if (mounted) assert.ok(sim.setMounted(true))
  return p
}
function point(b,x,z) {
  const c=Math.cos(b.ry),s=Math.sin(b.ry)
  return {x:b.x+c*x+s*z,z:b.z+c*z-s*x}
}
function local(b,p) {
  const c=Math.cos(b.ry),s=Math.sin(b.ry)
  return {x:(p.x-b.x)*c-(p.z-b.z)*s,z:(p.z-b.z)*c+(p.x-b.x)*s}
}
function run(n,command={},enemies=[],sim=field) {
  const events=[]
  for (let i=0;i<n;i++)
    events.push(...sim.step(dt,typeof command==='function'?command(i):command,enemies))
  return events
}

// The analytic distance oracle integrates the speed ramp separately from
// Rapier. A dropped frame, double step or diagonal boost changes the result.
for (const mounted of [false,true])
 for (const yaw of headings)
  for (const gait of ['walk','normal','sprint'])
   for (const hz of rate)
    test('locomotion '+[mounted?'ride':'foot',gait,Math.round(yaw*180/Math.PI)+'°',hz+' Hz'].join(' '),()=>{
      const p=reset(field,0,0,yaw,mounted), f=dir(yaw)
      const v=mounted?{walk:2.2,normal:5.35,sprint:11.6}[gait]:{walk:1.7,normal:3.25,sprint:5.9}[gait]
      const acc=mounted?4.85:19
      let distance=0
      for (let i=1;i<=180;i++) distance+=Math.min(v,acc*i*dt)*dt
      for (let i=0;i<hz*3;i++) field.step(1/hz,{...f,[gait]:true})
      close(p.x,distance*f.x,.16,'x')
      close(p.z,distance*f.z,.16,'z')
      close(p.speed,v,.2,'speed')
      close(p.y,0,.012,'height')
      assert.equal(p.grounded,true)
      const stat=mounted?'horseStamina':'stamina'
      assert.equal(p[stat]<100,gait==='sprint')
      run(120)
      assert.ok(p.speed<.05,'brake to a halt')
    })

for (const mounted of [false,true])
 for (const hz of rate)
  for (const mode of ['stand','walk','sprint','release','turn','brake'])
   test('jump '+[mounted?'ride':'foot',mode,hz+' Hz'].join(' '),()=>{
     const p=reset(field,0,0,0,mounted)
     let apex=0
     const events=[]
     for (let i=0;i<2*hz;i++) {
       events.push(...field.step(1/hz,{jump:mode==='release'?i===0:true,
         walk:mode==='walk', sprint:mode==='sprint', x:mode==='turn' && i>hz/4?1:0,
         z:mode==='stand' || (mode==='brake'&&i>hz/3)?0:1}))
       apex=Math.max(apex,p.y)
       assert.ok(p.y>=0)
     }
     close(apex,mounted?1.16:.93,.04,'apex')
     assert.deepEqual(events,['jump','land'])
     assert.equal(p.grounded,true)
     close(p.y,0,.01)
   })

for (const mounted of [false,true])
 for (const yaw of headings)
  for (const [x,z] of [[-11,-17],[43,13],[-71,8],[65,-68],[-153,145]])
   test('uneven terrain '+[x,z,mounted?'ride':'foot','heading '+yaw].join(' '),()=>{
     const p=reset(hills,x,z,yaw,mounted),f=dir(yaw)
     close(p.y,slope(x,z),1e-6)
     let offGround=0
     for (let i=0;i<125;i++) {
       hills.step(dt,{...f,sprint:true})
       if (!p.grounded) offGround++
       close(p.y,slope(p.x,p.z),.075,'feet above terrain')
     }
     assert.ok(offGround<=7,'loses support too often: '+offGround)
     assert.ok((p.x-x)*f.x+(p.z-z)*f.z>6,'crosses terrain')
   })

for (const b of wallSet) {
 const wall='wall yaw '+b.ry.toFixed(2)
 for (const mounted of [false,true])
  for (const angle of [-.17,0,.17])
   for (const action of ['run','jump','sprint']) {
     test(wall+' collision '+[mounted?'ride':'foot',action,angle].join(' '),()=>{
       const start=point(b,0,-3.5), yaw=b.ry+angle
       const p=reset(field,start.x,start.z,yaw,mounted)
       const d=dir(yaw)
       for (let i=0;i<90;i++) {
         field.step(dt,{...d,jump:action==='jump' && i===24,sprint:action==='sprint'})
         const at=local(b,p)
         assert.ok(at.z<=-b.d/2-(mounted?.61:.30),'passed wall at '+at.z)
       }
       assert.ok(local(b,p).z> -1.12,'stopped too early')
     })
   }
 for (const sign of [-1,1])
  for (const lateral of [-1.5,0,1.5])
   for (const y of [.55,2,3.65,4.8]) {
     test(wall+' camera '+[sign,lateral,y].join(' '),()=>{
       const a=point(b,0,sign*2.5),t=point(b,lateral,-sign*2.5)
       const from=new Vector3(a.x,y,a.z),to=new Vector3(t.x,y,t.z)
       const c=field.camera(from,to)
       close(c.y,y,.005)
       if (y>4.2) close(c.distanceTo(to),0,.001,'passes overhead')
       else {
         close(local(b,c).z*sign,b.d*.5+.17+.045,.012,'preserves camera radius')
         assert.ok(c.distanceTo(from)>1.8)
       }
     })
   }
 for (const radius of [.35,.65])
  for (const [u,v] of [[0,0],[2.9,.12],[-2.9,-.2],[-1,0],[2,0]]) {
    test(wall+' safe spawn '+[radius,u,v].join(' '),()=>{
      const a=point(b,u,v)
      const r=field.safeSpot(a.x,a.z,radius),s=local(b,r)
      assert.ok(Math.abs(s.x)>b.w/2+radius || Math.abs(s.z)>b.d/2+radius)
      assert.ok(Math.hypot(r.x-a.x,r.z-a.z)<1.5)
      assert.deepEqual(field.safeSpot(r.x,r.z,radius),r)
    })
  }
 for (const side of [-1,1])
  for (const radius of [.28,.35,.65])
   for (const x of [-1.4,0,1.4]) {
     test(wall+' path '+[side,radius,x].join(' '),()=>{
       const e={...point(b,x,side*3.5),radius}
       const t=point(b,-x,side*(-3.5))
       let arrived=false
       for (let i=0;i<140&&!arrived;i++) {
         const before={...e}
         arrived=field.navigate(e,t.x,t.z,2.6,.05)
         const v=local(b,e)
         assert.ok(Math.abs(v.x)>=b.w/2+radius-.001 || Math.abs(v.z)>=b.d/2+radius-.001,
           'clips obstacle at '+JSON.stringify(v))
         assert.ok(Math.hypot(e.x-before.x,e.z-before.z)<=.13001,'path jump')
       }
       assert.ok(arrived,'no viable detour')
       assert.ok(Math.hypot(e.x-t.x,e.z-t.z)<.03)
     })
   }
}

for (const yaw of [0,.6,Math.PI,4.7])
 for (const profile of ['light','heavy','mounted'])
  for (const d of [1,2.18,2.41,2.89,3.6])
   for (const angle of [-Math.PI,-1.59,-.42,0,.42,1.59]) {
     test('contact '+[yaw,profile,d,angle].join(' '),()=>{
       const p=reset(field,0,0,yaw,profile==='mounted'), v=dir(yaw+angle)
       const target={x:v.x*d,z:v.z*d,passive:true}
       const heavy=profile==='heavy'
       const events=run(60,{attack:true,heavy},[target])
       const shouldHit=Math.abs(angle)<1 && d<={light:2.25,heavy:2.55,mounted:3.05}[profile]
       assert.equal(target.hp,shouldHit?(heavy?54:72):100)
       assert.deepEqual(events,shouldHit?['swing','hit']:['swing'])
       assert.equal(p.attack,0)
       assert.ok(p.stamina<100)
     })
   }

for (const yaw of headings)
 for (const action of ['open','early guard','turn away','parry','counter','dodge','too tired']) {
   test('defence '+[yaw,action].join(' '),()=>{
     const p=reset(field,0,0,yaw), f=dir(yaw)
     const e={x:f.x*1.5,z:f.z*1.5,damage:17}
     if (action==='turn away') p.yaw+=Math.PI
     const events=run(84,i=>{
       if (action==='too tired') p.stamina=0
       const late=['parry','counter'].includes(action)
       return {block:late?i>=50 && i<60:!['open','dodge'].includes(action),
         attack:action==='counter' && i===62,dodge:action==='dodge' && i===47}
     },[e])
     assert.ok(events.includes('enemySwing'))
     if (['open','turn away','too tired'].includes(action)) {
       assert.equal(p.hp,83)
       assert.ok(events.includes('hurt'))
     } else {
       assert.equal(p.hp,100)
       assert.ok(events.includes(action==='early guard'?'blocked':action==='dodge'?'dodge':'parry'))
     }
     if (action==='counter') assert.equal(e.hp,47)
   })
 }

for (const [i,h] of steps.entries())
 for (const gait of ['normal','sprint','walk']) {
   test('stairs '+gait+' '+h+' m',()=>{
     const p=reset(field,-60+i*20,-57)
     let top=0
     for (let n=0;n<300;n++) {
       field.step(dt,{z:1,[gait]:true})
       top=Math.max(p.y,top)
     }
     if (h>.31) {
       assert.ok(p.z< -55.8)
       assert.ok(top<.02)
     } else {
       assert.ok(p.z> -52)
       close(top,h*3,.07)
     }
   })
 }

for (const [x,z] of [[NaN,Infinity],[null,'north'],[1e8,0],[-1e12,-40],[-50,1e8],[23,-1e12]])
 test('recover bad coordinates '+x+' '+z,()=>{
   const p=reset(field,x,z)
   assert.ok(Math.abs(p.x)<=199 && Math.abs(p.z)<=199)
   run(180,{x:NaN,z:Infinity})
   assert.ok(Number.isFinite(p.x+p.y+p.z))
 })
for (const dt of [NaN,-1,Infinity,0,'1'])
 test('reject invalid frame duration '+dt,()=>{
   const p=reset(field)
   const snapshot={...p}
   assert.deepEqual(field.step(dt,{x:1,attack:true}),[])
   assert.deepEqual(p,snapshot)
 })
for (const mounted of [true,false])
 for (const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5])
  test('boundary '+[mounted,yaw].join(' '),()=>{
    const f=dir(yaw),p=reset(field,f.x*196,f.z*196,yaw,mounted)
    run(150,{...f,sprint:true})
    close(Math.max(Math.abs(p.x),Math.abs(p.z)),199,.03)
    assert.ok(p.grounded)
  })

test('static obstruction blocks animation contact',()=>{
  reset(field,80,-66)
  const target={x:80,z:-64,passive:true}
  assert.deepEqual(run(60,{attack:true},[target]),['swing'])
  assert.equal(target.hp,100)
})
test('a high target stays outside the animation volume',()=>{
  reset(field)
  const target={x:0,y:2,z:1,passive:true}
  assert.deepEqual(run(60,{attack:true},[target]),['swing'])
  assert.equal(target.hp,100)
})
test('a change of location does not carry a buffered attack across a checkpoint',()=>{
  reset(field)
  field.step(1/120,{attack:true})
  field.teleport(3,4)
  assert.deepEqual(run(3),[])
})
test('unmounted rider cannot remount under an overhang',()=>{
  const p=reset(field,55,-69)
  run(162,{z:1,crouch:true})
  assert.ok(p.z>-67 && p.z<-63)
  assert.equal(field.setMounted(true),false)
  run(24)
  assert.equal(p.crouch,1)
  run(220,{z:1})
  assert.ok(p.z>-60)
  close(p.crouch,0,.01)
})
test('new attack requires release, then resolves one terminal event',()=>{
  reset(field)
  const e={x:0,z:1,hp:48,passive:true}
  assert.deepEqual(run(100,{attack:true},[e]),['swing','hit'])
  run(6,{},[e])
  assert.deepEqual(run(100,{attack:true},[e]),['swing','hit','down'])
  assert.equal(e.hp,0)
})
test('a defeated character cannot attack',()=>{
  const p=reset(field)
  p.hp=1
  const events=run(90,{},[{x:0,z:1.4}])
  assert.ok(events.includes('defeat'))
  assert.equal(p.hp,0)
  assert.deepEqual(run(60,{attack:true}),[])
})
test('skill modifiers affect damage and energy',()=>{
  const p=reset(field)
  const e={x:0,z:1,hp:100,passive:true}
  run(25,{attack:true,power:1.25,endurance:.7},[e])
  assert.equal(e.hp,65)
  close(p.stamina,90.9,.01)
})
test('sprint exhaustion and recovery',()=>{
  const p=reset(field)
  p.stamina=1.1
  run(45,{z:1,sprint:true})
  close(p.speed,3.25,.1)
  run(480)
  assert.equal(p.stamina,100)
})
test('a crouching character cannot jump',()=>{
  const p=reset(field)
  assert.deepEqual(run(30,{jump:true,crouch:true}),[])
  assert.ok(p.grounded)
})
test('camera handles a coincident aim and eye position',()=>{
  const v=new Vector3(7.9,1,7.3)
  assert.ok(field.camera(v,v).equals(v))
})
test('moving target retargets a travelling companion',()=>{
  const e={x:0,z:0}
  for (let i=0;i<80;i++) field.navigate(e,4,i<40?0:3,2,.05)
  close(e.x,4,.03)
  close(e.z,3,.03)
})
test('unstable navigation input cannot corrupt a companion',()=>{
  const e={x:0,z:0}
  assert.equal(field.navigate(e,NaN,0,3,dt),false)
  assert.deepEqual(e,{x:0,z:0})
})
test('a dynamic prop falls, settles and responds to contact',()=>{
  reset(field,130,0)
  const mesh=new Object3D()
  mesh.position.set(130,1.5,2)
  field.addProp(mesh,.6,.6,.6,8)
  run(90)
  close(mesh.position.y,.3,.015)
  run(120,{z:1})
  assert.ok(mesh.position.z>3)
  assert.ok(mesh.position.y>.2)
})
test('production terrain heightfield follows the oasis floor and west bank at a gallop',async()=>{
  const {height}=await import('../src/land.js')
  // Isolate the continuous landscape from the settlement and palm collisions.
  const sim=await createSim(height,[],0,-39)
  try {
    const p=sim.player
    p.yaw=-Math.PI/2
    assert.ok(sim.setMounted(true))
    let low=Infinity
    for (let i=0;i<600;i++) {
      sim.step(dt,{x:-1,sprint:true})
      close(p.y,height(p.x,p.z),.08)
      assert.ok(p.grounded)
      low=Math.min(low,p.y)
    }
    assert.ok(p.x< -95,'crosses both banks')
    assert.ok(low<-.6 && p.y>2,'descends into water and recovers on high ground')
  } finally {sim.dispose()}
})
