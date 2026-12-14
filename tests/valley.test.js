import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh,chapters,locations,goal,names,decide,command,trade} from '../src/story.js'
import {valley,startValley,inspectValley,hearSaqr} from '../src/valley.js'
import {save,load,migrate,portable} from '../src/store.js'

function memory(){
  const slots=new Map()
  return {getItem:k=>slots.get(k)??null,setItem:(k,v)=>slots.set(k,v)}
}
function council(keys=['plan2']){
  const s=fresh()
  assert.ok(decide(s,['plan']))
  s.stage='decision'
  assert.ok(decide(s,keys))
  return s
}
function journey(stage){
  const s=council()
  assert.ok(startValley(s))
  if(stage!=='trail')assert.ok(inspectValley(s))
  if(stage==='free')assert.ok(hearSaqr(s))
  assert.equal(s.stage,stage)
  return s
}

test('the third chapter identifies the stranger and separates the scouting report',()=>{
  assert.equal(chapters[2],valley)
  assert.equal(names.salem[0],'سالم بن راشد')
  assert.equal(names.saqr[0],'صقر')
  const testimony=valley.shots.filter(s=>s[0]==='salem')
  assert.ok(testimony.some(s=>s[2].includes('تيماء')&&s[3].includes('Tayma')))
  assert.ok(testimony.some(s=>s[2].includes('أبو ناصر')&&s[3].includes('Abu Nasser')))
  assert.ok(valley.report.some(s=>s[0]==='saqr'&&s[2].includes('280')&&s[3].includes('280')))
  assert.match(valley.message[0],/خمسون.*عشرون/)
  assert.match(valley.message[1],/fifty.*twenty/i)
})
test('lookout and return preserve the council ledger and award completion once',()=>{
  const s=council()
  assert.ok(trade(s,'tack'))
  assert.ok(trade(s,'alliance'))
  s.weather='dust'
  const before=structuredClone(s)
  assert.ok(startValley(s))
  assert.equal(s.chapter,2)
  assert.equal(s.weather,'clear')
  assert.equal(Math.round(60*s.hour),260)
  assert.equal(goal(s)[0],'wadi')
  assert.ok(locations.wadi.every(Number.isFinite))
  assert.equal(hearSaqr(s),false)
  assert.ok(inspectValley(s))
  assert.equal(Math.round(60*s.hour),275)
  assert.equal(goal(s)[0],'council')
  assert.ok(hearSaqr(s))
  assert.equal(Math.round(60*s.hour),335)
  assert.equal(goal(s)[0],null)
  assert.equal(s.leadership,before.leadership+1)
  assert.equal(s.diplomacy,before.diplomacy+1)
  for(const k of ['orders','allocation','flags','silver','tack','camels','riders'])
    assert.deepEqual(s[k],before[k])
  const end=structuredClone(s)
  assert.equal(hearSaqr(s),false)
  assert.equal(startValley(s),false)
  assert.equal(inspectValley(s),false)
  assert.deepEqual(s,end)
})

for(const id of ['strike','ambush','envoy','scout']){
  test('opening branch '+id+' cannot skip the second council',()=>{
    const s=fresh()
    assert.ok(decide(s,[id]))
    const before=structuredClone(s)
    assert.equal(startValley(s),false)
    assert.deepEqual(s,before)
  })
}
for(let mask=1;mask<16;mask++){
  const ids=['watch','question','east','peace'].filter((_,i)=>mask&(1<<i))
  test('alternative second order '+ids.join('+')+' remains a separate ending',()=>{
    const s=council(ids),snapshot=structuredClone(s)
    assert.equal(startValley(s),false)
    assert.equal(inspectValley(s),false)
    assert.equal(hearSaqr(s),false)
    assert.deepEqual(s,snapshot)
    assert.equal(portable(JSON.stringify({...s,chapter:2,stage:'trail'})),null)
  })
}
for(const stage of ['trail','saqr','free']){
  test('portable '+stage+' resumes the correct next action with live resources',()=>{
    const s=journey(stage)
    s.farms=2;s.food+=10;s.silver-=950;s.recruits=5;s.riders+=5;s.allocation[3]+=5
    s.at=[66,-93,1.88];s.horse=[...s.at];s.mounted=true
    const copy=portable(JSON.stringify(s)),m=memory()
    assert.deepEqual(copy,s)
    assert.notEqual(copy.orders,s.orders)
    assert.ok(save('import',copy,m))
    const resume=load('import',m).state
    assert.deepEqual(resume,s)
    assert.equal(decide(resume,['plan2']),false)
    assert.equal(inspectValley(resume),stage==='trail')
    assert.equal(hearSaqr(resume),stage!=='free')
    assert.equal(resume.stage,'free')
  })
  for(const [what,orders] of Object.entries({
    noHistory:[],noReport:['plan'],wrongStart:['envoy','plan2'],duplicate:['plan','plan2','plan2'],
    mixed:['plan','plan2+east'],nonString:['plan',{}]
  })){
    test('reject '+stage+' with '+what+' before saving or importing',()=>{
      const s={...journey(stage),orders}
      assert.equal(migrate(s),null)
      assert.equal(portable(JSON.stringify(s)),null)
      assert.equal(save('checkpoint',s,memory()),false)
    })
  }
}
for(const [chapter,stage] of [[0,'trail'],[0,'saqr'],[1,'trail'],[1,'saqr'],
    [2,'order'],[2,'well'],[2,'report'],[2,'decision'],[3,'free']]){
  test('impossible checkpoint chapter '+chapter+' stage '+stage,()=>{
    const s={...journey('trail'),chapter,stage}
    assert.equal(portable(JSON.stringify(s)),null)
    assert.equal(save('checkpoint',s,memory()),false)
  })
}

