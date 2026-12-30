// ギア: 性能表と、質感 (色・ざらつき・金属感・凹凸を同時に描く塗り) 。名前とロゴはすべて架空
import * as THREE from 'three';
export const CLUBSETS=[
 {id:'nc',n:'ネオクラシック NC-1',tag:'NC-1',d:'操作しやすい洋ナシ型。くせがなく、打ったとおりに飛ぶ。',pow:1,imp:1,spin:1,rough:1,putt:1},
 {id:'cx',n:'カーボンフェース CX10',tag:'CX10',d:'赤いカーボンの軽いフェースで初速を稼ぐ。芯は狭め。',pow:1.05,imp:.85,spin:.88,rough:1,putt:1},
 {id:'tx',n:'トライアクス V',tag:'TRIAX V',d:'三軸カーボンの低スピン設計。前へ強く転がる。',pow:1.03,imp:1.05,spin:.78,rough:1,putt:1},
 {id:'gm',n:'ギガモーメント MAX',tag:'G-MAX',d:'大きく曲がりにくいヘッド。ラフからも抜けがいい。',pow:.975,imp:1.35,spin:.95,rough:.72,putt:1.1},
 {id:'mb',n:'匠鍛 マッスルバック',tag:'TAKUMI',d:'軟鉄を鍛えた一枚もの。球を止める上級者向け。',pow:.98,imp:.85,spin:1.35,rough:1.1,putt:1},
 {id:'kn',n:'金彩 五ツ星',tag:'KINSAI',d:'金をあしらった軽い高級モデル。振りやすいが、ラフは苦手。',pow:1.02,imp:1.15,spin:1,rough:1.3,putt:1}];
export const BALLS=[
 {id:'tv',n:'ツアー V',d:'白いウレタンカバーの標準球。どの場面でも平均点。',pow:1,imp:1,spin:1,wind:1,putt:1},
 {id:'tl',n:'トリプルライン X',d:'3本線で狙いを合わせやすい。パットの芯が広がる。',pow:.985,imp:1,spin:1.05,wind:1,putt:1.3},
 {id:'xs',n:'スカーレット XS',d:'やわらかいカバーで強く止まる。飛びは控えめ。',pow:.97,imp:1,spin:1.3,wind:1,putt:1},
 {id:'px',n:'ピクセル P5',d:'5層構造の強い弾道。風に流されにくい。',pow:.99,imp:1,spin:.9,wind:.62,putt:1},
 {id:'dv',n:'ディバイド マット',d:'つや消しの2色球。回転が見えて、芯をとらえやすい。',pow:.975,imp:1.2,spin:1,wind:1,putt:1.1},
 {id:'pl',n:'パール ディスタンス',d:'反発の強い硬めの芯。よく飛び、よく転がる。',pow:1.045,imp:1,spin:.72,wind:1,putt:.92}];
export const okKit=k=>[Math.min(5,Math.max(0,k?.[0]|0)),Math.min(5,Math.max(0,k?.[1]|0))];
export const kitStat=(c,k)=>{const G=CLUBSETS[k[0]],B=BALLS[k[1]];return{pow:c.pow*G.pow*B.pow,imp:c.imp*G.imp*B.imp,spin:c.spin*G.spin*B.spin,gs:G.spin*B.spin,rough:G.rough,wind:B.wind,putt:c.imp*G.putt*B.putt}};

// ---- 塗り: 色 / ざらつき+金属感 / 高さ の3枚へ同時に描く ----
class Ink{
  constructor(w,h){this.w=w;this.h=h;this.x=[0,1,2].map(()=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')})}
  set(c,r=.4,m=0,h=.5){const v=[c,`rgb(0,${r*255|0},${m*255|0})`,`rgb(${h*255|0},${h*255|0},${h*255|0})`];this.x.forEach((x,i)=>{x.fillStyle=x.strokeStyle=v[i]});return this}
  each(f){this.x.forEach(x=>{x.save();f(x);x.restore()});return this}
  all(){return this.each(x=>x.fillRect(0,0,this.w,this.h))}
  rect(x,y,w,h){return this.each(c=>c.fillRect(x,y,w,h))}
  path(P,close=1){return this.each(c=>{c.beginPath();P.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));if(close){c.closePath();c.fill()}})}
  line(P,w=2){return this.each(c=>{c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();P.forEach((p,i)=>i?c.lineTo(...p):c.moveTo(...p));c.stroke()})}
  disc(x,y,r){return this.each(c=>{c.beginPath();c.arc(x,y,r,0,7);c.fill()})}
  ring(x,y,r,w,a=0,b=6.2832){return this.each(c=>{c.lineWidth=w;c.beginPath();c.arc(x,y,r,a,b);c.stroke()})}
  text(t,x,y,s,o={}){return this.each(c=>{c.translate(x,y);c.rotate(o.rot||0);c.transform(1,0,o.skew||0,1,0,0);c.font=`${o.w||700} ${s}px ${o.f||'"Barlow Condensed",sans-serif'}`;c.textAlign=o.al||'center';c.textBaseline='middle';try{c.letterSpacing=(o.ls||0)+'px'}catch(e){}c.fillText(t,0,0)})}
  // 六角穴つきのウェイト
  screw(x,y,r,col='#c9ced3'){this.set('#0b0c0e',.7,.2,.2).disc(x,y,r*1.16);this.set(col,.24,1,.62).disc(x,y,r);this.set('#8d9297',.3,1,.5).ring(x,y,r*.82,r*.07);this.set('#17181a',.6,.4,.12).disc(x,y,r*.4);this.set(col,.3,1,.4).ring(x,y,r*.4,r*.05);return this}
  // 織り: twill 綾織り / tri 三軸 / forged 鍛造チップ / satin ヘアライン
  weave(k,c1,c2,s=9){const{w,h}=this,R=rnd(7);
    if(k==='twill')for(let j=0;j<h/s;j++)for(let i=0;i<w/s;i++){const a=(i+j)%4<2;this.set(a?c1:c2,a?.3:.46,.45,a?.56:.46);this.x.forEach(x=>x.fillRect(i*s,j*s,s-.6,s-.6))}
    else if(k==='tri'){this.set(c2,.42,.4,.44).all();for(let q=0;q<3;q++){const a=q*Math.PI/3+.52,L=w+h;for(let i=-L/s/2;i<L/s/2;i+=2){this.set(q===1?c1:mixc(c1,c2,.35+.25*q),.26+.08*q,.5,.5+.05*q).each(x=>{x.globalAlpha=q?.62:.95;x.translate(w/2,h/2);x.rotate(a);x.fillRect(-L,i*s*1.25,L*2,s*.95)})}}}
    else if(k==='forged'){this.set(c2,.4,.4,.5).all();for(let i=0;i<1500;i++){const x=R()*w,y=R()*h,a=R()*3.14,l=s*(1.5+R()*3.5),b=s*(.5+R()*1.1),t=R();this.set(mixc(c1,c2,t),.2+.3*t,.5,.42+.16*R()).each(c=>{c.globalAlpha=.75;c.translate(x,y);c.rotate(a);c.fillRect(-l/2,-b/2,l,b)})}}
    else{this.set(mixc(c1,c2,.5),.3,1,.5).all();for(let i=0;i<h*1.3;i++){const y=R()*h,t=R();this.set(mixc(c1,c2,t),.24+.14*t,1,.5).each(x=>{x.globalAlpha=.32;x.fillRect(0,y,w,.6+R()*.9)})}}
    return this}
  // 縁へ向けて色を重ねる
  fade(x0,y0,x1,y1,c0,c1){const c=this.x[0],g=c.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,c0);g.addColorStop(1,c1);c.fillStyle=g;c.fillRect(0,0,this.w,this.h);return this}
  mat(o={}){const T=this.x.map((x,i)=>{const t=new THREE.CanvasTexture(x.canvas);if(!i)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;if(o.wrap)t.wrapS=THREE.RepeatWrapping;return t}),{wrap,bump=1,...p}=o;return new THREE.MeshPhysicalMaterial({color:'#fff',map:T[0],roughnessMap:T[1],metalnessMap:T[1],bumpMap:T[2],bumpScale:bump,roughness:1,metalness:1,...p})}}
