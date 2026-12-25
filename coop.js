/* 多人合作（老師大螢幕這一端）：1～6 人各用自己的平板作答，全隊答完一起出招。所有判定都在這裡。 */
const Coop=(()=>{
const HERO=[
 {name:'騎士',base:0,art:[0,1,2]},{name:'法師',base:1,art:[3,4,5]},{name:'射箭手',base:2,art:[6,7,8]},
 {name:'補師',base:1,file:'hero4'},{name:'忍者',base:2,file:'hero5'},{name:'格鬥家',base:0,file:'hero6'}]
// 難度：名稱、每人要打中幾下、一個人答錯扣幾顆心；魔王的血量和攻擊力都再乘 2
const MAX=6,EACH=2,FULL=15,BOSS=12,LEVEL={easy:['簡單',6,.5],normal:['普通',9,1],hard:['困難',12,1.5]},AWAY=13000,STORE='braveQuiz-coop'
const CARD={double:['雙倍攻擊','這一題全隊的攻擊變兩倍'],clue:['全隊提示','每個人都看到提示'],time:['多三十秒','這一題多 30 秒'],heart:['補藥','全隊的愛心加 2 顆']}
const DEFAULT={level:'normal',sec:0,hints:3,tips:true,strike:true,auto:false,cards:true}
let C=null,net=null,ver=Math.floor(Date.now()/100),up=null,box=null,anim=null,heard=0
const set=()=>C.set,boss=()=>C.monster===BOSS,power=()=>boss()?2:1,rounds=()=>LEVEL[set().level][1]*power()
// 一題最多扣掉「人數」顆心，所以不會一題就全滅
const harm=(wrong,n)=>Math.min(n,Math.ceil(wrong*LEVEL[set().level][2]*power()))
const foe=()=>(boss()?'魔王　':'')+names[C.monster]
const team=()=>C.players,here=p=>Date.now()-p.seen<AWAY,active=()=>team().filter(p=>p.in&&here(p))
const heroArt=k=>HERO[k].art?HERO[k].art.map(i=>art[i]):HERO[k].img??=[0,1,2].map(i=>{const im=new Image();im.src='assets/'+HERO[k].file+'-'+i+'.webp?v=4';return im})
const save=()=>{try{C?localStorage.setItem(STORE,JSON.stringify(C)):localStorage.removeItem(STORE)}catch{}}

/* ---- 出題 ---- */
let sums=[]
function timesQuestion(){
 if(!sums.length)sums=shuffle(cfg.range.flatMap(x=>seq.map(y=>[x,y])))
 const [x,y]=sums.pop()
 return{n:x*10+y,order:[],q:{type:'number',q:x+'\u00a0×\u00a0'+y+'\u00a0=\u00a0？',ans:String(x*y),opts:[],img:'',say:x+'乘以'+y+'，等於多少？',mute:false,bare:true,note:'',
  hint:y===1?'任何數乘以 1，答案都是它自己。':x+' × '+(y-1)+' = '+x*(y-1)+'，再加一個 '+x+'。'}}
}
function deal1(){
 const t=book?draw(C.t?.n):timesQuestion()
 return{n:t.n,q:t.q,order:t.order}
}
const small={}
async function shrinkPic(src){
 // 圖片縮小再傳，平板收得比較快
 if(!/^data:/.test(src)||src.length<40000)return src
 if(small[src.length+src.slice(-40)])return small[src.length+src.slice(-40)]
 const im=new Image();im.src=src;await im.decode()
 const k=Math.min(1,420/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas')
 cv.width=im.naturalWidth*k;cv.height=im.naturalHeight*k;cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height)
 return small[src.length+src.slice(-40)]=cv.toDataURL('image/webp',.75)
}
// 送給學生的題目不包含答案
async function sheet(){
 const {q,order}=C.t,opts=order.map(i=>q.opts[i]),imgs={},zy={}
 for(const s of [q.q,q.img,...opts]){if(book?.imgs?.[s])imgs[s]=await shrinkPic(book.imgs[s]);if(book?.zy?.[s])zy[s]=book.zy[s]}
 q.shown=order
 return{qid:C.qid,type:q.type,q:q.q,img:q.img||'',opts,bare:!!q.bare,imgs,zy,say:spoken(q)}
}
const zyOf=s=>s&&book?.zy?.[s]?{[s]:book.zy[s]}:{}

/* ---- 傳給學生 ---- */
const stat=()=>({v:ver,stage:C.stage,qid:C.qid,pause:C.pause,left:C.left,timed:set().sec>0,round:C.round,hearts:set().strike?C.hearts:null,hp:C.hp,max:C.max,monster:names[C.monster],
 wait:active().filter(p=>!p.done).length,tips:set().tips,zyOn,title:book?book.title:'九九乘法',boost:C.boost,
 ans:['strike','show','win','lose'].includes(C.stage)&&C.t?reveal():null})
const reveal=()=>{const q=C.t.q;return{at:C.t.order.indexOf(q.ans),text:answerText(q),note:q.note||'',zy:{...zyOf(q.note),...zyOf(answerText(q))}}}
const mine=p=>({v:p.v,sid:p.sid,role:p.role,name:HERO[p.role].name,in:p.in,done:p.done,ok:p.ok,out:p.out.map(i=>C.t?C.t.order.indexOf(i):i),tries:p.tries,qid:C.qid,
 hints:set().hints<0?-1:Math.max(0,set().hints-p.used),hint:p.hint&&C.t?{text:C.t.q.hint,zy:zyOf(C.t.q.hint)}:null,canHint:!!C.t?.q.hint,
 again:p.again&&C.t?{text:C.t.q.note||C.t.q.hint||'',zy:{...zyOf(C.t.q.note),...zyOf(C.t.q.hint)}}:null,cards:p.cards.map(k=>[k,...CARD[k]]),hits:p.hits})
const tell=p=>{p.v++;net?.send(C.code+'/to/'+p.pid,{t:'me',...mine(p)})}
const say=(pid,text)=>net?.send(C.code+'/to/'+pid,{t:'no',text})
function spread(){ver++;net?.send(C.code+'/s',stat(),true);save()}
async function sendQuestion(){const id=C.qid,s=await sheet();if(C&&C.qid===id)net?.send(C.code+'/q',s,true)}

/* ---- 學生傳來的 ---- */
function got(t,m){
 if(!C||typeof m.pid!=='string'||!/^[a-z0-9]{20}$/.test(m.pid))return
 let p=team().find(x=>x.pid===m.pid)
 if(m.t==='hello')return enter(p,m)
 if(!p)return say(m.pid,'gone')
 const back=!here(p);p.seen=Date.now()
 if(back)changed()
 if(m.t==='ping'){
  if(m.v!==p.v){p.v--;tell(p)}
  if(m.sv!==ver)net.send(C.code+'/s',stat(),true)
  if(C.t&&m.qid!==C.qid&&C.stage!=='lobby')sendQuestion()
  return
 }
 if(m.qid!==C.qid||C.stage!=='ask'||C.pause||!p.in)return
 if(m.t==='draft'&&!p.done){p.pick=clean(m.val);return}
 if(m.t==='submit'&&!p.done&&m.n===p.tries){p.pick=clean(m.val);return judge(p)}
 if(m.t==='hint'&&!p.done&&C.t.q.hint&&!p.hint&&(set().hints<0||p.used<set().hints)){p.used++;p.hint=p.hinted=true;return tell(p)}
 if(m.t==='card'&&p.cards.includes(m.k))playCard(p,m.k)
}
// 選擇題收到的是第幾個選項，數字題收到的是數字
function clean(v){
 if(C.t.q.type==='number')return/^\d{1,6}$/.test(String(v))?String(v):null
 return Number.isInteger(v)&&C.t.order[v]!=null?C.t.order[v]:null
}
function enter(p,m){
 const sid=String(m.sid||'')
 if(!/^\d{4}$/.test(sid))return say(m.pid,'學號要剛好 4 個數字。')
 const same=team().find(x=>x.sid===sid)
 if(same&&same!==p){
  if(here(same))return say(m.pid,'學號 '+sid+' 已經有人在用了，請檢查有沒有打錯。')
  if(p)C.players=team().filter(x=>x!==p)
  same.pid=m.pid;p=same // 換平板或重新進來，接回原本的角色
 }
 if(!p){
  if(C.lock)return say(m.pid,'房間已經鎖住了，請告訴老師。')
  if(team().length>=MAX)return say(m.pid,'隊伍已經滿 '+MAX+' 人了。')
  const free=shuffle(HERO.map((_,i)=>i).filter(i=>!team().some(x=>x.role===i)))
  p={pid:m.pid,sid,role:free[0],v:0,used:0,hits:0,cards:[],in:false,log:[],...blank()}
  C.players.push(p)
  if(C.stage!=='lobby'&&C.stage!=='win'&&C.stage!=='lose')toast(HERO[p.role].name+' 加入，下一題開始一起打')
  fx(520,1040,.2)
 }else p.sid=sid
 p.seen=Date.now();tell(p);changed()
 if(C.t&&C.stage!=='lobby')sendQuestion()
}
const blank=()=>({done:false,ok:false,pick:null,out:[],tries:0,hint:false,hinted:false,again:false,first:null,took:0})
function judge(p,forced){
 const q=C.t.q,right=forced??(p.pick!=null&&(q.type==='number'?Number(p.pick)===Number(q.ans):p.pick===q.ans))
 p.tries++;p.first??=right;p.took=Math.round((Date.now()-C.asked)/1000)
 if(right){p.done=p.ok=true;p.again=false}
 else if(book&&bookOpt('retry')&&forced==null){if(q.type!=='number'&&p.pick!=null)p.out.push(p.pick);p.wrong??=p.pick;p.pick=null;p.again=true}
 else p.done=true
 tell(p);changed();fx(right?700:420,right?1050:380,.12)
}
function playCard(p,k){
 const q=C.t.q
 if(k==='double'&&C.boost||k==='heart'&&(!set().strike||C.hearts>=FULL)||k==='time'&&!set().sec||k==='clue'&&!q.hint)return tell(p)
 p.cards.splice(p.cards.indexOf(k),1)
 if(k==='double')C.boost=true
 if(k==='heart')C.hearts=Math.min(FULL,C.hearts+2)
 if(k==='time')C.left+=30000
 if(k==='clue')team().forEach(x=>{x.hint=true;tell(x)})
 toast(HERO[p.role].name+' 使用「'+CARD[k][0]+'」');fx(600,1400,.3,'triangle')
 tell(p);changed();board()
}

/* ---- 戰鬥流程 ---- */
// 怪物血量＝人數 × 回合數，中途有人加入或離開時照比例調整
function rescale(){
 const n=Math.max(1,team().filter(p=>p.in).length),max=n*rounds()
 if(max===C.max)return
 C.hp=C.max?Math.max(1,Math.round(C.hp/C.max*max)):max;C.max=max
 if(C.shield)C.shield=Math.min(C.shield,n*power())
}
// 打輸再挑戰時，怪物的血量接著上次，全隊的愛心補滿
function begin(){
 if(!team().some(here))return
 const from=C.stage
 if(from==='win')C.monster=C.monster<BOSS?C.monster+1:3
 if(from!=='lose')Object.assign(C,{hp:0,max:0,shield:0,shieldUsed:false})
 Object.assign(C,{hearts:0,base:0,round:0,boost:false,lock:from==='lobby'?true:C.lock})
 team().forEach(p=>{p.life=false})
 deck=[];sums=[];shut();scene(C.monster-3);play(C.monster);next()
 if(boss())toast('魔王關卡！血量兩倍，攻擊力也兩倍')
}
// 每個人上場時帶 2 顆心進來，中途加入的人也一樣
function bringHearts(){team().forEach(p=>{if(p.in&&!p.life){p.life=true;C.hearts=Math.min(FULL,C.hearts+EACH);C.base+=EACH}})}
function next(){
 anim=null;Speak.stop()
 team().forEach(p=>Object.assign(p,blank(),{in:here(p)||p.in,wrong:undefined}))
 team().forEach(p=>{if(!here(p))p.in=false})
 if(!team().some(p=>p.in))return waitTeam()
 rescale();bringHearts()
 C.t=deal1();C.qid=(C.qid||0)+1;C.round++;C.stage='ask';C.pause=false;C.boost=false;C.left=set().sec*1000;C.asked=Date.now();C.ready=0
 sendQuestion();team().forEach(tell);spread();board()
 if(prefs.auto)Speak.start('q')
}
function waitTeam(){toast('還沒有學生連上，請等一下');C.stage=C.round?'show':'lobby';spread();board()}
function finish(early){
 if(C.stage!=='ask')return
 const crew=team().filter(p=>p.in),hits=crew.filter(p=>p.ok),q=C.t.q
 // 第一次就答錯、或時間到還沒答的人，怪物會反擊；斷線、或老師提早公布時還沒答的不算
 const wrong=crew.filter(p=>p.first==null?!early&&here(p):!p.first).length
 crew.forEach(p=>{p.done=true})
 C.log.push({at:Date.now(),round:C.round,book:book?book.title:'九九乘法',q:text(q.q),ans:text(answerText(q)),
  rows:crew.map(p=>({sid:p.sid,pick:p.ok&&!p.wrong&&p.tries?text(answerText(q)):p.wrong!=null||p.pick!=null?text(q.type==='number'?p.pick??p.wrong:q.opts[p.wrong??p.pick]):'沒有作答',first:!!p.first,ok:p.ok,sec:p.took,hint:p.hinted}))})
 hits.forEach(p=>p.hits++)
 if(book&&crew.some(p=>!p.first))again(C.t)
 C.stage='strike'
 const dmg=set().strike?harm(wrong,crew.length):0
 anim={t:performance.now()+350,list:hits.map(p=>p.role),hit:0,counter:dmg,bitten:false,all:hits.length===crew.length&&crew.length>0}
 if(anim.all&&set().cards){
  const least=Math.min(...crew.map(p=>p.cards.length)),lucky=shuffle(crew.filter(p=>p.cards.length===least&&least<2))[0]
  if(lucky){const pool=Object.keys(CARD).filter(k=>(k!=='time'||set().sec)&&(k!=='heart'||set().strike));if(set().strike&&C.hearts<=C.base/2)pool.push('heart','heart') // 愛心剩不到一半時，比較容易拿到補藥
   lucky.cards.push(pool[Math.floor(Math.random()*pool.length)]);anim.gift=lucky.role}
 }
 team().forEach(tell);spread();board();fx(hits.length?640:350,hits.length?1060:220,.25)
}
const GAP=420,FLY=420
const volleyEnd=()=>anim.list.length?anim.t+(anim.list.length-1)*GAP+FLY+650:anim.t+300
function strikeTick(now){
 const A=anim
 while(A.hit<A.list.length&&now>=A.t+A.hit*GAP+FLY){
  let n=C.boost?2:1;A.hit++
  if(C.shield){C.shield=Math.max(0,C.shield-n);fx(1300,500,.18,'triangle');if(!C.shield)toast('護盾打破了！')}
  else{C.hp=Math.max(0,C.hp-n);fx(180,28,.36,'triangle',.4)}
  bars()
 }
 const end=volleyEnd()
 if(now<end)return
 if(A.counter&&C.hp>0){
  if(!A.bitten&&now>=end+450){A.bitten=true;C.hearts=Math.max(0,C.hearts-A.counter);fx(260,60,.4,'sawtooth',.12);bars()}
  if(now<end+1300)return
 }
 anim=null
 if(C.hp<=0){C.stage='win';wonAt=now;C.wins=(C.wins||0)+1;fx(300,1050,.46,'triangle');play(0)}
 else if(C.hearts<=0)C.stage='lose'
 else{
  C.stage='show';C.shown=now
  if(!C.shieldUsed&&C.hp<=C.max/2){C.shieldUsed=true;C.shield=team().filter(p=>p.in).length*power();toast('怪物張開護盾！先一起打破護盾')}
 }
 if(A.gift!=null&&C.stage==='show')toast('全隊答對！'+HERO[A.gift].name+' 得到一張道具卡')
 spread();board()
}
let lastTick=0,lastHere=''
setInterval(()=>{
 const now=performance.now(),dt=now-lastTick;lastTick=now
 if(!C||state!=='coop'&&!box)return
 const who=team().map(p=>+here(p)).join('')
 if(who!==lastHere){lastHere=who;changed()}
 if(C.stage==='strike'&&anim)return strikeTick(now)
 if(C.pause)return
 if(C.stage==='show'&&set().auto&&now-C.shown>7000)return next()
 if(C.stage!=='ask')return
 if(set().sec){
  C.left-=dt;const el=document.getElementById('coClock'),s=Math.max(0,Math.ceil(C.left/1000))
  if(el&&el.textContent!==s+' 秒')el.textContent=s+' 秒'
  if(C.left<=0)return finish()
 }
 // 全隊都交了，停一下讓最後一位看到「已送出」再出招；斷線的人不用等
 const crew=active()
 if(crew.length&&crew.every(p=>p.done)){C.ready||=now;if(now-C.ready>700)finish()}else C.ready=0
},60)

/* ---- 老師的操作：大螢幕按鈕和老師手機共用 ---- */
const DO={
 start:()=>{if(C.stage==='lobby')begin()},
 next:()=>{if(C.stage==='show')next();else if(C.stage==='win'||C.stage==='lose')begin()},
 monster:n=>{if(C.stage==='lobby'&&Number.isInteger(n)&&n>=3&&n<=BOSS){C.monster=n;changed();lobby()}},
 pause:()=>{if(C.stage==='ask'){C.pause=!C.pause;Speak.stop();if(C.pause)track?.pause();else play(C.monster);spread();board()}},
 more:n=>{if(C.stage==='ask'&&set().sec&&[10,20,30].includes(n)){C.left+=n*1000;spread()}},
 reveal:()=>{if(C.stage==='ask'){C.pause=false;finish(true)}},
 skip:()=>{if(C.stage==='ask'){if(book)deck.push(C.t.n);C.round--;next()}},
 lock:()=>{C.lock=!C.lock;changed()},
 kick:sid=>{const p=team().find(x=>x.sid===sid);if(!p)return;say(p.pid,'gone');C.players=team().filter(x=>x!==p);if(C.stage!=='lobby')rescale();changed();bars()},
 right:sid=>{const p=team().find(x=>x.sid===sid);if(p&&p.in&&!p.done&&C.stage==='ask'){p.pick=C.t.q.type==='number'?C.t.q.ans:C.t.q.ans;judge(p,true)}},
 wrong:sid=>{const p=team().find(x=>x.sid===sid);if(p&&p.in&&!p.done&&C.stage==='ask')judge(p,false)},
 set:([k,v])=>{const ok={level:x=>LEVEL[x],sec:x=>[0,20,30,60,90].includes(x),hints:x=>[-1,0,1,3].includes(x),tips:x=>typeof x==='boolean',strike:x=>typeof x==='boolean',auto:x=>typeof x==='boolean',cards:x=>typeof x==='boolean'}[k]
  if(ok?.(v)){C.set[k]=v;prefs.coop=C.set;savePrefs();if(k==='level'&&C.max)rescale();changed();team().forEach(tell);if(box)lobby()}},
 lobby:()=>{if(C.stage==='win'||C.stage==='lose'){if(C.stage==='win')C.monster=C.monster<BOSS?C.monster+1:3;C.stage='lobby';C.t=null;C.lock=false;spread();lobby()}},
 save:()=>exportLog(),
 end:()=>end()
}
function act(k,v){if(C&&Object.hasOwn(DO,k))DO[k](v)}
function changed(){spread();heroNames();if(box)crewList()}

/* ---- 課後紀錄 ---- */
async function exportLog(){
 if(!C?.log.length)return toast('還沒有作答紀錄')
 if(!window.XLSX)await Zhuyin.script('vendor/xlsx.full.min.js')
 const by={},one=[]
 for(const L of C.log)for(const r of L.rows){
  const s=by[r.sid]??={n:0,first:0,ok:0,hint:0,sec:0};s.n++;s.first+=r.first;s.ok+=r.ok;s.hint+=r.hint;s.sec+=r.sec
  one.push([new Date(L.at).toLocaleString('zh-TW',{hour12:false}),L.book,r.sid,L.q,L.ans,r.pick,r.first?'是':'否',r.ok?'是':'否',r.hint?'有':'',r.sec])
 }
 const wb=XLSX.utils.book_new(),add=(name,rows,w)=>{const s=XLSX.utils.aoa_to_sheet(rows);s['!cols']=w.map(wch=>({wch}));XLSX.utils.book_append_sheet(wb,s,name)}
 add('每人總表',[['學號','作答題數','第一次就答對','最後答對','第一次答對率','用提示的題數','平均作答秒數'],...Object.keys(by).sort().map(k=>{const s=by[k];return[k,s.n,s.first,s.ok,Math.round(s.first/s.n*100)+'%',s.hint,Math.round(s.sec/s.n)]})],[8,10,14,10,14,14,14])
 add('逐題紀錄',[['時間','題本','學號','題目','正確答案','學生的答案','第一次就答對','最後答對','用提示','作答秒數'],...one],[20,16,8,40,20,20,14,10,8,10])
 const d=new Date(),z=n=>String(n).padStart(2,'0')
 XLSX.writeFile(wb,'解題大冒險紀錄_'+d.getFullYear()+z(d.getMonth()+1)+z(d.getDate())+'_'+z(d.getHours())+z(d.getMinutes())+'.xlsx')
}

/* ---- 房間 ---- */
const text=s=>/^https?:/.test(s)||book?.imgs?.[s]?'（圖片）':Zhuyin.plain(s)
const link=()=>new URL('join.html#'+C.code,location.href).href
function connect(){
 net?.close();up=null
 net=Link.join([C.code+'/up'],(t,m)=>got(t,m),on=>{up=on;netLine()})
 spread()
}
function netLine(){const el=box?.querySelector('.net');if(el){el.textContent=up===null?'連線中，請等一下…':up?'可以掃描加入了。':'大螢幕連不上網路中繼站，請檢查網路。';el.classList.toggle('bad',up===false)}}
function open(){
 if(!C){
  C={code:Link.secret(6),book:prefs.current||'',players:[],stage:'lobby',set:{...DEFAULT,...prefs.coop},monster:3,lock:false,log:[],qid:0,at:Date.now()}
  connect()
 }
 enterScreen();lobby()
}
function lobby(){
 state='coop';hit=null;scene(C.monster-3);play(2);ui.innerHTML=''
 if(!box){box=document.createElement('section');box.id='coop';document.body.append(box)}
 const pickOne=(k,list)=>list.map(([v,s])=>'<button class="'+(set()[k]===v?'gold':'dark')+'" onclick="Coop.act(\'set\','+esc(JSON.stringify([k,v]))+')">'+s+'</button>').join('')
 const line=(s,b,half)=>'<div class="coLine'+(half?' half':'')+'"><span>'+s+'</span><div class=acts>'+b+'</div></div>',yn=[[true,'開'],[false,'關']]
 box.innerHTML='<header><h1>多人合作　<small>題本：'+esc(book?book.title:'九九乘法')+'</small></h1><div class=acts>'+btn('老師手機','Remote.open()','green')+(C.log.length?btn('下載紀錄','Coop.act(\'save\')','dark'):'')+btn('回首頁','Coop.askLeave()','gold')+'</div></header>'
 +'<div class=coMain><div class=coJoin><div class=qr></div><p>用平板掃描加入<br>或打開網址，輸入代碼</p><b class=code>'+C.code.toUpperCase()+'</b><button class=dark onclick="Coop.copy(this)">複製加入網址</button><p class="now net"></p></div>'
 +'<div class=coSide><div class=crew></div><div class=acts id=coGo></div>'
 +'<div class=coSet>'+line('怪物','<select aria-label="怪物" onchange="Coop.act(\'monster\',+this.value)">'+names.slice(3).map((s,i)=>'<option value='+(i+3)+(i+3===C.monster?' selected':'')+'>'+(i+3===BOSS?'魔王　':(i+1)+'　')+s+'</option>').join('')+'</select>',1)+line('難度',pickOne('level',Object.keys(LEVEL).map(k=>[k,LEVEL[k][0]])),1)+'<p class=rule></p>'
 +line('每題限時',pickOne('sec',[[0,'不限時'],[20,'20 秒'],[30,'30 秒'],[60,'60 秒'],[90,'90 秒']]))
 +line('每人提示次數',pickOne('hints',[[0,'不給'],[1,'1 次'],[3,'3 次'],[-1,'不限']]))
 +line('怪物反擊',pickOne('strike',yn),1)+line('全隊答對，送道具卡',pickOne('cards',yn),1)
 +line('溫馨小提醒',pickOne('tips',yn),1)+line('換下一題',pickOne('auto',[[false,'老師按'],[true,'自動']]),1)+'</div></div></div>'
 crewList();netLine()
 ;(async()=>{if(!window.qrcode)await Zhuyin.script('vendor/qrcode.js');const q=qrcode(0,'M');q.addData(link());q.make();const el=box?.querySelector('.qr');if(el)el.innerHTML=q.createSvgTag({cellSize:6,margin:2,scalable:true})})().catch(()=>{})
}
function crewList(){
 const el=box?.querySelector('.crew');if(!el)return
 el.innerHTML=Array.from({length:MAX},(_,i)=>{const p=team()[i];return p?'<div class="mate'+(here(p)?'':' away')+'"><img src="'+heroArt(p.role)[0].src+'" alt=""><b>'+HERO[p.role].name+'</b>'+(here(p)?'':'<small>斷線</small>')+'</div>':'<div class="mate empty"><b>等人加入</b></div>'}).join('')
 const n=team().filter(here).length
 box.querySelector('.rule').textContent=rule(Math.max(1,n))
 box.querySelector('#coGo').innerHTML=(n?btn('開始冒險（'+n+' 人）','Coop.act(\'start\')','green big'):'<button class="dark big" disabled>等學生加入</button>')+btn(C.lock?'房間已鎖住':'鎖住房間','Coop.act(\'lock\')',C.lock?'gold':'dark')
}
// 用現在的人數算給老師看
function rule(n){
 const bite=[1,2].filter(k=>k<=n).map(k=>k+' 人'+(k>1?'':'答錯')+'扣 '+harm(k,n)+' 顆')
 return n+' 人：怪物 '+n*rounds()*10+' HP，'+(set().strike?'愛心 '+n*EACH+' 顆，'+bite.join('，')+'，補藥最多加到 '+FULL+' 顆':'怪物不反擊，不會扣愛心')
}
function shut(){box?.remove();box=null}
function copy(b){const s=link();(navigator.clipboard?.writeText(s)??Promise.reject()).then(()=>b.textContent='已複製').catch(()=>{b.textContent=s})}
function askLeave(){
 if(document.getElementById('coLeave'))return
 const el=document.createElement('div');el.id='coLeave';el.className='coAsk'
 el.innerHTML='<div><h2>結束多人遊戲？</h2><p>學生的畫面會關閉，作答紀錄也會清除。'+(C?.log.length?'需要紀錄的話，請先下載。':'')+'</p><div class=acts>'+(C?.log.length?btn('下載紀錄','Coop.act(\'save\')','green'):'')+btn('繼續遊戲','this.closest(\'.coAsk\').remove()','gold')+btn('結束','Coop.act(\'end\')','dark')+'</div></div>'
 document.body.append(el)
}
function end(){
 document.getElementById('coLeave')?.remove();shut();anim=null
 if(net&&C){C.stage='bye';net.send(C.code+'/s',{v:++ver,stage:'bye'},true);net.forget(C.code+'/q');const old=net,code=C.code;setTimeout(()=>{old.forget(code+'/s');setTimeout(()=>old.close(),500)},4000)}
 net=null;C=null;save();home()
}

/* ---- 大螢幕畫面 ---- */
const heart=n=>'<div class=hearts>'+'<i class=on>♥</i>'.repeat(n)+'<i>♥</i>'.repeat(Math.max(0,C.base-n))+'</div>'
function bars(){
 const h=ui.querySelector('.coHud');if(!h||!C)return
 h.innerHTML='<div class=fighter><span style="float:right">第 '+C.round+' 回合</span>全隊'+(set().strike?'愛心　<b class=count>'+C.hearts+'</b>':'')+(C.boost?'　<b class=boost>攻擊 ×2</b>':'')+(set().strike?heart(C.hearts):'')+'</div><div class="fighter enemy"><span style="float:right">'+C.hp*10+' / '+C.max*10+' HP</span>'+foe()+(C.shield?'　<b class=shield>護盾 '+C.shield+'</b>':'')+'<div class=bar><i class=on style="flex:none;width:'+C.hp/C.max*100+'%"></i></div></div>'
}
let labels=[]
function heroNames(){labels=C?team().map(p=>({role:p.role,on:here(p),in:p.in,done:p.done,again:p.again})):[]}
function board(){
 if(!C||C.stage==='lobby')return
 shut();state='coop';heroNames()
 const {q,order}=C.t||{},open=C.stage!=='ask',win=C.stage==='win',lose=C.stage==='lose'
 if(win||lose){
  ui.innerHTML='<div class=banner>'+(win?'全隊勝利！':'再接再厲！')+'</div><div class="menu celebration"><h2>'+(win?'✦　大家一起打敗了 '+names[C.monster]+'　✦':'接關時，'+names[C.monster]+' 還剩 '+C.hp*10+' HP')+'</h2>'+row(btn(win?(C.monster===BOSS-1?'挑戰魔王':'下一隻怪物'):'接著打','Coop.act(\'next\')','gold')+btn('調整設定','Coop.act(\'lobby\')','green')+btn('下載紀錄','Coop.act(\'save\')','dark'))+'</div>'
  return
 }
 const shown=order.map((i,k)=>'<button tabindex=-1 class="'+(open?i===q.ans?'yes':'no':'')+'"><b>'+(k+1)+'</b><span data-fit="44,20"><i>'+rich(q.opts[i],q.bare)+'</i></span></button>').join('')
 const pics=order.some(i=>book?.imgs?.[q.opts[i]]||/^https?:/.test(q.opts[i]))
 q.shown=order
 ui.innerHTML='<div class="hud coHud"></div><div class="panel bk"><div class="question mid"><div id=status>'+(open?'':'用平板作答，全隊答完就出招　')+'<span id=coClock></span></div>'
 +(open&&q.note?'<div class="ask2 kai"><div class=qtext data-fit="40,22"><div>'+rich(q.note)+'</div></div></div>':ask(q,book?q.img?42:50:92,24))
 +row(C.stage==='show'?btn('下一題','Coop.act(\'next\')','green')+zyBtn():C.stage==='ask'?(spoken(q)?Speak.button('q','唸題目',spoken(q)):'')+zyBtn()+btn('公布答案','Coop.act(\'reveal\')','gold')+btn('暫停','Coop.act(\'pause\')','dark'):'')+'</div>'
 +(q.type==='number'?'<div class=coNum>'+(open?esc(q.ans):'？')+'</div>':'<div class="opts kai coShow n'+order.length+(pics?' pics':'')+'">'+shown+'</div>')+'</div>'
 +(C.pause?'<div class=box><h2>暫停中</h2>'+row(btn('繼續','Coop.act(\'pause\')','green')+btn('老師手機','Remote.open()','gold'))+'</div>':'')
 bars();fitText(ui)
}
const SPOT=[[[330,378]],[[190,378],[430,378]],[[120,378],[320,378],[520,378]],[[130,286],[340,286],[230,388],[450,388]],[[100,284],[290,284],[480,284],[195,388],[395,388]],[[90,284],[285,284],[480,284],[170,388],[365,388],[560,388]]]
function drawHero(role,pose,x,y,h){
 const im=heroArt(role)[pose];if(!im.naturalWidth)return
 const r=im.naturalWidth/im.naturalHeight,H=Math.min(h,h*1.45/r),W=H*r
 oval(x,y,W*.36,h*.055,'#100e285c',0);sprite(im,x-W/2,y-H,W,H)
}
function paintScene(now){
 c.clearRect(0,0,1280,720);c.lineJoin=c.lineCap='round'
 if(!C||C.stage==='lobby')return
 const crew=labels.filter(p=>p.in),n=Math.max(1,crew.length),spots=SPOT[Math.min(MAX,n)-1],size=n<4?205:142,t=now/1000,M=C.monster,mx=1010
 if(C.stage==='win'){
  c.fillStyle='#08143d55';c.fillRect(0,0,1280,520)
  for(let m=0;m<26&&!cfg.light;m++)ray(640,321,m*2*pi/26+t*.09,740,17,'#fff9c122')
  crew.forEach((p,i)=>drawHero(p.role,1,640+(i-(n-1)/2)*Math.min(210,1120/n),500-Math.abs(sin(t*4+i))*(cfg.light?0:22),250))
  return
 }
 const A=anim,end=A?volleyEnd():0,bite=A?.counter&&C.hp>0?clamp((now-end)/450)*(1-smooth((now-end-450)/500)):0
 const struck=A&&A.hit&&now-(A.t+(A.hit-1)*GAP+FLY)<240
 const fade=C.hp<=0&&A?clamp((now-end+650)/600):0
 actor(M,mx-bite*330,381+fade*40,M===12?1.25:1.08,-1,bite,struck,false,1-fade)
 if(C.shield){c.save();c.globalAlpha=.5+.15*sin(t*3);oval(mx,278,128,128,'#7fd8ff44',6,'#c9f3ff');c.restore();label('護盾 '+C.shield,mx,140,30,'#c9f3ff')}
 crew.forEach((p,i)=>{
  const [x,y]=spots[i]||spots[0],k=A?A.list.indexOf(p.role):-1,e=k<0?-1:now-(A.t+k*GAP),go=e>=0&&e<FLY+300
  const lunge=go&&HERO[p.role].base===0&&!cfg.light?smooth(e/FLY)*(1-smooth((e-FLY)/300))*(mx-x-150):0
  const hurt=bite>.6||A?.bitten&&now-end<1100
  c.save();if(!p.on)c.globalAlpha=.35
  drawHero(p.role,hurt?2:go?1:0,x+lunge,y+(cfg.light?0:sin(t*3.4+i)*2.2),size);c.restore()
  label(HERO[p.role].name,x,y+20,20)
  if(C.stage==='ask')label(!p.on?'斷線':p.done?'✓':p.again?'再試':'…',x,y-size-6,p.done?38:26,p.done?'#8dffb5':'#fff')
 })
 if(A?.bitten&&now-end<1300)label('−'+A.counter+' ♥',330,150-(now-end-450)*.03,64,'#ff8fa6')
 if(A)A.list.forEach((role,k)=>{const e=now-(A.t+k*GAP);if(e>=0&&e<FLY+400){const b=HERO[role].base;hitLabel(b,mx-700,mx,clamp(e/FLY),e-FLY,b===0,e,role)}})
}
// 沿用原本的招式特效；護盾還在時不顯示扣血
function hitLabel(b,x,y,p,r,close,e,role){
 if(r>=0||role<3||close)return magic(b,x,y,1,p,r,false,close,e)
 // 補師丟愛心、忍者丟手裡劍
 const q=clamp((p-.1)/.9),X=x+92+q*568,Y=262-sin(q*pi)*44,healer=role===3
 ray(X,Y,pi,150*q+20,healer?17:9,healer?'#ff9ccbaa':'#cfe3ffaa')
 group(X,Y,healer?0:e*.035,()=>{
  if(healer){c.scale(1.25,1.25);path('M0 26C-46 -4 -26 -36 0 -14C26 -36 46 -4 0 26Z','#ff5f9f',5,'#fff')}
  else path('M0 -40L9 -9L40 0L9 9L0 40L-9 9L-40 0L-9 -9Z','#dfe9f7',4,'#2a3658')
 })
}
const stepSolo=step
step=now=>{if(state!=='coop')return stepSolo(now);requestAnimationFrame(step);paintScene(now)}

/* ---- 給老師手機 ---- */
function phone(){
 if(!C)return null
 return{stage:C.stage,pause:C.pause,lock:C.lock,code:C.code.toUpperCase(),timed:set().sec>0,qid:C.qid,round:C.round,hp:C.hp*10+' / '+C.max*10,hearts:set().strike?C.hearts:null,foe:foe(),monster:C.monster,monsters:C.stage==='lobby'?names.slice(3):[],rule:rule(Math.max(1,team().filter(here).length)),set:set(),log:C.log.length,
  crew:team().map(p=>({sid:p.sid,name:HERO[p.role].name,on:here(p),in:p.in,done:p.done,ok:p.ok,tries:p.tries,hint:p.hinted,
   pick:p.pick==null?'':C.t?(C.t.q.type==='number'?p.pick:'第 '+(C.t.order.indexOf(p.pick)+1)+' 個　'+text(C.t.q.opts[p.pick])):''}))}
}
// 大螢幕不小心重新整理時，接著原本的房間
Library.ready.then(()=>{
 let old;try{old=JSON.parse(localStorage.getItem(STORE))}catch{}
 if(!old||Date.now()-Math.max(old.at,old.asked||0)>6*3600e3||(old.book||'')!==(prefs.current||''))return
 C=old;C.players.forEach(p=>{p.seen=0;p.v+=50});if(C.stage==='strike')C.stage='show';C.pause=C.stage==='ask';C.set={...DEFAULT,...C.set};C.base??=EACH*C.players.length
})
function restore(){
 if(!C||net)return
 connect();if(C.stage==='lobby')lobby();else{scene(C.monster-3);if(C.t)sendQuestion();board()}
}
addEventListener('beforeunload',save)
return{open,act,askLeave,copy,phone,restore,get on(){return!!C},question:()=>C?.t&&C.stage!=='lobby'?C.t:null}
})()
