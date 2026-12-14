/**
 * Reproducible generated scenarios. Use --test-name-pattern with a case
 * name to reproduce an individual seed, without running its predecessors.
 * Run with node --test --test-reporter=dot tests/properties.test.js
 */
import test,{after} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createSim} from '../src/simulation.js'
import {createNavigation} from '../src/sim-navigation.js'
import {overlapsArc} from '../src/sim-combat.js'
import {height} from '../src/land.js'
import {fresh,decide,trade,goal} from '../src/story.js'
import {save,load,migrate} from '../src/store.js'

const {PI,sin,cos,hypot,abs,min,max}=Math
const close=(a,b,tol=1e-5)=>assert.ok(abs(a-b)<=tol,a+' expected '+b+' ± '+tol)
// Mulberry32, seeded separately for every family and case.
function generator(seed){
  return (a=0,b=1)=>{
    seed=(seed+0x6D2B79F5)|0
    let x=Math.imul(seed^seed>>>15,seed|1)
    x^=x+Math.imul(x^x>>>7,x|61)
    return a+(b-a)*((x^x>>>14)>>>0)/4294967296
  }
}
function scenarios(name,count,base,fn){
  for(let i=0;i<count;i++){
    const seed=base+i
    test(name+' seed '+seed,()=>fn(generator(seed),i))
  }
}
const choose=(rand,values)=>values[Math.floor(rand(0,values.length))]
function point(b,u,v,y=0){
  return new Vector3(b.x+u*cos(b.ry)+v*sin(b.ry),y,b.z-u*sin(b.ry)+v*cos(b.ry))
}
function local(b,e){
  return [(e.x-b.x)*cos(b.ry)-(e.z-b.z)*sin(b.ry),
          (e.x-b.x)*sin(b.ry)+(e.z-b.z)*cos(b.ry)]
}
const flat=()=>0
const walls=Array.from({length:64},(_,i)=>{
  const r=generator(84500+i)
  return {x:(i%8-3.5)*28,z:((i>>3)-3.5)*28,y:0,
    w:r(6,12),d:r(.12,1.3),ry:r(-PI,PI),h:r(3.2,7.5)}
})
const court=await createSim(flat,walls)
const dunes=await createSim(height)
after(()=>{court.dispose();dunes.dispose()})
function place(sim,x,z,yaw,ride){
  sim.setMounted(false)
  const p=sim.teleport(x,z)
  Object.assign(p,{yaw,stamina:100,horseStamina:100,hp:100})
  if(ride)assert.ok(sim.setMounted(true))
  return p
}

// Sloping shoulder-camera rays, varying both height and lateral angle.
// Intersect with the plane at the *near face* of the expanded wall, not
// the centre. Cases traversing above a roof must retain the requested view.
scenarios('camera oblique view and roof clearance',1152,10000,(r,i)=>{
  const b=walls[i%64],side=!!(i&64)?1:-1,over=(i>>7)%3===2
  const y=()=>over?r(b.h+.3,b.h+3):r(.46,b.h-.35)
  const start=r(1.4,6.4),end=r(1.4,5.3)
  const eye=point(b,r(-.42,.42)*b.w,side*start,y())
  const goal=point(b,r(-.42,.42)*b.w,-side*end,y())
  const camera=court.camera(eye,goal)
  const hit=(start-b.d/2-.17)/(start+end)
  const expected=over?goal:eye.clone().lerp(goal,hit-.045/eye.distanceTo(goal))
  close(camera.distanceTo(expected),0,.016)
  assert.ok(camera.distanceTo(eye)<=goal.distanceTo(eye)+.001)
})