const rnd=s=>()=>{s=s*16807%2147483647;return s/2147483647},hx=c=>{const n=parseInt(c.slice(1),16);return[n>>16,n>>8&255,n&255]};
const mixc=(a,b,t)=>{a=hx(a);b=hx(b);return'#'+a.map((v,i)=>Math.round(v+(b[i]-v)*t).toString(16).padStart(2,'0')).join('')};
const memo={},M=(k,f)=>memo[k]||(memo[k]=f());
const JP='"Zen Antique","Zen Kaku Gothic New",serif',mono=(c,r,m,o={})=>new THREE.MeshPhysicalMaterial({color:c,roughness:r,metalness:m,...o});

// 見た目の設計値
export const LOOK={
 nc:{base:'#0b0d11',cc:1,cr:.04,body:['#0c0e12',.12,.3],accent:'#c8ccd2',shaft:['#1b1d22','#c9ced4'],grip:['#24262a','#d6d9dc'],iron:'cavity',metal:['#dfe3e6','#aab0b6'],putt:'blade',pm:['#d4d8db','#a3a9ae'],shape:[.0585,.0315,.056,.039]},
 cx:{base:'#121316',cc:1,cr:.05,body:['#15171a',.2,.4],accent:'#e02a26',shaft:['#17181b','#e02a26'],grip:['#1d1e20','#e02a26'],iron:'hollow',metal:['#c3c8cd','#8b9298'],putt:'wing',pm:['#26292d','#15171a'],shape:[.061,.030,.062,.043]},
 tx:{base:'#0d1b3d',cc:1,cr:.05,body:['#0d1526',.16,.5],accent:'#35a8ff',shaft:['#0f2a66','#d6e6f5'],grip:['#14213d','#35a8ff'],iron:'hollow',metal:['#cfd6de','#8d99a8'],putt:'moon',pm:['#1c3e86','#0f2450'],shape:[.060,.0295,.061,.0425]},
 gm:{base:'#1b1d1f',cc:.15,cr:.5,body:['#1c1e20',.5,.35],accent:'#19c2ad',shaft:['#222427','#19c2ad'],grip:['#17181a','#19c2ad'],iron:'deep',metal:['#6d7378','#4b5055'],putt:'moon',pm:['#2b2e31','#1a1c1e'],shape:[.0635,.0315,.0665,.0465]},
 mb:{base:'#10151f',cc:1,cr:.06,body:['#141a26',.18,.4],accent:'#c77b4a',shaft:['#dfe3e6','#1c3f7c'],grip:['#1a1c20','#c77b4a'],iron:'blade',metal:['#d8dcdf','#b4babf'],putt:'blade',pm:['#b8743f','#8a5229'],shape:[.0565,.031,.054,.0375]},
 kn:{base:'#2a0c12',cc:1,cr:.03,body:['#c79a3e',.2,1],accent:'#e6bf62',shaft:['#5e1420','#e6bf62'],grip:['#3a1218','#e6bf62'],iron:'cavity',metal:['#e9cd86','#c29a45'],putt:'wing',pm:['#e3c06a','#b98d38'],shape:[.0605,.031,.060,.0415]}};
