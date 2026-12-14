import test from 'node:test'
import assert from 'node:assert/strict'
import {chapters,names,locations,fresh,goal,decide,command,trade} from '../src/story.js'
import {bindings,prefs,setPrefs,migrate,save,load} from '../src/store.js'

function memory() {
  const data=new Map()
  return {data,setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null}
}
function settings(fn) {
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  const storage=memory()
  Object.defineProperty(globalThis,'localStorage',{value:storage,configurable:true})
  try { fn(storage) }
  finally {
    if (old) Object.defineProperty(globalThis,'localStorage',old)
    else delete globalThis.localStorage
  }
}
function chapterTwo() {
  const s=fresh()
  assert.ok(decide(s,['plan']))
  s.stage='decision'
  return s
}

test('canonical opening state and independent new games',()=>{
  const a=fresh(),b=fresh()
  assert.deepEqual([a.riders,a.camels,a.silver,a.hour],[350,1200,8000,2])
  assert.ok(a.prestige>75)
  assert.equal(a.allocation.reduce((x,y)=>x+y),a.riders)
  assert.deepEqual(a,b)
  for (const k of Object.keys(a)) if (Array.isArray(a[k])) assert.notEqual(a[k],b[k])
})
for (const [i,chapter] of chapters.entries()) {
  test('chapter '+i+' bilingual dialogue, timed shots and unique choices',()=>{
    assert.equal(new Set(chapter.choices.map(c=>c[0])).size,chapter.choices.length)
    for (const [speaker,duration,ar,en] of [...chapter.shots,...(chapter.report??[])]) {
      assert.ok(names[speaker]?.length===2)
      assert.ok(duration>0 && duration<60)
      assert.match(ar,/\p{Script=Arabic}/u)
      assert.match(en,/[a-z]/i)
    }
    for (const [key,ar,en,note,description] of chapter.choices) {
      assert.match(key,/^[a-z0-9]+$/)
      assert.match(ar+note,/\p{Script=Arabic}/u)
      assert.match(en+description,/[a-z]/i)
    }
  })
}
for (const [stage,target] of Object.entries({
  order:'council',well:'well',report:'council',decision:'council',free:null
})) test('objective '+stage,()=>{
  const [id,ar,en]=goal({...fresh(),stage})
  assert.equal(id,target)
  if (id) assert.ok(locations[id]?.every(Number.isFinite))
  assert.match(ar,/\p{Script=Arabic}/u)
  assert.match(en,/[a-z]/i)
})

for (const [key,distribution] of Object.entries({
  strike:[300,0,0,50],scout:[0,5,0,345],envoy:[0,1,0,349],ambush:[200,0,0,150],plan:[80,10,100,160]
})) test('opening choice '+key+' accounts for all riders and persists',()=>{
  const s=fresh()
  assert.ok(decide(s,[key]))
  assert.deepEqual(s.allocation,distribution)
  assert.equal(s.allocation.reduce((x,y)=>x+y),s.riders)
  assert.ok(s.leadership>0 && s.prestige>85)
  assert.equal(s.mohammed>50,['scout','envoy','plan'].includes(key))
  assert.equal(s.ibrahim>50,['strike','ambush','plan'].includes(key))
  assert.deepEqual(s.orders,[key])
  assert.equal(s.chapter,key==='plan'?1:0)
  assert.equal(s.stage,key==='plan'?'well':'free')
  assert.deepEqual(migrate(structuredClone(s)),s)
  const before=structuredClone(s)
  assert.equal(decide(s,[key]),false)
  assert.deepEqual(s,before)
})

