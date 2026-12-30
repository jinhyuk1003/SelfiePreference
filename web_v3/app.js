'use strict';
const $=id=>document.getElementById(id);
const video=document.querySelector('video'),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
const token=document.querySelector('meta[name=session]').content;
const txt=(id,v)=>{$(id).textContent=v};
const fmt=t=>t===0?'정면':(t>0?'왼얼사 ':'오얼사 ')+Math.abs(t)+'°';
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let key='',stream=null,active=false,photos={},favorite=null,direction=0,stage='home',busy=false,version=0;
async function api(path,body='',tab=key,keepalive=false){
 const res=await fetch('/'+path,{method:'POST',headers:{'X-App':token,'X-Tab':tab},body,keepalive});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'서비스를 다시 실행해 주세요.');
 return data;
}
function show(page){
 stage=page;
 for(const id of ['home','capture','choose','result','steps'])$(id).hidden=(id==='steps'?'home':id)!==page;
 $('error').hidden=true;window.scrollTo(0,0);
}
function stop(){
 if(stream)stream.getTracks().forEach(t=>t.stop());
 stream=null;video.srcObject=null;canvas.width=1;
}
function clear(){
 const old=key;key='';version++;active=false;busy=false;stop();
 if(old)api('clear','',old,true).catch(()=>{});
 $('photos').replaceChildren();$('cards').replaceChildren();
 photos={};favorite=null;setDir(0);$('weight').disabled=false;$('weight').value=30;txt('pct','30%');txt('saved','');
 $('go').hidden=false;$('go').disabled=true;
 $('resultBtn').disabled=false;$('start').disabled=false;$('save').disabled=false;
 txt('resultBtn','추천 결과 보기 →');txt('goal','정면을 바라보세요');txt('motion','카메라 준비 중');
 txt('counter','미리보기');txt('hint','카메라 권한을 허용해 주세요.');txt('actual','');txt('live','');
 for(const cell of $('ticks').children)cell.className='';
 show('home');
}
function fail(err){
 clear();
 const msg={NotAllowedError:'브라우저 주소창에서 카메라 사용을 허용해 주세요.',NotFoundError:'연결된 카메라가 없어요.',NotReadableError:'다른 앱에서 카메라를 사용 중인지 확인하세요.'};
 $('error').querySelector('span').textContent=msg[err.name]||err.message||'다시 시작해 주세요.';
 $('error').hidden=false;$('error').scrollIntoView({block:'nearest'});
}
document.querySelectorAll('.reset').forEach(el=>el.onclick=clear);
window.addEventListener('pagehide',clear);
for(let i=0;i<17;i++)$('ticks').append(document.createElement('i'));
$('start').onclick=async()=>{
 const id=key=crypto.randomUUID();
 $('start').disabled=true;show('capture');
 try{
  const camera=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false});
  if(key!==id){camera.getTracks().forEach(t=>t.stop());return}
  stream=camera;video.srcObject=stream;await video.play();if(key!==id)return;
  txt('hint','얼굴 위치를 확인하고 있어요.');
  await api('start','',id);
  if(key!==id)return;
  loop(id);poll(id);
 }catch(e){if(key===id)fail(e)}
};
$('go').onclick=()=>{active=true;$('go').hidden=true};
async function loop(id){
 try{
  while(id===key && stage==='capture'){
   if(!stream.active||video.readyState<2)throw Error('카메라 연결을 확인해 주세요.');
   const scale=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight));
   const w=canvas.width=Math.round(video.videoWidth*scale),h=canvas.height=Math.round(video.videoHeight*scale);
   ctx.drawImage(video,0,0,w,h);
   const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(key!==id)return;
   const shot=active;
   const s=await api(shot?'frame':'preview',image,id);
   if(key!==id)return;
   if(s.n===17){
    stop();
    const grid=await api('photos','',id);
    if(key!==id)return;
    photos=grid;
    makeGrid();show('choose');return;
   }
   $('go').disabled=s.yaw===null;
   txt('actual',s.yaw===null?'얼굴 찾는 중':'현재  '+Math.abs(s.yaw).toFixed(1)+'°');
   txt('hint',s.hint);
   if(shot){
    txt('goal','목표   '+fmt(s.target));txt('counter',(s.n+1)+' / 17 구간    ·    '+s.count+' / 3장');
    const diff=s.target-s.yaw;
    txt('motion',s.yaw===null?'얼굴을 보여 주세요':Math.abs(diff)<=2.35?'잠시 유지해요':diff>0?'오른쪽으로 →':'← 왼쪽으로');
   }else txt('motion','정면을 바라보세요');
   [...$('ticks').children].forEach((el,i)=>{
    const t=i*5-40;
    el.classList.toggle('done',s.done.includes(t));el.classList.toggle('goal',shot&&s.target===t);
    el.classList.toggle('now',s.yaw!==null&&Math.abs(t-s.yaw)<=2.5);
   });
   await wait(42);
  }
 }catch(e){if(key===id)fail(e)}
}
function progress(s){
 const v=s.loading?'분석 준비 중':s.count<17?'좌우 분석  '+s.count+' / 17':'각도 비교  '+s.scored+' / '+s.extra;
 txt('live',v);txt('progress',s.results?'분석이 끝났어요':v);
 document.querySelector('progress').value=s.results?1:s.count<17 ? .7*s.count/17:.7+.3*s.scored/Math.max(s.extra,1);
}
async function poll(id){
 try{
  while(id===key&&stage!=='result'&&!busy){
   const s=await api('status','',id);
   if(id!==key||busy)return;
   progress(s);await wait(s.results?4000:650);
  }
 }catch(e){if(key===id)fail(e)}
}
function makeGrid(){
 const ts=Object.keys(photos).map(Number);
 for(let j=ts.length-1;j>0;j--){let at=Math.floor(Math.random()*(j+1));[ts[at],ts[j]]=[ts[j],ts[at]]}
 $('photos').replaceChildren();
 ts.forEach((t,i)=>{
  const b=document.createElement('button'),im=new Image();
  im.src=photos[t];im.alt='후보 '+(i+1);b.append(im);b.setAttribute('aria-pressed','false');
  b.onclick=()=>{if(busy)return;favorite=favorite===t?null:t;
   for(const btn of $('photos').children)btn.setAttribute('aria-pressed',String(btn===b&&favorite!==null));
  };
  $('photos').append(b);
 });
}
function setDir(d){direction=d;for(const b of $('dirs').children)b.setAttribute('aria-pressed',String(Number(b.dataset.d)===d))}
for(const b of $('dirs').children)b.onclick=()=>{if(!busy)setDir(Number(b.dataset.d))};
$('weight').oninput=()=>txt('pct',$('weight').value+'%');
$('resultBtn').onclick=async()=>{
 const id=key;busy=true;$('resultBtn').disabled=true;$('weight').disabled=true;txt('resultBtn','분석 중…');
 try{
  let s=await api('preferences',JSON.stringify({favorite,direction,weight:Number($('weight').value)}),id);
  while(key===id&&!s.results){progress(s);await wait(500);if(key!==id)return;s=await api('status','',id)}
  if(key===id){render(s);show('result')}
 }catch(e){if(id===key)fail(e)}
 finally{if(id===key){busy=false;$('weight').disabled=false;$('resultBtn').disabled=false;txt('resultBtn','추천 결과 보기 →')}}
};
function card(label,t,desc){
 const el=document.createElement('article');el.className='card';
 const im=new Image();im.src=photos[t];im.alt=fmt(t);
 const copy=document.createElement('div');
 for(const [tag,text] of [['small',label],['h2',fmt(t)],['p',desc]]){
  const item=document.createElement(tag);item.textContent=text;copy.append(item);
 }
 el.append(im,copy);$('cards').append(el);
}
function describeAngle(angle, side){
 if(favorite===angle)return '직접 고른 사진과 같아요.';
 if(favorite!==null && favorite*angle>0){
  const delta=Math.abs(angle)-Math.abs(favorite);
  const amount=delta>0?'더':'덜';
  return '고른 사진보다 고개를 '+Math.abs(delta)+'° '+amount+' 돌린 각도예요.';
 }
 if(favorite!==null)return '직접 고른 사진은 '+fmt(favorite)+(favorite===0?'이에요.':'예요.');
 if(side==='비슷함')return '양쪽이 비슷해서 전체 사진 중에서 골랐어요.';
 return '이번에 찍은 사진 중 가장 잘 나온 각도예요.';
}
function render(s){
 const r=s.results['A-Q'];
 $('cards').replaceChildren();
 txt('saved','');
 $('save').disabled=false;
 card('AI 추천',r.angle,describeAngle(r.angle,r.side));
 if((favorite!==null||direction)&&Number($('weight').value)>0){
  const description=r.angle===r.custom
   ?'취향을 반영해도 같은 각도를 추천해요.'
   :favorite===r.custom?'직접 고른 사진과 같아요.':'취향을 반영해 추천 각도가 바뀌었어요.';
  card('내 취향을 반영한 추천',r.custom,description);
 }
}
$('edit').onclick=()=>{show('choose');poll(key)};
$('save').onclick=async()=>{
 const id=key;$('save').disabled=true;
 try{const d=await api('save','',id);if(id===key)txt('saved','저장 완료  ·  '+d.path)}
 catch(e){if(id===key){txt('saved',e.message);$('save').disabled=false}}
};
