// Chapter three. Author's original lines with a separate English track.
// The ride to the lookout and back is the playable link between the reports.
export const valley={
  title:['السهم الذي غيّر الموازين','The Arrow That Changed the Balance'],
  hour:4+1/3,choices:[],
  shots:[
    ['saud',5,'يا عم محمد، الرجل الغريب لا أحد يمسه بسوء، جيبوه عندي وأبي أسمع كلامه بنفسي.','Uncle Mohammed, let no one harm the stranger. Bring him here. I want to hear him myself.'],
    ['saud',3,'وش اسمك؟ ومن وين جيت؟','What is your name? Where are you from?'],
    ['salem',4.1,'اسمي سالم بن راشد، وأنا تاجر قماش من تيماء.','Salem ibn Rashid. I trade in cloth, from Tayma.'],
    ['saud',3.2,'وش جابك لبئرنا قبل الفجر؟','What brought you to our well before dawn?'],
    ['salem',4.4,'يا شيخ، والله ما جيت لشر! لكن عندي خبر أخاف أقوله!','Sheikh, I meant no harm! I have news I am afraid to tell.'],
    ['saud',3.2,'تكلم ولك الأمان ما دمت صادقًا.','Tell me the truth and you are safe.'],
    ['salem',6.8,'قبل يومين، سمعت رجالًا يتكلمون عن دياركم... وكان معهم رجل يعرف مداخل قريتكم ومواضع حراستكم!','Two days ago I heard men talking about your home. One knew the ways into your village and where the guards stand!'],
    ['mohammed',2.5,'تعرف الرجل؟','Do you know him?'],
    ['salem',4.9,'ما أعرف اسمه... لكن سمعتهم ينادونه أبو ناصر.','I don’t know his name. I heard them call him Abu Nasser.']
  ],
  report:[
    ['saqr',3.1,'يا طويل العمر... علمتهم!','My sheikh… I found them!'],
    ['saud',2.6,'هات العلم يا صقر.','What news, Saqr?'],
    ['saqr',7.2,'عددهم تقريبًا 280 فارسًا، وشفت خيلًا إضافية مربوطة، لكن ما قدرت أحدد إن كان لها فرسان خارج المعسكر.','About 280 horsemen. There were other horses tethered, but I couldn’t tell if their riders were outside the camp.'],
    ['saqr',6.3,'يا شيخ، اللي يقلقني أن خيمتهم فيها رسم يشبه مخطط ديارنا، لكن ما قدرت أشوف تفاصيله.','Sheikh, what troubles me is a drawing inside their tent. It looks like a map of our lands. I couldn’t see the details.'],
    ['ibrahim',4.2,'الحين تأكدنا أن الموضوع ما هو مجرد غزو حلال!','Now we know this is more than a raid on our herds!'],
    ['mohammed',7,'اصبر يا إبراهيم. عندنا 280 فارسًا في الشرق، و70 في الغرب، لكن ما نعرف إن كانوا حلفاء ولا وش يبون بالضبط.','Patience, Ibrahim. There are 280 riders in the east and 70 in the west. We don’t know if they are allies, or what they want.']
  ],
  message:['وصلت الرقعة «مكشوفة خطتكم». تراجع خمسون فارسًا غربًا وبقي عشرون يراقبون المرتفعات. عُد إلى المجلس لسماع صقر.','The warning reached the riders. Fifty withdrew west and twenty stayed to watch the heights. Return to hear Saqr.']
}
export function startValley(s){
  if(s.chapter!==1||s.stage!=='free'||s.orders[1]!=='plan2')return false
  Object.assign(s,{chapter:2,stage:'trail',hour:valley.hour,weather:'clear'})
  return true
}
export function inspectValley(s){
  if(s.chapter!==2||s.stage!=='trail')return false
  s.stage='saqr';s.hour=4+35/60;return true
}
export function hearSaqr(s){
  if(s.chapter!==2||s.stage!=='saqr')return false
  s.stage='free';s.hour=5+35/60;s.leadership++;s.diplomacy++
  return true
}
