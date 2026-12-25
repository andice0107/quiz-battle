/* 大螢幕和老師手機的連線：走免費公開的 MQTT 中繼站，不需要帳號。
   兩個中繼站同時連，任何一個通就能用；重複收到的訊息由 id 濾掉。 */
const Link=(()=>{
const SITES=['wss://broker.emqx.io:8084/mqtt','wss://broker.hivemq.com:8884/mqtt'],BASE='bravequiz-andice0107/'
let lib
const load=()=>lib??=new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/mqtt.min.js';s.onload=ok;s.onerror=()=>{lib=null;no(new Error('連線程式下載失敗'))};document.head.append(s)})
const secret=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>'abcdefghjkmnpqrstuvwxyz23456789'[x%31]).join('')
// topics：要收的頻道；onUp(true/false)：有沒有連上任何一個中繼站
function join(topics,onMessage,onUp){
 const seen=new Set(),kept={};let sites=[],shut=false
 const up=()=>sites.some(s=>s.connected)
 const put=(s,t,body,retain)=>s.publish(BASE+t,body,{qos:0,retain})
 load().then(()=>{
  if(shut)return
  sites=SITES.map(url=>{
   const s=mqtt.connect(url,{clientId:'bq_'+secret(12),clean:true,connectTimeout:8000,reconnectPeriod:2500,keepalive:30})
   s.on('connect',()=>{s.subscribe(topics.map(t=>BASE+t),{qos:0},()=>{for(const t in kept)put(s,t,kept[t],true);onUp(true)})})
   s.on('close',()=>onUp(up()));s.on('error',()=>{})
   s.on('message',(t,raw)=>{
    let m;try{m=JSON.parse(raw.toString())}catch{return}
    if(!m||typeof m!=='object'||seen.has(m.id))return
    seen.add(m.id);if(seen.size>300)seen.delete(seen.values().next().value)
    onMessage(t.slice(BASE.length),m)
   })
   return s
  })
 }).catch(()=>onUp(false))
 return{
  send(t,data,keep){const body=JSON.stringify({...data,id:secret(10)});if(keep)kept[t]=body;sites.forEach(s=>{if(s.connected)put(s,t,body,!!keep)})},
  forget(t){delete kept[t];sites.forEach(s=>{if(s.connected)s.publish(BASE+t,'',{qos:0,retain:true})})},
  close(){shut=true;sites.forEach(s=>s.end())}
 }
}
return{join,secret}
})()
