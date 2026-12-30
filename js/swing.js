// スイングの設計図: 主要な局面の姿勢を角度で決め、体格ごとの骨格に合わせて連続した動きにする
// 向き: +x が球の方向、-z が目標方向。回転は + が目標と反対(バックスイング)側、単位は度
import * as THREE from 'three';
const V=THREE.Vector3,Q=THREE.Quaternion,R=Math.PI/180,Y=new V(0,1,0),X=new V(1,0,0),Z=new V(0,0,1),ax=(v,d)=>new Q().setFromAxisAngle(v,d*R),cl=(x,a,b)=>x<a?a:x>b?b:x;
const tilt=(b,g,t)=>new Q().setFromUnitVectors(Y,new V(Math.tan(b*R),1,Math.tan(g*R)).normalize()).multiply(ax(Y,-t));
export const EVS={swing:{A:100,T:205,D:211,I:253,F:322,E:512},putt:{A:98,T:181,D:181,I:243,F:330,E:500}};
//        t   胸:回 前傾 横  腰:回 前傾 横  腰x  腰z   左脚 右脚  手:高 横  左腕 頭:下 向 傾  右足:向 踵  シャフト 面  巻き
const K=['t','ct','cb','cs','pt','pb','ps','px','pz','eL','eR','al','ps2','la','hp','hy','hr','fy','fh','th','ro','lay'];
const W=[
 [60,0,37,7,0,23,2,-0.11,.03,.982,.982,57,-11,.985,47,0,4,8,0,0,0,0],
 [100,0,37,7,0,23,2,-0.11,.03,.982,.982,57,-11,.985,47,0,4,8,0,0,0,0],
 [116,13,37,7,4,23,2,-0.11,.04,.980,.982,57,-8,.985,47,0,4,8,0,20,4,0],
 [131,36,37,6,13,23,2,-0.11,.05,.975,.984,59,-1,.985,47,1,4,8,0,62,22,0],
 [142,54,37,5,23,23,2,-0.1,.06,.968,.986,61,8,.985,47,3,5,8,0,102,40,0],
 [155,71,37,4,33,22,2,-0.1,.06,.960,.988,73,21,.985,47,5,6,8,0,148,62,0],
 [170,84,37,3,41,21,2,-0.09,.06,.952,.990,83,34,.980,47,8,7,8,0,192,78,0],
 [186,93,37,2,46,20,2,-0.09,.05,.946,.991,97,46,.975,47,10,8,8,0,228,88,0],
 [205,98,37,2,47,20,2,-0.09,.03,0.962,0.993,103,54,.972,47,11,8,8,0,256,92,0],
 [213,95,38,2,38,21,2,-0.09,-.03,0.955,0.97,101,55,.972,48,10,8,8,0,260,92,0],
 [223,78,39,5,18,23,1,-0.1,-.09,0.957,0.951,90,52,.975,49,7,9,8,2,243,90,0],
 [233,50,39,10,-5,23,0,-0.09,-.13,0.967,0.944,75,43,.980,49,4,11,7,6,200,80,0],
 [241,22,37,15,-21,20,0,-.10,-.16,0.98,0.947,60,28,.985,49,2,13,5,12,140,60,0],
 [247,-2,35,19,-32,17,1,-.09,-.18,0.99,0.954,53,13,.985,49,1,15,2,18,78,36,0],
 [253,-24,32,22,-42,13,2,-.08,-.19,.996,.940,-1,-1,-1,49,0,16,-2,25,0,0,0],
 [258,-42,29,24,-50,11,3,-.07,-.20,.998,.945,54,-6,.985,47,-4,17,-6,31,-58,-30,0],
 [263,-57,26,24,-57,9,3,-.06,-.21,.998,.95,66,-12,.975,38,-12,17,-11,37,-102,-54,0],
 [270,-73,21,21,-66,7,2,-.05,-.22,.998,.95,86,-14,.930,28,-28,14,-20,46,-146,-76,0],
 [279,-88,15,16,-75,5,1,-.04,-0.23,.998,.95,110,-20,0.86,20,-50,9,-32,56,-186,-90,.06],
 [291,-103,9,9,-84,4,0,-.03,-0.26,.998,.955,130,-28,0.78,11,-73,4,-46,66,-222,-96,.36],
 [306,-114,5,3,-91,3,0,-.03,-0.285,.998,.96,139,-35,0.74,5,-88,0,-56,74,-246,-96,.82],
 [322,-119,3,0,-95,3,0,-.03,-0.295,.998,.96,141,-38,0.73,2,-95,0,-60,78,-254,-96,1],
 [392,-117,3,0,-94,3,0,-.03,-0.295,.998,.96,140,-38,0.73,2,-95,0,-60,78,-254,-96,1],
 [425,-106,4,0,-90,3,0,-.03,-0.285,.998,.96,118,-26,0.74,3,-93,0,-58,74,-222,-92,.5],
 [462,-92,5,0,-84,3,0,-.03,-0.27,.996,.96,92,-12,0.76,4,-92,0,-54,68,-176,-80,.08],
 [512,-84,5,0,-80,3,0,-.03,-0.27,.994,.96,74,-4,0.77,5,-92,0,-52,66,-150,-72,0]];