// ---- ドライバー ---- 座標(px)は x: -.07→.07, z: -.01→.12 を canvas に対応させる
const DW=.14,DH=.13;
export const topUV=(x,y,z)=>[(x+.07)/DW,1-(z+.01)/DH],soleUV=(x,y,z)=>[1-(x+.07)/DW,1-(z+.01)/DH],faceUV=(x,y)=>[1-(x+.06)/.12,(y+.006)/.066];
const woodInk=(q)=>{const I=new Ink(q,Math.round(q*DH/DW)),k=q/DW;I.X=x=>(x+.07)*k;I.Z=z=>(z+.01)*k;I.S=v=>v*k;return I};
export const crownMat=(id,q)=>M('cr'+id+q,()=>{const L=LOOK[id],I=woodInk(q),{X,Z,S}=I,A=L.accent,w=I.w,s=q/110;
  const rim=(c,z0=.012)=>I.set(c,.2,.3,.5).rect(0,0,w,Z(z0));
  if(id==='nc'){I.set(L.base,.1,.25).all();const c=I.x[0],g=c.createRadialGradient(X(.004),Z(.04),0,X(.004),Z(.045),S(.06));g.addColorStop(0,'#23272f');g.addColorStop(1,'#07080a');c.fillStyle=g;c.fillRect(0,0,w,I.h);const R=rnd(3);for(let i=0;i<2600;i++){I.set(['#5a6478','#3b4352','#8a93a6'][i%3],.15,.9);I.x.slice(0,2).forEach(x=>{x.globalAlpha=.45;x.fillRect(R()*w,R()*I.h,1.1,1.1);x.globalAlpha=1})}
    I.set(A,.2,1,.6).path([[X(.004)-S(.004),Z(.0135)],[X(.004),Z(.009)],[X(.004)+S(.004),Z(.0135)],[X(.004)+S(.0032),Z(.0145)],[X(.004),Z(.0106)],[X(.004)-S(.0032),Z(.0145)]])}
  else if(id==='cx'){I.weave('twill','#34373d','#17191c',s);I.fade(0,Z(.012),0,Z(.1),'rgba(0,0,0,.1)','rgba(0,0,0,.55)');I.set('#d9dcdf',.35,.1,.6).each(x=>{x.beginPath();x.moveTo(0,0);x.lineTo(w,0);x.lineTo(w,Z(.016));x.quadraticCurveTo(X(.004),Z(.0225),0,Z(.016));x.fill()});I.set(A,.3,.2,.62).each(x=>{x.lineWidth=S(.0011);x.beginPath();x.moveTo(0,Z(.0168));x.quadraticCurveTo(X(.004),Z(.0233),w,Z(.0168));x.stroke()});I.set('#15171a',.3,.2).line([[X(.004),Z(.013)],[X(.004),Z(.0175)]],S(.0011))}
  else if(id==='tx'){I.weave('tri','#2d63c9','#0a1a42',s*1.2);I.fade(0,Z(.01),0,Z(.105),'rgba(4,8,22,.05)','rgba(4,8,22,.78)');I.set('#0a1020',.15,.4,.6).each(x=>{x.beginPath();x.moveTo(0,0);x.lineTo(w,0);x.lineTo(w,Z(.02));x.lineTo(X(.004),Z(.0125));x.lineTo(0,Z(.02));x.fill()});I.set(A,.2,.7,.62).line([[0,Z(.0208)],[X(.004),Z(.0133)],[w,Z(.0208)]],S(.0009))}
  else if(id==='gm'){I.set(L.base,.56,.2).all();const R=rnd(5);for(let i=0;i<9000;i++){I.set(i%2?'#26292c':'#141618',.62,.2,.4+.2*R());I.x.forEach(x=>x.fillRect(R()*w,R()*I.h,1,1))}
    for(let i=0;i<6;i++){const z=.024+i*.0075,b=.034-i*.0022;I.set('#101213',.35,.3,.68).each(x=>{x.lineWidth=S(.0021);x.lineCap='round';for(const e of[-1,1]){x.beginPath();x.moveTo(X(.004+e*.016),Z(z));x.lineTo(X(.004+e*b),Z(z+.009));x.stroke()}})}
    I.set(A,.4,.1,.6);for(const x of[-.012,0,.012])I.disc(X(.004+x),Z(.0125+Math.abs(x)*.1),S(x?.0011:.0015))}
  else if(id==='mb'){I.set(L.base,.1,.4).all();const c=I.x[0],g=c.createLinearGradient(0,0,w,I.h);g.addColorStop(0,'#2f5290');g.addColorStop(.5,'#1a3263');g.addColorStop(1,'#274580');c.fillStyle=g;c.fillRect(0,0,w,I.h);I.set(A,.22,1,.6).each(x=>{x.lineWidth=S(.0007);for(const r of[.0045,.0032]){x.beginPath();x.moveTo(X(.004-r),Z(.015));x.lineTo(X(.004),Z(.015-r));x.lineTo(X(.004+r),Z(.015));x.stroke()}})}
  else{I.weave('forged','#7c1d2b','#22080d',s);I.fade(0,0,0,I.h,'rgba(60,8,16,.25)','rgba(18,2,6,.62)');const R=rnd(11);for(let i=0;i<900;i++){const a=R()*6.28,r=S(.022+.04*Math.pow(R(),.5)),x=X(.004)+Math.cos(a)*r,y=Z(.044)+Math.sin(a)*r;I.set(['#f3d68a','#d9ac48','#b98c30'][i%3],.22,1,.58).each(c=>{c.globalAlpha=.75;c.translate(x,y);c.rotate(R()*3);const q=S(.0002+.0007*R()*R());c.fillRect(-q,-q,q*2,q*1.5)})}
    I.set(A,.16,1,.64);I.each(x=>{x.lineWidth=S(.0013);x.beginPath();x.moveTo(0,Z(.013));x.quadraticCurveTo(X(.004),Z(.019),w,Z(.013));x.stroke()});I.set(A,.16,1,.64).path([[X(.004),Z(.0095)],[X(.0062),Z(.0125)],[X(.004),Z(.0155)],[X(.0018),Z(.0125)]])}
  return I.mat({clearcoat:L.cc,clearcoatRoughness:L.cr,bump:id==='gm'?2.2:.7})});
