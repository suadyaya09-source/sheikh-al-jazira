import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'


export const {sin,cos,abs,hypot,PI}=Math
export const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h))
export function seeded(s=1215){return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296}}
const smooth=v=>clamp(v)**2*(3-2*clamp(v))
export function height(x,z){
  let fall=smooth(Math.max(abs(x)-41,z-16,-z-81)/42)
  let u=x+.32*z+3*sin(.084*z),v=z+4*sin(.055*x)
  let dunes=2.4+2.1*sin(u*.08)*cos(v*.037)+1.25*sin(v*.17+sin(x*.058))+.66*cos(u*.28)+.18*sin(z*.46+x*.18)
  let valley=smooth((abs(x)-5)/38)*.83+.17
  let pool=hypot((x+64)*.75,z+39)
  return (dunes*valley+Math.max(0,hypot(x,z)-134)*.064)*fall*smooth((pool-11)/13)-.74*smooth((11.5-pool)/4)
}
function tile(t){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
function geo(pos,col){
  let g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals()
  return g
}
function tree(rand,distant=false){
  let p=[],c=[]
  function tri(a,b,d,col,f=1){p.push(...a,...b,...d);for(let i=0;i<3;i++)c.push(col.r*f,col.g*f,col.b*f)}
  let wood=new T.Color(0x785039),lean=rand()*.8-.4
  function trunk(t,a,r){return [lean*t*t+r*cos(a),6*t,r*sin(a)+.48*sin(t*2)]}
  for(let j=0;j<38;j+=distant?6:1){
    let r=.23+.08*(1-j/38)+.03*sin(j*.45)
    for(let k=0;k<10;k++){
      let a=k*.6283, b=a+.6283, u=trunk(j/38,a,r),v=trunk(j/38,b,r),
        w=trunk(Math.min(38,j+(distant?6:1))/38,b+.11,r+.055),q=trunk(Math.min(38,j+(distant?6:1))/38,a+.11,r+.055)
      tri(u,q,w,wood,.72+rand()*.8);tri(w,v,u,wood,.32+rand()*.9)
    }
  }
  for(let j=0;j<22;j+=distant?2:1){
    let a=j*2.4,r=2.4+rand()*1.4,up=.85+j*.115, droop=2.48+rand()*.6
    let col=new T.Color(j<4?0x937443:j%3===0?0x879248:0x657836)
    function f(t,o=0,down=0){let l=t*r*(1-.38*(j/22)**3)
      return [lean+cos(a)*l+sin(a)*o,5.97+up*t-droop*t*t-down,.44+sin(a)*l-cos(a)*o]}
    let cuts=distant?6:19
    for(let k=0;k<cuts;k++){
      let t=k/cuts,b=t+1/cuts
      tri(f(t,-.06),f(b),f(t,.06),col,1.13)
      tri(f(t,.045),f(b,-.04),f(b,.045),col)
      for(let s of [-1,1]){
        let w=(.23+.34*sin(t*3.23))*(.7+rand()*.5)*(1-t**6)
        let mid=f(t+1.42/cuts,s*w*.7,w*.24),tip=f(t+2.1/cuts,s*w,w*.74)
        let h=.55+rand()*.76
        tri(f(t),mid,tip,col,h);tri(f(t),tip,f(b+.026),col,h*.86)
      }
    }
  }
  return geo(p,c)
}
function tuft(rand){
  let p=[],c=[]
  for(let j=0;j<34;j++){
    let a=rand()*6.28,x=cos(a),z=sin(a),r=rand()*.23,h=.07+rand()*.45,b=rand()*.36
    p.push(x*r-.023,0,z*r,x*(r+b),h,z*(r+b),x*r+.023,0,z*r+.04)
    let col=new T.Color(j%3?0xb2954b:0x918b47)
    for(let k of [.32,1.6,.28])c.push(col.r*k,col.g*k,col.b*k)
  }
  return geo(p,c)
}
function instances(scene,g,m,items,shadows=true){
  if(!items.length)return
  let mesh=new T.InstancedMesh(g,m,items.length),tmp=new T.Object3D()
  items.forEach(([x,y,z,a,b,c,r],i)=>{
    tmp.position.set(x,y,z);tmp.scale.set(a,b,c);tmp.rotation.y=r;tmp.updateMatrix();mesh.setMatrixAt(i,tmp.matrix)
  })
  mesh.castShadow=shadows;mesh.receiveShadow=true;scene.add(mesh);return mesh
}
export async function landscape(scene,addBox){
  let rand=seeded(),loader=new T.TextureLoader()
  const [rocks,tex,norm]=await Promise.all([new GLTFLoader().loadAsync('./wadi.glb'),loader.loadAsync('./sand.png'),loader.loadAsync('./wind.png')])
  tile(tex).colorSpace=T.SRGBColorSpace;tile(norm)
  let sand=new T.MeshStandardMaterial({map:tex,normalMap:norm,normalScale:new T.Vector2(.55,.55),roughness:.96,vertexColors:true})
  sand.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 macroUV=mat2(.38,-.29,.29,.38)*vMapUv;
      vec4 grainMap=texture2D(map,macroUV);
      float rockMix=smoothstep(.05,.41,1.-normalize(vNormal).y)*.15;
      diffuseColor.rgb *= .76+vec3(.36,.53,.82)*grainMap.rgb;
      diffuseColor.rgb += vec3(.012,.008,.002)*rockMix;`)
  }
  let terrain=[]
  for(let i=-5;i<5;i++)for(let j=-5;j<5;j++){
    let x0=i*64+32,z0=j*64+32
    let res=hypot(x0,z0)<120?56:hypot(x0,z0)<230?32:14
    let g=new T.PlaneGeometry(64,64,res,res).rotateX(-PI/2),a=g.attributes.position,uv=g.attributes.uv,cols=[]
    for(let v=0;v<a.count;v++){
      let x=x0+a.getX(v),z=z0+a.getZ(v),y=height(x,z)
      let road=smooth((3.1+.45*sin(z*.43)+.29*sin(z*2)-abs(x+.67*sin(.24*z)))/1.3)
      let trail=smooth((2.1-abs(z+.54*x+2*sin(x*.25)))/1.5)
      let n=.99+.043*sin(x*1.31)*cos(z*.91)+.07*sin(x*.18+z*.15)
      let path=Math.max(road,trail)*.27
      let dark=(1-.33*Math.exp(-.1*(x*x+z*z)))*(1-.36*smooth((12.6-hypot(.75*(x+64),z+39))/2.35))
      cols.push((n-path)*dark,(n-path*1.15)*dark,(n-path*1.25)*dark)
      a.setY(v,y);uv.setXY(v,x/7,-z/7)
    }
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3));g.computeVertexNormals()
    let mesh=new T.Mesh(g,sand);mesh.position.set(x0,0,z0);mesh.receiveShadow=true;scene.add(mesh);terrain.push(mesh)
  }
  let formations=Array.from({length:6},()=>[])
  for(let i=0;i<165;i++){
    let a=rand()*6.28,r=218+rand()*75,x=r*sin(a),z=r*cos(a)
    formations[i%4].push([x,-8,z,15+rand()*36,22+rand()*53+18*sin(a*7),16+rand()*29,a])
  }
  for(let i=0;i<55;i++){
    let a=rand()*6.28,r=85+rand()*115,x=r*sin(a),z=r*cos(a)
    if((abs(x)<49&&z<20)||hypot(x+64,z+39)<28)continue
    let s=3+rand()*10,h=4+rand()*19
    for(let q=0;q<3;q++){
      let X=x+q*s*.78,Z=z-q*s*.46,b=height(X,Z)-2
      formations[(i+q)%4].push([X,b,Z,s,h,s,0])
      addBox(X,Z,s*1.64,s*1.64,h,0,b);h*=.76;s*=.85
    }
  }
  let palms=[[6.6,-8.7],[-5.2,-6.6],[8.2,-1.6],[-6.3,1.5],[16,1],[-17,2],[11,-24],[-12.2,-22.25],[-14,-24],[17,-26],[-4,-40],[-5.7,-49],[4,-59],[-4,-68],[14,12],[-9,15],[20,-14],[22,-15]]
  for(let i=0;i<53;i++){
    let a=rand()*6.28,r=11+rand()*11;palms.push([-64+r*cos(a)*1.37,-39+r*sin(a)])
  }
  for(let i=0;i<50;i++){
    let x=rand()*154-77,z=rand()*141-105
    if(hypot(x-59.672,z+90.48)<1){x=57;z=-96}
    if(abs(x)>42||z>19||z<-82)palms.push([x,z])
  }
  let plants=[],trees=[],shadows=[]
  for(let [x,z] of palms){
    let s=.65+rand()*.76
    trees.push([x,height(x,z)-.05,z,s,s,s,rand()*6.28]);addBox(x,z,.52*s,.52*s,5*s)
    shadows.push([x,height(x,z)+.032,z,2.6,1,2.6,0])
    for(let k=0;k<5;k++){
      let u=x+rand()*2-1,v=z+rand()*2-1
      plants.push([u,height(u,v),v,1,1,1,rand()*6])
    }
  }
  for(let i=0;i<4900;i++){
    let r=rand()**1.6*184+3,a=rand()*6.28,x=r*cos(a),z=r*sin(a)
    if(abs(abs(x)-13.83)<3.61&&abs(z+46.92)<4.94)continue
    if((abs(x)<2.6&&z<4)||hypot(x-13,z+10)<4.8||hypot(x,z-6)<5)continue
    let small=(abs(x)<40&&z>-80&&z<16)
    let s=(small?.035:.17)+rand()**4*(small?.085:.37)
    let y=height(x,z)
    if(rand()>.32)formations[4+i%2].push([x,y-.012,z,s,s*.7,s*.68,a])
    else if(!small||rand()<.18)plants.push([x,y,z,s*4,s*4,s*4,a])
  }
  let time={value:0},wind={value:1}
  let mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1})
  let leaves=mat.clone()
  leaves.onBeforeCompile=s=>{
    s.uniforms.iTime=time;s.uniforms.wind=wind
    s.vertexShader='uniform float iTime, wind;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.x += wind*sin(iTime*1.52 + instanceMatrix[3].x + position.z)*(.027*max(0.,position.y-4.)+.024*min(1.,position.y));`)
  }
  let detail=[]
  // Small gravel has just two asymmetric rings. Reserve the full sculpted
  // sandstone for larger rocks and let the horizon use a coarse silhouette.
  function eroded(seed,segments,levels){
    let random=seeded(seed+603),p=[],c=[]
    let rings=levels.map(([y,radius])=>Array.from({length:segments},(_,i)=>{
      let a=i*2*PI/segments,k=radius*(1+.08*sin(3*a+seed)+random()*.14)
      return [k*cos(a),y+.06*sin(a*3)+random()*.048,k*sin(a)]
    }))
    for(let j=1;j<levels.length;j++)for(let i=0;i<segments;i++){
      let u=(i+1)%segments,a=rings[j-1],b=rings[j]
      p.push(...a[i],...b[i],...a[u],...a[u],...b[i],...b[u])
      let k=(.73+random()*.42)*(j%2?.82:1)
      for(let v=0;v<6;v++)c.push(.48*k,.205*k,.102*k)
    }
    return geo(p,c)
  }
  for(let i=0;i<6;i++){
    let g=rocks.scene.getObjectByName('rock'+i).geometry
    if(!g.attributes.color){let v=[];for(let j=0;j<g.attributes.position.count;j++)v.push(.52,.23,.12);g.setAttribute('color',new T.Float32BufferAttribute(v,3))}
    let gravel=i>3?eroded(i,6,[[-.16,1],[.58,.89],[.92,0]]):null
    let ridge=i<4?eroded(i,14,[[-.12,1.08],[.18,.97],[.28,.88],[.59,.81],[.71,.87],[.85,.76],[.98,.56],[1,0]]):null
    let bins=new Map()
    for(let item of formations[i]){
      let size=i<4?160:54,k=Math.floor(item[0]/size)+'/'+Math.floor(item[2]/size)
      if(i<4&&hypot(item[0],item[2])>211)k+='h'
      if(i>=4&&item[3]<.155)k+='s'
      if(!bins.has(k))bins.set(k,[])
      bins.get(k).push(item)
    }
    for(let items of bins.values()){
      let a=items[0],horizon=i<4&&hypot(a[0],a[2])>211
      let m=instances(scene,horizon?ridge:i>=4&&a[3]<.155?gravel:g,mat,items,i<4&&!horizon)
      if(i>3)detail.push([m,items[0]])
    }
  }
  const canopy=tree(rand),distant=tree(rand,true),palmCells=[]
  let groups=new Map()
  for(let list of [trees,plants]){
    groups.clear()
    for(let a of list){
      let k=Math.floor(a[0]/38)+'/'+Math.floor(a[2]/38)
      if(!groups.has(k))groups.set(k,[])
      groups.get(k).push(a)
    }
    let tuftMesh=tuft(rand)
    for(let set of groups.values()){
      let palm=list===trees,m=instances(scene,palm?canopy:tuftMesh,leaves,set,palm)
      if(palm)palmCells.push([m,set])
      else detail.push([m,set[0]])
    }
  }
  instances(scene,new T.PlaneGeometry(1,1).rotateX(-PI/2),shade(),shadows,false)
  let water=new T.Mesh(new T.CircleGeometry(14.5,70).rotateX(-PI/2),new T.MeshStandardMaterial({color:0x429b94,normalMap:norm.clone(),roughness:.18,metalness:.21,transparent:true,opacity:.86}))
  water.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float f=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      vec3 sky=mix(fogColor,vec3(.18,.44,.68),clamp(ray.y,0.,1.));
      outgoingLight=mix(outgoingLight*vec3(.24,.72,.68),sky*vec3(.23,.65,.72),.15+.43*f);
      #include <opaque_fragment>`)
  }
  water.material.normalMap.repeat.set(4,4);water.position.set(-64,-.14,-39);water.scale.z=.75;scene.add(water)
  return (t,w,cam,quality)=>{
    for(let [m,set] of palmCells){
      let close=set.some(a=>hypot(cam.x-a[0],cam.z-a[2])<[12,18,27,42,68][quality])
      m.geometry=close?canopy:distant
      m.castShadow=close
    }
    for(let [m,a] of detail)m.visible=hypot(cam.x-a[0],cam.z-a[2])<(quality?85:53)
    time.value=t;wind.value=w;water.material.normalMap.offset.set(t*.02,t*.007)
    for(let m of terrain)m.visible=hypot(m.position.x-cam.x,m.position.z-cam.z)<(quality?265:140)
  }
}
let shadowTex
export function shade(opacity=.52) {
  if(!shadowTex){
    let c=document.createElement('canvas');c.width=c.height=128
    let ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#fff');g.addColorStop(.55,'#ffffff55');g.addColorStop(1,'#ffffff00')
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);shadowTex=new T.CanvasTexture(c)
  }
  return new T.MeshBasicMaterial({color:0x271809,map:shadowTex,transparent:true,opacity,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
}
export function addProps(scene,sim){
  let lathe=new T.LatheGeometry([[0,-.33],[.15,-.33],[.18,-.24],[.225,-.06],[.21,.1],[.135,.19],[.1,.25],[.12,.28],[.12,.31],[.095,.31],[.082,.23],[.15,.1],[0,.04]].map(v=>new T.Vector2(...v)),18)
  for(let [x,z] of [[-3.5,-11],[-3.1,-11.2],[3.35,-38],[3.11,-38.5],[2.8,-18]]){
    let jar=new T.Mesh(lathe,new T.MeshStandardMaterial({color:0xb7653d,roughness:.72}))
    jar.position.set(x,.34,z);jar.castShadow=true;scene.add(jar)
    sim.addProp?.(jar,.4,.64,.4)
  }
}
