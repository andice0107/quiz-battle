/* 換題本：內建題本、匯入 Excel、核對注音、分享到其他裝置。題本存在這台裝置的瀏覽器裡（IndexedDB）。 */
const Library=(()=>{
const SAMPLES=[['guoyu','國語'],['math','數學'],['life','生活常識'],['social','社會技巧'],['talk','溝通訓練']]
const V=document.currentScript.src.split('?v=')[1]||''
const ZY_VER=2
let mine=[],draft=null,note=''
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('braveQuiz',1);r.onupgradeneeded=()=>r.result.createObjectStore('books',{keyPath:'id'});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})
const run=async(kind,fn)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('books',kind),r=fn(t.objectStore('books'));t.oncomplete=()=>{d.close();ok(r.result)};t.onerror=t.onabort=()=>{d.close();no(t.error)}})}
const refresh=async()=>{mine=await run('readonly',s=>s.getAll());mine.sort((x,y)=>y.at-x.at)}
const sample=k=>fetch('books/'+k+'.json?v='+V).then(r=>{if(!r.ok)throw new Error('題本下載失敗，請檢查網路');return r.json()})

async function find(id){
 if(!id)return null
 if(id.startsWith('sample-'))return sample(id.slice(7))
 const b=await run('readonly',s=>s.get(id))
 if(b&&b.zyVer!==ZY_VER){try{await addZhuyin(b);delete b.check;await run('readwrite',s=>s.put(b))}catch{}} // 讀音規則更新過，舊題本重標一次
 return b||null
}
async function use(id){
 try{book=await find(id)}catch(e){return fail(e)}
 cur=null;pair=[];deck=[]
 prefs.current=book?id:'';savePrefs()
 close()
}
function fail(e){note='<div class="msg bad">'+esc(e.message||e)+'</div>';show()}

