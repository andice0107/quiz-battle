/* 題本模式：沒有選題本時（book 為 null），遊戲就是原本的九九乘法，以下包裝都直接交還原本的函式。 */
let book=null
const prefs={sec:30,auto:false,rate:1,voice:'',books:{},fight:{}}
try{Object.assign(prefs,JSON.parse(localStorage.braveQuiz||'{}'))}catch{}
function savePrefs(){try{localStorage.braveQuiz=JSON.stringify(prefs)}catch{}}
const bookOpt=k=>prefs.books[book.id]?.[k]??book[k]
let zyOn=false // 注音預設關閉，記住老師在這個遊戲的選擇
try{zyOn=localStorage.getItem('braveQuiz-zy')==='1'}catch{}
document.documentElement.classList.toggle('zy-off',!zyOn)
const zyLabel=()=>'注音：'+(zyOn?'開':'關')
function flipZy(){
 zyOn=!zyOn
 try{localStorage.setItem('braveQuiz-zy',zyOn?'1':'0')}catch{}
 document.documentElement.classList.toggle('zy-off',!zyOn)
 document.querySelectorAll('.zyBtn').forEach(b=>b.textContent=zyLabel())
 fitText()
}
const zyBtn=()=>'<button class="dark zyBtn" onclick="flipZy()">'+zyLabel()+'</button>'

// 怪物反擊：單人、雙人、闖關各自記住，預設開。關掉後答錯只看答案，不扣血
const fights=(m=mode)=>prefs.fight[m]!==false
const fightLabel=m=>(m===1?'答錯被對手攻擊：':'怪物反擊：')+(fights(m)?'開':'關')
const shortFight=m=>modes[m].slice(0,2)+'：'+(fights(m)?'開':'關')
function flipFight(m=mode){
 prefs.fight[m]=!fights(m);savePrefs()
 document.querySelectorAll('.fightBtn').forEach(b=>{const k=+b.dataset.m;b.textContent=b.dataset.short?shortFight(k):fightLabel(k);b.classList.toggle('green',fights(k));b.classList.toggle('dark',!fights(k))})
}
const fightBtn=(m,short)=>'<button class="fightBtn '+(fights(m)?'green':'dark')+'" data-m="'+m+'"'+(short?' data-short=1':'')+' onclick="flipFight('+m+')">'+(short?shortFight(m):fightLabel(m))+'</button>'
const fightLine=()=>'<div class="line fightLine">怪物反擊<span>'+[0,1,2].map(m=>fightBtn(m,true)).join('')+'</span></div>'

document.fonts?.addEventListener('loadingdone',()=>fitText())

let deck=[],cur=null
const shuffle=list=>{for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}return list}
function draw(...busy){
 const fill=()=>{const n=book.questions.map((_,i)=>i);deck.push(...(bookOpt('order')?n:shuffle(n)))}
 if(!deck.length)fill()
 let at=deck.findIndex(n=>!busy.includes(n))
 if(at<0){fill();at=Math.max(0,deck.findIndex(n=>!busy.includes(n)))}
 const n=deck.splice(at,1)[0],q=book.questions[n],order=q.opts.map((_,i)=>i)
 return{n,q,order:q.type==='choice'?shuffle(order):order,out:[],value:'',ms:prefs.sec*1000}
}
const again=t=>deck.splice(Math.min(2,deck.length),0,t.n) // 答錯的題目過兩題再出現一次
const answerText=q=>q.type==='number'?q.ans:q.opts[q.ans]
const spokenPlain=s=>/^https?:/.test(s)||book.imgs?.[s]?'':Zhuyin.plain(s).replace(/（[\s　]*）|\([\s　]*\)|＿+|_{2,}|□+/g,'，什麼，')
function spoken(q){
 if(q.mute)return''
 if(q.say)return q.say
 const list=q.type==='choice'?q.shown.map((i,k)=>[k,spokenPlain(q.opts[i])]).filter(x=>x[1]).map(([k,s])=>'第'+'一二三四'[k]+'個，'+s+'。').join(''):''
 return spokenPlain(q.q).replace(/[。，]?$/,'。')+list
}
function sayBtn(t,k){t.q.shown=t.order;const text=spoken(t.q);return text?Speak.button(k,'唸題目',text):''}
const picture=q=>!q.img?'':'<div class=pic>'+(/^https?:|^data:/.test(book.imgs?.[q.img]||q.img)?rich(q.img):'<span>'+esc(q.img)+'</span>')+'</div>'
const ask=(q,max,min)=>'<div class="ask2 kai">'+picture(q)+'<div class=qtext data-fit="'+max+','+min+'"><div>'+rich(q.q,q.bare)+'</div></div></div>'
const options=(t,side,max,min)=>'<div class="opts kai n'+t.order.length+(t.order.some(i=>book.imgs?.[t.q.opts[i]]||/^https?:/.test(t.q.opts[i]))?' pics':'')+'">'+t.order.map((i,k)=>
 '<button '+(t.out.includes(i)?'disabled':'')+' onpointerdown="tap(event,'+side+','+i+')" onclick="tap(event,'+side+','+i+')"><b>'+(k+1)+'</b><span data-fit="'+max+','+min+'"><i>'+rich(t.q.opts[i],t.q.bare)+'</i></span></button>').join('')+'</div>'
