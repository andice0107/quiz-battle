/* 學生平板：輸入 4 碼學號加入、作答。對錯和血量都由大螢幕判定，這裡只顯示。 */
const main=document.getElementById('main'),bar=document.getElementById('bar'),veil=document.getElementById('veil')
const FACE=['assets/img12.webp','assets/img15.webp','assets/img18.webp','assets/hero4-0.webp?v=4','assets/hero5-0.webp?v=4','assets/hero6-0.webp?v=4']
let pid='',sid='',code='',net=null,S=null,Q=null,me=null,up=false,pick=null,sent=0,askedAt=0,moved=0,typed='',leftAt=0,zy=null,note=''
try{pid=localStorage.getItem('braveQuiz-pid')||'';sid=sessionStorage.getItem('braveQuiz-sid')||''}catch{}
if(!/^[a-z0-9]{20}$/.test(pid)){pid=Link.secret(20);try{localStorage.setItem('braveQuiz-pid',pid)}catch{}}
const wait=(html,extra='')=>{main.innerHTML='<div class=wait>'+html+extra+'</div>'}
const send=o=>net?.send(code+'/up',{pid,...o})
const face=()=>'<img src="'+FACE[me.role]+'" alt="">'

function start(){
 const m=location.hash.slice(1).toLowerCase()
 if(/^[a-z0-9]{6}$/.test(m)){code=m;return askSid()}
 bar.hidden=true
 main.innerHTML='<form class=wait><p>輸入大螢幕上的代碼</p><input maxlength=6 autocapitalize=characters autocomplete=off autofocus><p class=bad></p><button class=green>下一步</button></form>'
 main.querySelector('form').onsubmit=e=>{e.preventDefault();const v=main.querySelector('input').value.trim().toLowerCase();if(/^[a-z0-9]{6}$/.test(v)){location.hash=v;code=v;askSid()}else main.querySelector('.bad').textContent='代碼是 6 個英文字母或數字'}
}
// 只有數字鍵，不能打其他文字
function askSid(why=''){
 net?.close();net=null;S=Q=me=null;bar.hidden=veil.hidden=true;typed=''
 main.innerHTML='<div class=sid><div><div class=big>輸入你的學號</div><div class=boxes>'+'<i></i>'.repeat(4)+'</div><p class=bad>'+esc(why)+'</p></div><div class=pad>'+[1,2,3,4,5,6,7,8,9,'清除',0,'加入'].map(k=>'<button data-key="'+k+'" class="'+(k==='清除'?'gold t':k==='加入'?'green t':'')+'">'+k+'</button>').join('')+'</div></div>'
 boxes()
}
function boxes(){main.querySelectorAll('.boxes i').forEach((el,i)=>el.textContent=typed[i]||'');const b=main.querySelector('[data-key="加入"]');if(b)b.disabled=typed.length!==4}
function keySid(k){
 if(k==='清除')typed='';else if(k==='加入'){if(typed.length===4)join(typed);return}else if(typed.length<4)typed+=k
 boxes()
}
let tries=0
function join(n){
 sid=n;try{sessionStorage.setItem('braveQuiz-sid',sid)}catch{}
 net?.close();S=Q=me=null;tries=0;wait('連線中，請等一下…')
 net=Link.join([code+'/s',code+'/q',code+'/to/'+pid],got,on=>{up=on;if(on)hello()})
}
function hello(){
 if(me||!net)return
 if(tries++>7)return askSid('找不到這個房間，請看大螢幕的代碼，或重新掃描 QR Code。')
 send({t:'hello',sid});clearTimeout(hello.t);hello.t=setTimeout(hello,2000)
}
setInterval(()=>{if(net&&me&&up)send({t:'ping',v:me.v,sv:S?.v,qid:Q?.qid})},4000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&net&&me)send({t:'ping',v:me.v,sv:S?.v,qid:Q?.qid})})