// Each run contains a different corridor width, wall thickness, approach
// point and target. Verify the entire polyline by sub-sampling each move.
scenarios('traveller detour across rotated gate',1024,12000,(r,i)=>{
  // Horse navigation runs at a fixed 60 Hz. The slower market walkers
  // update on the display clock, which is capped at 140 ms by main.js.
  const radius=r(.25,.82),mount=radius>.51
  const speed=mount?r(2.36,8):r(.83,2.15),step=mount?1/60:choose(r,[1/60,1/20,.083,.14])
  const b={x:r(-145,145),z:r(-145,145),ry:r(-PI,PI),y:0,h:r(2.9,6)}
  const gap=radius*2+((i&1)?r(.3,1.85):-r(.16,.4))
  const solids=[-1,1].map(sign=>{
    const w=r(2,4.7),d=r(.23,1.1)
    return {...b,...point(b,sign*(gap+w)/2,0),w,d}
  })
  const a=point(b,r(-.09,.09),-r(2.9,4.9)),target=point(b,r(-.09,.09),r(3,5))
  const npc={...a,radius},nav=createNavigation(flat,solids)
  assert.equal(nav.clear(a.x,a.z,target.x,target.z,radius),!!(i&1))
  let done=false,travel=0
  while(!done&&travel<22){
    const from=new Vector3(npc.x,0,npc.z)
    done=nav.navigate(npc,target.x,target.z,speed,step)
    travel+=speed*step
    const dist=from.distanceTo(npc)
    assert.ok(dist<=speed*step+.00001)
    for(let j=0;j<=4;j++){
      const at=from.clone().lerp(npc,j/4)
      for(const box of solids){
        const [u,v]=local(box,at)
        const dx=max(0,abs(u)-box.w*.5),dz=max(0,abs(v)-box.d*.5)
        assert.ok(hypot(dx,dz)>=radius-1e-5,'clipped gate')
      }
    }
  }
  assert.ok(done)
  assert.ok(target.distanceTo(npc)<.031)
  if(i&1)assert.ok(travel<=target.distanceTo(a)+step*speed+.001)
})

// Can a loaded position survive a change of profile, especially near a
// narrow obstacle or an overhead beam?
scenarios('spawn repair and overhead clearance',768,14000,(r,i)=>{
  const b=walls[i%64],radius=r(.3,.85),beam=!!(i&64)
  const box={...b,y:beam?r(1.9,2.67):0}
  const nav=createNavigation(flat,[box])
  const start=point(box,r(-.49,.49)*b.w,r(-.49,.49)*b.d)
  const repaired=nav.safeSpot(start.x,start.z,radius)
  const [u,v]=local(box,repaired)
  if(beam&&radius<=.51)close(start.distanceTo(repaired),0)
  else{
    assert.ok(abs(u)>=b.w*.5+radius||abs(v)>=b.d*.5+radius)
    assert.ok(start.distanceTo(repaired)<b.d*.5+radius+.76)
  }
  assert.deepEqual(nav.safeSpot(repaired.x,repaired.z,radius),repaired)
})

scenarios('Rapier approach and glance at rotated wall',384,15000,(r,i)=>{
  const b=walls[i%64],ride=!!(i&1),side=i&2?1:-1
  const angle=b.ry+(side>0?PI:0)+r(-.24,.24)
  const a=point(b,r(-.43,.43),side*r(2.6,3.6))
  const p=place(court,a.x,a.z,angle,ride)
  let nearest=Infinity
  const hz=choose(r,[20,24,30,48,60,75,90,120])
  const sprint=i%3!==0,jumpFrame=i%5===0?Math.floor(hz*r(.07,.38)):-1
  for(let j=0;j<1.4*hz;j++){
    court.step(1/hz,{x:sin(angle),z:cos(angle),sprint,jump:j===jumpFrame})
    const [u,v]=local(b,p)
    if(abs(u)<b.w/2){
      const gap=side*v-b.d/2
      nearest=min(gap,nearest)
      assert.ok(gap>(ride?.6:.29),'broke through wall')
    }
  }
  assert.ok(nearest<(ride?.77:.47),'stopped short')
})

