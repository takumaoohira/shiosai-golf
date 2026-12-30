// コースデータと地形生成。three.js に依存しないので Node でもそのまま動く。
// 座標: x=右, d=ティーから前方(m)。ワールドでは z = -d。
export const YD = 1.09361;
export const S = { TEE:0, FAIRWAY:1, SEMI:2, ROUGH:3, DEEP:4, BUNKER:5, GREEN:6, COLLAR:7, WATER:8, OB:9, PATH:10 };
export const S_NAME = ['ティー','フェアウェイ','セミラフ','ラフ','深いラフ','バンカー','グリーン','カラー','池','OB','カート道'];

// path: 中心線 / w: フェアウェイ半幅 / fw:[開始,終了までの残り] / el: 中心線に沿った標高
// g:{r:[半径x,半径d], tilt:[右下がり,奥上がり], hump:[[dx,dd,高さ,幅]...]} / pin:[dx,dd]
// b: バンカー [x,d,rx,ry] / gb: グリーン中心からの相対バンカー
// pond: [x,d,rx,ry,rot] / creek:{path,w} / sea:{side,pts,cliff}
export const HOLES = [
 { name:'朝霧の誘い', par:4, sky:'morning', path:[[0,0],[4,130],[2,230],[-42,352]], w:19, fw:[95,16], el:[9,7,6,7,9],
   g:{r:[15,13],tilt:[-.012,.02],hump:[[-6,5,.25,6]]}, pin:[4,3], b:[[27,214,7,11],[-29,248,6,8]], gb:[[17,-9,6,8],[-18,2,5,8]], wood:'mix', wind:2 },
 { name:'樫の大曲がり', par:4, sky:'morning', path:[[0,0],[-6,120],[2,215],[88,322]], w:17, fw:[90,15], el:[12,9,6,6,8],
   g:{r:[13,15],tilt:[.015,.018],hump:[[5,-5,.3,6]]}, pin:[-4,5], b:[[34,205,8,9],[46,226,6,7]], gb:[[-15,-10,6,7],[17,5,5,9]], wood:'oak', wind:2.5, lone:[[-24,236,'oakA',2.3]] },
 { name:'鏡池', par:3, sky:'morning', path:[[0,0],[2,80],[4,150]], w:14, fw:[128,14], el:[14,8,7,8],
   g:{r:[16,12],tilt:[0,.025],hump:[[6,4,.35,6]]}, pin:[-6,2], gb:[[-20,3,5,8],[15,13,8,5]], pond:[[0,88,42,30,.1]], wood:'fir', wind:2 },
 { name:'双つ龍', par:5, sky:'morning', path:[[0,0],[-4,120],[34,235],[24,345],[-34,440],[-30,492]], w:18, fw:[95,16], el:[8,8,11,10,7,9],
   g:{r:[14,16],tilt:[-.018,.015],hump:[[0,2,.4,7]]}, pin:[5,7], b:[[6,232,7,10],[60,252,7,9],[50,356,6,10],[-8,384,7,7]], gb:[[17,-8,7,7],[-17,-4,5,10]], wood:'mix', wind:3 },
 { name:'天空への階段', par:4, sky:'noon', path:[[0,0],[-3,130],[-14,240],[10,372]], w:18, fw:[90,16], el:[4,7,12,18,24],
   g:{r:[15,14],tilt:[0,.03],hump:[[0,6,.45,8]]}, pin:[-3,-4], b:[[-38,232,7,10],[12,262,6,8]], gb:[[-16,-12,8,6],[16,-11,7,6]], wood:'fir', wind:3 },
 { name:'谷越え', par:3, sky:'noon', path:[[0,0],[-3,90],[-6,176]], w:15, fw:[150,14], el:[30,14,4,8,11],
   g:{r:[14,16],tilt:[.02,.012],hump:[[-5,-6,.3,6]]}, pin:[3,6], gb:[[-18,-4,6,9],[17,6,6,8],[2,-22,9,5]], creek:{path:[[-140,96],[-40,104],[30,92],[140,110]],w:5}, wood:'mix', wind:4 },
 { name:'一か八か', par:4, sky:'noon', path:[[0,0],[-10,120],[-26,200],[16,290]], w:16, fw:[85,14], el:[10,8,7,8,10],
   g:{r:[11,13],tilt:[-.02,.02],hump:[]}, pin:[0,3], b:[[16,205,8,10],[24,232,7,8],[2,246,6,6],[-48,214,6,9]], gb:[[-13,-9,6,6],[14,-10,6,7],[-14,8,5,7]], wood:'jaca', wind:3 },
 { name:'せせらぎ', par:4, sky:'noon', path:[[0,0],[6,130],[16,240],[-10,388]], w:19, fw:[95,16], el:[14,10,8,6,7],
   g:{r:[16,14],tilt:[.015,.02],hump:[[-6,3,.35,7]]}, pin:[6,-3], b:[[42,236,6,10],[-10,214,6,9]], gb:[[-19,2,5,9],[18,8,6,7]], creek:{path:[[-150,300],[-50,322],[0,344],[50,340],[150,362]],w:4.5}, wood:'oak', wind:3 },
 { name:'湖畔のロング', par:5, sky:'noon', path:[[0,0],[4,130],[-6,250],[6,370],[-26,505]], w:18, fw:[95,16], el:[10,8,7,6.5,7],
   g:{r:[17,15],tilt:[.02,.015],hump:[[4,-6,.3,7]]}, pin:[-7,1], b:[[28,238,6,11],[34,372,7,9]], gb:[[18,-6,6,10],[6,21,9,5]], pond:[[-82,300,46,150,.02],[-58,470,24,44,.1]], wood:'mix', wind:4, house:[46,540] },
 { name:'潮風', par:4, sky:'after', path:[[0,0],[6,130],[10,240],[-4,368]], w:19, fw:[90,16], el:[16,13,12,11,13],
   g:{r:[15,15],tilt:[-.02,.012],hump:[[5,5,.35,7]]}, pin:[-4,-3], b:[[36,228,6,9],[-14,256,6,8]], gb:[[-18,-6,6,8],[17,4,6,9]], sea:{side:'L',cliff:1,pts:[[-46,-60],[-40,60],[-34,160],[-30,260],[-36,330],[-32,400],[-60,470]]}, wood:'coast', wind:6 },
 { name:'断崖ドッグレッグ', par:4, sky:'after', path:[[0,0],[24,115],[26,205],[-62,318]], w:18, fw:[80,15], el:[18,15,14,14,15],
   g:{r:[14,13],tilt:[.018,.02],hump:[]}, pin:[3,-4], b:[[52,200,7,9],[42,226,8,6]], gb:[[14,12,7,6],[17,-7,5,8]], sea:{side:'L',cliff:1,pts:[[-42,-60],[-26,40],[-6,120],[-4,180],[-34,238],[-72,276],[-90,318],[-92,380],[-140,440]]}, wood:'coast', wind:6 },
 { name:'浮島', par:3, sky:'noon', path:[[0,0],[0,70],[2,134]], w:12, fw:[400,0], el:[11,8,7,7.4],
   g:{r:[15,13],tilt:[-.012,.018],hump:[[-4,3,.25,6]]}, pin:[4,0], gb:[[-16,4,4,6]], pond:[[2,122,62,52,.05]], island:1, wood:'jaca', wind:4 },
 { name:'岬めぐり', par:5, sky:'after', path:[[0,0],[-14,130],[-4,250],[56,350],[108,452]], w:19, fw:[90,16], el:[14,12,12,13,15,16],
   g:{r:[15,16],tilt:[.015,.022],hump:[[-5,-5,.35,7]]}, pin:[4,6], b:[[-36,236,7,10],[26,262,6,7],[30,360,7,9]], gb:[[-18,-6,6,9],[8,-22,8,5]], sea:{side:'R',cliff:1,pts:[[44,-60],[36,60],[30,140],[36,220],[72,272],[112,330],[142,400],[150,480],[190,540]]}, wood:'coast', wind:6 },
 { name:'白砂リンクス', par:4, sky:'after', path:[[0,0],[-5,140],[8,260],[-6,402]], w:21, fw:[90,17], el:[7,6,8,6,8],
   g:{r:[18,16],tilt:[.01,.016],hump:[[-7,0,.5,7],[7,6,.35,6]]}, pin:[-2,8], b:[[-24,204,5,5],[20,226,5,5],[-14,276,5,6],[32,292,5,5],[-28,330,5,5]], gb:[[-19,-9,5,5],[19,-8,5,5],[21,8,4,6]], pot:1, wood:'links', wind:7 },
 { name:'二段の丘', par:4, sky:'eve', path:[[0,0],[8,120],[-8,225],[-32,348]], w:17, fw:[88,15], el:[5,6,10,15,19],
   g:{r:[14,18],tilt:[-.01,.006],tier:[1,.5],hump:[]}, pin:[3,9], b:[[18,218,6,9],[-38,246,6,8]], gb:[[-17,0,5,11],[17,-10,6,7]], wood:'oak', wind:3 },
 { name:'夕凪の入江', par:3, sky:'eve', path:[[0,0],[4,95],[6,182]], w:15, fw:[162,14], el:[17,12,12,14],
   g:{r:[17,14],tilt:[-.015,.02],hump:[[6,-4,.3,7]]}, pin:[6,2], gb:[[20,-3,6,9],[-6,18,9,5]], sea:{side:'L',cliff:1,pts:[[-40,-60],[-24,18],[12,28],[64,40],[86,92],[60,142],[14,152],[-20,164],[-30,220],[-60,280]]}, wood:'coast', wind:6 },
 { name:'黄金の分かれ道', par:4, sky:'eve', path:[[0,0],[2,120],[4,225],[0,312]], w:30, fw:[88,14], el:[11,9,8,8,10],
   g:{r:[13,12],tilt:[.02,.022],hump:[]}, pin:[-3,2], b:[[4,212,9,24],[-32,248,5,8],[36,240,5,8]], gb:[[-15,-6,6,7],[0,-19,8,4]], wood:'jaca', wind:4, lone:[[4,250,'oakA',2.2]] },
 { name:'終曲・翠嶺', par:5, sky:'eve', path:[[0,0],[-6,130],[-30,250],[4,370],[52,512]], w:19, fw:[95,17], el:[20,15,11,9,8,9],
   g:{r:[18,16],tilt:[-.016,.018],hump:[[-6,4,.4,8],[7,-5,.3,6]]}, pin:[6,5], b:[[-58,236,7,11],[-6,262,6,8],[-22,372,6,10],[30,386,6,6]], gb:[[-21,-4,6,10],[-6,20,10,5]], pond:[[92,470,30,64,-.25]], wood:'mix', wind:4, house:[8,565] },
];