// アイアン: 球に近く立ち、前傾がやや深い。回転は少し抑えて、コンパクトなトップと早い体重移動
const iron=W.map(r=>{const q=[...r],t=q[0],k=n=>K.indexOf(n),lt=t<=253;q[k('cb')]*=1.07;q[k('ct')]*=t<=213?.95:1;if(lt)q[k('cs')]=q[k('cs')]*.8-1.5;if(t<=131)q[k('ps2')]+=3;if(t>=170&&t<=233)q[k('th')]*=.945;if(t<=247)q[k('pz')]-=.03;if(t>=150&&t<=225)q[k('al')]-=4;if(q[k('al')]>0&&(t<=142||t>=241&&t<263))q[k('al')]-=4;return q});
const putt=(()=>{const a=[0,42,1,0,28,0,-.13,-.02,.975,.975,46,-5,.90,52,0,0,4,0,0,0,0],mk=(t,ct,cs,ps2,th)=>{const r=[t,...a];r[1]=ct;r[3]=cs;r[12]=ps2;r[19]=th;return r};
  return[mk(60,0,1,-5,0),mk(98,0,1,-5,0),mk(140,5,.2,-4,6),mk(181,9,-.6,-3,11),mk(212,5,.2,-4,6),mk(243,0,1,-5,0),mk(285,-7,2.2,-6,-8),mk(330,-11,3,-7,-13),mk(505,-11,3,-7,-13)]})();
