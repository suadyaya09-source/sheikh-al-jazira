/**
 * Standalone accelerated CPU soak. This exercises the real heightfield,
 * Rapier, motion, NPC navigation, combat and persistent state. It does
 * not render frames, synthesize audio, or measure GPU memory.
 * Run from project root: node --expose-gc tests/endurance.js
 */
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {createSim} from '../src/simulation.js'
import {height,seeded} from '../src/land.js'
import {fresh,decide,trade} from '../src/story.js'
import {save,load} from '../src/store.js'

const random=seeded(174194),minutes=45
// Small artificial obstacle course on the central plateau. No visual assets.
const barriers=Array.from({length:6},(_,i)=>({
  x:i%2===0?-12:12,z:-10-9*i,w:7,d:.65,h:3,ry:i*.47
}))
const sim=await createSim(height,barriers,0,1)
const p=sim.player
const store=new Map(),memory={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}
const report={node:process.version,simulatedMinutes:minutes,physicsTicks:0,events:{},travelMetres:0,
  saveReloads:0,patrolArrivals:0,mountChanges:0,campaignLoops:0,manualGc:!!global.gc,memoryMiB:[]}
const sample=minute=>{
  global.gc?.()
  const {heapUsed,rss,external}=process.memoryUsage()
  const mib=n=>+(n/1048576).toFixed(2)
  report.memoryMiB.push({minute,heap:mib(heapUsed),rss:mib(rss),external:mib(external)})
}
const routes=[[-20,-4],[20,-39],[0,-60],[-18,-42],[19,-22],[0,-2]]
const walkers=routes.map(([x,z],i)=>({x,z,next:(i+1)%routes.length,radius:i%2?.35:.65}))
const start=performance.now()
let s,enemy
sample(0)
try{
  for(let minute=0;minute<minutes;minute++){
    if(minute%5===0){
      s=fresh()
      assert.ok(decide(s,['plan']))
      report.campaignLoops++
    }
    if(minute%5===1)s.stage='report'
    if(minute%5===2){s.stage='decision';assert.ok(decide(s,[minute%2?'plan2':'east']))}
    for(let sec=0;sec<60;sec++){
      if(sec%15===0){
        if(sim.setMounted(!p.mounted))report.mountChanges++
        p.hp=100
      }
      const yaw=sec%10<5?random()*Math.PI*2:Math.atan2(-p.x,-p.z-25)
      const input={x:Math.sin(yaw),z:Math.cos(yaw),jump:random()<.21,sprint:random()<.48,
        walk:random()<.21,attack:random()<.25,heavy:random()<.09,block:random()<.14,dodge:random()<.10}
      if(sec%8===0)enemy={...sim.safeSpot(p.x+Math.sin(yaw)*1.7,p.z+Math.cos(yaw)*1.7),hp:35}
      for(let j=0;j<60;j++){
        const x=p.x,z=p.z
        for(const kind of sim.step(1/60,input,[enemy]))report.events[kind]=(report.events[kind]||0)+1
        const d=Math.hypot(p.x-x,p.z-z)
        assert.ok(d<.55&&Math.abs(p.x)<=199&&Math.abs(p.z)<=199)
        assert.ok(p.y>=height(p.x,p.z)-.001&&p.y-height(p.x,p.z)<7)
        assert.ok(p.hp>=0&&p.hp<=100&&p.horseStamina>=0&&p.horseStamina<=100&&p.stamina>=0&&p.stamina<=100)
        report.travelMetres+=d
        report.physicsTicks++
        if(j%6===0)for(const actor of walkers){
          if(sim.navigate(actor,...routes[actor.next],actor.radius>.5?3.3:1.37,.1)){
            actor.next=(actor.next+1)%routes.length;report.patrolArrivals++
          }
        }
      }
      if(sec%6===0){
        trade(s,sec%12?'food':'camel')
        Object.assign(s,{at:[p.x,p.z,p.yaw],stamina:p.stamina,horseStamina:p.horseStamina,
          hp:p.hp,mounted:p.mounted,age:minute*60+sec,hour:(2+minute*.3+sec/200)%24})
        if(p.mounted)s.horse=[...s.at]
        const slot=sec%18===0?'manual':'auto'
        assert.ok(save(slot,s,memory))
        const restored=load(slot,memory).state
        assert.deepEqual(restored,s)
        s=restored
        report.saveReloads++
        if(sec%18===0)sim.teleport(...restored.at)
      }
    }
    if((minute+1)%5===0)sample(minute+1)
  }
  assert.ok(report.travelMetres>2000&&report.patrolArrivals>80&&report.events.jump>0&&report.events.hit>0)
  report.elapsedSeconds=+((performance.now()-start)/1000).toFixed(3)
  report.travelMetres=+report.travelMetres.toFixed(2)
  report.passed=true
  console.log(report)
  await mkdir('reports',{recursive:true})
  await writeFile('reports/endurance.json',JSON.stringify(report,null,2)+'\n')
}finally{sim.dispose()}