/* ---- 讀 Excel ---- */
const YES=/^(○|〇|O|對|是|正確|TRUE|T|✓|✔)$/i,NO=/^(✕|╳|×|X|錯|不對|不是|否|非|錯誤|FALSE|F|✗|✘)$/i
const HEAD=[['q',/^題目/],['kind',/題型|作答方式/],['ans',/正確答案|^答案|正解/],['img',/圖片|圖示/],['say',/唸讀|朗讀/],['hint',/提示/],['note',/說明|解析|解說/],['zy',/注音/]]
function columns(head){
 const col={opts:[]}
 head.forEach((h,i)=>{
  h=String(h).trim();if(!h)return
  if(/選項/.test(h)){col.opts.push(i);if(/其他|錯誤|干擾/.test(h))col.others=true;return}
  const hit=HEAD.find(([k,re])=>re.test(h)&&col[k]==null);if(hit)col[hit[0]]=i
 })
 return col
}
function readRow(cell,col,at,bad){
 const text=cell(col.q),ans=cell(col.ans),kind=cell(col.kind),say=cell(col.say),zy=cell(col.zy)
 let list=col.opts.map(cell).filter(Boolean)
 if(!text&&!ans&&!list.length)return null
 if(!text)return bad(at,'沒有填題目')
 if(!ans)return bad(at,'沒有填正確答案')
 const q={q:text,img:cell(col.img),hint:cell(col.hint),note:cell(col.note),say:/^(不唸|不念|否)$/.test(say)?'':say,mute:/^(不唸|不念|否)$/.test(say)}
 if(/數字/.test(kind)||!kind&&!list.length&&/^\d+$/.test(ans)){
  if(!/^\d{1,6}$/.test(ans))return bad(at,'數字題的答案要是 6 位數以內的整數，現在是「'+ans+'」')
  Object.assign(q,{type:'number',ans,opts:[]})
 }else if(/是非/.test(kind)||!list.length&&(YES.test(ans)||NO.test(ans))){
  if(!YES.test(ans)&&!NO.test(ans))return bad(at,'是非題的答案請填 ○ 或 ✕')
  Object.assign(q,{type:'yesno',opts:['○ 對','✕ 不對'],ans:YES.test(ans)?0:1})
 }else{
  let k=list.indexOf(ans)
  if(k<0&&!col.others&&/^[A-Da-d1-4]$/.test(ans)){
   const slot=/\d/.test(ans)?ans-1:ans.toUpperCase().charCodeAt(0)-65,pickd=cell(col.opts[slot])
   if(!pickd)return bad(at,'答案填「'+ans+'」，但那個選項是空的')
   k=list.indexOf(pickd)
  }else if(k<0){list=[ans,...list];k=0}
  const right=list[k];list=[...new Set(list)];k=list.indexOf(right)
  if(list.length<2)return bad(at,'至少要有一個其他選項')
  if(list.length>4){list=[right,...list.filter(x=>x!==right).slice(0,3)];k=0;bad(at,'選項超過 4 個，多的沒有放進來',true)}
  Object.assign(q,{type:'choice',opts:list,ans:k})
 }
 // 題目在考注音時：題目和選項不附注音，也不唸，免得直接看到或聽到答案
 const about=/[ㄅ-ㄩ]/.test(q.opts.map(Zhuyin.plain).join(''))
 q.bare=zy?/否|不|無|關/.test(zy):about
 if(about&&!q.say)q.mute=true
 return q
}
function parse(sheets,name){
 const issues=[],bad=(at,why,keep)=>{issues.push('第 '+at+' 列：'+why+(keep?'':'（這一題沒有放進來）'));return null}
 const main=sheets.find(s=>/題目/.test(s.name))||sheets.find(s=>s.rows.some(r=>r.some(c=>/^題目/.test(String(c).trim()))))
 if(!main)throw new Error('找不到題目。請用範例 Excel 的格式，第一列要有「題目」和「正確答案」。')
 const top=main.rows.findIndex(r=>r.some(c=>/^題目/.test(String(c).trim()))&&r.some(c=>/答案|正解/.test(c)))
 if(top<0)throw new Error('「題目」工作表的第一列要有「題目」和「正確答案」兩個欄位。')
 const col=columns(main.rows[top]),set={}
 sheets.find(s=>/設定/.test(s.name))?.rows.forEach(r=>set[String(r[0]).trim()]=String(r[1]??'').trim())
 const questions=main.rows.slice(top+1).map((r,i)=>readRow(k=>k==null?'':String(r[k]??'').trim(),col,top+i+2,bad)).filter(Boolean)
 const subject=set['科目']||'',soft=/社會|溝通|情緒/.test(subject)
 return{book:{id:'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:Date.now(),title:set['題本名稱']||name,subject,
  retry:set['答錯時']?/再|說明/.test(set['答錯時']):soft,order:/照|順/.test(set['出題順序']||''),pk:set['雙人PK']?/是|開|可/.test(set['雙人PK'])&&!/不/.test(set['雙人PK']):!soft,
  questions,imgs:{},zy:{}},issues}
}
// 把用得到的文字標上注音，並收集需要老師看一眼的多音字
async function addZhuyin(b){
 await Zhuyin.load()
 b.zy={};b.check=[]
 const isPic=t=>b.imgs[t]||/^https?:/.test(t)
 for(const q of b.questions)for(const [t,bare] of [[q.q,q.bare],[q.hint,q.bare],[q.note],...q.opts.map((o,i)=>[o,q.bare&&i!==q.ans])]){
  if(!t||b.zy[t]||isPic(t))continue
  const r=Zhuyin.annotate(t);b.zy[t]=r.tokens
  if(!bare)r.check.forEach(x=>b.check.push({t,...x}))
 }
 for(const [t,i,z] of b.fixes||[])if(b.zy[t]?.[i])b.zy[t][i][1]=z
 b.zyVer=ZY_VER
 return b
}
const readFile=(f,how)=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(new Error('讀不到檔案：'+f.name));r[how](f)})
async function shrink(f){
 const im=new Image();im.src=await readFile(f,'readAsDataURL')
 try{await im.decode()}catch{throw new Error('這張圖片打不開：'+f.name)}
 const k=Math.min(1,640/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas')
 cv.width=Math.round(im.naturalWidth*k);cv.height=Math.round(im.naturalHeight*k)
 cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height)
 return cv.toDataURL('image/webp',.86)
}
async function take(files){
 files=[...files];if(!files.length)return
 note='<div class=msg>讀取中，第一次需要下載注音辭典，請等一下…</div>';show()
 try{
  const pics=files.filter(f=>f.type.startsWith('image/')),json=files.find(f=>/\.json$/i.test(f.name)),sheet=files.find(f=>/\.(xlsx|xls|csv)$/i.test(f.name))
  let got
  if(json){
   const b=JSON.parse(await readFile(json,'readAsText'))
   if(b.app!=='brave-quiz')throw new Error('這不是勇者解題大冒險的題本檔。')
   got={book:clean(b),issues:[]}
  }else if(sheet){
   if(!window.XLSX)await Zhuyin.script('vendor/xlsx.full.min.js')
   let wb
   if(/\.csv$/i.test(sheet.name)){
    const raw=new Uint8Array(await readFile(sheet,'readAsArrayBuffer'));let s
    try{s=new TextDecoder('utf-8',{fatal:true}).decode(raw)}catch{s=new TextDecoder('big5').decode(raw)}
    wb=XLSX.read(s,{type:'string',raw:true})
   }else wb=XLSX.read(await readFile(sheet,'readAsArrayBuffer'),{type:'array'})
   got=parse(wb.SheetNames.map(n=>({name:n,rows:XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:'',raw:false,blankrows:true})})),sheet.name.replace(/\.\w+$/,''))
  }else throw new Error(pics.length?'圖片要和 Excel 題本一起選。':'請選 Excel（.xlsx）檔。')
  const b=got.book
  for(const f of pics)b.imgs[f.name]=await shrink(f)
  const lost=new Set(b.questions.flatMap(q=>[q.img,...q.opts]).filter(t=>/\.(png|jpe?g|gif|webp|svg)$/i.test(t||'')&&!/^https?:/.test(t)&&!b.imgs[t]))
  if(lost.size)got.issues.push('找不到圖片：'+[...lost].join('、')+'。請把圖片和 Excel 一起選，檔名要一樣。')
  if(b.questions.length<2)throw new Error('至少要有 2 題才能玩。'+got.issues.join('；'))
  if(b.questions.length<10)got.issues.push('這份題本有 '+b.questions.length+' 題，同一場戰鬥會重複出題，建議 10 題以上。')
  const long=b.questions.filter(q=>Zhuyin.plain(q.q).length>60).length
  if(long)got.issues.push('有 '+long+' 題的題目超過 60 個字，畫面上的字會變小。')
  await addZhuyin(b);draft={...got};note='';show()
 }catch(e){draft=null;fail(e)}
}
// 只留下認得的欄位，並確認內容完整（檔案或連結可能被改過）
function clean(b){
 const s=v=>typeof v==='string'?v:'',qs=(Array.isArray(b.questions)?b.questions:[]).map(q=>({q:s(q.q),type:['number','yesno','choice'].includes(q.type)?q.type:'choice',opts:(Array.isArray(q.opts)?q.opts:[]).map(s),ans:q.type==='number'?s(q.ans):Number(q.ans)||0,img:s(q.img),hint:s(q.hint),note:s(q.note),say:s(q.say),mute:!!q.mute,bare:!!q.bare}))
  .filter(q=>q.q&&(q.type==='number'?/^\d{1,6}$/.test(q.ans):q.opts.length>1&&q.opts.length<5&&q.opts[q.ans]))
 if(qs.length<2)throw new Error('這份題本的內容不完整。')
 const imgs={};for(const k in b.imgs||{})if(/^data:image\/(webp|png|jpeg);base64,/.test(b.imgs[k]))imgs[k]=b.imgs[k]
 return{id:'b'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),at:Date.now(),title:s(b.title)||'未命名題本',subject:s(b.subject),retry:!!b.retry,order:!!b.order,pk:!!b.pk,questions:qs,imgs,zy:{},fixes:(Array.isArray(b.fixes)?b.fixes:[]).filter(f=>Array.isArray(f)&&/^[ㄅ-ㄩˊˇˋ˙]+$/.test(f[2]))}
}
async function keep(){
 const b=draft.book;delete b.check
 try{await run('readwrite',s=>s.put(b));draft=null;await refresh();await use(b.id)}catch(e){fail(new Error('這台裝置存不下這份題本，請先刪除不用的題本。'))}
}
function fixZy(i,z){
 const b=draft.book,x=b.check[i];x.others=[x.used,...x.others].filter(o=>o!==z);x.used=z
 b.zy[x.t][x.i][1]=z;(b.fixes??=[]).push([x.t,x.i,z]);show()
}

