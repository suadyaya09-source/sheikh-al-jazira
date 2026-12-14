/**
 * Original parametric character art for Sheikh al-Jazira.
 * All the surfaces are drawn at rest in metres, then bound to a single
 * weighted skeleton per actor. Local +Z points in the direction of travel.
 */
import * as T from 'three'

const {sin,cos,sqrt,acos,PI,abs,pow,max,min,atan2} = Math
const tau=PI*2, mix=(a,b,t)=>a+(b-a)*t, sat=x=>max(0,min(1,x))
const smooth=x=> (x=sat(x),x*x*(3-2*x))
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const down=vec(0,-1,0)
const axes=[-1,1]
const colourCache = new Map()
function rgb(hex){
  if(!colourCache.has(hex)) colourCache.set(hex,new T.Color(hex))
  return colourCache.get(hex)
}
const blend=(a,b,t)=>rgb(a).clone().lerp(rgb(b),t).getHex()
const gold=0xdea758, ochre=0xae6b35, ivory=0xefd6a0, bone=0xfff0cb
const leather=0x593023, cord=0x2e1b19, coal=0x1a1517, black=0x100e10

// Tiles of hand-plotted warp and weft, with dyed chequers and a saddle border.
function textiles(){
  const N=512, width=N*2
  const data=new Uint8Array(width*width*4)
  let seed=315
  for(let y=0;y<width;y++) for(let x=0;x<width;x++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    let i=(y*width+x)*4
    let c=[255,255,255],k=1
    if(x<N && y<N){
      k=.94+.07*(seed/4294967295-.5)+.025*cos(x*PI)*sin(y*1.57)
    }else if(y<N){
      const a=((x+y)%32), b=((x-y+width)%32), j=x%16, h=y%16
      const line=a<4 || b<4 || (a>6 && a<8) || (b>26 && b<28)
      const flower=(j>4&&j<12&&h>5&&h<11)||(j>5&&j<11&&h>3&&h<13)
      if(line || (flower && a<18)) c=[172,37,27]
      if((x+y)%128<3 || (x-y+width)%128<3) c=[128,26,21]
      k=.94+.06*(seed/4294967295-.5)+.04*cos(x*PI)*sin(y*1.57)
    }else if(x<N || x<1016 || y<1016){
      const v=y%128, u=x%64, d=abs(u-32)+abs(v-64)
      c=[146,34,25]
      if(v<20 || v>=108) c=[65,26,26]
      if((v%16<3 && (v<33 || v>95)) || abs(d-26)<3 || d<7) c=[255,194,109]
      else if(d<21) c=[43,36,36]
      if((v>=9&&v<=14||v>=114&&v<=119) && x%12<6) c=[245,211,164]
      if(x>=N){
        if(c[0]===146)c=[20,94,88]
        if(c[0]===65||c[0]===43)c=[19,38,44]
        if((d>11&&d<15)||(d>39&&d<44)||abs(v-64)<3)c=[221,148,58]
      }
      k=.95+.07*(seed/4294967295-.5)
    }
    data[i]=min(255,c[0]*k); data[i+1]=min(255,c[1]*k); data[i+2]=min(255,c[2]*k); data[i+3]=255
  }
  const map=new T.DataTexture(data,width,width,T.RGBAFormat)
  map.colorSpace=T.SRGBColorSpace; map.generateMipmaps=true
  map.minFilter=T.LinearMipMapLinearFilter; map.magFilter=T.LinearFilter
  map.anisotropy=4; map.needsUpdate=true
  return map
}
let cloth, catalog=new Map()

// Loft surfaces from rings of control points, bending the seams across joints.
class Atelier{
  constructor(detail=1){
    this.surface=[]; this.pos=[]; this.col=[]; this.uv=[]; this.idx=[]; this.skin=[]; this.w=[]; this.far=[]
    this.bones=[]; this.detail=detail
  }
  joint(name,parent,x,y,z){
    this.bones.push({name,parent,x,y,z})
    return this.bones.length-1
  }
  vertex(p,c,j,u,v,tex){
    this.pos.push(p[0],p[1],p[2])
    let C=rgb(p[4]??c),k=p[3]??1
    this.col.push(k*C.r,k*C.g,k*C.b)
    // Roughness and metal response travel with the weighted mesh, so the
    // textiles, leather, polished fittings and skin retain one draw call.
    const pigment=p[4]??c
    const metal=pigment===gold||pigment===ochre||pigment===0xf0bc65||pigment===0xc5ccce
    const cornea=typeof j==='number'&&this.bones[j]?.name?.startsWith('eye')
    this.surface.push(metal?.32:cornea?.18:pigment===leather?.51:tex?.87:.64,metal?.57:0)
    j=p[5]??j
    if(typeof j==='number'){
      this.skin.push(j,0,0,0); this.w.push(1,0,0,0)
    }else{
      this.skin.push(j[0],j[1],0,0); this.w.push(1-j[2],j[2],0,0)
    }
    if(!tex)this.uv.push(.996,.996)
    else this.uv.push((tex===2||tex===4?.5:0)+.004+(p[6]??u)*.492,(tex>=3?.5:0)+.004+(p[7]??v)*.492)
  }
  patch(j,c,n,m,f,tex=0){
    const base=this.pos.length/3
    for(let b=0;b<=m;b++)for(let a=0;a<=n;a++){
      const u=a/n,v=b/m
      this.vertex(f(u,v,b,a),c,j,u,v,tex)
      if(a&&b){
        const i=base+b*(n+1)+a
        this.idx.push(i-n-2,i-n-1,i,i-n-2,i,i-1)
      }
    }
    // A second index buffer resamples the same surface, UV and weight data.
    // Small details drop out at distance without changing skeleton or pose.
    let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity,zmin=Infinity,zmax=-Infinity
    for(let i=base*3;i<this.pos.length;i+=3){
      const x=this.pos[i],y=this.pos[i+1],z=this.pos[i+2]
      xmin=min(xmin,x);xmax=max(xmax,x);ymin=min(ymin,y);ymax=max(ymax,y);zmin=min(zmin,z);zmax=max(zmax,z)
    }
    const size=max(xmax-xmin,ymax-ymin,zmax-zmin)
    const faceDetail=(ymin>1.561&&ymax<1.66&&zmax>.085)||(ymin>1.83&&zmax>.92)||(ymin>1.49&&zmax>1.13)
    if(size<.087 && !faceDetail)return
    const cols=min(n,max(3,Math.ceil(n*.35))),rows=min(m,max(2,Math.ceil(m*.56)))
    const index=(a,b)=>base+Math.round(b*m/rows)*(n+1)+Math.round(a*n/cols)
    for(let b=0;b<rows;b++)for(let a=0;a<cols;a++){
      const i=index(a,b),j=index(a+1,b),k=index(a+1,b+1),l=index(a,b+1)
      this.far.push(i,j,k,i,k,l)
    }
  }
  // Ring data [elevation, width radius, depth radius, centreX, centreZ, shade, skin].
  loft(j,c,rings,n=16,texture=0,ripple=0,shape=null){
    this.patch(j,c,n,rings.length-1,(u,v,b)=>{
      const [y,w,d,x=0,z=0,s=1,B]=rings[b]
      const a=tau*u, wave=sin(11*a+v*1.9+sin(3*a+v*3))+.56*sin(7*a-v*2)+.28*cos(15*a-v)
      const r=1+ripple*wave
      const p=[x+sin(a)*w*r,y,z+cos(a)*d*r,s*(1+ripple*1.35*wave),undefined,B]
      if(shape)shape(p,a,v,b)
      return p
    },texture)
  }
  oval(j,c,x,y,z,w,h,d,n=10,m=6,tilt=0){
    const ct=cos(tilt),st=sin(tilt)
    this.patch(j,c,n,m,(u,v)=>{
      const a=u*tau,b=(v-.5)*PI
      let dy=sin(b)*h,dz=cos(b)*cos(a)*d
      return [x+sin(a)*cos(b)*w,y+dy*ct-dz*st,z+dy*st+dz*ct,.91+.09*sin(b)]
    })
  }
  // Curved piping whose radii or joint weights can vary along its length.
  pipe(j,c,P,r=.003,n=5){
    let right=vec(),up=vec(),N=vec()
    const pts=P.map(p=>vec(p[0],p[1],p[2]))
    this.patch(j,c,n,P.length-1,(u,v,k,a)=>{
      if(!a){
        N.subVectors(pts[min(P.length-1,k+1)],pts[max(0,k-1)]).normalize()
        if(!k)right.copy(abs(N.x)<.85?vec(1,0,0):vec(0,1,0))
        up.crossVectors(N,right).normalize(); right.crossVectors(up,N).normalize()
      }
      const p=P[k],w=(p[3]??r)*cos(tau*u),h=(p[3]??r)*sin(tau*u)
      return [p[0]+w*right.x+h*up.x,p[1]+w*right.y+h*up.y,p[2]+w*right.z+h*up.z,1,undefined,p[4]]
    })
  }
  trim(j,c,x,y,z,w,d,r,n=28,dy=0){
    this.pipe(j,c,series(n,u=>[x+sin(u*tau)*w,y+cos(u*tau)*dy,z+cos(u*tau)*d]),r)
  }
  finish(){
    const geo=new T.BufferGeometry()
    for(const [name,data,n] of [['position',this.pos,3],['color',this.col,3],['uv',this.uv,2],['surface',this.surface,2],['skinWeight',this.w,4]])geo.setAttribute(name,new T.Float32BufferAttribute(data,n))
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(this.skin,4))
    geo.setIndex(this.idx); geo.computeVertexNormals()
    const proxy=new T.BufferGeometry()
    for(const name in geo.attributes)proxy.setAttribute(name,geo.attributes[name])
    proxy.setIndex(this.far)
    return {geo,proxy,bones:this.bones}
  }
}
const series=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i))
function dress(key,build,isHorse=false){
  if(!catalog.has(key))catalog.set(key,build())
  const {geo,proxy,bones}=catalog.get(key)
  if(!cloth){
    cloth=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1,map:textiles(),vertexColors:true})
    cloth.onBeforeCompile=shader=>{
      shader.vertexShader='attribute vec2 surface; varying vec2 finish;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nfinish=surface;')
      shader.fragmentShader='varying vec2 finish;\n'+shader.fragmentShader
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=finish.x;')
        .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=finish.y;')
    }
  }
  const root=new T.LOD(), mesh=new T.SkinnedMesh(geo,cloth)
  const joints=bones.map(()=>new T.Bone()),parts={}
  bones.forEach(({name,parent,x,y,z},i)=>{
    const b=joints[i],base=bones[parent]
    b.name=name; parts[name]=b
    b.position.set(x-(base?.x||0),y-(base?.y||0),z-(base?.z||0))
    ;(base?joints[parent]:mesh).add(b)
  })
  mesh.name=key; root.name=key
  mesh.bind(new T.Skeleton(joints))
  mesh.castShadow=true; mesh.receiveShadow=true
  mesh.boundingSphere=new T.Sphere(vec(0,1,0),isHorse?2.5:2)
  const distant=new T.SkinnedMesh(proxy,cloth)
  distant.bind(mesh.skeleton,mesh.bindMatrix)
  distant.boundingSphere=mesh.boundingSphere
  distant.receiveShadow=true
  distant.visible=false
  root.addLevel(mesh,0)
  root.addLevel(distant,isHorse?19:13,.13)
  return {root,parts}
}

