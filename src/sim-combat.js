import {turn} from './sim-navigation.js'

const clamp = (x,a,b) => Math.max(a,Math.min(b,x))
const num = (x,d) => Number.isFinite(x) ? x : d
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z)

/** A swept game-space arc over an animation's active interval.
 * Test the portion crossed this tick, not the destination pose alone. */
export function overlapsArc(a,b,from,to,reach,arc,reverse=false) {
  const dx=b.x-a.x, dz=b.z-a.z, d=Math.hypot(dx,dz)
  if (d>reach || d<.001 || Math.abs(a.y-b.y)>1.35) return false
  const ahead=dx*Math.sin(a.yaw)+dz*Math.cos(a.yaw)
  if (ahead<=0) return false
  const side=(dx*Math.cos(a.yaw)-dz*Math.sin(a.yaw))*(reverse?-1:1)
  const angle=Math.atan2(side,ahead)
  const margin=Math.asin(Math.min(.95,.32/d))
  return angle >= (2*from-1)*arc-margin && angle <= (2*to-1)*arc+margin
}

function swingStep(who,dt,duration) {
  const before=who.attack, after=before+dt/duration
  who.attack=after>=1?0:after
  if (after<.33 || before>.62) return null
  return [clamp((before-.33)/.29,0,1),clamp((after-.33)/.29,0,1)]
}
const faces=(a,b)=>Math.sin(a.yaw)*(b.x-a.x)+Math.cos(a.yaw)*(b.z-a.z) > .25*dist(a,b)