// The same complete input history is replayed on both a 60 Hz clock and
// an irregular clock. Every action changes on a shared simulation boundary.
scenarios('mixed movement replay under frame pacing jitter',384,16000,(r,i)=>{
  const heading=r(-PI,PI),ride=!!(i&1)
  const script=Array.from({length:7},()=>{
    const yaw=r(-PI,PI),v=r(.24,1)
    return {frames:Math.floor(r(8,24)),input:{
      x:v*sin(yaw),z:v*cos(yaw),jump:r()<.25,sprint:r()<.5,walk:r()<.2,
      block:r()<.2,crouch:r()<.24,dodge:r()<.17,attack:r()<.23,heavy:r()<.12}}
  })
  function replay(normal){
    const p=place(court,0,0,heading,ride),events=[]
    for(const {frames,input} of script){
      let remain=frames*4
      while(remain>0){
        const step=normal?4:min(remain,Math.floor(r(1,17)))
        events.push(...court.step(step/240,input));remain-=step
      }
    }
    return {events,...p}
  }
  const ref=replay(true),variable=replay(false)
  assert.deepEqual(ref.events,variable.events)
  for(const k of ['x','y','z','yaw','speed','stamina','horseStamina','attack','vy','dodge','block'])
    close(ref[k],variable[k],.003)
  assert.equal(ref.grounded,variable.grounded)
})

// Generated terrain locations exercise dunes, the western oasis, ridge
// transitions and valley floor. Route crossing may include a deliberate jump.
scenarios('production ground height and landing consistency',448,17000,(r,i)=>{
  const yaw=r(-PI,PI),ride=!!(i&1),jump=i%3===0
  const x=i%5===0?r(-88,-44):r(-175,175),z=i%5===0?r(-53,-21):r(-175,175)
  const p=place(dunes,x,z,yaw,ride)
  close(p.y,height(x,z))
  const events=[],hz=choose(r,[24,30,50,60,90])
  for(let j=0;j<hz*2;j++){
    events.push(...dunes.step(1/hz,{jump,x:sin(yaw),z:cos(yaw),sprint:i%4<2}))
    assert.ok(p.y>=height(p.x,p.z)-.0001)
    assert.ok(p.speed<14&&p.stamina>=0&&p.horseStamina>=0)
    assert.ok(Math.abs(p.vy)<12)
  }
  for(let j=0;j<hz*2;j++)events.push(...dunes.step(1/hz))
  assert.ok(p.grounded)
  assert.ok(p.y-height(p.x,p.z)<.32)
  assert.equal(events.filter(e=>e==='jump').length,jump?1:0)
  if(jump)assert.ok(events.includes('land'))
})

// The oracle works in a local polar frame with no world-space vector
// products. Also verify rotation, mirrored sweeps, and time subdivision.
scenarios('animation arc clipping and temporal subdivision',2048,20000,(r,i)=>{
  const yaw=r(-PI,PI),arc=r(.55,1.35),reach=choose(r,[2.12,2.25,2.55,3.05])
  const a={x:r(-181,181),z:r(-181,181),y:r(-.55,12),yaw}
  const from=r(0,.92),to=r(from+.02,1),mid=(from+to)*.5
  const angle=i%4===0?r(-PI,PI):r(-1.56,1.56)
  const elevation=i%5===0?r(-2.3,2.3):r(-1.1,1.1)
  const range=i%3===0?reach+r(-.1,.1):r(.38,reach)
  const target=(a,angle)=>({x:a.x+sin(a.yaw+angle)*range,z:a.z+cos(a.yaw+angle)*range,y:a.y+elevation})
  const b=target(a,angle)
  const nearest=max((2*from-1)*arc,min(angle,(2*to-1)*arc))
  const expected=range<=reach&&abs(elevation)<=1.35&&abs(angle)<PI/2&&
    abs(nearest-angle)<=Math.asin(.32/range)
  const contact=(lo,hi)=>overlapsArc(a,b,lo,hi,reach,arc)
  assert.equal(contact(from,to),expected)
  assert.equal(contact(from,mid)||contact(mid,to),expected)
  assert.equal(overlapsArc(a,target(a,-angle),from,to,reach,arc,true),expected)
  const rotated={...a,yaw:a.yaw+r(-PI,PI)}
  assert.equal(overlapsArc(rotated,target(rotated,angle),from,to,reach,arc),expected)
})

