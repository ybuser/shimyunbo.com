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

const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const header=$('header'),wishes=$('#wishes'),label=$('#label'),intro=prompt.innerHTML;
// Equatorial star positions in degrees. East is left, the field is rotated for the card.
const aries=[[42.496,27.261],[31.793,23.463],[28.660,20.808],[28.383,19.294]].map(([ra,dec])=>{
 const x=(42.496-ra)*cos(23*PI/180)*51.4, y=(27.261-dec)*51.4, angle=-.92;
 return [147+cos(angle)*x-sin(angle)*y,553+sin(angle)*x+cos(angle)*y];
});

const starNames=['41 Ari','α','β','γ'];
function spark(ctx,x,y,r,paint='#ffebbd'){
 const i=palette.indexOf(paint);
 mark(x,y,i>=0?i:paint[2]==='f'?26:28,5,4.1*r)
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
function line(x,y,X,Y){c.moveTo(x,y);c.lineTo(X,Y)}
function circle(x,y,r){c.moveTo(x+r,y);c.arc(x,y,r,0,TAU)}

// The scene uses Y up, X along the stride, Z across the animal.
// A small software depth buffer samples the lit surfaces at sub-character resolution.
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(Math.hypot(...a)||1));
const turn=(a,b=0)=>{
 const x=cos(a),y=sin(a),z=cos(b),w=sin(b);
 return (i,j,k)=>[z*(i*x-j*y)-w*k,i*y+j*x,w*(i*x-j*y)+z*k]
};
function frame(o,a,b=0){
 const rot=turn(a,b),f=(x,y,z)=>add(o,rot(x,y,z));
 f.rot=rot;return f
}
const NX=112,NY=68,SS=3,W=NX*SS,H=NY*SS,cw=1000/NX,ch=805/NY;
const Z=new Float32Array(W*H),lum=new Float32Array(W*H),mat=new Uint8Array(W*H),coil=new Float32Array(W*H);
const palette=[
 '#841033','#a00f39','#bc1237','#df183b','#f5273e','#ff4246','#ff5c54','#ff8064','#ff9b72','#ffb687','#ffd5a3','#fff0c3',
 '#91452e','#b26733','#d4873e','#eca044','#febb53','#ffd171','#ffe593','#ffefb2','#fff8d1','#fffde6',
 '#260f29','#4a1530','#7e1e36','#bb5639','#fffdea','#b9dfff','#d3e5ff','#ffe6b0',
 '#f5fff6','#abffdc','#5effc1','#52d4bd','#6ee8fd','#a4eaff','#71b4ff','#c5d1ff','#ffebb9'
];
const chars='.:-=o*x%0#@8$1/;o^+|~';
let proj, yaw, tilt,feet,headPos;
function camera(t){
 yaw=.621+.442*sin(.79*t-.52)+.066*sin(1.58*t-.98);
 tilt=.066+.022*cos(.79*t+.6);
 const C=cos(yaw),S=sin(yaw),U=cos(tilt),V=sin(tilt);
 const focus=8.6,sceneScale=194+7*(1-C)+5*sin(.79*t+.18);
 const cx=495+32*sin(.79*t-.95)-72*smooth((yaw-.62)/.53),cy=704+10*sin(.79*t+.54);
 proj=(pt,n,shade,k,a=0)=>{
  const x=pt[0],y=pt[1]-1.52,z=pt[2],h=S*x+C*z;
  const depth=V*y+U*h, s=sceneScale*focus/(focus-depth);
  const X=(cx+(C*x-S*z)*s)*W/1000,Y=(cy-1.52*sceneScale-(U*y-V*h)*s)*H/805;
  const nx=C*n[0]-S*n[2],nz=S*n[0]+C*n[2],ny=n[1]*U-nz*V,face=U*nz+n[1]*V;
  const key=unit(-.48*nx+.81*ny+.33*face), rim=(1-unit(face))**3;
  const bounce=unit(.9*nx+.31*ny-.13*face);
  const l=shade*(.15+.65*key+.095*ny+.14*bounce+.25*rim+.15*key**8+.12*unit(pt[1]-.7));
  return [X,Y,depth,l,k,a,face];
 };
}
const projectPoint=p=>{
 const a=proj(p,[0,1,0],1,0);
 return [a[0]*1000/W,a[1]*805/H,a[2]]
};
function tri(a,b,c){
 if(a[6]<-.2&&b[6]<-.2&&c[6]<-.2)return;
 const x=a[0],y=a[1],u=b[0]-x,v=b[1]-y,r=c[0]-x,s=c[1]-y,det=u*s-r*v;
 if(abs(det)<.001)return;
 const x0=max(0,Math.ceil(min(x,b[0],c[0]))),x1=min(W-1,floor(max(x,b[0],c[0])));
 const y0=max(0,Math.ceil(min(y,b[1],c[1]))),y1=min(H-1,floor(max(y,b[1],c[1])));
 const us=s/det,ur=-r/det,vs=-v/det,vr=u/det;
 for(let j=y0;j<=y1;j++){
  let f=(x0-x)*us+(j-y)*ur,g=(x0-x)*vs+(j-y)*vr;
  for(let i=x0,q=j*W+x0;i<=x1;i++,q++,f+=us,g+=vs){
   if(f<-.00001||g<-.00001||f+g>1.00001)continue;
   const d=a[2]+(b[2]-a[2])*f+(c[2]-a[2])*g;
   if(d<=Z[q])continue;
   Z[q]=d;
   lum[q]=a[3]+(b[3]-a[3])*f+(c[3]-a[3])*g;
   mat[q]=a[4];
   if(a[4]===1)coil[q]=a[5]+(b[5]-a[5])*f+(c[5]-a[5])*g
  }
 }
}
function stitch(row,prev){
 if(!prev)return;
 for(let i=0,j=row.length-1;i<row.length;j=i++){
  tri(prev[j],row[j],row[i]);tri(prev[j],row[i],prev[i])
 }
}
const meshes={};
function sphere(n){
 if(meshes[n])return meshes[n];
 const rows=[];
 for(let i=0;i<=n;i++){
  const a=i*PI/n,r=sin(a),row=[];
  for(let j=0;j<2*n;j++)row.push([cos(j*PI/n)*r,cos(a),sin(j*PI/n)*r]);
  rows.push(row)
 }
 return meshes[n]=rows
}
function oval(pos,axes,rx,ry,rz,shade=1,k=0,n=7){
 let prev;
 for(const ring of sphere(n)){
  const row=[];
  for(const p of ring){
   const x=p[0],y=p[1],z=p[2],normal=axes(x/rx,y/ry,z/rz);
   const is=1/sqrt(normal[0]**2+normal[1]**2+normal[2]**2);
   row.push(proj(add(pos,axes(x*rx,y*ry,z*rz)),mul(normal,is),shade,k))
  }
  stitch(row,prev);prev=row
 }
}
function ell(f,x,y,z,a,b,d,shade=1,k=0,angle=0,n=7){
 const ca=cos(angle),sa=sin(angle);
 const axes=angle?(u,v,w)=>f.rot(ca*u-sa*v,sa*u+ca*v,w):f.rot;
 oval(f(x,y,z),axes,a,b,d,shade,k,n)
}
function shaft(p,q,r1,r2,shade,k=0,n=10){
 const d=norm(sub(q,p)),a=norm(cross(d,[0,0,1])),b=cross(d,a);
 let prev;
 for(let j=0;j<2;j++){
  const row=[];
  for(let i=0;i<n;i++){
   const v=add(mul(a,cos(TAU*i/n)),mul(b,sin(TAU*i/n)));
   row.push(proj(add(j?q:p,mul(v,j?r2:r1)),v,shade,k))
  }
  stitch(row,prev);prev=row
 }
}
function horn(f,side){
 // Mirrored tapered horns. Depth increases along the spiral, away from the temples.
 const path=u=>{
  const a=1.06+u*TAU*1.19,r=.474-.377*u;
  return f(-.138+r*cos(a),.002+r*sin(a)*1.04,side*(.173+.354*sqrt(.02+u)+.035*sin(u*PI)))
 };
 let prev;
 for(let i=0;i<=68;i++){
  const u=i/68,pt=path(u),v=norm(sub(path(u+.002),path(u-.002)));
  const n=norm(cross(v,f.rot(0,0,side))),b=cross(n,v),row=[];
  const wave=.5+.5*cos(PI*2*(u*17+2*sin(u*1.5))),r=(.042+.08*(1-u)**1.31)*(1+.07*wave);
  for(let j=0;j<14;j++){
   const a=TAU*j/14,N=add(mul(n,cos(a)),mul(b,sin(a)));
   row.push(proj(add(pt,mul(N,r)),N,(side>0?1.1:.84)*(.86+.2*wave),1,u))
  }
  stitch(row,prev);prev=row
 }
}
const eyeSpots=[];
function face(f,t){
 headPos=f(0,0,0);
 ell(f,0,0,0,.427,.405,.353,1.10,0,0,11);
 ell(f,.279,-.106,0,.389,.267,.264,1.02,0,-.5,9);
 ell(f,.496,-.23,0,.216,.176,.202,1.5,0,-.21);
 ell(f,.694,-.226,0,.061,.044,.111,.45,2,.24);
 ell(f,.507,-.348,0,.184,.075,.15,1.04,0,-.04);
 for(let j=-1;j<=1;j++){
  ell(f,.124+.023*cos(j*3),.296,j*.146,.213,.14,.151,1.03,0,-.18);
 }
 eyeSpots.length=0;
 for(const side of [-1,1]){
  const v=side;
  // Ears splay to the sides and flick after impact.
  const base=f(-.228,.044,v*.26),tip=f(-.47,-.08+.052*sin(t*5.2+side),v*.845);
  const axis=norm(sub(tip,base)),up=norm(cross([0,0,1],axis)),z=cross(axis,up);
  const axes=(i,j,k)=>add(add(mul(axis,i),mul(up,j)),mul(z,k));
  oval(mul(add(base,tip),.5),axes,.313,.103,.087,1.13,0);
  horn(f,side);
  const blink=1-.86*max(0,cos((t-2.4)*TAU/5.84))**290;
  ell(f,.318,.068,v*.224,.094,.086,.074,.7,0,.02);
  ell(f,.347,.071,v*.251,.068,.073*blink,.061,.65,2,-.1);
  if(blink>.53&&(v>0||yaw>1.05))eyeSpots.push(projectPoint(f(.376,.096,v*.282)));
  ell(f,.706,-.217,v*.068,.035,.025,.033,.41,2)
 }
}
// X is forward. Each angle is measured forward from the downward vertical.
// Contact is solved from the fixed hoof. In flight the joints lead, not the toe.
const stride=4.7,period=1.28,rad=PI/180;
const straight=turn(0);
function torso(phase){
 const loop=TAU*phase;
 const rise=1.42-.228*cos(loop-1.885)+.033*cos(2*loop+.1);
 const pitch=-.235*cos(loop-.628)+.036*sin(loop*2-.35);
 return {pitch,f:frame([0,rise,.046*sin(loop-.95)],pitch)}
}
const frontArc=[
 [.30, -60, 12,-67],
 [.392,-53, 25,-73],
 [.484,-37, 47,-67],
 [.605, -9, 66,-50],
 [.703, 13, 74,-13],
 [.792, 37, 68, 38],
 [.855, 33, 59, 45],
 [.916, 25, 53, 38]
];
const rearArc=[
 [.312, -11,-61,-40],
 [.401,-29,-68,-51],
 [.475,-37,-74,-53],
 [.57, -17,-80,-41],
 [.663, 10,-77,-14],
 [.762, 40,-63, 15],
 [.852, 61,-44, 32],
 [.929, 65,-32, 38]
];
function controls(fore,side){
 const near=side>0;
 const start=(fore?0:.315)+(near?0:.105);
 const lead=fore?(near?1.256:1.42):(near?-.312:-.16),end=fore?.211:.21;
 const z=side*(fore?.293:.309);
 const root=f=>f(fore?.685:-.68,fore?.082:.055,z);
 const A=fore?.513:.53,M=fore?.572:.595,D=fore?.456:.465;
 function ground(u){
  const p=root(torso(start+u).f),q=u/end;
  const a=(fore?24-54*q:31-52*q)*rad;
  const x=lead-stride*u-D*sin(a)-p[0],y=p[1]-.097-D*cos(a);
  const d=sqrt(x*x+y*y);
  const v=Math.atan2(x,y),sgn=fore?-1:1;
  const acos=t=>Math.acos(max(-1,min(1,t)));
  return [v+sgn*acos((d*d+A*A-M*M)/(2*d*A)),v-sgn*acos((d*d+M*M-A*A)/(2*d*M)),a]
 }
 // Match the contact angles and their velocities at both ends of the swing.
 const eps=.0001, release=ground(end),land=ground(0);
 const track=[[end,...release],...(fore?frontArc:rearArc).map(([t,a,b,d])=>[t,rad*a,rad*b,rad*d]),[1,...land]];
 const slopes=track.map((k,i)=>{
  const lo=track[i-1],hi=track[i+1];
  return [1,2,3].map(j=>{
   if(!lo)return (k[j]-ground(end-eps)[j-1])/eps;
   if(!hi)return (ground(eps)[j-1]-k[j])/eps;
   const a=(k[j]-lo[j])/(k[0]-lo[0]),b=(hi[j]-k[j])/(hi[0]-k[0]);
   return a*b<=0?0:2*a*b/(a+b)
  })
 });
 function angles(u){
  if(u<=end)return ground(u);
  let i=0;while(i<track.length-2&&u>track[i+1][0])i++;
  const lo=track[i],hi=track[i+1],span=hi[0]-lo[0],t=(u-lo[0])/span;
  return [0,1,2].map(k=>lerp(lo[k+1],hi[k+1],smooth(t))+t*(1-t)*span*((1-t)*slopes[i][k]-t*slopes[i+1][k]))
 }
 return {side,fore,start,end,lead,z,root,A,M,D,angles}
}
const legs=[controls(false,-1),controls(true,-1),controls(false,1),controls(true,1)];
function leg(f,rig,phase){
 const {fore,side,start,end,lead,z,root,A,M,D}=rig;
 const near=side>0,u=(phase+1-start)%1;
 const [upper,lower,pastern]=rig.angles(u);
 const p=root(f);
 const toeZ=z+.048*side*sin(PI*unit((u-end)/(1-end)))**2;
 const bone=(pt,l,a,m)=>[pt[0]+l*sin(a),pt[1]-l*cos(a),lerp(p[2],toeZ,m)];
 const joint=bone(p,A,upper,.37),ankle=bone(joint,M,lower,.74);
 const foot=bone(ankle,D,pastern,1);
 // A short fetlock follows the cannon in the air. Keep the toe flat in stance.
 const flex=fade(end,end+.115,u)*(1-fade(.88,1,u));
 const a=lerp(fore?.26:.15,-pastern,flex);
 const shade=near?1.19:.77;
 const thick=fore?.186:.234;
 const ball=(v,r,s=1)=>oval(v,straight,r,r,r,shade*s,0,4);
 shaft(p,joint,thick,.127,shade);
 const dist=sub(joint,p),mid=add(p,mul(dist,.39));
 oval(mid,turn(Math.atan2(dist[1],dist[0])),.388,thick*1.13,thick*.94,shade,0,7);
 ball(joint,.128);
 shaft(joint,ankle,.119,.073,shade);ball(ankle,.081);
 shaft(ankle,foot,.067,.052,shade*1.14);
 ball(foot,.064);
 const hoof=frame(foot,.62*a-(fore?.16:.095));
 ell(hoof,.021,-.039,0,.094,.063,.067,shade,3,-.12,5);
 ell(hoof,.004,-.011,0,.068,.035,.069,shade,2,-.12,4);
 feet.push({u,end,foot,side,fore})
}
function model(t){
 Z.fill(-100);
 camera(t);feet=[];
 const phase=(.785+t/period)%1,loop=TAU*phase;
 const {pitch,f}=torso(phase);
 // Haunch, rib cage and shoulders under a rounded scalloped fleece.
 ell(f,-.05,0,0,1.175,.55,.522,1,0,0,12);
 ell(f,-.677,.015,0,.59,.561,.515,.93,0,.055,9);
 ell(f,.596,.046,0,.577,.64,.518,1.06,0,0,9);
 for(const rig of legs)leg(f,rig,phase);
 for(let i=0;i<7;i++){
  const x=-.949+i*.293,fall=max(0,abs(x)-.58);
  const swell=.011*sin(loop-1.45*i);
  const r=.241+.035*cos(i*3.7);
  ell(f,x,.446-.36*fall+swell,0,r+.017,r,.338,1.035,0,0,5);
  for(const v of [-1,1]){
   ell(f,x,.305-.16*fall+swell,v*(.282-.29*fall),.273,.263,.206,1,0,0,5);
   ell(f,x-.031,-.096+swell,v*(.369-.37*fall),.288,.32,.161,.94,0,0,6);
   if(i>1&&i<5)ell(f,x,-.31+swell,v*.16,.252,.222,.244,.91,0,0,5)
  }
 }
 ell(f,-1.231,.176,0,.28,.142,.13,1.34,0,-.46+.34*sin(loop-.32),6);
 // The neck compensates for the rolling torso. The head turns on its own axis.
 const na=.919-.50*pitch+.058*sin(loop-1.81)+.06*cos(t*1.49);
 const neck=frame(f(.679,.078,0),pitch+na,.046*sin(t*2.4));
 ell(neck,.386,0,0,.657,.421,.415,1.055,0,0,9);
 ell(neck,.45,-.213,0,.455,.262,.36,1.065,0,0,8);
 const hp=neck(.895,0,0);
 const hf=frame(hp,-.044+.295*pitch+.074*sin(loop-1.92),.04+.21*sin(.79*t-.77)+.047*sin(loop));
 face(hf,t);
}
const maxCells=NX*NY;
const cells=Array.from({length:maxCells},()=>({x:0,y:0,z:0,k:0,g:0,a:0,m:0,u:0}));
function sample(t){
 model(t);
 let count=0;
 for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){
  let z=-100,q=-1,n=0,sx=0,sy=0,light=0;
  const base=(y*W+x)*SS;
  for(let j=0;j<SS;j++)for(let i=0;i<SS;i++){
   const b=base+j*W+i,d=Z[b];if(d< -90)continue;
   if(d>z){q=b;z=d}
   n++;sx+=i;sy+=j;light+=lum[b]
  }
  if(!n)continue;
  const v=cells[count++],m=mat[q],u=coil[q];
  // Crease shadows keep the curl of the horns, muzzle and crossed limbs legible.
  let occ=0;
  if(m===0){
   for(let j=-6;j<=6;j+=3)for(let i=-6;i<=6;i+=3){
    const at=q+j*W+i,delta=Z[at]-z;
    if(delta>.078)occ+=min(1,delta*4.5)*(mat[at]===1?.123:.051)
   }
  }
  const tone=unit(.64*light/n+.36*lum[q]-.77*min(.85,occ));
  const seed=((x*527+y*811+x*y*7)%307)/307;
  v.x=(x+(.5+sx/n)/SS)*cw;
  v.y=(y+(.5+sy/n)/SS)*ch;
  v.m=m;v.u=u;v.z=z;
  v.a=.23+.77*sqrt(n/9);
  if(m===2){v.k=22+floor(tone*2);v.g=10}
  else if(m===1){
   v.k=16+floor(min(5,tone*5.6));v.g=6+floor(seed*7)
  }else{
   v.k=m===3?15+floor(tone*4):floor(min(10,1.41+tone*7.5+seed*.76));
   v.g=floor(min(12,2.83+tone*4.35+5*seed))
  }
 }
 return count
}

