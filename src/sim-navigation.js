/**
 * Static navigation layer, in metres. Uses the same rotated solids as Rapier.
 * The common case (one clear segment) avoids a search. A bounded A* detour is
 * cached per traveller, then straightened with swept-disc visibility checks.
 */
const CELL = 6, LIMIT = 199, GRID = .75
const hash = (x,z) => x * 1024 + z
const finite = Number.isFinite
const clamp = (v,a,b) => Math.max(a,Math.min(b,v))
export const angleDiff = (a,b) => Math.atan2(Math.sin(b-a), Math.cos(b-a))
export function turn(a,b,max) { return a + clamp(angleDiff(a,b),-max,max) }
const dirs = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]

function push(heap,n) {
  let i = heap.length
  heap.push(n)
  while (i) {
    const p = (i-1)>>1
    if (heap[p].f <= n.f) break
    heap[i] = heap[p]
    i = p
  }
  heap[i] = n
}
function pop(heap) {
  const first = heap[0], n = heap.pop()
  if (heap.length) {
    let i = 0
    while (2*i+1 < heap.length) {
      let child = 2*i+1
      if (child+1 < heap.length && heap[child+1].f < heap[child].f) child++
      if (heap[child].f >= n.f) break
      heap[i] = heap[child]
      i = child
    }
    heap[i] = n
  }
  return first
}

