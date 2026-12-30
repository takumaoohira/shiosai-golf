// ボールの飛球・バウンド・転がり。座標は {x,y,d}(d=前方)。
import {S,rng} from './course.js';
const g=9.81,r=.02135,M=.0459,KA=.5*1.2*Math.PI*r*r/M,RPM=Math.PI/30;
export const CUP=.068;
export const CLUBS=[
 {n:'1W',f:'ドライバー',c:240,a:13,s:2600,t:'wood'},{n:'3W',f:'スプーン',c:220,a:14.5,s:3300,t:'wood'},{n:'5W',f:'クリーク',c:203,a:17,s:4000,t:'wood'},
 {n:'4I',f:'4番アイアン',c:187,a:17.5,s:4600,t:'iron'},{n:'5I',f:'5番アイアン',c:174,a:19.5,s:5200,t:'iron'},{n:'6I',f:'6番アイアン',c:161,a:21.5,s:5900,t:'iron'},{n:'7I',f:'7番アイアン',c:148,a:24,s:6700,t:'iron'},
 {n:'8I',f:'8番アイアン',c:134,a:27.5,s:7500,t:'iron'},{n:'9I',f:'9番アイアン',c:120,a:31.5,s:8200,t:'iron'},{n:'PW',f:'ピッチング',c:104,a:36,s:8800,t:'iron'},{n:'AW',f:'アプローチ',c:84,a:42,s:9000,t:'iron'},{n:'SW',f:'サンド',c:62,a:50,s:9000,t:'iron'},
 {n:'PT',f:'パター',c:0,a:0,s:0,t:'putt'}];
const accel=(vx,vy,vd,wx,wy,wd,wind,h,out)=>{const k=Math.min(1.25,Math.pow(Math.max(h,.5)/10,.2)),ux=vx-wind[0]*k,ud=vd-wind[1]*k,v=Math.hypot(ux,vy,ud)+1e-6,w=Math.hypot(wx,wy,wd),sp=w*r/v;
  const cd=.225+.18*Math.min(sp,.6),cl=Math.min(.3,sp/(.55+1.9*sp)*.62);const kd=KA*v*cd;out[0]=-kd*ux;out[1]=-g-kd*vy;out[2]=-kd*ud;
  if(w>1){const kl=KA*v*cl/w;out[0]+=kl*(wy*ud-wd*vy);out[1]+=kl*(wd*ux-wx*ud);out[2]+=kl*(wx*vy-wy*ux)}};
function carryFlat(v,a,s){let x=0,y=0,vx=v*Math.cos(a),vy=v*Math.sin(a),w=s*RPM,o=[0,0,0],dt=1/120;for(let i=0;i<2400;i++){accel(0,vy,vx,-w,0,0,[0,0],10,o);vy+=o[1]*dt;vx+=o[2]*dt;y+=vy*dt;x+=vx*dt;w*=1-.04*dt;if(y<0&&vy<0)break}return x}
const tab=CLUBS.map(c=>c.c?Array.from({length:14},(_,i)=>{const m=c.c*.9144*(i/10);if(!i)return 0;let a=1,b=95;for(let k=0;k<17;k++){const v=(a+b)/2;carryFlat(v,c.a*Math.PI/180,c.s*(.55+.45*i/10))<m?a=v:b=v}return(a+b)/2}):null);
export function clubSpeed(ci,p){p=Math.max(.02,Math.min(1.29,p))*10;const i=Math.floor(p),f=p-i;return tab[ci][i]*(1-f)+tab[ci][i+1]*f}
// 表面パラメータ: 反発, 摩擦, 転がり抵抗, 飛距離率, ばらつき
export const LIE=[ {e:.38,mu:.42,rr:.11,k:1,v:0},{e:.36,mu:.42,rr:.125,k:1,v:.01},{e:.28,mu:.5,rr:.22,k:.94,v:.025},{e:.2,mu:.6,rr:.42,k:.84,v:.05},{e:.13,mu:.7,rr:.75,k:.66,v:.09},{e:.05,mu:.9,rr:1.3,k:.78,v:.07},{e:.32,mu:.4,rr:.058,k:1,v:0},{e:.33,mu:.42,rr:.1,k:1,v:.01},{e:0,mu:1,rr:2,k:1,v:0},{e:.2,mu:.6,rr:.5,k:.7,v:.05},{e:.62,mu:.22,rr:.05,k:.84,v:.05} ];
export const PUTT_RR=LIE[S.GREEN].rr;
export const puttSpeed=m=>Math.sqrt(2*PUTT_RR*g*m);
const CAN={firA:[.52,.17,.45],firB:[.55,.2,.42],jaca:[.62,.5,.36],oakA:[.6,.46,.38],oakB:[.66,.55,.33],small:[.68,.38,.3],matsu:[.58,.42,.36]},HT={firA:18.8,firB:14,jaca:19.3,oakA:5,oakB:3.4,small:4.5,matsu:8.4};
export const TREE_H=HT;