// All glyphs are upright at every viewing angle. Only their surfaces rotate.
const atlas=makeCanvas(32*chars.length,32*palette.length),ink=atlas.getContext('2d');
const lights=makeCanvas(48*palette.length,48),light=lights.getContext('2d');
ink.font='bold 25px monospace';ink.textAlign='center';ink.textBaseline='middle';
palette.forEach((col,k)=>{
 ink.fillStyle=col;
 for(let i=0;i<chars.length;i++)ink.fillText(chars[i],16+32*i,16+32*k);
 const x=k*48+24,r=light.createRadialGradient(x,24,0,x,24,24);
 for(const [v,a] of [[0,'ff'],[.17,'ee'],[.35,'60'],[.56,'22'],[1,'00']])r.addColorStop(v,col+a);
 light.fillStyle=r;light.fillRect(x-24,0,48,48)
});
function dot(x,y,r,k){c.drawImage(lights,k*48,0,48,48,x-r,y-r,r*2,r*2)}
function glyph(x,y,k,g,sz=19.45){
 c.drawImage(atlas,32*g,32*k,32,32,x-sz*.5,y-sz*.5,sz,sz)
}
// Each star is an upright ASCII mark. The brightest ones have a five-type
// cross. Register punctuation by optical centre instead of text baseline.
const plus=chars.indexOf('+'),bar=chars.indexOf('|');
function mark(x,y,k,g,s){
 const off=g===0?-.218:g===5?.135:g===1||g===6?-.062:0;
 glyph(x,y+off*s,k,g,s)
}
function starlight(x,y,k,q,z){
 if(q<.57){mark(x,y,k,0,(17+9*q)*z);return}
 const g=q<.655?1:q<.69?6:q<.885?plus:5;
 const size=(21+34*(q-.57))*z;
 if(q>.89){
  const alpha=c.globalAlpha;
  c.globalAlpha=alpha*.23;dot(x,y,size*1.2,k);
  c.globalAlpha=alpha;
  if(q>.983){
   const d=.41*size;
   mark(x-d,y,k,2,.68*size);mark(x+d,y,k,2,.68*size);
   mark(x,y-d*1.08,k,bar,.49*size);mark(x,y+d*1.08,k,bar,.49*size)
  }
 }
 mark(x,y,k,g,size)
}
// Bright stars have a core, pairs of dash and bar glyphs and tiny tips.
// No star sprites or strokes. All characters stay upright while tracking.
// Diffuse only the light of the type itself. Cache a soft impression of
// each letter, and reuse it for the comet and the brightest stars.
const glowSheet=makeCanvas(64*chars.length,64*(palette.length-26));
const glowInk=glowSheet.getContext('2d');
glowInk.font='bold 25px monospace';
glowInk.textAlign='center';glowInk.textBaseline='middle';
glowInk.shadowBlur=14;glowInk.shadowOffsetX=glowSheet.width;
for(let k=26;k<palette.length;k++){
 glowInk.shadowColor=palette[k];
 for(let i=0;i<chars.length;i++){
  glowInk.fillText(chars[i],32+i*64-glowSheet.width,32+64*(k-26))
 }
}
function bloom(x,y,k,g,s,factor){
 const alpha=c.globalAlpha;
 c.globalAlpha=alpha*factor;
 c.drawImage(glowSheet,64*g,64*(k-26),64,64,x-1.5*s,y-1.5*s,3*s,3*s);
 c.globalAlpha=alpha
}
function skyType(x,y,k,q,z,pulse){
 const s=z*(24+20*unit((q-.58)*2.1));
 if(q<.58){mark(x,y,k,q<.455?0:1,(19+9*q)*z);return}
 if(q<.954){
  if(q>.86)bloom(x,y,k,5,s,.64);
  mark(x,y,k,q<.66?6:q<.79?plus:5,q<.79?s*.89:s);
  return
 }
 const a=c.globalAlpha,bright=q>.984,ray=s*(bright?.485:.392);
 bloom(x,y,k,5,s*1.3,.85);
 c.globalAlpha=a*(bright?.95:.72)*(.59+.41*pulse);
 mark(x-ray,y,k,2,.69*s);mark(x+ray,y,k,2,.69*s);
 mark(x,y-ray,k,bar,s*.51);mark(x,y+ray,k,bar,s*.51);
 if(bright){
  c.globalAlpha=a*(.42+.43*pulse);
  for(const i of [-1,1]){
   mark(x,y+ray*1.94*i,k,1,s*.49);
   mark(x+ray*1.83*i,y,k,0,s*.54);
   mark(x+ray*.8*i,y-ray*.82,k,0,s*.49);
   mark(x+ray*.8*i,y+ray*.82,k,0,s*.49)
  }
 }
 c.globalAlpha=a;
 mark(x,y,k===29?29:26,5,s*(bright?1.28:1))
}
const main=$('main');
let scale=1,cssUnit=1,L=0,T=0,R=1000,B=805,spanX=0,spanY=0;
function resize(){
 const ratio=min(2.65,window.devicePixelRatio||1);
 const rect=field.getBoundingClientRect(),outer=main.getBoundingClientRect(),s=rect.width/1000;
 const w=sky.clientWidth,h=sky.clientHeight;
 sky.width=Math.round(w*ratio);sky.height=Math.round(h*ratio);b.setTransform(ratio,0,0,ratio,0,0);
 const tw=max(w,h*.69),th=max(h,w*.88);
 b.drawImage(nebula,(w-tw)*.5,(h-th)*.43,tw,th);
 const d=min(ratio,sqrt(3200000/(outer.width*outer.height)));
 canvas.width=Math.round(outer.width*d);canvas.height=Math.round(outer.height*d);
 cssUnit=s;scale=s*d;L=(outer.left-rect.left)/s;T=(outer.top-rect.top)/s;
 spanX=outer.width/s;spanY=outer.height/s;R=L+spanX;B=T+spanY;
 c.setTransform(scale,0,0,scale,-L*scale,-T*scale);
}
// The sky and the constellation are the particle sources, in viewport space.
// They keep their IDs even across resizes, a change of direction or another touch.
const rng=generator(172909),N=1050;
const stars=Array.from({length:3000},(_,i)=>{
 const a=rng(),b=rng(),q=rng(),r=rng(),p=TAU*rng();
 return {i,a,b,q,r,p,size:i<4?[19,34,24,17][i]:1.02+5.28*q**6,ink:r>.83?29:27,
    ox:0,oy:0,edge:1,visibility:1,
    delay:0,end:0,cell:null,bend:(rng()-.43)*1.075};
});
const track=Array.from({length:220},()=>[rng(),rng(),rng(),rng()]);
let count=0,modelTime=-1,aimX=623,aimY=215;
function prepare(t){
 if(t===modelTime)return;
 count=sample(t);modelTime=t
}
function pair(){
 // Choose the four principal stars' destinations on the actual visible surface.
 // Hamal follows the tip of the near horn. Its spiral is built from tip to base.
 const ids=[];
 for(let i=0;i<count;i++)ids.push(i);
 const rnd=generator(5092);
 for(let i=count-1;i>0;i--){
  const j=floor(rnd()*(i+1)),k=ids[i];ids[i]=ids[j];ids[j]=k
 }
 let x=0,y=0,n=0;
 for(let i=0;i<count;i++){
  const v=cells[i];
  if(v.m===1&&v.u>.84){x+=v.x;y+=v.y;n++}
 }
 if(n){aimX=x/n;aimY=y/n}
 for(let j=0;j<4;j++){
  let best=Infinity,id=j;
  for(let i=j;i<count;i++){
   const v=cells[ids[i]];
   const cost=[v.x-.26*v.y,(v.m===1?0:2000)+(1-v.u)*500+abs(v.x-aimX)*.25,abs(v.x-aimX)*.4+v.y+(v.m===1?0:300),-v.x+v.y*.52][j];
   if(cost<best){best=cost;id=i}
  }
  const k=ids[j];ids[j]=ids[id];ids[id]=k
 }
 // Send the luminous arc of the eclipse to the horns, retaining the shuffle within each group.
 if(scene && scene.ring){
  const rest=ids.slice(4).sort((a,b)=>(cells[b].m===1)-(cells[a].m===1));
  for(let j=0;j<rest.length;j++)ids[j+4]=rest[j]
 }
 for(let i=0;i<count;i++){
  const a=stars[i],v=cells[ids[i]];
  a.cell=v;
  const dx=v.x-aimX,dy=v.y-aimY;
  const head=dx> -70&&dy<110;
  const arc=v.m===1;
  const distance=unit(sqrt(dx*dx+dy*dy)/635);
  let end=arc?.226+(1-v.u)*.287:head?.46+distance*.22:.461+.51*distance;
  end+=arc?.024*a.r:.086*(a.r-.36);
  a.end=min(.986,end);
  a.delay=max(0,a.end-(arc?.296+.12*a.q:.445+.133*a.q));
  if(a.src&&!arc)a.delay=min(a.delay,a.src.start+.022*a.q);
  if(i<4){a.delay=[.008,0,.023,.034][i];a.end=[.635,.216,.435,.498][i]}
 }
}
function dial(t,p){
 if(scene)return scene.draw(t,p,T+spanY*.405);
 const fadeOut=1-fade(.02,.255,p);
 c.save();c.translate(500,455);
 c.rotate(-.41);
 c.lineWidth=1.4;c.strokeStyle='#eac078';c.globalAlpha=fadeOut*.45;
 if(fadeOut>.001){
  for(const [w,h] of [[457,308],[470,321]]){
   c.beginPath();c.ellipse(0,0,w,h,0,0,TAU);c.stroke()
  }
  for(let i=0;i<4;i++){
   const a=i*PI/2+t*.012;spark(c,462*cos(a),314*sin(a),12)
  }
  c.beginPath();
  for(let i=0;i<144;i++){
   const a=i*TAU/144+t*.012,l=i%6===0?14:4;
   line(457*cos(a),308*sin(a),(457+l)*cos(a),(308+l)*sin(a))
  }
  c.stroke();
  c.rotate(.27);c.globalAlpha=.136*fadeOut;c.setLineDash([3,9]);c.beginPath();c.ellipse(0,0,478,265,0,0,TAU);c.stroke()
 }
 c.restore();
 if(fadeOut<.001)return;
 c.save();c.translate(0,55);
 const a=1-fade(0,.094,p);
 c.globalAlpha=a*.8;c.strokeStyle='#c6defe';c.lineWidth=2.15;c.beginPath();
 for(let i=0;i<4;i++)c.lineTo(...aries[i]);
 c.stroke();
 aries.forEach(([x,y],i)=>{
  if(i===1){
   c.lineWidth=1.6;c.strokeStyle='#ffdf9d';c.globalAlpha=a*.75;c.beginPath();circle(x,y,48);c.stroke();
   const q=t*.55%1;c.globalAlpha=a*(1-q)*.67;c.beginPath();circle(x,y,52+49*q);c.stroke()
  }
  c.font='italic 34px Georgia,serif';c.globalAlpha=.9*a;c.fillStyle='#ffefce';
  c.fillText(starNames[i],x+[-31,-16,-10,28][i],y+[64,-70,-45,25][i])
 });
 c.restore()
}
// Keep the same sky particles until they actually become letters. Only wrap
// stars when the sky is idle so an edge crossing cannot reroute a flying glyph.
function trackSky(p){
 const pan=scene&&scene.pan;
 if(!pan||p===1)return;
 for(let i=0;i<N;i++){
  const a=stars[i];
  if(a.src)continue;
  const sx=(a.chart?spanX*.5+a.chart.x:a.a*spanX)+pan.x;
  const sy=(a.chart?spanY*.405+a.chart.y:a.b*spanY)+pan.y;
  if(p===0||a.viewW!==spanX||a.viewH!==spanY){
   a.ox=spanX*floor(sx/spanX);a.oy=spanY*floor(sy/spanY);
   a.viewW=spanX;a.viewH=spanY
  }
  const x=sx-a.ox,y=sy-a.oy;
  a.sx=L+x;a.sy=T+y;
  a.edge=fade(0,38,min(x,spanX-x,y,spanY-y));
  // Soften the star field behind the stationary type and the nameplate.
  const h=y/spanY;
  const clear=fade(.15,.25,h)*(1-fade(.585,.652,h));
  const tag=fade(134,55,abs(a.sy-(T+.405*spanY+229)))*fade(516,595,a.sx)*(1-fade(877,958,a.sx));
  a.visibility=(.2+.8*clear)*(1-.92*tag)*scene.contrast(a.sx,y-.405*spanY)
 }
}
function travel(a,u){
 const i=a.i,v=a.cell,x=v.x,y=v.y;
 let ax=a.src?a.src.x:i<4?aries[i][0]:L+a.a*spanX;
 let ay=a.src?T+spanY*.405+a.src.y:i<4?aries[i][1]+55:T+a.b*spanY;
 if(scene&&scene.pan&&!a.src&&i<N){ax=a.sx;ay=a.sy}
 if(scene&&scene.ring&&!a.src&&i<N){
  const dx=ax-500,dy=ay-(T+spanY*.405);
  if(dx*dx+dy*dy<250*250){
   const theta=Math.atan2(dy,dx),radius=269+a.r*89;
   ax=500+radius*cos(theta);ay=T+spanY*.405+radius*sin(theta)
  }
 }
 const e=smooth(u),f=1-e;
 const dx=ax-x,dy=ay-y;
 if(v.m===1){
  const angle=e*(-3.65-2.17*a.q),co=cos(angle),si=sin(angle);
  return [x+f*(dx*co+dy*si),y+f*(dy*co-dx*si)]
 }
 const curve=e*f*(i<4?-.94:a.bend*1.84);
 return [x+f*dx-curve*dy,y+f*dy+curve*dx]
}
function gather(p,t){
 for(let i=count-1;i>=0;i--){
  const a=stars[i],v=a.cell;
  if(p>=a.end){
   c.globalAlpha=v.a;glyph(v.x,v.y,v.k,v.g);if(v.m===1){c.globalAlpha=.23*v.a;dot(v.x,v.y,14,16)}continue
  }
  const u=unit((p-a.delay)/(a.end-a.delay));
  if(i>=N&&u<.001)continue;
  const at=travel(a,u),x=at[0],y=at[1];
  if(x<L-150||x>R+150||y<T-150||y>B+150)continue;
  const e=smooth(u),principal=i<4,gold=v.m===1||i===1;
  const k=principal?(i===1?29:27):a.ink;
  const pulse=.77+.23*sin(t*1.87+a.p);
  const lightUp=i>=N?fade(0,.37,u):1;
  const fieldStar=scene&&scene.pan&&!a.src&&i<N;
  const contrast=fieldStar?lerp(a.edge*a.visibility,1,fade(0,.32,u)):1;
  const q=fieldStar&&a.chart?a.chart.q:a.q;
  const shine=contrast*lightUp*lerp((principal?1:.35+.59*q)*pulse,1,fade(.02,.6,u));

  // The tail is the preceding point on this star's actual curved path.
  if(u>0&&u<.94&&(principal||a.q>.898)){
   const tail=travel(a,unit(u+(speed<0?1:-1)*(principal?.049:.032)));
   const dx=tail[0]-x,dy=tail[1]-y,bound=min(1,92/(1+sqrt(dx*dx+dy*dy)));
   c.globalAlpha=shine*(principal?.86:.44)*sin(PI*u);
   c.lineWidth=principal?3.8:1.92;c.strokeStyle=gold?'#ffe395':'#d2e8ff';
   c.beginPath();line(x,y,x+dx*bound,y+dy*bound);c.stroke()
  }
  const letter=fade(principal?.71:.435,.928,u);
  if(a.src && letter<1){
   scene.shine(a,x,y,pulse,e,letter)
  }else if(letter<1){
   c.globalAlpha=shine*(1-letter);
   const mag=max(1,.35/cssUnit);
   if(fieldStar)skyType(x,y,k,q,lerp(mag,1-e*.55,e),pulse);
   else starlight(x,y,k,principal?1:q,lerp(mag,1-e*.35,e))
  }
  if(letter>0){
   const k=u<.8?gold?19:28:u<.925?gold?20:9:v.k;
   c.globalAlpha=letter*v.a;glyph(x,y,k,v.g,19.45+4*(1-e))
  }
 }
 c.globalAlpha=1
}
function skyAfter(t,p){
 // The dust appearing after assembly is a separate, more distant layer.
 if(p<.57)return;
 // Ease the new field into a slower drift at the same position angle.
 const follow=scene&&scene.pan;
 const elapsed=.42*(run-.8*(1-exp(-run/.8)));
 const dx=follow?scene.vx*elapsed/spanX:0,dy=follow?scene.vy*elapsed/spanY:0;
 for(let i=0;i<865;i++){
  const a=stars[i+117],life=fade(.57+a.r*.28,.79+a.r*.205,p);
  if(life<.001)continue;
  const u=(a.a+1.271-(follow?dx:run*(.004+a.q*.018))%1)%1;
  const h=(a.b+1.397-dy%1)%1;
  const x=L+u*spanX,y=T+h*spanY;
  const clear=fade(.22,.29,h)*(1-fade(.58,.67,h));
  const center=1-fade(325,475,abs(x-500));
  c.globalAlpha=life*(.48+.24*cos(t*1.49+a.p))*unit(min(u,1-u,h,1-h)*22)*(.6+.4*clear-.42*center*(1-clear));
  starlight(x,y,a.ink,a.q,.85*max(1,.35/cssUnit))
 }
 c.globalAlpha=1
}
function pathOfLight(t,p){
 if(p<=.708)return;
 const strength=fade(.708,1,p);
 const ground=run*stride/period;
 for(const pt of track){
  const [a,b,f,r]=pt,u=((a-ground/8)%1+1)%1;
  const loc=projectPoint([(u-.5)*8,.02+.08*b,(r-.5)*(1.38+f)]);
  const x=loc[0],y=loc[1],edge=unit(min(u,1-u)*8)*unit((806-y)/59)*unit((487-abs(500-x))/177);
  if(!edge)continue;
  const rad=1.9+f*f*5;
  c.globalAlpha=strength*edge*(.16+.29*b+.13*sin(r*10+t*2));
  mark(x,y,f>.78?29:27,f>.89?5:f>.67?plus:0,11+1.4*rad)
 }
 // Contact sparks left at the hoof's takeoff position in world coordinates.
 for(let i=0;i<4;i++){
  const ft=feet[i],age=(ft.u+1-ft.end)%1;
  if(age>.48)continue;
  const x0=legs[i].lead-stride*(ft.end+age);
  for(let j=i*12;j<i*12+12;j++){
   const [a,b,d,k]=track[j],s=age/.48;
   const y=.025+4*s*(1-s)*a*.47;
   const loc=projectPoint([x0-b*age*1.92,y,ft.side*.30+(d-.5)*s]);
   c.globalAlpha=strength*(1-s)*unit((loc[0]+48)/134);
   mark(loc[0],loc[1],k>.6?17:7,j%4===0?5:k>.62?plus:0,14+11*k)
  }
 }
 c.globalAlpha=1
}
function drawRam(){
 for(let i=0;i<count;i++){
  const q=cells[i];c.globalAlpha=q.a;glyph(q.x,q.y,q.k,q.g);if(q.m===1){c.globalAlpha=.23*q.a;dot(q.x,q.y,14,16)}
 }
 c.globalAlpha=1
}
function highlight(p){
 if(p<.651)return;
 c.globalAlpha=fade(.651,.898,p);
 for(const [x,y,z] of eyeSpots){
  const q=Math.round(y*H/805)*W+Math.round(x*W/1000);
  if(z<Z[q]-.10)continue;
  dot(x,y,12,26);spark(c,x,y,6.5,'#fff9db')
 }
 c.globalAlpha=1
}

