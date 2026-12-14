import {names,chapters,locations,goal} from './story.js'
import {load,bindings} from './store.js'

export const $=id=>document.getElementById(id)
const b=(id,label,cls='')=>`<button data-action="${id}" class="${cls}">${label}</button>`
const line=(label,value)=>`<div class="row"><span>${label}</span><b>${value}</b></div>`
const panel=(title,body,back='play',wide=false)=>`<div class="veil"><section class="panel ${wide?'wide':''}"><header><h2>${title}</h2>${b(back,'×')}</header>${body}</section></div>`
const actions=(...v)=>`<div class="actions">${v.join('')}</div>`
const key=s=>s.replace('Key','').replace('Digit','').replace('Left','').replace('Control','Ctrl').replace('Mouse0','LMB').replace('Mouse2','RMB').replace('Mouse1','MMB')
export const hint=(o,k,label)=>`<span><kbd>${key(o.bindings[k]||k)}</kbd> ${label}</span>`
const globe='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.4" ry="10"/><path d="M2 12h20"/></svg>'
export function view(g){
  const {o,s,mode,back}=g,l=o.lang,t=(a,b)=>l?b:a,n=id=>names[id][l]
  document.documentElement.dir=l?'ltr':'rtl'
  document.documentElement.lang=l?'en':'ar'
  document.documentElement.classList.toggle('large',o.large)
  let chapter=chapters[s.chapter],title=chapter.title[l]
  let text=(id,ar,en)=>b(id,t(ar,en))
  const coins=()=>s.silver.toLocaleString('en-US')+' '+t('ريال فضة','silver riyals')
  const command=`<form id="command"><input type="text" maxlength="200" autocomplete="off" name="order" aria-label="${t('أمر','Command')}" placeholder="${t('اكتب أمرك… مثل جهّز الفرسان','Your order… e.g. Muster the riders')}"><button class="outline">${t('إرسال','Send')}</button></form>`
  const selected=g.choices
  const resources=`<div class="grid">${line(t('الخزينة','Treasury'),coins())}${line(t('الفرسان','Horsemen'),s.riders)}${line(t('الإبل','Camels'),s.camels.toLocaleString('en-US'))}${line(t('الهيبة','Prestige'),s.prestige+' / 100')}</div>`
  const slots=['auto','manual','checkpoint','act2','act3','import'].map((k,i)=>{
    let v=load(k)
    return v? b('load-'+k,`<div class="split"><span>${[t('تلقائي','Autosave'),t('يدوي','Manual'),t('نقطة الفصل','Checkpoint'),t('بداية الفصل الثاني','Start chapter II'),t('بداية الفصل الثالث','Start chapter III'),t('مستورد','Import')][i]} · ${chapters[v.state.chapter].title[l]}</span><small>${new Date(v.stamp).toLocaleString(l?'en-GB':'ar-EG')}</small></div>`):''
  }).join('')
  const choices=chapter.choices.map(([k,ar,en,desc,eng],i)=>b('choose-'+k,`<i>${'ABCDE'[i]}</i><b>${t(ar,en)}</b><small>${t(desc,eng)}</small>`,'choice'+(selected.includes(k)?' active':''))).join('')
  switch(mode){
    case 'menu':return `<div class="menu">
      <div class="utilities">${b('lang',globe+(l?'العربية':'English'))}${b('fullscreen','<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 8V2H8M12 2H18V8M18 12V18H12M8 18H2V12"/></svg>')}</div>
      <div class="brand"><img alt="" src="./emblem.svg"><h1 lang="ar" dir="rtl">شيخ الجزيرة</h1><div class="roman">Sheikh Al-Jazira</div><div class="rule">◇ ◆ ◇</div></div>
      <nav>${load('auto')?text('continue','متابعة الرحلة','Continue'):''}${text('new','رحلة جديدة','New game')}${slots?text('saves','الفصول والمحفوظات','Chapters & saves'):text('saves','استيراد حفظ','Import a save')}${text('options','الإعدادات','Settings')}${text('controls','دليل التحكّم','Controls')}</nav>
      <div class="signature"><span>Created by</span>Saud Yahya Al-Balawi</div><div class="year">١٢١٥ هـ　 ◇　 1800 AD</div></div>`
    case 'play':return ''
    case 'photo':return b('play',t('عودة','Exit')+'　P','corner')
    case 'film':{
      let [who,,ar,en]=g.line
      return `<div class="film"><div class="caption"><div class="subtitle"><b>${who==='saud'&&g.seq==='intro'?title:n(who)}</b>${t(ar,en)}</div></div>
        ${b('skip',t('تخطي المشهد','Skip scene')+'　Esc','skip')}${b('next',t('التالي','Next')+'　Space','next')}</div>`}
    case 'confirm':return panel(t('رحلة جديدة','New journey'),`<p>${t('ستحل الرحلة الجديدة محل الحفظ التلقائي. سيبقى الحفظ اليدوي متاحًا.','This replaces your autosave. Manual saves are retained.')}</p>`+actions(b('begin',t('ابدأ','Begin'),'primary')),back)
    case 'pause':return panel(t('توقّف مؤقت','Paused'),`<div class="stack">${b('play',t('استمرار','Resume'),'primary')}${text('map','الخريطة','World map')}${text('journal','سجلّ الرحلة','Journal')}${text('inventory','المتاع','Inventory')}${text('tribe','القبيلة','Tribe')}${text('saves','الحفظ والتحميل','Save and load')}${text('options','الإعدادات','Settings')}${text('controls','التحكّم','Controls')}${text('menu','القائمة الرئيسية','Main menu')}</div>`)
    case 'saves':return panel(t('الرحلات المحفوظة','Saved journeys'),`<div class="stack">${slots}</div>`+actions(back==='menu'?'':b('save',t('حفظ يدوي','Save manually'),'primary'),(load('auto')||load('manual'))?text('export','تصدير الحفظ','Export save'):'',text('import','استيراد حفظ','Import save')),back)
    case 'journal':return panel(t('سجلّ الرحلة','Journal'),`<h3>${title}</h3><p>${goal(s)[1+l]}</p>`+chapters.slice(0,s.chapter+1).map((ch,i)=>line(ch.title[l],i===2&&s.stage==='free'?t('مكتمل','Complete'):s.orders[i]?s.orders[i].split('+').map(k=>ch.choices.find(c=>c[0]===k)?.[1+l]).join(' + '):t('قيد التنفيذ','In progress'))).join('')+
      `<p>${s.stage==='free'?t('يمكنك متابعة الاستكشاف والتدريب والتجارة.','You can keep exploring, training and trading.'):t('اختيار «خطة سعود» في المجلس يتبع أحداث المخطوطة. الخيارات الأخرى تفتح مسار الاستكشاف الحرّ.','Choose Saud’s plan at the first council to follow the manuscript. Other orders open free exploration.')}</p><div class="stack">${['intro','muster','report','salem','saqr'].slice(0,s.chapter===2?s.stage==='free'?5:4:!s.chapter?1:['well','report'].includes(s.stage)?2:3).map((k,i)=>b('replay-'+k,t('إعادة مشهد','Replay')+' · '+[chapters[0].title[l],chapters[1].title[l],t('عودة الكشّاف','The scout returns'),t('شهادة سالم','Salem’s testimony'),t('تقرير صقر','Saqr’s report')][i])).join('')}</div>`)
    case 'options':{
      let slider=(k,ar,en,min=0,max=100)=>line(t(ar,en),`<input aria-label="${en}" type="range" data-setting="${k}" min="${min}" max="${max}" value="${o[k]}">`)
      let check=(k,ar,en)=>line(t(ar,en),`<input aria-label="${en}" type="checkbox" data-setting="${k}" ${o[k]?'checked':''}>`)
      return panel(t('الإعدادات','Settings'),line(t('اللغة','Language'),b('lang',l?'العربية':'English','outline'))+
        line(t('جودة الرسوم','Graphics'),`<select data-setting="preset" aria-label="Graphics">${t(['منخفضة','متوسطة','عالية','فائقة','سينمائية'],['Low','Medium','High','Ultra','Cinematic']).map((name,i)=>`<option value="${i}" ${i===o.preset?'selected':''}>${name}</option>`).join('')}</select>`)+
        slider('volume','مستوى الصوت','Master volume')+slider('music','الموسيقى','Music')+slider('fov','مجال الرؤية','Field of view',42,76)+slider('sense','حساسية الفأرة','Mouse sensitivity',5)+check('large','نص كبير','Larger text')+check('shake','اهتزاز الكاميرا','Camera shake')+actions(b(back,t('تم','Done'),'primary')),back)}
    case 'controls':{
      let ar=['تقدّم','رجوع','يسار','يمين','ركض','مشي','قفز','تفاعل','ركوب / نزول','نداء الفرس','ضربة خفيفة','ضربة ثقيلة','صدّ','انحناء','مراوغة','الخريطة','المتاع','السجلّ','القبيلة','التصوير','تثبيت الهدف']
      return panel(t('دليل التحكّم','Controls'),`<small>${t('انقر على مفتاح لتبديله. انقر داخل اللعبة لتحريك الكاميرا. حرّر الفأرة بزر Esc.','Select a key to rebind it. Click in the game for mouse look. Esc releases the pointer.')}</small><div class="grid">${Object.keys(bindings).map((k,i)=>line(t(ar[i],k[0].toUpperCase()+k.slice(1)),b('bind-'+k,'<kbd>'+(g.listen===k?'…':key(o.bindings[k]))+'</kbd>'))).join('')}</div><p class="small">${t('يد التحكّم • العصا اليسرى للحركة، اليمنى للنظر، A للقفز، X للهجوم، Y للتفاعل، B للركوب.','Gamepad • left stick moves, right stick looks, A jumps, X attacks, Y interacts, B mounts.')}</p>`+actions(text('reset','استعادة المفاتيح','Restore defaults'),b(back,t('تم','Done'),'primary')),back,true)}
    case 'council':return panel(t('وش تأمر يا شيخ سعود؟','Your orders, Sheikh Saud?'),`<small>${s.chapter?t('اختر أمرًا أو أكثر، أو اعتمد خطة سعود كاملة.','Combine orders or use Saud’s full plan.'):t('خطة سعود تتبع أحداث القصة. سائر الخيارات تفتح الاستكشاف الحر.','Saud’s plan follows the story. Other orders unlock free exploration.')}</small>${choices}${command}`+
      actions(b('issue',t('اعتماد الأمر','Issue orders'),'primary'),text('play','غادر المجلس','Explore camp'),text('tribe','حال القبيلة','Tribe')),'play',true)
    case 'tribe':return panel(t('حال القبيلة','Tribal affairs'),resources+`<h3 style="margin-top:1.2rem">${t('توزيع الفرسان','Muster roll')}</h3><div class="grid">${t(['قوة الوادي','العيون والرسل','حراس القرية','الاحتياط'],['Field force','Scouts & envoys','Village guard','Reserve']).map((k,i)=>line(k,s.allocation[i])).join('')}</div>`+
      line(n('mohammed'),s.mohammed)+line(n('ibrahim'),s.ibrahim)+
      (g.nearCouncil?command+actions(text('farm','ريّ المزارع','Irrigation'),s.stage==='free'&&(s.recruits||0)<50?text('recruit','تجنيد خمسة · 250','Recruit five · 250'):'',text('council','اجمع المجلس','Convene'),!s.flags.includes('mobilize')?text('mobilize','جهّز الفرسان · 100','Muster riders · 100'):'',!s.flags.includes('alliance')?text('alliance','ابحث عن حلفاء · 200','Seek allies · 200'):''):`<p>${t('عُد إلى المجلس لإصدار الأوامر.','Return to camp to issue orders.')}</p>`)+
      (s.flags.length?`<small>${s.flags.map(k=>k==='mobilize'?t('الفرسان على أهبة الاستعداد','Riders ready'):t('أُرسل وفد للبحث عن حلفاء','Delegation sent to seek allies')).join(' · ')}</small>`:''))
    case 'farm':return panel(n('farmer'),line(t('الخزينة','Treasury'),coins())+line(t('قنوات الري','Irrigation channels'),(s.farms||0)+' / 3')+line(t('الزاد','Provisions'),s.food)+'<p>'+t('تضيف كل قناة خمس حصص فورًا وحصة كل دقيقة من اللعب.','Each channel adds five portions immediately and one per minute of play.')+'</p>'+actions((s.farms||0)<3?text('farm-invest','مدّ قناة ريّ · 350','Build a channel · 350'):'',text('play','عودة','Return')))
    case 'inventory':return panel(n('saud'),`<div class="grid">${line(t('الفروسية','Horsemanship'),Math.floor(s.riding))}${line(t('المبارزة','Swordsmanship'),s.sword)}${line(t('القيادة','Leadership'),s.leadership)}${line(t('الدبلوماسية','Diplomacy'),s.diplomacy)}</div><p>${coins()}</p>`+
      line(t('السلاح','Equipment'),t('سيف عربي','Arabian sword'))+line(t('السّرج','Saddle'),s.tack?t('مطرّز','Embroidered'):t('جلدي','Leather'))+line(t('زاد التمر','Dates'),s.food)+actions(s.food?text('eat','تزوّد بالتمر','Eat dates'):'',s.owned?text('tack','تبديل السرج','Change saddle'):'',text('call','نادِ فرسك','Call horse')))
    case 'shop':return panel(n('merchant'),line(t('الرصيد','Balance'),coins())+`<div class="stack">${text('food','اشترِ زاد تمر · 25','Buy dates · 25')}${!s.owned?text('buytack','اشترِ سرجًا مطرّزًا · 180','Buy embroidered saddle · 180'):''}${text('camel','بِع بعيرًا · 70','Sell one camel · 70')}</div>`)
    case 'rest':return panel(n('camp'),(s.chapter===1&&s.orders[1]==='plan2'?b('valley',t('ابدأ الفصل الثالث','Start Chapter III'),'primary'):'')+line(t('الوقت','Time'),clock(s.hour))+`<div class="stack">${text('dawn','استرح حتى الفجر','Rest until dawn')}${text('day','استرح حتى الظهر','Rest until noon')}${text('sunset','استرح حتى الغروب','Rest until sunset')}${text('night','استرح حتى الليل','Rest until nightfall')}</div>`)
    case 'result':return panel(t('اكتمل الفصل','Chapter complete'),`<h3>${title}</h3><p>${s.chapter===1&&s.orders[1]==='plan2'?t('وصل سالم بن راشد إلى المجلس. استمع إلى شهادته أو تابع الاستكشاف.','Salem ibn Rashid has arrived. Hear his testimony or continue exploring.'):s.chapter===2?t('عاد صقر. رُصد 280 فارسًا شرقًا و70 غربًا. شهادة سالم قيد التحقيق.','Saqr has returned. 280 riders in the east, 70 in the west. Salem’s testimony remains unverified.'):s.chapter?t('صدرت أوامرك في وادي الذئاب. تنتهي هنا الفصول القابلة للعب، ويبقى العالم مفتوحًا لك.','Your orders have gone out to Wolf Valley. The playable chapters end here. You may continue exploring.'):t('تم توزيع الفرسان بحسب أمرك. هذا مسار حرّ. لاتباع الرواية اختر خطة سعود في المجلس الأول.','Your riders are assigned. This branch continues in free exploration. Saud’s plan in the first council follows the manuscript.')}</p>`+resources+actions(s.chapter===1&&s.orders[1]==='plan2'?b('valley',t('الفصل الثالث','Chapter III'),'primary'):'',text('play','استكشف العالم','Explore'),text('rest','استرح في المخيّم','Rest at camp')))
    case 'map':return panel(t('شمال الجزيرة العربية','Northern Arabia'),map(g,n)+`<p class="small">${t('انقر على موقع لتحديد وجهتك. علامة الفرس تتبع مكانه.','Pick a landmark to navigate. The horse marker follows your mount.')}</p>`+actions(text('clear','إزالة العلامة','Clear waypoint'),text('play','عودة','Back')),'play',true)
    case 'talk':return panel(n(g.speaker),`<p>${g.dialogue[l]}</p>`+actions(b('play',t('عودة','Return'),'primary'),g.nearCouncil?text('council','المجلس','Council'):''))
    default:return ''
  }
}
export function clock(hour){return [Math.floor(hour),Math.floor(hour*60)%60].map(v=>String(v).padStart(2,'0')).join(':')}
function map(g,n){
  const x=u=>348+u*4,z=v=>362+v*3.2
  let points={...locations,horse:[g.h.x,g.h.z]}
  let labels=Object.keys(points).filter(k=>!['ibrahim','mohammed','stable'].includes(k)).map(k=>{
    let [a,c]=points[k],west=['well','oasis','gate'].includes(k)
    return `<g data-place="${k}" transform="translate(${x(a)} ${z(c)})"><path d="M0-7L6 0L0 7L-6 0Z" fill="${k===g.marker?'#d27913':'#713724'}" stroke="#fff0ba"/><text style="direction:ltr" x="${west?-12:12}" y="${k==='horse'?13:5}" text-anchor="${west?'end':'start'}">${n(k)}</text></g>`
  }).join('')
  let p=g.p
  return `<svg id="map" viewBox="0 0 700 440" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="paper"><stop stop-color="#efdeb8"/><stop offset="1" stop-color="#c4a476"/></radialGradient></defs>
  <rect width="700" height="440" fill="url(#paper)"/><rect x="9" y="9" width="682" height="422" stroke="#755532" fill="none"/>
  <g fill="none" stroke="#a6804b" opacity=".55">${Array.from({length:16},(_,i)=>`<path transform="translate(0 ${i*4})" d="M0 80 Q80 160 180 71 T390 36 T640 26 L700 0 M0 335Q119 280 260 366 T510 370 T700 301"/>`).join('')}</g>
  <path d="M360 440Q324 375 348 267 L348 90L312 0 M340 245 L100 230M348 114L611 64" fill="none" stroke="#8e6438" stroke-width="4" stroke-dasharray="7 5"/>
  <ellipse cx="92" cy="237" rx="43" ry="29" fill="#547a70"/><path d="M225 119H470V270H225Z" fill="#9c653930" stroke="#815b37" stroke-width="4" stroke-dasharray="17 2"/>
  <g fill="#a77648">${Array.from({length:7},(_,i)=>`<path transform="translate(0 ${i*19})" d="M247 130h67v12h-67ZM380 130h56v12h-56Z"/>`).join('')}</g>
  <text x="40" y="40">N</text><path d="M36 43l-9 26 9-5 9 5z" fill="#724728"/>
  ${labels}<path transform="translate(${x(p.x)} ${z(p.z)}) rotate(${-p.yaw*180/Math.PI})" fill="#00625f" stroke="#fff7c6" stroke-width="2" d="M0 11L-8-9L0-5L8-9Z"/></svg>`
}
