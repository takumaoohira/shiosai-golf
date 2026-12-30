// キャラクターの動き: 実際のゴルファーのモーションを骨格に移し、クラブを軸に両腕を解く
import * as THREE from 'three';
import {loadFigure,buildFigure} from './figure.js';
import MO from './ch/motion.js';
import {makeClip,setup,FIN,EVS as EV} from './swing.js';
import {buildClub,LIE_ANGLE} from './clubs.js';
const V=THREE.Vector3,Q=THREE.Quaternion,v3=(x=0,y=0,z=0)=>new V(x,y,z),lerp=(a,b,t)=>a+(b-a)*t,cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=t=>{t=cl(t);return t*t*(3-2*t)};
export const CHARS=[
 {id:'haru',n:'ハル',desc:'くせのないバランス型',shirt:'#f4f6f8',shirt2:'#2f6fd0',pants:'#27344f',skin:'#f0bf98',hair:'#4a2f22',cap:'#2f6fd0',style:'short',bottom:'pants',pow:1,imp:1,spin:1,st:[3,3,3]},
 {id:'mina',n:'ミナ',desc:'正確なショットが得意',shirt:'#ff7f8e',shirt2:'#ffffff',pants:'#fbfbfa',skin:'#f8cfae',hair:'#dcae66',cap:'#ffffff',style:'pony',bottom:'skirt',pow:.95,imp:1.35,spin:1.05,st:[2,5,3]},
 {id:'gen',n:'ゲンさん',desc:'スピンの名手',shirt:'#3f7a5c',shirt2:'#f3e3b0',pants:'#b9a482',skin:'#dca57c',hair:'#d9d9d6',cap:'#efe6cf',style:'old',bottom:'pants',pow:.96,imp:1.1,spin:1.4,st:[2,4,5]},
 {id:'rio',n:'リオ',desc:'飛距離自慢の豪快派',shirt:'#f2b63a',shirt2:'#2c2c34',pants:'#2c2c34',skin:'#a9714a',hair:'#8a5527',cap:'#2c2c34',style:'bob',bottom:'shorts',pow:1.07,imp:.8,spin:.9,st:[5,2,3]},
];
// ---- モーションの展開 ----
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));let clips=null;
async function loadMotion(){if(clips)return clips;const out={};for(const k in MO){const c=MO[k],u=new Uint16Array(await new Response(new Blob([b64(c.gz)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),C=c.lo.length,D=[];for(let i=0;i<c.n;i++)D.push(new Float32Array(C+EX));for(let j=0;j<C;j++){let a=0;for(let i=0;i<c.n;i++){a=(a+u[j*c.n+i])&65535;D[i][j]=c.lo[j]+(c.hi[j]-c.lo[j])*a/65535}}
    const off={};let o=0;const qs=[];for(const[n,w]of c.ch){off[n]=o;if(w===4)qs.push(o);o+=w}off.th=o;off.ro=o+1;off.lay=o+2;off.ex=o+3;out[k]={D,n:c.n,st:c.st,t0:c.t0,off,qs,C:C+EX}}
  // クラブの回転角 th(面内) / ro(フェースの開閉) をモーションの時刻に合わせて与える
  const put=(c,T)=>{const fs=T.map(k=>k[0]),mk=i=>pchip(fs,T.map(k=>k[i])),f=[mk(1),mk(2),mk(3)];for(let i=0;i<c.n;i++){const t=c.t0+i*c.st;c.D[i][c.off.th]=f[0](t);c.D[i][c.off.ro]=f[1](t);c.D[i][c.off.lay]=f[2](t)}};
  put(out.swing,[[90,0,0,0],[100,0,0,0],[110,28,6,0],[122,92,34,0],[140,172,72,0],[160,226,88,.0],[180,258,92,0],[192,266,92,0],[206,268,92,0],[220,250,90,0],[234,198,80,0],[246,92,42,0],[250,44,20,0],[253,0,0,0],[257,-52,-26,0],[261,-96,-50,0],[270,-160,-82,.1],[282,-205,-94,.5],[300,-244,-96,.9],[320,-262,-96,1],[390,-264,-96,1],[420,-214,-90,.6],[441,-160,-74,.2],[461,-104,-50,0],[485,-56,-26,0],[515,-26,-10,0]]);
  put(out.putt,[[90,0,0,0],[100,0,0,0],[181,11,0,0],[243,0,0,0],[325,-13,0,0],[505,-13,0,0]]);put(out.joy,[[0,0,0,0],[900,0,0,0]]);put(out.sad,[[0,0,0,0],[900,0,0,0]]);return clips=out}
const EX=4;
function pchip(X,Y){const n=X.length,d=[],m=[];for(let i=0;i<n-1;i++)d.push((Y[i+1]-Y[i])/(X[i+1]-X[i]));m.push(d[0]);for(let i=1;i<n-1;i++){const a=d[i-1],b=d[i];if(a*b<=0)m.push(0);else{const h0=X[i]-X[i-1],h1=X[i+1]-X[i],w1=2*h1+h0,w2=h1+2*h0;m.push((w1+w2)/(w1/a+w2/b))}}m.push(d[n-2]);return x=>{if(x<=X[0])return Y[0];if(x>=X[n-1])return Y[n-1];let i=0;while(x>X[i+1])i++;const h=X[i+1]-X[i],t=(x-X[i])/h,t2=t*t,t3=t2*t;return Y[i]*(2*t3-3*t2+1)+m[i]*h*(t3-2*t2+t)+Y[i+1]*(3*t2-2*t3)+m[i+1]*h*(t3-t2)}}
function mix(c,a,b,t,o){for(let i=0;i<c.C;i++)o[i]=a[i]+(b[i]-a[i])*t;for(const q of c.qs){let d=0;for(let k=0;k<4;k++)d+=a[q+k]*b[q+k];if(d<0)for(let k=0;k<4;k++)o[q+k]=a[q+k]-(b[q+k]+a[q+k])*t;let l=0;for(let k=0;k<4;k++)l+=o[q+k]**2;l=1/Math.sqrt(l);for(let k=0;k<4;k++)o[q+k]*=l}return o}
function samp(c,t,o){const f=cl((t-c.t0)/c.st,0,c.n-1.0001),i=Math.floor(f);return mix(c,c.D[i],c.D[i+1],f-i,o)}
// 時刻表 (モーションの原フレーム, 120fps)
const inv=(c,a,b,th)=>{let l=a,h=b;const T=t=>c.D[Math.round(cl((t-c.t0)/c.st,0,c.n-1))][c.off.th];const up=T(b)>T(a);for(let i=0;i<14;i++){const m=(l+h)/2;if((T(m)<th)===up)l=m;else h=m}return(l+h)/2};
const tq=new Q(),tv=v3(),tm=new THREE.Matrix4();
const basis=(a,b)=>{const x=a.clone().normalize(),y=b.clone().addScaledVector(x,-b.dot(x)).normalize();return new Q().setFromRotationMatrix(tm.makeBasis(x,y,v3().crossVectors(x,y)))};
const TILT=.66;// 手のひらに対するグリップの傾き
export class Golfer{
  constructor(def){this.def=def;this.g=new THREE.Group();this.w=new THREE.Group();this.g.add(this.w);this.club=new THREE.Group();this.w.add(this.club);this.head=new THREE.Object3D();this.w.add(this.head);this.t=Math.random()*4;this.happy=false;this.mood='';this.ex={};this.ct='wood';this.look=null}
  load(low){return this._l||(this._l=this._load(low))}
  // トップからインパクトまでの実時間(秒)
  downDur(a){if(this.ct==='putt')return .5;const c=this.clip,E=EV.swing;return a>.97?.44:(E.I-inv(c,E.D,E.I,c.top*Math.pow(a,.8)))/120+.17}
  async _load(low){const[D]=await Promise.all([loadFigure(this.def.id,low),loadMotion()]);const f=this.f=buildFigure(D,this.def);this.w.add(f.G);const J=this.J={};for(const k in f.J)J[k]=v3(...f.J[k]);
    const d=(a,b)=>J[a].distanceTo(J[b]);this.la=[d('uarmL','farmL'),d('farmL','handL')];this.ll=[d('thighL','shinL'),d('shinL','footL')];this.arm=this.la[0]+this.la[1];this.leg=this.ll[0]+this.ll[1];this.mh=J.thighL.clone().add(J.thighR).multiplyScalar(.5);
    this.H={};for(const s of'LR'){const g=f.meta.grip[s],ax=v3(...g.ax),pn=v3(...g.pn),fd=v3(...g.f),b=basis(ax,pn),sg=Math.sign(v3().crossVectors(ax,pn).dot(fd));const e=s==='L'?-1:1;
      this.H[s]={c:v3(...g.c).sub(J['hand'+s]),bi:b.clone().invert(),sg,tp:basis(v3(1,0,0),v3(0,-1,0)).multiply(b.clone().invert()),el:v3().crossVectors(J['farm'+s].clone().sub(J['uarm'+s]),J['hand'+s].clone().sub(J['farm'+s])).normalize()}}
    this.P={};for(const k in f.bones)this.P[k]={p:v3(),q:new Q()};this.buf=Array.from({length:6},()=>new Float32Array(100));this.pony=null;this.setClub(this.ct,true);this.pose({ph:'addr'});return this}
  setClub(t,force,set=this.set||0){if(this.ct===t&&this.set===set&&!force)return;this.ct=t;this.set=set;if(!this.f)return;this.fit(t);buildClub(this.club,t,this.L,set)}
  get clip(){const t=this.ct;return(this.cs||(this.cs={}))[t]||(this.cs[t]=makeClip(this,t,clips[t==='putt'?'putt':'swing'],pchip))}
  // クラブの長さと立ち位置を体格に合わせて決める
  fit(t){const pt=t==='putt',c=this.clip,E=EV[pt?'putt':'swing'],a=samp(c,E.A,this.buf[0]);this.dx=this.dz=0;this.fix=null;this.body(c,a);const G=this.gpos(c,a),lie=LIE_ANGLE[t];this.L=(G.y-.012)/Math.sin(lie);const r=this.L*Math.cos(lie);const lead=setup(t).lead;this.dx=-r-G.x;this.dz=lead-G.z;
    const g0=v3(-r,G.y,lead),e1=v3(0,.012,0).sub(g0).normalize(),e2=v3(0,0,1).addScaledVector(e1,-e1.z).normalize();this.e1=e1;this.e2=e2;this.nn=v3().crossVectors(e2,e1).normalize();if(this.nn.x<0)this.nn.negate();
    // インパクトで必ず芯が球を通るよう補正量を求める
    const b=samp(c,E.I,this.buf[1]);this.body(c,b);const Gi=this.gpos(c,b),to=v3(0,.014,0).sub(Gi),len=to.length();to.divideScalar(len);this.fix={dg:to.clone().multiplyScalar(len-this.L),dq:new Q().setFromUnitVectors(e1,to)};this.sad0=v3(this.dx,0,this.dz)}
  q(a,o,out=new Q()){return out.set(a[o],a[o+1],a[o+2],a[o+3])}
  // 計測データの足の基準姿勢
  rest(c,s){c=c.src||c;const o=c.off;return c['r'+s]||(c['r'+s]=(()=>{const q=this.q(c.D[2],o['qF'+s]),e=new THREE.Euler().setFromQuaternion(q,'YXZ');return{q0:{i:q.clone().invert(),y:new Q().setFromEuler(new THREE.Euler(0,e.y,0,'YXZ'))},t0:this.q(c.D[2],o['qT'+s]).invert()}})())}
  // 胴体と脚
  body(c,a,mod){const o=c.off,J=this.J,P=this.P,L=this.leg,set=(b,par,q)=>{P[b].q.copy(q);P[b].p.copy(J[b]).sub(J[par]).applyQuaternion(P[par].q).add(P[par].p)};
    const w=1,hp=v3(a[o.pel]*L+(this.dx||0),a[o.pel+1]*L*.985+.012,a[o.pel+2]*L+(this.dz||0));if(mod?.y)hp.y+=mod.y;this.q(a,o.qP,P.pelvis.q);P.pelvis.p.copy(J.pelvis).sub(this.mh).applyQuaternion(P.pelvis.q).add(hp);
    const br=mod?.br||0;set('spine','pelvis',this.q(a,o.qS));set('chest','spine',this.q(a,o.qC));P.chest.p.y+=br*.003;set('neck','chest',this.q(a,o.qN).slerp(this.q(a,o.qH,tq),.3));set('head','neck',this.q(a,o.qH));
    for(const s of'LR'){set('clav'+s,'chest',this.q(a,o['qC'+s]));P['clav'+s].p.y+=br*.004;set('uarm'+s,'clav'+s,P['clav'+s].q)
      // 足: 実測の接地と回転、かかと・つま先が地面に潜らないよう補正
      const F=P['foot'+s],{q0,t0}=this.rest(c,s);
      this.q(a,o['qF'+s],F.q).multiply(q0.i).multiply(q0.y);if(s==='L'){const e=new THREE.Euler().setFromQuaternion(F.q,'YXZ');F.q.setFromEuler(e.set(e.x*.45,e.y,e.z*.4))}const T=P['toe'+s];this.q(a,o['qT'+s],T.q).multiply(t0).multiply(q0.y);if(mod?.flat)T.q.copy(F.q);
      F.p.set(a[o['ft'+s]]*L+(this.dx||0),0,a[o['ft'+s]+2]*L*w+(this.dz||0));const ah=J['foot'+s].y;let lo=1e9;for(const[x,z]of[[-.06,0],[.10,.04],[.10,-.04]])lo=Math.min(lo,tv.set(x,-ah,z).applyQuaternion(F.q).y);F.p.y=-lo+(mod?.lift||0)*Math.max(0,1);
      T.p.copy(J['toe'+s]).sub(J['foot'+s]).applyQuaternion(F.q).add(F.p);{const e=new THREE.Euler().setFromQuaternion(T.q,'YXZ');if(T.p.y<J['toe'+s].y+.03)T.q.setFromEuler(e.set(e.x*.3,e.y,e.z*.3))}
      const h=P['thigh'+s];h.p.copy(J['thigh'+s]).sub(this.mh).applyQuaternion(P.pelvis.q).add(hp);const k=v3(a[o['k'+s]],a[o['k'+s]+1],a[o['k'+s]+2]).addScaledVector(v3(1,0,0).applyQuaternion(F.q),.35);this.two(h.p,F.p,this.ll,k,'thigh'+s,'shin'+s,J['thigh'+s],J['shin'+s],J['foot'+s],v3(1,0,0).applyQuaternion(F.q),v3(1,0,0))}}
  gpos(c,a){const o=c.off,m=this.P.uarmL.p.clone().add(this.P.uarmR.p).multiplyScalar(.5),k=this.arm*1.06;return m.add(v3(a[o.g]*k,a[o.g+1]*k,a[o.g+2]*k))}
  // 2本の骨のIK。fw: 目標の前方向、rf: 初期姿勢の前方向(ねじれの基準)
  two(A,B,l,pole,b1,b2,j0,j1,j2,fw,rf){const d=B.clone().sub(A);let r=d.length();const mx=(l[0]+l[1])*.9985;if(r>mx){r=mx}d.normalize();const x=(l[0]**2-l[1]**2+r*r)/(2*r),y=Math.sqrt(Math.max(0,l[0]**2-x*x)),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),E=A.clone().addScaledVector(d,x).addScaledVector(p,y),P=this.P;
    const al=(b,a0,a1,p0,p1,f,r)=>{const u=p1.clone().sub(p0),u0=a1.clone().sub(a0);P[b].p.copy(p0);P[b].q.copy(basis(u,f)).multiply(basis(u0,r).invert())};al(b1,j0,j1,A,E,fw,rf);al(b2,j1,j2,E,B,fw,rf);return E}
  // 位相 → モーションの時刻
  phase(o,out){const pt=this.ct==='putt',c=this.clip,E=EV[pt?'putt':'swing'],a=cl(o.amp??1,.0008,1),[A,B]=[this.buf[2],this.buf[3]],TH=c.off.th;
    if(pt){const k=(.45+2.3*a)*(o.ph==='back'?1:o.u??1),ad=samp(c,E.A,this.buf[4]);let t=E.A;if(o.ph==='back')t=lerp(E.A,E.T,ss(o.u??1)*.999);else if(o.ph==='down')t=E.I-Math.min(E.I-E.T,o.tau*120);else if(o.ph==='thru')t=E.I+Math.min(E.F-E.I,o.t*150);samp(c,t,A);mix(c,ad,A,o.ph==='back'?k*(o.u??1):k,out);if(o.ph!=='back'&&k>1)for(const q of['qN','qH'])for(let i=0;i<4;i++)out[c.off[q]+i]=A[c.off[q]+i];return}
    if(o.ph==='addr'){samp(c,E.A,out);return}const top=c.top*Math.pow(a,.8),tb=a>.97?E.T:inv(c,E.A,E.T,top),td=a>.97?E.D:inv(c,E.D,E.I,top);
    if(o.ph==='back'){samp(c,tb,out);return}
    if(o.ph==='down'){const fr=E.I-o.tau*120,g=(a>.97?td-E.T:22);if(fr>=td)samp(c,fr,out);else{const k=ss((fr-(td-g))/g);samp(c,tb,A);samp(c,td,B);mix(c,A,B,k*k,out)}return}
    const n=o.t*120;if(a>.9){samp(c,E.I+n,out);return}
    const tf=inv(c,E.I,E.F-10,(c.end+2)*Math.pow(a,.62)),D=tf-E.I,x=n/D,q=x<.55?n:D*(1-.45*Math.exp(-(x-.55)/.45));samp(c,E.I+q,out);const h=ss((o.t-1.5)/1);if(h>0){samp(c,E.E,B);A.set(out);mix(c,A,B,h,out)}}
  pose(o){if(!this.f)return;const c=this.clip,P=this.P,J=this.J,a=this.buf[5],pt=this.ct==='putt',T=o.time??this.t,E=EV[pt?'putt':'swing'];
    const br=Math.sin(T*1.7);this.phase(o,a);const cw=o.cele||0,sw=o.sad||0,ew=Math.max(cw,sw);let ec=null,eb=null;const off=c.off;
    if(ew>0){ec=clips[cw>=sw?'joy':'sad'];eb=samp(ec,ec.t0+(o.et||0)*120,this.buf[1]);if(!this._m)this._m=new Float32Array(100);const m=this._m;m.set(a);mix(c,a,eb,ew,m);a.set(m)}
    this.body(c,a,{br,y:0});if(o.crouch)0;
    const th=a[off.th]*Math.PI/180,ro=a[off.ro]*Math.PI/180,lay=a[off.lay];
    // 構え・インパクト付近の補正
    let k=0;if(o.ph==='down')k=1-ss(o.tau/.13);else if(o.ph==='thru')k=1-ss(o.t/.16);if(pt&&o.ph!=='addr'&&o.ph!=='back')k=o.ph==='down'?1-ss(o.tau/.4):1;
    const G=this.gpos(c,a).addScaledVector(this.fix.dg,k);const wag=o.idle&&!pt?ss(Math.sin(T*.9)*3-1.6)*Math.sin(T*5.2)*.10*o.idle:0,tt=th+wag;if(wag)G.z+=wag*.05;
    const d=this.e1.clone().multiplyScalar(Math.cos(tt)).addScaledVector(this.e2,Math.sin(tt)),tan=this.e1.clone().multiplyScalar(Math.sin(tt)).addScaledVector(this.e2,-Math.cos(tt)),n=tan.multiplyScalar(Math.cos(ro)).addScaledVector(this.nn,Math.sin(ro));
    if(k>0){const q=new Q().slerp(this.fix.dq,k);d.applyQuaternion(q);if(!pt)n.applyQuaternion(q)}if(lay>0){d.lerp(FIN.d,lay).normalize();n.lerp(FIN.n,lay)}if(o.up)G.y+=o.up*(o.ph==='addr'?1:k||0);n.addScaledVector(d,-n.dot(d)).normalize();
    // 両手: クラブに固定した握り
    const hq={},hp={};for(const s of'LR'){const H=this.H[s],pn=n.clone().multiplyScalar(s==='L'?-1:1),fp=v3().crossVectors(d,pn).multiplyScalar(H.sg),ax=d.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(fp,-Math.sin(TILT));hq[s]=basis(ax,pn).multiply(H.bi)}
    const grip=(s,G)=>G.clone().addScaledVector(d,s==='L'?-.052:.045).sub(this.H[s].c.clone().applyQuaternion(hq[s]));
    // バックスイングは左腕を伸ばしたまま、手を大きく遠くへ
    if(!pt){const e=a[off.ex]*(1-k)*(1-ew);if(e>.01)for(let i=0;i<3;i++){const v=grip('L',G).sub(P.uarmL.p),l=v.length();G.addScaledVector(v,(this.arm*.982-l)/l*e)}}
    // 腕の届く範囲に収める
    for(let i=0;i<6;i++)for(const s of'LR'){const S=P['uarm'+s].p,W=grip(s,G),v=W.clone().sub(S),l=v.length(),mx=this.arm*.992;if(l>mx)G.addScaledVector(v,-(l-mx)/l*(ew>0||k<.5?.8:.5))}
    for(const s of'LR')hp[s]=grip(s,G);
    if(ew>0){const o2=ec.off;for(const s of'LR'){const S=P['uarm'+s].p,w=v3(eb[o2['u'+s]]+eb[o2['f'+s]],eb[o2['u'+s]+1]+eb[o2['f'+s]+1],eb[o2['u'+s]+2]+eb[o2['f'+s]+2]).multiplyScalar(this.arm).add(S),q=this.q(eb,o2['qH'+s]).multiply(this.H[s].tp);
        if(sw>cw&&s==='R'){const hd=P.head.p.clone().add(v3(.17,.0,.05).applyQuaternion(P.head.q)),dd=w.clone().sub(hd);if(dd.length()<.17)w.copy(hd).addScaledVector(dd.normalize(),.17)}
        if(s==='L'){// 体に当たらない向きへクラブを逃がす
          const H=this.H.L,b=q.clone().multiply(H.bi.clone().invert()),ax=v3(1,0,0).applyQuaternion(b),fv=v3().crossVectors(ax,v3(0,1,0).applyQuaternion(b)).multiplyScalar(H.sg),dd=ax.multiplyScalar(Math.cos(TILT)).addScaledVector(fv,Math.sin(TILT)).normalize(),hi=ss((w.y-.82)/.3)*(cw>=sw?1:0),wd=v3(.25-.05*hi,lerp(-.93,.95,hi),-.32-.45*Math.sin(hi*Math.PI)).normalize();q.premultiply(tq.setFromUnitVectors(dd,wd))}
        hp[s].lerp(w,ew);hq[s].slerp(q,ew)}}
    // クラブは左手に従う
    {const H=this.H.L,f=basis(v3(1,0,0),v3(0,1,0));const b=hq.L.clone().multiply(H.bi.clone().invert()),ax=v3(1,0,0).applyQuaternion(b),pn=v3(0,1,0).applyQuaternion(b),fv=v3().crossVectors(ax,pn).multiplyScalar(H.sg),dd=ax.clone().multiplyScalar(Math.cos(TILT)).addScaledVector(fv,Math.sin(TILT)).normalize(),nn=pn.clone().negate();const y=dd.clone().negate(),z=nn.clone().negate().addScaledVector(y,nn.dot(y)).normalize();
      this.club.quaternion.setFromRotationMatrix(tm.makeBasis(v3().crossVectors(y,z),y,z));this.club.position.copy(H.c).applyQuaternion(hq.L).add(hp.L).addScaledVector(dd,.052);
      if(ew>0){const tip=this.club.position.y-y.y*this.L;if(tip<.03){const s0=Math.asin(cl(-y.y,-1,1)),s1=-Math.asin(cl((.03-this.club.position.y)/this.L*-1,-1,1));const hz=v3(-y.x,0,-y.z).normalize(),nd=hz.multiplyScalar(Math.cos(s1)).setY(-Math.abs(Math.sin(s1)));this.club.quaternion.premultiply(new Q().setFromUnitVectors(y.clone().negate(),nd.normalize()))}}}
    for(const s of'LR'){const S=P['uarm'+s].p.clone(),W=hp[s],u=v3(a[off['u'+s]],a[off['u'+s]+1],a[off['u'+s]+2]),f=v3(a[off['f'+s]],a[off['f'+s]+1],a[off['f'+s]+2]),h=u.clone().add(f).normalize(),pole=u.clone().addScaledVector(h,-u.dot(h));pole.multiplyScalar(4).add(v3(-.12,-.35,(s==='L'?-1:1)*.18));
      const D=W.clone().sub(S),dn=D.clone().normalize(),pp=pole.clone().addScaledVector(dn,-pole.dot(dn)).normalize(),el=v3().crossVectors(pp,dn).multiplyScalar(1);// 肘の軸
      const cl0=P['clav'+s].q,E1=this.two(S,W,this.la,pole,'uarmT'+s,'farm'+s,J['uarm'+s],J['farm'+s],J['hand'+s],el,this.H[s].el);
      // 肩側はねじれを逃がす
      const u0=J['farm'+s].clone().sub(J['uarm'+s]).normalize().applyQuaternion(cl0),u1=E1.clone().sub(S).normalize(),q1=new Q().setFromUnitVectors(u0,u1).multiply(cl0);P['uarm'+s].q.copy(q1).slerp(P['uarmT'+s].q,.35);P['uarm'+s].p.copy(S);const mid=J['uarmT'+s].clone().sub(J['uarm'+s]);P['uarmT'+s].p.copy(mid).applyQuaternion(P['uarmT'+s].q).add(S);
      const F=P['farm'+s],hd=P['hand'+s];hd.p.copy(J['hand'+s]).sub(J['farm'+s]).applyQuaternion(F.q).add(F.p);hd.q.copy(hq[s]);
      // 前腕の回内・回外を手首へ滑らかに配る
      const ax=hd.p.clone().sub(F.p).normalize(),r=hq[s].clone().multiply(F.q.clone().invert()),t=2*Math.atan2(r.x*ax.x+r.y*ax.y+r.z*ax.z,r.w),tw=Math.atan2(Math.sin(t),Math.cos(t));P['farmT'+s].q.setFromAxisAngle(ax,tw*.72).multiply(F.q);P['farmT'+s].p.copy(J['farmT'+s]).sub(J['farm'+s]).applyQuaternion(F.q).add(F.p);F.q.premultiply(tq.setFromAxisAngle(ax,tw*.22));P['uarmT'+s].q.premultiply(tq.setFromAxisAngle(u1,tw*.10))}
    // 顔の向きと視線
    const H=P.head;if(o.faceY!=null&&(ew>0||o.fw)){const fwd=v3(1,0,0).applyQuaternion(H.q),y0=Math.atan2(-fwd.z,fwd.x),want=o.faceY,df=cl(Math.atan2(Math.sin(want-y0),Math.cos(want-y0)),-1.05,1.05)*(ew||o.fw)*(sw>cw?.45:.8);tq.setFromAxisAngle(v3(0,1,0),df);H.q.premultiply(tq);P.neck.q.premultiply(tq.setFromAxisAngle(v3(0,1,0),df*.5));}
    if(o.headY){tq.setFromAxisAngle(v3(0,1,0),o.headY);H.q.premultiply(tq);P.neck.q.premultiply(tq.setFromAxisAngle(v3(0,1,0),o.headY*.5))}
    for(const s of'LR'){const e=P['eye'+s];e.p.copy(J['eye'+s]).sub(J.head).applyQuaternion(H.q).add(H.p);e.q.copy(H.q);if(this.gaze){const g=this.w.worldToLocal(this.gaze.clone()).sub(e.p).applyQuaternion(H.q.clone().invert()).normalize(),y=cl(Math.atan2(-g.z,g.x),-.42,.42),z=cl(Math.asin(cl(g.y,-1,1)),-.36,.25);this.gy=lerp(this.gy||0,y,.25);this.gz=lerp(this.gz||0,z,.25);e.q.multiply(tq.setFromEuler(new THREE.Euler(0,this.gy,this.gz,'YZX')))}}
    this.head.position.copy(H.p);this.head.quaternion.copy(H.q);
    if(P.skirtF)for(const[b,m]of[['skirtF',.62],['skirtB',.5]]){const t=P.thighL.q.clone().slerp(P.thighR.q,.5);P[b].q.copy(P.pelvis.q).slerp(t,m);P[b].p.copy(J[b]).sub(J.pelvis).applyQuaternion(P.pelvis.q).add(P.pelvis.p)}
    this.swayHair(o.dt||0);for(const b in P){const m=this.f.bones[b];m.position.copy(P[b].p);m.quaternion.copy(P[b].q)}}
  // ポニーテール: 重力と慣性で揺れる鎖
  swayHair(dt){const P=this.P,J=this.J,H=P.head,B=['pony1','pony2','pony3'];if(!P.pony1)return;const rest=B.map((b,i)=>(i<2?J[B[i+1]].clone().sub(J[b]):J.pony3.clone().sub(J.pony2)));const root=J.pony1.clone().sub(J.head).applyQuaternion(H.q).add(H.p);
    if(!this.pony||dt<=0){let p=root.clone();this.pony=rest.map((r,i)=>{p=p.clone().add(v3(0,-r.length(),0).lerp(r.clone().applyQuaternion(H.q),.35).setLength(r.length()));return{p,v:v3()}})}
    const n=Math.max(1,Math.ceil(dt/.012)),h=Math.min(dt,.06)/n;for(let s=0;s<n;s++){let a=root;this.pony.forEach((o,i)=>{const L=rest[i].length(),old=o.p.clone();if(h>0){o.v.y-=9*h;const tgt=a.clone().add(rest[i].clone().applyQuaternion(H.q));o.v.addScaledVector(tgt.sub(o.p),(i?14:30)*h);o.v.multiplyScalar(Math.exp(-3.2*h));o.p.addScaledVector(o.v,h)}
        o.p.sub(a).setLength(L).add(a);for(const[b,y,r]of[['chest',.12,.135],['neck',.03,.10],['head',.1,.185]]){const c=P[b].p.clone().add(v3(b==='head'?-.02:0,y,0).applyQuaternion(P[b].q)),dd=o.p.clone().sub(c),l=dd.length();if(l<r)o.p.copy(c).addScaledVector(dd,r/l)}o.p.sub(a).setLength(L).add(a);if(h>0)o.v.copy(o.p).sub(old).divideScalar(h).clampLength(0,6);a=o.p})}
    let a=root;B.forEach((b,i)=>{const u=this.pony[i].p.clone().sub(a).normalize(),r=rest[i].clone().normalize().applyQuaternion(H.q);P[b].p.copy(a);P[b].q.setFromUnitVectors(r,u).multiply(H.q);a=this.pony[i].p})}
  face(m){this.mood=m||''}
  update(dt,st){if(!this.f)return;this.t+=dt;const m=this.happy?'happy':this.mood,W={smile:m==='happy'?.7:m===''?.25:0,laugh:m==='happy'?.5:0,sad:m==='sad'?1:0,focus:m==='focus'?1:0,wow:m==='wow'?1:0,up:0};let bl=0;const b=this.t%3.9;if(b<.16)bl=Math.sin(b/.16*Math.PI);if(this.t%11.7<.42&&this.t%11.7>.26)bl=Math.sin((this.t%11.7-.26)/.16*Math.PI);if(m==='happy')bl=Math.max(bl*.6,.12);W.blinkL=W.blinkR=bl;
    for(const k in W){const f=k[0]==='b'?1:1-Math.exp(-dt*11),v=this.ex[k]=(this.ex[k]||0)+(W[k]-(this.ex[k]||0))*(dt<=0?1:f);this.f.morph(k,v)}this.pose({...st,dt})}
  headWorld(o){this.w.updateWorldMatrix(true,false);return this.w.worldToLocal?o.copy(this.head.position).add(v3(0,.09,0)).applyMatrix4(this.w.matrixWorld):o}
}
