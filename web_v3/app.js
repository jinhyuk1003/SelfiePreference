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
 $('retake').hidden=page!=='result';
 document.querySelector('.privacy').hidden=page==='result';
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
 $('photos').replaceChildren();$('strip').replaceChildren();
 $('zoom').close();
 $('largePhoto').removeAttribute('src');
 $('compare').open=false;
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
const angles=Array.from({length:17},(_,i)=>5*i-40);
let recommended=0;
let previewIndex=0;
for(let degree=-40;degree<=40;degree+=2){
 const tick=document.createElementNS('http://www.w3.org/2000/svg','line');
 tick.setAttribute('x1',180);
 tick.setAttribute('x2',180);
 tick.setAttribute('y1',10);
 tick.setAttribute('y2',degree===0?68:degree%10===0?22:16);
 tick.setAttribute('transform','rotate('+degree+' 180 250)');
 $('marks').append(tick);
}

function preview(index){
 previewIndex=index;
 const angle=angles[index];
 $('largePhoto').src=photos[angle];
 txt('zoomTitle',fmt(angle)+(angle===recommended?' · 추천':''));
 txt('position',(index+1)+' / '+angles.length);
 $('prevPhoto').disabled=index===0;
 $('nextPhoto').disabled=index===angles.length-1;
 if(!$('zoom').open)$('zoom').showModal();
}
// The six-column sheet starts at -40° and advances in 5° steps.
function showAngle(angle){
 const index=angles.indexOf(angle);
 const sheet=$('angleSheet');
 const head=$('head');
 const draw=()=>{
  const width=sheet.naturalWidth/6;
  const height=sheet.naturalHeight/3;
  const context=head.getContext('2d');
  context.clearRect(0,0,head.width,head.height);
  context.drawImage(sheet,(index%6)*width,Math.floor(index/6)*height,width,height,
                    0,0,head.width,head.height);
 };
 if(sheet.complete && sheet.naturalWidth)draw();
 else sheet.onload=draw;
 $('pointer').setAttribute('transform','rotate('+angle+' 180 250)');
}
$('dismiss').onclick=()=>$('zoom').close();
$('prevPhoto').onclick=()=>preview(previewIndex-1);
$('nextPhoto').onclick=()=>preview(previewIndex+1);
$('zoom').onkeydown=event=>{
 if(event.key==='ArrowLeft')$('prevPhoto').click();
 if(event.key==='ArrowRight')$('nextPhoto').click();
};

const strip=$('strip');
function updateArrows(){
 $('earlier').disabled=strip.scrollLeft<=1;
 $('later').disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
}
strip.onscroll=updateArrows;
new ResizeObserver(updateArrows).observe(strip);
function scrollGallery(direction){
 const step=strip.children[1].offsetLeft-strip.children[0].offsetLeft;
 strip.scrollBy({left:direction*step*Math.max(1,Math.floor(strip.clientWidth/step)),behavior:'smooth'});
}
$('earlier').onclick=()=>scrollGallery(-1);
$('later').onclick=()=>scrollGallery(1);

function render(s){
 const result=s.results['A-Q'];
 recommended=result.custom;

 txt('side',recommended===0?'정면':recommended>0?'왼얼사':'오얼사');
 txt('degrees',recommended===0?'':Math.abs(recommended)+'°');
 showAngle(recommended);
 $('personalNote').hidden=recommended===result.angle;
 strip.replaceChildren();
 angles.forEach((angle,index)=>{
  const tile=document.createElement('button');
  const image=new Image();
  image.src=photos[angle];
  image.alt='';
  tile.append(image,fmt(angle));
  if(angle===recommended)tile.setAttribute('aria-current','true');
  tile.setAttribute('aria-label',fmt(angle)+(angle===recommended?' 추천':'')+' 사진 확대');
  tile.onclick=()=>preview(index);
  strip.append(tile);
 });
 requestAnimationFrame(()=>{
  const selected=strip.querySelector('[aria-current]');
  if(!selected)return;
  strip.scrollLeft=selected.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2;
  updateArrows();
 });
 txt('saved','');
 $('save').disabled=false;
}
$('edit').onclick=()=>{show('choose');poll(key)};
$('save').onclick=async()=>{
 const id=key;$('save').disabled=true;
 try{const d=await api('save','',id);if(id===key)txt('saved','저장 완료  ·  '+d.path)}
 catch(e){if(id===key){txt('saved',e.message);$('save').disabled=false}}
};