export const soleMat=(id,q)=>M('so'+id+q,()=>{const L=LOOK[id],I=woodInk(q),{Z,S}=I,X=x=>I.w-(x+.07)*q/DW,A=L.accent,w=I.w,s=q/110,c0=X(.004),tag=CLUBSETS.find(c=>c.id===id).tag;
  I.set(...L.body).all();const plate=(col,r,m,z0,z1,a,b)=>I.set(col,r,m,.62).path([[c0-S(a),Z(z0)],[c0+S(a),Z(z0)],[c0+S(b),Z(z1)],[c0-S(b),Z(z1)]]);
  if(id==='nc'){I.weave('satin','#8f959c','#6b7178');I.set('#0c0e12',.14,.3,.5).each(x=>{x.beginPath();x.ellipse(c0,Z(.052),S(.036),S(.034),0,0,7);x.fill()});I.set('#c8ccd2',.2,1,.66).each(x=>{x.lineWidth=S(.0007);x.beginPath();x.ellipse(c0,Z(.052),S(.036),S(.034),0,0,7);x.stroke()});I.set('#e9ebee',.3,.6,.66).text('NC-1',c0,Z(.046),S(.017),{w:700,ls:S(.0008)});I.set('#9aa1a9',.3,.6,.6).text('NEO CLASSIC  FORGED TITANIUM',c0,Z(.06),S(.0036),{ls:S(.0005)});I.screw(c0,Z(.078),S(.0062)).screw(X(-.028),Z(.02),S(.0034)).screw(X(.036),Z(.02),S(.0034))}
  else if(id==='cx'){I.weave('twill','#3a3d43','#15171a',s);plate('#1b1d20',.35,.5,-.01,.02,.07,.07);I.set(A,.3,.3,.66).path([[c0-S(.05),Z(.024)],[c0+S(.05),Z(.024)],[c0+S(.044),Z(.0275)],[c0-S(.044),Z(.0275)]]);I.set('#f4f5f6',.35,0,.66).text('CX',c0-S(.006),Z(.047),S(.03),{w:700,skew:-.18});I.set(A,.35,.1,.66).text('10',c0+S(.018),Z(.0505),S(.018),{w:700,skew:-.18});I.set('#b9bec4',.4,.1,.6).text('CARBON FACE  60 LAYERS',c0,Z(.0655),S(.0036),{ls:S(.0006)});plate('#22252a',.3,.8,.074,.09,.022,.014);I.screw(c0,Z(.0825),S(.0064),'#e02a26');I.screw(X(-.03),Z(.012),S(.0032))}
  else if(id==='tx'){I.weave('tri','#28549f','#0a1431',s*1.2);I.set('#0b1224',.2,.6,.62).path([[c0-S(.06),Z(-.01)],[c0+S(.06),Z(-.01)],[c0+S(.05),Z(.022)],[c0,Z(.034)],[c0-S(.05),Z(.022)]]);I.set(A,.2,.6,.68).line([[c0-S(.05),Z(.0225)],[c0,Z(.0345)],[c0+S(.05),Z(.0225)]],S(.0012));I.set('#eef5fb',.3,.3,.66).text('TRIAX',c0,Z(.016),S(.013),{w:700,skew:-.15,ls:S(.0012)});I.set('#eef5fb',.2,.9,.68).line([[c0-S(.014),Z(.044)],[c0,Z(.066)],[c0+S(.014),Z(.044)]],S(.0045));I.set(A,.2,.9,.66).line([[c0-S(.0075),Z(.044)],[c0,Z(.056)],[c0+S(.0075),Z(.044)]],S(.002));I.set('#8fb4d8',.4,.2,.6).text('LOW SPIN 3-AXIS CARBON',c0,Z(.0745),S(.0034),{ls:S(.0006)});I.screw(c0,Z(.087),S(.0058),'#5fb4ff').screw(X(.036),Z(.03),S(.0036)).screw(X(-.028),Z(.03),S(.0036))}
  else if(id==='gm'){for(let i=0;i<4;i++)I.set('#2b2f32',.42,.4,.6).ring(c0,Z(.05),S(.018+i*.008),S(.0009));I.set('#0f1011',.4,.4,.66).path([[c0-S(.03),Z(.03)],[c0+S(.03),Z(.03)],[c0+S(.024),Z(.064)],[c0-S(.024),Z(.064)]]);I.set(A,.4,.2,.68).text('G-MAX',c0,Z(.043),S(.016),{w:700,ls:S(.0008)});I.set('#cfd4d7',.5,.1,.62).text('MOI 10,000',c0,Z(.0555),S(.0056),{ls:S(.0008)});I.set(A,.35,.3,.6).each(x=>{x.beginPath();x.ellipse(c0,Z(.093),S(.021),S(.0105),0,0,7);x.fill()});I.set('#101112',.4,.6,.66).each(x=>{x.beginPath();x.ellipse(c0,Z(.093),S(.018),S(.0085),0,0,7);x.fill()});I.screw(c0,Z(.093),S(.0062),'#b9bfc4');for(const e of[-1,1])I.set('#d7dbde',.5,.1,.6).text(e<0?'DRAW':'FADE',c0+e*S(.0128),Z(.093),S(.0026))}
  else if(id==='mb'){I.weave('satin','#c0c6cb','#8a9197');I.set('#121a2b',.2,.4,.45).path([[c0-S(.052),Z(.018)],[c0+S(.052),Z(.018)],[c0+S(.028),Z(.078)],[c0-S(.028),Z(.078)]]);I.set(A,.22,1,.66).line([[c0-S(.052),Z(.018)],[c0+S(.052),Z(.018)],[c0+S(.028),Z(.078)],[c0-S(.028),Z(.078)],[c0-S(.052),Z(.018)]],S(.0009));I.set('#e8ebee',.25,.9,.66).text('匠',c0,Z(.04),S(.021),{f:JP,w:400});I.set(A,.22,1,.64).text('TAKUMI TITANIUM',c0,Z(.0575),S(.0046),{ls:S(.0009)});I.set('#aeb5bb',.3,.8,.6).text('HAND POLISHED  460',c0,Z(.066),S(.0032),{ls:S(.0006)});I.screw(c0,Z(.086),S(.0055),'#c77b4a')}
  else{I.weave('satin','#e8c878','#a97c2c');I.set('#4a0f1a',.12,.3,.5).each(x=>{x.beginPath();x.ellipse(c0,Z(.05),S(.038),S(.03),0,0,7);x.fill()});for(const r of[1,.94])I.set('#f0d288',.14,1,.7).each(x=>{x.lineWidth=S(.0007);x.beginPath();x.ellipse(c0,Z(.05),S(.038*r),S(.03*r),0,0,7);x.stroke()});I.set('#f3d995',.16,1,.72).text('金彩',c0,Z(.043),S(.018),{f:JP,w:400,ls:S(.001)});for(let i=0;i<5;i++)star(I,c0+(i-2)*S(.0082),Z(.0605),S(.0034));I.set('#5d3d0c',.3,.7,.35).text('KINSAI  24K FINISH',c0,Z(.0885),S(.0036),{ls:S(.0008)});I.screw(X(-.03),Z(.02),S(.0034),'#f0d288').screw(X(.038),Z(.02),S(.0034),'#f0d288')}
  return I.mat({clearcoat:L.cc*.8,clearcoatRoughness:.08+L.cr,bump:1.6})});
