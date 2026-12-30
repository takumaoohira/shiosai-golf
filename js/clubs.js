// クラブ: グリップ=原点, シャフト=-y, フェース=-z(目標), トゥ=+x
import * as THREE from 'three';
import {CLUBSETS,LOOK,topUV,soleUV,faceUV,crownMat,soleMat,wfaceMat,bodyMat,ifaceUV,ibackUV,ifaceMat,ibackMat,ironMetal,ptopUV,pfaceUV,ptopMat,pfaceMat,puttMetal,shaftMat,gripMat,accentMat,blackMat} from './gear.js';
export const LIE_ANGLE={wood:.93,iron:1.06,putt:1.22};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
const E=(x,y,z,rx,ry,rz,k=.03)=>({k,f:(X,Y,Z)=>{const a=(X-x)/rx,b=(Y-y)/ry,c=(Z-z)/rz,q=Math.hypot(a,b,c),g=Math.hypot(a/rx,b/ry,c/rz);return q<1e-5?-Math.min(rx,ry,rz):q*(q-1)/g}});
const K=(a,b,r,r2=r,k=.03)=>({k,f:(X,Y,Z)=>{const ax=X-a[0],ay=Y-a[1],az=Z-a[2],bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2];let t=(ax*bx+ay*by+az*bz)/(bx*bx+by*by+bz*bz);t=t<0?0:t>1?1:t;return Math.hypot(ax-bx*t,ay-by*t,az-bz*t)-(r+(r2-r)*t)}});
const CUT=(f,k=.0004)=>({k,cut:1,f});
function sculpt(P,lo,hi,s){const f=(x,y,z)=>{let d=1e3;for(const p of P){if(p.cut&&d>900)continue;const q=p.f(x,y,z);d=p.cut?-smin(-d,q,p.k):d>900?q:smin(d,q,p.k)}return d};
  const nx=Math.ceil((hi[0]-lo[0])/s)+1,ny=Math.ceil((hi[1]-lo[1])/s)+1,nz=Math.ceil((hi[2]-lo[2])/s)+1,F=new Float32Array(nx*ny*nz),I=(i,j,k)=>(k*ny+j)*nx+i;
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)F[I(i,j,k)]=f(lo[0]+i*s,lo[1]+j*s,lo[2]+k*s);
  const vi=new Int32Array(nx*ny*nz).fill(-1),pos=[],nor=[],idx=[];
  for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){let m=0,n=0,cx=0,cy=0,cz=0;const c=[];for(let q=0;q<8;q++){c[q]=F[I(i+(q&1),j+(q>>1&1),k+(q>>2))];if(c[q]<0)m|=1<<q}if(!m||m===255)continue;
    for(const[a,b]of ED)if((m>>a&1)!==(m>>b&1)){const t=c[a]/(c[a]-c[b]);cx+=(a&1)+((b&1)-(a&1))*t;cy+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;cz+=(a>>2)+((b>>2)-(a>>2))*t;n++}
    let x=lo[0]+(i+cx/n)*s,y=lo[1]+(j+cy/n)*s,z=lo[2]+(k+cz/n)*s;const e=s*.4,g=()=>{let a=f(x+e,y,z)-f(x-e,y,z),b=f(x,y+e,z)-f(x,y-e,z),c=f(x,y,z+e)-f(x,y,z-e);const l=Math.hypot(a,b,c)||1;return[a/l,b/l,c/l]};
    let N=g();for(let r=0;r<2;r++){const d=f(x,y,z);x-=N[0]*d*.8;y-=N[1]*d*.8;z-=N[2]*d*.8;N=g()}vi[I(i,j,k)]=pos.length/3;pos.push(x,y,z);nor.push(...N)}
  for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){const a=F[I(i,j,k)]<0;const q=(p,A,B,C,D)=>{if((p<0)===a)return;a?idx.push(A,B,C,A,C,D):idx.push(A,C,B,A,D,C)};
    q(F[I(i+1,j,k)],vi[I(i,j-1,k-1)],vi[I(i,j,k-1)],vi[I(i,j,k)],vi[I(i,j-1,k)]);q(F[I(i,j+1,k)],vi[I(i-1,j,k-1)],vi[I(i-1,j,k)],vi[I(i,j,k)],vi[I(i,j,k-1)]);q(F[I(i,j,k+1)],vi[I(i-1,j-1,k)],vi[I(i,j-1,k)],vi[I(i,j,k)],vi[I(i-1,j,k)])}
  if(pos.some(Number.isNaN))console.error('NaN',P.length,lo.join());const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setIndex(idx);return g}