function storage(){
  const entries=new Map()
  return {entries,setItem:(k,v)=>entries.set(k,v),getItem:k=>entries.get(k)??null}
}
function history(r,i){
  const s=fresh()
  const first=i%4?'plan':choose(r,['scout','strike','ambush','envoy'])
  assert.ok(decide(s,[first]))
  if(first==='plan'){
    s.stage=choose(r,['well','report','decision','decision'])
    if(s.stage==='decision'){
      const orders=['question','watch','east','peace'].filter(()=>r()<.52)
      assert.ok(decide(s,orders.length?orders:['plan2']))
    }
  }
  return s
}
scenarios('campaign, mixed trade ledger and checkpoint recovery',1024,23000,(r,i)=>{
  const s=history(r,i),store=storage(),snapshot=structuredClone(s)
  const slot=choose(r,['auto','manual','checkpoint'])
  assert.ok(save(slot,s,store))
  const reserve=Math.floor(r(0,510)),herd=Math.floor(r(0,6))
  s.silver=reserve;s.camels=herd
  const prices={food:25,tack:180,camel:-70,alliance:200,mobilize:100}
  let balance=reserve,sold=0,bought=0
  const unique=new Set()
  for(let j=0;j<24;j++){
    const item=choose(r,Object.keys(prices)),before=JSON.stringify(s)
    const allowed=balance>=prices[item]&&!unique.has(item)&&(item!=='camel'||sold<herd)
    assert.equal(trade(s,item),allowed)
    if(allowed){
      balance-=prices[item]
      if(item==='camel')sold++
      else if(item==='food')bought++
      else unique.add(item)
    }else assert.equal(JSON.stringify(s),before)
    assert.equal(s.silver,balance)
    assert.equal(s.food,snapshot.food+bought)
    assert.equal(s.camels,herd-sold)
    assert.equal(s.allocation.reduce((a,b)=>a+b,0),s.riders)
    assert.deepEqual(goal(s),goal(snapshot))
  }
  assert.equal(s.owned,unique.has('tack'))
  assert.ok(save(slot,s,store))
  assert.deepEqual(load(slot,store).state,s)
  const key=[...store.entries.keys()][0],v=store.getItem(key)
  const n=Math.floor(r(0,v.length))
  // A partial write must never promote a damaged slot above a good backup.
  store.setItem(key,v.slice(0,n))
  assert.deepEqual(load(slot,store).state,snapshot)
})

scenarios('bad checkpoint mutation cannot replace a valid slot',1024,25000,(r,i)=>{
  const s=history(r,i),slot=choose(r,['auto','manual','checkpoint']),store=storage()
  s.at=[r(-179,179),r(-179,179),r(-PI,PI)]
  s.horse=[r(-179,179),r(-179,179),r(-PI,PI)]
  s.mounted=r()<.5
  s.weather=choose(r,['clear','wind','dust','rain'])
  s.hour=r(0,24)
  assert.ok(save(slot,s,store))
  const bad=structuredClone(s)
  const error=choose(r,[null,{},[],'NaN','<script>',Infinity,-Infinity,NaN])
  const field=Object.keys(s).filter(k=>typeof s[k]==='number')
  switch(i%8){
    case 0: bad[choose(r,field)]=error;break
    case 1: bad.allocation[i>>3&3]+=Math.floor(r(1,352));break
    case 2: bad[choose(r,['at','horse'])][i>>3&1]=r(202,10000)*(r()<.5?1:-1);break
    case 3: bad.orders.push(choose(r,['','unknown','__proto__',null,'plan2+east']));break
    case 4: delete bad[choose(r,Object.keys(s))];break
    case 5: bad[choose(r,['at','horse'])][(i>>3)%3]=error;break
    case 6: bad[choose(r,['hp','stamina','horseStamina'])]=r(101,1e6);break
    case 7: bad.flags.push('alliance','alliance');break
  }
  assert.equal(migrate(bad),null)
  assert.equal(save(slot,bad,store),false)
  assert.deepEqual(load(slot,store).state,s)
})