export function createNavigation(height,boxes) {
  const grid = new Map(), routes = new WeakMap()
  for (const b of boxes) {
    const c = Math.cos(b.ry), s = Math.sin(b.ry)
    const x = .5*(Math.abs(c)*b.w + Math.abs(s)*b.d)
    const z = .5*(Math.abs(s)*b.w + Math.abs(c)*b.d)
    const v = {...b,c,s}
    for (let i=Math.floor((b.x-x)/CELL); i<=Math.floor((b.x+x)/CELL); i++)
      for (let j=Math.floor((b.z-z)/CELL); j<=Math.floor((b.z+z)/CELL); j++) {
        const k = hash(i,j)
        if (!grid.has(k)) grid.set(k,[])
        grid.get(k).push(v)
      }
  }
  // Test the segment against rectangular solids in their own coordinates.
  // Expanding both axes is conservative at the corners.
  function clear(x,z,tx,tz,r,head = r > .51 ? 2.75 : 1.86) {
    if (Math.max(Math.abs(tx),Math.abs(tz)) > LIMIT) return false
    const dx=tx-x, dz=tz-z, y=height(x,z), ty=height(tx,tz)
    const low=Math.min(y,ty)+.07, high=Math.max(y,ty)+head
    if (!finite(low) || !finite(high)) return false
    // A locally square clearance has a wider world AABB when rotated.
    const pad=r*Math.SQRT2
    const maxX=Math.floor((Math.max(x,tx)+pad)/CELL)
    const maxZ=Math.floor((Math.max(z,tz)+pad)/CELL)
    for (let i=Math.floor((Math.min(x,tx)-pad)/CELL); i<=maxX; i++)
      for (let j=Math.floor((Math.min(z,tz)-pad)/CELL); j<=maxZ; j++) {
        const items=grid.get(hash(i,j))
        if (!items) continue
        for (const b of items) {
          if (b.y+b.h <= low || b.y >= high) continue
          const u=(x-b.x)*b.c-(z-b.z)*b.s, v=(x-b.x)*b.s+(z-b.z)*b.c
          const du=dx*b.c-dz*b.s, dv=dx*b.s+dz*b.c
          const a=b.w*.5+r, d=b.d*.5+r
          if (Math.abs(du)<1e-10 && Math.abs(u)>=a) continue
          if (Math.abs(dv)<1e-10 && Math.abs(v)>=d) continue
          const u0=Math.abs(du)<1e-10 ? -Infinity : (-a-u)/du
          const u1=Math.abs(du)<1e-10 ? Infinity : (a-u)/du
          const v0=Math.abs(dv)<1e-10 ? -Infinity : (-d-v)/dv
          const v1=Math.abs(dv)<1e-10 ? Infinity : (d-v)/dv
          if (Math.max(0, Math.min(u0,u1), Math.min(v0,v1)) <=
              Math.min(1, Math.max(u0,u1), Math.max(v0,v1))) return false
        }
      }
    // A metre-long probe also rejects cliffs along long unbroken paths.
    const length=Math.hypot(dx,dz), n=Math.max(1,Math.ceil(length/1.2))
    let prev=y
    for (let i=1; i<=n; i++) {
      const next=i===n ? ty : height(x+dx*i/n,z+dz*i/n)
      if (Math.abs(prev-next)>length/n*.83+.025) return false
      prev=next
    }
    return true
  }

  function safeSpot(x,z,r=.36) {
    x=clamp(finite(x)?x:0,-LIMIT,LIMIT)
    z=clamp(finite(z)?z:0,-LIMIT,LIMIT)
    r=clamp(finite(r)?r:.36,.1,2)
    if (clear(x,z,x,z,r)) return {x,y:height(x,z),z}
    for (let ring=1; ring<=96; ring++) {
      const d=ring*.35, n=Math.min(128,ring*8)
      for (let i=0; i<n; i++) {
        const a=i*2*Math.PI/n
        const px=x+d*Math.cos(a), pz=z+d*Math.sin(a)
        if (clear(px,pz,px,pz,r)) return {x:px,y:height(px,pz),z:pz}
      }
    }
    // Corrupted saves inside a vast blocked region can still be rescued.
    for (let d=0; d<=LIMIT; d++)
      if (clear(0,d,0,d,r)) return {x:0,y:height(0,d),z:d}
    throw new RangeError('No traversable spawn point in the world')
  }

  function plan(x,z,tx,tz,r) {
    const queue=[], best=new Map()
    const estimate=(x,z)=>Math.hypot(tx-x,tz-z)
    let closest = {x,z,i:0,j:0,g:0,f:estimate(x,z),prev:null}
    push(queue,closest)
    best.set(0,0)
    for (let count=0; queue.length && count<3500; count++) {
      const a=pop(queue)
      if (a.g > best.get(hash(a.i,a.j))) continue
      const d=estimate(a.x,a.z)
      if (d<estimate(closest.x,closest.z)) closest=a
      if (d<GRID*1.5 && clear(a.x,a.z,tx,tz,r)) {
        closest={x:tx,z:tz,prev:a}
        break
      }
      for (const [di,dj] of dirs) {
        const i=a.i+di, j=a.j+dj, k=hash(i,j)
        const g=a.g+GRID*(di && dj ? Math.SQRT2 : 1)
        if ((best.get(k)??Infinity) <= g+1e-6) continue
        const px=x+GRID*i, pz=z+GRID*j
        if (!clear(a.x,a.z,px,pz,r)) continue
        best.set(k,g)
        push(queue,{x:px,z:pz,i,j,g,f:g+estimate(px,pz)*1.08,prev:a})
      }
    }
    const rev=[]
    for (let it=closest; it.prev; it=it.prev) rev.push({x:it.x,z:it.z})
    const path=[]
    while (rev.length) {
      let i=0
      while (i<rev.length-1 && !clear(x,z,rev[i].x,rev[i].z,r)) i++
      const p=rev[i]
      x=p.x; z=p.z
      path.push(p)
      rev.length=i
    }
    return path
  }

  function navigate(e,tx,tz,speed,dt) {
    if (!e || ![e.x,e.z,tx,tz,speed,dt].every(finite) || dt<=0) return false
    const r=clamp(finite(e.radius)?e.radius:.35,.1,2)
    let path=routes.get(e)
    if (!path || Math.hypot(path.tx-tx,path.tz-tz)>1.25 || path.ttl<=0 ||
        path.r!==r || Math.hypot(e.x-path.x,e.z-path.z)>.25) {
      const goal=safeSpot(tx,tz,r+.015)
      if (!clear(e.x,e.z,e.x,e.z,r)) Object.assign(e,safeSpot(e.x,e.z,r+.01))
      const points=clear(e.x,e.z,goal.x,goal.z,r) ? [goal] : plan(e.x,e.z,goal.x,goal.z,r)
      path={tx,tz,r,points,ttl:points.length?3:1,goal}
      routes.set(e,path)
    }
    path.ttl-=dt
    // Retarget a moving goal without forcing another full grid search.
    if (path.points.length<=1 && (path.tx!==tx || path.tz!==tz) &&
        clear(e.x,e.z,tx,tz,r)) {
      path.goal={x:tx,z:tz}; path.points=[path.goal]
      path.tx=tx; path.tz=tz
    }
    let remaining=clamp(speed,0,18)*Math.min(dt,.4), moved=0
    while (remaining>0 && path.points.length) {
      const goal=path.points[0], dx=goal.x-e.x, dz=goal.z-e.z
      const d=Math.hypot(dx,dz)
      if (d<1e-4) { path.points.shift(); continue }
      const step=Math.min(d,remaining)
      e.x+=dx*step/d; e.z+=dz*step/d
      e.yaw=turn(finite(e.yaw)?e.yaw:Math.atan2(dx,dz),Math.atan2(dx,dz),dt*(r>.51?4:8))
      moved+=step; remaining-=step
      if (step===d) path.points.shift()
    }
    path.x=e.x; path.z=e.z
    e.speed=moved/dt
    e.y=height(e.x,e.z)
    return Math.hypot(path.goal.x-e.x,path.goal.z-e.z)<.03
  }
  return {navigate,safeSpot,clear}
}
