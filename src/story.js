// Arabic dialogue transcribed from the author's القصة (1).docx.
// The English track is an adaptation. See README for the boundary of playable content.
import {valley} from './valley.js'
export const names={
  salem:['سالم بن راشد','Salem ibn Rashid'],saqr:['صقر','Saqr'],smith:['النحّاس','Coppersmith'],farmer:['المزارع','Farmer'],
  saud:['سعود بن يحيى البلوي','Saud ibn Yahya Al-Balawi'],
  mohammed:['العم محمد','Uncle Mohammed'],ibrahim:['العم إبراهيم','Uncle Ibrahim'],
  messenger:['الفارس','The rider'],guard:['الحارس','The guard'],
  scout:['الكشّاف','The scout'],merchant:['تاجر السوق','Market trader'],rival:['فارس التدريب','Sparring partner'],
  council:['مجلس القبيلة','Tribal council'],well:['بئر القرية','Village well'],horse:['فرسك','Your horse'],
  stable:['الإسطبل','Stables'],oasis:['واحة النخيل','Palm oasis'],gate:['باب القرية','Village gate'],
  fire:['نار المجلس','Council fire'],camp:['المخيّم','Camp'],market:['سوق القرية','Village market'],wadi:['وادي الذئاب','Wolf Valley']
}
export const chapters=[
  {
    title:['رسول منتصف الليل','The Midnight Messenger'],hour:2,
    shots:[
      ['saud',5.1,'شمال الجزيرة العربية، الساعة الثانية بعد منتصف الليل…','Northern Arabia, two hours past midnight…'],
      ['messenger',7.6,'يا شيخ سعود! جانا خبر إن قبيلة بني صخر حشدت 500 فارس، ويقولون إنهم ناوين يغزون حلالنا مع طلوع الشمس!','Sheikh Saud! They say Bani Sakhr have gathered 500 horsemen. They mean to raid our herds at sunrise!'],
      ['ibrahim',4.8,'والله ما ننتظرهم! نركب عليهم الليلة ونسبقهم!','By God, we won’t wait! We ride tonight, before they can move!'],
      ['mohammed',6.2,'تمهّل يا سعود، الخبر من رجل واحد، ويمكن تكون مكيدة يطلعوننا من ديارنا!','Wait, Saud. It’s one man’s word. They might be trying to lure us away from our homes.'],
      ['council',3.8,'يسكت المجلس كله… والجميع يناظر لك وينتظر أمرك.','The council falls silent. All eyes turn to you.']
    ],
    choices:[
      ['strike','الهجوم أولًا','Ride first','اجمع 300 فارس قبل الفجر','Muster 300 riders before dawn'],
      ['scout','إرسال العيون','Send scouts','أرسل خمسة فرسان للتحقق من الخبر','Send five riders to verify the report'],
      ['envoy','إرسال رسول','Send an envoy','أوفد عمك محمد للتفاوض','Ask Mohammed to negotiate'],
      ['ambush','كمين محكم','Set an ambush','أخفِ الفرسان بين الجبال','Conceal the riders in the hills'],
      ['plan','خطة سعود','Saud’s plan','احمِ القرية وأرسل الكشّافة وجهّز الكمين','Guard the village, send scouts and set an ambush']
    ]
  },{
    title:['كمين وادي الذئاب','The Ambush at Wolf Valley'],hour:2.5,
    shots:[
      ['ibrahim',5,'بيض الله وجهك يا سعود! هذا فعل الشيخ العاقل، لا تسرّع ولا خوف!','Well done, Saud. A wise sheikh shows neither haste nor fear!'],
      ['ibrahim',5,'سمعتوا أمر الشيخ؟ كلٍ يعرف مكانه، ولا يتحرك أحد حتى يأمر سعود!','You heard the sheikh. Take your places. No one moves until Saud gives the word.'],
      ['council',6,'٨٠ من الرماة، ١٠ من الكشافة، ١٠٠ لحراسة القرية، و١٦٠ في الاحتياط.','80 archers, 10 scouts, 100 village guards and 160 in reserve.']
    ],
    report:[
      ['scout',4.1,'يا شيخ! أبشرك رجعنا، لكن معنا علوم ما تسرّ!','Sheikh! We are back safe, but the news is grim!'],
      ['saud',2,'هات ما عندك.','Tell me.'],
      ['scout',7,'شفنا قرابة 70 فارسًا يتحركون باتجاه وادي الذئاب، لكن لقينا آثار خيل كثيرة متجهة إلى الشرق، وما قدرنا نحدد عدد أصحابها!','We saw about 70 riders moving towards Wolf Valley. There were too many tracks heading east to count!'],
      ['scout',6,'ولقينا هذي عند بئر مهجورة، وبجانبها آثار رجال جايين من جهة قريتنا!','We found this cloth by an abandoned well, beside tracks leading from our village!'],
      ['mohammed',6,'يا سعود، أخشى أنهم يبون يشغلوننا بالوادي، وتكون الضربة الحقيقية على القرية من جهة ثانية.','Saud, I fear the valley is a distraction. The real attack may come from another direction.'],
      ['guard',5.6,'يا شيخ! قبضنا على رجل غريب قرب بئر القرية، وكان يحاول يهرب أول ما شافنا!','Sheikh! We caught a stranger at the village well. He ran when he saw us!'],
      ['ibrahim',3.6,'خلني أستنطقه، وأطلع العلم اللي عنده!','Let me question him and learn what he knows!'],
      ['mohammed',3.6,'تمهّل، يمكن يكون مسافرًا بريئًا!','Wait. He may be an innocent traveller!']
    ],
    choices:[
      ['question','استجواب الرجل بهدوء','Question the stranger','اسمع روايته في المجلس','Hear his account in the council'],
      ['watch','إبقاء الكمين سريًّا','Keep watch','راقب السبعين فارسًا','Observe the seventy riders'],
      ['east','تعزيز الجهة الشرقية','Reinforce the east','حرّك قسمًا من الاحتياط','Reassign part of the reserve'],
      ['peace','إرسال رسول للسبعين','Approach the riders','تعرّف على هويتهم','Learn who they are'],
      ['plan2','خطة سعود','Saud’s plan','اسمع الرجل وأرسل صقرًا شرقًا ووجّه رسالة للفرسان','Hear the stranger, send Saqr east and warn the riders']
    ]
  },valley
]
export const locations={smith:[-7.7,-21.9],farmer:[25,-16],council:[0,1.7],mohammed:[-1.74,0],ibrahim:[1.74,0],rival:[13,-10],gate:[0,-28],merchant:[4,-42],well:[-7,-45],stable:[7,-20],oasis:[-50,-39],wadi:[66,-93]}
export function fresh(){
  return {version:2,chapter:0,stage:'order',orders:[],flags:[],silver:8000,camels:1200,riders:350,prestige:85,
    diplomacy:0,leadership:0,sword:0,riding:0,mohammed:50,ibrahim:50,food:2,tack:0,owned:false,
    hour:2,weather:'clear',age:0,allocation:[0,0,0,350],at:[0,1.7,Math.PI],horse:[5,-5,Math.PI],mounted:false,hp:100,stamina:100,horseStamina:100}
}
export function goal(s){
  if(s.stage==='trail')return ['wadi','تفقّد مرقب وادي الذئاب','Inspect the Wolf Valley lookout']
  if(s.stage==='saqr')return ['council','عُد لسماع تقرير صقر','Return for Saqr’s report']
  if(s.stage==='order')return ['council','أصدر أمرك في المجلس','Give the council your order']
  if(s.stage==='well')return ['well','تفقّد حرس بئر القرية','Inspect the guard at the village well']
  if(s.stage==='report')return ['council','عُد إلى المجلس لسماع الكشّاف','Return to hear the scout’s report']
  if(s.stage==='decision')return ['council','احسم أمر وادي الذئاب','Decide the fate of Wolf Valley']
  return [null,'اكتملت الحكاية المتاحة','Free exploration']
}
export function decide(s,keys){
  if(!Array.isArray(keys)||!s||!Array.isArray(s.orders))return false
  if(s.chapter===0 ? s.stage!=='order'||s.orders.length!==0 :
    s.chapter!==1||s.stage!=='decision'||s.orders.length!==1||s.orders[0]!=='plan')return false
  keys=[...new Set(keys)]
  let valid=chapters[s.chapter]?.choices.map(c=>c[0])
  if(!keys.length||keys.some(k=>!valid?.includes(k))||!['order','decision'].includes(s.stage))return false
  if(!s.chapter&&keys.length>1)return false
  if(keys.length>1&&keys.includes('plan2'))return false
  s.orders.push(keys.join('+'));s.leadership+=1
  if(s.chapter===0){
    const k=keys[0],canonical=k==='plan'
    s.allocation={plan:[80,10,100,160],strike:[300,0,0,50],scout:[0,5,0,345],envoy:[0,1,0,349],ambush:[200,0,0,150]}[k]
    if(['plan','envoy','scout'].includes(k)){s.mohammed+=8;s.diplomacy++}
    if(['plan','strike','ambush'].includes(k))s.ibrahim+=8
    s.prestige+=canonical?4:2
    s.hour=2.5;s.stage=canonical?'well':'free'
    if(canonical)s.chapter=1
  }else{
    if(keys.some(k=>['plan2','peace','question'].includes(k))){s.mohammed+=6;s.diplomacy++}
    if(keys.includes('east')){s.allocation[2]+=50;s.allocation[3]-=50;s.ibrahim+=6}
    s.prestige+=3;s.stage='free';s.hour=4+1/3
  }
  return true
}
// Keep the specific council decisions ahead of generic words like "envoy".
// A recognized intent still needs to pass decide() or trade() before applying.
const intents=[
  ['market',/سوق|\bmarket\b/],['guard',/قا[يئ]د الحرس|\bguard\b/],['improve',/طور موارد|موارد القبيل|\bimprove resources\b/],
  ['treasury',/خزين|خزن|فضه|فضة|\b(?:treasury|treasures?|silver)\b/],
  ['alliance',/حلفاء|تحالف|\b(?:allies|alliances?)\b/],
  ['plan2',/صقر|\bsaqr\b/],
  ['plan',/خط[ةه] سعود|حماي[ةه] القري[ةه]|خط[ةه] شامل[ةه]|\bsaud(?:'s|s)? plan\b/],
  ['east',/الشرق|\beast(?:ern)?\b/],
  ['question',/استجو|استنطق|\bquestion(?:ing)?\b/],
  ['watch',/راقب|مراقب|\bwatch\b/],
  ['peace',/السبعين|للسبعين|\bseventy\b/],
  ['envoy',/رسول|تفاوض|\b(?:envoys?|negotiat(?:e|ions?|ing))\b/],
  ['scout',/عيون|كشاف|استطلاع|\bscout(?:s|ing)?\b/],
  ['ambush',/كمين|\bambush\b/],
  ['strike',/هجوم|اهجم|\battack\b/],
  ['mobilize',/جهز|استعد|\b(?:muster|prepare)\b/],
  ['mohammed',/محمد|\b(?:mohamm?e?d|muhamm?ad|mohamm?ad)\b/],
  ['ibrahim',/ابراهيم|\bibrahim\b/],
  ['council',/مجلس|\bcouncil\b/]
]
export function command(text){
  if(typeof text!=='string'||text.length>200)return null
  const z=text.toLowerCase().normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g,'')
    .replace(/[أإآ]/g,'ا').replace(/’/g,"'").replace(/[^\p{L}\p{N}']+/gu,' ').trim()
  if(/(?:^| )(?:لا|لست|ليس|ليست|لن|dont|don't|never|not|no|cannot|can't)(?: |$)/.test(z))return null
  for(const [intent,pattern] of intents)if(pattern.test(z))return intent
  return null
}
export function trade(s,id){
  if(typeof id!=='string')return false
  const cost={food:25,tack:180,camel:-70,alliance:200,mobilize:100}[id]
  if(!Number.isFinite(cost)||s.silver<cost||(id==='camel'&&s.camels<=0)||(id==='tack'&&s.owned)||s.flags.includes(id))return false
  if(id==='food')s.food++
  if(id==='camel')s.camels--
  if(id==='tack'){s.tack=1;s.owned=true}
  if(id==='alliance'||id==='mobilize'){
    s.flags.push(id);s.prestige=Math.min(100,s.prestige+2)
    if(id==='alliance')s.diplomacy++
    else s.leadership++
  }
  s.silver-=cost;return true
}