const ST={wood:{r:W,w:.335,lead:.04,yL:-24,yR:8,imp:[.012,.02,-.055]},iron:{r:iron,w:.265,lead:-.035,yL:-18,yR:5,imp:[.012,.012,-.055]},putt:{r:putt,w:.235,lead:.0,yL:-4,yR:2,imp:[0,0,0]}};
export const setup=t=>ST[t];
export const FIN={d:new V(.70,-.40,.59).normalize(),n:new V(-.35,.35,.87).normalize()};
export function makeClip(G,t,base,pchip){const S=ST[t],J=G.J,L=G.leg,arm=G.arm,o=base.off,E=EVS[t==='putt'?'putt':'swing'],T=S.r.map(r=>r[0]),n=460,t0=60,D=[],c={D:[],n,st:1,t0,off:o,qs:base.qs,C:base.C,src:base};
  const curve=(rows)=>K.slice(1).map((_,i)=>pchip(T,rows.map(r=>r[i+1])));let rows=S.r.map(r=>[...r]);
  const kid=(b,par,P,q)=>{const p=J[b].clone().sub(J[par]).applyQuaternion(P[par].q).add(P[par].p);P[b]={p,q}};
  const frame=(v)=>{const a=new Float32Array(base.C),k={};K.slice(1).forEach((n,i)=>k[n]=v[i]);const P={},put=(n,q)=>q.toArray(a,o[n]),pv=(n,p)=>p.toArray(a,o[n]);
    const qp=tilt(k.pb,k.ps,k.pt),qc=tilt(k.cb,k.cs,k.ct),qs=qp.clone().slerp(qc,.5),qh=ax(Y,-k.hy).multiply(ax(X,k.hr)).multiply(ax(Z,-k.hp)),qn=qc.clone().slerp(qh,.5);
    // 足: 右足は母指球を軸に、かかとが上がりながら目標へ回る
    const foot=(s,yaw,heel,y0)=>{const sg=s==='L'?-1:1,F=J['foot'+s],To=J['toe'+s],tv=new V(To.x-F.x,-F.y,0),A0=new V(0,0,sg*S.w*L),pv0=A0.clone().add(tv.clone().applyQuaternion(ax(Y,-y0))),q=ax(Y,-yaw).multiply(ax(Z,-heel));if(heel>0)pv0.z-=.17*L*cl(heel/80,0,1);const p=pv0.sub(tv.clone().applyQuaternion(q));let lo=1e9;for(const[x,z]of[[-.06,0],[.10,.04],[.10,-.04]])lo=Math.min(lo,new V(x,-F.y,z).applyQuaternion(q).y);p.y=-lo;return{p,q,t:ax(Y,-yaw).multiply(ax(Z,-Math.max(0,heel-42)*.8))}};
    const fL=foot('L',S.yL,0,S.yL),fR=foot('R',k.fy+(S.yR-8),k.fh,S.yR);
    // 腰の高さは、両脚の伸び具合から逆算する
    const h0=new V(k.px*L,0,k.pz*L),hy=(s,f,e)=>{const H=J['thigh'+s].clone().sub(G.mh).applyQuaternion(qp).add(h0),dx=H.x-f.p.x,dz=H.z-f.p.z;return Math.sqrt(Math.max(.01,(e*L)**2-dx*dx-dz*dz))+f.p.y-H.y};
    h0.y=Math.min(hy('L',fL,k.eL),hy('R',fR,k.eR));
    pv('pel',new V(h0.x/L,(h0.y-.012)/(L*.985),h0.z/L));put('qP',qp);put('qS',qs);put('qC',qc);put('qN',qn);put('qH',qh);
    P.pelvis={p:J.pelvis.clone().sub(G.mh).applyQuaternion(qp).add(h0),q:qp};kid('spine','pelvis',P,qs);kid('chest','spine',P,qc);
    for(const[s,f]of[['L',fL],['R',fR]]){{const{q0,t0:r}=G.rest(base,s),y=q0.y.clone().invert();put('qF'+s,f.q.clone().multiply(y).multiply(q0.i.clone().invert()));put('qT'+s,f.t.clone().multiply(y).multiply(r.clone().invert()))}pv('ft'+s,new V(f.p.x/L,f.p.y/L,f.p.z/L));const fw=X.clone().applyQuaternion(qp).setY(0).normalize(),kn=X.clone().applyQuaternion(ax(Y,-(s==='L'?S.yL:k.fy))).multiplyScalar(s==='L'?.75:.9).add(fw.multiplyScalar(.6));if(s==='R'&&k.fh>0)kn.z-=.5*cl(k.fh/40,0,1);if(s==='L'&&k.pt>0)kn.z+=.42*k.pt/47;pv('k'+s,kn.normalize())}
    // 肩甲帯
    const x=cl(k.ps2/34,-1,1),up=cl((k.al-60)/50,0,1.5),cv={L:ax(Y,-(4+13*Math.max(0,x))).multiply(ax(X,9*up)),R:ax(Y,4+4*Math.max(0,-x)-8*Math.max(0,x)).multiply(ax(X,-9*up))};
    for(const s of'LR'){const q=qc.clone().multiply(cv[s]);put('qC'+s,q);kid('clav'+s,'chest',P,q);kid('uarm'+s,'clav'+s,P,q)}
    const SL=P.uarmL.p,SR=P.uarmR.p,mid=SL.clone().add(SR).multiplyScalar(.5);return{a,k,P,qc,SL,SR,mid,pv}};
  const hand=(F,al,ps,la)=>{const u=new V(Math.sin(al*R)*Math.cos(ps*R),-Math.cos(al*R),Math.sin(al*R)*Math.sin(ps*R)).applyQuaternion(F.qc),w=F.SL.clone().sub(F.mid),b=u.dot(w),r=la*arm*1.045,s=b+Math.sqrt(Math.max(.0004,b*b-w.lengthSq()+r*r));return F.mid.clone().addScaledVector(u,s)};
  // インパクトの手の位置は、構えの位置から目標側へ押し込んだ点
  const iA=rows.find(r=>r[0]===E.A),iI=rows.find(r=>r[0]===E.I),FA=frame(iA.slice(1)),GA=hand(FA,FA.k.al,FA.k.ps2,FA.k.la),FI=frame(iI.slice(1)),GI=GA.clone().add(new V(...S.imp));
  if(t!=='putt'){const w=GI.clone().sub(FI.mid).applyQuaternion(FI.qc.clone().invert()),l=w.length();iI[K.indexOf('al')]=Math.acos(-w.y/l)/R;iI[K.indexOf('ps2')]=Math.atan2(w.z,w.x)/R;iI[K.indexOf('la')]=GI.distanceTo(FI.SL)/arm/1.045}
  const f=curve(rows);
  const fr=[],hs=[];for(let i=0;i<n;i++){const F=frame(f.map(g=>g(t0+i)));fr.push(F);hs.push(hand(F,F.k.al,F.k.ps2,F.k.la))}
  // インパクトの前後は、手が減速せず目標へ抜ける一本の弧でつなぐ
  if(t!=='putt'){const a=236-t0,b=E.I-t0,c2=270-t0,A=hs[a].clone(),B=GI,C=hs[c2].clone(),va=hs[a].clone().sub(hs[a-1]),vc=hs[c2+1].clone().sub(hs[c2]),vb=C.clone().sub(A).divideScalar(c2-a);vb.y=.0035;const seg=(i0,i1,p,q,u,v)=>{const h=i1-i0;for(let i=i0;i<=i1;i++){const s=(i-i0)/h,s2=s*s,s3=s2*s;hs[i]=p.clone().multiplyScalar(2*s3-3*s2+1).addScaledVector(u,h*(s3-2*s2+s)).addScaledVector(q,3*s2-2*s3).addScaledVector(v,h*(s3-s2))}};seg(a,b,A,B,va,vb);seg(b,c2,B,C,vb,vc)}
  for(let i=0;i<n;i++){const{a,k,P,qc,SL,SR,mid,pv}=fr[i],H=hs[i];pv('g',H.clone().sub(mid).divideScalar(arm*1.06));
    for(const s of'LR'){const h=H.clone().sub(P['uarm'+s].p).normalize(),e=new V(0,-1,0).add(new V(-.35,0,s==='L'?-.25:.25).applyQuaternion(qc));if(s==='R'&&k.pt>0&&k.al>70)e.add(new V(0,-.8,0));e.addScaledVector(h,-e.dot(h)).normalize();pv('u'+s,h.clone().addScaledVector(e,.5).normalize());pv('f'+s,h.clone().addScaledVector(e,-.5).normalize())}
    a[o.th]=k.th;a[o.ro]=k.ro;a[o.lay]=k.lay;{const u=t0+i;a[o.ex]=t==='putt'?0:cl((u-100)/34,0,1)*cl((238-u)/18,0,1)}c.D.push(a)}
  const th=i=>c.D[Math.round((i-t0))][o.th];c.top=th(E.T);c.end=th(E.F);return c}
