(()=>{
'use strict';
const $=s=>document.querySelector(s);
const canvas=$('#art'), field=$('#field'), sky=$('#sky'), touch=$('#touch'), prompt=$('#prompt');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const c=canvas.getContext('2d'), b=sky.getContext('2d',{alpha:false});
const {cos,sin,PI,sqrt,abs,max,min,exp,floor}=Math, TAU=PI*2;
const unit=x=>max(0,min(x,1)),smooth=x=>(x=unit(x),x*x*(3-2*x)),fade=(a,b,v)=>smooth((v-a)/(b-a));
const lerp=(a,b,t)=>a+(b-a)*t;
function generator(seed){return ()=>((seed=1664525*seed+1013904223>>>0)/4294967296)}
const rnd=generator(22917);
const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const header=$('header'),wishes=$('#wishes'),label=$('#label'),intro=prompt.innerHTML;
let dots=document.body.dataset.mode==='particles';
// Equatorial star positions in degrees. East is left, the field is rotated for the card.
const aries=[[42.496,27.261],[31.793,23.463],[28.660,20.808],[28.383,19.294]].map(([ra,dec])=>{
 const x=(42.496-ra)*cos(23*PI/180)*51.4, y=(27.261-dec)*51.4, angle=-.92;
 return [147+cos(angle)*x-sin(angle)*y,553+sin(angle)*x+cos(angle)*y];
});
const [hx,hy]=aries[1];
const starNames=['41 Ari','α','β','γ'];
function spark(ctx,x,y,r,paint='#ffebbd',turn=0){
 ctx.beginPath();
 for(let i=0;i<8;i++){
  const a=i*PI/4+turn,d=i%2?r*.155:r;
  ctx.lineTo(x+d*cos(a),y+d*1.21*sin(a))
 }
 ctx.fillStyle=paint;ctx.fill()
}
function halo(ctx,x,y,r,color){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 for(const [t,a] of [[0,'f8'],[.068,'b0'],[.2,'52'],[.56,'14'],[1,'00']])g.addColorStop(t,color+a);
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
}
// A very low-resolution octave-noise sky is sampled once and reused.
function skyTexture(){
 const r=generator(801),v=Float32Array.from({length:65536},r);
 const noise=(x,y)=>{
  let i=floor(x),j=floor(y)*256,u=smooth(x-i),w=smooth(y-floor(y));
  i+=j;return lerp(lerp(v[i],v[i+1],u),lerp(v[i+256],v[i+257],u),w)
 };
 let img=makeCanvas(280,420),ctx=img.getContext('2d'),frame=ctx.createImageData(280,420);
 for(let row=0;row<420;row++)for(let col=0;col<280;col++){
  let x=col/280,y=row/420,k=(col+row*280)*4;
  let cloud=0,a=.52;
  for(let l=5;l<200;l*=2){cloud+=a*noise(1+x*l,5+y*l*1.2);a*=.56}
  let u=y-.63+.46*x+.15*(cloud-.5),belt=exp(-72*u*u);
  let val=cloud*cloud*2.6*belt;
  let center=exp(-3*(x-.49)**2-8*(y-.42)**2),grain=4*r();
  frame.data[k]=3+10*center+val*(11+24*x)+grain;
  frame.data[k+1]=6+17*center+val*(15+6*(1-x))+grain;
  frame.data[k+2]=17+39*center+val*47+grain;
  frame.data[k+3]=255;
 }
 ctx.putImageData(frame,0,0);return img
}
const nebula=skyTexture();
let scale=1;
function resize(){
 const d=min(2.5,window.devicePixelRatio||1),w=sky.clientWidth,h=sky.clientHeight;
 sky.width=Math.round(w*d);sky.height=Math.round(h*d);b.setTransform(d,0,0,d,0,0);
 b.fillStyle='#040719';b.fillRect(0,0,w,h);
 const texW=max(w,h*.69),texH=max(h,w*.88);
 b.drawImage(nebula,(w-texW)/2,(h-texH)*.43,texW,texH);
 const r=generator(331);
 for(let i=0;i<min(3700,900+w*h/390);i++){
  const x=w*r(),y=h*r(),q=r()**6;
  b.globalAlpha=(.16+.7*r())*(y<h*.68?1:.63);
  const ink=r()>.77?'#ffe4ad':'#cfdefd';
  if(q>.94)spark(b,x,y,1.4+r()*2.6,ink);
  else{b.fillStyle=ink;const a=.35+1.2*q;b.fillRect(x,y,a,a)}
 }
 b.globalAlpha=1;
 scale=min(1.3,field.clientWidth*d/1000);
 canvas.width=1540*scale;canvas.height=1481*scale;
 c.setTransform(scale,0,0,scale,canvas.width/2-500*scale,canvas.height/2-400*scale)
}
// Drawing the type and light sprites once keeps thousands of particles inexpensive.
const colors=['#841740','#b71d3d','#e82a40','#ff4541','#ff674d','#ff8962','#ffa786','#ffd0a2','#ffe4c5',
 '#954125','#c77635','#e19b4a','#ffc766','#ffdc8b','#ffedb1','#fff7da',
 '#a4bfee','#c7dcff','#fff5d6','#fffefa'];
const glyphs='.:,+*01%#@x$',fontAtlas=makeCanvas(32*glyphs.length,32*colors.length),fa=fontAtlas.getContext('2d');
const lights=makeCanvas(64*colors.length,64),la=lights.getContext('2d');
fa.font='bold 25px monospace';fa.textAlign='center';fa.textBaseline='middle';
colors.forEach((col,i)=>{
 fa.fillStyle=col;[...glyphs].forEach((ch,j)=>fa.fillText(ch,16+j*32,16+i*32));
 let x=i*64+32,g=la.createRadialGradient(x,32,0,x,32,32);
 for(let [off,a] of [[0,'ff'],[.21,'ff'],[.33,'be'],[.49,'45'],[.8,'0e'],[1,'00']])g.addColorStop(off,col+a);
 la.fillStyle=g;la.fillRect(i*64,0,64,64)
});
function point(x,y,r,k){c.drawImage(lights,64*k,0,64,64,x-r,y-r,2*r,2*r)}
const far=Array.from({length:175},()=>({x:rnd()*1350-175,y:rnd()*1340-270,r:1.5+5*rnd()**3,v:TAU*rnd(),s:rnd()}));
function line(x,y,X,Y){c.moveTo(x,y);c.lineTo(X,Y)}
function circle(x,y,r){c.moveTo(x+r,y);c.arc(x,y,r,0,TAU)}
function chart(t,progress){
 const idle=1-fade(.065,.43,progress);
 c.save();c.translate(500,399);c.rotate(-.41);
 c.lineWidth=1.4;c.strokeStyle='#edc880';c.globalAlpha=.15+.32*idle;
 for(const [w,h] of [[457,308],[470,321]]){
  c.beginPath();c.ellipse(0,0,w,h,0,0,TAU);c.stroke()
 }
 c.beginPath();
 for(let i=0;i<144;i++){
   const a=i*TAU/144+t*.012;
   if(i%36===0)spark(c,462*cos(a),314*sin(a),12);
 }
 c.beginPath();
 for(let i=0;i<144;i++){
   const a=i*TAU/144+t*.012,l=i%6===0?14:4;
   line(457*cos(a),308*sin(a),(457+l)*cos(a),(308+l)*sin(a))
 }
 c.stroke();
 c.rotate(.27);c.globalAlpha=.095*idle;c.setLineDash([3,9]);c.beginPath();c.ellipse(0,0,478,265,0,0,TAU);c.stroke();
 c.restore();
 if(idle<.001)return;
 c.save();c.globalAlpha=idle;
 const grad=c.createLinearGradient(140,535,858,280);
 grad.addColorStop(0,'#9bd4fc');grad.addColorStop(.61,'#fff0c8');grad.addColorStop(1,'#bad7ff');
 c.strokeStyle=grad;c.lineWidth=2.2;c.beginPath();
 for(let i=0;i<4;i++)c.lineTo(...aries[i]);
 c.stroke();
 const sweep=(t*.32)%1;
 for(let i=1;i<4;i++){
  const s=aries[i-1],d=aries[i],f=unit((sweep-[0,0,.62,.86][i])/[0,.62,.24,.14][i]);
  point(lerp(s[0],d[0],f),lerp(s[1],d[1],f),10,19);
 }
 c.globalCompositeOperation='lighter';
 aries.forEach(([x,y],i)=>{
  const pulse=.96+.09*cos(2*t+i*2),r=[20,38,24,16][i]*pulse;
  c.globalAlpha=idle*.8;
  halo(c,x,y,r*4,i===1?'#ffbc62':'#85bdff');
  c.globalAlpha=idle*.45;spark(c,x,y,r*.83,'#ffdb93',.77);
  c.globalAlpha=idle;spark(c,x,y,r*1.14,i===1?'#fff4bf':'#e8f5ff');point(x,y,r*.65,19);
  if(i===1){
   c.lineWidth=1.6;c.strokeStyle='#ffdf9d';c.globalAlpha=idle*.75;c.beginPath();circle(x,y,48);c.stroke();
   const q=(t*.55)%1;c.globalAlpha=idle*(1-q)*.65;c.beginPath();circle(x,y,52+49*q);c.stroke()
  }
  c.font='italic 33px Georgia,serif';c.globalAlpha=.82*idle;c.fillStyle='#ffebc2';
  c.fillText(starNames[i],x+[-31,-16,-10,28][i],y+[64,-70,-45,25][i])
 });
 c.restore()
}
// Sample the fleece and face in a local body frame. The limbs use their own joint coordinates.
const mask=makeCanvas(1000,700),m=mask.getContext('2d',{willReadFrequently:true});
function shape(d,stops,vec,edge){
 const path=new Path2D(d),g=m.createLinearGradient(...vec);
 stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));m.fillStyle=g;m.fill(path);
 if(edge){m.strokeStyle=edge;m.lineWidth=5;m.stroke(path)}
}
shape('M326 380Q254 318 190 403Q232 428 301 418Z',['#ffe1bd','#e32241'],[253,371,275,420]);
shape('M278 416Q268 375 310 363 Q315 326 363 331Q385 302 415 309Q437 278 473 285 Q505 257 531 263Q562 229 611 221L695 292 Q675 302 665 344Q650 391 599 408 Q578 456 534 448 Q514 484 467 471 Q432 503 391 497 Q356 531 322 506 Q260 508 268 461Q247 430 278 416Z',
 ['#ffe1c4','#ff8c66','#ff3741','#ec0c32','#8e143a'],[415,289,487,477],'#ff8367');
