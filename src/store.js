import {fresh,chapters} from './story.js'
export const bindings={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',walk:'AltLeft',jump:'Space',interact:'KeyE',mount:'KeyF',call:'KeyH',attack:'Mouse0',heavy:'KeyR',block:'Mouse2',crouch:'ControlLeft',dodge:'KeyQ',map:'KeyM',inventory:'KeyI',journal:'KeyJ',tribe:'KeyT',photo:'KeyP',lock:'KeyL'}
const PREFIX='sheikh.1215.'
export function prefs(){
  const d={lang:0,preset:2,volume:58,music:48,fov:55,sense:52,large:false,shake:true,bindings:{...bindings}}
  try{
    let p=JSON.parse(localStorage.getItem(PREFIX+'options'))
    if(!p)return d
    for(let k of ['lang','preset','volume','music','fov','sense'])if(Number.isInteger(p[k])&&p[k]>=0&&p[k]<=(k==='lang'?1:k==='preset'?4:100))d[k]=p[k]
    d.fov=Math.max(40,Math.min(80,d.fov))
    for(let k of ['large','shake'])if(typeof p[k]==='boolean')d[k]=p[k]
    for(let k in d.bindings)if(/^(Key[A-Z]|Space|ShiftLeft|AltLeft|ControlLeft|Mouse[012]|Digit[0-9])$/.test(p.bindings?.[k]))d.bindings[k]=p.bindings[k]
  }catch{}
  return d
}
export function setPrefs(p){try{localStorage.setItem(PREFIX+'options',JSON.stringify(p))}catch{}}
// A save points to a reachable checkpoint. Chapter one ends either with a
// single alternate ending or with Saud's plan unlocking the next council.
function validHistory({chapter,stage,orders}){
  if(chapter===2)return ['trail','saqr','free'].includes(stage)&&orders.length===2&&orders[0]==='plan'&&orders[1]==='plan2'
  if(chapter===0){
    if(stage==='order')return orders.length===0
    return stage==='free'&&orders.length===1&&orders[0]!=='plan'&&
      chapters[0].choices.some(c=>c[0]===orders[0])
  }
  if(orders[0]!=='plan')return false
  if(stage!=='free')return ['well','report','decision'].includes(stage)&&orders.length===1
  if(orders.length!==2||typeof orders[1]!=='string')return false
  const ids=orders[1].split('+')
  return new Set(ids).size===ids.length&&(!ids.includes('plan2')||ids.length===1)&&
    ids.every(id=>chapters[1].choices.some(c=>c[0]===id))
}
export function migrate(o){
  if(o?.version===1)o={...fresh(),...o,version:2}
  if(o?.version!==2||![0,1,2].includes(o.chapter)||!['order','well','report','decision','free','trail','saqr'].includes(o.stage))return null
  for(let [k,value] of Object.entries(fresh())){
    if(typeof value==='number'&&(!Number.isFinite(o[k])||o[k]<0||o[k]>1e8))return null
    if(typeof value==='boolean'&&typeof o[k]!=='boolean')return null
    if(Array.isArray(value)&&!Array.isArray(o[k]))return null
  }
  if(o.hp>100||o.hour>=24||o.stamina>100||o.horseStamina>100||o.tack>1||!['clear','wind','rain','dust'].includes(o.weather))return null
  if(o.allocation.length!==4||o.allocation.some(x=>!Number.isInteger(x)||x<0)||o.allocation.reduce((a,b)=>a+b,0)!==o.riders)return null
  if(!validHistory(o))return null
  if(o.farms!==undefined&&(!Number.isInteger(o.farms)||o.farms<0||o.farms>3))return null
  if(o.recruits!==undefined&&(!Number.isInteger(o.recruits)||o.recruits<0||o.recruits>50))return null
  for(let k of ['silver','riders','camels','food','tack'])if(!Number.isInteger(o[k]))return null
  if((o.recruits||0)%5||o.riders!==350+(o.recruits||0))return null
  if(o.at[2]**2>1e12||o.horse[2]**2>1e12)return null
  if(o.flags.length!==new Set(o.flags).size||o.flags.some(f=>!['alliance','mobilize'].includes(f)))return null
  for(let v of [o.at,o.horse])if(v.length!==3||v.some(x=>!Number.isFinite(x))||Math.max(Math.abs(v[0]),Math.abs(v[1]))>201)return null
  return o
}
export function portable(source){
  if(typeof source!=='string'||source.length>16384)return null
  try {
    let state=migrate(JSON.parse(source))
    if(!state)return null
    const valid=new Set([...Object.keys(fresh()),'farms','recruits'])
    if(Object.keys(state).some(k=>!valid.has(k)))return null
    return state
  } catch {return null}
}
function checksum(s){let n=5381;for(let i=0;i<s.length;i++)n=Math.imul(n,33)^s.charCodeAt(i);return n>>>0}
function unpack(v){
  try{
    let {data,hash,stamp}=JSON.parse(v)
    if(hash!==checksum(data)||!Number.isFinite(stamp))return null
    let state=migrate(JSON.parse(data))
    return state?{state,stamp}:null
  }catch{return null}
}
export function save(slot,s,storage){
  try{
    storage??=globalThis.localStorage
    let key=PREFIX+slot,data=JSON.stringify(s),old=storage.getItem(key)
    if(!migrate(JSON.parse(data)))return false
    if(unpack(old))storage.setItem(key+'.backup',old)
    storage.setItem(key,JSON.stringify({data,hash:checksum(data),stamp:Date.now()}));return true
  }catch{return false}
}
export function load(slot,storage){
  try{
    storage??=globalThis.localStorage
    const key=PREFIX+slot
    return unpack(storage.getItem(key))||unpack(storage.getItem(key+'.backup'))
  }catch{return null}
}