const ED=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];

const BX=(x,y,z,a,b,c,r=.002,k=.004)=>({k,f:(X,Y,Z)=>{const p=Math.abs(X-x)-a+r,q=Math.abs(Y-y)-b+r,s=Math.abs(Z-z)-c+r;return Math.hypot(Math.max(p,0),Math.max(q,0),Math.max(s,0))+Math.min(Math.max(p,q,s),0)-r}});
// 向きごとに面を分け、それぞれの投影で模様を貼る。parts: [[判定, UV], …] 最後は残り全部
function split(g,parts){const P=g.attributes.position,N=g.attributes.normal,I=g.index.array,B=parts.map(()=>({m:new Map(),i:[]})),pos=[],nor=[],uv=[];
  const vt=j=>({k:''+j,n:[N.getX(j),N.getY(j),N.getZ(j)],p:[P.getX(j),P.getY(j),P.getZ(j)]}),mid=(a,b,t,b_)=>{const L=(u,v)=>u.map((q,i)=>q+(v[i]-q)*t);return{k:(a.k<b.k?a.k+'_'+b.k:b.k+'_'+a.k)+'/'+b_,n:L(a.n,b.n),p:L(a.p,b.p)}};
  const out=(b,V)=>{const G=B[b],id=V.map(v=>{let q=G.m.get(v.k);if(q===undefined){q=pos.length/3;G.m.set(v.k,q);pos.push(...v.p);nor.push(...v.n);uv.push(...parts[b][1](...v.p))}return q});for(let i=2;i<id.length;i++)G.i.push(id[0],id[i-1],id[i])};
  // 境目で三角形を切り分け、なめらかな線にする
  const go=(b,V)=>{const f=parts[b][0];if(!f){out(b,V);return}const s=V.map(v=>f(v.n,v.p));if(s.every(x=>x>=0)){out(b,V);return}if(s.every(x=>x<0)){go(b+1,V);return}const A=[],C=[];V.forEach((v,i)=>{const j=(i+1)%V.length,w=V[j];(s[i]>=0?A:C).push(v);if(s[i]>=0!==s[j]>=0){const m=mid(v,w,s[i]/(s[i]-s[j]),b);A.push(m);C.push(m)}});out(b,A);go(b+1,C)};
  for(let t=0;t<I.length;t+=3)go(0,[vt(I[t]),vt(I[t+1]),vt(I[t+2])]);
  const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));o.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));const ix=[];B.forEach((G,k)=>{o.addGroup(ix.length,G.i.length,k);for(const q of G.i)ix.push(q)});o.setIndex(ix);g.dispose();return o}
const LOFT=.5,lc=Math.cos(LOFT),ls=Math.sin(LOFT),loc=(y,z)=>[y*lc-z*ls,y*ls+z*lc];
// ブレードの輪郭 (多角形の符号つき距離)
const outline=(()=>{const s=new THREE.Shape();s.moveTo(-.035,.003);s.quadraticCurveTo(0,-.0025,.034,.0015);s.quadraticCurveTo(.0475,.018,.0415,.050);s.quadraticCurveTo(.0375,.0595,.028,.055);s.lineTo(-.035,.0265);s.closePath();return s.getPoints(9)})();
function poly(x,y){let d=1e9,s=1;const V=outline,n=V.length;for(let i=0,j=n-1;i<n;j=i++){const a=V[i],b=V[j],ex=b.x-a.x,ey=b.y-a.y,wx=x-a.x,wy=y-a.y,l=ex*ex+ey*ey;if(!l)continue;let t=(wx*ex+wy*ey)/l;t=t<0?0:t>1?1:t;const q=(wx-ex*t)**2+(wy-ey*t)**2;if(q<d)d=q;const c1=y>=a.y,c2=y<b.y,c3=ex*wy>ey*wx;if(c1&&c2&&c3||!c1&&!c2&&!c3)s=-s}return s*Math.sqrt(d)}
const sm=(a,b,x)=>{x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x)};
// 背面の厚み: 形式ごとに肉の付き方を変える
const BACK={blade:(x,y,d)=>.0042+.0085*(1-sm(.0135,.0195,y-.028*x))+.0022*Math.exp(-(((y-.03)/.008)**2)),
 cavity:(x,y,d)=>.0044+.0095*(1-sm(.013,.0185,y-.03*x))+.0036*sm(-.0075,-.0045,d)*sm(.014,.02,y),
 hollow:(x,y,d)=>.0085+.0075*(1-sm(.006,.034,y))-.0014*sm(.0245,.027,y-.12*x),
 deep:(x,y,d)=>.0042+.0145*(1-sm(.0125,.0165,y-.02*x))+.0062*sm(-.0072,-.005,d)*sm(.012,.017,y)};