const smooth=(a,b,x)=>{let t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const h2=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
export function noise(x,y){const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);
  return mix(mix(h2(i,j),h2(i+1,j),u),mix(h2(i,j+1),h2(i+1,j+1),u),v)*2-1}
export function fbm(x,y,o=4){let a=.5,s=0;for(let i=0;i<o;i++){s+=a*noise(x,y);x=x*2.03+17.1;y=y*2.03+9.7;a*=.5}return s}

function catmull(p,n,closed){const o=[],L=p.length,g=i=>closed?p[(i+L)%L]:p[Math.max(0,Math.min(L-1,i))];
  for(let i=0;i<(closed?L:L-1);i++){const a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;
    o.push([0,1].map(q=>.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t2+(3*b[q]-a[q]-3*c[q]+d[q])*t3)))}}
  if(!closed)o.push(p[L-1].slice());return o}
function polyDist(P,x,y){let m=1e18,bi=0,bt=0;for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],dx=b[0]-a[0],dy=b[1]-a[1];let t=((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy+1e-9);t=t<0?0:t>1?1:t;
  const ex=x-a[0]-dx*t,ey=y-a[1]-dy*t,q=ex*ex+ey*ey;if(q<m){m=q;bi=i;bt=t}}return[Math.sqrt(m),bi+bt]}