const tailoring={
  // outer robe, thobe, scarf, embroidery, waist sash, skin, hair, build, beard
  saud:      [0x144144,0xf0dfbc,0xfff6e9,0xf0bc65,0x922f25,0xb96e47,0x281918,1,.026],
  mohammed:  [0x593728,0xebe1c8,0xf5e9cc,0xd6a259,0x9a724b,0xad714d,0xc5b4a3,1.01,.084],
  ibrahim:   [0x682f20,0xdabe91,0xc29c70,0xbd8d4b,0x332523,0x9b5d41,0x352422,1.1,.051],
  messenger: [0x786143,0xaa8359,0xeac995,0xc89856,0x4a3027,0xa96441,0x211511,.96,.019],
  guard:     [0x3f4643,0xcab790,0xeadfbe,0xb78644,0x7f332a,0x9a5c3f,0x251919,1.04,.037],
  rival:     [0x722724,0x594139,0x3a3430,0xbf7e40,0x241a18,0x9a5835,0x171518,1.04,.029],
  villager:  [0x7a6350,0xcdad83,0xede1bf,0xd7b17d,0x624435,0xa66442,0x372520,.95,.03],
  merchant:  [0x374559,0xe8d2a4,0xf8f1db,0xd69140,0xb86c37,0xb8724d,0x503426,1.11,.055]
}
function face(A,H,L,B,skin,hair,beard,role,variant){
  const elder=role==='mohammed',hero=role==='saud', width=role==='ibrahim'?1.07:role==='messenger'?.96:1
  const lip=blend(skin,0x742b21,.63),shade=blend(skin,0x4c231b,.42)
  const profile=[
    [1.508,.01,.01,.044],[1.52,.041,.044,.03],[1.54,.063,.066,.014],
    [1.557,.072,.081,.006],[1.57,.077,.086,.003],[1.581,.079,.089,.001],
    [1.59,.081,.091,.001],[1.596,.082,.093,.001],[1.611,.084,.095,.001],
    [1.624,.084,.095,0],[1.635,.084,.093,0],[1.644,.085,.094,0],
    [1.654,.085,.098,0],[1.666,.086,.101,0],[1.682,.086,.101,0],
    [1.707,.086,.094,0],[1.738,.072,.082,-.004],[1.765,.048,.057,-.01],[1.779,.002,.002,-.01]
  ]
  const bumps=[0,0,.004,.009,.009,.003,.013,.025,.023,.016,.011,.009,.004,.001,0,0,0,0,0]
  const bold=role==='ibrahim', warm=blend(skin,0xbd5e43,.28)
  const brows=A.joint('brows',H,0,1.648,.096)
  const bell=(v,w)=>Math.exp(-v*v/(w*w))
  // Interpolate meridians through the jaw, lips and bridge. Inset the
  // orbital sockets and tint the cheek, temple, philtrum and beard line.
  const divisions=A.detail?3:1
  A.patch(H,skin,A.detail?84:28,(profile.length-1)*divisions,(u,v,i)=>{
    const band=i/divisions,j=min(profile.length-2,Math.floor(band)),r=band-j
    const sample=(arr,k)=>{
      const s=n=>k<0?arr[min(arr.length-1,max(0,j+n))]:arr[min(arr.length-1,max(0,j+n))][k]
      const a=s(-1),b=s(0),c=s(1),d=s(2)
      return b+.5*r*((c-a)+r*(2*a-5*b+4*c-d+r*(3*(b-c)+d-a)))
    }
    const y=sample(profile,0),w=sample(profile,1),d=sample(profile,2),z=sample(profile,3)
    const a=tau*(u-.5),x=sin(a)*w*width*(1+(bold?.077:elder?-.038:-.014)*bell(y-1.56,.038))
    const ax=abs(x),front=max(0,cos(a))
    const nose=sample(bumps,-1)*bell(x,bold?.015:.012)*(elder?1.10:1)
    const eye=bell(ax-.035*width,.023)*bell(y-1.637,.013)
    const cheek=bell(ax-.047,.021)*bell(y-1.611,.016)
    const brow=bell(ax-.033,.025)*bell(y-1.652,.008)
    const bridge=bell(ax-.012,.0054)*bell(y-1.595,.005)
    const smile=bell(ax-(.018+(1.593-y)*.48),.003)*bell(y-1.581,.012)
    const depth=.0053*cheek-.007*eye+nose+.003*front+.0034*brow+.009*bridge-.0017*smile
    const stubble=smooth((1.557+.035*pow(ax/.08,2)-y)*90)
    const shade=.974+.063*front-.32*eye-.127*smile-.095*cheek-.32*stubble-.12*bell(y-1.668,.012)
    return [x,y,z+d*cos(a)+front*depth,shade,cheek>.23?warm:skin]
  },1)
  const eyebrowColour=elder?0x674e3b:hair
  for(const s of axes){
    A.oval(H,skin,s*.081*width,1.603,-.001,.016,.033,.014,9,6,.18)
    A.oval(H,shade,s*.087*width,1.606,.009,.01,.02,.006,8,4,.18)
    A.oval(H,warm,s*.012,1.594,.1055,.0076,.0058,.0071,12,7,.32)
    A.pipe(H,0x51271e,[[s*.0037,1.59,.114,.00045],[s*.008,1.591,.115,.00166],[s*.014,1.591,.111,.00059]])
    const x=s*.034*width
    const lid=t=>[s*(.016+.036*t)*width,1.633+.0015*t-(elder?.002:0),.092-.01*t+.0035*sin(PI*t)]
    for(const top of axes){
      const edge=(t,h)=>{
        const [X,Y,Z]=lid(t),k=sin(PI*t)
        return [X,Y+top*(.0056*k+h),Z-.34*h+.001*k]
      }
      A.patch(H,top>0?shade:skin,14,3,(t,v)=>{
        const p=edge(t,v*.005);p[3]=.71+.26*v
        return p
      })
      A.pipe(B,top>0?0x39201e:shade,series(13,t=>[...edge(t,0),.00036+.00062*sin(PI*t)]),.001,5)
    }
    const y=1.634-(elder?.002:0)
    A.oval(B,0xceb396,x,y,.085,.017,.0054,.006,16,7)
    A.oval(B,0x44291e,x,y,.0903,.0056,.00565,.002,10,6)
    A.oval(B,black,x,y,.092,.0033,.00365,.001,9,6)
    A.oval(B,0xfff5da,x-.00165,y+.0018,.0931,.00112,.0011,.00078,6,4)
    const arch=t=>[s*(.011+.052*t)*width,1.647+(elder?.0035:bold?-.002:0)+(elder?.006:.01)*sin(PI*t*.88)+t*.0005,.101-.026*t*t]
    A.pipe(brows,eyebrowColour,series(14,t=>[...arch(t),.0006+(bold?.0057:.0038)*sin(PI*(.27+.73*t))]),.003,6)
    if(A.detail){
      for(let i=0;i<11;i++){
        const a=arch(i/11),b=arch((i+.86)/11)
        A.pipe(brows,blend(eyebrowColour,elder?bone:0x8a5336,.065+.045*sin(i)),[[a[0],a[1]-.003,a[2]+.001,.0001],[a[0]+s*.0014,a[1]+.0004,a[2]+.004,.00081],[b[0],b[1]+.003,b[2]+.001,.0001]],.001,3)
      }
      const wrinkle=blend(skin,shade,.55)
      if(elder||bold){
        for(let i=0;i<(elder?3:1);i++)A.pipe(H,wrinkle,series(8,t=>[s*(.018+.038*t),1.624-.003*i-.004*sin(t*PI)+t*.003,.094-.021*t*t,.00012+.0005*sin(t*PI)]),.001,4)
        A.pipe(H,wrinkle,[[s*.015,1.593,.107,.0004],[s*.024,1.582,.091,.00085],[s*.031,1.567,.086,.0002]])
      }
      if(bold&&s<0)A.pipe(H,blend(skin,bone,.2),[[s*.059,1.656,.076,.0002],[s*.051,1.643,.079,.0011],[s*.057,1.619,.078,.0009],[s*.062,1.603,.07,.0001]])
    }
    const whisker=t=>[s*(.001+.04*t),1.581-.017*t*t+(elder?.001:0),.104-.02*t*t]
    A.pipe(L,hair,series(14,t=>[...whisker(t),.002+.0045*sin(PI*t)]),.003,8)
    if(A.detail)for(let i=0;i<16;i++){
      const t=i/16,a=whisker(t)
      A.pipe(L,blend(hair,elder?bone:0x875638,.046+.045*sin(t*17)),[[a[0],a[1]+.004,a[2],.0001],[a[0]+s*.002,a[1],a[2]+.0057,.00085],[a[0]+s*.006,a[1]-.006,a[2]+.003,.00023]],.0004,3)
    }
  }
  A.oval(L,0x411915,0,1.567,.098,.025,.0023,.0025,16,4)
  for(const s of axes)A.pipe(L,lip,series(13,t=>[.024*(2*t-1),1.567+s*(.0023*sin(PI*t)+.0004*sin(5*PI*t)),.099-.006*(1-sin(PI*t)),.0002+.0023*sin(PI*t)]),.002,6)
  // Continuous beard from cheek to chin. Fine locks follow the jawline,
  // varying subtly in length, direction and pigment rather than forming rows.
  const beardPoint=(u,v)=>{
    const a=1.53*(u*2-1),m=abs(a)/1.53
    const cheek=1.553+.056*pow(m,1.5)+.006*cos(6*a)+.0012*sin(26*a)
    const lower=1.511-beard*(1-.85*m*m)+.037*m*m
    const wave=.0014*sin(23*a+2*v)+.0007*sin(47*a-4*v)
    const x=sin(a)*width*(.083-.015*v-.016*v*v+.005*sin(v*PI)+wave)
    const y=mix(cheek,lower,v)+wave*v
    const z=.015+.087*cos(a)+.006*sin(v*PI)-.024*v*v+.025*v*m+wave
    return [x,y,z]
  }
  A.patch(L,hair,A.detail?68:24,9,(u,v)=>[...beardPoint(u,v),.83-.16*v+.15*sin(132*u+v)+.071*cos(62*u+v*4)],1)
  A.loft(L,hair,[[1.508-beard,.006,.006,0,.057,.66],[1.522-beard*.83,.044,.028,0,.058,.77],[1.53,.06,.05,0,.045,.85],[1.545,.067,.047,0,.052]],24,0,.02)
  if(A.detail)for(let i=0;i<84;i++){
    const t=(i+.25*sin(i*11))/84,mixTone=.022+.044*(1+cos(i*8))
    A.pipe(L,blend(hair,elder?bone:0x865543,mixTone),series(6,v=>{
      const [x,y,z]=beardPoint(t+.016*v*sin(i)+.004*cos(v*12+i),v)
      return [x,y-.004*v*sin(i*11),z+.00018,.00014+.00063*sin(PI*v)]
    }),.001,3)
  }
}
function shemagh(A,H,C,S,colour,check,detail){
  A.loft(H,colour,[
    [1.662,.092,.105,0,-.002,.73],[1.678,.103,.119,0,-.005],
    [1.703,.107,.12,0,-.004],[1.73,.104,.113,0,-.004],
    [1.75,.096,.11,0,-.005],[1.768,.081,.093,0,-.006],
    [1.784,.056,.064,0,-.01],[1.793,.021,.021,0,-.01],[1.795,0,0,0,-.01]
  ],detail?44:22,check?2:1,.027,(p,a,v)=>{p[1]+=(.011*cos(a)+.003*cos(4*a))*(1-v);p[7]=.39*v})
  const veil=(u,v,extra=0)=>{
    const t=(u-.5)*2,at=abs(t),k=smooth((v-.33)*2.2),a=PI+t*(2.36-.2*sin(v*PI)+.23*v+.126*k)
    const wave=(sin(8*a-.4*v)+.6*sin(14*a+v*2))*smooth(v/.37)
    const w=.103+v*.045+.083*k+.012*wave-.057*v*at+.021*sin(v*PI)*smooth((.68-v)*5)
    const d=.121+.036*v+.037*k+.009*wave
    const y=1.722-v*(.355+.208*pow(1-at,3)+.052*cos(t*7)+.072*t)
    const boneMix=v<.39?[H,C,smooth(v/.39)*.85]:[C,S,smooth((v-.39)*1.9)]
    return [sin(a)*(w+extra),y,cos(a)*(d+extra)-.022*v+.089*smooth((at-.55)/.35)*k-.034*k*smooth((at-.89)/.11),.92+.09*wave,undefined,boneMix]
  }
  A.patch(H,colour,detail?60:28,detail?15:7,(u,v)=>veil(u,v),check?2:1)
  if(detail){
    // Woven stripe set back from the raw edge, then an outer rolled hem.
    for(const r of [.925,.944,.979]){
      A.pipe(H,r===.944?ivory:check?0xac3229:blend(colour,leather,.46),series(68,u=>{
        const p=veil(u,r,.0018)
        return [...p.slice(0,3),r===.944?.002:.001,p[5]]
      }),.002,4)
    }
  }
  const seam=check?0x8d241d:blend(colour,0x573020,.25)
  for(const s of axes){
    const edge=s===1?1:0
    A.pipe(H,seam,series(12,v=>{const p=veil(edge,v,.002);return [...p.slice(0,3),.003,p[5]]}))
  }
  A.pipe(H,seam,series(detail?48:22,u=>{const p=veil(u,1);return [...p.slice(0,3),.003,p[5]]}))
  if(detail)for(let i=0;i<=42;i++){
    const p=veil(i/42,1)
    A.pipe(H,colour,[[...p.slice(0,3),.002,p[5]],[p[0]+sin(i)*.004,p[1]-.013-.006*cos(7*i),p[2],.0006,p[5]]],.002,3)
  }
  for(const y of [1.701,1.722]) A.trim(H,coal,0,y,-.004,.117,.13,.0128,40,.007)
  A.trim(H,0x423630,0,1.711,-.004,.122,.135,.0025,40,.007)
  for(const s of axes){
    A.pipe(H,coal,[[s*.018,1.717,-.135],[s*.025,1.61,-.151],[s*.042,1.505,-.17,.004,[H,C,.64]],[s*.032,1.432,-.183,.005,C],[s*.032,1.408,-.184,.009,C]],.004)
    A.oval(C,coal,s*.032,1.394,-.184,.009,.023,.009)
  }
}

