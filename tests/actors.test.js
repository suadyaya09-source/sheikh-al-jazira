/** Asset and movement regressions against the production Three.js rigs. */
import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,PerspectiveCamera} from 'three'
import {horse,human,actorStride} from '../src/actors.js'

const point=(a,name,offset=[0,0,0])=>new Vector3(...offset).applyMatrix4(a.root.getObjectByName(name).matrixWorld)
function pose(a,state){
  a.update(1/60,state)
  a.root.updateMatrixWorld()
}
for(const role of ['saud','mohammed','ibrahim','messenger','guard','villager','merchant','rival','horse']){
  test(role+' has valid geometry, normalized skin weights and a shared LOD skeleton',()=>{
    const actor=role==='horse'?horse():human(role)
    const [near,far]=actor.root.children
    assert.equal(near.skeleton,far.skeleton)
    assert.ok(far.geometry.index.count<near.geometry.index.count*.34)
    const {position,skinIndex,skinWeight}=near.geometry.attributes
    assert.equal(position.count,skinIndex.count)
    assert.equal(position.count,skinWeight.count)
    for(const attribute of Object.values(near.geometry.attributes))assert.ok(attribute.array.every(Number.isFinite))
    assert.ok(skinIndex.array.every(i=>i<near.skeleton.bones.length))
    for(let i=0;i<skinWeight.array.length;i+=4){
      const w=skinWeight.array
      assert.ok(Math.abs(w[i]+w[i+1]+w[i+2]+w[i+3]-1)<1e-6)
    }
    for(const obj of [near,far])assert.ok(obj.geometry.index.array.every(i=>i<position.count))
    const camera=new PerspectiveCamera()
    for(const [distance,close] of [[2,true],[32,false],[1,true]]){
      camera.position.z=distance
      camera.updateMatrixWorld()
      actor.root.update(camera)
      assert.equal(near.visible,close)
      assert.equal(far.visible,!close)
    }
  })
}

test('Guard copies reuse surface data and can hold different poses',()=>{
  const a=human('guard',3),b=human('guard',3)
  assert.equal(a.root.children[0].geometry,b.root.children[0].geometry)
  assert.notEqual(a.root.children[0].skeleton,b.root.children[0].skeleton)
  pose(a,{time:1,sit:1})
  pose(b,{time:1})
  assert.ok(point(b,'head').y-point(a,'head').y>.6)
})

test('Changing tack updates both saddle blankets without touching the other horse',()=>{
  const a=horse(),b=horse()
  const original=b.root.children.map(m=>m.geometry)
  pose(a,{tack:1})
  for(let i=0;i<2;i++){
    assert.equal(b.root.children[i].geometry,original[i])
    const upgraded=a.root.children[i].geometry
    assert.notEqual(upgraded.attributes.uv,original[i].attributes.uv)
    assert.equal(upgraded.attributes.position,original[i].attributes.position)
    const [start,end]=original[0].userData.blanket
    for(const j of [start,end-1])assert.ok(upgraded.attributes.uv.getX(j)-original[i].attributes.uv.getX(j)>.49)
  }
  pose(a,{tack:0})
  assert.deepEqual(a.root.children.map(m=>m.geometry),original)
})

test('Coffee cup follows the sipping hand and meets the lower lip through the breathing cycle',()=>{
  const saud=human()
  for(let frame=0;frame<61;frame++){
    pose(saud,{sit:1,drink:1,time:frame/16})
    const rim=point(saud,'cup',[0,.024,-.037])
    const lip=point(saud,'head',[0,.054,.096])
    assert.ok(rim.distanceTo(lip)<.018)
    for(const side of [-1,1])assert.ok(point(saud,'boot'+side).y>.08)
  }
  pose(saud,{drink:0})
  assert.ok(saud.root.getObjectByName('cup').scale.y<.001)
})