const secondary=['question','watch','east','peace']
for (let mask=1;mask<16;mask++) {
  const selection=secondary.filter((_,i)=>mask&(1<<i))
  test('second council combination '+selection.join('+'),()=>{
    const s=chapterTwo()
    assert.ok(decide(s,selection))
    assert.equal(s.orders[1],selection.join('+'))
    assert.equal(s.stage,'free')
    assert.equal(s.allocation.reduce((x,y)=>x+y),s.riders)
    assert.equal(s.allocation[2],selection.includes('east')?150:100)
    assert.ok(s.hour>4)
    assert.deepEqual(migrate(structuredClone(s)),s)
    const store=memory()
    assert.ok(save('manual',s,store))
    assert.deepEqual(load('manual',store).state,s)
  })
}
test('canonical second order changes relationships and completes the available story',()=>{
  const s=chapterTwo(),before=structuredClone(s)
  assert.ok(decide(s,['plan2']))
  assert.equal(s.stage,'free')
  assert.equal(goal(s)[0],null)
  assert.ok(s.mohammed>before.mohammed)
  assert.ok(s.diplomacy>before.diplomacy)
})
for (const [chapter,orders] of [[0,[]],[0,['strike','envoy']],[0,['plan2']],[1,['plan']],
    [1,['question','plan2']],[1,['east','unknown']],[0,['__proto__']],[1,['constructor']]])
 test('invalid order is atomic '+chapter+' '+orders.join('+'),()=>{
   const s=chapter?chapterTwo():fresh(),snapshot=structuredClone(s)
   assert.equal(decide(s,orders),false)
   assert.deepEqual(s,snapshot)
 })
test('duplicate orders collapse into one deployment',()=>{
  const s=chapterTwo()
  assert.ok(decide(s,['east','east']))
  assert.equal(s.orders[1],'east')
  assert.deepEqual(s.allocation,[80,10,150,110])
})

const requests={
  envoy:['أرسل رسولًا للتفاوض.','أرسِلْ رَسُولاً','SEND an Envoy'],
  council:['اجمع مجلس القبيلة.','اجْمَعْ مَجْلِسَ القبيلة','summon the council'],
  mohammed:['أريد مقابلة عمي محمد.','العم محمّد','Meet Mohammed'],
  ibrahim:['العم إبراهيم','مقابلة عَمّي إِبْرَاهِيم','Ibrahim'],
  mobilize:['جهّز الفرسان.','جَهِّــز الفرسان','prepare the riders'],
  treasury:['اعرض حالة الخزينة.','كم عندنا من الفضّة؟',' SHOW TREASURY '],
  alliance:['ابحث عن حلفاء جدد.','تحالف','find allies'],
  plan:['خطة سعود','خطة شاملة',"Saud's plan"],
  plan2:['أرسل صقراً','صقر','Saqr'],
  east:['راقب الشرق','الشرق','send riders east'],
  question:['استجواب الرجل','استنطق الرجل','Question him'],
  watch:['راقب','مراقبة','keep watch'],
  peace:['أرسل رسولًا للسبعين','السبعين','approach the seventy'],
  scout:['أرسل الكشّاف','أرسِل العيون','send scouts'],
  ambush:['كمين','الكمين','ambush'],
  strike:['الهجوم','اهجم','attack']
}
for (const [key,forms] of Object.entries(requests))
 for (const text of forms)
  test('offline command '+text,()=>assert.equal(command(text),key))

for (const text of [null,undefined,NaN,4,[],{},'', '  ','طقس اليوم','أين القافلة؟',
    'لا ترسل رسولاً','لَيْسَ الهجوم','never attack',"don't send an envoy",'attack'.repeat(40)])
 test('unrecognised or refused command '+JSON.stringify(text)+' '+typeof text,()=>{
   assert.equal(command(text),null)
 })

for (const [id,cost] of Object.entries({food:25,tack:180,alliance:200,mobilize:100})) {
  for (const margin of [-1,0,1,260]) test('transaction '+id+' margin '+margin,()=>{
    const s=fresh()
    s.silver=cost+margin
    const old=structuredClone(s)
    assert.equal(trade(s,id),margin>=0)
    if (margin<0) return assert.deepEqual(s,old)
    assert.equal(s.silver,margin)
    if (id==='food') assert.equal(s.food,old.food+1)
    else {
      if (id==='tack') assert.ok(s.tack===1 && s.owned)
      else assert.ok(s.flags.includes(id) && s.prestige>old.prestige)
      s.silver=1000
      const before=structuredClone(s)
      assert.equal(trade(s,id),false)
      assert.deepEqual(s,before)
    }
  })
}
test('sales stop when the last camel is gone',()=>{
  const s=fresh()
  s.camels=1
  assert.ok(trade(s,'camel'))
  assert.equal(s.silver,8070)
  assert.equal(s.camels,0)
  assert.equal(trade(s,'camel'),false)
  assert.equal(s.silver,8070)
})
for (const id of ['horse','free','constructor','__proto__',null,2])
 test('invalid trade '+id,()=>{
   const s=fresh()
   assert.equal(trade(s,id),false)
   assert.deepEqual(s,fresh())
 })