const HEAD={};
function woodHead(id){return HEAD['w'+id]||(HEAD['w'+id]=(()=>{const[a,b,c,z]=LOOK[id].shape;return split(sculpt([E(.004,.0245,z,a,b,c),E(-.030,.024,.020,.024,.021,.022,.03),K([-.026,.024,.013],[-.0535,.0675,.012],.0115,.0082,.02),CUT((X,Y,Z)=>Z-((X-.004)**2+(Y-.0245)**2)*1.5,.0045),CUT((X,Y,Z)=>Y-.0005-(X*X*.9+(Z-.045)**2*.7)*.6,.006)],[-.082,-.008,-.006],[.082,.080,z+c+.006],.0031),
  [[(n,p)=>Math.min(-n[2]-.72,(p[0]+.05)*20),faceUV],[(n,p)=>Math.min(n[1],Math.max(p[0]+.034,.042-p[1])*20),topUV],[(n,p)=>Math.min(-n[1],Math.max(p[0]+.034,.042-p[1])*20),soleUV],[null,topUV]])})())}
function ironHead(id,lie){return HEAD['i'+id]||(HEAD['i'+id]=(()=>{const bk=BACK[LOOK[id].iron],top=[-.0555*Math.sin(lie)*1.02,.0555*Math.cos(lie),0],bl={k:.001,f:(X,Y,Z)=>{const[y,z]=loc(Y,Z),d=poly(X,y),t=bk(X,y,d);return-smin(-d,-Math.max(-z,(z-t)*.8),.0026)}};
  return split(sculpt([bl,K([-.0335,.0125,.0035],top,.0068,.0066,.011),CUT((X,Y,Z)=>loc(Y,Z)[1]+.0004+(X<-.031?.02*(-.031-X)/.004:0),.0008)],[-.064,-.006,-.036],[.052,.064,.026],.0014),
  [[(n,p)=>{const[,z]=loc(n[1],n[2]);return Math.min(-z-.8,(p[0]+.031)*30)},(x,y,z)=>ifaceUV(x,loc(y,z)[0])],[(n,p)=>{const[,z]=loc(n[1],n[2]),[y]=loc(p[1],p[2]);return Math.min(z-.45,(p[0]+.029)*30,(y-.003)*30)},(x,y,z)=>ibackUV(x,loc(y,z)[0])],[null,(x,y,z)=>[x*9,(y+z)*9]]])})())}
function puttHead(id){const t=LOOK[id].putt;return HEAD['p'+t]||(HEAD['p'+t]=(()=>{let P;
  if(t==='blade')P=[BX(0,.0125,.0075,.054,.0125,.0075,.0022),BX(0,.0055,.0215,.054,.0055,.0100,.0022,.003),BX(-.047,.0105,.0165,.007,.0095,.0100,.0025,.004),BX(.047,.0105,.0165,.007,.0095,.0100,.0025,.004),CUT((X,Y,Z)=>Math.hypot(Math.max(Math.abs(X)-.030,0),(Y-.014),(Z-.022))-.0062,.0015)];
  else if(t==='wing')P=[BX(0,.0125,.0095,.0535,.0125,.0095,.0025),BX(-.043,.010,.040,.0105,.010,.026,.003,.008),BX(.043,.010,.040,.0105,.010,.026,.003,.008),BX(0,.0095,.034,.013,.0095,.022,.003,.006),BX(0,.005,.034,.045,.004,.018,.002,.003),CUT((X,Y,Z)=>Math.hypot(Math.max(Math.abs(Math.abs(X)-.0245)-.0035,0),Math.max(Math.abs(Z-.038)-.009,0))-.0036,.0012)];
  else P=[BX(0,.0125,.008,.0525,.0125,.008,.0025),{k:.005,f:(X,Y,Z)=>Math.max((Math.hypot(X/.052,(Z-.012)/.060)-1)*.050,Math.abs(Y-.0105)-.0105,-Z)},CUT((X,Y,Z)=>Math.max(Math.hypot(X,(Z-.040)*1.0)-.0155,.0125-Y),.0015),CUT((X,Y,Z)=>Math.hypot(Math.abs(X)-.036,(Z-.032))-.0058,.0012)];
  return split(sculpt([...P,CUT((X,Y,Z)=>Z,.0012),CUT((X,Y)=>Y-.0003,.001)],[-.062,-.005,-.005],[.062,.032,.080],.0014),[[n=>-n[2]-.8,pfaceUV],[n=>n[1]-.6,ptopUV],[null,(x,y,z)=>[x*9,(y+z)*9]]])})())}