const pad=call=>'<div class=keys>'+[7,8,9,4,5,6,1,2,3,'清除',0,'確認'].map(k=>btn(k,call,k==='清除'?'gold':k==='確認'?'green':'')).join('')+'</div>'
const canHint=q=>cfg.hint&&q.hint

// 答錯又關掉反擊時，不出招，停一下讓學生看答案再換題
let calmAt=0
function blow(timeout){
 if(fights()||!timeout&&Number(input)===a*b)return game.attack(timeout)
 state='calm';hit=null;calmAt=performance.now();fx(350,220,.25)
 document.querySelector(mode===1?'#msg'+turn:'#status').textContent=(timeout?'時間到　':'再試試　')+a+' × '+b+' ＝ '+a*b
 if(!book){const el=document.getElementById(mode===1?'out'+turn:'ans');el.textContent=a*b;el.style.color='#8dffb5'}
}
function endCalm(){if(mode!==1)return question();deal(turn);state='battle';duel();last=performance.now()}
const frame=step
step=now=>{if(state==='calm'&&now-calmAt>2000)endCalm();frame(now)}
function strike(ok,timeout,q){
 Speak.stop();a=b=1;input=ok?'1':'0';state='battle';blow(timeout)
 document.querySelector(mode===1?'#msg'+turn:'#status').innerHTML=ok?'✓ 答對了！':cur.keep?'怪物反擊！等一下再回答一次':(timeout?'時間到　':'')+'答案是 '+esc(shortAnswer(q))
}
// 看完說明以後：有反擊就先挨打，再換題或同一題再答一次
function afterMiss(timeout){
 const retry=bookOpt('retry')
 Speak.stop();ui.querySelector('.tell')?.remove()
 if(retry)cur.value=''
 if(!fights())return retry?resume():question()
 cur.keep=retry;strike(false,timeout,cur.q)
}
const shortAnswer=q=>book.imgs?.[answerText(q)]?'第 '+(cur.order.indexOf(q.ans)+1)+' 個':Zhuyin.plain(answerText(q))
function holdClock(){if(cfg.time)left-=Math.max(0,performance.now()-last)}
function miss(timeout,i){
 const q=cur.q,retry=bookOpt('retry')
 if(!cur.missed){cur.missed=true;again(cur)}
 if(i!=null)cur.out.push(i)
 if(retry&&timeout)left=prefs.sec*1000
 else holdClock()
 state='hint';Speak.stop();fx(350,220,.25)
 const why=q.note||(retry?q.hint:''),said=q.mute?'':(retry?'':'答案是，'+spokenPlain(answerText(q))+'。')+(why?spokenPlain(why):'')
 ui.insertAdjacentHTML('beforeend','<div class="box tell"><h2>'+(timeout?'時間到了':'再想一想')+'</h2>'
 +(retry?'':'<div class="reveal kai">答案是：'+rich(answerText(q),false)+'</div>')
 +(why?'<div class="why kai" data-fit="38,24"><div>'+rich(why,false)+'</div></div>':retry?'<div class="why kai"><div>這個答案不太適合，再選一次看看。</div></div>':'')
 +row((said?Speak.button('why','唸說明',said):'')+btn(retry?'再回答一次':'知道了','afterMiss('+!!timeout+')','green'))+'</div>')
 fitText(ui)
}
function answer(i){
 if(state!=='battle')return
 if(cfg.time&&performance.now()-last>=left)return attack(true)
 if(cur.q.type==='number'?Number(cur.value)===Number(cur.q.ans):i===cur.q.ans)return strike(true,false,cur.q)
 miss(false,cur.q.type==='number'?null:i)
}
let tapped=0
function tap(e,side,i){
 // 觸控時用按下的瞬間，兩位玩家同時按也收得到；鍵盤與輔助工具走 click
 if(e.type==='click'&&performance.now()-tapped<700)return
 if(e.type==='pointerdown'){if(e.button)return;tapped=performance.now()}
 if(mode!==1)return answer(i)
 if(state!=='battle'||duelTick(performance.now()))return
 pair[side].pick=i;submitSide(side,false)
}

