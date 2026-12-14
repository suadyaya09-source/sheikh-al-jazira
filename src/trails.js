import * as T from 'three'
import {cos,sin,height,shade,seeded} from './land.js'

// Ring-buffered tracks and sand puffs keep allocation flat on long rides.
export function trails(scene){
  const r=seeded(608),capacity=96,base=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const track=new T.InstancedMesh(base,shade(.51),capacity)
  track.frustumCulled=false
  const puffs=Array.from({length:26},()=>{
    const s=new T.Sprite(new T.SpriteMaterial({map:track.material.map,depthWrite:false,transparent:true,color:0xdab686}))
    s.visible=false;scene.add(s);return s
  })
  let index=0,ash=0
  let dummy=new T.Object3D(),empty=new T.Matrix4().makeScale(0,0,0)
  const times=new Float32Array(capacity).fill(-100)
  for(let i=0;i<capacity;i++)track.setMatrixAt(i,empty)
  scene.add(track)
  function print(p,t,side,d){
    const x=p.x+cos(p.yaw)*side+sin(p.yaw)*d,z=p.z-sin(p.yaw)*side+cos(p.yaw)*d
    const y=height(x,z)
    dummy.position.set(x,y+.022,z)
    dummy.rotation.set(Math.atan2(height(x,z-.1)-height(x,z+.1),.2),0,Math.atan2(height(x+.1,z)-height(x-.1,z),.2))
    dummy.rotateY(p.yaw)
    dummy.scale.set(p.mounted?.195:.146,1,p.mounted?.23:.335)
    dummy.updateMatrix()
    track.setMatrixAt(index,dummy.matrix);times[index]=t;index=(index+1)%capacity
    track.instanceMatrix.needsUpdate=true
    let s=puffs[ash++%puffs.length]
    s.position.set(x,y+.046,z);s.visible=true
    s.userData={time:t,strength:Math.min(1,p.speed/6),spread:r()*.36+.25}
  }
  return (p,t,dt,step,show,wind)=>{
    track.visible=show
    if(step&&show&&p.z>-26&&Math.hypot(p.x,p.z)>3){
      const side=step*(p.mounted?.17:.108)
      print(p,t,side,p.mounted?-.73:-.09)
      if(p.mounted)print(p,t,-side,.46)
    }
    for(let i=0;i<capacity;i++)if(times[i]>0&&t-times[i]>36){
      track.setMatrixAt(i,empty);track.instanceMatrix.needsUpdate=true;times[i]=-10
    }
    for(let s of puffs)if(s.visible){
      const u=s.userData,age=t-u.time
      if(!show||age>1.5){s.visible=false;continue}
      s.position.x+=dt*(.13+wind*.35);s.position.y+=dt*.24
      s.scale.setScalar((.32+age*.79)*(1+u.strength)*u.spread)
      s.material.opacity=(1-age/1.5)**2*u.strength*.61
    }
  }
}