function sew(role,variant){
  const hero=role==='saud', old=role==='mohammed'
  const detail=hero||old||role==='ibrahim'||role==='messenger'
  let [coat,shirt,scarf,braid,sash,skin,hair,width,beard]=tailoring[role]||tailoring.villager
  if(variant){
    if(detail){
    // Belt pouch with a stitched flap and turned brass stud.
    A.loft(P,leather,[[.833,.049,.018,-.142,.142,.69],[.845,.063,.03,-.142,.143],[.938,.058,.042,-.142,.135],[.97,.052,.026,-.142,.132],[.976,0,0,-.142,.121]],14,1,.012)
    A.patch(P,0x7e452a,10,3,(u,v)=>[-.139+.112*(u-.5),.969-v*(.057+.021*sin(PI*u)),.146+.031*sin(u*PI)+.005*v])
    A.pipe(P,ochre,series(10,u=>[-.139+.112*(u-.5),.911-.021*sin(PI*u),.152+.031*sin(u*PI)]),.002)
    A.oval(P,braid,-.14,.911,.184,.008,.009,.004)
  }
  if(role!=='rival')coat=[coat,0x705637,0x655042,0x423e3c,0x45514c,0x9a713d][variant%6]
    shirt=[shirt,0xd0b18d,0xf1dec5,0xd5c8be][variant%4]
    skin=blend(skin,[0x6d3727,0xe0a270,0x773920,0xbd794e][variant%4],.4)
    beard+=.014*sin(variant)
  }
  const A=new Atelier(detail),n=detail?32:16
  const P=A.joint('hips',-1,0,.94,0), W=A.joint('spine',P,0,1.005,0)
  const C=A.joint('chest',W,0,1.22,0), H=A.joint('head',C,0,1.513,.002)
  const L=A.joint('jaw',H,0,1.592,.01),B=A.joint('eyes',H,0,1.634,.086)
  const S=A.joint('veil',C,0,1.472,-.11),D=A.joint('cloak',P,0,.933,-.11)
  const R=A.joint('train',D,0,.57,-.154)
  const Q=A.joint('sash',P,-.111,.953,-.137)
  const J=A.joint('sword',P,.196,1.036,.13)
  const legs=[]
  for(const s of axes){
    const x=s*.103
    const thigh=A.joint('thigh'+s,P,x,.93,0),knee=A.joint('knee'+s,thigh,x,.502,0)
    const boot=A.joint('boot'+s,knee,x,.104,0)
    legs.push(thigh)
    // Tucked trousers, overlapping riding boots and raised stitched soles.
    A.loft(thigh,blend(shirt,cord,.45),[
      [.25,.046,.055,x,0,.6,knee],[.316,.06,.066,x,0,.8,knee],
      [.363,.086,.088,x,0,.91,knee],[.4,.076,.079,x,0,.8,knee],
      [.472,.085,.089,x,.012,1,[thigh,knee,.73]],[.509,.083,.091,x,.01,1,[thigh,knee,.44]],
      [.574,.084,.087,x,0,.8],[.711,.078,.081,x*.93],[.865,.071,.067,x*.86],[.942,.061,.067,x*.83,0,.71,[P,thigh,.4]]
    ],n/2+4,1,.048,(p,a,v,b)=>{if(b>=6)p[4]=shirt})
    A.loft(knee,leather,[
      [.084,.055,.073,x,0,.65,[knee,boot,.72]],[.128,.05,.066,x,.001,.9,[knee,boot,.26]],[.143,.058,.073,x],
      [.161,.052,.063,x,0,.72],[.181,.06,.072,x],[.257,.068,.071,x,-.004],
      [.298,.072,.077,x,0,.84],[.32,.078,.08,x],[.335,.073,.074,x]
    ],14,0,.024)
    A.loft(boot,leather,[[.018,.059,.137,x,.065,.7],[.043,.062,.138,x,.069],[.065,.059,.126,x,.057],[.094,.054,.09,x,.023],[.136,.048,.059,x,.001]],16,0,0,(p,a,v)=>{p[1]+=.016*pow(max(0,cos(a)),4)*(1-v)})
    A.loft(boot,cord,[[.003,.049,.13,x,.063],[.008,.062,.14,x,.066],[.025,.061,.14,x,.066]],14,0,0,(p,a)=>{p[1]+=.015*pow(max(0,cos(a)),4)})
    A.trim(knee,ochre,x,.319,0,.076,.079,.004,16)
    A.trim(knee,cord,x,.167,0,.059,.069,.006,16)
    if(detail)A.trim(boot,ochre,x,.026,.066,.062,.14,.002,18,.005)
  }
  A.loft(C,skin,[[1.397,.069,.06,0,0,.89],[1.502,.064,.059,0,0,.75,[C,H,.5]],[1.587,.063,.058,0,0,.65,H]],14)
  face(A,H,L,B,skin,hair,beard,role,variant)
  shemagh(A,H,C,S,scarf,hero,detail)
  // Robe from collar to knees. The cloth separates into two loose panels below the sash.
  const body=[
    [.455,.235,.161,0,.006,.85,P],[.479,.233,.17,0,.005,1,P],[.547,.232,.165,0,.012,.9,P],
    [.679,.216,.16,0,.01,1,P],[.828,.187,.132,0,0,.89,P],[.92,.18,.127,0,0,.75,P],
    [1.027,.158,.111,0,0,.77,[P,W,.45]],[1.082,.157,.119,0,0,.88,W],
    [1.172,.156,.112,0,0,.97,[W,C,.29]],[1.293,.184,.125,0,.004,1,C],
    [1.39,.208,.126,0,.004,1,C],[1.427,.225,.106,0,0,1,C],
    [1.458,.187,.09,0,0,1,C],[1.49,.084,.073,0,0,.94,C],[1.504,.065,.061,0,0,.8,C]
  ]
  A.loft(P,shirt,body,detail?48:28,1,.036,(p,a,v,b)=>{
    p[0]*=width
    if(p[1]>.62){ p[0]*=.928; p[2]*=cos(a)<0?.875:.943 }
    if(p[1]<.93){
      const t=smooth((.93-p[1])/.426),s=sin(a)
      p[5]=[P,legs[s<0?0:1],t*(.75+.25*abs(s))]
      if(abs(s)<.001)p[5]=[legs[0],legs[1],.5]
      if(b<2){p[1]+=.012*sin(a*5);if(!b)p[4]=braid}
    }
  })
  // The bisht wraps around the body with an open front and a freely trailing back.
  const bisht=[
    [.273,.286,.163,-.128,R],[.289,.287,.163,-.128,R],[.311,.284,.163,-.127,R],
    [.33,.282,.16,-.125,R],[.434,.269,.161,-.095,R],[.555,.254,.169,-.055,[D,R,.52]],
    [.681,.237,.166,-.024,D],[.822,.209,.15,-.009,[P,D,.72]],[.94,.197,.144,0,P],
    [1.036,.167,.118,0,[P,W,.39]],[1.121,.173,.127,0,W],
    [1.212,.186,.129,0,[W,C,.77]],[1.32,.206,.143,0,C],
    [1.399,.226,.143,.001,C],[1.439,.236,.118,0,C],
    [1.47,.178,.112,0,C],[1.495,.102,.092,0,C]
  ]
  const hem=(u,b,offset=0)=>{
    const [y,w,d,z,J]=bisht[b],s=2*u-1,l=abs(s)
    const a=PI+s*mix(1.62,2.81,smooth((y-.35)/.68))
    const wave=sin(12*a+1.54*y)+.53*cos(17*a+2*y)+.39*sin(7*a-y*4)
    const h=y+.019*sin(5*a+1)*sat((.922-y)*2)
    const r=1+.043*wave
    let bone=J
    if(y<.916 && l>.5)bone=[b<5?R:D,legs[s>0?0:1],smooth((l-.5)*2.3)*.91*smooth((.977-y)*6)]
    const flare=smooth((.944-y)*8)*smooth((y-.436)*7)
    return [sin(a)*(w*r*width+offset+.009*flare),h,z+cos(a)*(d*r+offset)+.044*flare*smooth((l-.54)*2.4),.89+.133*wave,undefined,bone]
  }
  A.patch(C,coat,detail?56:28,bisht.length-1,(u,v,b)=>hem(u,b),1)
  for(const u of [0,1]){
    for(const gap of [0,.009]){
      A.pipe(P,gap?ochre:braid,bisht.map((_,b)=>{
        const p=hem(abs(u-gap),b,.003)
        return [...p.slice(0,3),gap?.002:.005,p[5]]
      }),.004,5)
    }
  }
  for(const b of [0,2,3]){
    if(!detail&&b===3)continue
    A.pipe(P,b===3?ochre:braid,series(detail?52:26,u=>{
      const p=hem(u,b,.002)
      return [...p.slice(0,3),b===2?.0038:.0025,p[5]]
    }),.003,4)
  }
  if(detail){
    A.pipe(P,ochre,series(112,(u,i)=>{
      const p=hem(u,i%2?1:2,.003)
      return [...p.slice(0,3),.0018,p[5]]
    }),.002,4)
  }
  if(detail){
    // The woven border turns up the opening and widens over the collar.
    for(const side of axes){
      const border=(u,v)=>{
        const n=mix(2,bisht.length-1,v),lo=min(bisht.length-2,Math.floor(n)),t=n-lo
        const z=.002+.021*u+.009*u*smooth((v-.52)*4)
        const a=hem(side<0?z:1-z,lo,.005)
        const b=hem(side<0?z:1-z,lo+1,.005)
        return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t),.74+.23*sin(u*18.8),u<.17||u>.83?braid:ochre,t<.5?a[5]:b[5]]
      }
      A.patch(C,braid,6,42,border,1)
      A.pipe(C,ivory,series(114,(v,i)=>{
        const p=border(i%2?.33:.67,v)
        return [p[0]+.001*side,p[1],p[2]+.001,.0018,p[5]]
      }),.001,3)
    }
    const embroidery=(u,v)=>{
      const a=hem(u,2,.004),b=hem(u,3,.004)
      return [mix(a[0],b[0],v),mix(a[1],b[1],v),mix(a[2],b[2],v),.93+.12*sin(PI*49*u),undefined,a[5]]
    }
    A.patch(R,blend(coat,ochre,.24),56,2,embroidery,1)
    for(const edge of [1,-1])A.pipe(R,braid,series(112,(u,i)=>{
      const v=.5+(i%2===1?.4:0)*edge
      const p=embroidery(u,v)
      return [p[0],p[1],p[2]-.0018,.0015,p[5]]
    }),.002,3)
  }
  // Layered sash, belt hardware, and the shoulder baldric.
  A.loft(P,sash,[[.919,.202,.148,0,0,.74],[.94,.209,.153],[.965,.205,.148],[.987,.199,.143],[1.018,.191,.136],[1.04,.187,.134]],n,1,.014,(p,a,v)=>{p[1]+=.012*sin(a+v*1.45)})
  A.loft(P,leather,[[.956,.21,.157],[.962,.214,.158],[.999,.2,.15],[1.005,.194,.145]],n,0,0,(p,a)=>{p[1]+=.009*sin(a)})
  if(detail){
    // Tucked silk ends trail over the back of the robe on a spring joint.
    for(const short of [0,1]){
      const flap=(u,v)=>{
        const x=-.11-(.035+.05*short)*v+.049*(u-.5)+.013*sin(v*3+short)
        const fold=.005*cos(4*PI*u+v*4)
        const y=.951-v*(.352-.081*short)+.021*(u-.5)
        const z=-.137-v*(.085-.025*short)-.014*short+fold
        return [x,y,z,.81+fold*29,v>.888&&v<.968?braid:sash]
      }
      A.patch(Q,sash,12,24,flap,1)
      for(const u of [0,1])A.pipe(Q,braid,series(12,v=>flap(u,v).slice(0,3)),.00166,4)
      for(let i=0;i<7;i++){
        let [x,y,z]=flap(i/6,1)
        A.pipe(Q,ivory,[[x,y,z,.0018],[x,y-.021,z-.007,.00046]],.001,3)
      }
    }
    for(let i=0;i<3;i++)A.trim(P,i===1?braid:blend(sash,ochre,.36),0,.926+.0081*i,0,.21,.153,.0026,30,.006)
    for(let i=-3;i<=3;i++)A.oval(P,braid,i*.008,.947,-.161,.004,.004,.004,6,4)
  }
  A.pipe(P,braid,[[-.032,.958,.161],[-.032,1.001,.154],[.032,1.004,.154],[.032,.957,.161],[-.032,.958,.161]],.004,6)
  A.oval(P,braid,0,.98,.16,.011,.013,.004)
  for(let i=0;i<16;i++){
    const a=tau*i/16
    A.oval(P,i%2?ochre:braid,.214*sin(a),.981+.009*sin(a),.158*cos(a),.005,.005,.005,6,4)
  }
  if(detail){
    // Belt pouch with a stitched flap and turned brass stud.
    A.loft(P,leather,[[.833,.049,.018,-.142,.142,.69],[.845,.063,.03,-.142,.143],[.938,.058,.042,-.142,.135],[.97,.052,.026,-.142,.132],[.976,0,0,-.142,.121]],14,1,.012)
    A.patch(P,0x7e452a,10,3,(u,v)=>[-.139+.112*(u-.5),.969-v*(.057+.021*sin(PI*u)),.146+.031*sin(u*PI)+.005*v])
    A.pipe(P,ochre,series(10,u=>[-.139+.112*(u-.5),.911-.021*sin(PI*u),.152+.031*sin(u*PI)]),.002)
    A.oval(P,braid,-.14,.911,.184,.008,.009,.004)
  }
  if(role!=='villager'&&role!=='merchant'){
    for(const s of axes){
      const strap=(u,v)=>{
        const x=.157-v*.329+(u-.5)*.05,y=1.013+v*.45
        const z=s*(.143+.016*sin(v*PI)-.064*pow(x/.2,2)-(s>0?.067:0)*smooth((v-.689)*3.6))
        return [x,y,z,1,undefined,[W,C,smooth(v*3)]]
      }
      A.patch(C,leather,3,14,strap)
      if(detail)for(const u of [0,1])A.pipe(C,ochre,series(14,v=>{
        const p=strap(u,v);return [...p.slice(0,3),.002,p[5]]
      }))
    }
    if(detail)for(const v of [.53,.6,.67])A.oval(C,braid,.157-.329*v,1.013+.45*v,.16,.008,.009,.005)
  }
  for(const s of axes){
    const x=s*.211*width,arm=A.joint('arm'+s,C,x,1.399,0), elbow=A.joint('elbow'+s,arm,x,1.105,0)
    const hand=A.joint('hand'+s,elbow,x,.847,0)
    A.loft(arm,coat,[
      [.86,.052,.057,x,0,.82,elbow],[.911,.064,.067,x,0,1,elbow],
      [.96,.077,.073,x,0,1,elbow],[1.014,.069,.074,x,0,.76,elbow],
      [1.079,.08,.083,x,0,.98,[arm,elbow,.85]],[1.12,.076,.081,x,0,.74,[arm,elbow,.36]],
      [1.193,.081,.085,x],[1.284,.086,.092,x],[1.363,.087,.091,x],
      [1.415,.079,.083,x],[1.447,.058,.066,x,0,1,[arm,C,.32]],[1.466,.006,.007,x*.95,0,1,[arm,C,.65]]
    ],detail?32:12,1,.047,(p,a,v,b)=>{
      if(b>1&&b<9){
        const crease=sin(3*a+b*4)+.66*cos(5*a-v*12)
        p[1]+=.009*crease;p[3]*=.91+.097*crease
      }
    })
    if(hero||role==='ibrahim'){
      for(const y of [1.309,1.318]){
        A.trim(arm,y===1.309?braid:ochre,x,y,0,.09,.095,.0029,24,.016)
      }
    }
    if(detail){
      // Cuffs of the formal bisht and Ibrahim’s broad leather bracers.
      if(role==='ibrahim'){
        A.loft(elbow,leather,[[.89,.065,.073,x],[.916,.076,.08,x],[.998,.083,.086,x],[1.059,.089,.094,x]],18,1,.016)
        for(const y of [.922,.953,.986,1.026])A.trim(elbow,ochre,x,y,0,.079+(y-.922)*.104,.081+(y-.922)*.115,.004,18)
      }else{
        A.loft(elbow,blend(coat,leather,.13),[[.871,.064,.066,x],[.889,.066,.07,x],[.92,.072,.075,x]],20,1,.006)
        for(const off of [0,PI]){
          A.pipe(elbow,off?ochre:braid,series(52,u=>[x+.07*sin(tau*u),.897+.011*cos(12*tau*u+off),.073*cos(tau*u)]),.002,4)
        }
      }
    }
    A.loft(elbow,shirt,[[.818,.046,.044,x],[.843,.049,.048,x],[.888,.051,.054,x]],14,1,.038)
    for(const y of [.867,.877,.905])A.trim(elbow,y===.877?ochre:braid,x,y,0,.056+(y-.87)*.2,.059+(y-.87)*.2,.003,16)
    A.loft(hand,skin,[[.746,.021,.034,x],[.768,.032,.046,x],[.801,.028,.041,x],[.829,.024,.034,x],[.866,.024,.032,x,0,.8,[elbow,hand,.4]]],12)
    const fingers=A.joint('fingers'+s,hand,x,.767,.005)
    for(let i=0;i<4;i++){
      const z=.028-i*.019, y=.712+(i-1)**2*.004
      A.pipe(fingers,skin,[[x,.774,z,.0115,hand],[x+.01*s,.738,z,.01],[x-.003*s,y,z,.0085],[x-.022*s,y+.006,z,.006],[x-.029*s,y+.012,z,.001]],.009,detail?7:4)
    }
    if(detail){
      A.oval(hand,skin,x+s*.009,.772,.009,.026,.031,.029,10,6,.3)
      if(hero||old){
        A.pipe(fingers,gold,[[x+s*.007,.748,-.011,.0117],[x+s*.01,.739,-.011,.012]],.012,9)
        A.oval(fingers,hero?0x205d50:0x7f2818,x+s*.021,.743,-.011,.004,.005,.005)
      }
    }
    A.pipe(hand,skin,[[x,.802,.021,.019],[x-.015*s,.783,.045,.013],[x-.028*s,.76,.042,.011],[x-.031*s,.747,.039,.003]],.008,7)
    if(s===-1){
      const cup=A.joint('cup',hand,x+.033,.77,.008)
      A.loft(cup,bone,[[.748,.007,.007,x+.033,.008],[.751,.02,.02,x+.033,.008],[.766,.028,.028,x+.033,.008],[.794,.039,.039,x+.033,.008],[.794,.036,.036,x+.033,.008],[.788,.035,.035,x+.033,.008]],20)
      A.trim(cup,gold,x+.033,.792,.008,.038,.038,.0017,18)
      A.oval(cup,0x683c1a,x+.033,.788,.008,.035,.001,.035,14,4)
    }
  }
  if(role==='villager'||role==='merchant')return A.finish()
  // In-game sabre, with a separate hip scabbard.
  const at=(d,x=0)=>[.196+x,1.036-.63*d+.064*d*d,.13-.776*d-.052*d*d]
  A.pipe(P,cord,series(22,t=>[...at(.099+.836*t),.023-.009*t]),.02,8)
  for(const d of [.109,.119,.21,.45,.91,.925]){
    A.pipe(P,braid,[[...at(d),.026-.009*d],[...at(d+.011),.026-.009*d]],.02,9)
  }
  const X=.196,Y=1.036,Z=.13
  A.pipe(J,leather,[[X,Y-.105,Z,.022],[X,Y-.065,Z,.016],[X,Y+.085,Z,.015]],.015,8)
  A.oval(J,braid,X,Y-.104,Z,.02,.025,.022)
  A.pipe(J,braid,[[X,Y+.062,Z-.103,.007],[X,Y+.081,Z-.024,.013],[X,Y+.082,Z+.021,.013],[X,Y+.072,Z+.1,.007]],.012,7)
  A.patch(J,0xc5ccce,4,18,(u,t)=>{
    const d=.083+.844*t
    return [X+sin(tau*u)*.006,Y+d,Z+cos(tau*u)*.023*(1-pow(t,9))+.082*d*d,u===.5?.71:1]
  })
  return A.finish()
}