function inPoly(P,x,y){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
function blob(cx,cy,rx,ry,rot,seed,wob=.1){const c=Math.cos(rot),s=Math.sin(rot),p1=seed*1.7,p2=seed*2.9,m=Math.min(rx,ry);
  return(x,y)=>{x-=cx;y-=cy;const u=(x*c+y*s)/rx,v=(-x*s+y*c)/ry,q=Math.hypot(u,v),a=Math.atan2(v,u);
    const R=1+wob*Math.cos(2*a+p1)+wob*.8*Math.cos(3*a+p2);const k=q-R;
    // 楕円の近似距離
    const gx=u/rx,gy=v/ry,gl=Math.hypot(gx,gy)/Math.max(q,1e-4);return q<.05?-m*.9:k/Math.max(gl,1e-4)}}

const cache={};
export function buildHole(idx){
  if(cache[idx])return cache[idx];
  const H=HOLES[idx],seed=idx*7.31+3,R=rng(idx*977+11);
  const P=catmull(H.path,12),cum=[0];for(let i=1;i<P.length;i++)cum.push(cum[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
  const len=cum[cum.length-1],G=P[P.length-1];
  const elAt=t=>{const e=H.el,u=Math.max(0,Math.min(1,t))*(e.length-1),i=Math.min(e.length-2,Math.floor(u)),f=u-i;return mix(e[i],e[i+1],f*f*(3-2*f)*.5+f*.5)};
  const ctl=[];for(let i=0;i<P.length;i+=2)ctl.push([P[i][0],P[i][1],elAt(cum[i]/len)]);
  const greenF=blob(G[0],G[1],H.g.r[0],H.g.r[1],R()*.6-.3,seed,.06);
  const pin=[G[0]+H.pin[0],G[1]+H.pin[1]];
  const bks=[...(H.b||[]),...(H.gb||[]).map(b=>[G[0]+b[0],G[1]+b[1],b[2],b[3]])].map((b,i)=>({c:b,f:blob(b[0],b[1],b[2],b[3],R()*1.2-.6,seed+i*3.3,H.pot?.04:.16),dep:H.pot?1.5:.8+.35*R()}));
  const baseEl=(x,d)=>{let s=0,w=0;for(const c of ctl){const q=(x-c[0])**2+(d-c[1])**2+300,k=1/(q*q);s+=k*c[2];w+=k}return s/w};
  const waters=[];
  for(const p of H.pond||[]){let m=1e9;const f=blob(p[0],p[1],p[2],p[3],p[4]||0,seed+5,.07);for(let a=0;a<6.28;a+=.4)m=Math.min(m,baseEl(p[0]+Math.cos(a)*p[2],p[1]+Math.sin(a)*p[3]));waters.push({f,lvl:m-1.1,shore:16})}
  if(H.creek){const c=catmull(H.creek.path,10);let m=1e9;for(const q of c)if(Math.abs(q[0])<70)m=Math.min(m,baseEl(q[0],q[1]));waters.push({f:(x,d)=>{const[a,t]=polyDist(c,x,d);return a-H.creek.w*(1+.2*Math.sin(t*.9))},lvl:m-1,shore:10})}
  if(H.sea){const X=H.sea.side==='L'?-6000:6000,q=catmull(H.sea.pts,8);const f0=q[0],f1=q[q.length-1];const poly=[[X,-6000],[f0[0]*3,-1500],...q,[f1[0]+Math.sign(X)*400,2500],[X,6000]];
    const line=poly.slice(1,-1);waters.push({f:(x,d)=>{const a=polyDist(line,x,d)[0]+noise(x*.09,d*.09)*1.8;return inPoly(poly,x,d)?-a:a},lvl:0,shore:7,sea:1,cliff:1})}
  const landF=(x,d)=>{let m=greenF(x,d)-6;for(const b of bks)m=Math.min(m,b.f(x,d)-2.5);return m};
  const waterF=(x,d)=>{let m=1e3,w=null;for(const W of waters){let q=W.f(x,d);q=Math.max(q,H.island?-landF(x,d):5.5-greenF(x,d));if(q<m){m=q;w=W}}return[m,w]};
  const fairF=(x,d,g)=>{const[q,t]=polyDist(P,x,d);const i=Math.min(P.length-2,Math.floor(t)),s=mix(cum[i],cum[i+1],t-i);
    let hw=H.w*(1+.14*Math.sin(s*.035+seed)+.08*Math.sin(s*.08+seed*2));let f=q-hw;f=Math.max(f,H.fw[0]-s,Math.hypot(Math.max(0,H.fw[0]+hw*.6-s),Math.max(0,q-hw*.4))-hw*.6+((s>H.fw[0]+hw*.6)?-99:0));
    return[Math.min(f,g-5-2*Math.sin(Math.atan2(x-G[0],d-G[1])*2+seed)),q,s]};
  const teeF=(x,d)=>{const a=Math.abs(x)-4.5,b=Math.abs(d+1)-6;return Math.hypot(Math.max(a,0),Math.max(b,0))+Math.min(Math.max(a,b),0)-1};
  const gBase=baseEl(G[0],G[1])+.7,tBase=baseEl(0,0)+.5;
  const greenH=(x,d)=>{const u=x-G[0],v=d-G[1];let h=gBase+u*H.g.tilt[0]+v*H.g.tilt[1];for(const m of H.g.hump||[])h+=m[2]*Math.exp(-((u-m[0])**2+(v-m[1])**2)/(m[3]*m[3]));
    if(H.g.tier)h+=H.g.tier[1]*smooth(-4.5,4.5,v-H.g.tier[0]-u*.15);return h};
  const x0=Math.floor(Math.min(...P.map(p=>p[0]))-84),x1=Math.ceil(Math.max(...P.map(p=>p[0]))+84),d0=-44,d1=Math.ceil(Math.max(...P.map(p=>p[1]))+84);
  // 解析的な標高 + 各距離場
  const raw=(x,d,o)=>{
    const g=greenF(x,d),[f,q,s]=fairF(x,d,g),tee=teeF(x,d),[w,W]=waterF(x,d);let bk=1e3,B=null;for(const b of bks){const v=Math.max(b.f(x,d),2.6-g);if(v<bk){bk=v;B=b}}
    let h=baseEl(x,d);const side=smooth(4,55,Math.min(f,tee+4,q-8));
    const lk=H.wood==='links';
    h+=fbm(x*.022+seed,d*.022,3)*mix(lk?2.4:1.3,lk?5:4.6,side)+noise(x*.11,d*.11+seed)*mix(.06,.3,side);
    if(!H.sea&&!lk)h+=side*2.2;
    const out=Math.hypot(Math.max(x0-x,0,x-x1),Math.max(d0-d,0,d-d1));
    if(out>0){const m=smooth(20,700,out);h+=m*(H.sea?55:lk?22:95)*(.45+.9*Math.abs(fbm(x*.0021+seed,d*.0021,4))*1.6)+smooth(0,200,out)*fbm(x*.008,d*.008,3)*9}
    h=mix(h,tBase,smooth(9,0,tee));h=mix(h,greenH(x,d),smooth(15,1.5,g));
    if(bk<4){h+=.22*Math.exp(-((bk-1)**2)/1.2)*smooth(-1,2,g)-B.dep*smooth(0,2.4,-bk)}
    if(W){const sh=W.lvl+.4;if(w>0){const S0=W.cliff?mix(3,8,noise(x*.03,d*.03)*.5+.5)+out*.9:W.shore;h=mix(sh,h,H.island?smooth(0,3.5,w):smooth(0,mix(3.2,S0,smooth(6,20,g)),w))}else h=sh-Math.min(3.2,-w*.55)}
    if(o){o.f=f;o.g=g;o.b=bk;o.w=w;o.t=tee;o.q=q;o.s=s}return h};
  const W=x1-x0+1,D=d1-d0+1,ht=new Float32Array(W*D),sd=new Float32Array(W*D*4),sd2=new Float32Array(W*D*2),o={};
  for(let j=0;j<D;j++)for(let i=0;i<W;i++){const k=j*W+i;ht[k]=raw(x0+i,d0+j,o);sd[k*4]=o.f;sd[k*4+1]=o.g;sd[k*4+2]=o.b;sd[k*4+3]=o.w;sd2[k*2]=o.t;sd2[k*2+1]=o.q}
  const samp=(A,n,c,x,d)=>{let u=x-x0,v=d-d0;u=u<0?0:u>W-1.001?W-1.001:u;v=v<0?0:v>D-1.001?D-1.001:v;const i=u|0,j=v|0,a=u-i,b=v-j,k=(j*W+i)*n+c;
    return(A[k]*(1-a)+A[k+n]*a)*(1-b)+(A[k+W*n]*(1-a)+A[k+W*n+n]*a)*b};
  const height=(x,d)=>samp(ht,1,0,x,d);
  // バイキュービック相当の滑らかな勾配
  const grad=(x,d,e=.6)=>[(height(x+e,d)-height(x-e,d))/(2*e),(height(x,d+e)-height(x,d-e))/(2*e)];
  const surface=(x,d)=>{if(x<x0+1||x>x1-1||d<d0+1||d>d1-1)return raw(x,d,o),o.w<-.75?S.WATER:S.OB;
    if(samp(sd,4,3,x,d)<-.75)return S.WATER;if(samp(sd,4,2,x,d)<0)return S.BUNKER;const g=samp(sd,4,1,x,d);if(g<0)return S.GREEN;if(g<1.3)return S.COLLAR;
    if(samp(sd2,2,0,x,d)<0)return S.TEE;const q=samp(sd2,2,1,x,d);if(q>72)return S.OB;const f=samp(sd,4,0,x,d);if(f>1&&pathAt(x,d)<0)return S.PATH;return f<0?S.FAIRWAY:f<3?S.SEMI:f<17?S.ROUGH:S.DEEP};
  // カート道: 中心線の片側をゆるく並走し、水・バンカー・グリーンを避ける
  const cart=(()=>{const L=[];for(const sd of H.sea?[H.sea.side==='L'?1:-1]:[1,-1]){const O=[];let bad=0;for(let i=0;i<P.length;i+=3){const a=P[Math.max(0,i-1)],b=P[Math.min(P.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=(b[1]-a[1])/l*sd,nd=-(b[0]-a[0])/l*sd;const s=cum[i];if(s<14||len-s<8)continue;
        let o=Math.max(13,H.w+9)+2.5*Math.sin(s*.03+seed);if(s<70)o=mix(8.5,o,s/70);for(;o<46;o+=1.5){const x=P[i][0]+nx*o,d=P[i][1]+nd*o;let ok=greenF(x,d)>9;for(const b of bks)if(b.f(x,d)<3.5)ok=false;for(const w of waters)if(!H.creek&&w.f(x,d)<5)ok=false;if(ok)break}if(o>=45)bad++;O.push([P[i][0]+nx*o,P[i][1]+nd*o])}
      for(let k=0;k<5;k++)for(let i=1;i<O.length-1;i++)for(const q of[0,1])O[i][q]=(O[i-1][q]+O[i][q]*2+O[i+1][q])/4;
      let c=bad*50;for(const p of O)for(const w of waters)if(w.f(p[0],p[1])<4)c+=H.creek?1:40;L.push([c,sd,O])}
    L.sort((a,b)=>a[0]-b[0]);const[c,sd,O]=L[0];if(c>=40&&!H.creek||O.length<4)return null;return{sd,line:catmull([[sd*7.5,-13],[sd*8,2],...O],6)}})();
  const pth=new Float32Array(W*D).fill(99);
  if(cart)for(let i=0;i<cart.line.length-1;i++){const a=cart.line[i],b=cart.line[i+1],r=7;for(let d=Math.max(d0,Math.floor(Math.min(a[1],b[1])-r));d<=Math.min(d1,Math.max(a[1],b[1])+r);d++)for(let x=Math.max(x0,Math.floor(Math.min(a[0],b[0])-r));x<=Math.min(x1,Math.max(a[0],b[0])+r);x++){const dx=b[0]-a[0],dd=b[1]-a[1];let t=((x-a[0])*dx+(d-a[1])*dd)/(dx*dx+dd*dd+1e-9);t=t<0?0:t>1?1:t;const q=Math.hypot(x-a[0]-dx*t,d-a[1]-dd*t)-1.25,k=(d-d0)*W+x-x0;if(q<pth[k])pth[k]=q}}
  const pathAt=(x,d)=>samp(pth,1,0,x,d);
  // 樹木
  const KIND={mix:['firA','jaca','firB','oakA','small','firA'],oak:['oakA','jaca','oakB','small','jaca'],fir:['firA','firB','firA','firB','jaca'],jaca:['jaca','small','jaca','oakA'],coast:['matsu','matsu','oakA','matsu','small'],links:['bush','bush','oakB']}[H.wood];
  const SC={firA:[.8,1.15],firB:[1,1.35],jaca:[.62,.95],oakA:[2,2.9],oakB:[2.2,3.1],small:[2,2.8],bush:[.7,1.3],matsu:[.75,1.25]};
  const trees=[];const add=(x,d,k,s,far)=>trees.push({x,d,y:far?raw(x,d):height(x,d),k,s,r:R()*6.283,far});
  const sparse=H.wood==='coast'||H.wood==='links';
  for(let d=d0-220;d<d1+260;d+=7.4)for(let x=x0-230;x<x1+230;x+=7.4){const u=x+R()*6.6,v=d+R()*6.6,rr=R(),rk=R(),rs=R();const inn=u>x0+2&&u<x1-2&&v>d0+2&&v<d1-2;
    const n=noise(u*.028+seed,v*.028);
    if(inn){const f=samp(sd,4,0,u,v),q=samp(sd2,2,1,u,v);if(q<20||f<11+n*5||samp(sd,4,1,u,v)<15||samp(sd,4,2,u,v)<5||samp(sd,4,3,u,v)<3.5||pathAt(u,v)<2.2)continue;
      if(H.sea&&samp(sd,4,3,u,v)<16&&rr>.12)continue;
      const den=sparse?.16+.2*n:.62+.5*n;if(rr>den)continue}
    else{const od=Math.hypot(Math.max(x0-u,0,u-x1),Math.max(d0-v,0,v-d1));if(rr>(sparse?.18:.6)*(1-od/420)+.2*n)continue;if(waterF(u,v)[0]<6)continue}
    const k=KIND[Math.floor(rk*KIND.length)],s=SC[k];add(u,v,k,mix(s[0],s[1],rs),!inn);
    if(inn&&R()<.22&&!sparse){const a=u+R()*4-2,b=v+R()*4-2;if(pathAt(a,b)>1.4)add(a,b,'bush',.8+R()*.8)}}
  for(const t of H.lone||[])add(t[0],t[1],t[2],t[3]);
  // 景観だけの植栽(当たり判定なし): 草むら・葦・ツツジ
  const deco=[],Q=rng(idx*313+5),dc=(x,d,k,s)=>deco.push({x,d,y:height(x,d),k,s,r:Q()*6.283,deco:1});
  const link=H.wood==='links',tn=link?14000:H.wood==='coast'?9000:9000;for(let i=0;i<tn*3&&deco.length<tn;i++){const x=x0+2+Q()*(W-4),d=d0+2+Q()*(D-4),f=samp(sd,4,0,x,d),q=noise(x*.06+seed,d*.06)+.6*noise(x*.21,d*.21+seed);if(f<(link?7:9)+3*q||q<(link?-.25:-.05)||samp(sd,4,1,x,d)<9||samp(sd,4,2,x,d)<1.2||samp(sd,4,3,x,d)<1||samp(sd2,2,0,x,d)<2.5||pathAt(x,d)<.5||Math.abs(x)<9&&d>-14&&d<60&&Q()<.8)continue;dc(x,d,'tuft',(link?1.1:.55)+Q()*Q()*1.1)}
  for(const w of waters)if(!w.sea)for(let i=0,n=0;i<70000&&n<(H.creek?300:460);i++){const x=x0+2+Q()*(W-4),d=d0+2+Q()*(D-4),v=samp(sd,4,3,x,d);if(v<-1.3||v>1.6||noise(x*.05+9,d*.05)<-.12||samp(sd,4,1,x,d)<11||pathAt(x,d)<2)continue;
    // 打つ線をふさがない: フェアウェイ正面の岸は低い草だけ
    n++;dc(x,d,'reed',(samp(sd2,2,1,x,d)<14?.42:.8)+Q()*.45)}
  const bed=(cx,cd,n,rx,rd)=>{for(let i=0;i<n;i++){const a=Q()*6.283,q=Math.sqrt(Q()),x=cx+Math.cos(a)*rx*q,d=cd+Math.sin(a)*rd*q;if(samp(sd,4,0,x,d)<4||samp(sd,4,1,x,d)<5||samp(sd,4,2,x,d)<2||samp(sd,4,3,x,d)<3||pathAt(x,d)<1.1||samp(sd2,2,0,x,d)<1.5)continue;dc(x,d,'azalea',.55+Q()*.55)}};
  const cs=cart?cart.sd:1;bed(cs*12.5,4,16,2.6,7);bed(-cs*9.5,3,14,2.2,6);{const u=P[P.length-1],v=P[P.length-6],l=Math.hypot(u[0]-v[0],u[1]-v[1]),ux=(u[0]-v[0])/l,ud=(u[1]-v[1])/l,e=H.g.r[1]+15;for(const k of[-1.05,-.35,.4,1.1])bed(G[0]+ux*e*Math.cos(k)-ud*e*Math.sin(k),G[1]+ud*e*Math.cos(k)+ux*e*Math.sin(k),18,5,2.4)}
  if(cart)for(let i=10;i<cart.line.length-4;i+=14){const p=cart.line[i],q=cart.line[i+1],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1;bed(p[0]+(q[1]-p[1])/l*4*cs,p[1]-(q[0]-p[0])/l*4*cs,9,1.9,4)}
  const hash=new Map();for(const t of trees)if(!t.far&&t.k!=='bush')for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const k=((t.x/10|0)+a)*4096+((t.d/10|0)+b)+1e6;if(!hash.has(k))hash.set(k,[]);hash.get(k).push(t)}
  const near=(x,d)=>hash.get((x/10|0)*4096+(d/10|0)+1e6)||[];
  // 旗位置の微調整: 傾斜の緩い所へ
  const pinFor=n=>{let best=1e9,pp=pin;const[rx,rd]=H.g.r,q=n?[[-.42,.38],[.45,.1],[-.1,-.45]][n-1].map((v,i)=>v*[rx,rd][i]):H.pin,cx=G[0]+q[0],cd=G[1]+q[1];if(H.g.tier&&n)return pinFor(0);for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++){const x=cx+a*.8,d=cd+b*.8,gg=grad(x,d),c=Math.hypot(...gg)*40+Math.hypot(a,b)*.25+(greenF(x,d)>-3.4?50:0);if(c<best){best=c;pp=[x,d]}}return pp};let pp=pinFor(0);
  const yards=Math.round(len*YD);
  const setPin=function(n){n&=3;this.pinN=n;this.pin=pinFor(n);this.pinY=height(...this.pin)};
  return cache[idx]={pinN:0,setPin,cart,pth,pathAt,deco,idx,H,P,len,yards,G,pin:pp,x0,x1,d0,d1,W,D,ht,sd,sd2,raw,height,grad,surface,trees,near,waters,waterF,bks,greenF,
    sdAt:(c,x,d)=>samp(sd,4,c,x,d),pinY:height(pp[0],pp[1])};
}
export function freeHole(i){delete cache[i]}
