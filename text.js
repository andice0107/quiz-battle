/* 文字顯示：大螢幕和學生平板共用 */
const esc=s=>String(s).replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';')
// 文字（附注音）或圖片。標點跟著前一個字走，英文數字不拆開。
function rich(text,bare,from=book){
 const src=from?.imgs?.[text]||(/^https?:\/\/\S+$/.test(text)?text:'')
 if(src)return '<img src="'+esc(src)+'" alt="">'
 const tokens=from?.zy?.[text]||Array.from(text).map(ch=>[ch,'']),parts=[]
 let open='' // 上一個字是前引號或英文數字時，下一個字要黏在一起
 for(const [ch,z] of tokens){
  const html=z&&!bare?BlackboardZhuyin.buildCharHTML(ch,z,{layout:'inline',strict:false}):esc(ch)
  const word=/[\w.:/$+\-]/.test(ch)
  if(parts.length&&(/[，。、！？；：」』）)?!,.%°]/.test(ch)||open==='quote'||open==='word'&&word))parts[parts.length-1]+=html
  else parts.push(html)
  open=/[「『（(]/.test(ch)?'quote':word?'word':''
 }
 return parts.map(x=>'<span class=w>'+x+'</span>').join('')
}
// 畫面上方的短訊息
function toast(s){
 const el=document.createElement('div');el.className='toast';el.textContent=s;document.body.append(el);setTimeout(()=>el.remove(),3000)
}
function fitText(root=document){
 root.querySelectorAll('[data-fit]').forEach(el=>{
  let [max,min]=el.dataset.fit.split(',').map(Number)
  const over=()=>el.scrollHeight>el.clientHeight+1||el.scrollWidth>el.clientWidth+1
  for(el.style.fontSize=max+'px';max>min&&over();)el.style.fontSize=(max-=2)+'px'
 })
}