for(let [x,y,r] of [[321,403,44],[393,352,35],[453,338,52],[529,323,46],[583,349,37],[510,396,54],[441,423,42],[362,460,36],[303,457,28]]){
 m.lineWidth=10;m.beginPath();m.arc(x,y,r,3.44,6.89);m.strokeStyle='#ffd39c86';m.stroke();
 m.beginPath();m.arc(x,y,r*.72,.18,3.86);m.strokeStyle='#88133190';m.stroke()
}
shape('M559 227Q491 151 427 202 Q489 212 524 249Z',['#ffd987','#fa4833'],[480,177,486,222]);
shape('M591 209Q678 135 733 198Q751 217 773 249L822 266Q853 274 836 303L818 324Q796 333 763 318Q700 335 658 310Q620 291 602 269Z',
 ['#ffefbc','#ff9a69','#f8403b','#a61d35'],[707,190,685,322],'#ffa371');
shape('M692 205Q734 136 794 166Q761 207 692 205Z',['#ffd6a2','#f54f45'],[734,151,740,211]);
m.fillStyle='#351126';m.fill(new Path2D('M807 282Q831 270 837 286L826 299Z'));
m.beginPath();m.ellipse(728,244,16,10,.04,0,TAU);m.fill();
m.strokeStyle='#6d182d';m.lineWidth=5;m.beginPath();m.moveTo(780,304);m.quadraticCurveTo(807,314,819,305);m.stroke();
const pixels=m.getImageData(0,0,1000,700).data;
const clouds=[];
function horn(u){
 const a=-1.19+TAU*1.14*u,r=9+102*u;
 return [hx+r*cos(a),hy+r*.956*sin(a),a]
}
function populate(particles){
 const ps=[],rand=generator(45129);
 function add(x,y,ink,at,kind=0,leg=-1,seg=0,f=0,h=0,spiral=0){
  const q=rand(),theta=rand()*TAU,r=170+Math.sqrt(rand())*670;
  let ox=500+cos(theta)*r,oy=390+sin(theta)*r*1.1;
  if(rand()<.28){const a=aries[floor(rand()*4)];ox=a[0]+180*(rand()-.5);oy=a[1]+164*(rand()-.5)}
  const duration=.235+.094*rand(),finish=min(.998,max(duration+.002,at+.057*(rand()-.5)));
  ps.push({x,y,kind,leg,seg,f,h,spiral,ink,ox,oy,q,theta,finish,duration,sample:(theta*37.87)%1,
   glyph:floor(unit(.44*q+.5*rand()+.12)*11.99),size:particles?3.25+5.25*rand()**1.8:17.6+rand()*3.4,
   bend:(rand()-.5)*1.18})
 }
 function limb(i){
  const front=i>1,far=i%2===0;
  const widths=front?[49,27,14,13]:[60,34,16,15],lens=front?[85,106,77]:[109,102,76];
  const dy=particles?4.8:11.5;
  for(let j=0;j<3;j++)for(let y=0;y<lens[j];y+=dy){
   const f=y/lens[j],r=lerp(widths[j],widths[j+1],f)*.89;
   for(let h=-r;h<=r;h+=particles?4.9:8.4){
    const hoof=j===2&&f>.78;
    let k=hoof?(far?9:12):floor((far?1:3)+rand()*2.5-1.5*h/r);
    add(0,0,max(0,k),.68+(j+f)*.085+(front?0:.045),1,i,j,f,h+(particles?rand()*3:0))
   }
  }
 }
 limb(0);limb(2);
 const step=particles?4.85:13.3;
 for(let v=130;v<544;v+=step)for(let u=180;u<850;u+=step*.73){
  let x=u+(particles?(rand()-.5)*3.6:0),y=v+(particles?(rand()-.5)*4:0);
  const i=4*(floor(y)*1000+floor(x));
  if(pixels[i+3]<90||pixels[i]<80)continue;
  if(Math.hypot(x-hx,y-hy)<77)continue;
  const k=floor(unit((pixels[i]-123)/420+pixels[i+1]/326+.21*(rand()-.5))*8.99);
  const face=x>639||y<233;
  add(x,y,k,face?.52+abs(x-630)*.00052:.55+.31*unit((609-x+.31*(y-335))/425),face?2:0)
 }
 limb(1);limb(3);
 // A widening coil. Progress follows arc angle from the core to the root.
 const n=particles?190:58;
 for(let i=0;i<=n;i++){
  const u=i/n,[cx,cy,a]=horn(u),radius=5+26*sqrt(u);
  const spacing=particles?3.8:9.2;
  for(let j=-radius;j<=radius;j+=spacing){
   const off=j+(rand()-.5)*spacing*.7;
   let k=floor(unit(.52+.20*cos(a+2)+.24*cos(j*.11)+.20*rand()-.16*abs(off/radius))*6.99)+9;
   add(cx+off*cos(a),cy+off*sin(a),k,.316+.234*u,3,-1,0,0,0,u)
  }
 }
 // Bake the rigid layer at high resolution in local coordinates only.
 const tile=makeCanvas(1110,735),g=tile.getContext('2d');
 g.scale(1.5,1.5);g.translate(-150,-90);
 const rear=[],front=[],glints=[];
 for(const q of ps){
  if(q.kind===1){(q.leg%2===0?rear:front).push(q);continue}
  if(q.q>.944)glints.push(q);
  const {ink,x,y}=q;
  g.globalAlpha=.87+.12*sin(q.theta);
  if(particles){
   const r=q.size*(1.07+.2*sin(q.theta));
   g.drawImage(lights,64*ink,0,64,64,x-r,y-r,2*r,2*r)
  }else{
   const r=q.size*.5;
   g.drawImage(fontAtlas,32*q.glyph,32*ink,32,32,x-r,y-r,2*r,2*r)
  }
 }
 ps.moving=[...rear,null,...front];ps.fleece=tile;ps.glints=glints;
 return ps
}
function cloud(){const i=dots?1:0;return clouds[i]||(clouds[i]=populate(dots))}
cloud();
// Joint chains for each hind and foreleg in the support, push-off, flight and landing poses.
const legs=[
 [[419,522,370,592,360,669],[357,535,273,597,233,654],[323,504,248,534,203,611],[386,498,329,557,357,633],[415,514,400,614,401,669]],
 [[348,534,278,600,264,669],[291,515,183,593,115,623],[247,487,163,547,93,586],[303,534,258,588,252,642],[371,526,308,588,325,669]],
 [[639,472,635,589,614,669],[647,423,689,485,666,550],[660,369,757,359,808,415],[651,458,748,513,745,593],[633,486,685,599,679,669]],
 [[565,485,555,591,539,669],[642,421,732,450,741,524],[689,343,818,309,889,368],[644,463,748,537,784,620],[604,485,632,600,621,669]]
];
const roots=[[385,425],[340,425],[574,350],[550,375]];
function pose(age,still,inMotion){
 // The camera travels with the ram. The ridge of stars streams past on each stride.
 const a=still?.495:(age/2.38)%1;
 const phase=a<.2?0:a<.495?1:a<.71?2:3;
 const v=smooth((a-[0,.2,.495,.71][phase])/[.2,.295,.215,.29][phase]);
 const move=keys=>lerp(keys[2],lerp(keys[phase],keys[phase+1],v),inMotion);
 const dx=move([-69,-53,15,72,-69]),dy=move([73,38,-55,33,73]);
 const rot=move([.325,.09,-.025,.41,.325]),sy=move([.91,1.02,1,1.01,.91]),size=move([.82,.9,.955,.86,.82]);
 const co=cos(rot),si=sin(rot);
 function local(x,y){
  const X=x-465,Y=(y-392)*sy;
  return [465+co*X-si*Y,392+dy+si*X+co*Y]
 }
 const bones=legs.map((keys,i)=>{
   const chain=[local(...roots[i])],j=keys[phase],k=keys[phase+1];
   for(let u=0;u<6;u+=2){
    let x=lerp(j[u],k[u],v),y=lerp(j[u+1],k[u+1],v);
    if(phase===3){
      const mid=smooth((v-.4)/.6);
      x=lerp(x,keys[0][u],mid)-sin(PI*v)*(i%2?10:-45);
      y=lerp(y,keys[0][u+1],mid)-(i%2?85:19)*sin(PI*v)
    }
    chain.push([lerp(keys[2][u],x,inMotion),lerp(keys[2][u+1],y,inMotion)])
   }
   return chain.slice(1).map(([x,y],id)=>{
    const [X,Y]=chain[id],u=x-X,w=y-Y,l=max(1,sqrt(u*u+w*w));
    return {X,Y,u,w,nx:w/l,ny:-u/l}
   })
 });
 return {dx,dy,sy,size,si,co,bones,local};
}
function assemble(p,t,age,still){
 const ps=cloud(),go=still?0:fade(0,.68,age)*fade(.52,.84,p);
 const {dx,dy,size,si,co,sy,bones,local}=pose(age+1.178,still,fade(.50,.84,p));
 const sc=lerp(1,size,go),ox=500+dx*go,oy=390+go*4;
 const form=fade(.22,.96,p);
 // A wake follows the hind hooves, with each spark inheriting the height at release.
 if(go>0){
   for(let i=0;i<92;i++){
    const q=far[i],life=(age*1.17+q.s)%1,when=(age-life*.8547+1.178)/2.38;
    const travel=unit(.5-.5*cos(TAU*when));
    let x=lerp(233,74,travel)-life*356+q.r*6;
    let y=lerp(640,545,travel)+sin(q.v)*life*145-43*life*life;
    c.globalAlpha=go*(1-life)*.75;
    point(x,y,3+q.r*1.7,i%4?6:14);
    if(i%13===0)spark(c,x,y,5+q.s*3)
   }
   c.globalAlpha=1
 }
 c.save();c.translate(ox,oy);c.scale(sc,sc);c.translate(-500,-390);
 if(form>.01){
  let [x,y]=local(476,390);
  c.globalAlpha=(dots?.43:.28)*form;halo(c,x,y,370,'#ff2a3c');
  c.globalAlpha=1
 }
 
 let [cx,cy]=local(hx,hy);
 if(p>.11){
  c.globalAlpha=.55*fade(.11,.28,p);halo(c,cx,cy,156,'#f48b32');c.globalAlpha=1
 }
 let gd=unit((p-.316)/.234),head=horn(gd),[tipX,tipY]=local(head[0],head[1]);

 // Reuse the resolved fleece as a rigid layer. All joints and streaming points remain live.
 const cached=p>.966,items=cached?ps.moving:ps;
 // Thin the moving layer on slower screens. The finished fleece retains every point.
 const thin=dots&&!still?load:0, keep=1-.60*thin,legKeep=1-.3*thin,boost=1/sqrt(keep),legBoost=1/sqrt(legKeep);
 for(let i=0;i<items.length;i++){
  const q=items[i];
  if(q===null){
   c.save();c.globalAlpha=1;
   c.translate(465,392+dy);c.transform(co,si,-si*sy,co*sy,0,0);
   c.drawImage(ps.fleece,150-465,90-392,740,490);
   for(let j=0;j<ps.glints.length;j++){
    const g=ps.glints[j],k=sin(t*3.05+g.theta+g.x*.013);
    if(k>.77){c.globalAlpha=(k-.77)*2.9;point(g.x-465,g.y-392,9,g.kind===3?15:7)}
   }
   c.restore();continue
  }
  if(thin>0&&q.sample>(q.kind===1?legKeep:keep)&&q.q<.988)continue;
  const s=unit(1+(p-q.finish)/q.duration);
  if(s<=0)continue;
  const e=smooth(s),rem=1-e;
  let x,y;
  if(q.kind===1){
   const j=bones[q.leg][q.seg];
   x=j.X+j.u*q.f+q.h*j.nx;
   y=j.Y+j.w*q.f+q.h*j.ny
  }else{
   let X=q.x-465,Y=(q.y-392)*sy;
   x=465+co*X-si*Y;y=392+dy+si*X+co*Y
  }
  let opacity=.87+.12*sin(q.theta+3*t);
  if(s<1){
   let X=500+(q.ox-ox)/sc,Y=390+(q.oy-oy)/sc;
   let bend=q.bend*4*e*rem;
   if(q.kind===3){
    const a=rem*(4.9+q.q*2.8),ux=X-cx,uy=Y-cy;
    X=cx+ux*cos(a)-uy*sin(a);Y=cy+uy*cos(a)+ux*sin(a)
   }
   const u=X-x,v=Y-y;
   x+=u*rem-v*bend;y+=v*rem+u*bend;
   opacity*=fade(0,.31,s)*(.21+.79*e);
   if(q.q>(dots?.991:.959)){
    c.globalAlpha=unit(opacity*1.45);
    point(x,y,9+14*rem,q.kind===3?14:18);
    if(q.q>.988)spark(c,x,y,4+8*rem)
    // Tangents of the incoming spiral and the smaller arcs behind the stars.
    if(s<.86){
     const tail=(speed<0?-1:1)*e*rem*.46;
     let tu=u, tv=v;
     if(q.kind===3){tu-=rem*5.4*(Y-cy);tv+=rem*5.4*(X-cx)}
     const length=min(1,88/(1+abs(tail)*sqrt(tu*tu+tv*tv)));
     c.strokeStyle=q.kind===3?'#ffdb8799':'#d7e6ff82';c.lineWidth=dots?1.55:1.95;
     c.beginPath();line(x,y,x+tu*tail*length,y+tv*tail*length);c.stroke()
    }
   }
  }
  if(x< -240||x>1240||y< -302||y>1105)continue;
  const flow=s<.88;
  let color=flow?(q.q>.6?17:18):q.ink;
  if(s>.88&&s<.98)color=q.kind===3?15:7;
  c.globalAlpha=opacity;
  if(dots){
   const r=(q.kind===1?legBoost:boost)*q.size*(.73+.34*e+.2*sin(q.theta+t*2));
   point(x,y,r,color);
   if(!flow&&q.q>.984)point(x,y,r*1.65,q.kind===3?15:7)
  }else if(s<.48){
   point(x,y,7+q.q*4,color)
  }else{
   const r=.5*q.size*(.71+.29*e);
   c.drawImage(fontAtlas,32*q.glyph,32*color,32,32,x-r,y-r,r*2,r*2)
  }
 }
 c.globalAlpha=1;
 if(p>.2&&p<.61){
  const glow=fade(.2,.34,p)*(1-fade(.53,.61,p));
  c.globalAlpha=glow;halo(c,tipX,tipY,99,'#ffd674');spark(c,tipX,tipY,22,'#fffce5',t*2)
 }
 if(p>.55){
  const [ex,ey]=local(728,244);
  c.globalAlpha=fade(.55,.65,p);c.fillStyle='#180f25';
  c.beginPath();c.ellipse(ex,ey,12,9,si,0,TAU);c.fill();spark(c,ex+2,ey-1,5.4,'#fffce3')
 }
 c.restore()
}
let load=0,progress=0,speed=0,wanted=false,run=0,drift=0,last=-1,raf=0,clock=0;
function paint(){
 const still=motion.matches,p=progress,t=still?0:clock;
 c.clearRect(-275,-342,1550,1490);
 const introMove=1-fade(.05,.8,p);
 c.save();c.translate(0,62*introMove);
 // A separate, slower layer of moving stars gives the jump forward motion.
 for(let i=0;i<far.length;i++){
  const q=far[i],slide=still?0:drift*(55+q.s*210);
  const x=((q.x+175-slide)%1350+1350)%1350-175,y=q.y+6*sin(q.v+t*.25);
  c.globalAlpha=(.45+.33*sin(q.v+t*1.5))*unit(min((x+175)/155,(1175-x)/155,(y+270)/195,(1070-y)/195));
  spark(c,x,y,q.r,i%3?'#def4ff':'#ffe1a2');
  if(q.r>5)point(x,y,12,17)
 }
 c.globalAlpha=1;
 chart(t,p);
 if(p>.003)assemble(p,t,run,still);
 c.restore()
}
function updateText(){
 const p=progress,mark=fade(.24,.73,p),words=fade(.62,.96,p),opening=1-fade(0,.2,p);
 header.style.opacity=mark;header.style.transform='translateY('+((1-mark)*-8)+'px)';
 wishes.style.opacity=words;wishes.style.transform='translateY('+((1-words)*10)+'px)';
 label.style.opacity=opening;
 prompt.style.opacity=wanted?fade(.8,1,p):opening;
}
function tick(now){
 if(raf)raf=0;
 const still=motion.matches;
 if(last<0)last=now-17;
 const delta=now-last,limit=progress>0?31:48;
 if(!still&&delta<limit-.6){raf=requestAnimationFrame(tick);return}
 last=now;
 // Use elapsed time for the reveal even when the renderer misses frames.
 // Visibility changes reset last, so a background tab never skips the animation.
 const dt=min(.55,delta*.001);
 if(!still){
  if(delta>68)load=min(1,load+.18);
  else if(delta<45)load=max(0,load-.025);
 }
 clock+=dt;
 const prev=progress;
 if(still){progress=+wanted;run=0;speed=0}
 else{
  const target=wanted?1/4.05:-1/2.35;
  const change=(target-speed)*(1-exp(-dt*14));
  progress=unit(progress+dt*target-change/14);
  speed+=change;
  if(progress===1||progress===0)speed=0;
  if(progress>.81){const step=min(dt,.22)*fade(.81,.99,progress);run+=step;drift+=step}
  if(progress===0)run=0
 }
 if(progress!==prev)updateText();
 paint();
 if(!still)raf=requestAnimationFrame(tick)
}
function start(){
 if(raf)cancelAnimationFrame(raf);
 last=-1;raf=requestAnimationFrame(tick)
}
function setState(on){
 wanted=on;
 prompt.innerHTML=on?'다시 누르면 별이 흩어집니다':intro;
 touch.setAttribute('aria-pressed',String(on));
 touch.setAttribute('aria-label',on?'별 흩뜨리기':'양자리의 별을 모아 새해 인사 열기');
 wishes.setAttribute('aria-hidden',String(!on));
 updateText();if(!raf)start()
}
touch.addEventListener('click',()=>setState(!wanted));
const modes=document.querySelectorAll('[data-style]');
modes.forEach(el=>el.addEventListener('click',()=>{
 dots=el.dataset.style==='particles';
 modes.forEach(x=>x.setAttribute('aria-pressed',String(el===x)));
 cloud();paint()
}));
window.addEventListener('resize',()=>{resize();paint()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){cancelAnimationFrame(raf);raf=0}else start()
});
if(motion.addEventListener)motion.addEventListener('change',start);
resize();setState(false);paint();
})();