test('legacy save fills missing v2 fields',()=>{
  const s=migrate({version:1,silver:4000})
  assert.deepEqual(s,{...fresh(),silver:4000})
})
for (const [key,values] of Object.entries({
  version:[-1,0,3,'2'],chapter:[2,null,'0'],stage:['bad',''],weather:['snow',true],
  hp:[101,-1,NaN],stamina:[101,-1],horseStamina:[101,-1],hour:[24,-1],tack:[-1,2],
  allocation:[[0,0,0],[-1,0,1,350],[.5,.5,0,349],[0,0,0,349]],
  orders:[['unknown'],['plan','strike'],['plan','east','watch'],[null]],
  flags:[['unlimited']],at:[[1,2],[202,0,0],[0,0,NaN]],
  horse:[[0,-202,0],[null,0,0]],silver:[-1,'8000',Infinity],mounted:[1,'true'],owned:[0]
})) for (const value of values)
 test('reject corrupt save field '+key+' = '+JSON.stringify(value)+' '+typeof value,()=>{
   const s={...fresh(),[key]:value}
   assert.equal(migrate(s),null)
   assert.equal(save('manual',s,memory()),false)
 })
for (const key of Object.keys(fresh()))
 test('reject missing save field '+key,()=>{
   const s=fresh()
   delete s[key]
   assert.equal(migrate(s),null)
 })

test('autosave and manual slots remain independent',()=>{
  const s=fresh(),storage=memory()
  assert.ok(save('manual',s,storage))
  trade(s,'food')
  assert.ok(save('auto',s,storage))
  assert.deepEqual(load('manual',storage).state,fresh())
  assert.deepEqual(load('auto',storage).state,s)
  assert.ok(Number.isFinite(load('auto',storage).stamp))
  assert.equal(load('absent',storage),null)
})
for (const fault of ['truncation','tamper','timestamp','checksum','missing']) {
  test('restore previous verified slot after '+fault,()=>{
    const storage=memory(),s=fresh()
    assert.ok(save('manual',s,storage))
    const key=[...storage.data.keys()][0]
    trade(s,'food')
    assert.ok(save('manual',s,storage))
    const raw=storage.getItem(key),obj=JSON.parse(raw)
    const broken={truncation:raw.slice(0,40),tamper:raw.replace('7975','9999'),
      timestamp:JSON.stringify({...obj,stamp:null}),checksum:JSON.stringify({...obj,hash:-1}),missing:null}
    storage.setItem(key,broken[fault])
    assert.deepEqual(load('manual',storage).state,fresh())
    assert.ok(save('manual',s,storage))
    storage.setItem(key,'bad')
    assert.deepEqual(load('manual',storage).state,fresh())
  })
}
test('failed save does not overwrite verified data',()=>{
  const storage=memory()
  assert.ok(save('manual',fresh(),storage))
  storage.setItem=()=>{throw new Error('quota')}
  assert.equal(save('manual',chapterTwo(),storage),false)
  assert.deepEqual(load('manual',storage).state,fresh())
  storage.getItem=()=>{throw new Error('disabled')}
  assert.equal(load('manual',storage),null)
})
test('keyboard and mouse defaults do not conflict',()=>{
  const values=Object.values(bindings)
  assert.equal(new Set(values).size,values.length)
  assert.equal(bindings.forward,'KeyW')
  assert.equal(bindings.mount,'KeyF')
})
for (const preset of [0,1,2,3])
 for (const lang of [0,1])
 test('settings round trip preset '+preset+' language '+lang,()=>settings(()=>{
   const p=prefs()
   Object.assign(p,{lang,preset,volume:0,music:99,sense:22,large:true,shake:false})
   p.bindings.jump='KeyU'
   setPrefs(p)
   assert.deepEqual(prefs(),p)
   assert.equal(bindings.jump,'Space')
 }))