export function buildClub(c,t,L,set=0,q=512){const id=CLUBSETS[set].id,D=c.userData.g||[];D.forEach(g=>g.dispose());c.userData.g=[];c.clear();const own=g=>{c.userData.g.push(g);return g},put=(p,g,m)=>{const o=new THREE.Mesh(g,m);o.castShadow=true;p.add(o);return o},SH=new THREE.Group(),mk=(g,m)=>put(SH,own(g),m),pt=t==='putt';/* フェースが球の後ろに来るよう、握りを支点にシャフトをわずかに傾ける */const hosel=t==='wood'?.084:.0555;SH.rotation.x=-Math.asin((t==='wood'?.0335:.0215)/(L-hosel));c.add(SH);
  // グリップ
  const pts=[];for(let i=0;i<=14;i++){const u=i/14;pts.push(new THREE.Vector2(pt?.0118+.0012*u:.0086+.0036*Math.pow(u,1.15),-.125+u*.25))}mk(new THREE.LatheGeometry(pts,24),gripMat(id,pt));const cap=mk(new THREE.LatheGeometry([[.0122,.1245],[.0136,.1262],[.0136,.1295],[.0118,.1322],[.004,.1332],[0,.1334]].map(p=>new THREE.Vector2(...p)),24),blackMat());cap.name='cap';const bt=mk(new THREE.CylinderGeometry(.0048,.0048,.0007,18),accentMat(id));bt.position.y=.1334;
  // シャフト
  const s0=-.12,s1=-(L-hosel),sm_=shaftMat(id,t);
  if(t==='wood')mk(new THREE.CylinderGeometry(.0073,.0045,s0-s1,16),sm_).position.y=(s0+s1)/2;
  else{const n=9;for(let i=0;i<n;i++){const a=s0+(s1-s0)*i/n,b=s0+(s1-s0)*(i+1)/n,r=.0068-.0021*i/n,g=own(new THREE.CylinderGeometry(r,r-.00012,a-b,14,1,true)),u=g.attributes.uv;for(let k=0;k<u.count;k++)u.setY(k,1-(i+1-u.getY(k))/n);const o=put(SH,g,sm_);o.position.y=(a+b)/2}}
  const col=mk(new THREE.CylinderGeometry(.0079,.0077,.006,16),blackMat());col.position.y=s0-.004;
  // フェルール (ソケット) と飾り輪
  const fr=t==='wood'?[.0050,.0077]:pt?[.0048,.0056]:[.0050,.0068],fy=s1+.010;mk(new THREE.CylinderGeometry(fr[0],fr[1],.024,20),blackMat()).position.y=fy;for(const[y,h]of[[-.0085,.0016],[-.0055,.0007]]){const r=fr[0]+(fr[1]-fr[0])*(.012-y)/.024+.00012;mk(new THREE.CylinderGeometry(r,r,h,20),accentMat(id)).position.y=fy+y}
  const lie=Math.PI/2-LIE_ANGLE[t],H=new THREE.Group();H.name='head';H.position.set(0,-L,.0215);H.rotation.z=-lie;c.add(H);
  // ヘッド座標: 原点=ソール(芯の真下), y=上, x=トゥ, -z=フェース
  if(t==='wood'){put(H,woodHead(id),[wfaceMat(id,q),crownMat(id,q*2),soleMat(id,q*2),bodyMat(id)])}
  else if(t==='iron'){put(H,ironHead(id,lie),[ifaceMat(id,q),ibackMat(id,q),ironMetal(id)])}
  else{put(H,puttHead(id),[pfaceMat(id,q),ptopMat(id,q),puttMetal(id)]);const a=new THREE.Vector3(-.016,.021,.010),b=new THREE.Vector3(-.0555*Math.sin(lie),.0555*Math.cos(lie),0),d=b.clone().sub(a),k=put(H,own(new THREE.CylinderGeometry(.0049,.0049,d.length()+.010,16)),puttMetal(id));k.position.copy(a).add(b).multiplyScalar(.5);k.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize())}}