for(const [intent,utterances] of Object.entries({
  guard:['استدعِ قائد الحرس.','أريدُ قــائِدَ الحَرَس','call the GUARD'],
  market:['أريد زيارة السوق.','أَيْنَ سُوقُ القَرْيَة؟','take me to the Market!'],
  improve:['طور موارد القبيلة.','طَوِّرْ مَوَارِدَنا','IMPROVE   Resources'],
})){
  for(const phrase of utterances)test('parse '+phrase+' without treating it as a purchase or order',()=>{
    const s=fresh(),action=command(phrase)
    assert.equal(action,intent)
    assert.equal(trade(s,action),false)
    assert.equal(decide(s,[action]),false)
    assert.deepEqual(s,fresh())
  })
}
for(const phrase of ['لا تستدعِ قائد الحرس','لن أزور السوق','لا تطور موارد القبيلة',
  'do not improve resources','never summon a guard','marketplace','safeguard','improve resourcesful']){
  test('ignore negated or ambiguous request '+phrase,()=>assert.equal(command(phrase),null))
}

test('legacy portable save fills missing position and progression fields',()=>{
  const legacy={version:1,camels:1040,silver:3425,hp:75}
  assert.deepEqual(portable(JSON.stringify(legacy)),{...fresh(),camels:1040,silver:3425,hp:75})
})
test('legacy council completion retains the route to the lookout',()=>{
  const s=council()
  const upgraded=portable(JSON.stringify({...s,version:1}))
  assert.deepEqual(upgraded,s)
  assert.ok(startValley(upgraded))
  assert.equal(goal(upgraded)[0],'wadi')
})
test('chapter replay checkpoint and imported saves stay isolated from the live journey',()=>{
  const slots=memory(),s=journey('trail')
  assert.ok(save('act3',s,slots))
  assert.ok(inspectValley(s))
  assert.ok(save('auto',s,slots))
  assert.ok(save('import',portable(JSON.stringify(journey('free'))),slots))
  assert.equal(load('act3',slots).state.stage,'trail')
  assert.equal(load('auto',slots).state.stage,'saqr')
  assert.equal(load('import',slots).state.stage,'free')
})
test('invalid imported hour leaves the last valid import intact',()=>{
  const m=memory(),s=journey('saqr')
  assert.ok(save('import',s,m))
  assert.equal(save('import',portable(JSON.stringify({...s,hour:24})),m),false)
  assert.deepEqual(load('import',m).state,s)
})
test('legacy migration rejects a contradictory chapter history',()=>{
  assert.equal(portable(JSON.stringify({version:1,chapter:2,stage:'saqr',orders:['envoy']})),null)
})
test('inspection cannot be repeated to rewind the story clock',()=>{
  const s=journey('saqr')
  s.hour+=.4
  const before=structuredClone(s)
  assert.equal(inspectValley(s),false)
  assert.deepEqual(s,before)
})
test('recruit count cannot contradict the total even when allocation sums correctly',()=>{
  const s=journey('free')
  s.recruits=10
  assert.equal(portable(JSON.stringify(s)),null)
})
test('partial recruitment batches are impossible even when totals match',()=>{
  const s=journey('free')
  s.recruits=7
  s.riders+=7
  s.allocation[3]+=7
  assert.equal(portable(JSON.stringify(s)),null)
})
test('size ceiling applies to the complete portable file, including whitespace',()=>{
  const raw=JSON.stringify(journey('saqr')).padEnd(16384)
  assert.equal(portable(raw)?.stage,'saqr')
  assert.equal(portable(raw+' '),null)
})
for(const key of ['__proto__','constructor','prototype','script','settings','auth']){
  test('reject portable field '+key,()=>{
    const raw=JSON.stringify({...fresh(),[key]:{intruder:true}})
    assert.equal(portable(raw),null)
    assert.equal({}.intruder,undefined)
  })
}
for(const [what,raw] of Object.entries({
  object:fresh(),truncated:JSON.stringify(fresh()).slice(0,-1),array:'[]',empty:'',nullText:'null',
  wrongFormat:JSON.stringify({data:JSON.stringify(fresh()),hash:0,stamp:1}),
  futureVersion:JSON.stringify({...fresh(),version:101}),trailingData:JSON.stringify(fresh())+'{}'
})){
  test('reject malformed portable input '+what,()=>assert.equal(portable(raw),null))
}
for(const [key,badValues] of Object.entries({
  farms:[-1,4,1.5,'2',false,null],recruits:[-1,51,12.25,'5',true,null],
  food:[.25,100000001],silver:[25.5],camels:[1199.75],tack:[.5],riders:[350.5],
  at:[[0,1,1000001],[0,1,-1000001]],horse:[[0,1,1000001],[0,1,-1000001]]
})){
  for(const value of badValues)test('invalid imported resource or pose '+key+' '+JSON.stringify(value),()=>{
    const s={...journey('free'),[key]:value}
    assert.equal(migrate(s),null)
    assert.equal(portable(JSON.stringify(s)),null)
  })
}
for(const [farms,recruits] of [[0,0],[3,0],[0,50],[3,50]]){
  test('save valid upgrade limits '+farms+' farms and '+recruits+' recruits',()=>{
    const s=journey('free')
    Object.assign(s,{farms,recruits,riders:s.riders+recruits,food:s.food+farms*5})
    s.allocation[3]+=recruits
    s.silver-=farms*350+recruits*50
    assert.deepEqual(portable(JSON.stringify(s)),s)
  })
}