/* ---- 分享 ---- */
const b64=u=>{let s='';for(const x of u)s+=String.fromCharCode(x);return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
const squeeze=async(data,way)=>new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(way)).arrayBuffer())
const bare=b=>({app:'brave-quiz',title:b.title,subject:b.subject,retry:b.retry,order:b.order,pk:b.pk,fixes:b.fixes,questions:b.questions.map(q=>Object.fromEntries(Object.entries(q).filter(([k,v])=>v!==''&&v!==false&&k!=='shown')))})
async function share(id){
 const b=await find(id),url=location.origin+location.pathname+'#b='+b64(await squeeze(new TextEncoder().encode(JSON.stringify(bare(b))),new CompressionStream('deflate-raw')))
 let qr=''
 if(url.length<=1800){
  if(!window.qrcode)await Zhuyin.script('vendor/qrcode.js')
  const q=qrcode(0,'L');q.addData(url);q.make();qr=q.createSvgTag({cellSize:4,margin:3,scalable:true})
 }
 const el=document.createElement('div');el.id='share'
 el.innerHTML='<div><h2>'+esc(b.title)+'</h2><p>'+(qr?'平板掃描 QR Code，或把網址傳過去，打開就會換成這份題本。':'題目比較多，放不進 QR Code。請把網址傳到平板上打開。')+'</p>'+qr
 +(Object.keys(b.imgs||{}).length?'<p>網址不包含上傳的圖片。有圖片的題本請改用「下載題本檔」。</p>':'')
 +'<textarea readonly></textarea><div class=acts style="justify-content:center"><button class=gold>複製網址</button><button class=dark>關閉</button></div></div>'
 const [copy,shut]=el.querySelectorAll('button'),area=el.querySelector('textarea');area.value=url
 copy.onclick=()=>copyText(url,copy,area);shut.onclick=()=>el.remove()
 document.body.append(el)
}
async function copyText(s,button,area){
 try{await navigator.clipboard.writeText(s)}catch{area?.select();document.execCommand('copy')}
 button.textContent='已複製'
}
async function copyPrompt(button){
 try{const s=await fetch('docs/prompt.md?v='+V).then(r=>r.text());await copyText(s,button)}catch(e){fail(e)}
}
async function download(id){
 const b=await find(id),el=document.createElement('a')
 el.href=URL.createObjectURL(new Blob([JSON.stringify({...bare(b),imgs:b.imgs})],{type:'application/json'}))
 el.download=b.title.replace(/[\\/:*?"<>|]/g,'_')+'.json';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),5000)
}
async function remove(id,button){
 if(!button.dataset.sure){button.dataset.sure=1;button.textContent='再按一次就刪除';return}
 await run('readwrite',s=>s.delete(id));delete prefs.books[id];savePrefs()
 if(prefs.current===id){book=null;prefs.current='';savePrefs()}
 await refresh();show()
}

/* ---- 畫面 ---- */
const card=(id,title,about,extra='')=>{const on=(prefs.current||'')===id;return '<div class="bookCard'+(on?' on':'')+'"><strong>'+esc(title)+'</strong><p>'+esc(about)+'</p><div class=acts>'+btn(on?'使用中':'用這份','Library.use(\''+id+'\')',on?'gold':'green')+extra+'</div></div>'}
function preview(){
 const {book:b,issues}=draft,kinds={choice:'選擇',yesno:'是非',number:'數字'}
 return '<header><h1>檢查題本：'+esc(b.title)+'</h1><div class=acts>'+btn('可以，開始用這份','Library.keep()','green')+btn('取消','Library.drop()','dark')+'</div></header>'
 +'<div class=msg>讀到 '+b.questions.length+' 題。答錯時'+(b.retry?'先看說明再答一次':'看答案再換下一題')+'，'+(b.pk?'可以雙人 PK':'不開放雙人 PK')+'。</div>'
 +(issues.length?'<div class="msg bad">請看一下：<ul>'+issues.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':'')
 +(b.check.length?'<h2>多音字請核對（不對的話，選另一個讀音）</h2><div class=fixes>'+b.check.map((x,i)=>'<label><span>…'+esc(x.near).replace(esc(x.ch),'<em>'+esc(x.ch)+'</em>')+'…</span><select onchange="Library.fixZy('+i+',this.value)">'+[x.used,...x.others].map(z=>'<option>'+esc(z)+'</option>').join('')+'</select></label>').join('')+'</div>':'')
 +'<h2>題目</h2><table class="sheet kai">'+b.questions.map((q,i)=>'<tr><td>'+(i+1)+'<br><small>'+kinds[q.type]+'</small></td><td>'+(q.img?(b.imgs[q.img]||/^https?:/.test(q.img)?rich(q.img,false,b):esc(q.img))+' ':'')+rich(q.q,q.bare,b)+'</td><td class=good>'+(q.type==='number'?esc(q.ans):rich(q.opts[q.ans],q.bare,b))+'</td><td class=rest>'+q.opts.filter((_,k)=>k!==q.ans).map(o=>rich(o,q.bare,b)).join('　／　')+'</td></tr>').join('')+'</table>'
}
function shelf(){
 return '<header><h1>換題本</h1>'+btn('回遊戲','Library.close()','gold')+'</header>'+note
 +'<h2>我的題本</h2><div class=shelf>'+card('','九九乘法','預設題目，乘法範圍在「設定」裡選。')
 +mine.map(b=>card(b.id,b.title,(b.subject?b.subject+'，':'')+b.questions.length+' 題',btn('分享','Library.share(\''+b.id+'\')','dark')+btn('下載題本檔','Library.download(\''+b.id+'\')','dark')+btn('刪除','Library.remove(\''+b.id+'\',this)','dark'))).join('')+'</div>'
 +'<h2>匯入新的題本</h2><div class=steps><div><h3>① 準備題目</h3><p>下載 Excel 範本，照著格式填。也可以把提示詞和教材交給 AI，請它做成題本。</p><div class=acts><a href="books/題本範本.xlsx" download><button class=gold>下載 Excel 範本</button></a>'+btn('複製給 AI 的提示詞','Library.copyPrompt(this)','dark')+'</div></div>'
 +'<div id=drop><h3>② 選檔案</h3><p>選 Excel 檔，也可以直接拖進來。題目有用到圖片時，把圖片一起選。</p><label class="file green">選擇檔案<input type=file multiple accept=".xlsx,.xls,.csv,.json,image/*" onchange="Library.take(this.files)"></label></div></div>'
 +'<h2>示範題本</h2><div class=shelf>'+SAMPLES.map(([k,s])=>card('sample-'+k,s+'示範','10 題，讓您試玩這一科的樣子。','<a href="books/示範_'+s+'.xlsx" download><button class=dark>下載 Excel</button></a>')).join('')+'</div>'
}
function show(){
 let el=document.getElementById('library')
 if(!el){el=document.createElement('section');el.id='library';document.body.append(el)}
 const keepTop=el.dataset.view===(draft?'draft':'shelf')?el.scrollTop:0
 el.dataset.view=draft?'draft':'shelf';el.innerHTML=draft?preview():shelf();el.scrollTop=keepTop
 const drop=document.getElementById('drop')
 if(drop){drop.ondragover=e=>{e.preventDefault();drop.classList.add('over')};drop.ondragleave=()=>drop.classList.remove('over')}
}
async function open(){note='';draft=null;try{await refresh()}catch{note='<div class="msg bad">這個瀏覽器不能儲存題本（可能是無痕模式）。示範題本仍然可以玩。</div>'}show()}
function close(){document.getElementById('library')?.remove();draft=null;if(state==='home')home()}
addEventListener('dragover',e=>e.preventDefault())
addEventListener('drop',e=>{e.preventDefault();if(document.getElementById('library')&&!draft)take(e.dataTransfer.files)})
// 開啟遊戲時：網址帶題本就先收下來，否則用上次的題本
const ready=(async()=>{
 const m=location.hash.match(/^#b=([\w-]+)$/)
 try{
  if(m){
   history.replaceState(null,'',location.pathname+location.search)
   const raw=Uint8Array.from(atob(m[1].replace(/-/g,'+').replace(/_/g,'/')),x=>x.charCodeAt(0))
   const b=clean(JSON.parse(new TextDecoder().decode(await squeeze(raw,new DecompressionStream('deflate-raw')))))
   b.id='s'+m[1].slice(-16)+m[1].length
   await addZhuyin(b);delete b.check
   book=b;prefs.current=b.id;savePrefs();await run('readwrite',s=>s.put(b)).catch(()=>{})
  }else if(prefs.current)book=await find(prefs.current)
 }catch(e){book=null;if(m)addEventListener('load',()=>fail(new Error('這個題本網址打不開：'+e.message)))}
 if(!book)prefs.current=''
})()
const list=()=>[['','九九乘法'],...mine.map(b=>[b.id,b.title]),...SAMPLES.map(([k,s])=>['sample-'+k,s+'示範'])]
refresh().catch(()=>{})
return{open,close,use,list,take,keep,fixZy,share,download,remove,copyPrompt,ready,drop(){draft=null;show()},parse,addZhuyin}
})()