// Planar inverse kinematics for planted legs, plus a pole-vector arm solver.
function hinge(d,z,a,b){
  const r=min(a+b-.00005,max(abs(a-b)+.0001,Math.hypot(d,z)))
  return [atan2(-z,d)-acos((r*r+a*a-b*b)/(2*a*r)),acos((r*r-a*a-b*b)/(2*a*b))]
}
const q=()=>new T.Quaternion(), euler=(x,y,z)=>q().setFromEuler(new T.Euler(x,y,z))
function reach(arm,elbow,hand,x,y,z,pole,orientation){
  const a=.294,b=.258, V=vec(x,y,z)
  let d=max(.026,min(a+b-.0005,V.length()))
  V.normalize()
  pole.addScaledVector(V,-V.dot(pole)).normalize()
  const along=(a*a+d*d-b*b)/(2*d), off=sqrt(max(0,a*a-along*along))
  const upper=V.clone().multiplyScalar(along).addScaledVector(pole,off)
  const fore=V.multiplyScalar(d).sub(upper)
  arm.quaternion.setFromUnitVectors(down,upper.normalize())
  const foreQ=q().setFromUnitVectors(down,fore.normalize())
  elbow.quaternion.copy(arm.quaternion).invert().multiply(foreQ)
  hand.quaternion.copy(foreQ).invert().multiply(orientation)
  return fore.multiplyScalar(b).addScaledVector(upper,a).add(arm.position)
}
/** Cycles per metre are the reciprocal of this distance. */
export function actorStride(speed,mounted=false){
  return mounted?2.1+.31*speed:min(3.15,1.38+.31*max(0,speed-1.65))
}
// A short world-space ground probe for each planted foot. Heights are
// relative to the actor's support plane so bridges and stairs remain safe.
function contact(root,ground,x,z,length){
  if(typeof ground!=='function')return {rise:0,pitch:0}
  const yaw=root.rotation.y,s=sin(yaw),c=cos(yaw),p=root.position
  const sample=v=>ground(p.x+x*c+v*s,p.z+v*c-x*s)
  const heel=sample(z-length*.5),toe=sample(z+length*.5)
  const floor=ground(p.x,p.z)
  if(!Number.isFinite(heel+toe+floor)||Math.abs(p.y-floor)>.19)return {rise:0,pitch:0}
  return {rise:max(-.165,min(.165,(heel+toe)/2-floor)),pitch:-Math.atan(max(-.6,min(.6,(toe-heel)/length)))}
}
function bounce(t,speed,phase){
  return .005*sin(t*2.1)+smooth(speed/2)*mix(-.023*cos(2*phase),-.059*cos(phase+.5),smooth((speed-5)/3))
}
export function human(role='saud',variant=0){
  variant=Math.abs(variant|0)%6
  const {root,parts:b}=dress(role+'-'+variant,()=>sew(role,variant))
  const age=role==='mohammed'?1:0, timing=variant*1.17+role.length
  let drape=0,velocity=0
  let previousAttack=0,direction=variant%2?1:-1
  function update(dt,state={}){
    const {time=0,phase=0,speed=0,ride=0,sit=0,drink=0,talk=0,jump=0,
      attack=0,block=0,hurt=0,defeat=0,dodge=0,heavy=false}=state
    const crouch=max(state.crouch||0,dodge*.83), armed=max(state.armed||0,attack?1:0,block)
    const breeze=min(3,max(0,state.wind??.54))
    const t=time+timing, p=phase, run=smooth((speed-1.7)/3.9)
    const moving=smooth(abs(speed)/1.15)*(1-ride)*(1-sit)*(1-jump)
    const breath=sin(2.4*t),sway=sin(p)*moving
    const pitch=ride*(.035+.043*sin(2*p-.32)*smooth(speed/2)+.139*smooth(speed/9)-.073*cos(p-.21)*smooth((speed-5)/4))
    const animated=smooth(attack/.25)*(1-smooth((attack-.64)/.36))
    if(attack>0 && (previousAttack>attack||!previousAttack))direction*=-1
    previousAttack=attack
    const arc=(smooth((attack-.29)/.36)*2-1)*direction
    const weight=(.042+.024*run)*moving
    const stepDrop=weight*(1+.72*cos((p-.07)*2))
    let h=.93-.012+.004*breath-stepDrop-.31*crouch-.049*block-.033*animated
    const steps=axes.map(s=>{
      const f=((p+(s===1?PI:0))%tau+tau)%tau,u=f/tau
      const duty=mix(.54,.35,run)
      const fw=u<duty?1-2*u/duty:2*smooth((u-duty)/(1-duty))-1
      const swing=u<duty?0:sin(PI*(u-duty)/(1-duty))
      const stride=actorStride(speed)
      let lift=(.108+.31*run)*swing*moving+.16*jump*(s===1?.63:1)
      const footZ=.035*s*(1-moving)+fw*stride*duty*.5*moving+.12*crouch+.22*jump*s+.095*s*block
      const plant=contact(root,state.ground,.136*s,footZ+.062-.09*crouch,.21)
      const support=(1-jump)*(1-ride)*(1-sit)*(1-swing*.7)
      lift+=(plant.rise+.062*plant.pitch)*support
      const reach=.104+lift+sqrt(max(.01,.825**2-footZ**2))
      h=min(h,reach)
      return {f,swing,lift,footZ,slope:plant.pitch*support}
    })
    const hipHeight=mix(mix(h,.94+bounce(time,speed,p),ride),.177,sit)
    b.hips.position.set((.016*sway+.005*sin(1.37*t))*(1-ride),mix(hipHeight+.01,.194,defeat),-.09*crouch)
    b.hips.rotation.set(0,.076*cos(p)*moving+.14*arc*animated,.028*sway+1.51*defeat)
    b.spine.rotation.set(.021+.041*age+.013*breath+moving*(.07+.15*run)+.50*crouch+.036*sit+pitch-.24*hurt+.11*block+.11*animated,-.109*cos(p)*moving+arc*.43*animated+.21*block,.035*sin(p+.54)*moving+.21*hurt)
    b.chest.rotation.set(.014*breath,.065*idle(t)+.055*talk*sin(t*3),.021*sin(t*1.13))
    b.head.rotation.set(.02+.026*sin(t*2)-b.spine.rotation.x*.61+.078*talk*sin(t*6)-drink*.15,
      (1-moving)*.13*idle(t*1.29)-.33*animated*arc-.15*block,.018*sin(t*1.43))
    b.jaw.rotation.x=-talk*(.048+.05*sin(t*19))-.035*hurt
    b.eyes.scale.y=max(.035,1-pow(max(0,cos(1.91*t+.6*sin(.9*t))),145))
    b.veil.rotation.set(.004+.068*moving+.033*run*moving+.021*sin(t*3.2),.042*sin(2.8*t),.022*sin(t*1.75))
    b.cloak.rotation.set(.07+.31*moving+.23*run*moving+.054*abs(sway)+1.16*sit+1.34*ride+.14*crouch,.035*sin(1.8*t),.07*sway)
    b.train.rotation.set(.036*sin(t*3.7)+.16*run*moving-.46*ride+.038*ride*sin(2*p),.064*sin(t*2.8),-.035*sway)
    b.brows.position.y=.135+.0026*talk*sin(t*4.73)-.0038*(animated+hurt)+.0008*breath
    const gust=(.43+.27*sin(t*2.6)+.21*sin(t*4.03+1)+.09*cos(t*8.3))*breeze
    // Damped follow-through. Limit integration steps across browser stalls.
    const targetSwing=.067*gust+.13*moving+.077*run*moving+.028*speed*ride+.072*jump
    let remaining=min(.12,max(0,dt||0))
    while(remaining>0){
      const h=min(remaining,1/120)
      velocity+=((targetSwing-drape)*118-12.8*velocity)*h
      drape+=velocity*h
      remaining-=h
    }
    b.veil.rotation.x+=drape*.52
    b.veil.rotation.z+=gust*.038+.018*sin(t*6.13)*moving
    b.train.rotation.x+=drape*.41*(1-sit)
    b.train.rotation.z+=.032*gust+.018*velocity
    b.sash.rotation.set(.015+.41*moving+.44*drape+.88*sit+.94*ride,.07*gust,.13*sin(t*4.6)*moving+.075*gust)
    b.cup.scale.setScalar(max(.0001,smooth(drink*5)))
    for(const s of axes){
      const {f,swing,lift,footZ,slope}=steps[s<0?0:1]
      let [thigh,knee]=hinge(h-.104-lift,footZ,.428,.398)
      let ankle=-thigh-knee+slope+.71*swing*moving*(.54+run*.46)+.42*jump
      thigh=mix(mix(thigh,-.78-.055*smooth(speed/4)*sin(2*p),ride),-1.47,sit)
      knee=mix(mix(knee,1.01,ride),2.16,sit)
      ankle=mix(mix(ankle,-.24,ride),.78,sit)
      b['thigh'+s].rotation.set(thigh,s*(.07+.84*sit+.38*ride),s*(.059+.05*crouch+.20*ride+.038*block),'YXZ')
      b['knee'+s].rotation.set(knee,s*.14*sit,s*(-.045+.035*ride))
      b['boot'+s].rotation.set(ankle,s*.09,s*.68*sit)
      if(sit>0){
        const hipQ=q().setFromUnitVectors(down,vec(s*.284,-.023,.318).normalize())
        const shinQ=q().setFromUnitVectors(down,vec(-s*.371,-.035,.131+s*.068).normalize())
        const ankleQ=euler(0,-s*1.42,-s*.49)
        b['thigh'+s].quaternion.slerp(hipQ,sit)
        b['knee'+s].quaternion.slerp(hipQ.invert().multiply(shinQ),sit)
        b['boot'+s].quaternion.slerp(shinQ.invert().multiply(ankleQ),sit)
      }
      let arm=b['arm'+s],elbow=b['elbow'+s],hand=b['hand'+s]
      // Targets in shoulder space. A separate elbow pole keeps the sleeve clear of the chest.
      let x=s*(.09+.019*breath+.008*sin(2*t+s)),y=-.523+.004*breath,z=.088
      let rx=-.16,ry=0,rz=0
      const target=(a,b,c,d,e,f,k)=>{
        x=mix(x,a,k); y=mix(y,b,k); z=mix(z,c,k)
        rx=mix(rx,d,k); ry=mix(ry,e,k); rz=mix(rz,f,k)
      }
      const armSwing=(.285+.124*run)*cos(f+.18)*moving
      target(s*.085,-.424+.186*run+.105*max(0,-armSwing),.139+.103*run-armSwing,-.68-.83*run+armSwing,0,.09*s,moving)
      target(-s*.071,-.308-.031*sin(2*p)*smooth(speed/4),.296-pitch*.31,-1.31,-.2*s,-.06*s,ride)
      target(s*.074,-.344,.302,-1,0,-.23*s,sit)
      target(.134*s,-.27,.26*s-.022,-.73,.15*s,.1*s,jump*(1-ride))
      const gest=talk*(.58+.4*sin(3*t+s))
      target(-.11*s,-.152+.045*sin(5.2*t),.416,-1.29,-.44*s,-.59*s,gest*(s>0?.45:1))
      if(s<0){
        target(.009,-.32,.315,-1.1,0,.23,armed)
        target(.13,-.09,.383,-1.31,-.23,.85,block)
        target(.156+.28*arc,.068-.23*arc+(heavy?.133:0),.53-.26*abs(arc),-1.29,.2,.1,animated)
        target(.128,.156,.128,-.09,0,1.47,drink)
      }else{
        target(s*.093,-.25,.233,-.89,0,-.53,armed*(1-ride))
        target(-.069,-.08,.353,-1.26,.25,-.5,block)
        target(.155,-.222,-.22,-.54,0,.14,animated)
      }
      const grasp=s<0?max(armed,drink,ride):max(block,ride)
      b['fingers'+s].rotation.z=s*(.22*(1-grasp)-.48*grasp+.077*sin(1.8*t+s)*(1-grasp))
      const orientation=euler(rx,ry,rz)
      const wrist=reach(arm,elbow,hand,x,y,z,vec((.56-.37*moving)*s,-.83,-.77),orientation)
      if(s===-1){
        b.cup.quaternion.copy(orientation).invert().multiply(euler(-.52*drink,0,0))
        const grip=vec(.025,-.072,.011).applyQuaternion(orientation).add(wrist)
        grip.applyQuaternion(b.chest.quaternion).add(b.chest.position)
          .applyQuaternion(b.spine.quaternion).add(b.spine.position)
        b.sword.position.set(.196,.096,.13).lerp(grip,armed)
        const d=vec(-.25,.15,.94).lerp(vec(.91,.91,.23),block)
          .lerp(vec(sin(arc*1.35),-.1-.72*arc-.44*ride,cos(arc*1.35)),animated).normalize()
        b.sword.quaternion.setFromAxisAngle(vec(1,0,0),-2.254).slerp(q().setFromUnitVectors(vec(0,1,0),d),armed)
      }
    }
  }
  update(0)
  return {root,update}
}
function idle(t){return sin(t*1.08+.62*sin(.79*t))*.67+.33*cos(.38*t)}
// Arabian saddle horse. The barrel, withers, neck, cheek, legs, tail and
// embroidered saddle cloth share the same rig and the same GPU draw call.
function breed(variant){
  const A=new Atelier(), body=A.joint('barrel',-1,0,1.13,0)
  const neck=A.joint('neck',body,0,1.364,.43),head=A.joint('poll',neck,0,1.914,.789)
  const crest=A.joint('mane',neck,.074,1.855,.492)
  const tassels=A.joint('breastCord',body,0,1.026,.762)
  const tail=A.joint('tail',body,0,1.376,-.886), tuft=A.joint('tuft',tail,0,1.028,-1.098)
  const hide=[0x99502e,0xe4d8c0,0x412727,0x723623][variant%4]
  const dark=blend(hide,0x1a1518,.67), muzzle=blend(hide,0x271f20,.77)
  const mane=variant===1?0xb9ab95:0x221817, hair=variant===1?0x998772:0x35221b
  const sock=0xdac6a8
  // Croup to breast. [z, maximum width, spine, belly]
  const barrel=[[-.986,.018,1.222,1.164],[-.965,.158,1.338,1.021],[-.907,.246,1.409,.917],
    [-.826,.285,1.446,.889],[-.709,.306,1.466,.87],[-.579,.298,1.451,.858],
    [-.457,.282,1.425,.817],[-.315,.301,1.41,.757],[-.131,.328,1.398,.712],
    [.055,.333,1.414,.715],[.224,.312,1.451,.735],[.356,.294,1.475,.759],
    [.502,.272,1.453,.81],[.623,.227,1.388,.866],[.722,.16,1.31,.969],[.755,.08,1.226,1.06],[.766,0,1.131,1.13]]
  A.patch(body,hide,44,barrel.length-1,(u,v,i)=>{
    const [z,w,top,low]=barrel[i],a=tau*u,s=sin(a),c=cos(a)
    const flank=.015*cos(6*a+v*9)+.009*sin(21*a+v*13)
    return [s*w*(1-.119*c+flank),mix(low,top,.5+.5*c),z,.9+.21*c-.073*cos(3*a)+2.7*flank]
  },1)
  const blendNeck=[body,neck,.57], blendPoll=[neck,head,.65]
  A.loft(body,hide,[
    [1.112,.134,.167,0,.482,.78],[1.208,.196,.251,0,.494,.81],
    [1.31,.226,.29,0,.476,.94,[body,neck,.19]],
    [1.415,.213,.309,0,.47,.99,blendNeck],[1.531,.183,.261,0,.517,1,neck],
    [1.642,.151,.22,0,.556,1,neck],[1.735,.132,.195,0,.594,1,neck],
    [1.826,.114,.176,0,.658,.95,neck],[1.922,.101,.159,0,.732,.98,[neck,head,.32]],
    [1.983,.098,.133,0,.782,1.04,blendPoll],[2.017,.076,.103,0,.802,1,head],
    [2.037,.013,.018,0,.806,.95,head]
  ],24,1,.009)
  const face=[
    [1.473,.021,.037,0,1.147,.77],[1.489,.069,.077,0,1.143,.77],
    [1.519,.077,.09,0,1.146,.82],[1.544,.085,.103,0,1.147,.98],
    [1.598,.092,.117,0,1.131,1],[1.641,.086,.116,0,1.11,1],
    [1.678,.077,.124,0,1.066,1],[1.731,.081,.155,0,1.0,.99],
    [1.782,.103,.189,0,.932,.99],[1.826,.121,.181,0,.903,.97],
    [1.873,.124,.163,0,.894,1],[1.915,.111,.142,0,.893,1.03],
    [1.977,.095,.125,0,.861,1],[2.012,.073,.093,0,.833,1],
    [2.033,.048,.051,0,.827,1],[2.041,.006,.005,0,.816,.9]
  ]
  A.loft(head,hide,face,32,1,0,(p,a,v,i)=>{
    if(i<6)p[4]=i===5?dark:muzzle
    if(i>4 && cos(a)>.989-.007*cos(i*2) && variant!==2)p[4]=sock
    p[3]+=.09*cos(a)
    if(i===8 || i===9)p[3]+=.09*sin(a*4)
    if(i>=6&&i<=9)p[2]-=.023*pow(max(0,cos(a)),3)*sin((i-5)*.65)
  })
  // Wind-swept forelock and short swept mane, laid along the crest.
  for(let i=0;i<21;i++){
    const v=i/20,y=1.448+v*.59,z=.176+v*.264+.286*pow(v,3)+.009*sin(i*6.76)
    A.pipe(neck,i%3?mane:hair,[
      [.015,y-.031,z+.047,.022],[.033,y+.02,z,.041],[.083,y+.006,z-.006,.043],
      [.126+.05*(1-v),y-.061,z+.036,.026],[.152+.074*(1-v),y-.126,z+.07,.018],[.15+.088*(1-v),y-.158-.053*sin(i*2.71),z+.119,.001]
    ],.009,6)
  }
  // Fine locks drape over the crest, skinned at the root then freed at the tip.
  A.patch(neck,mane,42,12,(u,v)=>{
    const a=.083+.794*u,y=1.46+.56*a,z=.164+.264*a+.286*pow(a,3)
    const edge=.117+.034*sin(44*u)+.021*cos(26*u)
    return [-.136*sin(PI*.68*v)*(1.31-.45*a),y+.013-edge*v,z+.126*v*v+.015-.021*sin(PI*v),.81+.21*sin(67*u+v*6),undefined,[neck,crest,.53*v]]
  },1)
  for(let i=0;i<48;i++){
    const v=i/47,y=1.46+v*.56,z=.164+.264*v+.286*pow(v,3)
    const end=y-.178-.028*sin(2.65*i)
    const side=1, shade=blend(hair,variant===1?bone:0x70462c,.051+.04*sin(i))
    A.pipe(neck,shade,[
      [0,y-.021,z+.031,.007],[side*.039,y+.036+.014*sin(13*v),z-.017,.012],
      [side*.094,y+.011,z-.017,.012,[neck,crest,.28]],
      [side*(.13+.057*(1-v)),mix(y,end,.35),z+.022,.01,[neck,crest,.59]],
      [side*(.144+.086*(1-v)),mix(y,end,.68),z+.076,.007,[neck,crest,.79]],
      [side*(.156+.081*(1-v)),end,z+.137+.02*sin(5*i),.0004,crest]
    ],.006,4)
  }
  for(let i=-4;i<=4;i++)A.pipe(head,i%2?hair:mane,[[.01*i,2.022,.806,.016],[.012*i,2.054,.901,.018],[.011*i,2.012,.955,.015],[.013*i+.022,1.919+abs(i)*.012,1.043-.009*abs(i),.002]])
  for(const s of axes){
    const ear=A.joint('ear'+s,head,s*.066,2.002,.797)
    A.loft(ear,hide,[[1.986,.022,.024,s*.057,.8],[2.03,.035,.041,s*.069,.815],[2.074,.037,.04,s*.076,.827],[2.125,.024,.031,s*.083,.843],[2.163,.002,.004,s*.092,.87]],12,0,0,(p,a,v)=>{if(v>.2&&cos(a)>.37)p[4]=dark})
    A.oval(head,hide,s*.068,1.817,.887,.054,.107,.126,16,9,-.49)
    const eye=A.joint('eye'+s,head,s*.119,1.884,.98)
    A.oval(eye,dark,s*.106,1.884,.974,.026,.029,.039,14,8,.37)
    A.oval(eye,0x201417,s*.118,1.885,.987,.019,.019,.027,14,8,.35)
    A.oval(eye,0x100e10,s*.132,1.885,.994,.008,.013,.017,10,6,.35)
    A.oval(eye,0xfff2cc,s*.139,1.895,.998,.003,.004,.004,6,4)
    A.pipe(head,hide,[[s*.103,1.879,1.018,.008],[s*.12,1.905,.991,.011],[s*.12,1.916,.957,.01],[s*.118,1.912,.921,.003]])
    for(const edge of axes){
      A.pipe(head,edge===1?mane:muzzle,series(12,u=>[s*(.119+.016*sin(PI*u)),1.885+edge*.02*sin(PI*u)+.01*(u-.5),.953+.064*u,.0014+.0027*sin(PI*u)]),.004,5)
    }
    for(let i=0;i<5;i++)A.pipe(head,hair,[[s*.13,1.90,.964+i*.007,.0016],[s*.146,1.905,.959+i*.007,.0003]],.001,3)
    A.oval(head,muzzle,s*.067,1.588,1.198,.025,.048,.036,12,6,.41)
    A.oval(head,0x201715,s*.081,1.592,1.211,.016,.035,.024,12,6,.44)

    for(let i=0;i<8;i++){
      const y=1.605+i*.033,z=1.114-i*.026,x=.097+.04*sin(i*.33)
      A.oval(head,ochre,s*x,y,z,.004,.005,.005,6,5)
    }
    A.pipe(head,coal,[[0,1.509,1.244,.005],[s*.059,1.509,1.209,.005],[s*.075,1.522,1.165,.004],[s*.077,1.56,1.117,.001]])
    A.pipe(head,cord,[[s*.076,2.023,.781],[s*.119,1.928,.874],[s*.139,1.828,.926],[s*.112,1.727,1.018],[s*.093,1.61,1.111],[s*.089,1.556,1.116]],.011,7)
    A.pipe(head,ochre,[[s*.118,1.94,.89],[s*.084,1.939,.999],[s*.03,1.935,1.041],[0,1.929,1.045]],.012,6)
    A.pipe(head,leather,[[s*.093,1.627,1.098],[s*.099,1.627,1.153],[s*.072,1.646,1.199],[s*.02,1.654,1.227],[0,1.656,1.227]],.016,7)
    A.pipe(head,gold,series(16,u=>[s*.096,1.565+.034*sin(tau*u),1.121+.029*cos(tau*u)]),.004)
    for(const [y,z,x] of [[1.938,.886,.124],[1.625,1.111,.099],[1.93,1.053,.002]])A.oval(head,gold,s*x,y,z,.012,.014,.012)
    // Reins ease from bridle to withers with a weighted midpoint.
    A.pipe(head,cord,[[s*.094,1.566,1.12],[s*.117,1.481,.955,.007,[head,neck,.36]],[s*.164,1.427,.798,.007,[head,neck,.67]],[s*.191,1.429,.649,.007,neck],[s*.205,1.498,.504,.007,[body,neck,.5]],[s*.178,1.577,.364,.007,body],[s*.13,1.677,.364,.007,body],[0,1.66,.275,.007,body]],.007)
    A.pipe(body,leather,[[s*.298,1.341,.268],[s*.297,1.231,.489],[s*.244,1.121,.64],[s*.14,1.066,.728],[0,1.043,.756]],.027,8)
    for(let i=0;i<6;i++)A.oval(body,gold,s*(.284-.019*i),1.151-.013*i,.63+.023*i,.01,.011,.008)
  }
  A.oval(body,gold,0,1.034,.757,.053,.056,.013,14,7)
  A.oval(body,0x692623,0,1.034,.77,.032,.034,.012,14,7)
  for(let i=0;i<10;i++)A.oval(body,ivory,.041*cos(i*tau/10),1.034+.042*sin(i*tau/10),.766,.005,.005,.004,5,4)
  for(let i=-2;i<=2;i++){
    const d=abs(i)*.023
    A.pipe(tassels,cord,[[.015*i,1.007,.755,.007],[.021*i,.959+d,.787,.006]],.005,5)
    A.oval(tassels,gold,.021*i,.959+d,.787,.011,.012,.012)
    A.pipe(tassels,i%2?ivory:0x883126,[[.021*i,.951+d,.787,.009],[.024*i,.906+d,.794,.016],[.027*i,.863+d,.793,.024]],.009,8)
  }
  // Saddle, cantle and richly woven blanket, including gussets and tassels.
  const pad=(u,v)=>{
    const a=(u-.5)*4.1,z=-.48+.819*v, k=cos(a)
    const w=.357-.036*pow(2*v-1,2)
    const ripple=.008*sin(9*v*PI)*pow(abs(sin(a*.77)),4)
    return [(w+ripple)*sin(a)*(1-.104*k),1.068+(.38+.039*v)*k+ripple,z+.027*sin(a*3)*pow(1-v,4),.91+.13*k]
  }
  const clothStart=A.uv.length/2; A.patch(body,0xffefdb,44,24,pad,3); const clothEnd=A.uv.length/2
  for(const v of [0,1])A.pipe(body,ochre,series(38,u=>pad(u,v).slice(0,3)),.009,6)
  for(const s of axes){
    A.pipe(body,ochre,series(20,v=>pad(s<0?0:1,v).slice(0,3)),.008,6)
    for(let i=0;i<14;i++){
      const [x,y,z]=pad(s<0?0:1,i/13)
      A.pipe(body,i%2?ivory:0x8f2723,[[x,y,z,.007],[x+s*.008,y-.032,z,.013],[x+s*.01,y-.077-.01*cos(i*2),z,.004]],.009,5)
    }
    A.pipe(body,leather,[[s*.161,1.443,.04],[s*.31,1.281,.046],[s*.365,1.064,.087],[s*.379,.917,.134]],.019,7)
    A.pipe(body,ochre,[[s*.376,.923,.134],[s*.381,.841,.053],[s*.381,.778,.048],[s*.381,.777,.231],[s*.381,.837,.226],[s*.376,.923,.134]],.009,6)
  }
  A.oval(body,leather,0,1.423,0,.244,.077,.327,22,10)
  for(const s of axes){
    const back=s<0
    A.oval(body,leather,0,1.473,s*.247,.206,back?.108:.132,.069,16,8,s*.24)
    A.pipe(body,ochre,series(20,t=>[.203*cos(PI*t),1.462+(back?.111:.131)*sin(PI*t),s*(.264+.017*sin(PI*t))]),.009,5)
  }
  // Foreleg, gaskin, cannon, fetlock and pastern contours.
  for(const s of axes){
    for(const front of [true,false]){
      const suffix=(front?'F':'H')+s
      const x=s*.171,z=front?.472:-.648
      const upper=A.joint('upper'+suffix,body,x,front?1.099:1.133,z)
      const middle=A.joint('middle'+suffix,upper,x,front?.628:.835,front?z:-.388)
      const foot=front?middle:A.joint('hock'+suffix,middle,x,.491,-.744)
      const fz=front?z:-.687
      const fet=A.joint('fetlock'+suffix,foot,x,front?.189:.161,fz)
      const joint=[upper,middle,.5]
      let leg=front?[
        [.168,.036,.045,x,z,.8,[middle,fet,.64]],[.202,.047,.055,x,z,.97,[middle,fet,.21]],
        [.251,.031,.04,x,z,.8,middle],[.382,.029,.04,x,z-.004,.94,middle],
        [.538,.036,.046,x,z-.007,1,middle],[.584,.046,.05,x,z,.87,middle],
        [.632,.05,.057,x,z,.99,joint],[.672,.044,.052,x,z,.9,upper],
        [.754,.058,.07,x,z-.019,.97,upper],[.824,.077,.1,x,z-.026,.99,upper],
        [.904,.09,.118,x,z-.025,.93,[upper,body,.15]],[.97,.1,.137,x,z-.008,.94,[upper,body,.3]],
        [1.082,.11,.17,x,z+.01,.97,[upper,body,.4]],[1.19,.107,.168,x*.98,z+.008,1,body],
        [1.292,.093,.151,x*.94,z-.039,1,body],[1.389,.036,.076,x*.93,z-.081,1,body]
      ]:[
        [.141,.043,.05,x,fz,.82,[foot,fet,.66]],[.188,.046,.052,x,fz,.88,[foot,fet,.3]],
        [.272,.032,.044,x,-.71,.93,foot],[.399,.035,.045,x,-.732,.94,foot],
        [.458,.05,.065,x,-.745,.84,foot],[.492,.057,.08,x,-.737,.99,[middle,foot,.48]],
        [.566,.06,.106,x,-.69,.95,middle],[.628,.081,.116,x,-.621,.89,middle],
        [.729,.103,.14,x,-.516,.95,middle],[.808,.107,.165,x,-.457,.91,[upper,middle,.72]],
        [.862,.121,.177,x,-.487,.96,[upper,middle,.27]],[.921,.138,.22,x,-.605,1,upper],
        [1.041,.141,.25,x,-.678,.97,[upper,body,.35]],[1.154,.149,.261,x,-.692,1,[upper,body,.65]],
        [1.266,.146,.233,x*.97,-.701,1,body],[1.359,.107,.173,x*.86,-.714,1,body],
        [1.426,.042,.08,x*.71,-.724,1,body]
      ]
      A.loft(upper,hide,leg,16,1,.008,(p,a,v,i)=>{
        if(p[1]<.68)p[4]=blend(dark,hide,smooth((p[1]-.25)/.43))
        if(p[1]<.314 && (s<0||!front))p[4]=sock
        if(i===2)p[1]+=.024*sin(a*2+.78*s)
      })
      A.loft(fet,(s<0||!front)?sock:dark,[[.058,.052,.061,x,fz+.048],[.091,.044,.057,x,fz+.035],[.127,.035,.048,x,fz+.019],[.161,.045,.049,x,fz],[.197,.034,.04,x,fz]],14)
      A.loft(fet,0x40332c,[[.002,.058,.082,x,fz+.068,.59],[.014,.068,.088,x,fz+.069,.9],[.068,.059,.075,x,fz+.047],[.086,.047,.063,x,fz+.041,.82]],14)
    }
  }
  for(let i=0;i<21;i++){
    const a=i*2.4,k=i/20
    const x=.068*sin(a),z=.05*cos(a)
    A.pipe(tail,i%4?mane:hair,[[x*.34,1.376,-.873,.026],[x*.61,1.375,-1.003+z,.032],[x*.86,1.297,-1.076+z,.038],[x,1.089,-1.097+z,.045,[tail,tuft,.39]],[x*1.1,.85,-1.109+z,.042,tuft],[x*1.3,.65,-1.067+z,.028,tuft],[x*1.53,.38+.21*k,-1.021+z,.015,tuft],[x*1.27,.299+.211*k,-1.066+z,.001,tuft]],.02,6)
  }
  
  const model=A.finish()
  model.geo.userData.blanket=[clothStart,clothEnd]
  return model
}
function embroidered(geo){
  const g=new T.BufferGeometry()
  for(const name in geo.attributes)g.setAttribute(name,name==='uv'?geo.attributes[name].clone():geo.attributes[name])
  g.setIndex(geo.index)
  const [start,end]=geo.userData.blanket
  for(let i=start;i<end;i++)g.attributes.uv.setX(i,g.attributes.uv.getX(i)+.5)
  return g
}
export function horse(variant=0){
  variant=Math.abs(variant|0)%4
  const {root,parts:b}=dress('mare-'+variant,()=>breed(variant),true)
  const mesh=root.children[0],blanket=mesh.geometry
  const proxy=root.children[1].geometry; let ceremonial,upgraded
  function update(dt,{time=0,speed=0,phase=0,jump=0,ride=0,tack=0,ground,wind=.54}={}){
    if(tack && !ceremonial){
      ceremonial=embroidered(blanket)
      upgraded=new T.BufferGeometry()
      for(const name in ceremonial.attributes)upgraded.setAttribute(name,ceremonial.attributes[name])
      upgraded.setIndex(proxy.index)
    }
    root.children[1].geometry=tack?upgraded:proxy
    mesh.geometry=tack?ceremonial:blanket
    const t=time+variant*2.08
    const move=smooth(speed/1.62), trot=smooth((speed-2.1)/1.86), gallop=smooth((speed-5.1)/3.44)
    const p=phase,toss=sin(t*1.7)*.023,look=idle(t*.78)
    const bob=bounce(time,speed,p)
    const pitch=move*(.026*sin(p*2+.37)+.084*gallop*sin(p+.3))-.151*jump
    b.barrel.position.y=1.13+bob
    const gust=wind*(.7+.3*sin(t*2.06))
    b.mane.rotation.set(.033*gust+.059*gallop+.02*move*sin(p*2),.051*gust*sin(3*t),.023*sin(2*t))
    b.breastCord.rotation.set(-.069-.23*move*(1+sin(p*2-.46)),-.11*cos(t*3),.11*sin(4*t)+.14*move*sin(p))
    b.barrel.scale.x=1+.008*sin(2.68*t)+.005*move*sin(p*2)
    b.barrel.rotation.set(pitch,.032*move*cos(p),.018*move*sin(p))
    b.neck.rotation.set(toss+.04-.098*jump+move*(.044*sin(2*p-1.23)+.19*gallop),look*(.13-.095*move),.026*look)
    b.poll.rotation.set(.035*sin(2*t)+.143*move*sin(p+.47)-.023*gallop,look*(.155-.09*move),.027*sin(t*.89))
    b.tail.rotation.set(.032+.34*move+.31*gallop+.077*sin(p)*move,.12*look,.20*sin(1.74*t)+.17*sin(p)*move+.065*gust)
    b.tuft.rotation.set(.26*gallop+.085*sin(p-.5)*move+.068*cos(t*3.1),.174*look,.241*cos(t*1.74)+.086*move*cos(p))
    for(const s of axes){
      b['eye'+s].scale.y=max(.04,1-pow(max(0,cos(1.64*t+.4*sin(.79*t))),113))
      b['ear'+s].rotation.set(.108*cos(t*3.28+s)-.4*gallop,.31*sin(t*1.9+s),.132*look)
      for(const front of [true,false]){
        const suffix=(front?'F':'H')+s
        const upper=b['upper'+suffix],middle=b['middle'+suffix],fet=b['fetlock'+suffix]
        // Four beats at a walk, diagonal pairs at trot, then an uneven
        // lead and trailing pair with a suspension phase at full stretch.
        const slow=(s<0?0:.5)+(front?0:mix(.26,.5,trot))
        const fast=(front?.13:.585)+(s<0?0:.21)
        const u=((p/tau+mix(slow,fast,gallop))%1+1)%1
        const duty=.399-.064*trot-.102*gallop
        const v=sat((u-duty)/(1-duty))
        // Match support velocity at both ends of swing. A damped Hermite
        // tangent lets the hoof roll away without drifting at touchdown.
        const tangent=-2*(1-duty)/duty
        const rollThrough=tangent*v*(1-v)*(1-2*v)*Math.exp(-10*v*(1-v))
        const sweep=u<duty?1-u*2/duty:2*smooth(v)-1+rollThrough
        const swing=sin(PI*v)*move, lifted=swing*(.144+.142*trot+.139*gallop)
        const a=min(.721,duty*actorStride(speed,true)*.5)
        const z=sweep*a*move+.027*s*(1-move)+jump*(front?-.11:.046)
        const plant=contact(root,ground,s*.171,(front?.472:-.687)+z+.067,.128)
        const support=(1-jump)*(1-swing*.65)
        const shift=(plant.rise+.067*plant.pitch)*support
        const bend=swing*(.421+trot*.62)*(1-v)+plant.pitch*support
        const wobble=bob-shift-pitch*(front?.472:-.648)+s*.171*b.barrel.rotation.z
        if(front){
          const reach=z*.351
          const limit=sqrt(max(.01,.909**2-(z-reach)**2))
          const settle=min(-.052*move-.046*abs(sweep)*move,limit-.91-wobble+lifted)
          upper.position.z=.472+reach
          upper.position.y=-.031+settle
          const [angle,knee]=hinge(.91+wobble+settle-lifted-.31*jump,z-reach,.471,.439)
          upper.rotation.x=angle-pitch
          middle.rotation.x=knee
          fet.rotation.x=-angle-knee+bend+.85*jump
        }else{
          const tip=.057+z*.293
          const dz=z-.039-tip
          const downLength=sqrt(.33**2+.057**2-tip**2)
          const d=.972+wobble-lifted-.24*jump-downLength
          const settle=min(0,sqrt(max(.01,.888**2-dz**2))-d)
          upper.position.y=.003+settle
          const [angle,knee]=hinge(d+settle,dz,Math.hypot(.298,.26),Math.hypot(.344,.356))
          const A=atan2(.26,.298),B=atan2(.356,.344)
          upper.rotation.x=angle+A-pitch
          middle.rotation.x=knee-A-B
          const roll=atan2(-tip,downLength)+atan2(.057,.33)
          b['hock'+suffix].rotation.x=-angle-knee+B+roll
          fet.rotation.x=-roll+bend+.13*jump
        }
      }
    }
  }
  update(0)
  return {root,update}
}
