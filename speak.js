/* 題目唸讀：預設 Google 台灣國語。同一個聲音只改語速（0.5～2 倍）；暫停停在當下的字，再按接著唸。 */
const Speak=(()=>{
const synth=window.speechSynthesis,texts={}
let now=null
const voices=()=>synth?synth.getVoices().filter(v=>/zh|cmn/i.test(v.lang)&&!/HK|yue|CN|Hans/i.test(v.lang)):[]
function voice(){
 const vs=voices()
 return vs.find(v=>v.name===prefs.voice)||vs.find(v=>/google/i.test(v.name))||vs[0]||null
}
function label(k){return !now||now.k!==k?'🔊 '+(texts[k]?.name||'唸'):now.paused?'▶ 繼續':'⏸ 暫停'}
function refresh(){
 document.querySelectorAll('.spk').forEach(b=>b.textContent=label(b.dataset.k))
 if(track&&!speaking)track.volume=now&&!now.paused?.05:.25
}
function say(from){
 const me=now,rest=me.text.slice(from)
 if(!rest.trim())return stop()
 const u=new SpeechSynthesisUtterance(rest),v=voice()
 u.lang='zh-TW';if(v)u.voice=v
 u.rate=prefs.rate
 me.from=me.at=from;me.t=performance.now();me.exact=false;me.u=u;me.paused=false
 u.onstart=()=>me.t=performance.now()
 u.onboundary=e=>{me.exact=true;me.at=from+e.charIndex}
 u.onend=u.onerror=()=>{if(now===me&&me.u===u&&!me.paused)stop()}
 synth.speak(u);refresh()
}
function start(k){stop();if(!synth||!texts[k]?.text)return;now={k,text:texts[k].text};say(0)}
function pause(){
 // 有些聲音不會回報唸到哪個字，就用時間推算，讓「繼續」能從附近接著唸
 if(!now.exact)now.at=Math.min(now.text.length-1,now.from+Math.floor((performance.now()-now.t)/1000*4*prefs.rate))
 now.paused=true;synth.pause();refresh()
}
function resume(){
 const me=now
 me.paused=false;synth.resume();refresh()
 setTimeout(()=>{if(now===me&&!me.paused&&!synth.speaking){me.u=null;synth.cancel();say(me.at)}},350)
}
function stop(){
 if(!now)return
 const old=now;now=null;old.u=null
 synth.resume();synth.cancel();refresh()
}
function toggle(k){if(!now||now.k!==k)start(k);else if(now.paused)resume();else pause()}
function button(k,name,text){texts[k]={name,text};return '<button class="spk" data-k="'+k+'" onclick="Speak.toggle(\''+k+'\')">'+label(k)+'</button>'}
synth?.getVoices()
return{button,start,stop,toggle,voices,voice}
})()