const star=(I,x,y,r)=>{const P=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.42:r;P.push([x+Math.cos(a)*q,y+Math.sin(a)*q])}I.set('#f6e0a0',.14,1,.75).path(P)};
export const wfaceMat=(id,q)=>M('wf'+id+q,()=>{const L=LOOK[id],W=q,H=Math.round(q*.55),I=new Ink(W,H),k=W/.12,X=x=>W-(x+.06)*k,Y=y=>H-(y+.006)*k,S=v=>v*k,A=L.accent,cx=X(.004),cy=Y(.0245);
  if(id==='cx'){I.weave('twill','#d8332e','#8d1512',q/90);I.fade(0,0,0,H,'rgba(255,120,90,.10)','rgba(40,0,0,.35)')}else if(id==='kn')I.weave('satin','#ecd08a','#b88d3c');else if(id==='gm')I.weave('satin','#5b6166','#3b4044');else I.weave('satin','#bfc5ca','#888f96');
  const lc=id==='cx'?'#f2f2f0':id==='kn'?'#4a0f1a':id==='gm'?'#c9ced1':'#23272c';
  for(let i=0;i<9;i++){const y=.008+i*.0042,b=.036-Math.pow(Math.abs(i-4)/4,2)*.009;for(const e of[-1,1])I.set(lc,.5,.2,.26).line([[cx+e*S(.0125),Y(y)],[cx+e*S(b),Y(y)]],S(id==='cx'?.0005:.0007))}
  I.set(lc,.5,.2,.3);if(id==='tx')I.line([[cx-S(.009),Y(.032)],[cx,Y(.017)],[cx+S(.009),Y(.032)]],S(.0009));else if(id==='gm')I.ring(cx,cy,S(.0085),S(.0008)).disc(cx,cy,S(.0012));else if(id==='mb')I.line([[cx,Y(.034)],[cx+S(.009),cy],[cx,Y(.015)],[cx-S(.009),cy],[cx,Y(.034)]],S(.0008));else I.each(x=>{x.lineWidth=S(.0008);x.strokeRect(cx-S(.0085),cy-S(.0085),S(.017),S(.017))});
  if(id==='cx')I.set('#fff',.5,0,.5).text('60X',X(.036),Y(.037),S(.005),{skew:-.15});
  return I.mat({clearcoat:id==='cx'?.8:0,clearcoatRoughness:.25,bump:1.4})});
export const bodyMat=id=>M('bd'+id,()=>mono(LOOK[id].body[0],LOOK[id].body[1],LOOK[id].body[2],{clearcoat:LOOK[id].cc,clearcoatRoughness:LOOK[id].cr}));
// ---- アイアン ---- x: -.045→.055, y: -.005→.065
export const ifaceUV=(x,y)=>[1-(x+.045)/.1,(y+.005)/.07],ibackUV=(x,y)=>[(x+.045)/.1,(y+.005)/.07];
const ironInk=q=>{const I=new Ink(q,Math.round(q*.7));I.k=q/.1;I.Y=y=>I.h-(y+.005)*I.k;I.S=v=>v*I.k;return I};
export const ironMetal=id=>M('im'+id,()=>{const L=LOOK[id],I=new Ink(256,256);I.weave('satin',L.metal[0],L.metal[1]);return I.mat({bump:.5,envMapIntensity:1.1})});
export const ifaceMat=(id,q)=>M('if'+id+q,()=>{const L=LOOK[id],I=ironInk(q),{Y,S}=I,X=x=>I.w-(x+.045)*I.k;I.weave('satin',L.metal[0],L.metal[1]);
  // 打点部はブラスト仕上げ
  const R=rnd(9),x0=X(.0335),x1=X(-.027),dk=id==='gm';I.set(dk?'#565b60':id==='kn'?'#d3b063':'#a9afb5',.55,1,.5).rect(x0,Y(.066),x1-x0,S(.08));for(let i=0;i<q*14;i++){const t=R();I.set(mixc(dk?'#4a4f54':id==='kn'?'#b8934a':'#8f959b',dk?'#767c82':id==='kn'?'#ecd08c':'#cdd2d6',t),.5+.2*t,1,.4+.2*t);const x=x0+R()*(x1-x0),y=R()*I.h;I.x.forEach(c=>c.fillRect(x,y,1.2,1.2))}
  for(let i=0;i<13;i++){const y=.005+i*.0036;I.set('#2a2e33',.6,.6,.2).line([[X(-.026),Y(y)],[X(.0325),Y(y)]],S(.0005));I.set('#f1f3f5',.3,1,.7).line([[X(-.026),Y(y-.0006)],[X(.0325),Y(y-.0006)]],S(.0002))}
  return I.mat({bump:2})});
