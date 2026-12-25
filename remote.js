/* 老師手機（大螢幕這一端）：手機掃描後看得到答案，也能控制遊戲。
   QR Code 只能配對一次：手機自己產生一組密鑰交給大螢幕，之後答案和指令都只走那組密鑰的頻道，
   所以學生事後拿 QR Code 的照片也打不開答案。 */
const Remote=(()=>{
let key='',net=null,waiting=null,online=false,seen=0,sig='',bookSig='',box=null
try{key=localStorage.getItem('braveQuiz-phone')||''}catch{}
const text=s=>/^https?:/.test(s)||book?.imgs?.[s]?'（圖片）':Zhuyin.plain(s)
const phoneOn=()=>online&&Date.now()-seen<40000

/* ---- 把現在的畫面整理給手機 ---- */
function card(t){
 const q=t.q
 return{q:text(q.q),pic:q.img&&!/^https?:|\./.test(q.img)?q.img:'',ans:text(answerText(q)),
  opts:t.order.map(i=>text(q.opts[i])),at:t.order.indexOf(q.ans),out:(t.out||[]).map(i=>t.order.indexOf(i)),hint:q.hint||'',note:q.note||''}
}
const times=(x,y)=>({q:x+' × '+y,ans:String(x*y),opts:[],at:-1,out:[]})
function next(){
 if(!book||mode===1)return null
 const q=book.questions[deck.find(n=>n!==cur.n)]
 return q?{q:text(q.q),ans:text(answerText(q))}:null
}
const lastOf=s=>[...ui.querySelectorAll(s)].pop()
const mainButton=()=>['hint','pause','leaving'].includes(state)?lastOf('.box .green:not(.fightBtn)'):['end','draw'].includes(state)?ui.querySelector('.celebration .gold,.box .gold'):null
function snap(){
 if(state==='coop')return coop()
 const inFight=['battle','attack','calm','double','hint','pause','leaving'].includes(state)
 const s={state,title:book?book.title:'九九乘法',zy:zyOn,music:cfg.music,sound:cfg.sound,main:mainButton()?.textContent||''}
 if(inFight){
  s.sides=mode===1?pair.map(t=>book?card(t):times(t.x,t.y)):[book?card(cur):times(a,b)]
  s.next=next();s.canHint=s.sides.map((_,i)=>cfg.hint&&(!book||!!s.sides[i].hint))
  s.hp=hp.map((n,i)=>names[id[i]]+' '+n);s.level=mode===2?lv+1:0
  const root=state==='battle'?ui:lastOf('.box')
  s.say=root?[...root.querySelectorAll('.spk')].map(b=>[b.dataset.k,b.textContent]):[]
 }else if(state==='home'){s.modes=modes.map((m,i)=>[i,m]).filter(([i])=>i!==1||!book||book.pk);s.books=Library.list();s.using=book?book.id:''}
 else if(state==='pick')s.heroes=names.slice(0,3).map((n,i)=>[i,n]).filter(([i])=>!(mode===1&&turn===1&&i===id[0]))
 if(inFight||state==='pick')s.fight=fightLabel(mode)
 s.tok=[state,mode,turn,s.level||0,...(s.sides||[]).map(x=>x.q+x.at)].join('|')
 return s
}
function coop(){
 const t=Coop.question(),p=Coop.phone(),s={state,title:book?book.title:'九九乘法',zy:zyOn,music:cfg.music,sound:cfg.sound,main:'',coop:p}
 if(t){s.sides=[card(t)];s.say=[...ui.querySelectorAll('.spk')].map(b=>[b.dataset.k,b.textContent]);const q=book&&p.stage!=='win'?book.questions[deck.find(n=>n!==t.n)]:null;s.next=q?{q:text(q.q),ans:text(answerText(q))}:null}
 s.tok=['coop',p?.stage,p?.qid].join('|')
 return s
}
function push(force){
 if(!net)return
 const s=snap(),now=JSON.stringify(s),list=book?book.id:'99'
 if(force||now!==sig){sig=now;net.send(key+'/now',s,true)}
 if(force||list!==bookSig){bookSig=list;net.send(key+'/book',{list:book?book.questions.map(q=>[text(q.q),text(answerText(q))]):[]},true)}
}

/* ---- 手機傳來的指令，只認得這幾種 ---- */
const fresh=i=>state==='battle'&&(i===0||mode===1&&i===1)&&!(mode===1&&duelTick(performance.now()))
const DO={
 pause:()=>pauseGame(),
 main:()=>mainButton()?.click(),
 coop:([k,v])=>state==='coop'?Coop.act(k,v):state==='home'&&k==='open'&&(Library.close(),shut(),Coop.open()),
 home:()=>{if(state==='coop')return Coop.act('end');if(state!=='home'){document.getElementById('leaveBox')?.remove();home()}},
 mode:i=>{if(state==='home'&&modes[i]&&(i!==1||!book||book.pk)){Library.close();shut();pick(i,0)}},
 hero:i=>{if(state==='pick'&&[0,1,2].includes(i))choose(i)},
 book:async v=>{if(state==='home'&&Library.list().some(b=>b[0]===v))await Library.use(v)},
 hint:i=>{if(fresh(i)&&cfg.hint&&(!book||(mode===1?pair[i]:cur).q.hint))hint(i)},
 say:k=>{if([...ui.querySelectorAll('.spk')].some(b=>b.dataset.k===k))Speak.toggle(k)},
 zy:()=>flipZy(),music:()=>switchAudio('music'),sound:()=>switchAudio('sound'),
 fight:()=>{if(state!=='coop'&&state!=='home')flipFight()},
 skip:i=>{
  if(!fresh(i))return
  Speak.stop()
  if(mode===1){deal(i);duel();last=performance.now()}
  else{if(book)deck.push(cur.n);question()}
 },
 right:i=>judge(i,true),wrong:i=>judge(i,false)
}
// 學生用說的或用指的回答時，由老師判定
function judge(i,ok){
 if(!fresh(i))return
 if(mode===1){
  const t=pair[i]
  if(book){t.pick=ok?t.q.ans:-1;t.value=ok?t.q.ans:'x'}else t.value=ok?String(t.x*t.y):'x'
  submitSide(i,false)
 }else if(book)ok?strike(true,false,cur.q):miss(false,null)
 else{input=ok?String(a*b):'x';attack(false)}
}
async function command(m){
 const act=Object.hasOwn(DO,m.do)?DO[m.do]:null
 // 畫面已經換了（例如學生剛好先作答），舊的指令就不做，免得判到下一題
 if(act&&(m.tok===snap().tok||['home','zy','music','sound','fight'].includes(m.do)))try{await act(m.v)}catch(e){console.error(e)}
 push(true)
}

/* ---- 連線與配對 ---- */
function listen(){
 net?.close();net=null;online=false;sig=bookSig=''
 if(!key)return
 net=Link.join([key+'/do',key+'/hi'],(t,m)=>{seen=Date.now();if(t.endsWith('/do'))command(m);else if(m.first)push(true);status()},up=>{online=up;status()})
 push(true)
}
function claim(m){
 if(!/^[a-z0-9]{24}$/.test(m.key||''))return
 if(net&&key){net.forget(key+'/now');net.forget(key+'/book')}
 const old=net;net=null;key=m.key;seen=Date.now()
 try{localStorage.setItem('braveQuiz-phone',key)}catch{}
 setTimeout(()=>old?.close(),800)
 listen();seen=Date.now();shut();toast('老師手機連上了')
}
let pairUp=null
function status(){
 const el=box?.querySelector('.now');if(!el)return
 el.classList.toggle('bad',pairUp===false)
 el.textContent=pairUp===null?'連線中，請等一下…':pairUp===false?'大螢幕連不上網路中繼站，請檢查網路。':phoneOn()?'已經有一支手機連線中。再掃描會換成新的手機。':'可以掃描了。'
}
async function open(){
 if(box)return
 const code=Link.secret(12),url=new URL('teacher.html#r='+code,location.href).href
 box=document.createElement('section');box.id='remote'
 box.innerHTML='<div><h2>老師手機</h2><p>請用老師自己的手機掃描，就能看答案、控制遊戲。連上後這個畫面會自動關閉，答案只會出現在手機上。</p><p>QR Code 只能用一次，學生之後再掃也看不到答案。</p><p class=now></p><button class=gold>關閉</button></div>'
 box.querySelector('button').onclick=shut;document.body.append(box)
 pairUp=null;status()
 waiting=Link.join([code+'/claim'],(t,m)=>claim(m),up=>{pairUp=up;status()})
 try{
  if(!window.qrcode)await Zhuyin.script('vendor/qrcode.js')
  const q=qrcode(0,'M');q.addData(url);q.make();box?.insertAdjacentHTML('afterbegin',q.createSvgTag({cellSize:6,margin:3,scalable:true}))
 }catch{pairUp=false;status()}
}
function shut(){waiting?.close();waiting=null;box?.remove();box=null}
setInterval(()=>{push();status()},250)
Library.ready.then(listen)
return{open}
})()
