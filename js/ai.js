// CPU プレイヤー: 自分で弾道を試算して狙いを決め、腕前に応じた誤差で本物のゲージを打つ
import {S} from './course.js';
import {CLUBS,simulate} from './physics.js';
export const LV=[{n:'ビギナー',d:'狙いも距離もばらつく',pw:.05,t:.045,pd:.085,pa:.011,wind:.35,deep:0},{n:'ツアープロ',d:'風を読み、手堅くまとめる',pw:.045,t:.043,pd:.095,pa:.0115,wind:.7,deep:3},{n:'レジェンド',d:'ミスが少なく、ピンを狙う',pw:.012,t:.012,pd:.024,pa:.0024,wind:1,deep:6}];
// 性格: risk=危険の嫌い方, putt/iron=得意(小さいほど正確), pow=強振を使う
export const STYLE=[{risk:1,putt:1,iron:1,pow:.25},{risk:1.5,putt:.9,iron:.8,pow:0},{risk:1.2,putt:.65,iron:1,pow:0,spin:1},{risk:.45,putt:1.25,iron:1.15,pow:1}];
export const TALK=[
 {hi:'よろしく! いい勝負にしよう。',good:['よし、もらった!','今の、完璧じゃない?'],bad:['あちゃー、やっちゃった。','うわ、力んだ!'],ogood:['うまい! 負けてられないな。','ナイスショット!'],obad:['ドンマイ、まだまだこれから。','お、チャンスかも。'],win:'このホール、いただき!',lose:'くそー、次は取り返す!',fin:'ありがとう、最高に楽しかった!',flose:'完敗だよ。もう一回やろう!'},
 {hi:'狙ったところへ、きっちり運びますね。',good:['計算どおりです。','うん、いい感じ。'],bad:['あれ、風を読み違えたかな。','もう、悔しい!'],ogood:['すごい、きれいな球!','やりますね。'],obad:['ここは落ち着いていきましょう。','まだ分かりませんよ。'],win:'やった、ひとつリードです。',lose:'お見事です。次は譲りません。',fin:'勝てました! またお願いします。',flose:'負けました。気持ちのいい試合でした。'},
 {hi:'若いのには、まだ負けんよ。',good:['ほっほ、年季が違うわい。','どうじゃ、この寄せ。'],bad:['むう、手が滑ったか。','いかんいかん。'],ogood:['ほう、やるのう。','いい腕じゃ。'],obad:['焦りは禁物じゃぞ。','ゴルフは我慢じゃ。'],win:'小技の差じゃな。',lose:'ふむ、今のは一本取られた。',fin:'まだまだ現役じゃよ。',flose:'参った。次は茶でも飲みながらやろう。'},
 {hi:'全部振り切るから、ついてきて!',good:['気持ちいいー!','飛んだ飛んだ!'],bad:['えー、うそでしょ!','攻めた結果だから、いいの!'],ogood:['やるじゃん!','今の、しびれた!'],obad:['もっと思いきり振っちゃえ!','あらら。'],win:'攻めた者勝ち!',lose:'次はもっと飛ばす!',fin:'勝ったー! 最高!',flose:'うー、悔しい! 再戦ね!'}];
const gauss=()=>{let u=0;for(let i=0;i<6;i++)u+=Math.random();return(u-3)/.7071};
// 残り打数の見積もり
function exp(h,x,d,mode,from){const L=Math.hypot(x-h.pin[0],d-h.pin[1]);if(mode==='in')return 0;const far=q=>q<30?2.15+q*.012:2.4+q/170;if(mode==='water')return 1.35+far(Math.min(from,L+25));
  const s=h.surface(x,d);if(s===S.WATER)return 1.35+far(Math.min(from,L+25));if(s===S.OB)return 1.1+far(from);if(s===S.GREEN)return 1+1.2*(1-Math.exp(-L/5.2));if(s===S.COLLAR&&L<18)return 1.25+1.15*(1-Math.exp(-L/5.5));
  return far(L)+({[S.SEMI]:.06,[S.ROUGH]:.2,[S.DEEP]:.5,[S.BUNKER]:L<50?.42:.75,[S.PATH]:.2}[s]||0)}
