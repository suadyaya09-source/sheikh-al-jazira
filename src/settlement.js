import * as T from 'three'
import { settlementMaterials } from './settlementTextiles.js'
import { addWorkyards } from './workyards.js'

const PI=Math.PI, TAU=2*PI
const timber=0xa46c43, oak=0x795036, dark=0x3c261e, ochre=0xd69159, stone=0xcc9d72, cream=0xffdfa7
const rust=0x9e3021, indigo=0x245462, sand=0xf4cf93, gold=0xeab460, rope=0xc99c65

/** Permanent architecture is built once and batched spatially by material.
 * Local frames are y-up, +z points out through the door. All dimensions are metres.
 */
export function buildSettlement(scene, height, addBox) {
  let seed=10571
  function random() {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  const choose = arr => arr[Math.floor(random()*arr.length)]
  const mats=settlementMaterials(random)
  const group=new T.Group()
  group.name='Qasr and encampment'
  scene.add(group)
  const colors=new Map()
  const flags=[], lights=[]
  const contact={p:[],attr:[],idx:[]}, bounce={p:[],attr:[],idx:[]}
  let buckets={}, ox=0, oz=0, oy=0, yaw=0, sin=0, cos=1
  const wx=(x,z)=>ox+x*cos+z*sin
  const wz=(x,z)=>oz+z*cos-x*sin
  function frame(x,z,r,draw,y=0) {
    const prev=[ox,oz,yaw,sin,cos,oy]
    const X=wx(x,z), Z=wz(x,z)
    ox=X
    oz=Z
    oy+=y
    yaw+=r
    sin=Math.sin(yaw)
    cos=Math.cos(yaw)
    draw()
    ;[ox,oz,yaw,sin,cos,oy]=prev
  }
  function site(x,z,r,draw) { frame(x,z,r,draw,height(x,z)) }
  function solid(x,z,w,d,h,y=0) { addBox(wx(x,z),wz(x,z),w,d,h,yaw,oy+y) }
  // Small contact shadows and warm pools of light share two geometry buffers.
  // The footprint is elliptical for vessels, box-shaped under buildings.
  function pool(x,y,z,w,d,opacity=.62,edge=1,lit=false,wall=false) {
    if(ox>42 && !wall) return
    const batch=lit?bounce:contact,i=batch.p.length/3
    for (const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      const X=x+w*.5*u,Z=wall?z:z-d*.5*v
      batch.p.push(wx(X,Z),oy+(wall?y+d*.5*v:y),wz(X,Z))
      batch.attr.push(u,v,opacity,edge)
    }
    batch.idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  function decals(data,light=false) {
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(data.p,3))
    geometry.setAttribute('decal',new T.Float32BufferAttribute(data.attr,4))
    geometry.setIndex(data.idx)
    const material=new T.ShaderMaterial({
      uniforms:{strength:{value:1}},
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
      blending:light?T.AdditiveBlending:T.NormalBlending,
      vertexShader:`
        attribute vec4 decal;
        varying vec4 blend;
        void main() {
          blend=decal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader:`
        uniform float strength;
        varying vec4 blend;
        void main() {
          vec2 p=abs(blend.xy);
          float d=mix(length(p),max(p.x,p.y),step(1.01,blend.w));
          float a=clamp(1.-d,0.,1.);
          a=pow(a,blend.w>1.01?.65:1.86)*blend.z*strength;
          gl_FragColor=vec4(${light?'1.,.44,.095':'.075,.04,.028'},a);
        }
      `
    })
    const m=new T.Mesh(geometry,material)
    m.renderOrder=light?2:1
    group.add(m)
    return material.uniforms.strength
  }
  function flush(name) {
    for(const [material,b] of Object.entries(buckets)) {
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
      geo.setAttribute('color',new T.Uint8BufferAttribute(b.c,3,true))
      geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2))
      geo.setIndex(b.idx)
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
      const mesh=new T.Mesh(geo,mats[material])
      mesh.name=name+' '+material
      mesh.castShadow=material!=='lit' && material!=='rug'
      mesh.receiveShadow=true
      group.add(mesh)
    }
    buckets={}
  }
  function quad(mat,c,a,b,d,e,u=1,v=1,shade=1,x=0,y=0) {
    const m=buckets[mat]??={p:[],c:[],uv:[],idx:[]}
    const i=m.p.length/3
    if (!colors.has(c)) colors.set(c,new T.Color(c).multiplyScalar(255))
    const tint=colors.get(c)
    for(const point of [a,b,d,e]) {
      const k=point===a||point===b?shade:1
      m.p.push(wx(point[0],point[2]),oy+point[1],wz(point[0],point[2]))
      m.c.push(Math.round(tint.r*k),Math.round(tint.g*k),Math.round(tint.b*k))
    }
    m.uv.push(x,y,x+u,y,x+u,y+v,x,y+v)
    m.idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  function box(mat,col,x,y,z,w,h,d,scale=1,fade=.86) {
    const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2
    const a=[x0,y0,z1], b=[x1,y0,z1], c=[x1,y0,z0], e=[x0,y0,z0]
    const A=[x0,y1,z1], B=[x1,y1,z1], C=[x1,y1,z0], E=[x0,y1,z0]
    const unit=mat==='stone'?2.75:mat==='clay'?3.5:mat==='wood'?2:1
    const U=w/unit,V=h/unit,W=d/unit
    const u=random()*.5, v=random()*.8
    // Optional upper taper for hand-formed mud-brick.
    if (scale!==1) for (const p of [A,B,C,E]) {
      p[0]=x+(p[0]-x)*scale
      p[2]=z+(p[2]-z)*scale
    }
    quad(mat,col,a,b,B,A,U,V,fade,u,v)
    quad(mat,col,b,c,C,B,W,V,fade,u,v)
    quad(mat,col,c,e,E,C,U,V,fade,u,v)
    quad(mat,col,e,a,A,E,W,V,fade,u,v)
    quad(mat,col,A,B,C,E,U,W,.95,u,v)
    if(oy+y0>.08) quad(mat,col,b,a,e,c,U,W,.8,u,v)
  }
  function plank(x,y,z,w,h,d,c=timber) { box('wood',c,x,y,z,w,h,d) }
  function section(x,y,z,w,h,d,col=ochre,mat='clay',fade=.53) {
    box(mat,col,x,y+h*.5,z,w,h,d,1,fade)
    solid(x,z,w,d,h,y)
    if(y<=0) pool(x,.012,z,w+2.15,d+2.15,.82,2)
  }
  function face(mat,c,x,y,z,w,h,u=1,v=1,shade=.82) {
    quad(mat,c,[x-w*.5,y,z],[x+w*.5,y,z],[x+w*.5,y+h,z],[x-w*.5,y+h,z],u,v,shade)
  }
  function ground(x,y,z,w,d,c=0xffffff) {
    quad('rug',c,[x-w*.5,y,z+d*.5],[x+w*.5,y,z+d*.5],[x+w*.5,y,z-d*.5],[x-w*.5,y,z-d*.5])
  }
  function banner(x,y,z,w,h) {
    const point=(u,v)=>[x+(u-.5)*w,y+h*v-.21*(1-v)*(1-Math.abs(2*u-1)),z+.029*Math.sin(u*PI*6)+.083*(1-v)]
    for(let i=0;i<18;i++) {
      const u=i/18,v=(i+1)/18
      quad('banner',0xffe5bd,point(u,0),point(v,0),point(v,1),point(u,1),1/18,1,.87,u)
    }
  }
  // Lathed profiles for local ceramics, masonry, brass coffee and water vessels.
  function lathe(mat,col,x,y,z,profile,n=12,uv=1) {
    for(let i=0;i<n;i++) {
      const a=i*TAU/n,b=(i+1)*TAU/n
      function point([h,r],t) { return [x+r*Math.sin(t),y+h,z+r*Math.cos(t)] }
      for(let j=0;j+1<profile.length;j++) {
        const l=profile[j],h=profile[j+1]
        quad(mat,Array.isArray(col)?col[j%col.length]:col,point(l,a),point(l,b),point(h,b),point(h,a),uv/n,(h[0]-l[0])/2.75,j===0?.68:.94,i*uv/n,l[0]/2.75)
      }
    }
  }
  function rod(x,y,z,X,Y,Z,r,col=timber,mat='wood',n=6,top=1) {
    const a=new T.Vector3(X-x,Y-y,Z-z), len=a.length()
    if(len<.0001) return
    a.normalize()
    const u=new T.Vector3().crossVectors(a,Math.abs(a.z)>.99?new T.Vector3(0,1,0):new T.Vector3(0,0,1)).normalize()
    const v=new T.Vector3().crossVectors(u,a)
    const points=t=>{
      const dx=(Math.sin(t)*u.x+Math.cos(t)*v.x)*r
      const dy=(Math.sin(t)*u.y+Math.cos(t)*v.y)*r
      const dz=(Math.sin(t)*u.z+Math.cos(t)*v.z)*r
      return [[x+dx,y+dy,z+dz],[X+dx*top,Y+dy*top,Z+dz*top]]
    }
    let p=points(0)
    for(let i=1;i<=n;i++) {
      const q=points(TAU*i/n)
      quad(mat,col,p[0],q[0],q[1],p[1],2*r/n,len/2,.86)
      p=q
    }
  }
  function pot(x,y,z,h,col=0xc3794d,n=10) {
    const p=[[0,.18],[.044,.2],[.08,.2],[.47,.342],[.57,.351],[.61,.348],[.654,.342],[.68,.336],[.73,.31],[.86,.17],[.94,.17],[.96,.21],[1,.21],[1,.14],[.87,.14],[.85,0]]
    const line=col===cream?rust:cream
    lathe('pottery',[col,dark,col,col,line,indigo,line,col,col,col,dark,col,line,dark,0x211814],x,y,z,p.map(([a,b])=>[a*h,b*h]),n+2)
    pool(x,y+.016,z,h*1.92,h*1.86,.92)
    pool(x,y+.016,z,h*.85,h*.84,.81)
  }
  function lantern(x,y,z,s=1,wallZ=null) {
    const profile=[[0,0],[0,.115],[.055,.145],[.08,.113],[.34,.113],[.365,.145],[.395,.138],[.465,.04],[.49,0]]
    const part=(mat,c,p)=>lathe(mat,c,x,y,z,p.map(([h,r])=>[s*h,s*r]),8)
    part('brass',0xc2884b,profile.slice(0,4))
    part('lit',0xffc67a,profile.slice(3,5))
    part('brass',0xb78340,profile.slice(4))
    for(let i=0;i<6;i++) {
      const dx=x+s*.113*Math.sin(i*PI/3),dz=z+s*.113*Math.cos(i*PI/3)
      rod(dx,y+.06*s,dz,dx,y+.36*s,dz,.012*s,dark,'wood',4)
    }
    if(y>1.15) rod(x,y+.46*s,z,x,y+.64*s,z,.013,oak,'brass',5)
    if(wallZ!=null) {
      pool(x,y+.255*s,wallZ,2.35*s,2.82*s,.49,1,true,true)
      pool(x,y+.255*s,wallZ+.005,1.31*s,1.66*s,.27,1,true,true)
    }
    if(y<.16) {
      pool(x,.021,z,.72*s,.72*s,.93)
      pool(x,.033,z,2.17*s,2.17*s,.4,1,true)
    } else {
      pool(x,.033,z,4.93*s,4.93*s,.29,1,true)
    }
    lights.push(wx(x,z),oy+y+.21*s,wz(x,z))
  }
  function post(x,z,h=2.7) {
    rod(x,0,z,x,h,z,.075,oak,'wood',8,.85)
    rod(x,h-.1,z,x,h+.05,z,.078,gold,'brass')
    rod(x,h-.05,z,x+.48,h-.05,z,.043,oak)
    rod(x,h-.43,z,x+.28,h-.05,z,.029,oak)
    lantern(x+.4,h-.66,z,1.25)
    pool(x,.015,z,.87,.87,.88)
    solid(x,z,.17,.17,h)
  }
  function standard(x,bottom,z,h,col=indigo,torn=false) {
    rod(x,bottom,z,x,bottom+h,z,.057,oak,'wood',7,.6)
    lathe('brass',gold,x,bottom+h-.06,z,[[0,.048],[.13,.083],[.36,0]],6)
    if(bottom===0)solid(x,z,.13,.13,h)
    const geo=new T.PlaneGeometry(1.6,.91,10,3)
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({map:mats.canvas.map,color:col,side:T.DoubleSide}))
    m.position.set(wx(x,z),oy+bottom+h-.64,wz(x,z))
    geo.translate(.8,0,0)
    if(torn) {
      const p=geo.attributes.position
      for(let i=0;i<p.count;i++) p.setX(i,p.getX(i)*(1.72-.36*(Math.floor(i/11)%2)))
    }
    m.frustumCulled=true
    flags.push(m)
    group.add(m)
  }
  function cushion(x,y,z,w,d,c=rust) {
    box('canvas',c,x,y+.12,z,w,.22,d,.88)
    box('canvas',cream,x,y+.175,z,w*.94,.021,d*.94)
    quad('rug',0xfff2de,[x-w*.36,y+.231,z+d*.39],[x+w*.36,y+.231,z+d*.39],[x+w*.36,y+.231,z-d*.39],[x-w*.36,y+.231,z-d*.39])
    if(y<.12)pool(x,y+.025,z,w+.4,d+.4,.74,2)
  }
  function tent(w=8,d=5,h=3.75,hero=false) {
    const A=w/2,B=d/2
    pool(0,.021,0,w+2.26,d+1.94,.88,2)
    const bays=hero?4:2
    const front=(x)=>h*(.65+.025*Math.cos(PI*2*x/w*bays))
    function roof(u,v) {
      const dx=(u-.5)*w, dz=(v-.5)*d
      const t=Math.abs(v-.5)*2
      const ripple=.033*Math.sin(14*u*PI)+.014*Math.sin(44*u*PI)
      const Y=front(dx)+(h-front(dx))*(1-t)**1.72-ripple-Math.sin(PI*(u*bays%1))**.82*(.24-.10*t)
      return [dx, Y, dz]
    }
    const count=bays*8
    for(let i=0;i<8;i++) {
      const v=(i+.5)/8
      const Y=roof(.5/bays,v)[1]-.073
      solid(0,(v-.5)*d,w,d/8,.16,Math.max(1.94,Y))
    }
    for(let i=0;i<count;i++) {
      const u=i/count,U=(i+1)/count
      for(let j=0;j<14;j++) {
        const v=j/14,V=(j+1)/14
        quad('wool',0xffffff,roof(u,V),roof(U,V),roof(U,v),roof(u,v),1/count,1/7,.89,u,1-2*V)
      }
      const a=roof(u,1),b=roof(U,1),c=roof(U,0),e=roof(u,0)
      quad('wool',0xffffff,[a[0],a[1]-.29,B],[b[0],b[1]-.29,B],b,a,1/count,.25,.8,u,.36)
      quad('wool',0xd8b99a,[c[0],0,-B],[e[0],0,-B],e,c,1/count,1,.51,u)
    }
    solid(0,-B,w,.1,h*.72)
    for(const s of [-1,1]) {
      solid(A*s,0,.1,d,h*.73)
      for(let j=0;j<14;j++) {
        const a=roof(s<0?0:1,j/14),b=roof(s<0?0:1,(j+1)/14)
        const wave=.06*Math.sin(j*2.1)
        quad('wool',0xf0d2b6,[a[0]+wave,0,a[2]],[b[0]+.06*Math.sin((j+1)*2.1),0,b[2]],b,a,1/14,1,.54,j/14)
      }
      const back=s*(A-.6)
      solid(back,-B*.4,.82,1.6,1)
      for(let i=0;i<3;i++) cushion(back,.22*i,-B*.4,.82,1.6,i===1?indigo:rust)
      pot(back,0,.41,.72,0xcc895d)
      pot(back-.38*s,0,.77,.48,0xc48756)
      for(const t of [-1,1]) {
        const end=A*s+s*.91, depth=B*t+t*1.08
        rod(A*s,front(A),B*t,end,.12,depth,.016,rope,'canvas',4)
        rod(end-.04*s,-.02,depth,end+.06*s,.32,depth,.047,oak)
      }
    }
    for(let i=0;i<=bays;i++) {
      const x=i*w/bays-A
      for(let j=0;j<2;j++) {
        const z=j===0?0:B
        const Y=j===0?h:front(x)
        rod(x,-.07,z,x,Y+.08,z,.057,oak,'wood',7,.83)
        rod(x,Y-.1,z,x,Y+.085,z,.064,rope,'canvas',7,.95)
        if(i>0&&i<bays) solid(x,z,.12,.12,Y)
        if(j===1&&i>0&&i<bays) {
          lantern(x+.008,Y-.74,z+.15)
          rod(x,Y-.104,z,x,Y-.104,z+.22,.031,oak)
        }
      }
      rod(x,h-.14,0,x,front(x)-.18,B,.05,oak)
    }
    for(let i=0;i<bays;i++) {
      const x=-A+(i+.5)*w/bays
      ground(x,.014,.12,w/bays-.12,d-.41,i%2===0?0xe0cdb7:0xffeace)
      face('rug',0xe4d2b8,x,.24,-B+.027,w/bays-.32,1.8)
      for(let j=0;j<2;j++) cushion(x+(j-.5)*(w/bays-.33)/2,0,-B+.43,(w/bays-.55)/2,.55,j?rust:indigo)
    }
    if(hero) {
      for(const s of [-1,1]) {
        const x=s*(A-1.3)
        face('rug',0xfbe4c4,x,.21,B-.03,2.51,front(x)-.37)
        solid(x,B-.03,2.51,.08,front(x)-.15)
        standard(s*(A+.78),0,B+.47,h+.5,s===1?rust:indigo)
      }
    }
  }
  function coffeeSet(x,z) {
    // Shallow brass serving tray, flared coffee pot, handle, lid and three finjan cups.
    pool(x,.023,z,1.24,1.2,.96)
    lathe('brass',0xf5c577,x,.012,z,[[0,.3],[.034,.36],[.049,.36],[.045,.34],[.028,.3],[.028,0]],28)
    const X=x+.054,Z=z+.046
    lathe('brass',0xffc569,X,.04,Z,[[0,.067],[.014,.107],[.1,.094],[.21,.055],[.265,.097],[.274,.103],[.29,.075],[.334,.043],[.342,.01],[.361,.024],[.382,0]],16)
    rod(X-.073,.212,Z,X-.179,.255,Z,.041,gold,'brass',9,.7)
    rod(X-.179,.255,Z,X-.224,.349,Z,.029,gold,'brass',9,.38)
    rod(X+.059,.299,Z,X+.167,.288,Z,.01,gold,'brass')
    rod(X+.167,.288,Z,X+.175,.193,Z,.017,gold,'brass')
    rod(X+.175,.193,Z,X+.085,.141,Z,.01,gold,'brass')
    for(const a of [.4,1.17,1.94]) {
      lathe('pottery',[cream,gold,cream,0x532c1a],x+Math.cos(a)*.22,.044,z-Math.sin(a)*.22,[[0,.025],[.046,.045],[.055,.046],[.064,.048],[.061,0]],12)
    }
  }
  site(0,8.58,PI,()=>tent(13,6.4,4.52,true))
  site(0,0,0,()=>{
    for(const a of [0,PI/2,-PI/2]) frame(0,0,a,()=>{
      ground(0,.012,2.07,2.23,2.01)
      ground(.08,.009,3.73,2.56,1.3,0xf6d4aa)
      cushion(0,0,2.83,1.42,.47,0x7c221c)
      cushion(0,.19,2.84,1.35,.4,0x352329)
    })
    coffeeSet(-.79,1.17)
    lantern(1.03,.024,1.08,.96)
    for(const s of [-1,1]) {
      pot(2.61*s,0,-1.22,.71)
      pot(2.95*s,0,-1.43,.39,indigo)
      lantern(2.18*s,.02,-1.37,1.38)
      post(3.85*s,-2.4,2.85)
    }
  })
  flush('Council')
  site(-10.7,-2.4,PI*.59,()=>tent(8.5,5.3))
  site(-15.8,-14,PI*.36,()=>tent(10,5.7,4.07))
  site(-24,-6,PI*.67,()=>tent(8.2,5.6))
  site(-12,9.8,PI*.86,()=>tent(7.2,5.05))
  site(-7.4,-12.8,0,()=>{
    standard(0,0,0,4.1,rust)
    for(let i=0;i<7;i++) pot(.6+(i%3)*.62,0,Math.floor(i/3)*.58,.52+random()*.43,choose([0xbb6236,stone,0xb97c53]))
    solid(1.2,.6,1.75,1.66,.73)
    post(-.8,.3)
  })
  flush('Encampment west')
  site(11.5,5,-PI*.65,()=>tent(7.66,5,3.55))
  site(24,-4.9,-PI*.45,()=>tent(9.85,5.6))
  site(13,-10,0,()=>{
    const parts=16,radius=6.1
    for(let i=0;i<parts;i++) {
      const a=i*TAU/parts,b=(i+1)*TAU/parts
      const x=radius*Math.sin(a),z=radius*Math.cos(a)
      const X=radius*Math.sin(b),Z=radius*Math.cos(b)
      if(i===12||i===15||i===7) continue
      if(i===10||i===14||i===2||i===6) {
        standard(x,0,z,3.75,i===10||i===6?rust:indigo)
        lantern(x,.02,z,1.2)
      }
      rod(x,0,z,x,1.13,z,.076,oak)
      rod(x,1.02,z,x,1.15,z,.08,rope,'canvas')
      solid(x,z,.155,.155,1.14)
      if([6,7,10,11,12,13,14].includes(i)) continue
      rod(x,.9,z,X,.9,Z,.059,oak)
      rod(x,.48,z,X,.48,Z,.04,oak)
      frame((x+X)/2,(z+Z)/2,(a+b)/2,()=>solid(0,0,2.41,.127,.96))
    }
    // Archery targets of bound straw.
    for(let i=-1;i<=1;i++) frame(6.58,2.41*i,-PI/2,()=>{
      for(const s of [-1,1]) rod(.33*s,0,.09,0,1.69,0,.047,timber)
      rod(0,0,-.69,0,1.45,-.03,.053,oak)
      for(let k=0;k<5;k++) {
        const r=(5-k)*.096
        for(let l=0;l<20;l++) {
          const p=l*PI/10,q=(l+1)*PI/10
          const a=.063+.006*k
          quad('canvas',k%2===0?rust:sand,[0,1.24,a],[r*Math.cos(p),1.24+r*Math.sin(p),a],[r*Math.cos(q),1.24+r*Math.sin(q),a],[0,1.24,a])
        }
      }
    })
  })
  flush('Eastern training ground')
  function awning(w,d,h,tone) {
    pool(0,.027,0,w+1.63,d+1.73,.52,2)
    solid(0,0,w,d,.15,h-.372)
    for(const s of [-1,1]) for(const k of [-1,1]) {
      const x=s*(w/2-.11),z=k*(d/2-.14)
      rod(x,-.04,z,x,h-.19*k+.21,z,.069,timber,'wood',7,.87)
      solid(x,z,.16,.16,h)
      rod(x,h-.19*k+.08,z,x,h-.19*k+.22,z,.077,rope,'canvas')
    }
    const n=Math.round(w/.46),stripes=[tone,tone,tone,cream,tone,tone,cream]
    for(let i=0;i<n;i++) {
      const c=stripes[i%7],x=i*w/n-w/2,X=(i+1)*w/n-w/2
      const Y=h-.19-.13*Math.sin(PI*i/n),Y2=h-.19-.13*Math.sin(PI*(i+1)/n)
      const cloth=(a,b,t)=>[a,b+.38*t-.21*Math.sin(PI*t),d*(.5-t)]
      for(let k=0;k<6;k++) {
        quad('canvas',c,cloth(x,Y,k/6),cloth(X,Y2,k/6),cloth(X,Y2,(k+1)/6),cloth(x,Y,(k+1)/6),.3,.4,.81)
      }
      quad('canvas',c,[x,Y-.18,d/2],[X,Y2-.18,d/2],[X,Y2,d/2],[x,Y,d/2],.24,.21)
      quad('canvas',c,[x,Y-.18,d/2],[(X+x)*.5,(Y+Y2)*.5-.32,d/2],[X,Y2-.18,d/2],[x,Y-.18,d/2],.24,.1)
    }
    for(const s of [-1,1]) rod(w/2*s-.13*s,h-.24,d/2,w/2*s-.13*s,h+.14,-d/2,.055,oak)
  }
  site(7,-20,0,()=>{
    awning(8.1,4.18,3.45,0xa45f31)
    for(const i of [-1,0,1]) {
      rod(i*2,0,1.89,i*2,1.22,1.89,.084,oak)
      rod(i*2,0,-1.83,i*2,1.22,-1.83,.084,oak)
      for(const y of [1.12,.69]) rod(i*2,y,1.89,i*2,y,-1.83,.057,timber)
      solid(i*2,0,.16,3.79,1.22)
    }
    for(const y of [1.1,.78,.45]) plank(0,y,-1.88,7.9,.145,.07)
    solid(0,-1.89,8,.16,1.17)
    plank(3,.22,2.51,1.7,.44,.66,oak)
    box('pottery',0x5f9495,3,.446,2.51,1.59,.018,.53)
    for (const s of [-1,1]) plank(3,.48,2.51+.315*s,1.7,.18,.07)
    solid(3,2.51,1.75,.69,.55)
    lantern(-3.1,0,1.58)
    pot(-2.79,0,1.03,.8)
  })
  flush('Stables')

  function crenels(x,y,z,w,step=1,col=ochre) {
    const n=Math.round(w/step)
    for(let j=0;j<n;j++) {
      const X=x+(j+.5-n/2)*w/n
      box('clay',col,X,y+.245,z,w/n*.56,.52,.43,.83)
      box('clay',cream,X,y+.51,z,w/n*.46,.074,.39,.91)
    }
  }
  function wall(w,h=4.52) {
    section(0,-.25,0,w,.98,1.66,stone,'stone')
    section(0,.73,0,w,h-.73,1.45,0xe4ab6e,'clay',.74)
    box('clay',0xeebd85,0,h-.55,0,w,.14,1.62)
    box('clay',0xf5c48b,0,h+.04,0,w,.195,1.59)
    for(let i=-w/2+2;i<w/2;i+=4.2) {
      box('clay',0xdb9d68,i,h*.48,.71,.96,h,.91,.67,.49)
      solid(i,1,.81,.38,h-.19)
      face('pottery',dark,i,3.36,1.114,.145,.64)
    }
    crenels(0,h+.13,.48,w,1.14,0xe2a269)
  }
  // Curved gateway made from a pointed arch and stepped voussoirs.
  function gate(large) {
    const R=3.27,d=2.43,base=3.22,top=6.26,n=32
    const corner=(i,r,z)=> {
      const t=i*2/n-1
      return [r*t,base+r*.78*Math.sqrt(1-t*t)*(1-.41*Math.abs(t)),z]
    }
    for(let i=0;i<n;i++) {
      const a=corner(i,R,d/2),b=corner(i+1,R,d/2),c=corner(i+1,R,-d/2),e=corner(i,R,-d/2)
      quad('stone',0xbb8358,e,c,b,a,.13,1,.86,i*.13)
      const col=i%2===0?cream:0xf3bf88
      for(const k of [-1,1]) {
        const p=k>0?a:c,q=k>0?b:e
        quad('clay',0xe7a365,p,q,[q[0],top,q[2]],[p[0],top,p[2]],.069,(top-p[1])/3.12,.78,i*.069)
        const l=k>0?i:i+1,r=k>0?i+1:i
        quad('clay',col,corner(l,R,k*(d*.5+.024)),corner(r,R,k*(d*.5+.024)),corner(r,R+.38,k*(d*.5+.024)),corner(l,R+.38,k*(d*.5+.024)),.1,.16)
      }
    }
    for(let j=0;j<8;j++) {
      const high=corner(j*4+2,R,0)[1]
      solid((j+.5)*R/4-R,0,R/4,d,top-high,high)
    }
    for(const s of [-1,1]) {
      section(s*(R+.44),0,0,.89,top,d+.06,0xde9f64)
      box('clay',cream,s*(R+.17),base/2,d/2+.08,.36,base,.115)
      for(let j=0;j<14;j++) {
        plank(s*(R-.075),1.69,(j-6.5)*.187,.15,3.39,.175,j%2?oak:timber)
      }
      for(const y of [.23,1.31,2.56,3.18]) plank(s*(R-.172),y,0,.09,.119,2.61,dark)
      solid(s*(R-.113),0,.21,2.62,3.4)
      plank(s*(R+.32),3.03,d/2+.19,.15,.113,.56,oak)
      lantern(s*(R+.32),2.21,d/2+.26,1.52,d/2+.165)
    }
    section(0,top,0,8.2,1.45,d+.17,0xf3c18c,'clay',.88)
    box('clay',0xf3be83,0,top-.03,0,8.35,.215,d+.49)
    box('clay',cream,0,top+1.45,0,8.39,.18,d+.49)
    for(let i=-7;i<=7;i++) {
      if(!large || Math.abs(i)<3 || Math.abs(i)>5) plank(i*.494,top-.31,d/2+.14,.17,.19,.73,oak)
      const x=i*.492,y=top+.59,Z=d/2+.096
      quad('pottery',dark,[x-.103,y,Z],[x+.103,y,Z],[x,y+.28,Z],[x-.103,y,Z])
    }
    crenels(0,top+1.54,d/2,8.18,.874,0xe7aa72)
    if(large) {
      for(let j=0;j<2;j++) {
        const x=(2*j-1)*2.14
        banner(x,5.61,d/2+.34,1.15,1.81)
        plank(x,7.47,d/2+.34,1.34,.075,.075)
      }
      standard(.004,top+1.5,0,3.7,rust)
    }
  }
  function tower(r,h,hero=false) {
    const n=20
    pool(0,.012,0,r*4.33,r*4.33,.96)
    pool(0,.012,0,r*3.23,r*3.23,.93)
    lathe('stone',0xe5b584,0,0,0,[[-.58,r+.16],[1.49,r],[1.66,r-.08]],n,6)
    lathe('clay',hero?0xe3a669:0xe5af78,0,0,0,[[1.66,r-.08],[h-2.17,r-.49],[h-2.05,r-.36],[h-1.56,r-.17],[h-1.4,r-.16],[h-.32,r-.15],[h-.27,0]],n,5)
    lathe('clay',cream,0,0,0,[[h-1.62,r-.16],[h-1.48,r-.105],[h-1.43,r-.17]],n,6)
    lathe('clay',cream,0,0,0,[[h-.43,r-.13],[h-.27,r-.105],[h-.24,r-.34]],n,6)
    for(let j=0;j<n;j++) frame(0,0,TAU*(j+.5)/n,()=>{
      if(j%2===0) {
        face('pottery',dark,0,h-1.16,r-.138,.144,.558)
        box('clay',0xebb37f,0,h+.054,r-.318,r*.288,.66,.43,.78)
        box('clay',cream,0,h+.36,r-.318,r*.238,.097,.38,.87)
        if(j%4===0) {
          const z=r-.298
          face('pottery',dark,0,h*.48,z,.21,.856)
          box('clay',cream,0,h*.48+.032,z,.347,.11,.18)
        }
      }
      if(hero) plank(0,h-1.95,r-.26,.151,.185,.61,oak)
    })
    solid(0,0,r*1.69,r*1.69,h)
    frame(0,0,PI/4,()=>solid(0,0,r*1.69,r*1.69,h))
    if(hero) {
      standard(0,h-.25,0,2.92,indigo)
      banner(0,h-4.16,r-.13,1.26,2.55)
      plank(0,h-1.63,r-.136,1.36,.098,.093)
      lantern(0,1.94,r+.21,1.63,r-.078)
      plank(0,2.76,r,.15,.12,.79,oak)
    }
  }
  for(const z of [-28,-76]) {
    site(0,z,z===-28?0:PI,()=>{
      gate(z===-28)
      for(const s of [-1,1]) {
        frame(s*5.93,0,0,()=>tower(2.67,z===-28?10.26:8.64,z===-28))
        frame(s*20.4,0,0,()=>wall(25.25))
        frame(s*34,0,0,()=>tower(2.24,7.34))
      }
    })
    flush(z===-28?'Southern gate':'Northern gate')
  }
  for(const s of [-1,1]) {
    site(s*34,-52,s*PI/2,()=>{
      wall(46.4)
      tower(2.12,6.75)
    })
  }
  flush('Curtain walls')
  function windowFrame(x,y,z,w,h,tint=oak,grill=true) {
    box('clay',0xf3c288,x,y+h*.5,z,w+.28,h+.24,.108)
    face('pottery',0x271917,x,y,z+.059,w,h)
    plank(x,y+h+.047,z+.084,w+.19,.14,.2,tint)
    plank(x,y-.052,z+.094,w+.26,.11,.22,tint)
    if(grill) {
      for(let i=-2;i<=2;i++) plank(x+i*w*.169,y+h/2,z+.08,.045,h,.055,timber)
      for(const s of [-1,1]) plank(x,y+h*.5+h*.28*s,z+.109,w,.046,.052,oak)
    }
  }
  function entrance(z,w=1.63,c=oak) {
    const h=2.33
    box('clay',cream,0,h/2,z+.041,w+.43,h+.08,.197)
    plank(0,h+.1,z+.162,w+.55,.178,.33,oak)
    plank(0,h/2,z+.163,w+.16,h,.139,dark)
    for(let i=0;i<10;i++) plank((i-4.5)*w*.1,h/2,z+.236,w*.092,h,.043,c)
    for(const y of [.24,.72,1.71,2.12]) {
      for(const s of [-1,1]) plank(w*.25*s,y,z+.27,w*.474,.077,.055,oak)
      for(let j=-3;j<=3;j++) if(j!==0) box('brass',gold,j*w*.133,y,z+.306,.031,.035,.025)
    }
    for(const s of [-1,1]) {
      box('brass',gold,.12*s,1.22,z+.29,.13,.21,.044)
      box('brass',dark,.12*s,1.23,z+.342,.04,.064,.077)
    }
    for(let i=-2;i<=2;i++) {
      const x=i*.32,y=h+.36
      quad('pottery',dark,[x-.103,y,z+.066],[x+.103,y,z+.066],[x,y+.201,z+.066],[x-.103,y,z+.066])
    }
    solid(0,z+.15,w+.28,.31,h)
  }
  function house(w,d,h,tall=false,enter=false,detail=true) {
    const tone=choose([0xf0b679,0xe1a063,0xe4ad77,0xe8b780,0xd99c68,0xffd495,0xdda16a])
    const paint=choose([0x447478,0x5f4539,oak,0x974627])
    const B=d/2,A=w/2
    if(!enter) {
      section(0,-.02,0,w,.52,d,stone,'stone')
      section(0,.5,0,w,h-.5,d,tone)
      entrance(B,1.58,paint)
    } else {
      const part=(w-2.44)*.5
      section(0,0,-B+.17,w,h,.34,tone)
      for(const s of [-1,1]) {
        section(s*(A-.156),0,0,.31,h,d,tone)
        section(s*(A-part*.5),0,B-.18,part,h,.36,tone)
        section(s*1.27,0,B-.196,.21,2.63,.5,cream)
        for(const k of [-1,1]) {
          cushion(s*(A-1),.02,k*1.12,1.06,2.18,indigo)
          pot(s*(A-.82),0,k*(B-.72),random()*.4+.56)
        }
      }
      section(0,2.66,B-.18,2.46,h-2.66,.36,tone)
      plank(0,2.62,B-.17,2.91,.178,.5,oak)
      ground(0,.016,-.38,w-1.03,d-1.97)
      face('rug',0xffe8cc,0,.51,-B+.37,w*.54,2.1)
      for(let i=0;i<5;i++) cushion((i-2)*.89,.01,-B+1,.86,.56)
      for(let i=-3;i<=3;i++) rod(i*.91,h-.19,-B,i*.91,h-.19,B,.095,timber)
      lantern(-.64,.057,-B+1.89,1.56)
      coffeeSet(.59,-B+1.75)
      section(0,h-.16,0,w,.19,d,tone)
    }
    for(const s of [-1,1]) {
      windowFrame(s*A*.66,1.54,B+.033,.87,.82,paint,detail)
      frame(s*A,0,s*PI/2,()=>windowFrame(0,1.43,.04,1.14,1.12,paint,false))
    }
    box('clay',cream,0,h-.21,0,w+.24,.15,d+.24)
    for(let j=0;j<4;j++) frame(0,0,j*PI/2,()=>{
      const width=j%2===0?w:d,depth=j%2===0?d:w
      box('clay',tone,0,h+.25,depth/2-.19,width,.59,.36)
      box('clay',cream,0,h+.582,depth/2-.19,width+.021,.083,.395)
    })
    if(!tall && detail) crenels(0,h+.58,B-.19,w,.77,tone)
    if(detail) {
      for(let i=0;i<9;i++) plank((i-4)*w*.105,h-.43,B+.19,.126,.138,.63,oak)
      lantern(-1.34,1.96,B+.147,.93,B+.021)
      plank(-1.34,2.47,B+.12,.108,.091,.37,oak)
      pot(A-.72,.011,B+.57,.83)
      pot(A-1.24,.011,B+.83,.59)
      solid(A-.92,B+.62,1.05,.73,.69)
    }
    if(tall) {
      const W=w*.78, H=2.59+random()*.89
      const x=choose([-1,1])*w*.059
      frame(x,-.46,0,()=>{
        section(0,h,0,W,H,d*.76,tone,'clay',.81)
        box('clay',cream,0,h+H-.21,0,W+.24,.18,d*.76+.24)
        for(const s of [-1,1]) {
          windowFrame(s*W*.269,h+.77,d*.38+.04,.83,1.21,paint,detail)
          frame(s*W*.5,0,s*PI/2,()=>windowFrame(.26,h+.89,.056,.69,.86,paint,false))
        }
        for(let i=-1;i<=1;i++) {
          face('pottery',dark,i*.19,h+1.55,d*.38+.012,.09,.294)
        }
        crenels(0,h+H,d*.38-.25,W,.85,tone)
        if(detail) {
          for(let i=-2;i<=2;i++) plank(i*.81,h+.19,d*.38+.47,.136,.16,1.13,oak)
          plank(0,h+.31,d*.38+.5,4.12,.145,1.13)
          for(let i=-6;i<=6;i++) plank(i*.32,h+.86,d*.38+.983,.053,.95,.076)
          plank(0,h+1.31,d*.38+.977,4.08,.088,.1,paint)
          face('rug',0xf7cbaf,-.12,h-.05,d*.38+1.12,1.44,1.42)
        }
      })
    }
  }

  for(const s of [-1,1]) {
    site(13.83*s,-35.91,-s*PI/2,()=>house(7.48,7.39,3.67,true))
    site(13.83*s,-46.92,-s*PI/2,()=>house(9.87,7.28,3.95,false,true))
    site(13.83*s,-58.76,-s*PI/2,()=>house(8.35,7.41,3.89,true))
    site(16.61*s,-69.05,-s*PI/2,()=>house(7.9,7.32,4.15,false))
    site(7.13*s,-68.61,-s*PI/2,()=>house(7.11,6,3.81,true))
    flush('Houses along the souq')
    for(let i=0;i<4;i++) site(26.3*s,-36.5-i*10.57,-s*PI/2,()=>house(8.63,8.36,4.05+random()*.93,i%2===0,false,false))
    site(25.82*s,-59.45,0,()=>tower(2.17,10.2))
    flush('Outer quarter')
  }
  function stall(w,d,color,goods) {
    awning(w,d,3.08,color)
    const z=d*.5-.543
    const panel=w-.57
    section(0,0,z,panel,.81,.83,timber,'wood')
    plank(0,.844,z,panel+.093,.077,.99,oak)
    for(const s of [-1,1]) {
      lantern(s*(w*.5-.26),1.95,z+.31)
      rod(s*(w*.5-.26),2.51,z+.31,s*(w*.5-.26),2.95,z+.31,.014,oak,'wood',4)
      pot(s*(w*.5-.71),0,-d*.36,.87)
    }
    face('wool',0xf9dfc9,0,.04,z+.436,panel*.941,.746,1,.86)
    ground(0,.012,-.199,w-.46,d-.54)
    if(goods==='pots') {
      for(let i=0;i<8;i++) pot((i-3.5)*.531,.891,z+random()*.124,.44+random()*.366,choose([0xa8522a,indigo,0xe78e42,cream]))
    } else if(goods==='spices') {
      const spices=[0xb7401c,0xecac35,0xa88545,0xc9692c,0x8c2714]
      for(let i=0;i<5;i++) {
        const x=(i-2)*.825
        lathe('wood',0xd9954e,x,.889,z,[[0,.29],[.19,.351],[.22,.37],[.26,.372],[.261,.325]],12)
        lathe('canvas',spices[i],x,.889,z,[[.21,.34],[.27,.3],[.54+random()*.23,.022]],12)
      }
    } else {
      for(let i=0;i<4;i++) {
        const x=(i-1.5)*1.17
        for(let j=0;j<2;j++) cushion(x,.86+j*.207,z,1.14,.71,j?indigo:rust)
      }
      for(let i=-1;i<=1;i++)face('rug',0xf1e4cf,i*1.6,.83,-d/2+.11,1.53,2.13)
      plank(0,2.997,-d/2+.118,w,.122,.12)
    }
  }
  site(-7,-45,.23,()=>{
    pool(0,.023,0,5.6,5.6,.96)
    pool(0,.023,0,3.79,3.79,.86)
    lathe('stone',0xd8b486,0,0,0,[[0,1.16],[.87,1.09],[.89,1.21],[1.03,1.21],[1.06,.89],[.23,.89],[.23,0]],24,3)
    lathe('pottery',0x366167,0,0,0,[[.52,.89],[.521,0]],24)
    solid(0,0,2.19,2.19,1.04)
    for(const s of [-1,1]) {
      rod(s*1.027,.85,0,s*1.027,3.2,0,.11,oak,'wood',7,.86)
      rod(s*1.027,2.56,0,s*.517,3.15,0,.072,timber)
      solid(s*1.027,0,.23,.26,3.18)
    }
    plank(0,3.19,0,2.69,.196,.188,oak)
    rod(-.138,3.04,0,.138,3.04,0,.22,timber,'wood',12)
    rod(0,.77,.213,0,3.11,.213,.021,rope,'canvas')
    rod(0,.43,-.201,0,3.11,-.201,.021,rope,'canvas')
    pot(1.12,0,.94,.81)
    pot(-.166,0,1.28,.396)
    lantern(-1.211,1.739,0)
    rod(-1.211,2.31,0,-1.211,3.13,0,.019,oak,'wood',5)
  })
  site(7.16,-42,-PI/2,()=>stall(5.61,3.82,0x976633,'spices'))
  for(const s of [-1,1]) {
    site(6.87*s,-35.58,-s*PI/2,()=>stall(5.74,3.5,s<0?rust:indigo,s<0?'pots':'cloth'))
    site(6.72*s,-53.34,-s*PI/2,()=>stall(5.78,3.32,s>0?rust:indigo,s<0?'cloth':'pots'))
    site(3.51*s,-46.32,0,()=>post(0,0,3.18))
    site(3.52*s,-61.26,0,()=>post(0,0,3.26))
  }
  // Woven streamers suspended between the rooftop beams.
  for(const z of [-36,-47,-57]) {
    const h=t=>5.02-1.1*Math.sin(t*PI)
    for(let i=0;i<24;i++) {
      const y=h(i/24),Y=h((i+1)/24),x=(i-12)*.879,X=x+.879
      rod(x,y,z,X,Y,z,.018,rope,'canvas',4)
      quad('canvas',[rust,sand,indigo][i%3],[x,y,z],[(x+X)/2,y-.472,z+.083],[X-.09,Y,z],[x,y,z])
    }
  }
  flush('Covered markets')

  // Wolf Valley. The broken stone tower follows the hill east of the passage.
  const ruinTones=[0xbd8552,0xd39d68,0xe8b67e,0xcf925d,0xe6b381]
  function ruinRow(x,z,rotation,steps) {
    for(let i=0;i<steps.length;i++) {
      const X=x+i*.98*Math.cos(rotation),Z=z-i*.98*Math.sin(rotation)
      site(X,Z,rotation,()=>{
        const count=steps[i],h=count*.387
        box('stone',choose(ruinTones),0,(h-.8)*.5,0,1.012,h+.8,1.046,.88,.56)
        // A missing course leaves a navigable breach with sand-covered rubble.
        if(count>0)solid(0,0,1.016,1,h+1,-.8)
        for(let k=0;k<2;k++) {
          frame(.39*k-.21,.1*random(),random()*.21,()=>box('clay',choose(ruinTones),0,count?h+.08:-.09,0,.48,.22,.68,.83))
        }
        for(const side of [-1,1]) if(random()<.68) {
          const x=random()*.8-.4,z=side*(random()*.78+.71)
          const y=height(wx(x,z),wz(x,z))-oy
          frame(x,z,random()*PI,()=>box('stone',choose(ruinTones),0,y-.05,0,.62,.25+random()*.34,.47,.75))
        }
      })
    }
  }
  site(79,-101,-1.14,()=>{
    const R=3.01,n=20
    lathe('stone',0xc89460,0,0,0,[[-2.04,R+.6],[1.32,R+.22],[1.47,R],[5.12,R-.19],[5.24,R-.13],[5.43,R-.18],[5.49,0]],n,5.62)
    const steps=[2,1,0,0,2,2,3,5,5,5,6,5,5,4,3,4,4,2,2,3]
    for(let i=0;i<n;i++) frame(0,0,TAU*(i+.5)/n,()=>{
      const h=steps[i]
      if(h>0) {
        box('stone',choose(ruinTones),0,5.38+h*.331,2.28,.891,h*.655,.88,.91,.74)
        if(i%3===1) box('clay',choose(ruinTones),-.12,5.42+h*.655,2.23,.45,.271,.57,.83)
        if(i%5===0) plank(0,5.07,2.65,.23,.19,.98,oak)
      }
      if(i%4===0) {
        face('pottery',0x2a211c,0,3.32,R-.065,.27,1.05)
        box('stone',0xcea779,0,3.32,R-.11,.48,.14,.31)
      }
    })
    solid(0,0,5.27,5.27,10.79,-2)
    frame(0,0,PI/4,()=>solid(0,0,5.27,5.27,10.79,-2))
    standard(-.73,5.44,.68,6.32,0x982619,true)
    const points=[[-1.76,4.8,3.25],[2.15,4.8,3.21],[2.07,1.98,6.1],[-1.93,2.12,6.1]]
    for(const s of [-1,1]) {
      const [x,y,z]=points[s<0?3:2]
      rod(x,-2.14,z,x,y+.21,z,.096,timber)
      solid(x,z,.2,.2,y+2.27,-2.14)
      plank(s*1.96,4.74,2.55,.155,.164,1.83,oak)
    }
    rod(-1.76,4.78,3.25,2.15,4.78,3.21,.087,oak)
    rod(-1.93,2.12,6.1,2.07,1.98,6.1,.071,oak)
    for(let i=0;i<10;i++) {
      const u=i/10,v=(i+1)/10
      const point=(t,q)=>[
        -1.76+t*3.91-.12*q,
        4.8-2.73*q-.29*Math.sin(PI*q)-.08*Math.sin(PI*t*3)-.16*t*q,
        3.22+2.88*q
      ]
      for(let j=0;j<6;j++) {
        const a=j/6,b=(j+1)/6
        if(i===2&&j>3||i===8&&j>4)continue
        quad('wool',0xcba778,point(u,b),point(v,b),point(v,a),point(u,a),.1,1/6,.67,u,1-b)
      }
    }
    for(let i=0;i<5;i++) {
      const x=(i-2)*.53,z=4.25+random()
      pot(x,height(wx(x,z),wz(x,z))-oy-.079,z,.46+random()*.42,choose(ruinTones))
    }
    lantern(-1.87,1.37,6.08,1.13)
    lantern(0,5.51,2.21,1.72)
  })
  ruinRow(72.3,-104,.23,[1,1,3,5,5,4,6,5,5,7])
  ruinRow(79.3,-98.41,-PI/2,[5,5,4,3,4,2,1,0,2,1,1])
  ruinRow(60.2,-101.22,-.035,[1,2,1,3,5,6,7,6,7,4])
  ruinRow(57.2,-84.28,.106,[3,2,2,1,0,0,1,2,3,5,4])
  ruinRow(68.32,-85.67,.21,[3,2,1,0,2,3,3,2,1])
  // Imprints from several riders, all individual quads projected onto the dune.
  const tracks=new T.BufferGeometry(),prints=[],uv=[],indices=[]
  for(let row=0;row<5;row++) {
    const offset=random()*.68, pace=.637+random()*.148, winding=.187+random()*.071
    for(let i=0;i<44;i++) {
      const x=51+i*pace+random()*.233+offset
      const z=-93.5+Math.sin(winding*x+.14*row)*.66+(row-2)*.8+(i%2-.5)*.36+random()*.12
      const a=(random()-.5)*.58+.11*Math.cos(x*.27)
      const idx=prints.length/3
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
        const X=x+.118*(u*Math.cos(a)+v*Math.sin(a))
        const Z=z+.104*(u*Math.sin(a)-v*Math.cos(a))
        prints.push(X,height(X,Z)+.028,Z)
        uv.push(u,v)
      }
      indices.push(idx,idx+1,idx+2,idx,idx+2,idx+3)
    }
  }
  tracks.setAttribute('position',new T.Float32BufferAttribute(prints,3))
  tracks.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  tracks.setIndex(indices)
  const trackMat=new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      void main(){
        float dist=length(coord);
        float a=(1.-smoothstep(.45,.91,dist))*smoothstep(-.61,-.16,coord.x+abs(coord.y)*.61);
        float edge=smoothstep(.08,.59,dist);
        gl_FragColor=vec4(.23,.119,.069,a*(.16+.43*edge));
      }
    `
  })
  group.add(new T.Mesh(tracks,trackMat))
  flush('Wolf Valley watchtower')
  const updateCrafts=addWorkyards({
    group,mats,site,frame,solid,section,rod,plank,box,lathe,pot,quad,face,ground,
    random,choose,flush,lantern,post,awning,pool,banner,cushion
  })
  decals(contact)
  const sunset=decals(bounce,true)

  const sparks=new T.BufferGeometry()
  sparks.setAttribute('position',new T.Float32BufferAttribute(lights,3))
  // Lantern halos in one pass, tested against the depth buffer.
  const halo=new T.ShaderMaterial({
    uniforms:{night:{value:1},time:{value:0}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      varying float glow;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xyz-=normalize(p.xyz)*.245;
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(510./max(-p.z,.01),3.,260.);
        glow=(.9+.1*sin(time*7.+position.x))*smoothstep(.02,1.6,-p.z);
      }
    `,
    fragmentShader:`
      uniform float night;
      varying float glow;
      void main(){
        float rad=length(gl_PointCoord-.5)*2.;
        float a=pow(max(0.,1.-rad),2.)*glow*night;
        gl_FragColor=vec4(1.,.43,.08,a*.68);
      }
    `
  })
  const motes=new T.Points(sparks,halo)
  group.add(motes)
  function update(time,wind=0,night=0) {
    const strength=Math.min(1,Math.max(0,wind))
    const light=Math.min(1,Math.max(0,+night))
    updateCrafts(time,strength,light)
    mats.lit.emissiveIntensity=.12+light*(2.68+.23*Math.sin(time*8))
    halo.uniforms.night.value=light
    halo.uniforms.time.value=time
    sunset.value=light*(.91+.064*Math.sin(time*6.01))
    motes.visible=light>.01
    for(const flag of flags) {
      const g=flag.geometry.attributes.position
      const t=time*(3.1+strength*2.7)+flag.position.z
      for(let i=0;i<g.count;i++) {
        const x=g.getX(i),v=Math.floor(i/11)/3
        g.setY(i,.91*(.5-v)-x*(.13+.11*Math.sin(x*3.3-t)))
        g.setZ(i,x*(.127+strength*.116)*Math.sin(x*5.7-t+v*.97))
      }
      g.needsUpdate=true
      flag.geometry.computeVertexNormals()
    }
  }
  return {update,group}
}