// 保留原本的函式，再依有沒有題本分流
const game={attack,bothLate,home,pick,question,battle,deal,duel,duelTick,submitSide,duelKey,key,hint,settings,start,pauseGame,leaveFight}
attack=timeout=>book&&mode!==1?miss(true):blow(timeout)
bothLate=now=>{
 if(fights())return game.bothLate(now)
 id.forEach((n,i)=>actor(n,290+700*i,361,1.08,1-2*i))
 if(now-hit.t>2000){deal(0);deal(1);resume()}
}
start=keep=>{if(state==='pick'){deck=[];cur=null}else if(cur)cur.keep=false;game.start(keep)}
question=()=>{
 if(!book)return game.question()
 if(cur?.keep){cur.keep=false;hit=null;state='battle';last=performance.now();return battle()}
 hit=null;cur=draw(cur?.n);left=prefs.sec*1000;last=performance.now();state='battle'
 play(mode===2?3+lv:hp[1-turn]===10?1:0);battle()
 if(prefs.auto)Speak.start('q')
}
battle=()=>{
 game.battle()
 if(!book||mode===1)return
 const q=cur.q,panel=ui.querySelector('.panel')
 panel.classList.add('bk')
 panel.innerHTML='<div class="question mid"><div id=status>'+(hp[1]===10?'最後一擊！':q.type==='number'?'輸入答案，按下確認':'選出正確的答案')+'　<span id=clock></span></div>'
 +ask(q,q.img?42:50,24)
 +row(sayBtn(cur,'q')+zyBtn()+(canHint(q)?btn('提示','hint()','gold'):'')+btn('暫停','pauseGame()','dark'))+'</div>'
 +(q.type==='number'?'<div class=numpad><b id=ans>'+(cur.value||'?')+'</b>'+pad('key(this.textContent)')+'</div>':options(cur,0,44,20))
 fitText(ui)
}
key=k=>{
 if(!book)return game.key(k)
 if(state!=='battle')return
 if(cur.q.type!=='number'){const i=cur.order[k-1];if(i!=null&&!cur.out.includes(i))answer(i);return}
 if(k==='確認'){if(cur.value)answer();return}
 cur.value=type(cur.value,k);ans.textContent=cur.value||'?'
}
const type=(v,k)=>k==='清除'?'':k==='Backspace'?v.slice(0,-1):/^\d$/.test(k)&&v.length<6?v+k:v
deal=i=>{if(!book)return game.deal(i);const old=pair[i];pair[i]=draw(old?.n,pair[1-i]?.n);if(old)pair[i].prev=old.q}
duel=()=>{
 if(!book)return game.duel()
 ui.innerHTML='<div class=hud>'+fighter(0)+'<div class=duotools>'+btn('暫停','pauseGame()','dark')+btn('全螢幕','full()','dark')+'</div>'+fighter(1)+'</div><div class="panel duo bk">'+pair.map((t,i)=>{
 const q=t.q,num=q.type==='number'
 return '<section class="side'+(num?' num':'')+'" aria-label="玩家 '+(i+1)+'"><div class=who><strong>玩家 '+(i+1)+'</strong><span id="time'+i+'">'+(cfg.time?Math.ceil(t.ms/1000)+' 秒':'')+'</span><small id="msg'+i+'">'+(hp[1-i]===10?'最後一擊！':t.prev?'上一題：'+esc(book.imgs?.[answerText(t.prev)]?'圖片題':Zhuyin.plain(answerText(t.prev))):'')+'</small>'+sayBtn(t,'p'+i)+(canHint(q)?btn('提示','hint('+i+')','gold'):'')+'</div>'
 +(num?'<div class=numside><div>'+ask(q,38,20)+'<output id="out'+i+'">'+(t.value||'?')+'</output></div>'+pad('duelKey('+i+',this.textContent)')+'</div>':ask(q,38,20)+options(t,i,34,18))+'</section>'}).join('')+zyBtn()+'</div>'
 fitText(ui)
}
duelTick=now=>{
 const was=state,done=game.duelTick(now)
 if(done&&was!=='double'&&state==='double'&&!fights()){hp=hp.map(n=>n+10);document.querySelectorAll('.fighter').forEach((el,i)=>el.outerHTML=fighter(i))}
 if(book&&done&&was!=='double'&&state==='double')pair.forEach((t,i)=>{again(t);document.getElementById('msg'+i).textContent='時間到，答案是 '+Zhuyin.plain(answerText(t.q))})
 return done
}
submitSide=(i,timeout)=>{
 if(!book)return game.submitSide(i,timeout)
 turn=i;const t=pair[i],ok=!timeout&&(t.q.type==='number'?Number(t.value)===Number(t.q.ans):t.pick===t.q.ans)
 if(!ok)again(t)
 cur=t;strike(ok,timeout,t.q)
}
duelKey=(i,k)=>{
 if(!book)return game.duelKey(i,k)
 if(state!=='battle'||mode!==1||duelTick(performance.now()))return
 focusPad=i;const t=pair[i]
 if(t.q.type!=='number'){t.pick=t.order[k-1];if(t.pick!=null)submitSide(i,false);return}
 if(k==='確認'){if(t.value)submitSide(i,false);return}
 t.value=type(t.value,k);document.getElementById('out'+i).textContent=t.value||'?'
}
hint=(i=0)=>{
 if(!book)return game.hint(i)
 if(state!=='battle')return
 if(mode===1){if(duelTick(performance.now()))return}else{holdClock();if(cfg.time&&left<=0)return attack(true)}
 const q=(mode===1?pair[i]:cur).q
 state='hint'
 ui.insertAdjacentHTML('beforeend','<div class="box tell"><h2>提示</h2><div class="why kai" data-fit="40,24"><div>'+rich(q.hint,q.bare)+'</div></div>'+row((q.mute?'':Speak.button('why','唸提示',spokenPlain(q.hint)))+btn('回去作答','resume()','green'))+'</div>')
 fitText(ui)
}
pauseGame=()=>{
 Speak.stop();game.pauseGame()
 if(state==='pause')ui.querySelector('.box .row').insertAdjacentHTML('beforeend',btn('老師手機','Remote.open()','gold')+fightBtn(mode))
}
leaveFight=()=>{Speak.stop();if(state==='calm')endCalm();state==='coop'?Coop.askLeave():game.leaveFight()}
pick=(m,p)=>{game.pick(m,p);if(book&&cfg.time)ui.querySelector('footer span').textContent='每題 '+prefs.sec+' 秒';ui.querySelector('footer .row').insertAdjacentHTML('beforeend',fightBtn(m))}
home=()=>{
 Speak.stop();game.home()
 ui.querySelector('.top').innerHTML+=btn('換題本','Library.open()','gold')+btn('老師手機','Remote.open()','green')
 ui.querySelector('.menu h2').innerHTML='✦　題本：'+esc(book?book.title:'九九乘法')+'　✦'
 if(book&&!book.pk)ui.querySelector('.menu .green').remove()
 ui.querySelector('.menu .row').insertAdjacentHTML('beforeend',btn('多人合作','Coop.open()','team'))
}
settings=()=>{
 game.settings()
 const box=ui.querySelector('.box')
 box.lastElementChild.insertAdjacentHTML('beforebegin',fightLine())
 if(!book)return
 const lines=box.querySelectorAll('.line')
 lines[0].previousSibling.remove()
 lines[0].className='line now';lines[0].innerHTML='題本：'+esc(book.title)+btn('題本設定','bookSettings()','gold')
 lines[1].firstChild.textContent='每題限時 '+prefs.sec+' 秒'
 lines[2].firstChild.textContent='提示按鈕'
}
function setBook(k,v){(prefs.books[book.id]??={})[k]=v;savePrefs();bookSettings()}
function setPref(k,v){prefs[k]=v;savePrefs();bookSettings()}
function nextVoice(){const v=Speak.voices(),i=v.indexOf(Speak.voice());if(v.length)setPref('voice',v[(i+1)%v.length].name)}
function bookSettings(){
 Speak.stop();scene(0);state='settings'
 const line=(s,b)=>'<div class=line>'+s+'<span>'+b+'</span></div>',secs=[10,20,30,60],v=Speak.voice()
 ui.innerHTML='<div class="box bookset"><h2>題本設定</h2>'
 +line('答錯的時候',btn('看說明，再答一次','setBook(\'retry\',true)',bookOpt('retry')?'gold':'dark')+btn('看答案，換下一題','setBook(\'retry\',false)',bookOpt('retry')?'dark':'gold'))
 +line('出題順序',btn('隨機','setBook(\'order\',false)',bookOpt('order')?'dark':'gold')+btn('照題本順序','setBook(\'order\',true)',bookOpt('order')?'gold':'dark'))
 +line('限時秒數（要先開啟限時）',secs.map(n=>btn(n,'setPref(\'sec\','+n+')',prefs.sec===n?'gold':'dark')).join(''))
 +line('注音',zyBtn())
 +line('出題時自動唸題目',btn(prefs.auto?'已開啟':'已關閉','setPref(\'auto\','+!prefs.auto+')',prefs.auto?'green':'dark'))
 +line('唸讀速度',btn('－','setPref(\'rate\','+Math.max(.5,+(prefs.rate-.25).toFixed(2))+')','dark')+' '+prefs.rate+' 倍 '+btn('＋','setPref(\'rate\','+Math.min(2,+(prefs.rate+.25).toFixed(2))+')','dark')+Speak.button('try','試聽','小勇士，準備好了嗎？我們一起來解題吧！'))
 +line('唸讀聲音','<button class=dark onclick="nextVoice()">'+esc(v?v.name:'這台裝置沒有台灣國語聲音')+'</button>')
 +btn('完成','settings()','gold')+'</div>'
}
