/* 替匯入的題目標台灣課本讀音。做法移植自共用技能 zhuyin-vertical-text 的 annotate.js：
   教育部辭典優先，pinyin-pro 只用來在辭典有收的讀音之間做選擇。只有匯入題本時才會下載辭典。 */
const Zhuyin=(()=>{
const HAN=/[㐀-鿿豈-﫿\u{20000}-\u{2ffff}]/u,ZY=/^[ㄅ-ㄩˊˇˋ˙]+$/
const all=e=>Array.isArray(e)?e:[e],isHan=ch=>HAN.test(ch)
// 只請老師核對真的常念錯的多音字；「要、他、是」這類幾乎不會錯的不列，免得清單太長
const ASK='長重還得著地樂行數教為間種中便倒分傳處空背朝降轉應假興調量當將強乾藏曲率相更差彈度扇似散鑽累盛參角供冠觀號盡禁圈勝從仔肚模磨薄血露削熟校葉暈載正占只吐挑蒙悶寧鋪曝創衝擔答發喪奔塞奇石折宿扎卷可'
let ready,dict,simp,fix
const json=u=>fetch(u).then(r=>{if(!r.ok)throw new Error('注音資料下載失敗，請檢查網路');return r.json()})
const script=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('程式下載失敗，請檢查網路'));document.head.append(s)})
function load(){
 return ready??=Promise.all([json('data/zhuyin-dict.json'),json('data/simp.json'),json('data/tw-fixes.json'),script('vendor/pinyin-pro.js')])
 .then(([d,s,f])=>{dict=d;simp=s;fix=f}).catch(e=>{ready=null;throw e})
}
// 「字(ㄓㄠˊ)」：老師直接指定這個字的讀音
function overrides(text){
 const cs=Array.from(text),out=[],fixed={}
 for(let i=0;i<cs.length;i++){
  if(isHan(cs[i])&&/[(（]/.test(cs[i+1]||'')){
   let j=i+2,z=''
   while(j<cs.length&&!/[)）]/.test(cs[j]))z+=cs[j++]
   z=z.replace(/\s/g,'')
   if(j<cs.length&&ZY.test(z)){fixed[out.length]=z;out.push(cs[i]);i=j;continue}
  }
  out.push(cs[i])
 }
 return{cs:out,fixed}
}
const plain=text=>overrides(String(text)).cs.join('')
function context(cs){
 const res=Array(cs.length).fill('')
 for(let i=0,j;i<cs.length;i=j){
  j=i+1
  if(!isHan(cs[i]))continue
  while(j<cs.length&&isHan(cs[j]))j++
  const run=cs.slice(i,j).map(ch=>simp[ch]||ch).join('')
  const py=pinyinPro.pinyin(run,{toneType:'num',type:'array'})
  if(py.length===j-i)py.forEach((p,k)=>res[i+k]=BlackboardZhuyin.convertPinyinToZhuyin(p))
 }
 return res
}
// 「一」「不」和「個」依前後的字決定讀音（一起 ㄧˋ、一樣 ㄧˊ、第一 ㄧ、不要 ㄅㄨˊ、不能 ㄅㄨˋ）
const NUMS='〇零一二三四五六七八九十第',YI_BEFORE='期週周拜之',YI_KEEP=['統一','唯一','萬一','專一','單一','純一']
const toneOf=z=>!z?0:z[0]==='˙'?5:{'ˊ':2,'ˇ':3,'ˋ':4}[z.slice(-1)]||1
const full=ch=>[fix.pref[ch],...all(dict[ch]||[])].find(z=>z&&z[0]!=='˙')||''
function sandhi(cs,zy,fixed){
 cs.forEach((ch,i)=>{
  if(fixed[i]||!zy[i])return
  const pv=cs[i-1]||'',nx=cs[i+1]||''
  // 方位的「上」「裡」不標輕聲（地上 ㄕㄤˋ、心裡 ㄌㄧˇ）
  if(ch==='上'&&zy[i]==='˙ㄕㄤ')zy[i]='ㄕㄤˋ'
  if(ch==='裡'&&zy[i]==='˙ㄌㄧ')zy[i]='ㄌㄧˇ'
  if(ch==='個'&&pv&&'一二三四五六七八九十兩幾這那哪每半'.includes(pv)){zy[i]='˙ㄍㄜ';return}
  if(ch!=='一'&&ch!=='不'||zy[i][0]==='˙')return
  if(!isHan(nx)||!zy[i+1]){zy[i]=ch==='一'?'ㄧ':'ㄅㄨˋ';return}
  const t=toneOf(zy[i+1][0]==='˙'?full(nx):zy[i+1])
  if(ch==='不'){zy[i]=t===4?'ㄅㄨˊ':'ㄅㄨˋ';return}
  const rest=cs.slice(i+1,i+3).join('')
  const keep=NUMS.includes(nx)||pv&&(NUMS+YI_BEFORE).includes(pv)||/^[月號日樓]/.test(rest)||rest==='年級'||YI_KEEP.includes(pv+ch)
  zy[i]=keep?'ㄧ':t===4?'ㄧˊ':'ㄧˋ'
 })
}
// 回傳 {tokens:[[字,注音],...], check:[{ch,used,others,near}]}
function annotate(text){
 const{cs,fixed}=overrides(text),n=cs.length,zy=Array(n).fill(''),done=Array(n).fill(false),ctx=context(cs),check=[]
 for(const k in fixed){zy[k]=fixed[k];done[k]=true}
 for(const p of Object.keys(fix.phrases).sort((x,y)=>y.length-x.length)){
  const pc=Array.from(p),v=fix.phrases[p].split(/\s+/)
  for(let i=0;i+pc.length<=n;i++)if(pc.every((ch,k)=>cs[i+k]===ch&&!done[i+k]))pc.forEach((_,k)=>{zy[i+k]=v[k];done[i+k]=true})
 }
 for(let i=0;i<n;i++){
  if(done[i]||!isHan(cs[i]))continue
  let len=0
  for(let L=Math.min(6,n-i);L>=2&&!len;L--){
   if(!cs.slice(i,i+L).every((ch,k)=>isHan(ch)&&!done[i+k]))continue
   const e=dict[cs.slice(i,i+L).join('')]
   if(!e)continue
   const z=all(e)[0].split(' ')
   if(z.length!==L)continue
   if(L===2&&z.some((r,k)=>{const one=all(dict[cs[i+k]]||[]);return one.length>1&&one.includes(ctx[i+k])&&r!==ctx[i+k]&&!(k===1&&r.startsWith('˙'))}))continue
   z.forEach((r,k)=>{zy[i+k]=fix.chars[cs[i+k]]&&!r.startsWith('˙')?fix.chars[cs[i+k]]:r})
   len=L
  }
  if(len){i+=len-1;continue}
  const ch=cs[i],one=dict[ch]?all(dict[ch]):[]
  zy[i]=fix.chars[ch]||fix.strong[ch]||(one.includes(ctx[i])?ctx[i]:'')||fix.pref[ch]||one[0]||ctx[i]||''
  if(!one.length||one.length>1&&ASK.includes(ch))check.push({i,ch,others:one})
 }
 for(let k=2;k<n;k++)if(cs[k]==='地'&&cs[k-1]===cs[k-2]&&isHan(cs[k-1])&&!done[k])zy[k]='˙ㄉㄜ'
 sandhi(cs,zy,fixed)
 return{tokens:cs.map((ch,k)=>[ch,zy[k]]),check:check.map(x=>({i:x.i,ch:x.ch,used:zy[x.i],others:x.others.filter(o=>o!==zy[x.i]),near:cs.slice(Math.max(0,x.i-4),x.i+5).join('')}))}
}
return{load,annotate,plain,script}
})()