export function createCombat(p,navigate,visible,height) {
  const states=new WeakMap()
  let counter, guardTime, staminaDelay, contact, pending, dodgeTime, attackHeld, dodgeHeld
  // Match Saud's default pose in actors.js. Each new swing alternates.
  let side=-1
  function reset() {
    counter=guardTime=staminaDelay=dodgeTime=pending=0
    contact=new WeakSet()
    attackHeld=dodgeHeld=false
    Object.assign(p,{attack:0,hurt:0,dodge:0,block:0,heavy:false,counter:false,dodgeX:0,dodgeZ:0})
  }
  reset()
  function spend(amount) {
    p.stamina=Math.max(0,p.stamina-amount)
    staminaDelay=.65
  }
  function stateOf(e,i) {
    if (!states.has(e)) {
      states.set(e,{wait:.52+i*.24,guards:0,round:i,hit:false})
      Object.assign(e,{attack:0,block:0,hurt:0,speed:0,hp:num(e.hp,100),
        yaw:num(e.yaw,Math.atan2(p.x-e.x,p.z-e.z)),y:num(e.y,height(e.x,e.z))})
    }
    return states.get(e)
  }

  function step(dt,input,enemies,events) {
    const active=enemies.filter(e=>e && Number.isFinite(e.x) && Number.isFinite(e.z))
    active.forEach(stateOf)
    const endurance=clamp(num(input.endurance,1),.6,1)
    const power=clamp(num(input.power,1),.5,1.5)
    p.hurt=Math.max(0,p.hurt-3.2*dt)
    counter=Math.max(0,counter-dt)
    staminaDelay-=dt
    if (staminaDelay<=0) p.stamina=Math.min(100,p.stamina+dt*(p.block?6:16))

    const attack=!!(input.attack || input.heavy)
    if (attack&&!attackHeld) {
      pending=.14
      p.nextHeavy=!!input.heavy
    }
    attackHeld=attack
    if (input.dodge && !dodgeHeld && p.grounded && !p.mounted &&
        !dodgeTime && !p.attack && p.stamina>=20*endurance && p.hurt<.55) {
      const l=Math.hypot(input.x,input.z)
      p.dodgeX=l>.05 ? input.x/l : -Math.sin(p.yaw)
      p.dodgeZ=l>.05 ? input.z/l : -Math.cos(p.yaw)
      dodgeTime=.42
      spend(20*endurance)
      events.push('dodge')
    }
    dodgeHeld=!!input.dodge
    dodgeTime=Math.max(0,dodgeTime-dt)
    p.dodge=dodgeTime?Math.sin(Math.PI*dodgeTime/.42):0

    const guarding=input.block && p.stamina>1 && !p.attack && !dodgeTime && p.hurt<.5
    if (guarding) { guardTime+=dt; p.block=Math.min(1,p.block+dt*12) }
    else { guardTime=0; p.block=Math.max(0,p.block-dt*12) }

    if (pending>0 && !p.attack && !dodgeTime && p.hurt<.42 && (!guarding||counter)) {
      const cost=(counter?6:p.nextHeavy?26:13)*endurance
      if (p.stamina>=cost) {
        p.heavy=p.nextHeavy
        p.counter=counter>0
        spend(cost)
        p.attack=.001
        p.block=guardTime=counter=pending=0
        side=-side
        contact=new WeakSet()
        events.push('swing')
      }
    }
    pending=Math.max(0,pending-dt)
    if (p.attack) {
      const arc=swingStep(p,dt,p.counter ? .39 : p.heavy ? .87 : .56)
      if (arc) for (const e of active) {
        if (e.hp<=0 || contact.has(e) ||
            !overlapsArc(p,e,...arc,p.mounted?3.05:p.heavy?2.55:2.25,p.heavy?1.1:.92,side<0) ||
            !visible(p,e)) continue
        contact.add(e)
        const state=states.get(e)
        if (e.block>.45 && faces(e,p) && !p.heavy && !p.counter) {
          events.push('blocked')
          state.guards=0
          state.wait=.2
          continue
        }
        e.hp=Math.max(0,e.hp-Math.round((p.counter?53:p.heavy?46:28)*power))
        e.hurt=1
        e.block=e.attack=e.speed=0
        state.guards=0
        state.wait=p.heavy?.86:.52
        events.push('hit')
        if (e.hp===0) events.push('down')
      }
    }

    let committed=active.filter(e=>e.attack && e.hp>0).length
    for (let i=0; i<active.length; i++) {
      const e=active[i], state=states.get(e)
      e.hurt=Math.max(0,e.hurt-dt*2.8)
      e.speed=0
      if (e.hp<=0 || e.passive || p.hp<=0) continue
      state.wait=Math.max(0,state.wait-dt)
      state.guards=Math.max(0,state.guards-dt)
      const d=dist(p,e), yaw=Math.atan2(p.x-e.x,p.z-e.z)
      if (!e.attack) e.yaw=turn(e.yaw,yaw,dt*6)
      if (e.hurt>.22) continue
      if (e.attack) {
        const sweep=swingStep(e,dt,.92)
        if (sweep && !state.hit && p.dodge<.35 &&
            overlapsArc(e,p,...sweep,2.12,.81,state.round%2===1) && visible(e,p)) {
          state.hit=true
          if (guardTime && guardTime<.205 && faces(p,e)) {
            e.hurt=1
            e.attack=0
            state.wait=1.05
            counter=.75
            events.push('parry')
          } else if (p.block>.5 && faces(p,e) && p.stamina>=10) {
            spend(10*endurance)
            events.push('blocked')
          } else {
            p.hp=Math.max(0,p.hp-clamp(num(e.damage,13),1,100))
            p.hurt=1
            p.attack=0
            events.push('hurt')
            if (!p.hp) events.push('defeat')
          }
        }
        if (!e.attack) state.wait=Math.max(state.wait,.74+(state.round%3)*.13)
        continue
      }
      if (state.guards && d<2.75) {
        e.block=Math.min(1,e.block+dt*10)
        continue
      }
      e.block=Math.max(0,e.block-dt*9)
      const seen=d<4 && visible(e,p)
      if (d>1.7 || !seen) {
        // Companions approach off-centre and wait for an opening.
        const offset=active.length>1 ? (i%2?1:-1)*Math.min(1.1,d*.38):0
        navigate(e,p.x+Math.cos(yaw)*offset,p.z-Math.sin(yaw)*offset,
          clamp(num(e.pace,2.15),0,5),dt)
      } else if (d<.83) {
        navigate(e,e.x-Math.sin(yaw),e.z-Math.cos(yaw),1.3,dt)
        e.yaw=yaw
      } else if (!state.wait && faces(e,p) && committed<2) {
        if (++state.round%3===0) {
          state.guards=.58
          state.wait=.73
        } else {
          e.attack=.001
          state.hit=false
          committed++
          events.push('enemySwing')
        }
      }
    }
  }
  return {step,reset,spend}
}
