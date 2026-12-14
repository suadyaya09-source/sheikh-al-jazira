import * as T from 'three'
import {seeded,clamp,PI,sin,cos,shade,abs} from './land.js'

function cloudNoise(){
  let r=seeded(11),a=Uint8Array.from({length:256*256},()=>r()*256)
  let t=new T.DataTexture(a,256,256,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t
}
const skyFragment=`
uniform float clock,day,dusk,storm;
uniform vec3 sun, horizon;
uniform sampler2D noiseTex;
varying vec3 vPos;
float clouds(vec2 p){
  float f=0.,a=.52;
  for(int i=0;i<5;i++){
    f+=a*texture2D(noiseTex,p).x;
    p=mat2(1.8,1.2,-1.2,1.8)*p;
    a*=.515;
  }
  return f;
}
void main(){
  vec3 dir=normalize(vPos); float h=max(.0,dir.y);
  float angle=clamp(dot(dir,sun),0.,1.);
  vec3 deep=mix(vec3(.003,.009,.04),vec3(.044,.237,.52),day);
  deep=mix(deep,vec3(.11,.095,.26),dusk*.72);
  vec3 base=mix(horizon,deep,1.-exp(-3.9*h));
  vec2 uv=dir.xz/(h+.078)*.021;
  float f=clouds(uv*vec2(.76,1.65)+vec2(clock*.00034,0.));
  float streak=smoothstep(.49-.16*storm,.771,f)*smoothstep(0.,.13,h);
  vec3 cloud=mix(vec3(.073,.113,.202),vec3(1.12,1.,.89),day);
  cloud=mix(cloud,vec3(1.73,.56,.25),dusk*.63);
  base=mix(base,cloud,streak*.67);
  vec3 lit=mix(vec3(.38,.65,1.35),vec3(1.8,1.42,.95),day);
  lit=mix(lit,vec3(2.25,.77,.18),dusk*.78);
  float d=distance(dir,sun);
  base+=lit*(.48*pow(angle,9.)+.65*pow(angle,110.)+1.9*exp(-d*28.))*(1.-storm*.87)*(day+.17);
  base+=lit*4.*(1.-smoothstep(.024,.026,d))*(1.-storm);
  vec2 stars=dir.xz/(1.+h)*360.;
  float star=step(.989,texture2D(noiseTex,(floor(stars)+.5)/256.).x);
  base+=star*(1.-smoothstep(.01,.23,length(fract(stars)-.5)))*smoothstep(.04,.35,h)*(1.-day)*(1.-storm);
  base=mix(base,horizon,storm*(.42+.58*exp(-h*3.)));
  gl_FragColor=vec4(base,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export function atmosphere(scene,renderer){
  let rnd=seeded(),v=new T.Vector3(),dir=new T.Vector3()
  let u={sun:{value:dir},noiseTex:{value:cloudNoise()},clock:{value:0},day:{value:0},dusk:{value:0},storm:{value:0},horizon:{value:new T.Color()}}
  let sky=new T.Mesh(new T.SphereGeometry(490,42,24),new T.ShaderMaterial({uniforms:u,side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 vPos;void main(){vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:skyFragment}))
  sky.renderOrder=-100;scene.add(sky)
  scene.fog=new T.FogExp2(0xf6d4bc,.006)
  let key=new T.DirectionalLight(),fill=new T.HemisphereLight(),flame=new T.PointLight(0xff9037,14,10,1.68)
  flame.position.set(0,.91,0)
  key.castShadow=true;key.shadow.bias=-.00024;key.shadow.normalBias=.025
  Object.assign(key.shadow.camera,{left:-21,right:21,bottom:-21,top:21,near:2,far:130});key.shadow.camera.updateProjectionMatrix()
  let bounce=new T.DirectionalLight(0xffdeab,.5)
  bounce.position.set(2,2.7,4);scene.add(key,key.target,fill,flame,bounce)
  let hearth=new T.Group();scene.add(hearth)
  for(let i=0;i<18;i++){
    let a=i*2*PI/18
    let pebble=new T.Mesh(new T.DodecahedronGeometry(.145,0),new T.MeshStandardMaterial({color:i%2?0x594436:0x7e644d}))
    pebble.position.set(.59*sin(a),.055,.59*cos(a));pebble.scale.set(1,.7,1);pebble.rotation.set(a,a*2,0);hearth.add(pebble)
    if(i%3===0){
      let log=new T.Mesh(new T.CylinderGeometry(.051,.07,.81,7),new T.MeshStandardMaterial({color:0x322223}))
      log.position.set(.17*sin(a),.125,.17*cos(a));log.rotation.set(0,a,1.5,'YXZ');hearth.add(log)
    }
  }
  const glow=shade().map
  let fire=new T.Group();hearth.add(fire)
  let planes=[]
  for(let i=0;i<31;i++){
    let a=i*2.4,r=rnd()*.31
    let ember=new T.Sprite(new T.SpriteMaterial({color:i%4?0xff5e0b:0xffda54,map:glow,depthWrite:false,blending:T.AdditiveBlending}))
    ember.position.set(sin(a)*r,.33,cos(a)*r);fire.add(ember);planes.push(ember)
  }
  let sparks=new T.BufferGeometry(),data=new Float32Array(90*3)
  sparks.setAttribute('position',new T.BufferAttribute(data,3))
  fire.add(new T.Points(sparks,new T.PointsMaterial({size:.037,color:0xffae45,map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending})))
  let lightPool=new T.Mesh(new T.PlaneGeometry(5.2,5.2).rotateX(-PI/2),new T.MeshBasicMaterial({color:0xfe5726,transparent:true,map:glow,depthWrite:false,blending:T.AdditiveBlending,opacity:.3}))
  lightPool.position.y=.025;fire.add(lightPool)
  let far=new T.PointLight(0xffaf59,28,17,1.68);far.position.set(1,3,-29);scene.add(far)
  const mote=new T.BufferGeometry(),m=new Float32Array(1250*3),seeds=m.map(()=>rnd())
  mote.setAttribute('position',new T.BufferAttribute(m,3))
  const motes=new T.Points(mote,new T.PointsMaterial({size:.032,map:glow,transparent:true,depthWrite:false,opacity:.56,color:0xffdfab}))
  motes.frustumCulled=false;scene.add(motes)
  const C=c=>new T.Color(c)
  const colors=[0x425f91,0xfde1bc,0xffac6d,0xe4b187,0x8a9ba9,0x94bcff,0xfff2db,0xff9b50,0x91b3ee,0xc5e2ff,0x817e9d,0xffd49d].map(C)
  const smoke=Array.from({length:11},()=>{let s=new T.Sprite(new T.SpriteMaterial({color:0xc0a998,transparent:true,map:glow,depthWrite:false}));fire.add(s);return s})
  let shadowSize=0
  return function update(t,hour,camera,player,weather,preset,lit=true,menu=false){
    let theta=(hour-6)*PI/12,alt=sin(theta),day=clamp((alt+.17)*3.6),dusk=clamp(1-abs(alt-.045)*3.4)
    let storm=weather==='dust'?.86:weather==='rain'?.68:0
    sky.position.copy(camera.position)
    u.clock.value=t;u.day.value=day;u.dusk.value=dusk;u.storm.value=storm
    dir.set(cos(theta)*.73,Math.max(.24,alt+.06),-.56+.12*sin(theta)).normalize()
    if(alt<-.16)dir.set(-.46,.32+(-alt-.16)*.28,-.83).normalize()
    let horizon=u.horizon.value.copy(colors[0]).lerp(colors[1],day).lerp(colors[2],dusk).lerp(colors[weather==='rain'?4:3],storm)
    scene.fog.color.copy(horizon)
    scene.fog.density=.0058+.0025*(1-day)+storm*.027
    key.color.copy(colors[5]).lerp(colors[6],day).lerp(colors[7],dusk*.84)
    key.intensity=(1.02+day*2.05)*(1-storm*.72)
    let anchor=v.copy(player);anchor.y=Math.max(0,anchor.y)
    if(alt>-.13&&alt<.35)anchor.y+=.5
    key.position.copy(anchor).addScaledVector(dir,54);key.target.position.copy(anchor)
    fill.color.copy(colors[8]).lerp(colors[9],day)
    fill.groundColor.copy(colors[10]).lerp(colors[11],day)
    fill.intensity=.96+day*.94
    bounce.intensity=menu?1.29:.32
    bounce.color.set(menu?0xffdda7:day<.4?0x90c2ff:0xffe2bb)
    renderer.toneMappingExposure=1.03+.18*(1-day)
    const size=[0,1024,2048,3072,4096][preset]
    if(size!==shadowSize){
      renderer.shadowMap.enabled=!!size;key.castShadow=!!size
      key.shadow.mapSize.setScalar(size||512)
      key.shadow.map?.dispose();key.shadow.map=null;shadowSize=size
    }
    flame.intensity=lit?(15+sin(t*12)*1.3+cos(t*27)*.72):0
    far.intensity=(1-day)*42;fire.visible=lit
    if(lit){
      smoke.forEach((s,i)=>{let k=(i*.359+t*.388)%1;s.position.set(k*k*(weather==='wind'?2.5:.88)+.11*sin(i+t*2),.58+k*2.6,.14*cos(t+i));s.scale.setScalar(.5+1.7*k);s.material.opacity=.105*sin(k*PI)})
      planes.forEach((o,i)=>{let h=.49+.22*sin(t*9+i*1.2)+.12*cos(t*17-i*.52);o.position.y=.21+h*.3;o.scale.set(.28+h*.2,h*1.41,1)})
      for(let i=0;i<data.length;i+=3){
        let l=(t*.78+i*.481)%1
        data[i]=sin(i)*.28+sin(i+t*4)*.09+l*l*.58;data[i+1]=.19+l*l*1.75;data[i+2]=cos(i)*.24+sin(t*6+i)*.052
      }
      sparks.attributes.position.needsUpdate=true
    }
    let rain=weather==='rain',intensity=rain?1:weather==='dust'?1:.18
    let count=Math.floor(1250*intensity)
    mote.setDrawRange(0,count);motes.material.color.set(rain?0xaacbde:0xffdab0)
    motes.material.size=rain?.068:storm?.17:.03
    motes.position.copy(player)
    for(let i=0;i<count*3;i+=3){
      m[i]=(seeds[i]*38+t*(.37+storm*3.6))%38-19
      m[i+1]=rain?14-(seeds[i+1]*15+t*12)%15:seeds[i+1]*7+.28*sin(t+i)
      m[i+2]=seeds[i+2]*38-19
    }
    mote.attributes.position.needsUpdate=true
    return 1-day
  }
}