function got(t,m){
 if(t.endsWith('/s')){
  if(m.stage==='bye'){if(me){net?.close();net=null;me=null;try{sessionStorage.removeItem('braveQuiz-sid')}catch{};bar.hidden=veil.hidden=true;Speak.stop();wait('冒險結束，辛苦了！')}return}
  const old=S;if(old&&m.v<old.v)return
  S=m;leftAt=performance.now()
  if(!me)return
  if(old?.stage!==m.stage||old.qid!==m.qid)draw();else light()
 }else if(t.endsWith('/q')){
  if(m.qid===Q?.qid)return
  Q=m;pick=null;typed='';sent=0;askedAt=moved=performance.now();Speak.stop();if(me)draw()
 }else if(m.t==='no'){
  if(m.text==='gone'){if(me){me=null;askSid('請重新加入。')}else send({t:'hello',sid});return}
  try{sessionStorage.removeItem('braveQuiz-sid')}catch{}
  clearTimeout(hello.t);askSid(m.text)
 }else if(m.t==='me'){
  const old=me;if(old&&m.v<old.v)return
  me=m;clearTimeout(hello.t)
  if(old&&m.tries>old.tries&&m.qid===old.qid){sent=0;pick=null;typed=''}
  if(old&&m.cards.length>old.cards.length)toast('你得到道具卡：'+m.cards.at(-1)[1])
  if(!old||JSON.stringify({...old,v:0,hits:0})!==JSON.stringify({...m,v:0,hits:0}))draw()
 }
}