export class Ball{
  constructor(hole){this.h=hole;this.x=0;this.d=0;this.y=0;this.v=[0,0,0];this.w=[0,0,0];this.mode='rest';this.wind=[0,0];this.R=Math.random;this.flag=true;this.ev=[]}
  place(x,d){this.x=x;this.d=d;this.y=this.h.height(x,d)+r;this.mode='rest';this.v=[0,0,0];this.w=[0,0,0]}
  // dir: ラジアン(0=前方,+右) / side: 曲がり(-1..1,+右) / sp: 縦の打点(-1=バックスピン,1=トップ)
  hit(o){const c=CLUBS[o.club];this.R=rng(o.seed||1);this.t=0;this.lt=0;this.bounces=0;this.lip=0;this.peak=this.y;this.sx=this.x;this.sd=this.d;this.leaf=0;
    if(c.t==='putt'){const v=puttSpeed(o.dist);this.v=[Math.sin(o.dir)*v,0,Math.cos(o.dir)*v];this.w=this.rollW();this.mode='roll';this.putt=true;return}
    this.putt=false;const v=o.v??clubSpeed(o.club,o.power)*(1-.03*Math.abs(o.sp||0));let a=(c.a+(o.loft||0)-(o.sp||0)*4)*Math.PI/180;a=Math.max(.06,a);
    const hv=v*Math.cos(a);this.v=[Math.sin(o.dir)*hv,v*Math.sin(a),Math.cos(o.dir)*hv];
    const bs=c.s*(.55+.45*Math.min(1,o.power))*(1-(o.sp||0)*(o.sp<0?.45:.75))*(o.spinK??1)*RPM,tl=(o.side||0)*.42;
    // 進行方向 f に対するバックスピン軸 = (-cos, 0, sin)。傾けるとサイドスピンになる
    const cx=Math.cos(o.dir),sx=Math.sin(o.dir);this.w=[-cx*bs*Math.cos(tl),bs*Math.sin(tl),sx*bs*Math.cos(tl)];
    this.y+=.02;this.mode='fly'}
  rollW(){return[this.v[2]/r,0,-this.v[0]/r]}
  speed(){return Math.hypot(...this.v)}
  step(dt){if(this.mode==='rest'||this.mode==='in'||this.mode==='water')return;this.t+=dt;this.mode==='fly'?this.fly(dt):this.roll(dt)}
  fly(dt){const H=this.h,v=this.v,w=this.w,o=this._a||(this._a=[0,0,0]),gy=H.height(this.x,this.d);
    accel(v[0],v[1],v[2],w[0],w[1],w[2],this.wind,this.y-gy,o);v[0]+=o[0]*dt;v[1]+=o[1]*dt;v[2]+=o[2]*dt;const px=this.x,pd=this.d,py=this.y;
    this.x+=v[0]*dt;this.y+=v[1]*dt;this.d+=v[2]*dt;const k=1-.04*dt;w[0]*=k;w[1]*=k;w[2]*=k;if(this.y>this.peak)this.peak=this.y;
    this.tree(dt);this.pinHit(px,pd,py);
    const hy=H.height(this.x,this.d);
    if(this.y-r<=hy){const s=H.surface(this.x,this.d);
      if(s===S.WATER||this.waterY()>hy){const wy=this.waterY();if(this.y<=wy+.02){this.ev.push(['splash',this.speed()]);this.mode='water';this.y=wy;return}}
      else this.bounce(hy,s)}
    else if(H.sdAt(3,this.x,this.d)<0||this.out()){const wy=this.waterY();if(wy>-1e8&&this.y<=wy){this.ev.push(['splash',this.speed()]);this.mode='water';this.y=wy}}
    if(this.t>40)this.mode='rest'}
  out(){const H=this.h;return this.x<H.x0||this.x>H.x1||this.d<H.d0||this.d>H.d1}
  waterY(){const[q,w]=this.h.waterF(this.x,this.d);return w&&q<0?w.lvl:-1e9}
  bounce(hy,s){const H=this.h,L=LIE[s],v=this.v,w=this.w;const e0=H.grad(this.x,this.d);const nl=Math.hypot(e0[0],1,e0[1]),n=[-e0[0]/nl,1/nl,-e0[1]/nl];this.y=hy+r;
    let vn=v[0]*n[0]+v[1]*n[1]+v[2]*n[2];if(vn>0)return;
    // Penner の着弾モデル: 芝がへこみ、接触面が進行方向と逆へ傾く
    if(s!==S.TEE&&-vn>1.5){const tx=v[0]-vn*n[0],ty=v[1]-vn*n[1],tz=v[2]-vn*n[2],tl=Math.hypot(tx,ty,tz)+1e-9,ph=Math.atan2(-vn,tl),q=Math.min(.3,.27*Math.hypot(tl,vn)/18.6*ph/.775*(s===S.GREEN||s===S.COLLAR?1:.85)),c=Math.cos(q),sn=Math.sin(q);
      n[0]=n[0]*c-tx/tl*sn;n[1]=n[1]*c-ty/tl*sn;n[2]=n[2]*c-tz/tl*sn;vn=v[0]*n[0]+v[1]*n[1]+v[2]*n[2]}
    const first=this.bounces++===0;if(first){this.lx=this.x;this.ld=this.d;this.ls=s}
    this.ev.push(['bounce',-vn,s]);
    const dc=Math.hypot(this.x-H.pin[0],this.d-H.pin[1]);if(dc<CUP*.85&&this.speed()<14){this.mode='in';this.ev.push(['cup']);return}
    if(s===S.BUNKER&&-vn>2.5){v[0]*=.18;v[1]=0;v[2]*=.18;w[0]=w[1]=w[2]=0;this.mode='roll';return}
    const e=L.e*(1-.32*Math.min(1,-vn/25));
    // 接触点速度 u = vt + w×(-r n)
    const cx=-r*(w[1]*n[2]-w[2]*n[1]),cy=-r*(w[2]*n[0]-w[0]*n[2]),cz=-r*(w[0]*n[1]-w[1]*n[0]);
    const ux=v[0]-vn*n[0]+cx,uy=v[1]-vn*n[1]+cy,uz=v[2]-vn*n[2]+cz,ul=Math.hypot(ux,uy,uz)+1e-9,J=Math.min(L.mu*(1+e)*-vn,ul*(s===S.BUNKER?.3:.415)),jx=-J*ux/ul,jy=-J*uy/ul,jz=-J*uz/ul;
    v[0]+=jx-(1+e)*vn*n[0];v[1]+=jy-(1+e)*vn*n[1];v[2]+=jz-(1+e)*vn*n[2];
    const f=2.5/r;w[0]-=f*(n[1]*jz-n[2]*jy);w[1]-=f*(n[2]*jx-n[0]*jz);w[2]-=f*(n[0]*jy-n[1]*jx);
    // 芝への食い込みで水平速度も失う
    const loss=1-Math.min(.6,(s===S.GREEN?.2:.2+L.rr*.7)*Math.min(1,-vn/9));v[0]*=loss;v[2]*=loss;
    const vo=-e*vn;if(vo<.45){this.mode='roll';const d=v[0]*n[0]+v[1]*n[1]+v[2]*n[2];v[0]-=d*n[0];v[1]-=d*n[1];v[2]-=d*n[2]}}
  roll(dt){const H=this.h,v=this.v,w=this.w,s=H.surface(this.x,this.d);
    if(s===S.WATER){const wy=this.waterY();v[0]*=1-.8*dt;v[2]*=1-.8*dt;if(H.height(this.x,this.d)<wy-.05||this.out()){this.ev.push(['splash',1.5]);this.mode='water';this.y=Math.max(wy,-3);return}}
    const G=H.grad(this.x,this.d),L=LIE[s],sp=Math.hypot(v[0],v[2]);let ax=-g*G[0]*.92,ad=-g*G[1]*.92;const sl=Math.hypot(ax,ad);
    const ux=v[0]-r*w[2]*-1,ud=v[2]-r*w[0];const ul=Math.hypot(ux,ud);
    if(ul>.06){const m=Math.min(L.mu*.55*g,ul/dt*2/7);ax-=m*ux/ul;ad-=m*ud/ul;const q=2.5/r*m*dt/ul;w[2]-=q*ux;w[0]+=q*ud}else{w[0]=v[2]/r;w[2]=-v[0]/r}
    const slow=this.putt?(sp<1?1+.12*(1-sp):1):1+Math.min(1.6,sp*(s===S.GREEN?.09:.26)),rr=L.rr*g*slow;
    if(sp<.05&&sl<rr*1.02||this.t>70){if(ul<.3||this.t>70){this.mode='rest';this.v=[0,0,0];this.ev.push(['stop']);return}}
    if(sp>1e-5){const q=Math.min(rr,sp/dt);ax-=q*v[0]/sp;ad-=q*v[2]/sp}
    v[0]+=ax*dt;v[2]+=ad*dt;const px=this.x,pd=this.d;this.x+=v[0]*dt;this.d+=v[2]*dt;
    const hy=H.height(this.x,this.d)+r,vy=G[0]*v[0]+G[1]*v[2];
    if(!this.putt&&sp>4&&(v[1]-g*dt)-vy>.55){this.y+=Math.max(0,v[1]*dt);this.mode='fly';if(this.y<hy)this.y=hy+.002;return}
    v[1]=vy;this.y=hy;this.tree(dt,1);this.cup(px,pd,sp)}
  cup(px,pd,sp){const c=this.h.pin,dx=this.x-px,dd=this.d-pd,l=dx*dx+dd*dd+1e-12;let t=((c[0]-px)*dx+(c[1]-pd)*dd)/l;t=t<0?0:t>1?1:t;const q=Math.hypot(px+dx*t-c[0],pd+dd*t-c[1]);
    if(q>=CUP)return;const vm=(this.flag&&!this.putt?3.4:2.15)*Math.sqrt(1-(q/CUP)**2*.86);
    if(sp<vm){this.mode='in';this.x=c[0];this.d=c[1];this.v=[0,0,0];this.ev.push(['cup'])}
    else if(!this.lip||this.t-this.lip>.3){this.lip=this.t;const sd=Math.sign((c[0]-px)*dd-(c[1]-pd)*dx)||1,a=sd*(q/CUP)*.7*Math.min(1,vm/sp+.25),cs=Math.cos(a),sn=Math.sin(a),v=this.v,x=v[0];const k=.78;v[0]=(x*cs+v[2]*sn)*k;v[2]=(-x*sn+v[2]*cs)*k;this.w=this.rollW();this.ev.push(['lip'])}}
  pinHit(px,pd,py){if(!this.flag)return;const c=this.h.pin,hy=this.h.pinY;if(this.y-hy>2.2||this.y<hy)return;const dx=this.x-px,dd=this.d-pd,l=dx*dx+dd*dd+1e-9;let t=((c[0]-px)*dx+(c[1]-pd)*dd)/l;if(t<0||t>1)return;const q=Math.hypot(px+dx*t-c[0],pd+dd*t-c[1]);
    if(q<.035){this.x=px;this.d=pd;this.y=py;const v=this.v;v[0]*=-.16+this.R()*.1;v[2]*=-.16+this.R()*.1;v[1]*=.4;this.w=[0,0,0];this.ev.push(['pin'])}}
  tree(dt,low){for(const t of this.h.near(this.x,this.d)){const c=CAN[t.k];if(!c)continue;const H=HT[t.k]*t.s,y=this.y-t.y;if(y>H)continue;const dx=this.x-t.x,dd=this.d-t.d,q=Math.hypot(dx,dd),tr=(t.k[0]==='f'?.013:t.k==='jaca'?.02:.035)*H*(y>H*.35?.6:1);
      if(q<tr+r&&y<H*.75){const nx=dx/(q+1e-6),nd=dd/(q+1e-6),v=this.v,vn=v[0]*nx+v[2]*nd;if(vn<0){const s=this.speed();v[0]-=1.45*vn*nx;v[2]-=1.45*vn*nd;for(let i=0;i<3;i++){v[i]*=.6}v[0]+=(this.R()-.5)*s*.12;v[2]+=(this.R()-.5)*s*.12;this.x=t.x+nx*(tr+r+.01);this.d=t.d+nd*(tr+r+.01);this.w=[0,0,0];this.ev.push(['wood',s])}}
      else if(!low&&this.t>.12){const e=(q/(c[1]*H))**2+((y-c[0]*H)/(c[2]*H))**2;if(e<1){const s=this.speed();if(this.R()<s*dt*(t.k[0]==='f'?.16:.11)){const k=.45+this.R()*.4,v=this.v;v[0]=v[0]*k+(this.R()-.5)*s*.18;v[1]=v[1]*k+(this.R()-.5)*s*.12;v[2]=v[2]*k+(this.R()-.5)*s*.18;for(let i=0;i<3;i++)this.w[i]*=.4;this.ev.push(['leaves',s])}}}}}
}
export const DT=1/240;
export function simulate(hole,from,shot,wind,flag=true,max=60){const b=new Ball(hole);b.place(from.x,from.d);b.wind=wind||[0,0];b.flag=flag;b.hit(shot);for(let i=0;i<max*240&&(b.mode==='fly'||b.mode==='roll');i++)b.step(DT);return b}