// 2P/Encke. The return is time-compressed and framed to keep the target
// visible on a phone. Source positions are shared by the sky and the ram.
function createComet(){
 const story=$('#story'),rnd=generator(20270210);
 const points=[],pan={x:0,y:0};
 const title=label.innerHTML,caption=story.innerHTML;
 // JPL Horizons, geocentre, 2027-01-24 00:00 UT, 2P/Encke.
 // An east-left, north-up field. dRA*cos(dec), dDec are arcsec/hour.
 // Exaggerate the instantaneous velocity for a short animated greeting.
 const deg=PI/180, plate=134, hoursPerSecond=18;
 const vx=82.6760*plate*hoursPerSecond/3600,vy=75.0152*plate*hoursPerSecond/3600;
 const x0=480,y0=-15,lag=1.55;
 // Project the antisolar direction from apparent coordinates, independent
 // of the comet's proper motion. The broad dust fan curves to the rear.
 const dRA=(20+24/60+15.73/3600-22-18/60-58.31/3600)*15*deg;
 const sunDec=-(19+18/60+43.7/3600)*deg,headDec=-(1+15/60+59.5/3600)*deg;
 const east=cos(sunDec)*sin(dRA);
 const north=cos(headDec)*sin(sunDec)-sin(headDec)*cos(sunDec)*cos(dRA);
 const roll=Math.atan2(north,east),size=.98;
 // Selected Aquarius stars [ICRS RA, Dec, V] near the initial field.
 // Gnomonic projection about the astrometric (J2000) comet position.
 const ra0=(22+17/60+35.11/3600)*15*deg,dec0=-(1+24/60+5.9/3600)*deg;
 const fieldStars=[
  [331.44596,-0.31983,2.95],
  [337.2075,-0.02006,3.65],
  [335.41375,-1.38736,3.86],
  [334.20821,-7.78325,4.17],
  [330.82846,-2.15533,4.74],
  [336.31921,1.37739,4.8],
  [331.19763,-0.90625,5.29],
  [335.04963,-7.82111,5.35],
  [330.81846,-6.52242,5.55],
  [334.27708,-5.38722,5.75],
  [336.02863,-4.837,5.79],
  [335.88396,-7.19444,5.92],
  [332.64042,-4.26686,5.98],
  [334.14029,-1.59636,6.16],
  [332.58792,-3.89397,6.28],
  [333.18288,-4.72058,6.39],
  [334.51792,-0.23753,6.39]
 ].map(([ra,d,mag])=>{
  const a=ra*deg-ra0,b=d*deg,dx=cos(b)*sin(a);
  const dy=cos(dec0)*sin(b)-sin(dec0)*cos(b)*cos(a);
  const f=plate/deg/(sin(dec0)*sin(b)+cos(dec0)*cos(b)*cos(a));
  return {x:x0-dx*f-500,y:y0-dy*f,q:1.025-.049*(mag-2.95)}
 });
 let time=0,x,y;
 // Sample the gas envelope and the two tails on the same upright type
 // grid. One cell is one source for the ram, including the outer dust.
 const co=cos(roll),si=sin(roll);
 const cells=[],step=15.6,lineHeight=22.1;
 const bell=(a,w)=>exp(-(a*a)/(2*w*w));
 for(let j=-22;j<=8;j++)for(let i=-34;i<=9;i++){
  const dx=i*step,dy=j*lineHeight,u=dx*co+dy*si,v=dy*co-dx*si;
  const seed=rnd(),r=Math.hypot(u*.95,v),f=max(0,u/575);
  const head=1.32*bell(r,42)+.18*bell(r-60,17);
  // The ion tail is straight. The fainter dust fans toward the orbital trail.
  const jet=fade(2,90,u)*(1-fade(188,596,u));
  const fan=fade(22,120,u)*(1-fade(138,495,u));
  const spine=bell(v,12+5*f);
  const wisp=bell(v+24+52*f,7+2*f);
  const dust=bell(v-26-142*f*f,10+4*f);
  const mist=bell(v-53-234*f*f,8+5*f);
  const gas=jet*(.94*spine+.53*wisp+.074*bell(v,45+15*f));
  const dustLight=fan*(.66*dust+.32*mist+.056*bell(v-99*f*f,51));
  const glow=max(head,gas,dustLight);
  if(glow<.008)continue;
  const type=head>=max(gas,dustLight)?0:gas>=dustLight?1:2;
  const rank=glow*(type===0?.83+.34*seed:.52+.81*seed);
  cells.push({dx,dy,u,seed,r,f,type,rank})
 }
 // Reserve the nucleus for the first glyph, which unspools into a horn.
 cells.sort((a,b)=>!a.r?-1:!b.r?1:b.rank-a.rank);
 for(const a of cells.slice(0,411)){
  const {dx,dy,type,r,f,seed,rank,u}=a;
  const density=unit(rank);
  const face='..:++*ox%#@@';
  const k=type===0?(r<27?30:r<41?31:r<71?32:33):type===1?(seed<.27?35:u>345?36:34):(seed>.34?38:37);
  const g=chars.indexOf(face[Math.round((face.length-1)*density)]);
  points.push({dx,dy,k,g,seed,u,type,r,rank,x:0,y:0,
    start:type===0?.01+.05*unit(r/99):.03+.16*f})
 }
 function select(){
  time=0;
  for(const a of stars){
   a.src=points[a.i]||null;
   a.chart=fieldStars[a.i-points.length]||null
  }
  label.innerHTML=title;
  story.innerHTML=caption;
  advance(0)
 }
 function advance(dt){
  time+=dt;
  // Acquire, then guide. One rigid translation for every field star.
  // Subtracting the two tracks always gives (vx,vy) * time.
  const residual=lag*(1-exp(-time/2.7));
  pan.x=-vx*(time-residual);pan.y=-vy*(time-residual);
  x=x0+vx*residual;y=y0+vy*residual;
  // Propagate a crest of dense type outwards. Keep the nucleus locked
  // and preserve character alignment, even as the wisps undulate.
  for(const q of points){
   const {u,seed,type,rank,r}=q;
   const wave=sin(.039*u-time*(type===2?2.4:4)+seed*.52);
   const bend=type?fade(40,280,u)*(type===1?4:7)*sin(u*.028-time*1.8+type):0;
   const loose=(1-fade(.036,.31,rank));
   const drift=seed*TAU+time*(.9+seed);
   q.x=x+q.dx-si*bend+loose*7*cos(drift);
   q.y=y+q.dy+co*bend+loose*9*sin(drift);

   const shimmer=type?.86+.14*wave:.94+.06*cos(time*2.4-.06*r);
   q.light=unit(.062+rank*2.04)*shimmer;
   if(type){
    const face=type===1?'.:-~+*=*x#%':'.:*+*o**x';
    const level=unit(rank*(1+.28*wave));
    q.g=chars.indexOf(face[Math.round(level*(face.length-1))])
   }
  }
 }
 function shine(a,X,Y,pulse,e,letter){
  const q=a.src;
  c.globalAlpha=(1-letter)*lerp(q.light*(.88+.12*pulse),.96,fade(.001,.24,e));
  const s=lerp(30.1,20,e);
  if(q.rank>.13&&e<.6)bloom(X,Y,q.k,q.g,s,(q.type?.64:.96)*(1-e/.6));
  mark(X,Y,q.k,q.g,s)
 }
 // Suppress background type immediately behind the letterforms. The
 // observing frame still moves rigidly underneath the whole silhouette.
 function contrast(X,Y){
  const dx=X-x,dy=Y-y,u=dx*co+dy*si,v=dy*co-dx*si;
  const mask=fade(-157,-70,u)*(1-fade(325,556,u));
  const mid=max(0,u)/550;
  return 1-.97*mask*(1-fade(90,162,abs(v-63*mid*mid)))
 }
 function draw(t,p,cy){
  const alpha=1-fade(.006,.156,p);
  if(alpha<=0)return;
  c.save();c.translate(0,cy);
  // Meet a stationary nameplate at a stable elbow, even on resize.
  const tx=611,ty=229,angle=Math.atan2(ty-y,tx-x),r=size*108;
  const dx=cos(angle),dy=sin(angle);
  c.lineWidth=2;c.lineCap='round';c.strokeStyle='#ffe7b1';
  c.globalAlpha=alpha*.73;
  c.beginPath();c.moveTo(x+dx*r,y+dy*r);c.lineTo(tx,ty);c.lineTo(638,ty);c.stroke();
  c.beginPath();c.arc(x,y,r,angle-.47,angle+.47);c.stroke();
  c.globalAlpha=alpha*.98;c.fillStyle='#ffe2a3';c.beginPath();circle(638,ty,4.8);c.fill();
  dot(638,ty,14,29);
  c.restore()
 }
 return {select,advance,story,shine,draw,pan,vx,vy,contrast}
}