export const ibackMat=(id,q)=>M('ib'+id+q,()=>{const L=LOOK[id],I=ironInk(q),{Y,S}=I,X=x=>(x+.045)*I.k,A=L.accent;I.weave('satin',L.metal[0],L.metal[1]);
  if(id==='nc'){I.set('#8b9197',.4,1,.42).path([[X(-.026),Y(.019)],[X(.036),Y(.021)],[X(.035),Y(.045)],[X(-.026),Y(.0255)]]);I.set('#14161a',.3,.2,.5).text('NC-1',X(.008),Y(.0085),S(.0078),{ls:S(.0008)});I.set('#2c3036',.4,.4,.4).text('FORGED',X(.016),Y(.0285),S(.0042),{ls:S(.0009)})}
  else if(id==='cx'){I.set('#1a1c1f',.3,.4,.6).path([[X(-.022),Y(.012)],[X(.037),Y(.0135)],[X(.034),Y(.030)],[X(-.018),Y(.0225)]]);I.each(x=>{x.beginPath();x.moveTo(X(-.02),Y(.0135));x.lineTo(X(.035),Y(.015));x.lineTo(X(.0325),Y(.0285));x.lineTo(X(-.0165),Y(.0215));x.clip()});I.set(A,.35,.2,.66).path([[X(-.022),Y(.012)],[X(-.010),Y(.0122)],[X(-.006),Y(.0238)],[X(-.018),Y(.0225)]]);I.set('#f2f3f4',.35,.1,.66).text('CX10',X(.015),Y(.0202),S(.009),{skew:-.18});I.screw(X(.038),Y(.0065),S(.0028),'#e02a26')}
  else if(id==='tx'){I.set('#0f2450',.2,.5,.6).path([[X(-.024),Y(.013)],[X(.038),Y(.015)],[X(.036),Y(.0225)],[X(-.022),Y(.0195)]]);I.set('#e9f2fa',.3,.3,.66).text('TRIAX V',X(.0065),Y(.0176),S(.0056),{skew:-.15,ls:S(.0008)});for(let i=0;i<3;i++)I.set(A,.2,.8,.62).line([[X(.018+i*.005),Y(.029+i*.0014)],[X(.024+i*.005),Y(.040+i*.0014)]],S(.0014))}
  else if(id==='gm'){I.set('#232629',.55,.3,.3).path([[X(-.028),Y(.0165)],[X(.040),Y(.018)],[X(.037),Y(.047)],[X(-.028),Y(.0245)]]);I.set('#0f1011',.4,.4,.6).path([[X(-.016),Y(.0185)],[X(.032),Y(.0195)],[X(.031),Y(.031)],[X(-.014),Y(.026)]]);I.set(A,.4,.2,.66).text('G-MAX',X(.0085),Y(.0236),S(.0068),{ls:S(.0008)});for(let i=0;i<5;i++)I.set('#3a3f43',.5,.4,.62).line([[X(.006+i*.0055),Y(.0335+i*.0012)],[X(.0085+i*.0055),Y(.039+i*.0012)]],S(.0016));I.set('#c9ced1',.5,.4,.36).text('MOMENT',X(.008),Y(.0075),S(.004),{ls:S(.0014)})}
  else if(id==='mb'){I.set('#1f2a40',.25,.4,.3).text('匠鍛',X(.0085),Y(.0305),S(.0098),{f:JP,w:400,ls:S(.0012)});I.set('#4a5057',.35,.6,.3).text('GRAIN FLOW FORGED S20C',X(.006),Y(.009),S(.0029),{ls:S(.0007)});I.set(A,.22,1,.45).line([[X(-.028),Y(.0165)],[X(.04),Y(.0185)]],S(.0009));}
  else{I.set('#4a0f1a',.14,.3,.42).path([[X(-.024),Y(.0205)],[X(.037),Y(.0225)],[X(.0355),Y(.045)],[X(-.024),Y(.026)]]);I.set('#f3d995',.16,1,.66).text('金彩',X(.0145),Y(.0305),S(.009),{f:JP,w:400});for(let i=0;i<5;i++)star(I,X(-.010+i*.008),Y(.0095),S(.0027))}
  return I.mat({bump:2.4})});
// ---- パター ---- 上面 x: -.065→.065, z: -.008→.085
export const ptopUV=(x,y,z)=>[(x+.065)/.13,1-(z+.008)/.093],pfaceUV=(x,y)=>[1-(x+.06)/.12,(y+.002)/.032];
export const puttMetal=id=>M('pm'+id,()=>{const L=LOOK[id],I=new Ink(256,256);I.weave('satin',L.pm[0],L.pm[1]);return I.mat({bump:.5})});
export const ptopMat=(id,q)=>M('pt'+id+q,()=>{const L=LOOK[id],I=new Ink(q,Math.round(q*.093/.13)),k=q/.13,X=x=>(x+.065)*k,Z=z=>(z+.008)*k,S=v=>v*k,A=L.accent;I.weave('satin',L.pm[0],L.pm[1]);
  const wl=id==='kn'?'#4a0f1a':id==='nc'?'#16181b':'#f6f7f7';
  if(L.putt==='blade'){I.set(wl,.5,0,.3).line([[X(0),Z(.0165)],[X(0),Z(.0285)]],S(.0013));I.set(id==='mb'?'#f1d6bf':'#3a3f45',.4,.6,.32).text(CLUBSETS.find(c=>c.id===id).tag,X(.031),Z(.0235),S(.0052),{ls:S(.0006)})}
  else{I.set(wl,.5,0,.36).line([[X(0),Z(.004)],[X(0),Z(L.putt==='moon'?.062:.05)]],S(.0016));for(const e of[-1,1])I.set(A,.4,.2,.36).line([[X(e*.0213),Z(.004)],[X(e*.0213),Z(L.putt==='moon'?.042:.05)]],S(.0011));I.set(mixc(L.pm[0],'#ffffff',.55),.4,.6,.34).text(CLUBSETS.find(c=>c.id===id).tag,X(.0325),Z(.011),S(.0046),{ls:S(.0005)})}
  return I.mat({bump:1.6})});
