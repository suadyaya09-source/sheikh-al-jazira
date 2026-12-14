import * as T from 'three'

const TAU=Math.PI*2, PI=Math.PI, oak=0x734728, wood=0xb78249, reed=0xe9b56d
const brass=0xe6a353, bronze=0xad622e, red=0x942d21, blue=0x215561, ivory=0xffdda1
const charcoal=0x302322
const fruitColors=[[0xef982f,0xffb435,0xf08c2b],[0x849333,0xafa130,0x9bac42],[0xa03825,0xd14927,0x9b2d1b],[0x854120,0x66321d,0xa95429]]
const sackTones=[0xd7b77c,0xb69260,0xf4d298,0xc4874a]

/** Objects share the settlement's materials, orientation stack and collision layer. */
export function addWorkyards(builder) {
  const {group,mats,site,frame,solid,section,rod,plank,box,lathe,pot,quad,face,ground,
    random,choose,flush,lantern,post,awning,pool,banner,cushion}=builder

  // Palm fibre baskets with contrasting bands. Piles of produce use three irregular rings.
  function produce(x,y,z,type=0,r=.38) {
    const colors=[wood,reed,bronze,ivory,wood,reed,oak,reed,oak]
    lathe('wood',colors,x,y,z,[[0,.63],[.08,.75],[.32,.88],[.4,.91],[.46,.934],[.68,1],[.76,1.04],[.87,1],[.87,.81],[.62,0]]
      .map(([a,b])=>[r*a,r*b]),12)
    for(let i=0;i<33;i++) {
      const radius=r*(.146+.038*random()),a=2.39996*i, d=Math.sqrt(i/33)
      const u=x+Math.sin(a)*r*.819*d,v=z+Math.cos(a)*r*.819*d
      const top=y+r*(.83+.39*(1-d*d))+r*(random()-.5)*.081
      lathe('pottery',choose(fruitColors[type]),u,top,v,[[-radius*.83,.01],[0,radius],[radius*.72,.72*radius],[radius,0]],5)
    }
    if(y<.05)pool(x,.025,z,r*4.6,r*4.6,.77)
  }

  function sack(x,y,z,s=1) {
    const cloth=choose(sackTones)
    lathe('canvas',[cloth,cloth,cloth,cloth,oak,bronze,cloth,cloth,oak],x,y,z,
      [[0,.171],[.08,.26],[.28,.287],[.48,.222],[.57,.074],[.615,.082],[.63,.065],[.705,.127],[.697,.08],[.65,0]]
        .map(([a,b])=>[s*a,s*b]),9)
    if(y<.02)pool(x,.025,z,s*1.24,s*1.24,.87)
  }

  function chest(x,y,z,w=1) {
    plank(x,y+.261,z,w,.514,.584,oak)
    plank(x,y+.553,z,w+.037,.104,.62,wood)
    for(const s of [-1,1]) {
      plank(x,y+.08,z+s*.298,w,.073,.035,wood)
      box('brass',brass,x+s*w*.343,y+.324,z,.064,.576,.641)
    }
    box('brass',brass,x,y+.429,z+.309,.133,.182,.034)
    box('brass',charcoal,x,y+.43,z+.331,.046,.076,.051)
    if(y<.02) {
      pool(x,.022,z,w+.68,1.32,.78,2)
      solid(x,z,w,.62,.61)
    }
  }

  function spokedWheel(x,y,z,r=.61) {
    // Wheel plane is local YZ.
    const point=a=>[x,y+r*Math.sin(a),z+r*Math.cos(a)]
    for(let i=0;i<16;i++) {
      const a=i*TAU/16,b=(i+1)*TAU/16
      rod(...point(a),...point(b),.067,oak,'wood',5)
      if(i%2===0)rod(x,y,z,...point(a),.034,wood,'wood',5)
    }
    rod(x-.124,y,z,x+.124,y,z,.102,brass,'brass',8)
    for(const s of [-1,1]) rod(x+.105*s,y,z,x+.168*s,y,z,.098,oak,'wood',8,.06)
    pool(x,.017,z,.72,1.37,.85)
  }

  function cart() {
    for(const s of [-1,1]) {
      spokedWheel(s*.932,.612,.094)
      plank(s*.535,.571,1.117,.11,.13,4.69,oak)
      rod(.53*s,0,1.58,.53*s,.65,1.58,.057,wood)
      for(const u of [-1,0,1])plank(.757*s,.981,u*.985,.074,.72,.074)
      for(const y of [.815,1.09])plank(.775*s,y,0,.073,.175,2.21)
    }
    rod(-1.04,.617,.095,1.04,.617,.095,.087,oak)
    plank(0,.673,0,1.54,.114,2.232,wood)
    for(const y of [.82,1.095])plank(0,y,-1.077,1.52,.174,.068)
    for(let i=0;i<6;i++)sack((i%2-.5)*.668,.735,(Math.floor(i/2)-1)*.676,.87+random()*.18)
    face('wool',0xffe4c4,0,.663,1.126,1.436,.53,1,.61)
    pool(0,.023,0,3.2,4.61,.82,2)
    solid(0,0,1.98,2.24,1.35)
    solid(0,2.25,1.16,2.42,.62)
  }

  function reedRoll(x,y,z,w,dyed) {
    rod(x-w/2,y,z,x+w/2,y,z,.141,dyed,'canvas',10)
    for(const s of [-1,1]) {
      const X=x+s*w*.29
      rod(X,y,z,X+.06,y,z,.149,reed,'canvas',10)
      rod(x+s*w/2,y,z,x+s*(w/2+.024),y,z,.141,ivory,'canvas',10,.1)
    }
  }

  function foldedScreen(x,y,z,w,h,tone) {
    const pt=(u,v)=>[x+w*(u-.5),y+v*h+.043*Math.sin(u*19)*(1-v),z+.043*Math.sin(u*27)]
    for(let i=0;i<14;i++)quad('wool',tone,pt(i/14,0),pt((i+1)/14,0),pt((i+1)/14,1),pt(i/14,1),1/14,1,.81,i/14)
    rod(x-w*.53,y+h,z,x+w*.53,y+h,z,.042,oak)
  }

  // Council canopy lantern ropes. Each drapes into a shallow catenary.
  function ropeLine(x0,x1,y,z,h,jewels=false) {
    const point=u=>[x0+(x1-x0)*u,y-h*4*u*(1-u),z]
    for(let i=0;i<16;i++) {
      const a=point(i/16),b=point((i+1)/16)
      rod(...a,...b,.015,reed,'canvas',4)
      if(jewels&&i%2===0) {
        const dx=a[0],dy=a[1],v=i%4===0?.22:.16
        quad('canvas',i%4===0?ivory:red,[dx-.073,dy,z],[dx,dy-v,z+.03],[dx+.073,dy,z],[dx-.073,dy,z])
      }
      if(i===8) {
        rod(a[0],a[1],a[2],a[0],a[1]-.17,a[2],.013,oak)
        lantern(a[0],a[1]-.49,a[2],.68)
      }
    }
  }

  site(0,8.58,PI,()=>{
    for(let i=0;i<4;i++)ropeLine(-6.5+i*3.25,-3.25+i*3.25,2.92,3.34,.36,true)
    for(const s of [-1,1]) {
      chest(s*4.43,0,1.41,1.15)
      reedRoll(s*4.43,.734,1.42,1.04,red)
      reedRoll(s*4.43,.966,1.45,1.07,blue)
      sack(s*5.08,0,1.77,.89)
      produce(s*5.64,0,3.71,s<0?3:0,.338)
    }
    foldedScreen(0,.37,-3.11,2.54,2.43,0xffe8c7)
  })
  site(-5.3,-2.96,.48,()=>{
    chest(.04,0,0,1.05)
    sack(-.61,0,.31)
    sack(-.89,0,-.23,.91)
    produce(.05,.607,0,3,.299)
    produce(.53,0,.68,0,.306)
  })
  site(5.29,1.17,-.91,()=>{
    chest(0,0,0,1.28)
    reedRoll(.04,.739,0,1.15,blue)
    reedRoll(.02,.982,-.04,1.13,red)
    produce(.71,0,.57,1,.323)
    sack(-.73,0,.37)
    sack(-.28,0,.69,.86)
  })
  site(-5.1,-15.38,.29,()=>cart())
  site(4.95,-23.48,-.37,()=>{
    chest(0,0,0,1.21)
    sack(.72,0,.16,1.07)
    sack(.45,0,.64,.83)
    sack(-.59,0,.67,.87)
  })
  // Feed rack and bound sheaves by the stalls.
  site(8.12,-18.19,0,()=>{
    for(let i=0;i<3;i++) {
      const x=-2.17+(i%2)*.66+Math.floor(i/2)*.325,y=.21+Math.floor(i/2)*.413
      box('wood',0xe5b455,x,y,1.52,.634,.418,1.04,.969)
      for(const k of [-1,1])box('canvas',oak,x,y,1.52+.311*k,.646,.44,.053)
    }
    solid(-1.89,1.52,1.34,1.12,.805)
    pool(-1.87,.023,1.52,2.56,2.11,.76,2)
    for(let i=0;i<2;i++) {
      const x=3.58+i*.57
      sack(x,0,.22,.88)
      sack(x,0,.73,.87)
    }
  })
  flush('Caravan and council furnishings')

  // A coppersmith's open work shelter, charcoal hearth and finished household wares.
  const forgeX=-7.7,forgeZ=-23.5
  const coal=new T.MeshStandardMaterial({vertexColors:true,emissive:0xff5a11,emissiveIntensity:1.1})
  mats.coals=coal
  function kettle(x,y,z,s) {
    lathe('brass',[bronze,brass,bronze,brass,brass,bronze],x,y,z,
      [[0,.121],[.035,.168],[.15,.205],[.224,.172],[.24,.185],[.263,.182],[.265,.142],[.236,.133],[.18,0]].map(([a,b])=>[a*s,b*s]),10)
    const p=a=>[x+Math.cos(a)*.187*s,y+(.185+.204*Math.sin(a))*s,z]
    for(let i=0;i<8;i++) rod(...p(i*PI/8),...p((i+1)*PI/8),.012,bronze,'brass',4)
  }
  site(forgeX,forgeZ,0,()=>{
    awning(6.5,4.26,3.46,0x7b4335)
    section(-.64,0,-1.76,5.27,2.49,.417,0x965c3b,'stone')
    section(-1.84,0,-.58,1.97,.732,1.71,0xc29268,'stone')
    for(const s of [-1,1])box('stone',0x945639,-1.84+s*.822,1.018,-.58,.305,.615,1.685)
    box('clay',0xab7246,-1.84,1.705,-.79,1.974,.776,1.29,.61)
    box('stone',0xaf835f,-1.84,3.068,-.81,.989,2.11,.892,.744)
    box('stone',0xc29c73,-1.84,4.148,-.81,.925,.14,.879)
    box('pottery',charcoal,-1.84,.746,-.54,1.352,.135,1.449)
    face('coals',0xffb550,-1.84,.75,-1.14,1.41,.59)
    for(let i=0;i<32;i++) {
      const x=-2.399+random()*1.101,z=-.865+random()*.957
      lathe(i%3===0?'coals':'pottery',i%3===0?0xff7d26:charcoal,x,.811,z,[[-.044,.103],[.021,.111],[.081+random()*.131,.027]],5)
    }
    pool(-1.84,.028,.14,4.13,3.79,.78,1,true)
    pool(-1.84,1.04,-1.129,3.31,2.764,.86,1,true,true)
    // Work stump and hand-formed anvil.
    lathe('wood',oak,-1.51,0,1.14,[[0,.344],[.644,.296],[.657,0]],10)
    box('brass',0x4e4a42,-1.51,.712,1.14,.54,.118,.432,.61)
    box('brass',0x43434a,-1.51,.83,1.14,.28,.224,.23)
    box('brass',0x5a5c61,-1.51,.994,1.14,.642,.166,.313)
    rod(-1.789,.999,1.14,-2.05,1.07,1.14,.115,0x515254,'brass',8,.19)
    solid(-1.51,1.14,.77,.63,1.08)
    pool(-1.51,.024,1.14,1.32,1.27,.85)
    section(1.67,0,1.25,2.27,.81,.91,oak,'wood')
    face('wool',0xffe0bb,1.67,.063,1.711,2.11,.66,1,.83)
    plank(1.67,.825,1.25,2.36,.088,1.01)
    for(let i=0;i<4;i++)kettle(.846+i*.528,.877,1.25,.824+i*.151)
    for(let i=0;i<2;i++) {
      const x=.418+i*.851
      plank(x,1.294,-1.41,.166,2.45,.118)
      for(let j=0;j<3;j++) {
        const y=.458+j*.704
        plank(x,y,-1.271,.852,.071,.517)
        kettle(x,y+.036,-1.22,.96+random()*.292)
      }
    }
    for(let i=0;i<3;i++)sack(2.558,0,-1.49+i*.59,.881)
    lantern(-.31,1.92,-1.38,1.06,-1.537)
    lantern(2.951,2.442,1.766,1.091)
    rod(2.951,3.1,1.766,2.951,3.368,1.766,.017,oak)
  })
  flush('Coppersmith')
  // Eastern field. Each plant consists of bent triangular leaflets and receives
  // the same breeze as nearby standards, with smaller displacements at the root.
  const breeze={value:0},clock={value:0}
  mats.crop=mats.canvas.clone()
  mats.crop.onBeforeCompile=shader=>{
    shader.uniforms.dayWind=breeze
    shader.uniforms.worldTime=clock
    shader.vertexShader='uniform float dayWind, worldTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      transformed.x+=.21*dayWind*sin(position.x*.96+position.z*.52+worldTime*2.64)*max(0.,position.y-.12);
    `)
  }
  site(25.33,-20.54,0,()=>{
    const fence=length=>{
      const n=Math.ceil(length/1.8)
      for(let i=0;i<=n;i++) {
        const x=length*(i/n-.5),h=.75+.24*random()
        rod(x,-.014,0,x+.065*random(),h,0,.053,oak)
        rod(x,h-.15,0,x,h-.04,0,.056,reed,'canvas')
        if(i<n) {
          for(const Y of [.33,.57])rod(x,Y,0,x+length/n,Y+.035,0,.03,wood,'wood',5)
        }
      }
      solid(0,0,length+.11,.14,.756)
    }
    frame(0,-4.02,0,()=>fence(12.68))
    for(const k of [-1,1]) {
      frame(6.34*k,0,PI*.5,()=>fence(8.01))
      frame(3.757*k,4.01,0,()=>fence(5.16))
    }
    for(const s of [-1,1]) {
      const x=3.355*s
      box('clay',0x7d5431,x,.044,0,5.3,.14,7.001)
      for(let j=0;j<6;j++) {
        const X=x+(j-2.5)*.851
        box('clay',0xa1683d,X,.117,0,.64,.161,6.97,.77)
        for(let n=0;n<17;n++) {
          const z=-3.217+n*.405+random()*.041
          const u=X+(random()-.5)*.172
          const h=.263+random()*.322
          for(let i=0;i<8;i++) {
            const a=i*TAU/8+random()*.56,v=Math.cos(a),w=Math.sin(a),bulge=.107+random()*.094
            const tint=choose(s===1?[0x9bb148,0x608843,0x6d9c51,0x9ba85d]:[0x92a94f,0xaab94c,0x6a963c,0x4d8146])
            const base=[u,.166,z],left=[u+v*bulge-.076*w,.166+h*.549,z+w*bulge+.076*v],
              right=[u+v*bulge+.076*w,.166+h*.467,z+w*bulge-.076*v],
              tip=[u+v*bulge*1.566,.169+h*(.77+.21*random()),z+w*bulge*1.566]
            quad('crop',tint,base,left,tip,right,1,1,.52)
          }
          if(s<0&&n%2===0)lathe('pottery',0xdd632a,u,.285,z,[[-.076,0],[0,.093],[.102,0]],5)
        }
      }
    }
    box('pottery',0x5c9289,0,.044,0,1.097,.091,7.796)
    for(const z of [-3.81,3.81])box('stone',0xbc956b,0,.103,z,1.155,.211,.197)
    for(const k of [-1,1]) {
      box('stone',0xb38e6a,k*.522,.119,0,.162,.27,7.82)
      for(let i=0;i<2;i++) plank(0,.276,(k*1.98)+i*.376,1.49,.083,.362)
    }
    produce(1.555,0,4.496,2,.374)
    produce(2.343,0,4.459,1,.337)
    sack(-1.46,0,4.528,.962)
    post(-2.055,4.445,2.742)
    const x=5.158,z=5.025
    plank(x,.818,z,3.39,.162,.143)
    for(const s of [-1,1])rod(x+s*1.52,0,z,x+s*1.52,1.15,z,.071,oak)
    for(let i=0;i<3;i++) {
      sack(x-.725+.649*i,0,z+.433,.865)
      sack(x-.725+.649*i,.52,z+.44,.739)
    }
    solid(x,z+.29,3.11,.91,1.21)
  })
  flush('Irrigated garden')

  // Roofline landmark. A tapered minaret with a palm-timber screened upper gallery.
  site(-11.44,-69.31,0,()=>{
    const sand=0xf2b977
    box('stone',0xd7ae7b,0,.616,0,2.35,1.232,2.35,.954,.56)
    box('clay',sand,0,5.338,0,2.21,8.286,2.21,.795,.72)
    solid(0,0,2.32,2.32,9.507)
    for(let i=0;i<4;i++)frame(0,0,i*PI*.5,()=>{
      for(let k=0;k<3;k++) {
        const y=3.224+2.137*k,z=1.069-.061*k
        face('pottery',charcoal,0,y,z,.201,.805)
        plank(0,y+.803,z,.398,.109,.214)
      }
      for(const s of [-1,1]) {
        rod(s*.665,8.724,.773,s*1.162,9.607,1.341,.092,oak)
        plank(s*.992,10.625,.999,.091,2.21,.104)
      }
      for(let j=-4;j<=4;j++)plank(j*.294,10.161,1.316,.064,.939,.091)
      plank(0,10.554,1.292,2.723,.128,.153,oak)
      for(let j=-3;j<=3;j++)plank(j*.437,9.596,1.082,.126,.116,1.015,oak)
      face('lit',0xdb9044,0,10.404,.671,.35,.699)
    })
    box('clay',ivory,0,9.418,0,2.105,.23,2.105)
    plank(0,9.684,0,2.824,.189,2.824,oak)
    box('clay',sand,0,10.725,0,1.311,2.252,1.311,.914)
    box('clay',ivory,0,11.856,0,2.414,.274,2.414)
    box('clay',sand,0,12.676,0,1.798,1.459,1.798,.68)
    box('clay',ivory,0,13.503,0,1.398,.171,1.398)
    lathe('clay',sand,0,13.533,0,[[0,.628],[.36,.517],[.777,.177],[.951,.055]],12)
    lathe('brass',brass,0,14.445,0,[[0,.102],[.16,.176],[.27,.068],[.81,0]],10)
  })

  // Facade ornament and screening on the shaded market side.
  for(const s of [-1,1]) {
    site(13.83*s,-46.92,-s*PI/2,()=>{
      for(const side of [-1,1]) {
        const x=side*3.28,z=3.696
        for(let i=0;i<5;i++) {
          const X=x+.333*(i-2),Y=2.866+(i%2)*.137
          quad('pottery',red,[X-.119,Y,z],[X,Y-.193,z],[X+.119,Y,z],[X,Y+.193,z])
        }
        plank(x,2.628,z,1.68,.073,.143)
        box('wood',wood,x,1.334,z+.142,1.51,.24,.433)
        for(let i=0;i<11;i++) {
          const X=x+(random()-.5)*1.35
          const H=.119+random()*.33
          const a=[X,1.419,z+.187],b=[X-.076,1.499+H*.36,z+.262],c=[X+.043,1.427+H,z+.301],d=[X+.095,1.466+H*.46,z+.357]
          quad('crop',choose([0x6c8334,0x899347,0x547540]),a,b,c,d)
        }
        // Painted interior frieze, woven wall hanging, rolled bedding and storage.
        frame(side*(4.935-.328),0,-side*PI/2,()=>{
          plank(0,2.641,.14,5.788,.098,.157)
          foldedScreen(0,.914,.236,2.153,1.653,0xdac394)
          for(const k of [-1,1])banner(k*2.1,.911,.216,.826,1.59)
          lantern(1.38,1.826,.32,1.09,.023)
          rod(1.38,2.413,.32,1.38,2.658,.105,.021,oak)
        })
        chest(side*2.603,0,-2.813,1.131)
        reedRoll(side*2.603,.745,-2.826,1.187,side===s?red:blue)
        for(let i=0;i<2;i++) {
          const k=i===0?-1:1
          rod(side*4.55,2.806,k*2.771,side*3.917,3.707,k*2.771,.079,oak)
          rod(side*4.488,.118,k*2.771,side*4.488,3.864,k*2.771,.095,wood)
        }
      }
      for(let i=0;i<19;i++)plank((i-9)*.48,3.712,0,.113,.13,6.918,oak)
      for(let k=-1;k<=1;k++){
        rod(k*1.433,3.676,-.129,k*1.433,2.849,-.129,.019,bronze,'brass',5)
        lantern(k*1.433,2.262,-.129,1.021)
      }
      ropeLine(-4.736,4.736,3.494,3.815,.323,true)
    })
  }

  // Date seller and fruit vendor. Leave the trading and well interaction points clear.
  site(-6.264,-60.825,PI/2,()=>{
    awning(4.69,3.184,3.15,0x42727a)
    section(0,0,.63,3.94,.677,1.182,wood,'wood')
    counterCloth(0,.677,1.249,3.871)
    for(let i=0;i<4;i++)produce((i-1.5)*.866,.685,.691,i,.399)
    for(let i=0;i<4;i++)sack((i-1.5)*.766,0,-.806,.861+random()*.342)
    lantern(1.98,1.987,1.294)
    rod(1.98,2.54,1.294,1.98,3.084,1.294,.013,oak)
  })
  function counterCloth(x,y,z,w) {
    face('wool',0xffddce,x,y-.624,z,w,.634,1,1)
    plank(x,y,z,w+.123,.068,.142)
  }
  site(6.986,-61.05,-PI*.5,()=>{
    foldedScreen(0,.451,-1.29,4.164,2.512,0xdfc6aa)
    for(const s of [-1,1]) {
      rod(s*2.041,0,-1.289,s*2.041,3.114,-1.289,.073,oak)
      solid(s*2.041,-1.289,.165,.165,3.09)
      chest(s*.961,0,-.536,1.744)
      reedRoll(s*.961,.736,-.536,1.72,s>0?red:blue)
      reedRoll(s*.961,.977,-.536,1.68,s>0?blue:red)
    }
    solid(0,-1.286,4.124,.103,2.966)
    ground(0,.027,.647,4.206,1.796)
  })
  for(const s of [-1,1]) {
    site(s*6.17,-39.042,-s*PI/2,()=>{
      sack(0,0,0,.943)
      sack(-.315,0,.428,.815)
      sack(.339,0,.484,.864)
    })
    site(6.527*s,-49.096,-s*PI*.5,()=>{
      chest(0,0,.14)
      sack(-.862,0,.238)
      produce(.687,0,.417,s>0?2:0,.31)
    })
  }

  // A canopy of woven strips lets alternate bands of sunlight cross the lane.
  for(const z of [-34.3,-53.7]) {
    const roof=(t,u)=>[(t-.5)*20.6,5.526-.893*Math.sin(PI*t)+.087*Math.sin(u*TAU),z+3.61*(u-.5)]
    for(const s of [-1,1]) {
      const x=s*10.28
      for(let j=0;j<2;j++) {
        const depth=z+3.61*(j-.5)
        rod(x,3.412,depth,x,5.723,depth,.066,wood)
        rod(x,5.499,depth,x,5.487,z,.064,oak)
      }
    }
    for(let i=0;i<15;i++)for(let j=0;j<9;j++) {
      const a=i/15,b=(i+1)/15,u=j/9,v=(j+.938)/9
      const tone=[ivory,0xdbad70,0x923c27,0x9c301e,ivory,0xf1b668,ivory,0xce9558,ivory][j]
      quad('canvas',tone,roof(a,v),roof(b,v),roof(b,u),roof(a,u),.264,.295)
    }
    solid(0,z,20.6,3.644,.19,4.61)
  }
  flush('Market arcades')

  // Smouldering workshop chimney. One draw for all billows.
  const smoke=new T.BufferGeometry(),positions=new Float32Array(63)
  smoke.setAttribute('position',new T.BufferAttribute(positions,3))
  const smudge=new T.Points(smoke,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying float opacity;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        float t=clamp((position.y-4.2)/3.9,0.,1.);
        gl_PointSize=clamp(720.*(.36+1.77*t)/max(-p.z,.1),1.,225.);
        opacity=(1.-t)*.162;
      }
    `,
    fragmentShader:`
      varying float opacity;
      void main() {
        float d=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(.317,.226,.183,opacity*(1.-smoothstep(.01,1.,d)));
      }
    `
  }))
  const update=(t,wind,night)=>{
    breeze.value=wind;clock.value=t
    coal.emissiveIntensity=.74+.15*Math.sin(10*t)+.238*night
    for(let i=0;i<positions.length;i+=3) {
      const a=(i*.169+t*.273)%1
      positions[i]=forgeX-1.84+.227*Math.sin(t*1.958+i)*a+wind*a*a*2.173
      positions[i+1]=4.169+a*3.92
      positions[i+2]=forgeZ-.811+.281*Math.cos(t+i)*a
    }
    smoke.attributes.position.needsUpdate=true
  }
  update(0,.51,0)
  group.add(smudge)
  return update
}