test('preferences validate bounds and invalid key codes',()=>settings(()=>{
  const defaults=prefs()
  setPrefs({...defaults,lang:3,preset:5,volume:-1,music:'loud',sense:101,
    bindings:{jump:'Ctrl+Space'}})
  assert.deepEqual(prefs(),defaults)
  setPrefs({...defaults,fov:12})
  assert.equal(prefs().fov,40)
  setPrefs({...defaults,fov:97})
  assert.equal(prefs().fov,80)
}))
test('unreadable preference JSON falls back to defaults',()=>settings(storage=>{
  const defaults=prefs()
  setPrefs(defaults)
  storage.setItem([...storage.data.keys()][0],'{')
  assert.deepEqual(prefs(),defaults)
}))
for (const text of ['feast','beast','wristwatch','reprepare','councillor','silverfish',
    'counterattack','scouter','questionable','Please do NOT attack','Don’t send an envoy.',
    'لا، أريد الهجوم','من فضلك لا ترسل رسولاً','لن أرسل الكشافة']) {
  test('does not misread '+text,()=>assert.equal(command(text),null))
}
for (const [text,id] of [['حماية القرية','plan'],['أرسل رسولًا للسبعين','peace'],
    ['Saud’s plan','plan'],['Send an envoy for negotiations','envoy'],
    ['استدعِ   عَمّي إبراهيم','ibrahim']])
  test('normalise wording '+text,()=>assert.equal(command(text),id))
for (const [chapter,stage,orders] of [
    [0,'order',['plan']],[0,'well',[]],[0,'decision',[]],[0,'report',['scout']],
    [0,'free',[]],[0,'free',['plan']],[0,'free',['strike+scout']],
    [1,'order',['plan']],[1,'well',[]],[1,'report',['envoy']],[1,'decision',['plan','east']],
    [1,'free',['plan']],[1,'free',['plan','east+east']],[1,'free',['plan','plan2+east']],
    [1,'free',['plan','watch+unknown']],[1,'free',['plan','watch+']],[1,'free',['plan',4]]
  ]) {
  test('reject unreachable checkpoint '+chapter+' '+stage+' '+orders.join(' / '),()=>{
    const state={...fresh(),chapter,stage,orders}
    assert.equal(migrate(state),null)
    assert.equal(save('auto',state,memory()),false)
  })
}
for (const stage of ['well','report','decision']) test('restore exact stage '+stage,()=>{
  const state={...chapterTwo(),stage}
  const store=memory()
  assert.ok(save('auto',state,store))
  assert.deepEqual(load('auto',store).state,state)
})
test('duplicate political consequences are invalid',()=>{
  assert.equal(migrate({...fresh(),flags:['mobilize','mobilize']}),null)
})
test('malformed intents do not spend resources or change orders',()=>{
  const state=fresh()
  assert.equal(trade(state,['tack']),false)
  assert.equal(decide(state,{}),false)
  assert.equal(decide(state,null),false)
  assert.deepEqual(state,fresh())
})
test('boolean preferences ignore strings and numbers',()=>settings(()=>{
  const defaults=prefs()
  setPrefs({...defaults,large:'false',shake:0})
  assert.deepEqual(prefs(),defaults)
}))
test('private browsing may reject access to the storage object itself',()=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{get(){throw new Error('disabled')},configurable:true})
  try {
    assert.equal(save('auto',fresh()),false)
    assert.equal(load('auto'),null)
    assert.equal(prefs().lang,0)
  } finally {
    if (old) Object.defineProperty(globalThis,'localStorage',old)
    else delete globalThis.localStorage
  }
})