export const pfaceMat=(id,q)=>M('pf'+id+q,()=>{const L=LOOK[id],I=new Ink(q,Math.round(q*.032/.12)),k=q/.12,W=I.w,H=I.h;I.weave('satin',L.pm[0],L.pm[1]);const S=v=>v*k,cy=H-S(.0135);
  if(L.putt==='blade'){for(let y=0;y<H;y+=S(.0011))for(let x=0;x<W;x+=S(.0022))I.set(mixc(L.pm[1],'#202327',.35),.35,1,.25).each(c=>{c.lineWidth=S(.00028);c.beginPath();c.arc(x+(y/S(.0011)%2)*S(.0011),y,S(.0011),.3,2.84);c.stroke()})}
  else{const c=id==='kn'?'#4a0f1a':id==='cx'?'#c8231f':id==='tx'?'#e8eef4':'#19a593';I.set(c,.5,0,.42).each(x=>{x.beginPath();x.roundRect(W/2-S(.031),cy-S(.0075),S(.062),S(.015),S(.0022));x.fill()});for(let i=0;i<9;i++)I.set(mixc(c,'#000000',.35),.6,0,.3).line([[W/2-S(.029),cy-S(.006)+S(.0015*i)],[W/2+S(.029),cy-S(.006)+S(.0015*i)]],S(.0004))}
  return I.mat({bump:1.6})});
// ---- シャフトとグリップ ----
export const shaftMat=(id,t)=>M('sh'+id+t,()=>{const L=LOOK[id],I=new Ink(128,2048),[c,a]=L.shaft,W=128;
  if(t==='wood'){I.set(c,.2,.35,.5).all();const g=I.x[0].createLinearGradient(0,0,0,2048);g.addColorStop(0,'rgba(0,0,0,.45)');g.addColorStop(.5,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.35)');I.x[0].fillStyle=g;I.x[0].fillRect(0,0,W,2048);
    for(let y=0;y<2048;y+=6)I.set(mixc(c,'#ffffff',y%12?.05:.1),.24,.4,.5).each(x=>{x.globalAlpha=.3;x.lineWidth=2;x.beginPath();x.moveTo(0,y);x.lineTo(W,y-40);x.stroke()});
    I.set(a,.2,.8,.56);for(const[y,h]of[[250,10],[270,3],[1500,4],[1512,26],[1546,4]])I.rect(0,y,W,h);I.text({nc:'NC TOUR 60',cx:'X-CORE 55',tx:'TRIAX 50',gm:'MOMENT 50',mb:'匠 65',kn:'金彩 40'}[id],W/2,520,44,{rot:Math.PI/2,ls:6});I.text({nc:'6.0 S',cx:'5.5 SR',tx:'5.0 SR',gm:'5.0 R',mb:'6.5 X',kn:'4.0 R'}[id],W/2,820,28,{rot:Math.PI/2,ls:4})}
  else{I.weave('satin',id==='kn'?'#ecd392':id==='gm'?'#5a5f64':'#e4e8eb',id==='kn'?'#c9a24d':id==='gm'?'#3a3e42':'#b7bdc2');for(let i=1;i<15;i++){I.set('#7b8187',.3,1,.3).rect(0,i*128,W,3);I.set('#fff',.1,1,.7).rect(0,i*128+3,W,2)}if(t==='iron'){I.set(id==='mb'?'#1c3f7c':L.accent,.3,.2,.55).rect(0,300,W,190);I.set(id==='nc'||id==='kn'?'#1a1c20':'#fff',.4,0,.6).text(id==='kn'?'KINSAI':CLUBSETS.find(q=>q.id===id).tag,W/2,395,38,{rot:Math.PI/2})}}
  return I.mat({clearcoat:t==='wood'?1:0,clearcoatRoughness:.08,bump:.6})});
export const gripMat=(id,pt)=>M('gr'+id+pt,()=>{const[c,a]=LOOK[id].grip,I=new Ink(256,512);I.set(c,.86,0,.5).all();const R=rnd(4);for(let i=0;i<9000;i++){const t=R();I.set(mixc(c,'#ffffff',.02+.07*t),.9,0,.38+.24*t);const x=R()*256,y=R()*512;I.x.forEach(q=>q.fillRect(x,y,1.5,1.5))}
  if(!pt){for(let j=0;j<16;j++)for(let i=0;i<8;i++){const x=i*32+(j%2)*16,y=40+j*28;I.set(mixc(c,'#000000',.45),.95,0,.12).line([[x,y-9],[x+12,y],[x,y+9],[x-12,y],[x,y-9]],2.4)}I.set(a,.6,0,.62).rect(0,14,256,8).rect(0,488,256,5);I.set(c,.8,0,.6).rect(44,196,168,52);I.set(a,.6,0,.68).text(id==='kn'?'KINSAI':CLUBSETS.find(q=>q.id===id).tag,128,223,34,{ls:3})}
  else{for(let j=0;j<60;j++)I.set(mixc(c,'#000000',.3),.95,0,.3).rect(0,j*9,256,2);I.set(a,.6,0,.62).rect(110,40,36,430);I.set(c,.7,0,.6).text(CLUBSETS.find(q=>q.id===id).tag,128,255,30,{rot:Math.PI/2,ls:6})}
  return I.mat({bump:3})});
