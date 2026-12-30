'use strict';

// Orthographic sculpture. Each horizontal ring is a cross-section of the
// same 3D surface. Yaw preserves height, so each ring casts one scanline.
function createAnglePreview(canvas, pointer) {
 const ctx = canvas.getContext('2d');
 const {width, height} = canvas;
 const center = width / 2;
 const image = ctx.createImageData(width, height);
 const depth = new Float32Array(width * height);
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 let frame = 0;
 let rings;

 // Height, half width, front and back depths in model coordinates.
 const profile = [
  [32,0,0,0],[35,31,28,-32],[46,65,58,-71],[65,94,85,-99],
  [93,115,101,-121],[131,126,110,-134],[160,127,111,-136],
  [196,124,109,-131],[224,122,110,-124],[250,116,107,-108],
  [277,109,104,-84],[304,94,101,-50],[321,77,99,-17],
  [340,55,100,29],[353,35,97,62],[358,0,85,85]
 ];
 function section(y) {
  const i = profile.findIndex(row => row[0] > y);
  const a = profile[i-1], b = profile[i];
  const prev = profile[Math.max(0,i-2)], next = profile[Math.min(i+1,profile.length-1)];
  const span = b[0]-a[0], t = (y-a[0])/span;
  return [1,2,3].map(k => {
   const m = (b[k]-prev[k])/(b[0]-prev[0]);
   const n = (next[k]-a[k])/(next[0]-a[0]);
   return a[k]+(b[k]-a[k])*t*t*(3-2*t)+span*t*(1-t)*((1-t)*m-t*n);
  });
 }
 function relief(x,y) {
  const bump = (cx,cy,w,h) => Math.exp(-(((x-cx)/w)**2+((y-cy)/h)**2));
  const lid = 196+0.004*(x-48)**2;
  const mouth = 291-0.001*x*x+0.8*Math.cos(x/6);
  return 8*bump(48,168,41,15)-11*bump(48,197,37,24)
   + 10*bump(48,200,24,13)-2*bump(48,lid,25,2.5)
   + 8*bump(76,227,36,27)-4*bump(82,270,29,32)
   + 18*bump(0,220,14,44)+29*bump(0,245,17,14)
   + 10*bump(16,250,10,8)-5*bump(12,255,6,3)
   + 5*bump(0,281,44,28)-2*bump(0,271,5,11)
   + 4*bump(8,mouth-5,21,5)+5*bump(0,mouth+6,27,6)
   - 3*bump(0,mouth,31,2)-3*bump(0,311,27,7)+5*bump(0,331,35,14);
 }
 function buildRings() {
  const rows = Array.from({length:height},()=>[]);
  function ring(y,cx,cz,rx,rz,detail) {
   const count = Math.max(48,Math.ceil(rx*3));
   const points = new Float32Array((count+1)*2);
   for(let i=0;i<=count;i++){
    const a=2*Math.PI*i/count;
    let x=rx*Math.sin(a);
    const front=Math.cos(a);
    if(cx!==0){
     // Hollow the outer surface of the ear inside a raised rim.
     const earRadius=((y-222)/32)**2+(front*1.32)**2;
     x*=1-0.44*Math.exp(-2*earRadius);
    }
    points[i*2]=cx+x;
    points[i*2+1]=cz+front*rz+(detail && front>0 ? relief(Math.abs(x),y)*Math.min(1,front*3) : 0);
   }
   rows[y].push(points);
  }
  for(let y=32;y<358;y++){
   const [radius,front,back]=section(y);
   ring(y,0,(front+back)/2,radius,(front-back)/2,true);
  }
  for(let y=187;y<=261;y++){
   const t=(y-224)/38, size=Math.sqrt(1-t*t);
   for(const sign of [-1,1])ring(y,sign*(120-6*t),-6,16*size,19*size,false);
  }
  for(let y=251;y<=421;y++){
   const radius=64+9*((y-363)/103)**2;
   ring(y,0,-22,radius,radius+6,false);
  }
  return rows;
 }

 function project(y,points,cos,sin) {
  let lastX, lastZ;
  for(let i=0;i<points.length;i+=2){
   const x=center+cos*points[i]+sin*points[i+1];
   const z=cos*points[i+1]-sin*points[i];
   if(i && lastX!==x){
    const slope=(z-lastZ)/(x-lastX);
    const end=Math.max(lastX,x);
    for(let col=Math.ceil(Math.min(lastX,x));col<=end;col++){
     const index=y*width+col;
     depth[index]=Math.max(depth[index],lastZ+(col-lastX)*slope);
    }
   }
   lastX=x;
   lastZ=z;
  }
 }
 function neighbor(index,z){
  return Math.abs(depth[index]-z)<18 ? depth[index] : z;
 }
 function shade() {
  image.data.fill(0);
  for(let y=32;y<=421;y++){
   for(let x=center-165;x<=center+165;x++){
    const i=y*width+x, z=depth[i];
    if(z===-Infinity || (y>404 && y>421-10*((x-center)/70)**2))continue;
    const nx=(neighbor(i-1,z)-neighbor(i+1,z))/2;
    const ny=(neighbor(i-width,z)-neighbor(i+width,z))/2;
    const norm=Math.hypot(nx,ny,1);
    const key=Math.max(0,(-0.52*nx-0.68*ny+0.52)/norm);
    const rim=Math.max(0,(nx*0.86-ny*0.45-0.25)/norm);
    const shadow=y>275 && z<59 ? Math.min(1,(59-z)/25)*Math.max(0,1-Math.abs(y-336)/68) : 0;
    const light=137+109*key+47*rim**3-50*shadow;
    image.data[4*i]=light+7;
    image.data[4*i+1]=light+3;
    image.data[4*i+2]=light-11;
    image.data[4*i+3]=255;
   }
  }
 }
 function orbit(angle,front){
  const start=Math.PI/2;
  ctx.beginPath();
  ctx.ellipse(center,406,185,34,0,front?0:Math.PI,front?Math.PI:2*Math.PI);
  ctx.strokeStyle=front?'#fff9dfc9':'#fff9df66';
  ctx.lineWidth=1.6;
  ctx.stroke();
  if(!front)return;
  const end=start-angle;
  ctx.fillStyle=ctx.strokeStyle='#ff9256';
  ctx.beginPath();
  ctx.arc(center,440,6,0,2*Math.PI);
  ctx.fill();
  if(Math.abs(angle)<0.04)return;
  ctx.beginPath();
  ctx.ellipse(center,406,185,34,0,start,end,angle>0);
  ctx.lineWidth=3;
  ctx.stroke();
  ctx.save();
  ctx.translate(center+185*Math.cos(end),406+34*Math.sin(end));
  ctx.rotate(Math.atan2(-34*Math.cos(end),185*Math.sin(end))+(angle<0?Math.PI:0));
  ctx.beginPath();
  ctx.moveTo(6,0);ctx.lineTo(-6,8);ctx.lineTo(-6,-8);ctx.fill();
  ctx.restore();
 }
 const surface=document.createElement('canvas');
 surface.width=width;surface.height=height;
 const paint=surface.getContext('2d');
 function draw(degrees){
  const angle=degrees*Math.PI/180;
  const cos=Math.cos(angle),sin=Math.sin(angle);
  depth.fill(-Infinity);
  rings.forEach((row,y)=>row.forEach(points=>project(y,points,cos,sin)));
  shade();
  paint.putImageData(image,0,0);
  ctx.clearRect(0,0,width,height);
  orbit(angle,false);
  ctx.drawImage(surface,0,0);
  orbit(angle,true);
  pointer.setAttribute('transform','rotate('+degrees+' 180 250)');
 }
 function stop(){cancelAnimationFrame(frame);}
 function play(target){
  stop();
  rings ??= buildRings();
  if(reduced.matches || target===0){draw(target);return;}
  let start;
  function animate(now){
   start ??= now;
   const t=Math.min(1,(now-start)/1050);
   draw(t===1?target:target*t*t*(3-2*t));
   if(t<1)frame=requestAnimationFrame(animate);
  }
  frame=requestAnimationFrame(animate);
 }
 return {play,stop};
}
