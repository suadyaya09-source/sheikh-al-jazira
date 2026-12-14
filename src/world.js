import * as T from 'three'
import {human,horse,actorStride} from './actors.js'
import {buildSettlement} from './settlement.js'
import {landscape,shade,height,addProps,PI,cos,sin,hypot,clamp} from './land.js'
import {atmosphere} from './sky.js'
import {createSim} from './simulation.js'

import {trails} from './trails.js'
import {lens} from './lens.js'
import {turn,angleDiff} from './sim-navigation.js'

export const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z)
const vec=(...p)=>new T.Vector3(...p)
const blend=(a,b,t)=>a+(b-a)*clamp(t)
const stride=actorStride
const advance=(e,dt,ride=false)=>{
  let step=dt*e.speed*2*PI/stride(e.speed,ride)
  e.phase=((e.phase||0)+step)%(2*PI)
}
const frames={
  saud:[[-1.44,1.25,-.53],[.05,.71,1.65],35],
  messenger:[[1.31,1.41,1.16],[.02,1.38,-2.1],29],
  scout:[[1.31,1.41,1.16],[.02,1.38,-2.1],29],
  ibrahim:[[-.72,1.15,1.27],[1.67,.69,.02],32],
  mohammed:[[.9,1.25,1.58],[-1.68,.69,-.01],29],
  guard:[[-1.7,1.58,1.3],[1.32,1.45,-2.67],29],
  council:[[3.4,2.65,-3.6],[0,.59,0],45]
}
export async function world(g,canvas){
  let renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance',alpha:false})
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(53,innerWidth/innerHeight,.055,590)
  const boxes=[]
  const addBox=(x,z,w,d,h,ry=0,y=height(x,z))=>boxes.push({x,z,w,d,h,ry,y})
  const air=atmosphere(scene,renderer),post=lens(renderer),trail=trails(scene)
  let ground=await landscape(scene,addBox)
  let village=buildSettlement(scene,height,addBox)
  addBox(0,0,.84,.84,.29)
  let sim=g.sim=await createSim(height,boxes,0,1.7)
  addProps(scene,sim)
  let p=g.p=sim.player,h=g.h={x:5,y:0,z:-5,yaw:PI,speed:0,radius:.66}
  const entities={},actors=[],shadow=new T.PlaneGeometry(1,1).rotateX(-PI/2),smat=shade(.69)
  function actor(id,role,x,z,yaw,variant=0,route){
    const mount=role==='horse'
    let obj=mount?horse(variant):human(role,variant)
    let mark=new T.Mesh(shadow,smat)
    if(obj.root.isLOD&&id!=='saud'&&id!=='horse'&&id!=='rival'&&id!=='ibrahim'&&id!=='mohammed')
      obj.root.levels[1].distance=mount?13:7.5
    mark.scale.set(mount?1.48:1.08,1,mount?2.33:.84)
    scene.add(obj.root,mark)
    let unit={x,z,y:height(x,z),yaw,speed:0,phase:0,mark,obj,id,route,way:0,mount}
    actors.push(unit);entities[id]=unit;return unit
  }
  const hero=actor('saud','saud',0,1.7,PI),mare=actor('horse','horse',5,-5,PI)
  actor('mohammed','mohammed',-1.74,0,1.28)
  actor('ibrahim','ibrahim',1.74,0,-1.28)
  actor('salem','merchant',0,-2.4,0,4)
  const messenger=actor('messenger','messenger',0,-2.45,0)
  actor('guard','guard',1.32,-2.67,-.37)
  actor('rival','rival',13,-10,-1.15)
  actor('merchant','merchant',4,-42,-1.33)
  actor('smith','villager',-7.7,-21.9,2.6,8)
  actor('farmer','villager',25,-16,PI,5)
  actor('wellGuard','guard',-4.5,-44,.75,2)
  actor('stable','horse',7.8,-20,PI*.33,1)
  actor('vigil','guard',-2.35,-26,0,3)
  actor('warden','guard',2.35,-26,0,1)
  let routes=[
    [[-2,-22],[-2,-5],[-3,-14]],[[2,-77],[2,-31],[2,-55]],[[1.9,-4],[10,-6],[11,-13],[3,-15]],
    [[-2,-51],[-2,-32],[-4,-38]],[[2,-55],[-2,-59],[-1.5,-66]],
    [[-3,-21],[-11,-19],[-2,-13]],[[2,-36],[-3,-39],[2,-45]],[[3.5,-63],[3,-51]],[[1,-72],[-3,-57]],
    [[-2,-33],[-2,-1],[-2,-18]],[[3,-48],[-2,-61],[1,-50]]
  ]
  routes.forEach((route,i)=>actor('npc'+i,i%3?'villager':'guard',...route[0],0,i+3,route))
  g.entities=entities
  function resize(){
    let ratio=[.57,.78,1,1.11,1.24][g.o.preset]
    renderer.setPixelRatio(Math.min(devicePixelRatio*ratio,ratio*1.24))
    renderer.setSize(innerWidth,innerHeight,false)
    cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
  }
  resize();addEventListener('resize',resize)
  let cameraFocus=vec(),wanted=vec(),last='none',yaw=PI,tilt=.2,range=4.18,sit=0,ride=0,t=0,armed=0,kin=0,shake=0
  g.zoom=delta=>range=clamp(range+delta*.005,1.9,g.mode==='photo'?14:8)
  g.orbit=(x,y)=>{
    yaw-=x*.000047*g.o.sense;tilt=clamp(tilt+y*.000043*g.o.sense,-.24,1.18)
    g.aim=false
  }
  g.face=angle=>{yaw=angle;tilt=.19}
  g.heading=()=>yaw
  g.resize=resize
  g.jolt=()=>{shake=g.o.shake?.068:0}
  function camera(dt,menu,film){
    let fov=g.o.fov,style='follow'
    const pos=vec(),target=vec()
    if(menu){
      style='menu'
      pos.set(-1.73+sin(t*.133)*.19,1.26+.04*sin(t*.126),-4.35)
      target.set(-.96,1.04,-8.5);fov=39
    }else if(film){
      let role=g.line[0],frame=frames[role]||frames.messenger;style=role+g.index
      pos.fromArray(frame[0]);target.fromArray(frame[1]);fov=frame[2]
      pos.x+=.22*(g.elapsed/g.line[1]-.5)
      if(role==='messenger'||role==='scout')target.z=messenger.z
    }else{
      let d=g.mode==='photo'?range:range+ride*1.23+kin*.31
      let v=1-Math.exp(-dt*11)
      if(g.aim&&g.enemy){
        let th=Math.atan2(g.enemy.x-p.x,g.enemy.z-p.z)
        yaw+=angleDiff(yaw,th)*v
        if(!p.mounted&&!p.attack)p.yaw=turn(p.yaw,th,dt*7.3)
      }
      let off=g.mode==='photo'?0:.41
      target.set(p.x-off*cos(yaw),p.y+1.38+ride*.75-p.crouch*.45,p.z+off*sin(yaw))
      if(last!==style||target.distanceTo(cameraFocus)>4)cameraFocus.copy(target)
      cameraFocus.lerp(target,v)
      if(g.aim&&g.enemy)cameraFocus.lerp(vec(g.enemy.x,g.enemy.y+1.3,g.enemy.z),v*.44)
      target.copy(cameraFocus)
      pos.set(-sin(yaw)*cos(tilt)*d,sin(tilt)*d,-cos(yaw)*cos(tilt)*d).add(target)
      pos.y=Math.max(height(pos.x,pos.z)+.23,pos.y)
      const clear=sim.camera(target,pos)
      // A low wall behind the shoulder can collapse the camera to the scarf.
      // Try two steeper sight lines, preserving a swept path to the target.
      if(clear.distanceTo(target)<1.96){
        for(let rise of [1.9,3.4]){
          const high=pos.clone()
          high.y+=rise
          const alt=sim.camera(target,high)
          if(alt.distanceTo(target)>clear.distanceTo(target)+.32)clear.copy(alt)
          if(clear.distanceTo(target)>2.4)break
        }
      }
      pos.copy(clear)
      if(shake>.001){pos.x+=shake*sin(t*81);pos.y+=shake*cos(t*67);shake*=Math.exp(-dt*12)}
      fov+=(g.mode==='photo'?0:kin*6+ride*3)
    }
    if(last!==style){cam.position.copy(pos);wanted.copy(target);cam.fov=fov}
    else{
      cam.position.lerp(pos,1-Math.exp(-dt*(style==='follow'?24:12)))
      wanted.lerp(target,1-Math.exp(-dt*18))
      if(style==='follow')cam.position.copy(sim.camera(wanted,cam.position))
      cam.fov=blend(cam.fov,fov,dt*5)
    }
    cam.lookAt(wanted);cam.updateProjectionMatrix();last=style
    if(style==='follow'){
      const gap=cam.position.distanceTo(wanted)
      if(gap<.96)hero.obj.root.visible=false
      if(gap<1.16&&p.mounted)mare.obj.root.visible=false
      for(let a of actors)if(a!==hero&&a!==mare&&a.obj.root.visible&&
        hypot(cam.position.x-a.x,cam.position.z-a.z)<.68&&cam.position.y-a.y<2.45)a.obj.root.visible=false
    }
  }
  let lastStep=0
  function render(dt){
    const menu=g.home,film=g.mode==='film',s=g.s
    if(!menu&&!film&&g.mode!=='play'&&g.mode!=='photo'&&last==='follow'&&!g.dirty)return
    g.dirty=false
    t+=dt
    const zone=menu?{x:-3,y:0,z:-8}:p
    const time=menu?17.54:film&&g.seq==='intro'?2:film&&g.seq==='muster'?2.5:film&&g.seq==='saqr'?5.58:film?4.1667:s.hour
    let weather=menu||film?'clear':s.weather
    let wind=weather==='dust'?2.5:weather==='wind'?1.5:.54
    const role=film?g.line[0]:'',rp=film&&g.seq==='report',cinema=film||g.mode==='council'
    const campLit=menu||!s.chapter||(film&&['intro','muster'].includes(g.seq))||s.stage==='free'
    if(menu||film)ride=0
    else ride=blend(ride,p.mounted?1:0,dt*9)
    sit=film?1:blend(sit,cinema?1:0,dt*7)
    kin=blend(kin,clamp((p.speed-3.3)/3),dt*5)
    armed=blend(armed,g.enemy||p.attack||p.block||g.draw>0?1:0,dt*11)
    let soundStep=0,step=0
    if(!menu&&!film){
      if(p.mounted)Object.assign(h,{x:p.x,y:p.y,z:p.z,yaw:p.yaw,speed:p.speed})
      advance(h,dt,true)
      if(p.mounted)p.phase=h.phase
      else advance(p,dt)
      soundStep=Math.floor(p.phase/PI)
      if(soundStep!==lastStep&&p.speed>.8&&p.grounded){step=soundStep?1:-1;g.sound.play(p.mounted?'hoof':p.z< -27&&p.z>-76?'stone':'step')}
      lastStep=soundStep
    }
    if(menu){
      Object.assign(hero,{x:-2.21,y:0,z:-6.82,yaw:.96,speed:0})
      Object.assign(mare,{x:-2.32,y:0,z:-8.46,yaw:1.12,speed:0})
    }else if(film){
      Object.assign(hero,{x:0,y:0,z:1.7,yaw:PI,speed:0})
      Object.assign(mare,{x:5,y:0,z:-5,yaw:PI,speed:0})
    }else{
      Object.assign(hero,{x:p.x,y:p.y+ride*.62,z:p.z,yaw:p.yaw,speed:p.speed,phase:p.phase})
      Object.assign(mare,h)
      if(g.transition){
        let m=g.transition,q=clamp((performance.now()-m.time)/580)
        if(q===1)g.transition=null
        else{
          let w=q*q*(3-2*q)
          hero.x=blend(m.x,hero.x,w);hero.z=blend(m.z,hero.z,w);hero.y+=.18*sin(q*PI)
        }
      }
    }
    if(film){
      let d=g.seq==='intro'&&g.index===0?Math.max(0,1-g.elapsed/5):0
      messenger.x=0;messenger.z=-2.4-d*14;messenger.speed=d>0?2.8:0;messenger.yaw=0
    }else Object.assign(messenger,{x:-3.12,z:-5.08,speed:0,yaw:1.2})
    for(let a of actors){
      const id=a.id,far=distance(a,zone)
      let visible=far<([28,40,56,74,95][g.o.preset])&&(id!=='guard'||(rp&&g.index>=5))&&!(id==='mohammed'&&s.orders[0]==='envoy'&&!film&&!menu)
      if(id==='salem')visible=film&&g.seq==='salem'
      if(id==='messenger'&&film&&g.seq==='salem')visible=false
      if(id==='rival'&&g.enemy)Object.assign(a,g.enemy)
      if(id==='rival'&&!g.enemy)Object.assign(a,{x:13,z:-10,y:0,speed:0,yaw:-1.1})
      if(a.route&&far<75){
        let night=time<5||time>20
        let target=a.route[a.way]
        if((night||weather==='dust')&&id.startsWith('npc')&&Number(id.slice(3))%3===1)target=a.route[0]
        let hurry=!menu&&!film&&(g.enemy||g.draw>0||p.mounted&&p.speed>5)
        if(hurry&&far<3.7){
          let dx=(a.x-p.x)/Math.max(far,.5),dz=(a.z-p.z)/Math.max(far,.5)
          sim.navigate(a,a.x+dx*2,a.z+dz*2,2.38,dt)
        }else if(!menu&&!film&&far<1.8){
          a.speed=0;a.yaw=turn(a.yaw,Math.atan2(p.x-a.x,p.z-a.z),dt*4)
        }else if(sim.navigate(a,...target,(night?.83:1.23)+a.way*.07,dt))a.way=(a.way+1)%a.route.length
      }
      a.mark.visible=a.obj.root.visible=visible
      if(!visible)continue
      if(a!==hero&&a!==mare)advance(a,dt,a.mount)
      if(['smith','farmer','merchant','wellGuard','vigil','warden'].includes(id)){
        if(!menu&&far<4)a.yaw=turn(a.yaw,Math.atan2(p.x-a.x,p.z-a.z),dt*3.2)
        else a.yaw=turn(a.yaw,({smith:2.6,farmer:PI,merchant:-1.33,wellGuard:.75,vigil:0,warden:0})[id]+.42*sin(t*.92+a.x),dt*1.3)
      }
      a.obj.root.position.set(a.x,a.y,a.z)
      a.obj.root.rotation.y=a.yaw
      a.mark.position.set(a.x,height(a.x,a.z)+.026,a.z);a.mark.rotation.y=a.yaw
      if(a===hero&&ride>.7)a.mark.visible=false
      if(far>23&&a.tick>0){a.tick-=dt;continue}
      a.tick=.08
      const leader=a===hero,uncle=id==='ibrahim'||id==='mohammed'
      let speaking=id===role||(id==='messenger'&&(role==='scout'||role==='saqr'))
      if(leader&&film&&g.seq==='intro'&&g.index===0)speaking=false
      let mood=leader&&!menu&&!film?p:id==='rival'&&g.enemy?g.enemy:{}
      let jump=(leader||a===mare&&p.mounted)&&!menu&&!film&&!p.grounded?clamp(.25+Math.abs(p.vy)*.21):0
      a.obj.update(dt,{...mood,wind,ground:!jump&&(!leader||!p.mounted)&&!uncle?height:null,time:t,phase:a.phase,speed:a.speed,ride:leader||a===mare?ride:0,tack:a===mare?s.tack:0,
        sit:leader?(menu?0:sit):uncle?1:0,talk:speaking?1:(!menu&&far<3.8&&(a.route||id==='merchant'||id==='wellGuard')?.74:id==='smith'||id==='farmer'?.58:0),jump,
        drink:leader&&film&&g.seq==='intro'&&!g.index?clamp(Math.min(g.elapsed*1.15,(4-g.elapsed)*1.4)):0,
        armed:leader&&!menu&&!film?armed:id==='rival'&&g.enemy?1:id==='ibrahim'&&speaking?1:0,defeat:id==='rival'&&g.enemy?g.enemy.defeat||0:0})
    }
    camera(dt,menu,film)
    trail(p,t,dt,step,!menu&&!film,wind)
    const night=air(t,time,cam,zone,weather,g.o.preset,campLit,menu)
    village.update(t,wind,night);ground(t,wind,cam.position,g.o.preset)
    g.sound.update(zone,yaw,weather,!!g.enemy,campLit,film)
    const aperture=film&&g.o.preset>=2?.74:menu&&g.o.preset>=2?.51:g.o.preset===4?.25:0
    renderer.info.autoReset=false;renderer.info.reset()
    post(scene,cam,menu?2.72:cam.position.distanceTo(wanted),aperture)
  }
  return {render,renderer,cam}
}