let progress=0,speed=0,wanted=false,run=0,last=-1,raf=0,clock=0;
const duration=4.3;
const locator=$('#locator'),cometScene=locator?createComet():null;
const gallery=$('#concept') && window.makeOpening ? window.makeOpening({c,stars,label,generator,dot,glyph,spark,halo,fade,lerp,palette}) : null;
let scene;
function selectScene(){
 scene=gallery&&!gallery.comet?gallery:cometScene;
 if(locator){
  locator.hidden=scene!==cometScene;
  if(scene===cometScene)scene.select()
 }
}
selectScene();
function paint(){
 const p=progress,t=clock;
 c.clearRect(L-2,T-2,spanX+4,spanY+4);
 if(p===1)prepare(run);
 trackSky(p);
 skyAfter(t,p);
 if(p<.255)dial(t,p);
 if(p>.18){
  c.globalAlpha=.32*fade(.18,.6,p);
  const hp=projectPoint(headPos);
  halo(c,hp[0],hp[1],225,'#fd9142');
  halo(c,490,385,379,'#ed1f45');c.globalAlpha=1
 }
 pathOfLight(t,p);
 if(p===1)drawRam();else gather(p,t);
 highlight(p)
}
function updateText(){
 const p=progress,mark=fade(.34,.776,p),words=fade(.66,.965,p),opening=1-fade(0,.17,p);
 header.style.opacity=mark;header.style.transform='translateY('+((1-mark)*-8)+'px)';
 wishes.style.opacity=words;wishes.style.transform='translateY('+((1-words)*10)+'px)';
 label.style.opacity=opening;
 if(scene)scene.story.style.opacity=opening;
 if(locator)locator.style.opacity=1-fade(.006,.156,p);
 prompt.style.opacity=wanted?fade(.84,1,p):opening;
}
function tick(now){
 raf=0;
 const still=motion.matches;
 if(last<0)last=now-17;
 const delta=now-last;
 if(!still&&delta<(progress>0||scene&&scene===cometScene?30:48)){raf=requestAnimationFrame(tick);return}
 last=now;
 const dt=min(.55,delta*.001),prev=progress;
 if(still){progress=+wanted;run=0;speed=0;clock=0}
 else{
  clock+=dt;
  const target=wanted?1/duration:-1/2.48;
  const change=(target-speed)*(1-exp(-dt*16));
  progress=unit(progress+dt*target-change/16);
  speed+=change;
  if(progress===1||progress===0)speed=0;
  if(progress===1&&prev===1)run+=min(.105,dt)
 }
 // Continue from the last visible position. Hold the path while the
 // comet is part of the animal, including mid-flight reversals.
 if(scene&&scene.advance&&!still&&progress<.12)scene.advance(min(.09,dt)*(1-fade(0,.12,progress)));
 if(prev>0&&progress===0){run=0;prepare(0);pair()}
 if(progress!==prev)updateText();
 paint();
 if(!still)raf=requestAnimationFrame(tick)
}
function start(){
 if(raf)cancelAnimationFrame(raf);
 last=-1;raf=requestAnimationFrame(tick)
}
function setState(on){
 // Capture the current 3D silhouette when reversing, even halfway through a leap.
 if(!on&&progress===1)pair();
 wanted=on;
 const isComet=scene&&scene===cometScene;
 prompt.innerHTML=on?'다시 누르면 별이 흩어집니다':isComet?intro:intro.replace('혜성을 눌러 편지 열기','밤하늘을 눌러 보세요');
 touch.setAttribute('aria-pressed',String(on));
 touch.setAttribute('aria-label',on?'별 흩뜨리기':isComet?'엥케 혜성을 눌러 새해 편지 열기':scene?'밤하늘의 별을 모아 새해 인사 열기':'양자리의 별을 모아 새해 인사 열기');
 wishes.setAttribute('aria-hidden',String(!on));header.setAttribute('aria-hidden',String(!on));
 label.setAttribute('aria-hidden',String(on));
 if(locator)locator.setAttribute('aria-hidden',String(on));
 if(scene)scene.story.setAttribute('aria-hidden',String(on));
 updateText();
 if(!raf)start()
}
touch.addEventListener('click',()=>setState(!wanted));
window.addEventListener('resize',()=>{resize();paint()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){cancelAnimationFrame(raf);raf=0}else start()
});
if(motion.addEventListener)motion.addEventListener('change',start);
if(gallery)window.addEventListener('hashchange',()=>{
 gallery.select();selectScene();progress=speed=run=0;prepare(0);pair();setState(false);paint()
});
resize();prepare(0);pair();setState(false);paint();
})();