for(const [name,action] of Object.entries({
  guard:{block:1},sweep:{attack:.44},heavy:{attack:.51,heavy:true},
  riding:{ride:1,attack:.39,speed:6},speech:{talk:1,sit:1}
})){
  test(name+' keeps the animated hilt attached to the palm',()=>{
    const a=human(name==='speech'?'ibrahim':'saud')
    for(let i=0;i<16;i++){
      pose(a,{armed:1,time:i*.25,phase:i*Math.PI/8,...action})
      const grip=point(a,'hand-1',[.025,-.072,.011])
      assert.ok(point(a,'sword').distanceTo(grip)<1e-5)
    }
  })
}

// Translate by one full in-world stride and sample the world-space support foot.
// Toe-off is separated from stance to avoid counting the next stride's touchdown.
for(const [name,speed,mounted,crouch=0] of [
  ['crouch',1.45,false,1],['walk',1.7,false],['jog',3.25,false],['sprint',5.9,false],
  ['horse walk',2.2,true],['trot',5.35,true],['canter',7,true],['gallop',11.6,true]
]){
  test(name+' supports weight, lifts feet and limits fore-aft slip at contact',()=>{
    const a=mounted?horse():human(), samples=120
    const feet=mounted?['fetlockF-1','fetlockF1','fetlockH-1','fetlockH1']:['boot-1','boot1']
    const traces=feet.map(()=>[])
    for(let i=0;i<samples;i++){
      const ratio=i/samples
      const dz=ratio*actorStride(speed,mounted)
      a.root.position.z=dz
      pose(a,{speed,crouch,phase:ratio*2*Math.PI,time:dz/speed})
      for(let j=0;j<feet.length;j++){
        const y=mounted?(j<2?-.189:-.161):-.104
        traces[j].push(point(a,feet[j],[0,y,.062]))
      }
    }
    for(let j=0;j<traces.length;j++){
      const trace=traces[j],ys=trace.map(p=>p.y)
      assert.ok(Math.min(...ys)>-.018 && Math.min(...ys)<.013,feet[j]+' contact')
      assert.ok(Math.max(...ys)>.07,feet[j]+' clear swing')
      let longest=[],current=[]
      for(const p of trace){
        if(p.y>.009){current=[];continue}
        current.push(p.z)
        if(current.length>longest.length)longest=current
      }
      assert.ok(longest.length>=8,feet[j]+' contact duration')
      const slip=Math.max(...longest)-Math.min(...longest)
      assert.ok(slip<.065,feet[j]+' planted drift '+slip)
    }
  })
}

test('Saddle motion is phase-locked with the rider throughout the gait transitions',()=>{
  const a=horse(),r=human()
  r.root.position.y=.62
  for(let i=0;i<100;i++){
    const state={speed:i*.117,phase:i*.2,time:i*.023,ride:1}
    pose(r,state);pose(a,state)
    assert.ok(Math.abs((point(r,'hips').y-point(a,'barrel').y)-.44)<.00001)
  }
})

for(const mounted of [true,false]){
  test((mounted?'Hooves':'Boots')+' follow uneven terrain in rotated world coordinates',()=>{
    const a=mounted?horse():human()
    const ground=(x,z)=>.18*z
    a.root.rotation.y=Math.PI/2
    pose(a,{ground})
    const limb=mounted?'fetlockF':'boot'
    assert.ok(point(a,limb+'-1').y-point(a,limb+'1').y>.03)
  })
}
test('Wind deflects fabric, with follow-through after it stops',()=>{
  const a=human(),b=human()
  for(let i=0;i<60;i++){
    pose(a,{wind:2,time:i/60})
    pose(b,{wind:0,time:i/60})
  }
  const angle=o=>o.root.getObjectByName('sash').rotation.x
  assert.ok(angle(a)>angle(b)+.01)
  pose(a,{wind:0,time:1})
  assert.ok(angle(a)>angle(b)+.01)
})
