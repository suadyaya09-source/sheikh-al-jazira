// Synthesized plucked strings, frame drum, filtered noise and spatial camp sounds.
export class Sound {
  constructor(prefs){this.settings=prefs;this.next=0;this.note=0;this.crackle=0}
  start(){
    if(this.c){this.c.resume();return}
    const c=this.c=new AudioContext()
    let bus=this.bus=c.createGain();bus.connect(c.destination)
    let buf=this.noise=c.createBuffer(1,c.sampleRate*3,c.sampleRate)
    let a=buf.getChannelData(0)
    for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
    let wind=c.createBufferSource();wind.buffer=buf;wind.loop=true
    this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=370
    this.air=c.createGain();wind.connect(this.filter).connect(this.air).connect(bus);wind.start()
    this.set()
  }
  set(){if(this.c)this.bus.gain.setTargetAtTime(this.settings.volume/100,this.c.currentTime,.03)}
  noiseAt(pitch,duration,v,pan=0){
    if(!this.c)return
    let c=this.c,n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),pos=c.createStereoPanner()
    n.buffer=this.noise;f.type='bandpass';f.frequency.value=pitch;pos.pan.value=pan
    g.gain.setValueAtTime(v,c.currentTime);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+duration)
    n.connect(f).connect(g).connect(pos).connect(this.bus);n.start(0,Math.random());n.stop(c.currentTime+duration)
  }
  tone(hz,duration,vol,delay=0,end=hz){
    if(!this.c)return
    let c=this.c,o=c.createOscillator(),g=c.createGain(),t=c.currentTime+delay
    o.type='triangle';o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(end,t+duration)
    g.gain.setValueAtTime(.00001,t);g.gain.linearRampToValueAtTime(vol,t+.009);g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    o.connect(g).connect(this.bus);o.start(t);o.stop(t+duration)
  }
  play(id){
    if(!this.c)return
    switch(id){
      case 'hit': case 'hurt':case 'land':this.noiseAt(320,.26,.94);this.tone(127,.21,.4,0,40);break
      case 'parry':case 'blocked':this.noiseAt(4300,.18,.6);[740,1293,2416].forEach(f=>this.tone(f,.49,.075));break
      case 'jump':case 'swing':case 'enemySwing':case 'dodge':this.noiseAt(740,.29,.54);break
      case 'step':this.noiseAt(1300,.18,.24);this.noiseAt(170,.17,.36);break
      case 'stone':this.noiseAt(2300,.09,.2);this.tone(207,.1,.092,0,84);break
      case 'hoof':this.tone(155,.13,.27,0,68);this.tone(230,.1,.16,.07,98);this.noiseAt(500,.14,.33);break
      case 'call':this.tone(984,.39,.085,0,1400);this.tone(1340,.38,.068,.28,1020);break
      case 'confirm':this.tone(220,.52,.14);this.tone(330,.67,.1,.09);break
      default:this.tone(194,.19,.17)
    }
  }
  update(p,yaw,weather,combat,fire,film){
    if(!this.c)return
    let t=this.c.currentTime,rain=weather==='rain'
    this.filter.frequency.setTargetAtTime((rain?4200:weather==='dust'?950:410)+110*Math.sin(t*.4),t,.5)
    this.air.gain.setTargetAtTime(rain?.12:weather==='clear'?.043:.21,t,.6)
    if(t>this.crackle){
      this.crackle=t+Math.random()*.19
      let d=Math.hypot(p.x,p.z)
      if(fire&&d<11)this.noiseAt(860+Math.random()*2800,.046+Math.random()*.12,.42/(1+d*.5),Math.sin(yaw-Math.atan2(-p.x,-p.z)))
      if(rain&&Math.random()<.005)this.noiseAt(97,1.8,2)
    }
    if(t>(this.ambient||0)){
      this.ambient=t+1.25+Math.random()*1.5
      if(p.mounted)this.noiseAt(240,.62,.23)
      if(p.speed>1)this.noiseAt(2320,.28,.045)
      if(p.z< -30&&p.z> -68&&Math.abs(p.x)<14){
        this.tone(716,.23,.021);this.tone(938,.48,.024,.16)
        this.noiseAt(390,1.8,.061,Math.sin(t))
      }else if(Math.hypot(p.x+7.7,p.z+21.9)<9){
        this.tone(553,.42,.039);this.tone(1011,.35,.032)
      }else if(!film&&Math.random()<.27){
        this.tone(1120,.37,.023,0,1600);this.tone(1400,.25,.017,.4,960)
      }
    }
    if(t<this.next)return
    let melody=[0,7,12,13,12,7,8,7,5,4,5,7,4,1,0,-5,0,12,7,8,5,7,5,4,1,0,4,1,0,-5,0,7]
    let i=this.note++%melody.length,hz=146.83*2**(melody[i]/12),v=this.settings.music/100
    if(!combat&&i===0&&this.note>1){this.next=t+8;return}
    this.next=t+(combat?.22:film?.53:.37)*(i%4===0?2:1)
    this.tone(hz,1.5,v*.127);this.tone(hz*2.002,.63,v*.056);this.tone(hz*3,.23,v*.027)
    if(i%4===0)this.tone(73.415,2.3,v*.17)
    if(combat)this.tone(110,.28,v*.38,0,40)
  }
}