export const accentMat=id=>M('ac'+id,()=>mono(LOOK[id].accent,.25,.75,{clearcoat:.6}));
export const blackMat=()=>M('blk',()=>mono('#0e0f12',.18,.1,{clearcoat:1,clearcoatRoughness:.08}));
// ---- ボール ---- 正距円筒。黄金角の螺旋で332個のディンプルを均等に並べる
export const ballMat=(i,q=1024)=>M('ball'+i+q,()=>{const id=BALLS[i].id,I=new Ink(q,q/2),W=q,H=q/2,k=q/1024,T=(t,u,v,s,o)=>I.text(t,u*W,v*H,s*k,o),ink=(c,r=.42)=>I.set(c,r,0,.5);
  const base={tv:['#fbfbf7',.26],tl:['#fafbfa',.24],xs:['#f8f8f3',.3],px:['#fcfcf9',.26],dv:['#ffd21f',.62],pl:['#f1dfb0',.3]}[id];I.set(base[0],base[1],0,.5).all();
  if(id==='tv'){ink('#15181d');for(const u of[.25,.75]){T('TOUR V',u,.445,46,{ls:3*k});ink('#c9282d');T('1',u,.55,54);ink('#15181d')}for(const u of[0,.5,1]){T('NEO URETHANE',u,.5,17,{ls:2*k});I.line([[u*W-70*k,.54*H],[u*W+70*k,.54*H]],2.4*k)}}
  else if(id==='tl'){for(const[d,c,w]of[[-13,'#1c56b8',4.5],[0,'#d22c30',7],[13,'#1c56b8',4.5]])ink(c).rect(.03*W,.5*H+(d-w/2)*k,.44*W,w*k);ink('#15181d');T('TRIPLE X',.75,.45,42,{ls:3*k,skew:-.12});ink('#1c56b8');T('3',.75,.55,50)}
  else if(id==='xs'){for(const u of[.25,.75]){ink('#c4141c');T('XS',u,.44,72,{skew:-.18});ink('#15181d');T('SCARLET SPIN',u,.54,19,{ls:3*k})}ink('#c4141c');for(const u of[0,.5,1])I.path([[u*W-48*k,.5*H],[u*W+30*k,.5*H-9*k],[u*W+22*k,.5*H],[u*W+30*k,.5*H+9*k]])}
  else if(id==='px'){const R=rnd(21),C=['#f04e23','#1d9bd7','#ffb400','#1a1d22','#36b37e'];for(let i=0;i<26;i++){const u=(i+.5)/13%1,la=(i<13?.34:.66)+(R()-.5)*.1,s=(13+R()*15)*k,c=C[i%5],a=R()*6.3;ink(c);const P=n=>Array.from({length:n},(_,j)=>[u*W+Math.cos(a+j*6.2832/n)*s,la*H+Math.sin(a+j*6.2832/n)*s]);I.path(P(i%3===0?3:i%3===1?6:4));ink('#fcfcf9').path(P(i%3===0?3:i%3===1?6:4).map(([x,y])=>[u*W+(x-u*W)*.5,la*H+(y-la*H)*.5]))}ink('#1a1d22');for(const u of[.25,.75]){T('P5',u,.485,56,{skew:-.12});T('PIXEL',u,.555,17,{ls:5*k})}}
  else if(id==='dv'){I.set('#f2602c',.62,0,.5).rect(0,H/2,W,H/2);I.set('#fff8dc',.6,0,.5).rect(0,H/2-2.2*k,W,4.4*k);for(const u of[.25,.75]){ink('#2a2320',.6);T('DIVIDE',u,.42,44,{ls:4*k});ink('#fff3d8',.6);T('2',u,.58,50)}}
  else{const g=I.x[0].createLinearGradient(0,0,W,0);for(let j=0;j<=8;j++)g.addColorStop(j/8,j%2?'#f7ecca':'#e6c987');I.x[0].fillStyle=g;I.x[0].fillRect(0,0,W,H);for(const u of[.25,.75]){I.set('#8a5b12',.25,.8,.5);T('PEARL',u,.44,48,{ls:6*k});I.set('#5a1420',.3,.2,.5);T('DISTANCE',u,.535,20,{ls:5*k})}I.set('#a87420',.2,.9,.5);for(const u of[0,.5,1])I.path([[u*W,.46*H],[u*W+13*k,.5*H],[u*W,.54*H],[u*W-13*k,.5*H]])}
  const x=I.x[2];x.fillStyle='#fff';x.fillRect(0,0,W,H);const N=338;for(let j=0;j<N;j++){const y=1-2*(j+.5)/N,la=Math.asin(y),u=(j*.61803398875)%1,r=.094*W/6.2832,rx=Math.min(W/2,r/Math.max(.05,Math.cos(la)));for(const o of[-1,0,1]){const px=(u+o)*W;if(px<-rx||px>W+rx)continue;x.save();x.translate(px,(.5-la/Math.PI)*H);x.scale(rx/r,1);const g=x.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'#4a4a4a');g.addColorStop(.62,'#6e6e6e');g.addColorStop(.9,'#e4e4e4');g.addColorStop(1,'#ffffff');x.fillStyle=g;x.beginPath();x.arc(0,0,r,0,7);x.fill();x.restore()}}
  return I.mat({wrap:1,bump:2.4,...(id==='dv'?{clearcoat:0,sheen:.3}:id==='pl'?{clearcoat:1,clearcoatRoughness:.06,iridescence:.75,iridescenceIOR:1.6,iridescenceThicknessRange:[180,420]}:{clearcoat:.85,clearcoatRoughness:.12})})});