// c: {h,ball,wind,lv,ch,aim,club,rangeI,carry,lo,range,big}
export function*think(c){const{h,ball}=c,L=LV[c.lv],Y=STYLE[c.ch],dx=h.pin[0]-ball.x,dd=h.pin[1]-ball.d,d=Math.hypot(dx,dd),A=Math.atan2(dx,dd);
  if(c.club===12){let b=null,bc=1e9;for(let k=-20;k<=20;k++){for(const e of[.5,.7,.85,1,1.15,1.35,1.6]){const t=d*e+.35,q=simulate(h,ball,{club:12,dir:A+k*.014,dist:t,seed:1},[0,0],false,25),v=q.mode==='in'?Math.abs(k)*.012+Math.abs(t-d-.4)*.3-5:Math.hypot(q.x-h.pin[0],q.d-h.pin[1]);if(v<bc){bc=v;b=[k,t]}}yield}
    const lg=Math.min(1,d/6);return{club:12,aim:A+b[0]*.014*(c.lv?1:.75)+gauss()*L.pa*Y.putt,dist:Math.max(.1,b[1]*(1+gauss()*L.pd*Y.putt*(.5+lg*.7))),p:gauss()*L.t*.5}}
  const wind=c.wind.map(v=>v*L.wind),C=[],reach=c.carry(c.lo)/1.09361;const clubs=[];for(let k=c.lo;k<12;k++){const m=c.carry(k)/1.09361;if(m>d*.93&&m<d*1.9+25||k===c.club)clubs.push(k)}clubs.sort((a,b)=>c.carry(a)-c.carry(b));const use=clubs.filter(k=>c.carry(k)/1.09361>d*.93).slice(0,3);if(!use.includes(c.club))use.push(c.club);if(use.length<2&&c.club<11)use.push(c.club+1);
  const bases=d>reach+15?[c.aim,A]:[A];const run=(k,a,p,sp=0,w=wind)=>simulate(h,ball,{club:k,dir:a,power:p*c.carry(k)/CLUBS[k].c,sp,seed:5},w,true,25);
  for(const k of use)for(const a of bases)for(let o=-3;o<=3;o++){const m=c.carry(k)/1.09361;for(const p of m>d*1.02?[1,.94,.87,.8,.72,.62,.5,.4].filter(q=>m*q>d*.82&&m*q<d*1.14||m*q<34&&d<34):[1,.88]){const q=run(k,a+o*.04,p);C.push({club:k,aim:a+o*.04,p,sp:0,v:exp(h,q.x,q.d,q.mode,d)+(1-p)*.08});yield}}
  if(!C.length)return{club:c.club,aim:c.aim,pw:.9,p:0,sp:0};C.sort((a,b)=>a.v-b.v);
  // 上位の候補は、ずれた場合も試して危険度を量る
  const top=[];for(const q of C){if(top.length>=5)break;if(!top.some(t=>t.club===q.club&&Math.abs(t.aim-q.aim)<.03&&Math.abs(t.p-q.p)<.05))top.push(q)}
  if(L.deep)for(const q of top){let s=q.v*2,n=2;for(let i=0;i<L.deep;i++){const r=run(q.club,q.aim+(i%2?1:-1)*(.02+.02*(i>>1)),Math.max(.1,q.p*(1+(i%3-1)*.05)));const v=exp(h,r.x,r.d,r.mode,d);s+=q.v+(v-q.v)*Y.risk;n++;yield}q.v=s/n}
  top.sort((a,b)=>a.v-b.v);const b={...top[0]};
  // 細かい追い込み
  if(c.lv){for(const[o,e]of[[.018,0],[-.018,0],[0,.03],[0,-.03],[.018,.03],[-.018,-.03]]){const p=Math.min(1,b.p+e),q=run(b.club,b.aim+o,p),v=exp(h,q.x,q.d,q.mode,d);if(v<(b.f??exp0(b)))Object.assign(b,{f:v,na:b.aim+o,np:p});yield}if(b.na!==undefined){b.aim=b.na;b.p=b.np}}
  function exp0(q){const r=run(q.club,q.aim,q.p);return exp(h,r.x,r.d,r.mode,d)}
  let sp=0;if(Y.spin&&b.club>=7&&d<130){const q=run(b.club,b.aim,b.p,-.6);if(exp(h,q.x,q.d,q.mode,d)<exp0(b))sp=-.6}
  const slip=Math.random()<[.09,.04,.006][c.lv]?(Math.random()<.5?-1:1)*(.08+Math.random()*.06):0,far=b.club<3?1:Y.iron;
  return{club:b.club,aim:b.aim,pw:Math.max(.08,Math.min(1,b.p*(1+gauss()*L.pw*far))),p:Math.max(-.149,Math.min(.2,gauss()*L.t*far+slip)),sp,big:!!c.big&&b.club<2&&b.p>.97&&Math.random()<Y.pow}}
