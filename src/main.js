import './style.css'
import {world,distance} from './world.js'
import {sin,cos,PI,clamp,hypot,height} from './land.js'
import {angleDiff} from './sim-navigation.js'
import {fresh,goal,names,chapters,locations,command,trade,decide} from './story.js'
import {startValley,inspectValley,hearSaqr,valley} from './valley.js'
import {prefs,setPrefs,save,load,bindings,portable} from './store.js'
import {Sound} from './sound.js'
import {view,$,hint,clock} from './ui.js'

const o=prefs(),sound=new Sound(o)
const g={s:fresh(),o,sound,mode:'loading',home:true,choices:[],dirty:true,back:'menu',draw:0,enemy:null}
const canvas=$('world'),ui=$('ui'),keys=new Set(),pulses=new Set()
const t=(ar,en)=>o.lang?en:ar,n=k=>names[k][o.lang]
const coords=id=>id==='horse'?g.h:{x:locations[id][0],z:locations[id][1]}
const dist=id=>distance(g.p,coords(id))
let p,h,sim,screen,toastTime,saveIn=16,session=false
function notify(ar,en){
  $('toast').textContent=t(ar,en)
  $('toast').classList.add('show')
  clearTimeout(toastTime);toastTime=setTimeout(()=>$('toast').classList.remove('show'),3100)
}
function resetInput(){keys.clear();pulses.clear()}
function show(mode){
  if(mode!=='play'&&mode!=='photo'&&document.pointerLockElement)document.exitPointerLock()
  if(mode==='menu'){g.home=true;session=false;g.enemy=null}
  g.dirty=true;g.mode=mode
  g.nearCouncil=dist('council')<=4.65
  $('hud').hidden=mode!=='play'
  document.body.dataset.mode=mode
  ui.innerHTML=view(g)
  resetInput()
  if(mode==='play')hud()
}
function commit(slot='auto'){
  if(!session)return
  let {s}=g
  Object.assign(s,{at:[p.x,p.z,p.yaw],horse:[h.x,h.z,h.yaw],mounted:p.mounted,hp:p.hp,stamina:p.stamina,horseStamina:p.horseStamina})
  let ok=save(slot,s)
  if(!ok)notify('تعذّر الحفظ في هذا المتصفّح','Could not save in this browser')
  return ok
}
function checkpoint(){
  commit('checkpoint');commit()
}
function restore(s){
  g.s=s;g.home=false;session=true;g.enemy=g.marker=g.transition=null;g.aim=g.calling=false;g.draw=0;g.choices=[];saveIn=16
  sim.setMounted(false);sim.teleport(...s.at)
  Object.assign(p,{yaw:s.at[2],hp:Math.max(s.hp,1),stamina:s.stamina,horseStamina:s.horseStamina})
  Object.assign(h,sim.safeSpot(s.horse[0],s.horse[1],.69),{yaw:s.horse[2],speed:0})
  if(s.mounted&&sim.setMounted(true))Object.assign(h,{x:p.x,y:p.y,z:p.z,yaw:p.yaw})
  g.face(p.yaw)
}
function film(seq,replay=false){
  g.seq=seq;g.index=0;g.elapsed=0;g.replay=replay
  g.shots=seq==='salem'?valley.shots:seq==='saqr'?valley.report:seq==='intro'?chapters[0].shots:seq==='muster'?chapters[1].shots:chapters[1].report
  g.line=g.shots[0];show('film')
}
function nextShot(skip=false){
  g.elapsed=0
  if(!skip&&++g.index<g.shots.length){g.line=g.shots[g.index];show('film');return}
  if(g.replay){show('journal');return}
  if(g.seq==='saqr'){
    hearSaqr(g.s);checkpoint();show('result');return
  }
  if(g.seq==='salem'){
    checkpoint();show('play');notify('اسلك طريق السوق إلى البوابة الشمالية ثم اتجه شرقًا','Ride through the market, leave by the north gate, then turn east');return
  }
  if(g.seq==='report'){g.s.stage='decision';g.s.hour=4+1/6}
  checkpoint()
  if(g.seq==='muster'){
    show('play')
    notify('تفقّد بئر القرية خلف البوابة الشمالية','Inspect the well beyond the north gate')
  }else council()
}
function council(){
  if(dist('council')>4.65){g.marker='council';show('play');notify('عُد إلى المجلس','Return to the council');return}
  if(p.mounted&&!mount())return
  if(g.s.stage==='free'){show('rest');return}
  if(g.s.stage==='trail'){show('tribe');return}
  if(g.s.stage==='well'){show('tribe');return}
  sim.teleport(0,1.7);p.yaw=PI;g.face(PI);g.marker=null
  if(g.s.stage==='saqr'){film('saqr');return}
  if(g.s.stage==='report'){film('report');return}
  g.choices=[];show('council')
}
function talk(id,lines){
  g.speaker=id
  let shot=chapters[0].shots.find(c=>c[0]===id)
  g.dialogue=lines||shot?.slice(2)||names[id]
  show('talk')
}
function choose(k){
  let s=g.s
  if(s.chapter===1&&k!=='plan2'){
    g.choices=g.choices.filter(q=>q!=='plan2')
    if(g.choices.includes(k))g.choices=g.choices.filter(q=>q!==k)
    else g.choices.push(k)
  }else g.choices=[k]
  show('council')
}
function order(text){
  let id=command(text)
  if(id==='market'){g.marker='merchant';show('play');return}
  if(id==='guard'){talk('guard',g.s.chapter?['الحرس عند البئر والبوّابة الشمالية.','The guards hold the well and north gate.']:['ننتظر أمرك يا شيخ سعود.','We await your orders, Sheikh Saud.']);return}
  if(id==='improve'){show('tribe');notify('اختر ريّ المزارع لتطوير موارد القبيلة','Choose irrigation to improve tribal resources');return}
  if(id==='treasury'){show('tribe');return}
  if(id==='council'){council();return}
  if(['mohammed','ibrahim'].includes(id)){talk(id);return}
  if(['mobilize','alliance'].includes(id)){act(id);return}
  if(g.s.chapter&&id==='plan')id='plan2'
  if(['order','decision'].includes(g.s.stage)&&chapters[g.s.chapter].choices.some(c=>c[0]===id)){choose(id);return}
  notify('الأمر غير متاح. جرّب «اعرض حالة الخزينة»','Order unavailable. Try “Show treasury”')
}
function mount(){
  if(!p.grounded||g.transition)return false
  let from={time:performance.now(),x:p.x,z:p.z}
  if(p.mounted){
    if(p.speed>4.3){notify('خفّف سرعة الفرس أولًا','Slow to a walk first');return false}
    Object.assign(h,{x:p.x,y:p.y,z:p.z,yaw:p.yaw,speed:0})
    let side=sim.safeSpot(p.x+1.05*cos(p.yaw),p.z-1.05*sin(p.yaw),.38)
    if(distance(side,h)<.79)side=sim.safeSpot(p.x-1.05*cos(p.yaw),p.z+1.05*sin(p.yaw),.38)
    if(distance(side,h)<.79||distance(side,h)>1.8){notify('ابحث عن مكان أوسع','Find room to dismount');return false}
    sim.setMounted(false);sim.teleport(side.x,side.z)
  }else{
    if(distance(p,h)>2.9){callHorse();return false}
    sim.teleport(h.x,h.z)
    if(!sim.setMounted(true)){sim.teleport(from.x,from.z);notify('نادِ الفرس إلى مكان أوسع','Call your horse into the open');return false}
    p.yaw=h.yaw;g.face(p.yaw);g.calling=false;g.marker=null
  }
  g.transition=from;sound.play('hoof');return true
}
function callHorse(){
  if(p.mounted)return
  sound.play('call');g.calling=true;g.marker='horse'
  notify('ناديت فرسك','You called your horse')
}
function nearby(){
  let a=[]
  for(let [id,r] of [['well',3.95],['merchant',2.6],['rival',3.7],['ibrahim',2.15],['mohammed',2.15],['council',4.65],['oasis',4.5],['wadi',6.5],['smith',2.5],['farmer',2.8]]){
    if(id==='mohammed'&&g.s.orders[0]==='envoy')continue
    let d=dist(id)
    if(d<r)a.push([id,d])
  }
  return a.sort((a,b)=>a[1]-b[1])[0]?.[0]
}
function interact(){
  if(g.enemy)return
  let k=nearby()
  if(k==='council')council()
  else if(k==='smith')talk(k,['تجد السرج المطرّز عند تاجر السوق وراء البوابة.','The trader beyond the gate sells embroidered saddles.'])
  else if(k==='farmer')show('farm')
  else if(k==='ibrahim'||k==='mohammed')talk(k)
  else if(k==='merchant')show('shop')
  else if(k==='well'){
    if(g.s.stage==='well'){
      g.s.stage='report';g.s.hour=4;g.marker=null;checkpoint()
      talk('guard',['الحرس في مواقعهم. عُد إلى المجلس، فقد اقترب موعد رجوع الكشّاف.','The guard is in place. Return to the council. The scout is due back soon.'])
    }else{
      p.hp=Math.min(100,p.hp+25);p.stamina=100;p.horseStamina=100
      notify('شربت من البئر واستعدت نشاطك','You drank at the well and recovered')
    }
  }else if(k==='rival'){
    g.enemy={x:13,y:0,z:-10,yaw:Math.atan2(p.x-13,p.z+10),hp:80,damage:9,pace:1.75}
    g.aim=true;g.marker=null;g.draw=2
    p.yaw=Math.atan2(13-p.x,-10-p.z)
    notify('مبارزة تدريبية • غادر الحلبة لإنهائها','Sparring • Leave the ring to stop')
  }else if(k==='wadi'&&inspectValley(g.s)){
    g.marker=null;checkpoint();talk('wadi',valley.message)
  }else if(k==='oasis'||k==='wadi'){
    if(k==='oasis')p.hp=p.stamina=p.horseStamina=100
    talk(k,k==='oasis'?['استراح الفرسان في ظلّ النخيل وشربت الخيل.','The riders rest under the palms and water their horses.']:['آثار خيل كثيرة متجهة إلى الشرق.','Many hoofprints lead east.'])
  }else if(distance(p,h)<2.9&&!p.mounted)mount()
  else if(dist('council')<5)council()
  else{g.marker=goal(g.s)[0]||'council';notify('اتّبع العلامة الذهبية','Follow the gold marker')}
}
function act(id){
  if(!id)return
  let {s,mode}=g
  if(['options','saves','controls','confirm'].includes(id))g.back=g.home?'menu':'pause'
  if(id==='lang'){o.lang=1-o.lang;setPrefs(o);show(mode);return}
  if(id==='fullscreen'){
    const task=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
    task.catch(()=>notify('تعذّر ملء الشاشة','Full screen is unavailable'));return
  }
  if(id==='new'&&load('auto')){act('confirm');return}
  if(id==='new'||id==='begin'){restore(fresh());checkpoint();film('intro');return}
  if(id==='skip'||id==='next'){nextShot(id==='skip');return}
  if(id==='continue'||id.startsWith('load-')){
    let v=load(id==='continue'?'auto':id.slice(5))
    if(v){restore(v.state);show('play')}
    else notify('لم نجد حفظًا صالحًا','No valid save found')
    return
  }
  if(id==='menu'&&!g.home)commit()
  if(id==='valley'){
    if(startValley(s)){
      g.marker=null;sim.teleport(0,1.7);p.yaw=PI;g.face(PI);checkpoint();commit('act3');film('salem')
    }
    return
  }
  if(id==='export'){
    if(session&&!g.enemy)commit()
    const slot=load('auto')||load('manual')
    if(slot){
      const data=URL.createObjectURL(new Blob([JSON.stringify(slot.state)],{type:'application/json'}))
      let link=document.createElement('a');link.download='sheikh-save.json';link.href=data;link.click()
      setTimeout(()=>URL.revokeObjectURL(data),2000)
    }
    return
  }
  if(id==='import'){
    const input=document.createElement('input');input.type='file';input.accept='.json'
    input.onchange=async()=>{
      const f=input.files[0],game=f&&f.size<16385&&portable(await f.text())
      if(!game){notify('ملف الحفظ غير صالح','Invalid save file');return}
      if(save('import',game)){show('saves');notify('أُضيف الحفظ المستورد','Imported save added')}
    };input.click();return
  }
  if(id==='farm-invest'||id==='recruit'){
    const farm=id==='farm-invest',cost=farm?350:250
    if(s.silver<cost||(farm?(s.farms||0)>=3:(s.recruits||0)>=50)||s.stage!=='free'&&!farm){
      notify('لا يمكن تنفيذ الطلب حاليًا','Order unavailable');return
    }
    s.silver-=cost
    if(farm){s.farms=(s.farms||0)+1;s.food+=5}
    else{s.recruits=(s.recruits||0)+5;s.riders+=5;s.allocation[3]+=5}
    s.leadership+=1;commit();show(mode);sound.play('confirm');return
  }
  if(id==='save'){
    if(g.enemy){notify('أكمل التدريب قبل الحفظ','Finish training before saving');return}
    if(commit('manual'))notify('حُفظت الرحلة','Journey saved')
    show('saves');return
  }
  if(id.startsWith('bind-')){g.listen=id.slice(5);show('controls');return}
  if(id==='reset'){g.listen=null;o.bindings={...bindings};setPrefs(o);show('controls');return}
  if(id.startsWith('replay-')){film(id.slice(7),true);return}
  if(id==='council'){council();return}
  if(id.startsWith('choose-')){choose(id.slice(7));return}
  if(id==='issue'){
    if(!decide(s,g.choices)){notify('اختر أمرك أولًا','Choose your order first');return}
    g.choices=[];sound.play('confirm');checkpoint()
    if(s.stage==='well'){commit('act2');film('muster')}
    else show('result')
    return
  }
  if(id==='call'){show('play');callHorse();return}
  if(id==='clear'){g.marker=null;show('play');return}
  if(['food','buytack','camel','alliance','mobilize'].includes(id)){
    let ok=trade(s,id==='buytack'?'tack':id)
    if(ok){commit();notify('تمّ تسجيل الأمر','Order recorded')}
    else notify('لا يمكن تنفيذ هذا الأمر الآن','Order unavailable')
    show(id==='alliance'||id==='mobilize'?'tribe':'shop');return
  }
  if(id==='eat'){if(s.food>0){s.food--;p.hp=Math.min(100,p.hp+36);p.stamina=100;commit()}show(mode);return}
  if(id==='tack'){s.tack=1-s.tack;commit();show(mode);return}
  if(['night','dawn','day','sunset'].includes(id)){
    s.hour={night:22,dawn:6.32,day:12,sunset:17.52}[id];s.weather='clear'
    p.hp=p.stamina=p.horseStamina=100;commit();show('play');return
  }
  show(id)
}
function rebind(code){
  const k=g.listen;g.listen=null
  if(/^(Key[A-Z]|Space|ShiftLeft|AltLeft|ControlLeft|Mouse[012]|Digit[0-9])$/.test(code)){
    let other=Object.keys(o.bindings).find(v=>o.bindings[v]===code)
    if(other)o.bindings[other]=o.bindings[k]
    o.bindings[k]=code;setPrefs(o)
  }
  show('controls')
}
function button(code){
  if(g.listen){rebind(code);return}
  let mode=g.mode
  if(mode==='film'){
    if(code==='Escape'||code==='Space'||code==='Enter')nextShot(code==='Escape')
    return
  }
  if(code==='Escape'){
    if(mode==='play')show('pause')
    else if(mode!=='menu')show(['options','saves','controls','confirm'].includes(mode)?g.back:'play')
    return
  }
  let k=Object.keys(o.bindings).find(v=>o.bindings[v]===code)
  if(!k)return
  if(mode===k){show('play');return}
  if(mode!=='play')return
  if(['map','journal','inventory','tribe','photo'].includes(k)){show(k);return}
  if(k==='interact')interact()
  if(k==='mount')mount()
  if(k==='call')callHorse()
  if(k==='lock')g.aim=!!g.enemy&&!g.aim
  if(['jump','attack','heavy','dodge'].includes(k))pulses.add(k)
}
function controls(){
  ui.addEventListener('click',e=>{
    if(g.listen)return
    let pin=e.target.closest('[data-place]')?.dataset.place
    if(pin){g.marker=pin;show('play');return}
    let id=e.target.closest('[data-action]')?.dataset.action
    if(!id)return
    sound.start();sound.play('tap');act(id)
  })
  ui.addEventListener('submit',e=>{e.preventDefault();order(new FormData(e.target).get('order'))})
  ui.addEventListener('input',e=>{
    let el=e.target,k=el.dataset.setting
    if(!k)return
    o[k]=el.type==='checkbox'?el.checked:+el.value
    g.dirty=true;sound.set();setPrefs(o)
    if(k==='preset')g.resize()
    if(k==='large')document.documentElement.classList.toggle('large',o.large)
  })
  addEventListener('keydown',e=>{
    if(e.target.matches('input,select')&&e.code!=='Escape')return
    if(e.metaKey||e.altKey&&e.code!=='AltLeft'||e.code==='F5'||e.code==='F12')return
    if(e.code==='Space'&&e.target.tagName==='BUTTON'&&g.mode!=='film')return
    if(e.code==='Tab'||e.code==='Enter'&&e.target.tagName==='BUTTON')return
    e.preventDefault()
    if(!e.repeat){keys.add(e.code);button(e.code)}
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  addEventListener('contextmenu',e=>e.preventDefault())
  addEventListener('mousedown',e=>{
    let code='Mouse'+e.button
    if(g.listen){e.preventDefault();rebind(code);return}
    if(!['play','photo'].includes(g.mode)||e.target!==canvas)return
    sound.start()
    if(!document.pointerLockElement)canvas.requestPointerLock?.()?.catch?.(()=>{})
    keys.add(code);button(code)
  })
  addEventListener('mouseup',e=>keys.delete('Mouse'+e.button))
  addEventListener('mousemove',e=>{
    if((document.pointerLockElement||e.buttons&&e.target===canvas)&&['play','photo'].includes(g.mode))g.orbit(e.movementX,e.movementY)
  })
  let locked=false
  document.addEventListener('pointerlockchange',()=>{
    if(locked&&!document.pointerLockElement&&['play','photo'].includes(g.mode))show('pause')
    locked=!!document.pointerLockElement
  })
  canvas.addEventListener('wheel',e=>g.zoom(e.deltaY),{passive:true})
  addEventListener('blur',()=>{resetInput();if(g.mode==='play')show('pause')})
  addEventListener('pagehide',()=>{if(session&&g.mode!=='film'&&!g.enemy)commit()})
}
let padButtons=[]
function readPad(dt){
  const pad=navigator.getGamepads?.()[0]
  if(!pad)return {}
  let pressed=pad.buttons.map(v=>v.pressed)
  if(pressed[9]&&!padButtons[9])button('Escape')
  if(pressed[3]&&!padButtons[3])button(o.bindings.interact)
  if(pressed[1]&&!padButtons[1])button(o.bindings.mount)
  let axis=i=>Math.abs(pad.axes[i])>.17?pad.axes[i]:0
  if(axis(2)||axis(3))g.orbit(axis(2)*dt*963,axis(3)*dt*820)
  padButtons=pressed
  return {right:axis(0),forward:-axis(1),attack:pressed[2],jump:pressed[0],sprint:pressed[10],block:pressed[6],heavy:pressed[7],dodge:pressed[4]}
}
function tick(dt){
  const {s}=g
  let pad=readPad(dt)
  let key=k=>keys.has(o.bindings[k])||pulses.has(k)?1:+(pad[k]||0)
  let x=key('right')-key('left'),z=key('forward')-key('back')
  if(g.transition)x=z=0
  const a=g.heading()
  let controls={x:z*sin(a)-x*cos(a),z:z*cos(a)+x*sin(a),power:Math.min(1.46,1+s.sword*.03+(s.flags.includes('mobilize')?.07:0)),endurance:Math.max(.63,1-s.riding*.01)}
  for(let k of ['sprint','crouch','walk','jump','attack','block','heavy','dodge'])controls[k]=key(k)
  if(s.weather==='dust')controls.sprint=false
  const events=sim.step(dt,controls,g.enemy?[g.enemy]:[])
  pulses.clear()
  for(let e of events){
    sound.play(e)
    if(e==='hit'||e==='hurt')g.jolt()
    if(e==='swing')g.draw=2
  }
  g.draw=Math.max(0,g.draw-dt)
  if(g.enemy){
    let win=g.enemy.hp<=0
    if(win)g.enemy.defeat=(g.enemy.defeat||0)+dt*1.5
    if(g.enemy.defeat>=1||p.hp<=0||dist('rival')>7.5){
      if(win){s.sword++;s.prestige=Math.min(100,s.prestige+1);notify('أحسنت! ازدادت مهارتك في المبارزة','Bout won • Swordsmanship improved')}
      else notify('انتهت المبارزة. يمكنك المحاولة مجددًا','Bout ended. You can try again.')
      g.enemy=null;g.aim=false;p.hp=Math.max(70,p.hp);commit()
    }
  }
  if(g.calling&&!p.mounted){
    let d=distance(p,h)
    if(d>1.76)sim.navigate(h,p.x,p.z,Math.min(8,d*1.34),dt)
    else {g.calling=false;h.speed=0;g.marker=null;notify('وصلت فرسك','Your horse is here')}
  }
  if(p.mounted)s.riding+=p.speed*dt/75
  s.age+=dt
  s.hour=(s.hour+dt*(s.stage==='free'?.029:.0018))%24
  const epoch=Math.floor(s.age/98)
  if(s.farms&&Math.floor(s.age/60)!==Math.floor((s.age-dt)/60))s.food+=s.farms
  if(epoch!==Math.floor((s.age-dt)/98))s.weather=['clear','wind','dust','clear','rain','clear'][epoch%6]
  saveIn-=dt
  if(saveIn<=0&&!g.enemy){commit();saveIn=19}
}
let prevHUD=''
function hud(){
  let s=g.s,k=nearby(),nearHorse=distance(p,h)<2.9
  let [place,ar,en]=goal(s),id=g.marker||place
  let mark=id?coords(id):null,heading=g.heading()
  let text=[s.stage,s.chapter,o.lang,k,nearHorse,p.mounted,clock(s.hour),g.enemy?.hp,g.marker].join(':')
  if(text!==prevHUD){
    prevHUD=text
    $('objective').innerHTML=`<b>${chapters[s.chapter].title[o.lang]}</b>${g.marker?n(id):t(ar,en)}`
    $('hero').textContent=(p.mounted?n('horse'):t('الشيخ سعود','Sheikh Saud'))+'  ◇  '+clock(s.hour)
    $('prompt').innerHTML=g.enemy?`<b>${n('rival')}　${Math.ceil(g.enemy.hp)} / 80</b>`:
      (nearHorse&&!p.mounted?hint(o,'mount',t('اركب','Mount'))+'　':'')+(k?hint(o,'interact',n(k)):'')
    $('hints').innerHTML=(g.enemy?[['attack','ضربة','Strike'],['heavy','ثقيلة','Heavy'],['block','صدّ','Block'],['dodge','مراوغة','Dodge']]:
      [[p.mounted?'mount':'call',p.mounted?'نزول':'نداء الفرس',p.mounted?'Dismount':'Call horse'],['map','الخريطة','Map'],['journal','السجلّ','Journal'],['Esc','القائمة','Pause']]).map(v=>hint(o,v[0],v[o.lang+1])).join('')
  }
  $('hp').value=p.hp;$('st').value=p.mounted?p.horseStamina:p.stamina
  let compass=$('scale')
  if(!compass.children.length)compass.innerHTML=['N','·','E','·','S','·','W','·'].map(v=>'<i>'+v+'</i>').join('')
  for(let i=0;i<8;i++)compass.children[i].style.left=50-angleDiff(heading,PI-i*PI/4)*47+'%'
  let target=$('target')
  if(mark&&distance(p,mark)>4){
    let dx=angleDiff(heading,Math.atan2(mark.x-p.x,mark.z-p.z))
    target.style.left=clamp(50-dx*19,8,92)+'%'
    target.innerHTML='<i>◈</i>'+Math.round(distance(p,mark))+t(' م',' m')
  }else target.innerHTML=''
}
async function run(){
  screen=await world(g,canvas);p=g.p;h=g.h;sim=g.sim
  controls();show('menu')
  let last=performance.now(),acc=0,hudTime=0
  const stats={draws:0,triangles:0,frames:0}
  function frame(ms){
    let dt=clamp((ms-last)/1000,0,.14);last=ms
    if(g.mode==='film'){
      g.elapsed+=dt
      if(g.elapsed>=g.line[1])nextShot()
    }
    if(g.mode==='play'){
      acc+=dt
      while(acc>=1/60&&g.mode==='play'){tick(1/60);acc-=1/60}
      hudTime+=dt
      if(hudTime>.062){hudTime=0;hud()}
    }
    screen.render(dt)
    stats.draws=screen.renderer.info.render.calls;stats.triangles=screen.renderer.info.render.triangles;stats.frames++
    requestAnimationFrame(frame)
  }
  if(new URLSearchParams(location.search).has('metrics')){
    window.readScene=()=>({mode:g.mode,stage:g.s.stage,chapter:g.s.chapter,player:{...p},horse:{...h},enemy:g.enemy?{hp:g.enemy.hp}:null,hour:g.s.hour,weather:g.s.weather,stats:{...stats},memory:{...screen.renderer.info.memory}})
  }
  frame(last)
}
run().catch(e=>{
  console.error(e)
  ui.innerHTML='<div class="loading"><h2>تعذّر تشغيل اللعبة</h2><p>WebGL 2 · Use current Chrome or Edge with graphics acceleration enabled.</p><button>Retry</button></div>'
  ui.querySelector('button').onclick=()=>location.reload()
})
