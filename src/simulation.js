import R from '@dimforge/rapier3d-compat'
import {Vector3} from 'three'
import {createNavigation,turn,angleDiff} from './sim-navigation.js'
import {createCombat} from './sim-combat.js'

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const num=(v,d=0)=>Number.isFinite(v)?v:d
const GAP=.018, LIMIT=199, N=400, FIXED=1/60
const IDENTITY={x:0,y:0,z:0,w:1}
const BODY={
  foot:{radius:.33,half:.89,mass:78},
  low:{radius:.33,half:.65,mass:78},
  horse:{radius:.64,half:1.35,mass:480}
}
let ready

/** All positions use metres, +Y up, +Z forward. Player y is the foot plane.
 * A parentless static collider has no integration overhead in Rapier.
 */
export async function createSim(height,boxes=[],x=0,z=0) {
  ready??=R.init()
  await ready
  const world=new R.World({x:0,y:-9.81,z:0})
  world.timestep=FIXED
  const solids=boxes.filter(b=>b && [b.x,b.z,b.w,b.d,b.h].every(Number.isFinite) &&
    b.w>0 && b.d>0 && b.h>0).map(b=>({...b,ry:num(b.ry),y:num(b.y,height(b.x,b.z))}))
  const {navigate,safeSpot,clear}=createNavigation(height,solids)
  const heights=new Float32Array((N+1)*(N+1))
  for (let i=0; i<=N; i++)
    for (let j=0; j<=N; j++)
      heights[i*(N+1)+j]=height(i-N/2,j-N/2)
  const terrain=world.createCollider(R.ColliderDesc.heightfield(
    N,N,heights,{x:N,y:1,z:N},R.HeightFieldFlags.FIX_INTERNAL_EDGES))
  for (const b of solids) {
    world.createCollider(R.ColliderDesc.cuboid(b.w/2,b.h/2,b.d/2)
      .setTranslation(b.x,b.y+b.h/2,b.z)
      .setRotation({x:0,y:Math.sin(b.ry/2),z:0,w:Math.cos(b.ry/2)}))
  }
  const p={...safeSpot(x,z),yaw:Math.PI,stamina:100,horseStamina:100,hp:100,
    mounted:false,speed:0,vy:0,grounded:true,crouch:0}
  let profile=BODY.foot
  const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()
    .setTranslation(p.x,p.y+profile.half+GAP,p.z))
  const collider=world.createCollider(R.ColliderDesc.capsule(
    profile.half-profile.radius,profile.radius),body)
  const controller=world.createCharacterController(GAP)
  controller.enableAutostep(.31,.22,false)
  controller.enableSnapToGround(.28)
  controller.setMaxSlopeClimbAngle(.72)
  controller.setMinSlopeSlideAngle(.84)
  controller.setApplyImpulsesToDynamicBodies(true)
  controller.setCharacterMass(profile.mass)
  world.step()

  const camShape=new R.Ball(.17)
  function camera(from,to) {
    const result=new Vector3(to.x,to.y,to.z)
    const dir=result.clone().sub(from), d=dir.length()
    if (d<1e-5) return result
    dir.divideScalar(d)
    const hit=world.castShape(from,IDENTITY,dir,camShape,0,d,true,undefined,undefined,collider)
    if (hit) result.copy(from).addScaledVector(dir,Math.max(0,hit.time_of_impact-.045))
    return result
  }
  function visible(a,b) {
    const origin={x:a.x,y:a.y+1.12,z:a.z}
    const ray=new R.Ray(origin,{x:b.x-a.x,y:b.y-a.y,z:b.z-a.z})
    return !world.castRay(ray,1,true,undefined,undefined,collider)
  }
  const combat=createCombat(p,navigate,visible,height)
  let vx=0, vz=0, momentum=0, jumpHeld=false, grace=.1, requestJump=0
  let fatigue=false, horseFatigue=false, accumulator=0, buffered=null
  const props=[]
  function addProp(mesh,w,h,d,mass=4) {
    const {x,y,z}=mesh.position
    const rigid=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,z)
      .setRotation(mesh.quaternion).setCcdEnabled(true))
    world.createCollider(R.ColliderDesc.cuboid(w*.5,h*.5,d*.5)
      .setMass(mass).setFriction(.75).setRestitution(.15),rigid)
    props.push({mesh,rigid})
    return rigid
  }
  function center() {return {x:p.x,y:p.y+profile.half+GAP,z:p.z}}
  function change(next) {
    if (next===profile) return
    profile=next
    controller.setCharacterMass(profile.mass)
    collider.setShape(new R.Capsule(profile.half-profile.radius,profile.radius))
    body.setTranslation(center(),true)
    world.propagateModifiedBodyPositionsToColliders()
  }
  function teleport(x,z) {
    change(p.mounted?BODY.horse:BODY.foot)
    Object.assign(p,safeSpot(x,z,profile.radius+.04),{speed:0,vy:0,crouch:0,grounded:true})
    p.yaw=num(p.yaw,Math.PI)
    grace=.1
    vx=vz=momentum=requestJump=accumulator=0
    buffered=null
    jumpHeld=fatigue=horseFatigue=false
    combat.reset()
    body.setTranslation(center(),true)
    body.setNextKinematicTranslation(center())
    world.propagateModifiedBodyPositionsToColliders()
    return p
  }
  function setMounted(value) {
    const on=!!value
    if (on===p.mounted) return true
    if (on && !clear(p.x,p.z,p.x,p.z,BODY.horse.radius+.02)) return false
    p.mounted=on
    p.crouch=0
    vx=vz=momentum=p.speed=0
    combat.reset()
    change(on?BODY.horse:BODY.foot)
    return true
  }
  function tick(dt,input,enemies,events) {
    const dx=clamp(num(input.x),-1,1), dz=clamp(num(input.z),-1,1)
    const length=Math.hypot(dx,dz)
    const intensity=Math.min(1,length), dirX=length?dx/length:0, dirZ=length?dz/length:0
    p.hp=clamp(num(p.hp,100),0,100)
    p.stamina=clamp(num(p.stamina,100),0,100)
    p.horseStamina=clamp(num(p.horseStamina,100),0,100)
    if (p.hp) combat.step(dt,input,enemies,events)
    else p.attack=p.block=p.dodge=0
    const horse=p.mounted
    const low=!horse && p.grounded && !p.dodge && (input.crouch ||
      (profile===BODY.low && !clear(p.x,p.z,p.x,p.z,.33)))
    change(horse?BODY.horse:low?BODY.low:BODY.foot)
    p.crouch+=clamp((low?1:0)-p.crouch,-dt*6,dt*6)
    const stat=horse?'horseStamina':'stamina'
    if (p.stamina<1) fatigue=true
    else if (p.stamina>=23) fatigue=false
    if (p.horseStamina<1) horseFatigue=true
    else if (p.horseStamina>=20) horseFatigue=false

    const sprint=!!(input.sprint && !low && !p.block && !p.attack &&
      !(horse?horseFatigue:fatigue) && intensity>.1 && p.hp)
    let target=(horse ? sprint?11.6:input.walk?2.2:5.35 :
      low?1.45:sprint?5.9:input.walk?1.7:3.25)*intensity
    if (!p.hp) target=0
    if (p.hurt>.5) target*=.33
    if (!horse && (p.block || p.attack)) target*=.48
    if (sprint && p.grounded) {
      const cost=dt*(horse?6:10)*clamp(num(input.endurance,1),.6,1)
      if (horse) p.horseStamina=Math.max(0,p.horseStamina-cost)
      else combat.spend(cost)
    } else p.horseStamina=Math.min(100,p.horseStamina+dt*(horse?4:7))

    if (input.jump&&!jumpHeld) requestJump=.12
    jumpHeld=!!input.jump
    if (p.grounded) grace=.095
    else grace=Math.max(0,grace-dt)
    if (requestJump>0 && grace>0 && !low && !p.dodge && !p.attack && p.hp && p[stat]>=12) {
      if (horse) p.horseStamina-=12
      else combat.spend(12)
      p.vy=horse?4.85:4.35
      p.grounded=false
      grace=requestJump=0
      events.push('jump')
    }
    requestJump=Math.max(0,requestJump-dt)

    if (horse) {
      const yaw=length>.02 ? Math.atan2(dirX,dirZ):p.yaw
      const angle=Math.abs(angleDiff(p.yaw,yaw))
      p.yaw=turn(p.yaw,yaw,dt*clamp(4.3-.24*momentum,1.4,4.3))
      target*=Math.max(0,Math.cos(angle))
      momentum+=clamp(target-momentum,-dt*7.5,dt*4.85)
      vx=Math.sin(p.yaw)*momentum
      vz=Math.cos(p.yaw)*momentum
    } else if (p.dodge) {
      vx=p.dodgeX*p.dodge*8.6
      vz=p.dodgeZ*p.dodge*8.6
    } else {
      if (length>.02 && !p.attack && !p.block && p.hp)
        p.yaw=turn(p.yaw,Math.atan2(dirX,dirZ),dt*10.5)
      const diffX=dirX*target-vx, diffZ=dirZ*target-vz
      const acc=p.grounded?(target?19:26):6
      const t=Math.min(1,dt*acc/(Math.hypot(diffX,diffZ)||1))
      vx+=diffX*t
      vz+=diffZ*t
    }
    const wasGrounded=p.grounded
    p.vy=Math.max(-40,p.vy-9.81*dt)
    const desired={
      x:clamp(p.x+vx*dt,-LIMIT,LIMIT)-p.x,
      y:p.grounded?-.003:p.vy*dt,
      z:clamp(p.z+vz*dt,-LIMIT,LIMIT)-p.z
    }
    controller.computeColliderMovement(collider,desired)
    const delta=controller.computedMovement()
    // The character controller can misread a coplanar triangle seam as a
    // step at diagonal headings. Check the full sweep against other geometry
    // before accepting a correction on a level, uninterrupted floor.
    if (wasGrounded && Math.abs(delta.x-desired.x)+Math.abs(delta.z-desired.z)>.001 &&
        Math.abs(p.y-height(p.x,p.z))<.04) {
      const surface=height(p.x,p.z)
      if (Math.abs(height(p.x+desired.x,p.z+desired.z)-surface)<.0001 &&
          !world.castShape(center(),IDENTITY,{x:desired.x,y:0,z:desired.z},collider.shape,
            GAP,1,true,undefined,undefined,collider,undefined,c=>c.handle!==terrain.handle)) {
        delta.x=desired.x
        delta.z=desired.z
        delta.y=surface-p.y
      }
    }
    // Tiny tangential corrections at heightfield seams must not walk an
    // idle character away from a conversation or saved location.
    if (!desired.x && !desired.z && wasGrounded &&
        Math.abs(delta.x)+Math.abs(delta.z)<.001) delta.x=delta.z=0
    p.x=clamp(p.x+delta.x,-LIMIT,LIMIT)
    p.z=clamp(p.z+delta.z,-LIMIT,LIMIT)
    p.y+=delta.y
    const floor=height(p.x,p.z)
    p.grounded=p.vy<=0 && (controller.computedGrounded() || p.y<=floor+.003)
    // Keep the render surface authoritative across small heightfield errors.
    if (p.y<floor) p.y=floor
    if (p.grounded) {
      if (!wasGrounded && p.vy < -1.5) events.push('land')
      p.vy=0
    } else if (p.vy>0 && delta.y<desired.y-.003) p.vy=0
    p.speed=Math.hypot(delta.x,delta.z)/dt
    if (p.speed<.025) p.speed=0
    if (horse && p.speed<momentum*.35) momentum=Math.min(momentum,p.speed+.35)
    if (!Number.isFinite(p.y)) teleport(0,0)
    body.setNextKinematicTranslation(center())
    world.step()
    for (const {rigid,mesh} of props) {
      mesh.position.copy(rigid.translation())
      mesh.quaternion.copy(rigid.rotation())
    }
  }

  function step(dt,input={},enemies=[]) {
    const events=[]
    if (!(dt>0 && Number.isFinite(dt))) return events
    accumulator+=Math.min(dt,.25)
    if (accumulator<FIXED-1e-10 && input) {
      for (const key of ['attack','heavy','jump','dodge'])
        if (input[key]) (buffered??={})[key]=true
    }
    while (accumulator>=FIXED-1e-10) {
      accumulator-=FIXED
      tick(FIXED,buffered?{...input,...buffered}:input||{},Array.isArray(enemies)?enemies:[],events)
      buffered=null
    }
    return events
  }
  return {player:p,step,teleport,setMounted,navigate,safeSpot,camera,addProp,
    dispose(){world.free()}}
}