/* ---- 畫面 ---- */
function zyState(){document.documentElement.classList.toggle('zy-off',!(zy??S?.zyOn))}
function light(){
 if(!S||!me)return
 zyState()
 bar.hidden=S.stage==='lobby'
 bar.innerHTML=face()+'<b>'+esc(me.name)+'</b>'+(S.hearts==null?'':'<span class=hearts>♥ '+S.hearts+'</span>')+'<span class=hp><i style="width:'+(S.max?S.hp/S.max*100:0)+'%"></i></span><span>'+esc(S.monster)+'</span>'+(S.boost?'<span id=boost>攻擊 ×2</span>':'')+'<span id=clock></span>'
 veil.hidden=!S.pause
 const w=document.getElementById('others');if(w)w.textContent=S.wait?'還有 '+S.wait+' 位隊友在想':'全隊都好了，準備出招！'
}
const drawing=()=>S.stage==='ask'&&Q&&Q.qid===S.qid&&me.qid===S.qid
function draw(){
 if(!S||!me)return
 light();const box={zy:Q?.zy,imgs:Q?.imgs}
 if(S.stage==='lobby')return wait(face()+'<div class=big>你是'+esc(me.name)+'！</div><small>看大螢幕，等老師開始</small>')
 if(S.stage==='win')return wait(face()+'<div class=big>全隊勝利！</div><small>你一共出招 '+me.hits+' 次</small>')
 if(S.stage==='lose')return wait(face()+'<div class=big>再接再厲！</div><small>等老師再開始一次</small>')
 if(!me.in)return wait(face()+'<div class=big>下一題就換你上場</div>')
 if(!Q||Q.qid!==S.qid||me.qid!==S.qid)return wait('題目來了…')
 const live=S.stage==='ask',isPic=s=>Q.imgs[s]||/^https?:/.test(s)
 const pic=!Q.img?'':'<div class=pic>'+(isPic(Q.img)?rich(Q.img,true,box):esc(Q.img))+'</div>'
 if(live&&me.done)return wait(face()+'<div class=big>已送出！</div><small id=others></small>'),light()
 const chosen=k=>pick===k?'on':''
 let right=''
 if(Q.type==='number')right='<div class="right num"><output>'+(live?esc(typed||'？'):esc(S.ans?.text||''))+'</output>'+(live?'<div class=pad>'+[7,8,9,4,5,6,1,2,3,'清除',0].map(k=>'<button data-num="'+k+'" class="'+(k==='清除'?'gold t':'')+'">'+k+'</button>').join('')+'<button class="green t" data-send disabled>送出</button></div>':'')+'</div>'
 else right='<div class=right><div class="opts kai'+(Q.opts.some(isPic)?' pics':'')+'">'+Q.opts.map((o,k)=>'<button data-pick="'+k+'" class="'+(live?chosen(k):S.ans?.at===k?'yes':'no')+'" '+(!live||me.out.includes(k)?'disabled':'')+'><b>'+(k+1)+'</b><span data-fit="'+Math.round(Math.min(64,innerWidth/14))+',18"><i>'+rich(o,Q.bare,box)+'</i></span></button>').join('')+'</div>'+(live?'<button class="green send" data-send disabled>送出答案</button>':'')+'</div>'
 const talk=live&&Q.say?Speak.button('q','唸題目',Q.say):''
 let tip='',cards=''
 if(live){
  if(me.again)tip='再想一想。'+(me.again.text?rich(me.again.text,false,{zy:me.again.zy}):'')
  else if(me.hint)tip='提示：'+rich(me.hint.text,Q.bare,{zy:me.hint.zy})
  cards=me.cards.length?'<div class=cards>'+me.cards.map(([k,t,d])=>'<button class=team data-card="'+k+'">'+esc(t)+'<small>'+esc(d)+'</small></button>').join('')+'</div>':''
 }else tip=(me.ok?'<b>答對了，出招！</b>':'<b>沒關係，看看正確答案。</b>')+(S.ans?.note?'<br>'+rich(S.ans.note,false,{zy:S.ans.zy}):'')
 const hint=live&&me.canHint&&!me.hint&&me.hints?'<button class=gold data-hint>看提示'+(me.hints>0?'（剩 '+me.hints+' 次）':'')+'</button>':''
 main.innerHTML='<div class=play><div class=ask><div class="qrow kai">'+pic+'<div class=qtext data-fit="'+Math.round(Math.min(60,innerWidth/18))+',22"><div>'+rich(Q.q,Q.bare,box)+'</div></div></div>'+(tip?'<div class="tip kai">'+tip+'</div>':'')+'<div class=tools>'+talk+hint+'<button class=dark data-zy>注音：'+((zy??S.zyOn)?'開':'關')+'</button></div>'+cards+'</div>'+right+'</div>'
 fitText();ready()
}
const value=()=>Q.type==='number'?typed||null:pick
function ready(){const b=main.querySelector('[data-send]');if(b){b.disabled=value()==null||!!sent;if(sent)b.textContent='傳送中…'}}
function submit(){
 if(!sent||!drawing()||me.done)return
 send({t:'submit',qid:Q.qid,val:value(),n:me.tries});clearTimeout(submit.t)
 submit.t=setTimeout(submit,1600) // 沒收到大螢幕回覆就再送一次
}
document.addEventListener('click',e=>{
 const x=e.target.closest('button');if(!x||x.disabled)return
 const d=x.dataset;moved=performance.now();note&&nudge('')
 if('key' in d)return keySid(d.key)
 if('zy' in d){zy=!(zy??S.zyOn);zyState();x.textContent='注音：'+(zy?'開':'關');return fitText()}
 if(!me||!S||S.pause||!drawing()||sent)return
 if('pick' in d){pick=+d.pick;main.querySelectorAll('[data-pick]').forEach(b=>b.classList.toggle('on',+b.dataset.pick===pick));send({t:'draft',qid:Q.qid,val:pick})}
 else if('num' in d){typed=d.num==='清除'?'':typed.length<6?typed+d.num:typed;main.querySelector('output').textContent=typed||'？';send({t:'draft',qid:Q.qid,val:typed})}
 else if('send' in d){if(value()!=null){sent=1;Speak.stop();submit()}}
 else if('hint' in d)send({t:'hint',qid:Q.qid})
 else if('card' in d)send({t:'card',qid:Q.qid,k:d.card})
 ready()
})
document.addEventListener('keydown',e=>{
 if(!me&&/^\d$/.test(e.key)&&main.querySelector('.boxes'))keySid(e.key)
 else if(main.querySelector('.boxes')&&e.key==='Backspace'){typed=typed.slice(0,-1);boxes()}
 else if(main.querySelector('.boxes')&&e.key==='Enter')keySid('加入')
})
// 溫馨小提醒：停太久時輕輕提醒，不給答案
function nudge(s){note=s;document.getElementById('nudge')?.remove();if(s)main.querySelector('.tools')?.insertAdjacentHTML('beforebegin','<div class=tip id=nudge>'+s+'</div>');fitText()}
setInterval(()=>{
 if(!S||!me)return
 const c=document.getElementById('clock')
 if(c&&S.timed&&S.stage==='ask')c.textContent=Math.max(0,Math.ceil((S.left-(S.pause?0:performance.now()-leftAt))/1000))+' 秒'
 if(S.tips&&drawing()&&!me.done&&!S.pause&&!sent&&!note&&performance.now()-moved>25000)nudge(value()!=null?'選好了，記得按「送出」。':me.canHint&&me.hints&&!me.hint?'慢慢想沒關係。可以按「唸題目」再聽一次，或是看提示。':'慢慢想沒關係，先看清楚題目在問什麼。')
},500)
addEventListener('resize',()=>{if(S&&me)fitText()})
let lock
const awake=()=>navigator.wakeLock?.request('screen').then(x=>lock=x).catch(()=>{})
document.addEventListener('click',awake,{once:true})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)awake()})
start()
if(code&&/^\d{4}$/.test(sid))join(sid)
