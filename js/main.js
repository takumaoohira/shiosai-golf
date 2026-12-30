// ゲーム進行・カメラ・操作・UI
import * as THREE from 'three';
import {World} from './world.js';
import {HOLES,buildHole,freeHole,S,S_NAME,YD,rng} from './course.js';
import {CLUBS,LIE,Ball,DT,simulate,CUP} from './physics.js';
import {Golfer,CHARS} from './golfer.js';
import {Sound} from './audio.js';
import {think,LV,STYLE,TALK} from './ai.js';
import {CLUBSETS,BALLS,okKit,kitStat} from './gear.js';
import {openViewer,closeViewer,showGear} from './viewer.js';
import {Net,cleanName} from './net.js';
import {cleanCode} from './room.js';
import {Party,cleanCode5} from './party.js';
import {VO} from './voice.js';
import {Caddy,FACE} from './caddy.js';
const $=i=>document.getElementById(i),V3=THREE.Vector3,clamp=(x,a,b)=>x<a?a:x>b?b:x,lerp=(a,b,t)=>a+(b-a)*t,ss=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const hud=$('hud'),screen=$('screen'),coarse=matchMedia('(pointer:coarse)').matches;
const KEY='shiosai-golf-v1',ZG=.15;
const RIV=[['竹本 隼人',-3],['三島 さくら',-2],['A. ベルナール',-2],['大河内 剛',-1],['J. カーター',0],['橘 みのり',0],['ソ・ジウォン',1],['黒田 誠',2],['水無瀬 楓',3],['P. オルセン',4],['権藤 平八',6]];
const PUTR=[3,6,12,24,45];

let store={voice:true,cad:1,ch:0,kit:[0,0],mute:false,music:true,best:null,save:null};
try{store={...store,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
const VS={n:['プレイヤー1','プレイヤー2'],c:[1,0],k:[[0,0],[0,0]],len:'3',nick:'プレイヤー',...(store.vs||{})};
const CP={opp:1,lv:0,len:'3',...(store.cp||{})};
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}};


let world,snd=new Sound(),golfers=[],gf,h,ball,state='load',R=null;
let aim=0,club=0,spin=[0,0],power=false,wind=[0,0],rangeI=1,gridOn=0,top=false,strokes=0,origin=null;
let g=null,fl=null,anim={ph:'addr',amp:1},tShot=0,intro=null,cam={p:new V3(),l:new V3(),f:46},want={p:new V3(),l:new V3(),f:46},snap=true,speed=1,predicted=null,drag=null,keys={},pin2=0,windT=0,titleT=0;

// ---------- 画面 ----------
const btn=(id,f)=>$(id).addEventListener('click',e=>{e.stopPropagation();snd.start();snd.tick();f(e)});
function show(html,cls=''){closeViewer();screen.className=cls;screen.innerHTML=html;wire(screen)}
function wire(e){e.querySelectorAll('[data-a]').forEach(b=>b.addEventListener('click',()=>{snd.start();snd.tick(700,.09);ACT[b.dataset.a]?.(b.dataset.v,b)}))}
const hide=()=>{closeViewer();screen.innerHTML='';screen.className=''};
let msgT;function msg(t,sub='',cls='',dur=2){const m=$('msg');m.className='';m.textContent='';{const b=document.createElement('b');b.textContent=t;m.append(b)}if(sub){const s=document.createElement('small');s.textContent=sub;m.append(s)}m.style.setProperty('--t',dur+'s');void m.offsetWidth;m.className='on '+cls;clearTimeout(msgT);msgT=setTimeout(()=>m.className='',dur*1000)}
function say(t,d=6,img){const s=$('say');s.hidden=!t;s.textContent=t||'';s.className=(img?'talk':'')+(step.lo?' lo':'');if(t&&img){const i=new Image();i.src=img;i.alt='';s.prepend(i)}clearTimeout(say.t);if(t)say.t=setTimeout(()=>s.hidden=true,d*1000)}
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const rel=n=>n===0?'E':n>0?'+'+n:'−'+-n;
function title(){leave();state='title';hud.hidden=true;snd.bgm(true);const s=store.save;
  show(`<div class="logo"><h1>潮騒ゴルフ</h1><p>林間から断崖の海へ、全18ホール・パー72</p></div><div class="menu">${s?`<button class="go" data-a="resume">続きから(${s.mode==='match'?'CPU戦 ':''}${s.order[s.i]+1}番)</button>`:''}<button class="${s?'':'go'}" data-a="setup">ラウンドを始める</button><button data-a="cpu">CPUと対戦</button><button data-a="vs">みんなで対戦</button><button data-a="practice">ホールを選んで練習</button><button data-a="help">遊び方</button><button data-a="opt">設定</button></div>`,'title')}
let sel={mode:'tour',len:'18'};
const press1=(sel,v)=>screen.querySelectorAll(sel).forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(v)));
// ---------- ギア ----------
// kt: 誰のギアを選んでいるか。'me' は自分、0/1 は1台で交代するときの各プレイヤー
let kt='me',kTab='c',kPart='wood';
const CPUKIT=[[0,0],[3,1],[4,2],[1,5]],kOf=t=>okKit(t==='me'?store.kit:VS.k?.[t]),chOf=t=>t==='me'?store.ch:VS.c[t];
const setKit=(t,i,v)=>{const k=kOf(t);k[i]=clamp(v|0,0,5);if(t==='me'){store.kit=k;persist();if(net?.st==='wait')net.put({kit:k});pty?.put({k})}else{(VS.k||(VS.k=[]))[t]=k;saveVs()}};
const gimg=(b,i)=>`assets/gear/${b?'b':'c'}_${(b?BALLS:CLUBSETS)[i].id}.webp`;
const bars=(ch,k)=>{const c=CHARS[ch],q=kitStat(c,k),a=[c.pow,c.imp,c.spin],b=[q.pow,q.imp,q.spin],W=[.13,.8,.9],L=[.94,.72,.8],f=(v,i)=>i?clamp((Math.log(v/L[i]*1.12)/Math.log(3.1)),.05,1)*100:clamp((v-.88)/.3,.05,1)*100;return['飛距離','正確さ','スピン'].map((n,i)=>{const p=Math.round((b[i]/a[i]-1)*100);return`<span>${n}</span><i><u style="width:${f(b[i],i).toFixed(0)}%"></u><s style="left:${f(a[i],i).toFixed(0)}%"></s></i><em class="${p>0?'up':p<0?'dn':''}">${p>0?'+':p<0?'−':'±'}${Math.abs(p)}%</em>`}).join('')};
const extra=k=>{const q=[],c=CLUBSETS[k[0]],b=BALLS[k[1]];if(c.rough<1)q.push('ラフに強い');if(c.rough>1)q.push('ラフに弱い');if(b.wind<1)q.push('風に強い');const p=c.putt*b.putt;if(p>1.05)q.push('パットが安定');if(p<.95)q.push('パットの芯が狭い');return q};
const gearHtml=()=>{const k=kOf(kt);return`<div class="gear"><div class="gv"><canvas id="gvc" aria-label="選んだギアの3D表示。ドラッグで回せます"></canvas><div class="gp" id="gp">${[['wood','ドライバー'],['iron','アイアン'],['putt','パター']].map(([v,n])=>`<button data-a="gpart" data-v="${v}" aria-pressed="${kPart===v}">${n}</button>`).join('')}</div></div>
  <div class="gs"><div class="gt"><button data-a="gtab" data-v="c" aria-pressed="${kTab==='c'}">クラブ</button><button data-a="gtab" data-v="b" aria-pressed="${kTab==='b'}">ボール</button></div>
  ${['c','b'].map((t,i)=>`<div class="gl" id="gl-${t}" ${kTab===t?'':'hidden'}>${(i?BALLS:CLUBSETS).map((q,j)=>`<button data-a="gset" data-v="${i},${j}" aria-pressed="${k[i]===j}" aria-label="${q.n}"><img src="${gimg(i,j)}" alt=""></button>`).join('')}</div>`).join('')}
  <div id="gi"></div></div></div>`};
function gearInfo(){const e=$('gi');if(!e)return;const k=kOf(kt),q=kTab==='c'?CLUBSETS[k[0]]:BALLS[k[1]],x=extra(k);e.innerHTML=`<b>${q.n}</b><p>${q.d}</p><div class="bars">${bars(chOf(kt),k)}</div><p class="tg">${x.map(t=>`<span>${t}</span>`).join('')}</p><p class="mu">${CHARS[chOf(kt)].n} × クラブ × ボールの合計。白い線はギアなしの値。</p>`;$('gp').hidden=kTab!=='c'}
const gearShow=()=>showGear(kTab==='c'?kPart:'ball',kOf(kt)[kTab==='c'?0:1]);
function gearOpen(){gearInfo();const c=$('gvc');if(!c)return;fontsUp.then(()=>{if(!c.isConnected)return;try{openViewer(c,{q:coarse?256:512});gearShow()}catch(e){console.warn(e);c.hidden=true}})}
const kitLine=t=>{const k=kOf(t);return`<button class="kl" data-a="gear" data-v="${t}"><img src="${gimg(0,k[0])}" alt=""><img src="${gimg(1,k[1])}" alt=""><span><b>ギアを選ぶ</b>${CLUBSETS[k[0]].n}<br>${BALLS[k[1]].n}</span></button>`};
const GA={gear(v){kt=v==='me'?'me':+v;const back=vsv==='c'?'cpu':vsv==='l'?'vsl':vsv==='o'?'vso':vsv==='w'?'pw':vsv==='p'?'pp':'setup';show(`<div class="sheet"><h2>ギアを選ぶ</h2>${gearHtml()}<div class="row"><button class="go" data-a="${back}">決定</button></div></div>`);gearOpen()},
  gtab(v){kTab=v;press1('[data-a=gtab]',v);$('gl-c').hidden=v!=='c';$('gl-b').hidden=v!=='b';gearInfo();gearShow()},
  gpart(v){kPart=v;press1('[data-a=gpart]',v);gearShow()},
  gset(v){const[i,j]=v.split(',').map(Number);setKit(kt,i,j);screen.querySelectorAll(`#gl-${i?'b':'c'} button`).forEach((b,n)=>b.setAttribute('aria-pressed',n===j));gearInfo();gearShow()}};
function setup(){vsv='';kt='me';show(`<div class="sheet"><h2>プレイヤーを選ぶ</h2><div class="chars">${CHARS.map((c,i)=>`<button data-a="char" data-v="${i}" aria-pressed="${i===store.ch}"><img src="${c.img}" alt="${c.n}"><b>${c.n}</b>${c.desc}</button>`).join('')}</div>
  ${cadHtml()}
  <h3>ギア</h3>${gearHtml()}
  <h3>競技</h3><div class="opts">${[['tour','トーナメント(CPU 11人と競う)'],['stroke','ひとりでスコアアタック']].map(([k,n])=>`<button data-a="mode" data-v="${k}" aria-pressed="${sel.mode===k}">${n}</button>`).join('')}</div>
  <h3>ホール</h3><div class="opts">${[['18','全18ホール'],['out','前半 1–9(林間)'],['in','後半 10–18(海)']].map(([k,n])=>`<button data-a="len" data-v="${k}" aria-pressed="${sel.len===k}">${n}</button>`).join('')}</div>
  <div class="row"><button data-a="title">もどる</button><button class="go" data-a="start">ティーオフ</button></div></div>`);gearOpen()}
let g_tip=null;
// ---------- CPU対戦 ----------
const rec=(o,l)=>store.cpu?.[o+'-'+l]||{w:0,l:0,d:0};
function cpu(){vsv='c';const wins=[0,1,2,3].reduce((a,o)=>a+[0,1,2].filter(l=>rec(o,l).w).length,0),q=rec(CP.opp,CP.lv);
  show(`<div class="sheet"><h2>CPUと対戦</h2><p class="lead">1ホールごとに勝敗を決めるマッチプレー。倒した相手 <b class="n">${wins}</b>/12${store.streak>1?`、いま <b class="n">${store.streak}</b> 連勝中`:''}</p>
  <h3>対戦相手</h3><div class="chars">${CHARS.map((c,i)=>`<button data-a="copp" data-v="${i}" aria-pressed="${i===CP.opp}"><img src="${c.img}" alt=""><b>${c.n}</b>${['攻守のバランス型','危険を避ける正確派','寄せとパットの名手','ピンを直接狙う攻撃派'][i]}<span class="cups">${LV.map((l,k)=>`<i class="${rec(i,k).w?'w':''}" title="${l.n}">${l.n.slice(0,1)}</i>`).join('')}</span></button>`).join('')}</div>
  <h3>強さ</h3><div class="opts">${LV.map((l,k)=>`<button data-a="clv" data-v="${k}" aria-pressed="${CP.lv===k}">${l.n}<small>${l.d}</small></button>`).join('')}</div>
  <div class="two"><div><h3>あなた</h3>${picks('c',store.ch)}${kitLine('me')}</div><div>${lens()}<p class="rec">${CHARS[CP.opp].n}(${LV[CP.lv].n})との成績 <b class="n">${q.w}</b>勝 <b class="n">${q.l}</b>敗。同点なら延長戦です。</p></div></div>
  <div class="row"><button data-a="title">もどる</button><button class="go" data-a="cgo">ティーオフ</button></div></div>`)}
const CPA={cpu,copp(v){CP.opp=+v;saveCp();cpu()},clv(v){CP.lv=+v;saveCp();cpu()},cgo(){const o=CP.opp;beginMatch([{n:'あなた',ch:store.ch,kit:kOf('me')},{n:CHARS[o].n,ch:o,kit:CPUKIT[o]}],order(CP.len),Math.random()*1e9|0,null,{lv:CP.lv})}};
const saveCp=()=>{store.cp=CP;persist()},isCpu=()=>!!R?.mp?.cpu&&(R.mp.cur===1||R.mp.cpu.both),me0=()=>R.mp.net?R.mp.net.idx:R.mp.cpu?0:-1;
// キャラクターが声を出す。同じ言葉が続かないように選び、必要なら吹き出しも出す
const spoke={};function pickLine(id,k){const L=VO[id]?.[k];if(!L)return null;const q=id+k;let n=L.length>1?Math.random()*L.length|0:0;if(L.length>1&&n===spoke[q])n=(n+1)%L.length;spoke[q]=n;return L[n]}
function speak(ch,k,o={}){const id=CHARS[ch].id,L=pickLine(id,k);if(!L)return;const[t,a,b]=L;if(o.text!==false)say(t,Math.max(1.9,b-a+.9),CHARS[ch].img);snd.voice(id,a,b,o)}
const talk=(k,o)=>{if(R?.mp?.cpu)speak(R.mp.P[1].ch,k,o)};
// ---------- キャディ「サクラ」 ----------
const cad=new Caddy(),cadOn=()=>!!(store.cad&&cad.J&&R),mineNow=()=>!isCpu()&&!remote();
// セリフごとの [身ぶり, 表情, 秒]
const CADG={pick:['wave','smile',2.4],hi:['bow','smile',2.1],tee:['fight','proud',2.2],just:['cheer','joy',2],good:['clap','smile',1.8],on:['clap','joy',2],near:['cheer','joy',2.6],cup:['clap','joy',2],par:['clap','joy',2.4],birdie:['cheer','joy',3],eagle:['cheer','joy',3.4],ace:['cheer','joy',4],bogey:['fight','smile',2.2],miss:['oh','sad',1.8],bad:['fight','smile',2],water:['oh','sad',2.4],ob:['sad','sad',2.4],fol:['point','smile',2.8],hea:['think','calm',2.8],wl:['point','calm',3],wr:['point','calm',3],up:['point','smile',2.6],dn:['point','smile',2.6],wat:['sad','calm',2.4],mid:['point','smile',2.4],pin:['point','proud',2.4],out:['think','calm',2.6],san:['think','calm',2.6],pst:['fight','proud',2.6],pl:['point','calm',2.8],pr:['point','calm',2.8],pup:['fight','smile',2.4],pdn:['think','smile',2.6],chk:['fight','proud',2],fin:['bow','smile',2.3],win:['cheer','joy',4]};
function cadSay(k,o={}){if(!cadOn())return;const L=pickLine('sakura',k);if(!L)return;const[t,a,b]=L,m=CADG[k]||['idle','smile',2],R0=R,tx=o.add!==undefined?t+o.add:t;cad.aim=new V3(ball.x+Math.sin(aim)*60,h.height(ball.x,ball.d)+4,-ball.d-Math.cos(aim)*60);
  const go=(w,B)=>setTimeout(()=>{if(R!==R0||!cadOn())return;cad.gesture(m[0],Math.max(m[2],b-a+.3));cad.express(m[1],b-a+.7);if(o.text!==false)say(tx,o.dur||Math.max(1.9,b-a+.9),FACE);if(B)cad.talk(t,snd.env(B,a,b))},w*1e3);
  if(store.voice===false||store.mute||!snd.c){go((o.at||0)+(o.q?1.5:0));return}snd.voice('sakura',a,b,{...o,start:go})}
// 立ち位置: 打つ人の向かい側、狙いの線をふさがないところ
const cadP={x:0,d:0,k:''};function cadSpot(){const pt=isPutt(),nar=world.cam.aspect<.8,s=Math.sin(aim),c=Math.cos(aim),L=pt?(nar?[[.95,1.15],[1.05,.5]]:[[1.75,1.3],[1.6,.4]]):nar?[[1.02,1.5],[1.1,.4]]:[[2.05,1.35],[2,.3],[2.5,2]];const k=[ball.x.toFixed(2),ball.d.toFixed(2),aim.toFixed(3),pt,nar].join();if(k===cadP.k)return;cadP.k=k;let f=null;for(const[a,b]of L){const x=ball.x+c*a+s*b,d=ball.d-s*a+c*b;if(h.surface(x,d)===S.WATER||h.near(x,d).some(T=>Math.hypot(T.x-x,T.d-d)<.8)||Math.abs(h.height(x,d)-h.height(ball.x,ball.d))>1.1)continue;f=[x,d];break}cadP.ok=!!f;if(f)[cadP.x,cadP.d]=f}
function cadStep(dt){if(!store.cad||!cad.J)return;const on=R&&state!=='title'&&state!=='sheet'&&state!=='end'&&state!=='load'&&gf;if(!on){cad.g.visible=false;return}
  const C=world.cam.position,G=gf.g.position,re=state==='after'&&fl?.re;if(re){if(fl.cadP)cad.place(...fl.cadP,C)}else if(state!=='fly'&&state!=='after'&&state!=='swing'){cadSpot();if(cadP.ok)cad.place(cadP.x,h.height(cadP.x,cadP.d),-cadP.d,new V3(lerp(G.x,C.x,.62),0,lerp(G.z,C.z,.62)))}cad.g.visible=cadP.ok||!!re;if(!cad.g.visible)return;
  // 視線: ふだんは打つ人と行き先を見守り、話すときはこちらを見る
  const P=cad.g.position,t=cad.t;cad.look=cad.env||re?C.clone():state==='fly'?new V3(ball.x,ball.y,-ball.d):Math.sin(t*.55)>.35?C.clone():Math.sin(t*.55)<-.75?cad.aim||C.clone():new V3(G.x,G.y+1.45,G.z);
  const U=world.U,sk=h.H.sky,w=wind;cad.light(U.sunDir.value,cadStep.a.set(sk==='eve'?'#ffeada':sk==='morning'?'#fbf6f2':'#ffffff'),cadStep.b.set(sk==='eve'?'#d8b4d8':'#d8d4f0'));cad.wind.set(w[0]*.42,0,-w[1]*.42);cad.step(dt)}
cadStep.a=new THREE.Color();cadStep.b=new THREE.Color();
// 打つ前のひとこと。風・高低差・傾斜のうち、いちばん効くものを伝える
function cadTip(){const d=pinD(),dh=h.pinY-h.height(ball.x,ball.d);if(isPutt())return Math.abs(dh)>.02*d+.03?dh>0?'pup':'pdn':'pst';const l=strokes===0?S.TEE:lie();if(l===S.BUNKER)return'san';const w=wnd(),al=w[0]*Math.sin(aim)+w[1]*Math.cos(aim),cr=w[0]*Math.cos(aim)-w[1]*Math.sin(aim);if(Math.hypot(al,cr)>2.4)return Math.abs(al)>=Math.abs(cr)?al>0?'fol':'hea':cr>0?'wr':'wl';if(d*YD<230&&Math.abs(dh)>3)return dh>0?'up':'dn';return d*YD>carry(strokes?1:0)+25?'mid':'pin'}
function cadHello(){if(!cadOn()||!mineNow())return;const d=pinD(),pt=isPutt(),r=Math.random();if(strokes===0){if(!R.cadHi){R.cadHi=1;cadSay('hi',{text:!!store.seen,q:1});return}if(r<.6)cadSay(r<.32?'tee':cadTip(),{q:1})}else if(pt){if(strokes+1-h.H.par<0&&d<9&&r<.6)cadSay('chk',{q:1});else if(r<.35){const k=cadTip();if(k!=='pst')cadSay(k,{q:1})}}else if(r<.3)cadSay(cadTip(),{q:1})}
const cadHtml=()=>`<h3>キャディ</h3><div class="cads">${[[1,'サクラが同行','応援とアドバイスで支えてくれる'],[0,'キャディなし','ひとりで集中してまわる']].map(([v,n,t])=>`<button data-a="cad" data-v="${v}" aria-pressed="${!!store.cad===!!v}">${v?`<img src="${FACE}" alt="キャディのサクラ">`:''}<span><b>${n}</b>${t}</span></button>`).join('')}</div>`;
const CADA={cad(v){store.cad=+v;persist();press1('[data-a=cad]',v);if(+v){const[t,a,b]=VO.sakura.pick[0];snd.voice('sakura',a,b,{wait:4});cad.load(lowG).catch(()=>{})}else{snd.hush();cad.g.visible=false}}};
// 結果への一言: k=1 良い, -1 悪い。key は打った人、ck はキャディのセリフ。CPU戦では相手が応じることもある
const react=(k,key,pr=.7,ck,cp=.8)=>{let q=0;if(R?.mp?.cpu&&!isCpu()&&Math.random()<.35){talk(k>0?'ogood':'obad',{at:.45});q=1}else if(Math.random()<pr){speak(me(),key||(k>0?'good':'bad'),{at:.35});q=1}if(cadOn()&&mineNow()&&(ck=ck||key||(k>0?'good':'bad'))&&(!q||Math.random()<cp))cadSay(ck,{at:q?0:.35,q})};
let ai=null;const AIB={ms:7,wait:1};
function cpuStep(dt){if(!ai){const l=strokes===0?S.TEE:lie();ai={t:0,g:think({h,ball,wind:wnd(),lv:R.mp.cpu.lv,ch:R.mp.P[R.mp.cur].ch,aim,club,rangeI,carry,lo:strokes===0?0:l===S.BUNKER||l===S.DEEP?5:l===S.ROUGH?3:1,big:R.pow>0&&!isPutt()}),r:null}}
  const A=ai;A.t+=dt;if(!A.r){const t0=performance.now();do{const q=A.g.next();if(q.done){A.r=q.value;A.a0=aim;A.t1=A.t;break}}while(performance.now()-t0<AIB.ms);return}
  const r=A.r,u=clamp((A.t-Math.max(A.t1,.7*AIB.wait))/(.7*AIB.wait),0,1);if(u<=0&&!A.skip)return;
  if(!A.set){A.set=1;if(r.club===12){rangeI=PUTR.findIndex(q=>q>=r.dist*1.04);if(rangeI<0)rangeI=4}else spin=[0,r.sp||0];if(club!==r.club){club=r.club;snd.tick(600+club*20,.05)}if(r.big)power=true}
  aim=A.a0+(r.aim-A.a0)*(A.skip?1:ss(u));if(!A.f||u>=1||(A.f=(A.f||0)+1)%5===0)refresh();else placeGolfer();A.f=(A.f||0)+1;
  if(u>=1&&A.t>A.t1+1.15*AIB.wait||A.skip){aim=r.aim;state='gauge';g={ph:1,p:0,dir:1,pw:0,cpu:{pw:clamp(r.club===12?r.dist/PUTR[rangeI]:r.pw,.04,1),p:r.p}};ai=null;snd.start1();refresh()}}
// ---------- ふたりで対戦(マッチプレー) ----------
let net=null;const COL=['#ffffff','#ffdc2e'],LEN={3:'3ホール(1–3番)',out:'前半 1–9(林間)',in:'後半 10–18(海)',18:'全18ホール'},order=k=>{const o=[...Array(18).keys()];return k==='out'?o.slice(0,9):k==='in'?o.slice(9):k==='18'?o:o.slice(0,3)};
const saveVs=()=>{store.vs=VS;persist()},lens=()=>`<h3>ホール</h3><div class="opts">${['3','out','in','18'].map(k=>`<button data-a="vlen" data-v="${k}" aria-pressed="${(vsv==='c'?CP:VS).len===k}">${LEN[k]}</button>`).join('')}</div>`;
const picks=(i,cur)=>`<div class="picks">${CHARS.map((c,k)=>`<button data-a="vch" data-v="${i},${k}" aria-pressed="${cur===k}"><img src="${c.img}" alt="">${c.n}</button>`).join('')}</div>`;
const bindName=(id,f)=>{const e=$(id);e.addEventListener('input',()=>{f(e.value);saveVs()});e.addEventListener('blur',()=>{e.value=cleanName(e.value);f(e.value);saveVs()})};
let vsv='';
const netOff=()=>{if(net){net.close();net=null}};
function vs(){vsv='';netOff();ptyOff();if(R?.pt){leave();state='title';snd.bgm(true)}show(`<div class="sheet"><h2>みんなで対戦</h2><h3>世界の人と</h3><div class="way"><button data-a="pw"><b>世界マッチ</b>いま遊んでいる世界中の人と、2〜4人で同時にまわるストロークプレー。</button></div><h3>プライベートマッチ</h3><div class="way"><button data-a="pp"><b>仲間とストロークプレー</b>2〜4人が自分の端末で同時にまわります。部屋番号か招待リンクで集まります。</button><button data-a="vso"><b>ふたりでマッチプレー</b>それぞれの端末で交互に打ち、ホールごとに勝敗を決めます。</button><button data-a="vsl"><b>1台を交代で使う</b>隣の人とふたりで。打つ番が来たら端末を渡します。通信はいりません。</button></div><div class="row"><button data-a="title">もどる</button></div></div>`)}
function vsl(){vsv='l';show(`<div class="sheet"><h2>1台で交代</h2><div class="two">${[0,1].map(i=>`<div><h3><i class="dot" style="background:${COL[i]}"></i><label for="nm${i}">プレイヤー${i+1}の名前</label></h3><input id="nm${i}" maxlength="10" autocomplete="off" value="${esc(VS.n[i])}">${picks(i,VS.c[i])}${kitLine(i)}</div>`).join('')}</div>${lens()}<div class="row"><button data-a="vs">もどる</button><button class="go" data-a="vgo">ティーオフ</button></div></div>`);for(const i of[0,1])bindName('nm'+i,v=>VS.n[i]=v)}
let joinCode='';
function vso(){vsv='o';show(`<div class="sheet"><h2>ふたりでマッチプレー</h2><div class="two"><div><h3><label for="nk">あなたの名前</label></h3><input id="nk" maxlength="10" autocomplete="off" value="${esc(VS.nick)}">${picks('o',store.ch)}${kitLine('me')}</div><div id="wait" class="wl" aria-live="polite"></div></div><div id="vlens">${lens()}</div><div class="row"><button data-a="vs">もどる</button></div></div>`);bindName('nk',v=>{VS.nick=v;if(net?.st==='wait')net.put({nick:cleanName(v)})});lobby()}
const meInfo=()=>({nick:cleanName(VS.nick),ch:store.ch,kit:kOf('me')});
function connect(code){netOff();snd.start();const n=net=new Net();
  n.on={list:lobby,taken:()=>{netOff();lobby();say2('その部屋は、もう対戦が始まっています。')},bye:()=>gone('相手が対戦から抜けました'),
    start:q=>{const mine={n:cleanName(VS.nick),ch:store.ch,kit:net.g?.kit?okKit(net.g.kit):kOf('me')},opp={n:q.opp.nick,ch:q.opp.ch,kit:q.opp.kit};if(mine.n===opp.n)opp.n+=' 2';vsv='';snd.jingle('birdie');beginMatch(q.idx?[opp,mine]:[mine,opp],order(q.len),q.seed,{idx:q.idx})}};
  n.open(code?meInfo():{...meInfo(),len:VS.len},code);lobby()}
const say2=t=>{const e=$('wait');if(e){const p=document.createElement('p');p.className='warn';p.textContent=t;e.prepend(p)}};
const inviteUrl=(k,c)=>{const u=new URL(location.href);u.search='';u.hash=k+'='+c;return u.href};
async function invite(k,code,a){const u=inviteUrl(k,code);if(coarse&&navigator.share){try{await navigator.share({title:'潮騒ゴルフ',text:'潮騒ゴルフで対戦しよう。部屋番号 '+code,url:u});return}catch(e){if(e.name==='AbortError')return}}try{await navigator.clipboard.writeText(u);const q=document.querySelector(`[data-a=${a}]`);if(q)q.textContent='リンクをコピーしました'}catch(e){prompt('このリンクを相手に送ってください',u)}}
// 部屋を作る・入る。つないでいる途中は、いまの様子だけを書き換える
function lobby(){const e=$('wait');if(!e||vsv!=='o'||net?.st==='play')return;const rm=net?.room,k=[net?.st,rm?.state,rm?.code,rm?.guest].join();if(e.dataset.k===k)return;e.dataset.k=k;$('vlens').hidden=!!rm?.guest;
  if(!net){e.innerHTML=`<h3>部屋を作る</h3><button class="go" data-a="vhost">部屋を作って相手を呼ぶ</button><h3><label for="rc">部屋番号で入る</label></h3><div class="code"><input id="rc" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="6けたの番号" value="${joinCode}"><button data-a="vjoin">入る</button></div><small>接続の仲介に PeerJS の公開サーバーを使います。つないだ相手とは直接通信するため、おたがいのIPアドレスが相手の端末に伝わります。</small>`;wire(e);const i=$('rc');i.addEventListener('input',()=>{joinCode=cleanCode(i.value)});i.addEventListener('keydown',q=>{if(q.key==='Enter')VSA.vjoin()});return}
  const c=rm.code,off=rm.state==='offline',T=rm.state==='fail'?rm.err:off?'仲介サーバーにつながりません。つなぎ直しています。':rm.guest?{open:'接続しています。',ready:'部屋を呼び出しています。',missing:'この番号の部屋が見つかりません。相手がこの画面を開いたままにしているか、番号が合っているか確かめてください。自動で呼び出し続けます。',blocked:'相手と直接つながりません。ふたりが同じWi-Fiにつなぐか、回線を変えると、つながることがあります。',linked:'相手が見つかりました。始めています。'}[rm.state]:rm.state==='open'?'部屋を用意しています。':'相手が入ると、自動で始まります。この画面を開いたまま待ってください。';
  e.innerHTML=`<h3>${rm.guest?'部屋に入る':'あなたの部屋番号'}</h3><p class="rno">${rm.guest||rm.state!=='open'?c.slice(0,3)+' '+c.slice(3):'… …'}</p>${rm.guest?'':`<button class="go" data-a="vinv" ${rm.state==='open'?'disabled':''}>招待リンクを送る</button>`}<p>${T}</p><button data-a="vstop">やめる</button>`;wire(e)}
// ---------- 2〜4人の同時ストロークプレー ----------
let pty=null,pCode='',G4=[];const COL4=['#ffffff','#ffdc2e','#ff7d5a','#62ccff'],ptyOff=()=>{if(pty){pty.close();pty=null}for(const q of G4)q?.dispose();G4=[]};
const meP=()=>({n:cleanName(VS.nick),ch:store.ch,k:kOf('me')});
function ptyPage(v){const again=vsv===v&&pty;if(!again)ptyOff();vsv=v;show(`<div class="sheet"><h2>${v==='w'?'世界マッチ':'仲間とストロークプレー'}</h2><div class="two"><div><h3><label for="nk">あなたの名前</label></h3><input id="nk" maxlength="10" autocomplete="off" value="${esc(VS.nick)}">${picks('o',store.ch)}${kitLine('me')}</div><div id="wait" class="wl" aria-live="polite"></div></div><div id="vlens">${lens()}</div><div class="row"><button data-a="vs">もどる</button></div></div>`);bindName('nk',q=>{VS.nick=q;pty?.put({n:cleanName(q)})});ptyLobby()}
function ptyOpen(o){ptyOff();snd.start();const p=pty=new Party({...o,len:VS.len,me:meP()});p.on={change:()=>{if(R?.pt)ptyFeed();else ptyLobby()},taken:t=>{ptyOff();ptyLobby();say2(t)},start:q=>{vsv='';snd.jingle('birdie');begin({order:order(q.len),mode:'sn',i:0,sc:[],pow:4,seed:q.seed,riv:[],pt:{seen:{}}})}};ptyLobby()}
function ptyLobby(){const e=$('wait');if(!e||vsv!=='w'&&vsv!=='p'||pty?.st==='play')return;const w=vsv==='w',p=pty,M=p?p.members():[],r=p?.room(),host=p?.role==='host',k=JSON.stringify([p?.st,p?.role,p?.code,p?.up,M.map(q=>[q.g.n,q.g.ch]),r?.at,r?.len,vsv]);if(e.dataset.k===k)return;e.dataset.k=k;$('vlens').hidden=!!p&&(w||!host);
  const note='<small>接続の仲介に PeerJS の公開サーバーを使います。対戦相手とは直接通信するため、おたがいのIPアドレスが相手の端末に伝わります。'+(w?'知らない人にも名前が見えるので、本名は使わないでください。':'')+'</small>';
  if(!p){e.innerHTML=w?`<h3>相手をさがす</h3><button class="go" data-a="pgo">世界の人とマッチング</button><p>同じホール数を選んだ人どうしが、2〜4人そろうと自動で始まります。</p>${note}`:`<h3>部屋を作る</h3><button class="go" data-a="pmk">部屋を作って仲間を呼ぶ</button><h3><label for="rc">部屋番号で入る</label></h3><div class="code"><input id="rc" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="5けたの番号" value="${pCode}"><button data-a="pjoin">入る</button></div>${note}`;wire(e);const i=$('rc');if(i){i.addEventListener('input',()=>{pCode=cleanCode5(i.value)});i.addEventListener('keydown',q=>{if(q.key==='Enter')PTA.pjoin()})}return}
  const n=M.length,T=p.st==='fail'?p.err:p.st==='offline'||!p.up?'仲介サーバーに接続しています。':w?(p.role==='seek'?'空いている組をさがしています。':n<2?(host?'相手を待っています。この画面を開いたままお待ちください。同じ時間に遊んでいる人がいないと、見つからないことがあります。':'見つけた組に入っています。'):r?.at!=null?`あと${r.at}秒で始まります。${n<4?'そのあいだも、あと'+(4-n)+'人まで入れます。':''}`:'まもなく始まります。'):host?(n<2?'仲間が入るのを待っています。この画面を開いたままにしてください。':n<4?`${n}人そろいました。あと${4-n}人まで入れます。`:'4人そろいました。'):({in:'部屋に入りました。部屋を作った人が始めるのを待っています。',missing:'この番号の部屋が見つかりません。相手が画面を開いたままにしているか、番号が合っているか確かめてください。自動で呼び出し続けます。',lost:'部屋との接続が切れました。つなぎ直しています。',full:'部屋が満員です。空くのを待っています。'}[p.st]||'部屋を呼び出しています。');
  e.innerHTML=`<h3>${w?LEN[p.len]+'・ストロークプレー':host?'あなたの部屋番号':'部屋に入る'}</h3>${w?'':`<p class="rno">${p.code}</p>${host?`<button data-a="pinv" ${p.up?'':'disabled'}>招待リンクを送る</button>`:''}`}<ul class="mem">${M.map((q,i)=>`<li><i class="dot" style="background:${COL4[i]}"></i><img src="${CHARS[q.g.ch].img}" alt=""><b>${esc(q.g.n)}</b>${q.me?'<small>あなた</small>':''}</li>`).join('')}</ul><p>${T}</p>${host&&!w?`<button class="go" data-a="pst" ${n<2?'disabled':''}>${n<2?'2人からはじめられます':n+'人ではじめる'}</button>`:''}<button data-a="pstop">やめる</button>`;wire(e)}
const PTA={pw(){ptyPage('w')},pp(){ptyPage('p')},pgo(){ptyOpen({pub:true})},pmk(){ptyOpen({})},pjoin(){const c=cleanCode5(pCode);if(c.length!==5){$('wait').querySelector('.warn')?.remove();say2('部屋番号は5けたの数字です。');return}ptyOpen({code:c})},pst(){pty?.go()},pstop(){ptyOff();ptyLobby()},pinv(){invite('party',pty.code,'pinv')},pnext(){if(R?.pt&&state==='sheet')nextHole()}};
// 順位表。par との差は、終えたホールまでで比べる
const parTo=n=>R.order.slice(0,n).reduce((a,q)=>a+HOLES[q].par,0);
function ptyRank(){const L=pty.members().map((p,i)=>{const sc=p.me?R.sc:p.g.sc,n=sc.filter(v=>v>0).length;return{...p,i,sc,n,t:sc.reduce((a,b)=>a+b,0)-parTo(n),gone:!p.me&&!p.on,end:n>=R.order.length}});L.sort((a,b)=>a.gone&&!a.end&&!(b.gone&&!b.end)?1:b.gone&&!b.end&&!(a.gone&&!a.end)?-1:a.t-b.t||b.n-a.n||a.i-b.i);L.forEach((q,k)=>q.r=k&&L[k-1].t===q.t&&!q.gone===!L[k-1].gone?L[k-1].r:k+1);return L}
function ptyTable(){const L=ptyRank(),row=(a,b)=>{const I=R.order.map((q,k)=>[q,k]).slice(a,b);if(!I.length)return'';return`<div class="scroll"><table><thead><tr><th>ホール</th>${I.map(([q])=>`<th>${q+1}</th>`).join('')}<th>計</th></tr></thead><tbody><tr><th>パー</th>${I.map(([q])=>`<td>${HOLES[q].par}</td>`).join('')}<td>${I.reduce((t,[q])=>t+HOLES[q].par,0)}</td></tr>${L.map(p=>`<tr><th><i class="dot" style="background:${COL4[p.i]}"></i>${esc(p.g.n)}</th>${I.map(([q,k])=>`<td>${mark(p.sc[k],HOLES[q].par)}</td>`).join('')}<td>${I.reduce((t,[,k])=>t+(p.sc[k]||0),0)||''}</td></tr>`).join('')}</tbody></table></div>`};
  return`<table class="lb"><tbody>${L.map(p=>`<tr class="${p.me?'me':''}"><td>${p.gone&&!p.end?'—':p.r+'位'}</td><td><i class="dot" style="background:${COL4[p.i]}"></i>${esc(p.g.n)}</td><td>${rel(p.t)}</td><td>${p.end?'終了':p.gone?(p.g.left?'退出':'切断'):p.n>R.i?'ホールアウト':'プレー中'}</td></tr>`).join('')}</tbody></table>${row(0,9)}${row(9,18)}`}
const ptyWait=()=>pty.members().filter(p=>!p.me&&p.on&&p.g.sc.filter(v=>v>0).length<=R.i);
function ptySheet(){state='sheet';hud.hidden=true;R.pt.t=0;R.pt.go=0;pty.put({sc:[...R.sc],s:strokes,dn:1,h:R.i,fin:R.i>=R.order.length-1});const last=R.i>=R.order.length-1;show(`<div class="sheet"><h2>${h.idx+1}番 ${nameOf(strokes,h.H.par)}</h2><p id="pw-t"></p><div id="pw-b"></div><div class="row"><button data-a="title">対戦をやめる</button><button class="go" id="pw-n" data-a="pnext" disabled>${last?'最終結果':'次のホールへ'}</button></div></div>`);ptyWatch(0)}
// 全員が終わると自動で次へ。長くかかる人がいるときは、30秒で先へ進めるようにする
function ptyWatch(dt){const e=$('pw-b');if(!e||!R?.pt)return;const q=R.pt;q.t+=dt;const W=ptyWait(),k=ptyTable();if(q.html!==k||!e.innerHTML){q.html=k;e.innerHTML=k}const b=$('pw-n');if(!b)return;const last=R.i>=R.order.length-1;if(!W.length){q.go+=dt;const c=Math.max(0,Math.ceil(7-q.go));$('pw-t').textContent=`全員がホールアウトしました。${c}秒後に${last?'最終結果':'次のホール'}へ進みます。`;b.disabled=false;if(q.go>=7){q.go=-1e9;nextHole()}}else{q.go=0;b.disabled=q.t<30;$('pw-t').textContent=`${W.map(p=>p.g.n).join('、')}のホールアウトを待っています。${q.t<30?'':'先に進むこともできます。'}`}}
function ptyFinal(){state='end';hud.hidden=true;const L=ptyRank(),m=L.find(p=>p.me),win=L.filter(p=>p.r===1),open=L.some(p=>!p.end&&!p.gone);if(!R.pt.fin){R.pt.fin=1;snd.crowd(m.r===1?'big':'good');snd.jingle(m.r===1?'eagle':'par');if(m.r===1)speak(store.ch,'fin',{text:false,at:1});cadSay(m.r===1?'win':'fin',{text:false,q:1,at:1,far:1})}
  const k=ptyTable();if(R.pt.html===k+'f')return;R.pt.html=k+'f';show(`<div class="sheet"><h2>${open?'最終ホールの結果待ち':win.length>1?`${m.r===1?'同点優勝':esc(win.map(p=>p.g.n).join('、'))+'の同点優勝'}`:m.r===1?'優勝':`${esc(win[0].g.n)}の優勝`}</h2><img class="win" src="${CHARS[win[0].g.ch].img}" alt=""><p class="big">${m.r}位 ${rel(m.t)}</p>${k}<div class="row"><button data-a="title">タイトルへ</button><button class="go" data-a="vs">もう一度対戦</button></div></div>`)}
// ほかの人の球: 同じ計算で飛ばし、終わったら届いた位置に合わせる
function ptyFeed(){if(!R?.pt||!h)return;const M=pty.members();M.forEach((p,i)=>{if(p.me||!p.real)return;const q=R.pt.seen[p.id]||(R.pt.seen[p.id]={n:0,sc:0,on:true}),g=p.g,s=g.sh;
    if(s&&s.n>q.n){q.n=s.n;if(g.h===R.i&&s.h===R.i&&state!=='load'&&!(g.dn&&g.bn>=s.n)){const b=new Ball(h);b.place(s.ps[0],s.ps[1]);if(!s.ps[0]&&!s.ps[1])b.y+=.028;b.wind=s.w;b.flag=s.o.club!==12;b.hit(s.o);q.B=b;q.Bh=R.i;q.wait=1.1;q.acc=0;q.Bn=s.n}}
    const n=g.sc.filter(v=>v>0).length;if(n>q.sc){const k=n-1,v=g.sc[k],o=R.order[k];q.sc=n;if(o!==undefined&&state!=='sheet'&&state!=='end'&&state!=='load')ptyToast(`${g.n}: ${o+1}番 ${nameOf(v,HOLES[o].par)}`,g.ch)}
    if(q.on&&!p.on&&g.sc.filter(v=>v>0).length<R.order.length){q.on=false;if(state!=='sheet'&&state!=='end')ptyToast(g.left?`${g.n}が対戦から抜けました`:`${g.n}との接続が切れました`,g.ch)}else if(p.on)q.on=true})}
function ptyToast(t,c){let e=$('feed');if(!e){e=document.createElement('div');e.id='feed';hud.append(e)}const d=document.createElement('p'),i=new Image();i.src=CHARS[c].img;i.alt='';d.append(i,t);e.append(d);while(e.children.length>2)e.firstChild.remove();setTimeout(()=>d.remove(),4200)}
class Mark{constructor(n,col,kit){const c=document.createElement('canvas');c.width=256;c.height=80;const x=c.getContext('2d');x.font='900 34px "Zen Kaku Gothic New",sans-serif';const w=Math.min(236,x.measureText(n).width+34),l=128-w/2;x.fillStyle='rgba(8,32,26,.82)';x.beginPath();x.roundRect(l,4,w,50,12);x.fill();x.fillStyle=col;x.fillRect(l+10,48,w-20,4);x.beginPath();x.moveTo(118,54);x.lineTo(138,54);x.lineTo(128,68);x.fill();x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.fillText(n,128,27,w-20);
    this.tx=new THREE.CanvasTexture(c);this.tx.colorSpace=THREE.SRGBColorSpace;this.sp=new THREE.Sprite(new THREE.SpriteMaterial({map:this.tx,depthTest:false,depthWrite:false,transparent:true,toneMapped:false,fog:false,sizeAttenuation:false}));this.sp.center.set(.5,.12);this.sp.renderOrder=9;this.m=world.ball2.clone();this.m.material=world.ballM(kit,col);this.m.visible=this.sp.visible=false;world.scene.add(this.sp,this.m)}
  set(x,y,d){const C=world.cam,m=this.m;m.visible=this.sp.visible=true;m.position.set(x,y,-d);const q=m.position.distanceTo(C.position),k=q*.15*C.fov/46,n=Math.min(1,Math.max(0,(q-3)/5));m.scale.setScalar(1+Math.max(0,Math.min(40,k)-1)*n);this.sp.position.set(x,y+.03*m.scale.x,-d);const f=C.fov/46*(C.aspect<.8?.105:.085);this.sp.scale.set(f*3.2/2,f/2,1)}
  hide(){this.m.visible=this.sp.visible=false}dispose(){world.scene.remove(this.sp,this.m);this.sp.material.dispose();this.tx.dispose()}}
function ptyStep(dt){if(!pty||!R?.pt)return;if(state==='sheet'){ptyWatch(dt)}else if(state==='end'){ptyFinal.t=(ptyFinal.t||0)+dt;if(ptyFinal.t>.6){ptyFinal.t=0;ptyFinal()}}const M=pty.members();
  M.forEach((p,i)=>{if(p.me||!p.real)return;const q=R.pt.seen[p.id],K=G4[i]||(G4[i]=new Mark(p.g.n,COL4[i],p.g.k[1]));if(!q||!h||state==='load'||state==='sheet'||state==='end'||state==='intro'){K.hide();if(q&&(state==='load'||state==='sheet'))q.B=null;return}
    const B=q.Bh===R.i?q.B:null;if(B){if(q.wait>0)q.wait-=dt;else if(B.mode==='fly'||B.mode==='roll'){q.acc+=dt;while(q.acc>=DT&&(B.mode==='fly'||B.mode==='roll')){B.step(DT);q.acc-=DT}B.ev.length=0}else if(p.g.bn>=q.Bn)q.B=null;if(B.mode==='in'||B.mode==='water')K.hide();else K.set(B.x,B.y,B.d);q.x=B.x;q.d=B.d;return}
    if(p.g.h!==R.i||p.g.dn||!p.on){K.hide();q.x=undefined;return}const[x,d]=p.g.b;q.x=x;q.d=d;
    // ティーで重なる球は横へずらして見せる
    if(!p.g.s&&!strokes&&!x&&!d){K.hide();return}K.set(x,h.height(x,d)+.0214,d)});
  ptyPos.t=(ptyPos.t||0)+dt;if(ptyPos.t>.3&&state!=='sheet'&&state!=='end'&&state!=='load'){ptyPos.t=0;ptyPanel()}}
function ptyPos(){if(pty&&R?.pt)pty.put({h:R.i,s:strokes,b:[Math.round(ball.x*1e3)/1e3,Math.round(ball.d*1e3)/1e3],bn:pty.g.sh?.n||0,dn:0})}
function ptyPanel(){const e=$('mp'),L=ptyRank(),k=L.map(p=>[p.r,p.g.n,p.i,p.t,p.me,p.gone&&!p.end?(p.g.left?'退出':'切断'):p.n>R.i?'終了':(p.me?strokes:p.g.h===R.i?p.g.s:0)+'打']),t=JSON.stringify(k);e.hidden=false;if(e.dataset.k===t)return;e.dataset.k=t;e.innerHTML=`<p><em style="font-style:normal">順位</em>${R.i+1}/${R.order.length}</p>`+k.map(([r,n,i,v,m,s])=>`<div class="${m?'on':''}"><i style="--c:${COL4[i]}"></i><b>${esc(n)}</b><span>${s}</span><u>${rel(v)}</u></div>`).join('')}
function gone(t){if(!R?.mp?.net||state==='end'||mpEnd())return;state='end';say('');hud.hidden=true;show(`<div class="sheet"><h2>${t}</h2><p>${esc(mpStat())}で終了しました。</p>${mpCard()}<div class="row"><button class="go" data-a="title">タイトルへ</button></div></div>`)}
const VSA={...CPA,...PTA,vs,vsl,vso,vjoin(){const c=cleanCode(joinCode);if(c.length!==6){$('wait').querySelector('.warn')?.remove();say2('部屋番号は6けたの数字です。');return}connect(c)},vstop(){netOff();lobby()},vinv(){invite('room',net.room.code,'vinv')},vlen(v){if(vsv==='c'){CP.len=v;saveCp();cpu();return}VS.len=v;saveVs();if(vsv==='w'||vsv==='p'){if(pty){pty.len=v;ptyLobby()}ptyPage(vsv);return}if(vsv==='l')vsl();else{if(net?.st==='wait')net.put({len:v});vso()}},vch(v){const[i,k]=v.split(',');if(i==='c'){store.ch=+k;persist();cpu();return}if(i==='o'){store.ch=+k;if(vsv==='w'||vsv==='p'){persist();pty?.put({ch:+k});ptyPage(vsv);return}if(net?.st==='wait')net.put({ch:+k});persist();vso()}else{VS.c[+i]=+k;saveVs();vsl()}},
  vgo(){let a=cleanName(VS.n[0]),b=cleanName(VS.n[1]);if(a===b)b+=' 2';beginMatch([{n:a,ch:VS.c[0],kit:kOf(0)},{n:b,ch:VS.c[1],kit:kOf(1)}],order(VS.len),Math.random()*1e9|0,null)},
  vhost(){connect('')},
  give(){const p=R.mp.P[R.mp.cur];p.out=true;net?.shot({gu:1});hide();mpOut();mpOver()},vagain(){const M=R.mp;beginMatch(M.P.map(p=>({n:p.n,ch:p.ch,kit:p.kit})),M.ord,Math.random()*1e9|0,null,M.cpu)}};
function beginMatch(P,o,seed,nt,cp){if(!nt&&net){net.close();net=null}begin({order:o,mode:'match',i:0,sc:[],pow:4,seed,riv:[],mp:{P:P.map(p=>({...p,pow:4,sc:[]})),cur:0,hon:0,res:[],net:nt,cpu:cp||null,ord:[...o]}})}
const remote=()=>!!R?.mp?.net&&R.mp.cur!==R.mp.net.idx;
function ready(){ai=null;state=remote()?'wait':isCpu()?'cpu':'aim'}
const mpUp=()=>R.mp.res.reduce((a,w)=>a+(w===0)-(w===1),0),mpRem=()=>R.order.length-R.mp.res.length,mpEnd=()=>Math.abs(mpUp())>mpRem()||mpRem()===0;
const mpStat=()=>{const u=mpUp();return u?`${R.mp.P[u>0?0:1].n} ${Math.abs(u)}UP`:'イーブン'};
function mpOther(){const M=R?.mp;if(!M)return null;const p=M.P[1-M.cur];return p.s>0&&!p.done&&!p.out?{x:p.x,d:p.d,col:COL[1-M.cur],kit:okKit(p.kit)[1]}:null}
function mpHole(){const M=R.mp;for(const p of M.P)Object.assign(p,{x:0,d:0,s:0,pens:0,done:false,out:false});mpIn(M.hon)}
function mpOut(){const p=R.mp.P[R.mp.cur];Object.assign(p,{x:ball.x,d:ball.d,s:strokes,pens,pow:R.pow})}
const seat=()=>{if(ball.x===0&&ball.d===0)ball.y+=.028};
function mpIn(i){const M=R.mp,p=M.P[i];M.cur=i;ball.place(p.x,p.d);seat();strokes=p.s;pens=p.pens;R.pow=p.pow;gf=golfers[p.ch];golfers.forEach(o=>o.g.visible=o===gf);world.setBallColor(COL[i],okKit(p.kit)[1]);const O=mpOther();world.other(O&&{...O,y:h.height(O.x,O.d)+.0214})}
function mpCall(){const p=R.mp.P[R.mp.cur],r=remote();if(me0()===R.mp.cur)snd.tick(980,.12);msg(p.n==='あなた'||R.mp.net&&!r?'あなたの番':`${p.n}の番`,strokes?`残り ${isPutt()||pinD()<25?pinD().toFixed(1)+'m':Math.round(pinD()*YD)+'y'}`:'ティーショット','',1.7);if(r)say(`${p.n}が狙っています。`,9999);else if(R.mp.cpu&&R.i===0&&!strokes&&!R.mp.hi){R.mp.hi=1;talk('hi')}else if(!R.mp.cpu)say('')}
// 1打が終わったあと: 位置を確定し、次に打つ人を決める
function mpNext(){const M=R.mp,p=M.P[M.cur];
  if(fl.rem){const e=net?.find(fl.rem.n);if(!e?.r){if(tShot>6)say(`${p.n}からの結果を待っています。`,2);return}if(e.r.h)fl.holed=true;else{fl.holed=false;ball.place(e.r.x,e.r.d)}strokes=e.r.s;net.ack(e.n)}
  else{if(!fl.holed){fl.next?.();ball.place(Math.round(ball.x*1e4)/1e4,Math.round(ball.d*1e4)/1e4)}net?.settle([ball.x,ball.d,strokes,fl.holed?1:0])}
  let ok='';if(M.cpu&&!fl.holed&&lie()===S.GREEN&&pinD()<.5){strokes++;fl.holed=true;ok=`${M.P[1-M.cur].n}が「OK」。次の1打は入ったものとします。`}
  p.done=!!fl.holed;if(!p.done&&strokes>=h.H.par+7)p.out=true;mpOut();const q=M.P[1-M.cur];
  if(p.out||p.done&&q.done||p.done&&q.s>=p.s||q.done&&p.s>=q.s){mpOver();return}
  const D=a=>Math.hypot(a.x-h.pin[0],a.d-h.pin[1]);let i;if(p.done||q.done)i=p.done?1-M.cur:M.cur;else if(!M.P[M.hon].s)i=M.hon;else if(!M.P[1-M.hon].s)i=1-M.hon;else{const a=D(M.P[0]),b=D(M.P[1]);i=a===b?M.hon:a>b?0:1}
  const ch=i!==M.cur;mpIn(i);setupShot();ready();refresh();if(ch)mpCall();if(ok)say(ok,3.2);else if(!ch&&remote())say(`${M.P[i].n}が続けて打ちます。`,9999)}
function mpOver(){const M=R.mp,v=M.P.map(p=>p.out?99:p.done?p.s:98),w=v[0]<v[1]?0:v[1]<v[0]?1:-1,open=M.P.some(p=>!p.done);M.res[R.i]=w;M.P.forEach((p,i)=>p.sc[R.i]=p.done?p.s:null);if(w>=0)M.hon=w;const ext=M.cpu&&mpRem()===0&&mpUp()===0;if(ext)R.order.push((R.order.at(-1)+1)%18);if(M.cpu){store.save=mpEnd()?null:{...R,i:R.i+1};persist()}say('');state='sheet';hud.hidden=true;world.other(null);
  const end=mpEnd(),u=mpUp(),rem=mpRem(),mine=me0()>=0?w===me0():w>=0;snd.crowd(w<0?'ok':mine?'good':'aww');snd.jingle(w<0?'par':mine?'birdie':'bogey');if(M.cpu&&w>=0&&!end)talk(w===1?'win':'lose',{text:false,at:.7});
  show(`<div class="sheet"><h2>${h.idx+1}番 ${w<0?'引き分け':esc(M.P[w].n)+'の勝ち'}</h2><p class="big">${esc(mpStat())}</p><p>${open&&w>=0?(M.P[1-w].out?`${esc(M.P[1-w].n)}がこのホールを譲りました。`:`${esc(M.P[1-w].n)}は追いつけないため、ここで決着です。`):`${esc(M.P[0].n)} ${v[0]}打、${esc(M.P[1].n)} ${v[1]}打。`}${M.cpu&&w>=0?` <q>${TALK[M.P[1].ch][w===1?'win':'lose']}</q>`:''}${end?'':ext?'全ホールを終えて並びました。ここからは延長戦、先に1ホール取った方が勝ちです。':rem===Math.abs(u)?`残り${rem}ホール。次を${esc(M.P[u>0?0:1].n)}が負けなければ決着です。`:`残り${rem}ホール。`}</p>${mpCard()}<div class="row"><button class="go" data-a="next">${end?'最終結果':'次のホールへ'}</button></div></div>`)}
function mpCard(){const M=R.mp,row=(a,b)=>{const I=R.order.map((q,k)=>[q,k]).slice(a,b);if(!I.length)return'';return`<div class="scroll"><table><thead><tr><th>ホール</th>${I.map(([q])=>`<th>${q+1}</th>`).join('')}</tr></thead><tbody><tr><th>パー</th>${I.map(([q])=>`<td>${HOLES[q].par}</td>`).join('')}</tr>${M.P.map((p,i)=>`<tr><th><i class="dot" style="background:${COL[i]}"></i>${esc(p.n)}</th>${I.map(([,k])=>`<td class="${M.res[k]===i?'won':''}">${M.res[k]===undefined?'':p.sc[k]??(M.res[k]===i?'○':'×')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`};return row(0,9)+row(9,18)+row(18,27)}
function mpFinal(){const M=R.mp,u=mpUp(),rem=mpRem(),w=u>0?0:u<0?1:-1,mine=me0()<0||w===me0();if(M.cpu&&!M.fin){M.fin=1;const k=M.P[1].ch+'-'+M.cpu.lv,q={...rec(M.P[1].ch,M.cpu.lv)};if(w===0){q.w++;store.streak=(store.streak||0)+1}else{q.l++;store.streak=0}store.cpu={...store.cpu,[k]:q};store.save=null;persist()}state='end';hud.hidden=true;snd.crowd(w<0?'ok':mine?'big':'good');snd.jingle(w<0?'par':mine?'eagle':'bogey');if(w>=0){if(M.cpu)talk(w===1?'fin':'flose',{text:false,at:1});else speak(M.P[w].ch,'fin',{text:false,at:1})}
  show(`<div class="sheet"><h2>${w<0?'引き分け':M.cpu?(w===0?'あなたの勝ち':`${M.P[1].n}の勝ち`):`${esc(M.P[w].n)}の優勝`}</h2>${w<0?'':`<img class="win" src="${CHARS[M.P[w].ch].img}" alt="${CHARS[M.P[w].ch].n}">`}<p class="big">${w<0?'イーブン':rem?`${Math.abs(u)}&amp;${rem}`:`${Math.abs(u)}UP`}</p>${rem&&w>=0?`<p>残り${rem}ホールで${Math.abs(u)}つ差をつけて決着。</p>`:''}${M.cpu?`<p><q>${TALK[M.P[1].ch][w===1?'fin':'flose']}</q></p>${w===0?`<p>${CHARS[M.P[1].ch].n}(${LV[M.cpu.lv].n})に勝利${store.streak>1?`、<b class="n">${store.streak}</b> 連勝`:''}。</p>`:''}`:''}${mpCard()}<div class="row"><button data-a="title">タイトルへ</button>${M.cpu?'<button data-a="cpu">相手を変える</button>':''}${M.net?'':'<button class="go" data-a="vagain">もう一度対戦</button>'}</div></div>`)}
function mpPanel(){const M=R.mp,e=$('mp'),k=M.P.map((p,i)=>{const c=i===M.cur,s=c?strokes:p.s,x=c?ball.x:p.x,d=c?ball.d:p.d,q=Math.hypot(x-h.pin[0],d-h.pin[1]);return[p.n,s,p.done?'カップイン':'残り '+(q<25?q.toFixed(1)+'m':Math.round(q*YD)+'y'),c]});const rem=mpRem(),st=[mpStat(),rem>0?`残り${rem}`:''],t=JSON.stringify([k,st]);if(e.dataset.k===t)return;e.dataset.k=t;e.innerHTML=`<p><span>${esc(st[0])}</span>${st[1]}</p>`.replace('<span>','<em style="font-style:normal">').replace('</span>','</em>')+k.map(([n,s,q,c],i)=>`<div class="${c?'on':''}"><i style="--c:${COL[i]}"></i><b>${esc(n)}</b><span>${q}</span><u>${s}</u></div>`).join('')}
let rs=null,rt=0;
function mpStep(dt){if(state==='cpu'){cpuStep(dt);return}if(!net||!R.mp.net)return;mpStep.t=(mpStep.t||0)+dt;
  if(state==='aim'||state==='gauge'||state==='pause')net.live(Math.round(aim*1e4)/1e4,club,clock.q?.n??LIMIT);
  if((state==='wait'||state==='after')&&mpStep.t>1){mpStep.t=0;if(net.lost())say('相手との接続が切れています。もどるのを待っています。やめるときはメニューから。',4);else if(state==='wait'){const l=net.peerLive();say(`${R.mp.P[R.mp.cur].n}が狙っています。${l&&l.t<LIMIT?`あと${l.t}秒`:''}`,9999)}}
  if(state==='wait'){const e=net.next();if(e){say('');if(e.gu){net.ack(e.n);R.mp.P[R.mp.cur].out=true;mpOut();mpOver();return}
      rs=e;rt=0;ball.place(e.ps[0],e.ps[1]);seat();club=e.o.club;aim=e.o.dir;state='rem';refresh();return}
    const l=net.peerLive();if(l){const c=isPutt()===(l.c===12)?l.c:club;if(c!==club){club=c;placeGolfer()}const da=Math.atan2(Math.sin(l.a-aim),Math.cos(l.a-aim));if(Math.abs(da)>.0005){aim+=da*(1-Math.exp(-6*dt));placeGolfer()}}}
  else if(state==='rem'){rt+=dt;const pw=Math.max(.05,rs.pw),t=clamp((rt-.2)/(.35+pw*.6),0,1);anim.ph=t>0?'back':'addr';anim.amp=Math.max(.02,pw*t);anim.u=ss(t);
    if(t>=1){const o=rs.o,pt=o.club===12,l=strokes===0?S.TEE:lie(),N=NOTES[rs.k]||NOTES[0];fl=mkFl(o,rs.j,N[0],N[1],pw,pt,l);fl.rem=rs;fl.end={...fl.end,mode:rs.e[0],x:rs.e[1],d:rs.e[2]};g=null;state='swing';tShot=0;anim.ph='down';anim.amp=pw;anim.tau=gf.downDur(pw);anim.rate=1;if(!pt)snd.whoosh(pw,Math.max(0,anim.tau-.13));refresh()}}}
const ACT={title,setup,...CADA,char(v){store.ch=+v;persist();speak(+v,'pick',{text:false,wait:4});press1('[data-a=char]',v);gearInfo()},mode(v){sel.mode=v;press1('[data-a=mode]',v)},len(v){sel.len=v;press1('[data-a=len]',v)},...GA,
 start(){const o=[...Array(18).keys()];begin({order:sel.len==='out'?o.slice(0,9):sel.len==='in'?o.slice(9):o,mode:sel.mode,i:0,sc:[],pow:4,seed:Math.random()*1e9|0,riv:RIV.map(()=>[])})},
 resume(){begin(store.save)},
 practice(){show(`<div class="sheet"><h2>練習するホール</h2><div class="holes">${HOLES.map((q,i)=>`<button data-a="prac" data-v="${i}"><b>${i+1}. ${q.name}</b>PAR ${q.par}</button>`).join('')}</div><div class="row"><button data-a="title">もどる</button></div></div>`)},
 prac(v){begin({order:[+v],mode:'prac',i:0,sc:[],pow:4,seed:Math.random()*1e9|0,riv:[]})},
 help(){help('title')},helpg(){help('menu')},
 opt(){options('title')},optg(){options('menu')},
 togm(v){store.mute=!store.mute;snd.mute(store.mute);persist();options(v)},togv(v){store.voice=!store.voice;snd.voiceOn=store.voice;persist();options(v);if(store.voice)speak(store.ch,'pick',{text:false,wait:4});else snd.hush()},togb(v){store.music=!store.music;snd.music=store.music;snd.bgm(state==='title');persist();options(v)},
 menu(){state='pause';show(`<div class="sheet"><h2>${h.idx+1}番 ${h.H.name}</h2>${R.pt?ptyTable():R.mp?mpCard():card()}<div class="row"><button data-a="title">${R.pt||R.mp&&!R.mp.cpu?'対戦をやめる':'中断してタイトルへ'}</button>${R.mp&&!remote()&&!isCpu()?'<button data-a="give">このホールを譲る</button>':''}<button data-a="helpg">遊び方</button><button data-a="optg">設定</button><button class="go" data-a="back">プレイにもどる</button></div></div>`)},
 back(){hide();ready();refresh()},...VSA,next(){nextHole()}};
function options(b){show(`<div class="sheet"><h2>設定</h2><div class="opts"><button data-a="togm" data-v="${b}" aria-pressed="${!store.mute}">音 ${store.mute?'オフ':'オン'}</button><button data-a="togv" data-v="${b}" aria-pressed="${store.voice}">キャラクターの声 ${store.voice?'オン':'オフ'}</button><button data-a="togb" data-v="${b}" aria-pressed="${store.music}">タイトルの音楽 ${store.music?'オン':'オフ'}</button></div><h3>素材</h3><p>写真テクスチャ・空・樹木: Poly Haven、ambientCG。録音: Freesound の各録音者。すべて CC0 です。人物の形状は MakeHuman(CC0)を加工、スイングと感情表現の動きは mocap.cs.cmu.edu のモーションキャプチャ(NSF EIA-0196217 の助成で作成)を加工して使っています。水面の法線マップと描画には three.js(MIT)を使っています。キャラクターの声は、日本語音声合成モデル Irodori-TTS(MIT)で作った合成音声で、実在の人物の声ではありません。キャディの形状は VRoid Studio のサンプルモデル(CC0)を加工し、衣装・髪・瞳を描き起こしました。端末どうしの通信: PeerJS(MIT)。</p><div class="row"><button class="go" data-a="${b}">もどる</button></div></div>`)}
function help(b){show(`<div class="sheet"><h2>3回のタイミングで打つ</h2><div class="two"><div><h3>ショット</h3><dl><dt>1回目</dt><dd>ゲージが左へ動きはじめる</dd><dt>2回目</dt><dd>ねらった飛距離で止める。旗印がカップまでの目安</dd><dt>3回目</dt><dd>右の白い線ちょうどで打つ。早いと右、遅いと左へ曲がる</dd></dl><h3>打点</h3><p>白いボールの点をずらすと回転がかかる。下は止まる球、上は低く転がる球、左右は曲げる球。</p><h3>グリーン</h3><p>赤いマスは今の球より高く、青いマスは低い。光の粒が流れる方へ球は曲がる。</p></div><div><h3>キー操作</h3><dl><dt>スペース</dt><dd>打つ(飛行中は早送り)</dd><dt>← →</dt><dd>向き。画面の横ドラッグでも可</dd><dt>↑ ↓</dt><dd>クラブ。パターでは距離の幅</dd><dt>W A S D</dt><dd>打点</dd><dt>V</dt><dd>上から見る</dd><dt>P</dt><dd>強振。飛ぶが芯がせまい</dd><dt>C</dt><dd>キャディに聞く</dd></dl><h3>対戦</h3><p>世界マッチと仲間とのストロークプレーは、2〜4人が同時にまわって合計打数を競います。ほかはホールごとに勝敗を決めるマッチプレー。人どうしの対戦は1打30秒以内で、過ぎると自動で打ちます。CPUの番は画面を押すと早送り。カップまで50cm以内は「OK」で入ったものになります(CPU戦のみ)。</p><h3>ペナルティ</h3><p>池と海は1打罰で落ちた手前から。OBは1打罰で打ち直し。カート道は罰なしで横から。</p></div></div><div class="row"><button class="go" data-a="${b}">わかった</button></div></div>`)}

// ---------- スコア ----------
const mark=(s,p)=>{if(!s)return'';const d=s-p;return`<span class="s ${d<=-2||s===1?'uu':d===-1?'u':d===1?'o':d>=2?'oo':''}">${s}</span>`};
function card(){const row=(a,n)=>{const I=R.order.map((q,k)=>[q,k]).filter(([q])=>a?q<9:q>=9);if(!I.length)return'';const sp=I.reduce((t,[q])=>t+HOLES[q].par,0),st=I.reduce((t,[,k])=>t+(R.sc[k]||0),0);return`<div class="scroll"><table><thead><tr><th>ホール</th>${I.map(([q])=>`<th>${q+1}</th>`).join('')}<th>計</th></tr></thead><tbody><tr><th>パー</th>${I.map(([q])=>`<td>${HOLES[q].par}</td>`).join('')}<td>${sp}</td></tr><tr><th>スコア</th>${I.map(([q,k])=>`<td>${mark(R.sc[k],HOLES[q].par)}</td>`).join('')}<td>${st||''}</td></tr></tbody></table></div>`};return row(1)+row(0)}
const total=()=>R.sc.reduce((a,b,i)=>a+b-HOLES[R.order[i]].par,0);
function board(){const n=R.sc.length,L=RIV.map(([nm],i)=>({nm,t:R.riv[i].slice(0,n).reduce((a,b)=>a+b,0)}));L.push({nm:CHARS[store.ch].n,t:total(),me:1});L.sort((a,b)=>a.t-b.t||(a.me?-1:1));L.forEach((q,i)=>q.r=i&&L[i-1].t===q.t?L[i-1].r:i+1);return L}
const boardH=(L,m)=>{let S=L.slice(0,m);if(!S.some(q=>q.me))S=[...L.slice(0,m-1),L.find(q=>q.me)];return`<table class="lb"><tbody>${S.map(q=>`<tr class="${q.me?'me':''}"><td>${q.r}位</td><td>${q.nm}</td><td>${rel(q.t)}</td></tr>`).join('')}</tbody></table>`};
const nameOf=(s,p)=>s===1?'ホールインワン':({'-4':'コンドル','-3':'アルバトロス','-2':'イーグル','-1':'バーディ',0:'パー',1:'ボギー',2:'ダブルボギー',3:'トリプルボギー'})[s-p]||`+${s-p}`;

// ---------- 進行 ----------
async function begin(r){R=r;if(R.mode==='prac')R.pow=4;hide();snd.bgm(false);if(sv()){store.save={...R};persist()}await loadHole()}
const sv=()=>R.mode==='tour'||R.mode==='stroke'||!!R.mp?.cpu,me=()=>R?.mp?R.mp.P[R.mp.cur].ch:store.ch;
const kit=()=>okKit(R?.mp?R.mp.P[R.mp.cur].kit:store.kit),stat=()=>{const k=kit(),c=me(),q=stat.c;if(q&&q.k===c+'-'+k)return q.v;const v=kitStat(CHARS[c],k);stat.c={k:c+'-'+k,v};return v},wnd=()=>{const k=stat().wind;return k===1?wind:[wind[0]*k,wind[1]*k]};
function leave(){snd.hush();cad.g.visible=false;golfers.forEach(q=>q.g.visible=false);R=null;world?.other(null);$('mp').hidden=true;netOff();ptyOff()}
const busy=(t,v)=>{$('load').classList.toggle('off',!v);if(v)$('load-t').textContent=t};
const frame=()=>new Promise(r=>setTimeout(r,30));
async function setScene(i){if(h&&h.idx!==i)freeHole(h.idx);h=buildHole(i);await world.setHole(h);drawMap()}
async function loadHole(){const i=R.order[R.i];state='load';busy(`${i+1}番ホールへ移動中`,true);await frame();await frame();const R0=R;await Promise.all([...(R.mp?R.mp.P.map(p=>golfers[p.ch].load(lowG)):[golfers[store.ch].load(lowG)]),store.cad?cad.load(lowG).catch(e=>{console.warn(e);store.cad=0}):0,store.cad?void snd.vload('sakura'):0,...(R.mp?R.mp.P.map(p=>p.ch):[store.ch]).map(c=>void snd.vload(CHARS[c].id)),h?.idx!==i?setScene(i):0]);if(R!==R0)return;{const n=(R.seed+i*7)%4;if(h.pinN!==n){h.setPin(n);world.setPin(h)}}
  const q=rng(R.seed+i*101),a=q()*6.283,w=h.H.wind*(.45+q()*.8);wind=[Math.sin(a)*w,Math.cos(a)*w];world.U.wind.value.set(wind[0],-wind[1]);
  gf=golfers[me()];golfers.forEach(o=>o.g.visible=o===gf);ball=new Ball(h);ball.place(0,0);ball.y+=.028;strokes=0;pens=0;origin=null;power=false;spin=[0,0];snd.ambience(h.H,Math.hypot(...wind));if(R.mp)mpHole();else world.setBallColor('#ffffff',kit()[1]);$('mp').classList.toggle('sn',!!R.pt);$('mp').hidden=!R.mp&&!R.pt;if(R.pt){ptyPos();$('mp').dataset.k=''}
  $('h-no').textContent=i+1;$('h-par').textContent=`PAR ${h.H.par}  ${h.yards}y`;$('h-name').textContent=h.H.name;
  hud.hidden=false;hud.className='fly';setupShot();anim={ph:'addr',amp:1};state='intro';intro={t:0,d:h.H.par===3?5:7.5};snap=true;busy('',false);msg(`${i+1}番 PAR ${h.H.par}`,`${h.H.name}  ${h.yards}ヤード`,'',3)}
function nextHole(){hide();if(R.mp&&mpEnd()){mpFinal();return}if(R.pt&&R.i>=R.order.length-1){ptyFinal();return}if(R.i>=R.order.length-1){final();return}R.i++;if(sv()){store.save=R;persist()}loadHole()}
const lie=()=>h.surface(ball.x,ball.d);
const pinD=()=>Math.hypot(h.pin[0]-ball.x,h.pin[1]-ball.d);
const isPutt=()=>CLUBS[club].t==='putt';
const lieK=()=>{const l=lie(),L=LIE[l];let k=strokes===0?1:1-(1-L.k)*(l===S.ROUGH||l===S.DEEP||l===S.SEMI?stat().rough:1);if(l===S.BUNKER&&club>=9)k=.93;else if(l===S.DEEP&&club>=9)k=.8;return k};
const carry=c=>CLUBS[c].c*stat().pow*lieK()*(power&&c<9?1.07:1);
function setupShot(){g_tip=null;const l=strokes===0?S.TEE:lie(),d=pinD();ball.flag=true;origin={x:ball.x,d:ball.d};
  if(l===S.GREEN||(l===S.COLLAR&&d<16)){club=12;rangeI=PUTR.findIndex(r=>r>=d*1.22+.3);if(rangeI<0)rangeI=4}
  else{const need=d*YD-(d>60?6:2);club=0;const lo=strokes===0?0:l===S.BUNKER?5:l===S.DEEP?5:l===S.ROUGH?3:1;for(let c=lo;c<12;c++){club=c;if(carry(c)<need){club=Math.max(lo,c-1);break}}}
  // 狙い: 届くならピン, 届かないなら中心線上
  const reach=carry(club)/YD;let tx=h.pin[0],td=h.pin[1];if(!isPutt()&&d>reach+18){let b=1e9;for(const p of h.P){const q=Math.hypot(p[0]-ball.x,p[1]-ball.d),e=Math.abs(q-reach-12)+(Math.hypot(p[0]-h.pin[0],p[1]-h.pin[1])>d?999:0);if(e<b){b=e;tx=p[0];td=p[1]}}}
  aim=Math.atan2(tx-ball.x,td-ball.d);spin=[0,0];power=false;g=null;fl=null;anim={ph:'addr',amp:1};top=false;gf.happy=false;gf.face('');world.showFlag(true);world.parkCart(ball.x,ball.d,aim);world.trailReset();placeGolfer();refresh();snap=true}
function placeGolfer(){const y=h.height(ball.x,ball.d);gf.setClub(CLUBS[club].t,false,kit()[0]);gf.g.position.set(ball.x,y,-ball.d);gf.g.rotation.y=-aim}
const big=(a,n,u)=>{const e=$('d-pin'),k=a+n+u;if(e.dataset.k===k)return;e.dataset.k=k;e.textContent=a;const b=document.createElement('b');b.textContent=n;e.append(b,u)};
function predict(){if(isPutt()){predicted=null;return}const p=simulate(h,ball,{club,v:undefined,power:carry(club)/CLUBS[club].c,dir:aim,sp:0,seed:1},[0,0],false,20);predicted=p.lx!==undefined?{x:p.lx,d:p.ld}:{x:p.x,d:p.d}}
function refresh(){if(!h||!R)return;const l=strokes===0?S.TEE:lie(),d=pinD(),pt=isPutt();placeGolfer();predict();
  const T=!pt&&predicted;world.setTarget(T?T.x:0,T?T.d:0,!!T&&(state==='aim'||state==='cpu'||state==='gauge'),T?clamp(Math.hypot(T.x-ball.x,T.d-ball.d)*.055,2.5,11):1);world.setLine(ball.x,ball.d,aim,pt?PUTR[rangeI]:Math.min(9,d),state==='aim'||state==='cpu'||state==='gauge');
  $('dist').style.opacity=1;const dh=h.pinY-h.height(ball.x,ball.d);big('残り',...(pt||d<25?[d.toFixed(1),'m']:[Math.round(d*YD),'y']));$('d-sub').textContent=`高低差 ${dh>=0?'+':'−'}${pt?Math.round(Math.abs(dh)*100)+'cm':Math.abs(dh).toFixed(1)+'m'}`;
  $('h-sc').textContent=R.mp?`${strokes+1}打目 / ${mpStat()}`:`${strokes+1}打目 / トータル ${rel(total())}`;
  const C=CLUBS[club];$('c-n').textContent=C.n;$('c-f').textContent=C.f;$('c-y').textContent=pt?`${PUTR[rangeI]}m`:`${Math.round(carry(club))}y`;
  const lk=lieK();$('lie-n').textContent=S_NAME[l];$('lie-p').textContent=pt?'芝目 標準':lk>=.99?'飛距離 100%':`飛距離 ${Math.round(lk*100-4)}–${Math.round(Math.min(100,lk*100+4))}%`;const tx={0:'fair',1:'fair',2:'fair',3:'rough',4:'rough',5:'sand',6:'green',7:'green',10:'sand'}[l]||'forest';$('lie-c').style.backgroundImage=`url(assets/g_${tx}.webp)`;
  $('pown').textContent=R.pow;$('b-pow').classList.toggle('on',power);$('b-top').classList.toggle('on',top);$('swingt').textContent=state==='gauge'?(g.ph===1?'パワー決定':'インパクト'):pt?'パット':'ショット';
  if(R.mp)mpPanel();hud.className=(state==='aim'?'':state==='gauge'?'busy'+(g?.cpu?' cpu':''):state==='wait'?'fly wait':state==='cpu'?'cpu':state==='swing'?'fly hit':'fly')+(pt?' putt':'');world.U.gridC.value.set(ball.x,-ball.d,h.height(ball.x,ball.d),Math.max(9,Math.min(26,d+5)));drawSpin();drawGauge();drawMap()}

// ---------- 打つ ----------
function press(){snd.start();if(state==='intro'){intro.t=intro.d;return}if(state==='cpu'){if(ai)ai.skip=1;return}if(g?.cpu)return;
  if(state==='aim'){if(net?.full()){say('相手の画面が追いつくのを待っています。',2);return}top=false;state='gauge';g={ph:1,p:0,dir:1,pw:0};say('');snd.start1();refresh();return}
  if(state==='gauge'){if(g.ph===1&&g.p>.03){g.pw=g.p;g.ph=2;g.dir=-1;snd.set(g.p);refresh()}else if(g.ph===2)impact(g.p)}}
const zone=()=>.022*(isPutt()?stat().putt:stat().imp)*(power?.55:1)*(isPutt()?1.35:lie()===S.DEEP&&strokes?.75:1);
function impact(p){const c=stat(),z=zone(),e=clamp(p/ZG,-1,1.6),just=Math.abs(p)<=z,pt=isPutt(),er=just?0:Math.sign(p)*Math.max(0,(Math.abs(p)-z)/ZG);state='swing';tShot=0;{const t=Math.max(.012,anim.tau??.05);anim.ph='down';anim.tau=t;anim.rate=Math.max(1,t/(pt?.12:.075));if(!pt&&!g.sw)snd.whoosh(g.pw,Math.max(0,.13-t/anim.rate))}
  const Rn=rng(R.seed+strokes*37+h.idx*991+(performance.now()|0)),l=strokes===0?S.TEE:lie(),L=LIE[l];let pw=g.pw,note='',cls='';const o={club,dir:aim,seed:Rn()*1e9|0};
  if(pt){o.dist=Math.max(.05,pw*PUTR[rangeI]*(1-.05*Math.abs(er)));o.dir+=er*.05;if(just)note='';}
  else{const sl=h.grad(ball.x,ball.d,1),up=sl[0]*Math.sin(aim)+sl[1]*Math.cos(aim),sd=sl[0]*Math.cos(aim)-sl[1]*Math.sin(aim);
    let k=carry(club)/CLUBS[club].c;if(strokes&&L.v)k*=1+(Rn()*2-1)*L.v*(just?.5:1);o.power=pw*k*(1-.1*er*er);o.dir+=er*.055;o.side=er*.95+spin[0]*.8*c.spin-sd*.5*(strokes?1:0);o.sp=clamp(spin[1]*(spin[1]<0?c.spin:1),-1.3,1);o.loft=strokes?clamp(Math.atan(up)*57.3*.55,-6,6):0;o.spinK=(l===S.ROUGH?.7:l===S.DEEP?.45:l===S.BUNKER?.75:1)*(just?1.06:1)*clamp(c.gs,.6,1.35);
    if(e>=1.05){note='ダフリ';cls='bad';o.power*=.45;o.sp=.4}else if(e<=-.93){note='トップ';cls='bad';o.power*=.7;o.loft=-CLUBS[club].a*.75;o.sp=.5}
    else if(just){note=pw>.93&&club<3?'ナイスショット':'ジャストインパクト';cls='gold'}else if(er>.45)note='スライス';else if(er<-.45)note='フック'}
  g.res={p:Math.abs(p)<=ZG?p:clamp(p,-ZG,1),just,pw:g.pw};
  if(power){R.pow--;}
  for(const k in o)o[k]=Math.round(o[k]*1e6)/1e6;
  fl=mkFl(o,just,note,cls,pw,pt,l);if(pty&&R.pt)pty.put({h:R.i,s:strokes+1,sh:{n:(pty.g.sh?.n||0)+1,h:R.i,o,ps:[ball.x,ball.d],w:wnd()}});if(net)net.shot({o,pw:Math.round(g.pw*1e3)/1e3,j:just?1:0,k:Math.max(0,NOTES.findIndex(q=>q[0]===note)),ps:[ball.x,ball.d],e:[fl.end.mode,fl.end.x,fl.end.d]});refresh()}
const NOTES=[['',''],['ダフリ','bad'],['トップ','bad'],['ナイスショット','gold'],['ジャストインパクト','gold'],['スライス',''],['フック','']];
// 決定論なので結末を先に計算し、カメラワークに使う
function mkFl(o,just,note,cls,pw,pt,l){
  const f=new Ball(h);f.x=ball.x;f.d=ball.d;f.y=ball.y;f.wind=wnd();f.flag=!pt;f.hit(o);let n=0,tl=0;while((f.mode==='fly'||f.mode==='roll')&&n<70*240){f.step(DT);n++;if(!tl&&f.bounces)tl=f.t}
  return{o,just,note,cls,end:{x:f.x,d:f.d,y:f.y,mode:f.mode},tl:tl||f.t,T:f.t,acc:0,hit:false,last:{x:ball.x,d:ball.d},pt,pw,l}}
function contact(){const C=CLUBS[club],o=fl.o;fl.hit=true;strokes++;ball.wind=wnd();ball.flag=!fl.pt;ball.ev=[];if(fl.pt)world.showFlag(pinD()>9);ball.hit(o);snd.hit(C.t,fl.pw,fl.just,fl.l,fl.just&&fl.pw>.93,fl.cls==='bad',club);fl.stop=fl.pt?0:fl.just?.075:.03;if(!fl.pt)punch(fl.just?.55+.45*fl.pw:.25*fl.pw);if(fl.just)world.flare(new V3(ball.x,ball.y+.02,-ball.d),fl.pt?.35:.7+.6*fl.pw);
  const p=new V3(ball.x,ball.y,-ball.d);if(!fl.pt){world.burst(p,fl.l===S.BUNKER?'sand':fl.just&&fl.pw>.6?'star':'turf',fl.l===S.BUNKER?1:.6*fl.pw+.2);world.trailReset(fl.just?'#ffe07a':'#ffffff')}else world.trailReset('#fff');
  if(!fl.pt&&fl.just&&fl.pw>.6&&fl.cls!=='bad'){const q=Math.random()<.8,k=fl.pw>.88&&Math.random()<.45?'go':'just';if(q)speak(me(),k,{text:k==='just',at:.28});if(cadOn()&&mineNow()&&(!q||Math.random()<.55))cadSay('just',{q,at:q?0:.6})}if(fl.note)msg(fl.note,'',fl.cls,1.5);state='fly';const hq=fl;setTimeout(()=>{if(fl===hq)hud.classList.remove('hit')},420)}
const shake={t:9,k:0};function punch(k){shake.t=0;shake.k=k}
function events(){for(const e of ball.ev){const c=world.cam.position,q=Math.hypot(c.x-ball.x,c.z+ball.d),pan=clamp(new V3(ball.x,ball.y,-ball.d).project(world.cam).x,-1,1)*.7,p=new V3(ball.x,ball.y,-ball.d);
    if(e[0]==='bounce'){const f=clamp(e[1]/14,0,1);if(e[2]===S.PATH){snd.at('chip',q,.5+f,1.7,pan)}else if(e[2]===S.BUNKER){snd.at('sand',q,.9*f+.15,.85,pan);world.burst(p,'sand',.35+f*.6)}else if(f>.06){snd.at('land',q,f*1.1,e[2]===S.GREEN?1.15:.92,pan);if(f>.45)world.burst(p,'turf',f*.5)}}
    else if(e[0]==='leaves'){snd.at('leaves',q,1.3,.9+Math.random()*.3,pan);world.burst(p,'leaf',1.6)}else if(e[0]==='wood'){snd.at('wood',q,1.6,1,pan,.4)}
    else if(e[0]==='splash'){snd.at('splash',q,1.3,.9,pan,.2);world.burst(p,'water',clamp(e[1]/14,.4,1.3))}
    else if(e[0]==='pin'){snd.at('chip',q,.8,2.1,pan,.3);msg('ピン直撃','','gold',1.4)}else if(e[0]==='lip'){snd.at('cup',q,.5,1.4,pan);if(q<30)snd.crowd('aww')}
    else if(e[0]==='cup'){snd.at('cup',Math.min(q,6),2.2,1,pan);snd.at('cup',Math.min(q,6),.8,.8,pan)}}ball.ev.length=0}
function finish(){if(fl.rem){const q=fl.rem.e;ball.x=q[1];ball.d=q[2];ball.v=[0,0,0];if(q[0]!=='water'&&q[0]!=='in')ball.y=h.height(ball.x,ball.d)+.0214;ball.mode=q[0]}const e=ball.mode,l=lie(),tot=Math.hypot(ball.x-origin.x,ball.d-origin.d);state='after';tShot=0;fl.done=true;
  if(e==='in'){holeOut();return}
  if(e==='water'||l===S.WATER){strokes++;msg(h.H.sea?'海に落ちた':'池ポチャ','1打罰','bad',2.6);snd.crowd('aww');mood('sad');react(-1,h.H.sea?'bad':'water',.75,h.H.sea?'bad':'water',.8);fl.next=()=>{const q=dropAt();ball.place(q.x,q.d)};return}
  if(l===S.OB){strokes++;msg('OB','1打罰で打ち直し','bad',2.6);snd.crowd('aww');mood('sad');react(-1,'bad',.6,'ob',1);fl.next=()=>{ball.place(origin.x,origin.d);if(strokes<=2&&origin.x===0&&origin.d===0)ball.y+=.028};return}
  if(l===S.PATH){let b=null;for(let r=1;r<9&&!b;r+=.5)for(let a=0;a<16;a++){const x=ball.x+Math.sin(a*.3927)*r,d=ball.d+Math.cos(a*.3927)*r,q=h.surface(x,d);if(q!==S.PATH&&q!==S.WATER&&q!==S.OB&&q!==S.BUNKER&&h.pathAt(x,d)>.5&&Math.hypot(...h.grad(x,d,1))<.4){b={x,d};break}}msg('カート道','罰なしで横から打てます','',2.2);fl.next=()=>{if(b)ball.place(b.x,b.d)};return}
  const d=pinD();if(fl.pt){msg(d<.35?'おしい':`残り ${d.toFixed(1)}m`,'',d<.35?'':'bad',1.6);if(d<.6){snd.crowd('aww');react(-1,'miss',.7,'miss',.5)}}
  else if(l===S.GREEN){const n=strokes===h.H.par-2,b=d<2;msg(b?'ベタピン':n?'ナイスオン':'グリーンオン',`カップまで ${d.toFixed(1)}m`,b?'gold':'',2.4);snd.crowd(b?'good':'ok');mood(b?'happy':'');react(1,b?'near':'on',b?.95:.65,b?'near':'on',b?1:.6)}
  else{msg(`${Math.round(tot*YD)}ヤード`,S_NAME[l],l===S.BUNKER||l===S.DEEP?'bad':'',2);if(l===S.FAIRWAY&&tot*YD>225&&fl.just){snd.crowd('ok');mood('happy');react(1,'good',.5,'good',.4)}else if(l===S.BUNKER||l===S.DEEP)react(-1,'bad',.6,'bad',.55)}}
let pens=0;
const okDrop=(x,d)=>{const s=h.surface(x,d);return(s===S.FAIRWAY||s===S.SEMI)&&h.sdAt(3,x,d)>1.5&&h.sdAt(2,x,d)>.4&&Math.hypot(...h.grad(x,d,1))<.25};
function dropAt(){const q=dropRaw();
  // 同じホールで2度目からは、グリーン手前の特設エリア
  if(++pens>1){for(let r=16;r<60;r+=3)for(let a=0;a<24;a++){const t=a*.2618,x=h.pin[0]+Math.sin(t)*r,d=h.pin[1]+Math.cos(t)*r;if(okDrop(x,d)){say('グリーンのそばの特設エリアから打てます。落ち着いていきましょう。',7);return{x,d}}}}
  // 深いラフに戻る場合は、ピンに近づかない範囲で一番近い芝の良い場所へ
  if(h.surface(q.x,q.d)<=S.SEMI)return q;const L=Math.hypot(h.pin[0]-q.x,h.pin[1]-q.d);
  for(let r=2;r<46;r+=3)for(let a=0;a<20;a++){const x=q.x+Math.sin(a*.314)*r,d=q.d+Math.cos(a*.314)*r;if(okDrop(x,d)&&Math.hypot(h.pin[0]-x,h.pin[1]-d)>=L-2)return{x,d}}
  return Math.hypot(q.x,q.d)<70?{x:0,d:0}:q}
function dropRaw(){// 最後に陸の上だった地点から、ピンと反対側へ少し戻す
  let q=fl.last;const dx=origin.x-q.x,dd=origin.d-q.d,L=Math.hypot(dx,dd)||1;for(let k=0;k<=L;k+=1){const x=q.x+dx/L*k,d=q.d+dd/L*k,s=h.surface(x,d);if(s!==S.WATER&&s!==S.OB&&h.sdAt(3,x,d)>1.5&&h.sdAt(2,x,d)>.4&&Math.hypot(...h.grad(x,d,1))<.32)return{x,d}}return{x:origin.x,d:origin.d}}
function mood(m){fl.mood=m;gf.face(m||'');gf.happy=m==='happy'}
function holeOut(){const p=h.H.par,s=strokes,d=s-p,n=nameOf(s,p);if(!R.mp)R.sc[R.i]=s;const q=rng(R.seed^(h.idx*7919+13));R.riv.forEach((a,i)=>{const sk=RIV[i][1]/18,x=q();let v=x<.012+Math.max(0,-sk)*.03?-2:x<.2-sk*.75?-1:x<.8-sk*.65?0:x<.965-sk*.2?1:2;if(p===3&&v===-2)v=-1;a[R.i]=v});
  const good=d<0||s===1;msg(n,s===1?'一打でカップイン':fl.pt?'':'チップイン',good?'gold':d>0?'bad':'',3.4);snd.crowd(d<=-2||s===1?'big':good||!fl.pt?'good':d===0?'ok':'aww');setTimeout(()=>snd.jingle(d<=-2||s===1?'eagle':good?'birdie':d===0?'par':'bogey'),350);mood(d<=0?'happy':'sad');{const k=s===1?'ace':d<=-2?'eagle':d===-1?'birdie':d===0?'par':d===1&&fl.pt?'bogey':d>1&&fl.pt?'':'cup';if(k)react(d<=0||k==='cup'?1:-1,k,d<=0?1:.7,k,d<=0?1:.8)}if(good)world.burst(new V3(h.pin[0],h.pinY+.1,-h.pin[1]),'star',1);fl.holed=true;
  if(sv()&&!R.mp){const last=R.i>=R.order.length-1;store.save=last?null:{...R,i:R.i+1};persist()}}
function holeSheet(){if(R.pt){ptySheet();return}state='sheet';hud.hidden=true;const n=nameOf(strokes,h.H.par),L=R.mode==='tour'?board():null,last=R.i>=R.order.length-1;show(`<div class="sheet"><h2>${h.idx+1}番 ${n}</h2><div class="${L?'two':''}"><div><p class="big">${rel(total())}</p>${R.mode==='prac'?`<p>${strokes}打でホールアウト</p>`:card()}</div>${L?`<div><h3 style="margin-top:0">リーダーボード</h3>${boardH(L,7)}</div>`:''}</div><div class="row">${R.mode==='prac'?`<button data-a="practice">ホールを選ぶ</button><button class="go" data-a="prac" data-v="${h.idx}">もう一度</button>`:`<button class="go" data-a="next">${last?'最終結果':'次のホールへ'}</button>`}</div></div>`)}
function final(){const t=total(),L=R.mode==='tour'?board():null,me=L?.find(q=>q.me),full=R.order.length===18,nb=full&&(store.best===null||t<store.best);if(nb)store.best=t;store.save=null;persist();state='sheet';hud.hidden=true;snd.crowd(me?.r===1||nb?'big':'good');snd.jingle(me?.r<=3||nb?'eagle':'par');if(me?.r===1)speak(store.ch,'fin',{text:false,at:1});cadSay(me?.r===1?'win':'fin',{text:false,q:1,at:me?.r===1?0:1,far:1});
  show(`<div class="sheet"><h2>${me?(me.r===1?'優勝':me.r+'位でフィニッシュ'):'ラウンド終了'}</h2><div class="${L?'two':''}"><div><p class="big">${rel(t)}</p><p>${R.sc.reduce((a,b)=>a+b,0)}打${full?`・自己ベスト ${rel(store.best)}${nb?'(更新)':''}`:''}</p>${card()}</div>${L?`<div><h3 style="margin-top:0">最終順位</h3>${boardH(L,12)}</div>`:''}</div><div class="row"><button data-a="title">タイトルへ</button><button class="go" data-a="setup">もう一度まわる</button></div></div>`)}

// ---------- キャディ ----------
// サクラがいれば声と身ぶりで、いなければ文字だけで伝える
const advise=(k,add,plain)=>cadOn()?cadSay(k,{add:add&&' '+add,dur:9}):say(plain,9);
function caddie(){if(state!=='aim')return;g_tip=null;const d=pinD(),A=Math.atan2(h.pin[0]-ball.x,h.pin[1]-ball.d);let b=null,bc=1e9;
  if(isPutt()){for(let k=-22;k<=22;k++)for(const e of[.45,.6,.75,.88,1,1.12,1.25,1.45,1.7,2]){const q=simulate(h,ball,{club:12,dir:A+k*.014,dist:d*e+.35,seed:1},[0,0],false,25),c=q.mode==='in'?Math.abs(k)*.012+Math.abs(d*e+.35-(d+.45))*.35-5:Math.hypot(q.x-h.pin[0],q.d-h.pin[1]);if(c<bc){bc=c;b=[k,d*e+.35]}}
    aim=A+b[0]*.014;while(PUTR[rangeI]<b[1]*1.04&&rangeI<4)rangeI++;const off=Math.abs(Math.tan(b[0]*.014)*d)/(CUP*2);refresh();g_tip=b[1]/PUTR[rangeI];drawGauge();{const k=off<.4?cadTip():b[0]<0?'pl':'pr',t=`${off<.4?'':`カップ${off<1.2?'1個':Math.round(off)+'個'}ぶん。`}${b[1].toFixed(1)}mの強さで。向きは合わせました。`;advise(k,t,(off<.4?'ほぼまっすぐ。':(b[0]<0?'左':'右')+'へ')+t)}return}
  if(d*YD>carry(club)+30&&strokes===0||d*YD>carry(1)+25){const l=h.waters.length&&[...Array(12)].some((_,i)=>{const p=predicted,t=i/11;return p&&h.waterF(p.x+(Math.random()-.5)*34,p.d+(Math.random()-.5)*34)[0]<0});advise(l?'wat':'mid',l?'フェアウェイ中央が安全です。':'しっかり振って大丈夫です。',l?'落としどころの近くに水があります。無理せずフェアウェイ中央へ。':'まずはフェアウェイの真ん中へ。しっかり振っていきましょう。');return}
  const lo=strokes===0?0:lie()===S.BUNKER||lie()===S.DEEP?5:1;for(let c=lo;c<12;c++)for(let k=-4;k<=4;k++)for(const p of[1,.92,.84,.76,.66,.55,.45,.35,.25]){const e=carry(c)*p;if(e>d*YD+18||e<d*YD-34)continue;const q=simulate(h,ball,{club:c,dir:A+k*.035,power:p*carry(c)/CLUBS[c].c,seed:5},wind,true,25),s=h.surface(q.x,q.d);let v=q.mode==='in'?-3:Math.hypot(q.x-h.pin[0],q.d-h.pin[1]);if(q.mode==='water'||s===S.OB)v+=300;else if(s!==S.GREEN)v+=7;v+=(1-p)*12;if(v<bc){bc=v;b=[c,k,p]}}
  if(!b){advise('out','','ここは無理せず、出すことを優先しましょう。');return}club=b[0];aim=A+b[1]*.035;refresh();g_tip=b[2];drawGauge();{const t=`${CLUBS[club].f}で${Math.round(b[2]*100)}%の力。風を計算して向きも合わせました。`;advise(cadTip(),t,t)}}


// ---------- 2D 描画 ----------
const ctx=(c,w,H)=>{const r=Math.min(2,devicePixelRatio||1);if(c.width!==Math.round(w*r)||c.height!==Math.round(H*r)){c.width=Math.round(w*r);c.height=Math.round(H*r)}const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,H);return x};
const FT='"Barlow Condensed","Zen Kaku Gothic New",sans-serif';
// ゲージ: 金属の枠に沈めたガラス管。動かない部分は一度だけ描いて使い回す
const layer=document.createElement('canvas');let layK='';
function drawGauge(){const c=$('gauge'),w=c.clientWidth,H=c.clientHeight;if(!w||!R||!h)return;const x=ctx(c,w,H),top=H*.27,bot=H-3,x1=w*.835,x0=w*.05,W=x1-x0,y=top+(bot-top)*.13,bh=(bot-top)*.37,X=p=>x1-p*W,pt=isPutt(),z=zone(),full=pt?PUTR[rangeI]:carry(club),r=Math.min(2,devicePixelRatio||1),now=performance.now()/1000;
  const key=[w,H,r,full.toFixed(1),pt,z.toFixed(4)].join();if(key!==layK){layK=key;const q=ctx2(layer,w,H,r),G=(a,b,...st)=>{const g=q.createLinearGradient(0,a,0,b);st.forEach(([o,k])=>g.addColorStop(o,k));return g},rr=(a,b,d,e,f)=>{q.beginPath();q.roundRect(a,b,d,e,f)};
    // 枠
    q.save();q.shadowColor='rgba(4,18,14,.5)';q.shadowBlur=12;q.shadowOffsetY=4;q.fillStyle='#0c1f1b';rr(6,top,w-12,bot-top-6,15);q.fill();q.restore();
    q.fillStyle=G(top,bot,[0,'#f5f3ea'],[.05,'#aeb8b1'],[.5,'#5d6b65'],[.94,'#2b3733'],[1,'#8c9992']);rr(6,top,w-12,bot-top-6,15);q.fill();q.fillStyle=G(top,bot,[0,'#33453f'],[.48,'#1a2a26'],[.52,'#101e1b'],[1,'#1d2e29']);rr(8.5,top+2.5,w-17,bot-top-11,12.5);q.fill();
    q.save();rr(8.5,top+2.5,w-17,bot-top-11,12.5);q.clip();q.globalAlpha=.05;q.fillStyle='#fff';for(let i=0;i<60;i++)q.fillRect(0,top+(i*7.3%(bot-top)),w,.6);q.restore();
    // 溝
    const gx=x0-7,gw=W+w*.125+7;q.fillStyle=G(y-4,y+bh+4,[0,'#030a08'],[1,'#4a5b55']);rr(gx-2,y-3,gw+4,bh+6,8);q.fill();q.fillStyle=G(y,y+bh,[0,'#050d0b'],[.35,'#13211d'],[1,'#22332e']);rr(gx,y-1,gw,bh+2,6);q.fill();
    q.save();rr(gx,y-1,gw,bh+2,6);q.clip();const col=q.createLinearGradient(x0,0,x1,0);(pt?[[0,'#1c86c4'],[1,'#bfe7f5']]:[[0,'#d8301e'],[.22,'#ee7a25'],[.5,'#f3c545'],[1,'#dff0c0']]).forEach(([o,k])=>col.addColorStop(o,k));q.globalAlpha=.2;q.fillStyle=col;q.fillRect(x0,y-1,W,bh+2);q.globalAlpha=1;
    // インパクトゾーン: 外=注意, 中=良, 中心=芯
    const zn=(p,a,b)=>{q.fillStyle=G(y,y+bh,[0,a],[.5,b],[1,a]);q.fillRect(X(p),y-1,p*2*W,bh+2)};zn(ZG,'#7c2317','#a83423');zn(ZG*.62,'#b5671c','#e29a35');zn(ZG*.34,'#87a832','#bcd758');q.shadowColor='#d9ffe6';q.shadowBlur=9;zn(z,'#e9fff0','#ffffff');q.shadowBlur=0;
    q.restore();
    // 目盛
    for(let i=1;i<=20;i++){const p=i/20,m=i%5===0;q.fillStyle=m?'#f7f1dd':'rgba(247,241,221,.45)';q.fillRect(X(p)-(m?1:.5),y+bh+5,m?2:1,m?8:4)}
    q.font=`700 ${H>95?17:15}px ${FT}`;q.textAlign='center';q.fillStyle='#f7f1dd';for(const p of[.25,.5,.75,1])q.fillText(pt?(full*p).toFixed(full<10?1:0)+'m':Math.round(full*p)+'y',clamp(X(p),28,w),y+bh+(H>95?26:23));q.font='900 12px "Zen Kaku Gothic New",sans-serif';q.fillStyle='#b9ccc1';q.fillText('インパクト',x1,y+bh+(H>95?25:22));
  }
  x.drawImage(layer,0,0,w,H);const res=g?.res,cur=g?(g.ph===1?g.p:g.pw):0;
  if(cur>0){x.save();x.beginPath();x.roundRect(X(cur),y,cur*W,bh,3);x.clip();const gr=x.createLinearGradient(x0,0,x1,0);(pt?[[0,'#1c86c4'],[1,'#cdeefa']]:[[0,'#e8321d'],[.22,'#f98a2a'],[.5,'#ffd34d'],[1,'#f4ffd2']]).forEach(([o,k])=>gr.addColorStop(o,k));x.fillStyle=gr;x.fillRect(x0,y,x1-ZG*W-x0,bh);
    x.globalAlpha=.22;x.fillStyle='#fff';const sh=(now*1.1%1)*W*1.3-W*.15;x.beginPath();x.moveTo(x1-sh,y);x.lineTo(x1-sh-34,y);x.lineTo(x1-sh-54,y+bh);x.lineTo(x1-sh-20,y+bh);x.fill();x.globalAlpha=1;x.restore();
    if(cur>ZG){x.save();x.globalCompositeOperation='lighter';const e=x.createRadialGradient(X(cur),y+bh/2,0,X(cur),y+bh/2,26);e.addColorStop(0,pt?'rgba(120,210,255,.75)':'rgba(255,190,90,.8)');e.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=e;x.fillRect(X(cur)-26,y-12,52,bh+24);x.restore()}}
  // ガラスの映り込み
  {const q=x.createLinearGradient(0,y,0,y+bh);q.addColorStop(0,'rgba(255,255,255,.42)');q.addColorStop(.42,'rgba(255,255,255,.1)');q.addColorStop(.45,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(255,255,255,.08)');x.fillStyle=q;x.fillRect(x0-6,y,W+w*.123+5,bh)}
  // 芯は打つ直前に脈打つ
  if(g&&g.ph===2&&!res){x.save();x.globalCompositeOperation='lighter';x.globalAlpha=.35+.3*Math.sin(now*18);const e=x.createRadialGradient(x1,y+bh/2,0,x1,y+bh/2,38);e.addColorStop(0,'#eafff0');e.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=e;x.fillRect(x1-38,y-16,76,bh+32);x.restore()}
  // カップまでの目安
  const need=pt?pinD()/full:pinD()*YD/full;if(need<=1.02&&need>.04){const q=X(Math.min(1,need));x.fillStyle='rgba(4,18,14,.6)';x.fillRect(q+1,5,2,y+bh-4);x.fillStyle='#fffdf2';x.fillRect(q-1,4,2,y+bh-3);const f=x.createLinearGradient(q,0,q+17,0);f.addColorStop(0,'#c22d1b');f.addColorStop(.5,'#f2654d');f.addColorStop(1,'#c93a26');x.fillStyle=f;x.beginPath();x.moveTo(q+1,4);x.quadraticCurveTo(q+9,1,q+17,6);x.quadraticCurveTo(q+12,11,q+17,15);x.quadraticCurveTo(q+9,12,q+1,16);x.fill()}
  if(g_tip&&!g){const q=X(Math.min(1,g_tip));x.fillStyle='#8dffb9';x.strokeStyle='#0b2a1f';x.lineWidth=1.5;x.beginPath();x.moveTo(q,y+bh+1);x.lineTo(q-7,y+bh+13);x.lineTo(q+7,y+bh+13);x.closePath();x.fill();x.stroke()}
  if(g){const needle=(q,al)=>{x.save();x.globalAlpha=al;x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=5;x.shadowOffsetX=1;const m=x.createLinearGradient(q-5,0,q+5,0);m.addColorStop(0,'#77827d');m.addColorStop(.35,'#ffffff');m.addColorStop(.6,'#dfe5e1');m.addColorStop(1,'#5a6661');x.fillStyle=m;x.beginPath();x.roundRect(q-4.5,y-7,9,bh+14,4);x.fill();x.shadowBlur=0;x.fillStyle='#e23a24';x.fillRect(q-1,y-3,2,bh+6);x.restore()};
    const p=res?res.p:g.p,v=g.ph===1?g.dir:-1;if(!res)for(const[k,a]of[[.035,.12],[.018,.25]])needle(X(p-v*k),a);if(g.ph===2)needleP(x,X(g.pw),y,bh);needle(X(p),1);
    const tx=res?(res.just?'ジャスト':res.p>0?'早い':'遅い')+(res.just?'':` ${Math.abs(res.p/ZG*100).toFixed(0)}%`):pt?(full*(g.ph===1?g.p:g.pw)).toFixed(1)+'m':Math.round(full*(g.ph===1?g.p:g.pw))+'y',q=clamp(res?X(p):X(g.ph===1?g.p:g.pw),46,w-52);
    x.font=res?'900 15px "Zen Kaku Gothic New",sans-serif':`700 21px ${FT}`;x.textAlign='center';const tw=x.measureText(tx).width+20;x.fillStyle=res?(res.just?'#ffe08a':'#e9efe9'):'rgba(10,28,24,.92)';x.beginPath();x.roundRect(q-tw/2,1,tw,top-6,6);x.fill();x.fillStyle=res?'#1a2a10':'#fff6d8';x.fillText(tx,q,(top-6)/2+(res?6.5:8))}}
function needleP(x,q,y,bh){x.fillStyle='#fff6d8';x.beginPath();x.moveTo(q,y-1);x.lineTo(q-6,y-9);x.lineTo(q+6,y-9);x.fill();x.fillRect(q-1,y-2,2,bh+4)}
const ctx2=(c,w,H,r)=>{c.width=Math.round(w*r);c.height=Math.round(H*r);const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);return x};
// クラブの絵
let clubK='';function drawClub(){const c=$('c-i'),w=c.clientWidth,H=c.clientHeight,t=CLUBS[club].t,a=CLUBS[club].a;if(!w)return;const ks=kit()[0],[wh,wm,wd]=[['#aab3bf','#2a2f38','#08090c'],['#ff9d92','#c4231c','#1a1b1e'],['#9fc6ff','#2756b4','#0a1737'],['#a9b0b3','#3d4246','#131516'],['#a9c2ee','#2c4d8c','#101c38'],['#f3d995','#7c1d2b','#22080d']][ks],k=club+','+w+','+ks;if(k===clubK)return;clubK=k;const x=ctx(c,w,H);x.scale(w/46,H/56);const m=x.createLinearGradient(4,30,40,54);m.addColorStop(0,'#fdfefd');m.addColorStop(.45,'#9fb0aa');m.addColorStop(.55,'#6d7f79');m.addColorStop(1,'#e2eae6');
  x.lineCap='round';x.strokeStyle='#3c4b47';x.lineWidth=4;x.beginPath();x.moveTo(41,2);x.lineTo(31,34);x.stroke();x.strokeStyle='#d7dfdb';x.lineWidth=2;x.stroke();
  if(t==='wood'){const b=x.createRadialGradient(15,35,2,20,42,20);b.addColorStop(0,wh);b.addColorStop(.35,wm);b.addColorStop(1,wd);x.fillStyle=b;x.beginPath();x.moveTo(33,33);x.bezierCurveTo(18,26,3,32,4,43);x.bezierCurveTo(5,53,28,54,33,48);x.closePath();x.fill();x.fillStyle=m;x.beginPath();x.moveTo(33,33);x.lineTo(37,36);x.lineTo(36,49);x.lineTo(32,49);x.closePath();x.fill();x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=1;x.beginPath();x.arc(17,41,11,3.6,4.9);x.stroke()}
  else if(t==='iron'){const h0=clamp((a-15)*.25,0,8);x.fillStyle=m;x.beginPath();x.moveTo(34,33);x.lineTo(33,50);x.quadraticCurveTo(20,56,7,51);x.quadraticCurveTo(2,42-h0,8,35-h0);x.quadraticCurveTo(12,32-h0,17,35-h0*.6);x.closePath();x.fill();x.strokeStyle='rgba(20,40,34,.55)';x.lineWidth=1;for(let i=0;i<5;i++){x.beginPath();x.moveTo(9,39+i*2.7);x.lineTo(29,40+i*2.4);x.stroke()}}
  else{x.fillStyle=m;x.beginPath();x.roundRect(5,40,30,11,3);x.fill();x.fillStyle='#d8402c';x.fillRect(18,40,2,5);x.strokeStyle='rgba(20,40,34,.5)';x.strokeRect(8,45,24,4)}}
let ballC=null;
function drawSpin(){drawClub();const c=$('spinc'),w=c.clientWidth;if(!w)return;const x=ctx(c,w,w),r=w/2-4,q=Math.min(2,devicePixelRatio||1);if(!ballC||ballC.w!==w){const o=document.createElement('canvas'),b=ctx2(o,w,w,q);ballC={w,o};b.beginPath();b.arc(w/2,w/2,r+3,0,7);b.fillStyle='rgba(10,28,24,.85)';b.fill();b.beginPath();b.arc(w/2,w/2,r,0,7);b.save();b.clip();const g0=b.createRadialGradient(w*.36,w*.3,2,w/2,w/2,r*1.05);g0.addColorStop(0,'#fff');g0.addColorStop(.55,'#eef1ee');g0.addColorStop(1,'#9fb0aa');b.fillStyle=g0;b.fillRect(0,0,w,w);
    for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){const u=(i+(j&1)*.5)*.165,v=j*.145,L=Math.hypot(u,v);if(L>.97)continue;const e=Math.sqrt(1-L*L),k=Math.asin(L)/Math.max(L,.01)*.78,a=w/2+u*k*r,d=w/2+v*k*r,s=r*.066*(.45+.55*e);b.fillStyle='rgba(70,95,88,.2)';b.beginPath();b.arc(a,d,s,0,7);b.fill();b.fillStyle='rgba(255,255,255,.75)';b.beginPath();b.arc(a+s*.25,d+s*.3,s*.62,0,7);b.fill()}b.restore()}
  x.drawImage(ballC.o,0,0,w,w);x.strokeStyle='rgba(18,60,48,.35)';x.lineWidth=1;x.beginPath();x.moveTo(w/2,9);x.lineTo(w/2,w-9);x.moveTo(9,w/2);x.lineTo(w-9,w/2);x.stroke();const a=w/2+spin[0]*r*.68,b=w/2-spin[1]*r*.68,m=x.createRadialGradient(a-2,b-3,1,a,b,8);m.addColorStop(0,'#ffb3a3');m.addColorStop(.4,'#e2432e');m.addColorStop(1,'#8f1c0e');x.fillStyle='rgba(0,0,0,.25)';x.beginPath();x.arc(a+1,b+2,8,0,7);x.fill();x.fillStyle=m;x.beginPath();x.arc(a,b,7.5,0,7);x.fill();
  const t=[];if(spin[1]<-.2)t.push('バック');if(spin[1]>.2)t.push('トップ');if(spin[0]<-.2)t.push('左曲げ');if(spin[0]>.2)t.push('右曲げ');$('spint').textContent=t.join('・')||'打点'}
// 風向計
let dialC=null;
function drawWind(){const c=$('wind'),w=c.clientWidth;if(!w)return;const x=ctx(c,w,w),q=Math.min(2,devicePixelRatio||1),R0=w/2-2,s=w/96;if(!dialC||dialC.w!==w){const o=document.createElement('canvas'),b=ctx2(o,w,w,q);dialC={w,o};const C=w/2,ring=b.createLinearGradient(0,0,w,w);ring.addColorStop(0,'#fbfaf2');ring.addColorStop(.4,'#8f9d96');ring.addColorStop(.6,'#46554f');ring.addColorStop(1,'#c9d1cb');b.fillStyle=ring;b.beginPath();b.arc(C,C,R0,0,7);b.fill();const f=b.createRadialGradient(C,C*.6,2,C,C,R0);f.addColorStop(0,'#2f4d44');f.addColorStop(1,'#0a1c18');b.fillStyle=f;b.beginPath();b.arc(C,C,R0-3.5*s,0,7);b.fill();for(let i=0;i<24;i++){const a=i*.2618,m=i%6===0;b.strokeStyle=m?'#e3c078':'rgba(250,246,234,.45)';b.lineWidth=m?2*s:1;b.beginPath();b.moveTo(C+Math.sin(a)*(R0-6*s),C-Math.cos(a)*(R0-6*s));b.lineTo(C+Math.sin(a)*(R0-(m?12:9)*s),C-Math.cos(a)*(R0-(m?12:9)*s));b.stroke()}}
  x.drawImage(dialC.o,0,0,w,w);const d=new V3();world.cam.getWorldDirection(d);const ca=Math.atan2(d.x,-d.z),a=Math.atan2(wind[0],wind[1])-ca,m=Math.hypot(...wind),L=m>5?['#ffb09f','#e0452f']:m>3?['#ffeab0','#e0ad3e']:['#ffffff','#b9cabf'];x.save();x.translate(w/2,w/2);x.rotate(a);x.scale(s,s);x.shadowColor='rgba(0,0,0,.6)';x.shadowBlur=4;x.shadowOffsetY=2;for(const k of[0,1]){const e=k?1:-1;x.fillStyle=L[k];x.beginPath();x.moveTo(0,-36);x.lineTo(e*13,-17);x.lineTo(0,-21);x.closePath();x.fill();x.fillStyle=L[k];x.beginPath();x.moveTo(0,36);x.lineTo(e*5,32);x.lineTo(e*5,21);x.lineTo(0,21);x.closePath();x.fill()}x.restore();
  x.fillStyle='#fffdf2';x.textAlign='center';x.font=`700 ${27*s}px ${FT}`;x.shadowColor='#04120e';x.shadowBlur=5;x.fillText(m.toFixed(1),w/2,w/2+7*s);x.font=`600 ${13*s}px ${FT}`;x.fillText('m/s',w/2,w/2+18*s);x.shadowBlur=0}
let mapB=null,mapH=null;
function drawMap(){const c=$('map'),W=c.clientWidth,H=c.clientHeight;if(!h)return;if(mapH!==h){mapH=h;const n=document.createElement('canvas');n.width=h.W;n.height=h.D;const x=n.getContext('2d'),im=x.createImageData(h.W,h.D);for(let j=0;j<h.D;j++)for(let i=0;i<h.W;i++){const k=((h.D-1-j)*h.W+i)*4,s=(j*h.W+i)*4,f=h.sd[s],q=h.sd[s+1],b=h.sd[s+2],w=h.sd[s+3],t=h.sd2[(j*h.W+i)*2];const pq=h.pth[j*h.W+i],i1=Math.min(h.W-1,i+1),j1=Math.min(h.D-1,j+1),lt=clamp(1+((h.ht[j*h.W+i]-h.ht[j*h.W+i1])+(h.ht[j1*h.W+i]-h.ht[j*h.W+i])*-.8)*1.5+(b<0?-.12*(b>-1.6):0),.62,1.35)*(f<0&&q>1?(Math.sin((i*.5+j)*.35)>0?1.05:.96):1);const C=(w<0?(h.H.sea?[24,92-Math.max(-34,w),132-Math.max(-30,w)*.6]:[30,96,128]):b<0?[238,225,188]:q<0?[158,205,104]:pq<0?[176,172,160]:t<0||f<0?[96,158,62]:f<17?[62,112,46]:[40,78,36]).map(v=>v*(w<0?1:lt));im.data.set([...C,255],k)}x.putImageData(im,0,0);for(const t of h.trees)if(!t.far&&t.k!=='bush'){const a=t.x-h.x0,b=h.d1-t.d;x.fillStyle='rgba(8,26,12,.4)';x.beginPath();x.arc(a+1.4,b+1.4,3.4,0,7);x.fill();x.fillStyle='#234a22';x.beginPath();x.arc(a,b,3.2,0,7);x.fill();x.fillStyle='rgba(120,165,80,.45)';x.beginPath();x.arc(a-.9,b-.9,1.5,0,7);x.fill()}mapB=n}
  if(!W)return;const x=ctx(c,W,H);const pd=26,y0=-pd,y1=h.P.at(-1)[1]+pd,xs=h.P.map(p=>p[0]),k=Math.min(H/(y1-y0),W/(Math.max(...xs)-Math.min(...xs)+56)),mx=(Math.max(...xs)+Math.min(...xs))/2,X=q=>W/2+(q-mx)*k,Y=d=>H/2-(d-(y0+y1)/2)*k;x.save();x.beginPath();x.roundRect(0,0,W,H,14);x.clip();x.fillStyle='#26482a';x.fillRect(0,0,W,H);x.imageSmoothingQuality='high';x.drawImage(mapB,X(h.x0),Y(h.d1),h.W*k,h.D*k);
  if(ball&&R){if(state==='aim'&&predicted&&!isPutt()){x.strokeStyle='#ffe07a';x.lineWidth=2;x.setLineDash([4,3]);x.beginPath();x.moveTo(X(ball.x),Y(ball.d));x.lineTo(X(predicted.x),Y(predicted.d));x.stroke();x.setLineDash([]);x.beginPath();x.arc(X(predicted.x),Y(predicted.d),4,0,7);x.stroke()}
   if(R.pt)pty?.members().forEach((p,i)=>{const q=!p.me&&R.pt.seen[p.id];if(!q||q.x===undefined)return;x.fillStyle=COL4[i];x.strokeStyle='#0a1c18';x.lineWidth=1.5;x.beginPath();x.arc(X(q.x),Y(q.d),3.2,0,7);x.fill();x.stroke()});
   const O=mpOther();if(O){x.fillStyle=O.col;x.strokeStyle='#0a1c18';x.lineWidth=1.5;x.beginPath();x.arc(X(O.x),Y(O.d),3.2,0,7);x.fill();x.stroke()}
   x.fillStyle='#f2503d';const a=X(h.pin[0]),b=Y(h.pin[1]);x.fillRect(a-.75,b-11,1.5,11);x.beginPath();x.moveTo(a,b-12);x.lineTo(a+8,b-9);x.lineTo(a,b-5);x.fill();x.fillStyle=R.mp?COL[R.mp.cur]:'#fff';x.strokeStyle='#0a1c18';x.lineWidth=1.5;x.beginPath();x.arc(X(ball.x),Y(ball.d),3.6,0,7);x.fill();x.stroke()}x.restore()}

// ---------- 入力 ----------
$('swing').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();press()});$('swing').addEventListener('click',e=>{if(e.detail===0)press()});
const chClub=k=>{if(state!=='aim')return;g_tip=null;if(isPutt()&&lie()===S.GREEN){rangeI=clamp(rangeI-k,0,4)}else club=clamp(club+k,strokes===0?0:1,12);if(isPutt())spin=[0,0];snd.tick(600+club*20,.05);refresh()};
btn('c-up',()=>chClub(-1));btn('c-dn',()=>chClub(1));
const togTop=()=>{if(state!=='aim')return;top=!top;$('b-top').classList.toggle('on',top)},togPow=()=>{if(state!=='aim'||isPutt())return;if(!power&&R.pow<=0){say('強振はもう残っていません。');return}power=!power;g_tip=null;refresh()};
btn('b-top',togTop);btn('b-pow',togPow);btn('b-cad',caddie);btn('b-menu',()=>{if(state==='aim'||state==='wait'||state==='cpu')ACT.menu()});
for(const[i,k]of[['al',-1],['ar',1]]){const b=$(i);b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys['_'+i]=k});for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>keys['_'+i]=0);b.addEventListener('click',e=>{if(e.detail===0&&state==='aim'){aim+=k*.02;refresh()}})}
const sp=e=>{if(state!=='aim')return;const r=$('spinc').getBoundingClientRect();let a=((e.clientX-r.left)/r.width*2-1)/.68,b=-((e.clientY-r.top)/r.height*2-1)/.68;const l=Math.hypot(a,b);if(l>1){a/=l;b/=l}spin=[Math.abs(a)<.12?0:a,Math.abs(b)<.12?0:b];drawSpin()};
$('spinc').addEventListener('pointerdown',e=>{e.stopPropagation();$('spinc').setPointerCapture(e.pointerId);sp(e)});$('spinc').addEventListener('pointermove',e=>{if(e.buttons)sp(e)});
$('gl').addEventListener('pointerdown',e=>{snd.start();if(state==='intro'){press();return}if(state==='gauge'||state==='cpu'){press();return}drag={x:e.clientX,a:aim};if(state==='fly')speed=3});
addEventListener('pointermove',e=>{if(drag&&state==='aim'){aim=drag.a+(e.clientX-drag.x)*(isPutt()?.0011:.0022);g_tip=null;refresh()}});addEventListener('pointerup',()=>{drag=null;speed=1});addEventListener('pointercancel',()=>{drag=null;speed=1});
$('gl').addEventListener('wheel',e=>{e.preventDefault();if(state==='aim'&&Math.abs(e.deltaY)>8&&performance.now()-(chClub.t||0)>130){chClub.t=performance.now();chClub(Math.sign(e.deltaY))}},{passive:false});
addEventListener('keydown',e=>{if(e.target.tagName==='INPUT')return;if(screen.innerHTML){if(e.key==='Escape'&&state==='pause')ACT.back();return}const k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k===' '||k==='enter'&&e.target.tagName!=='BUTTON'){if(!e.repeat){if(state==='fly')speed=3;else press()}e.target.blur?.();return}keys[k]=1;if(e.repeat&&k!=='arrowup'&&k!=='arrowdown')return;
  if(k==='arrowup')chClub(-1);if(k==='arrowdown')chClub(1);if(k==='v')togTop();if(k==='p')togPow();if(k==='c')caddie();if(k==='escape'&&(state==='aim'||state==='wait'||state==='cpu'))ACT.menu();if('wasd'.includes(k)&&state==='aim'&&!isPutt()){spin=[clamp(spin[0]+(k==='d')*.25-(k==='a')*.25,-1,1),clamp(spin[1]+(k==='w')*.25-(k==='s')*.25,-1,1)];const l=Math.hypot(...spin);if(l>1)spin=spin.map(q=>q/l);drawSpin()}});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=0;if(e.key===' ')speed=1});addEventListener('blur',()=>{keys={};speed=1;drag=null});

// ---------- カメラ ----------
const ground=(x,z,m)=>h.surface(x,-z)===S.WATER?Math.max(h.waterF(x,-z)[1]?.lvl??0,h.height(x,-z))+m:h.raw(x,-z)+m;
const setW=(px,py,pz,lx,ly,lz,f)=>{want.p.set(px,py,pz);want.l.set(lx,ly,lz);want.f=f};
function camera(dt){const asp=world.cam.aspect,nar=asp<.8;let k=6;
  if(state==='title'||!R){titleT+=dt;const P=h.P,L=P.length-1,u=(Math.sin(titleT*.045-1.2)*.5+.5)*.72+.1,i=Math.floor(u*L),f=u*L-i,a=P[i],b=P[Math.min(L,i+1)],x=lerp(a[0],b[0],f),d=lerp(a[1],b[1],f),q=P[Math.min(L,i+9)];const sx=h.H.sea?(h.H.sea.side==='L'?18:-18):0;setW(x+sx,ground(x,-d,24),-d+10,q[0]-sx*.8,h.height(q[0],q[1])+5,-q[1]-20,46);k=snap?99:1.6}
  else if(state==='intro'){intro.t+=dt;const u=ss(intro.t/intro.d),P=h.P,L=P.length-1,t=(1-u)*L,i=Math.floor(t),f=t-i,a=P[i],b=P[Math.min(L,i+1)],x=lerp(a[0],b[0],f),d=lerp(a[1],b[1],f),H=lerp(h.H.par===3?11:17,2.2,Math.pow(u,3)),bk=lerp(26,5,u);const q=P[Math.min(L,Math.round(t)+7)];let gy=-99;for(const e of[-30,-15,0,8,18,32,48,64])gy=Math.max(gy,h.height(x,d-bk+e));setW(x,gy+H,-(d-bk),lerp(h.pin[0],q[0],ss(u*1.6)),lerp(h.pinY+1,h.height(q[0],q[1])+1.5,ss(u*1.6)),-lerp(h.pin[1],q[1],ss(u*1.6)),nar?58:46);k=5;
    if(intro.t>=intro.d){ready();if(state==='aim'&&!R.mp?.cpu&&(!R.i||Math.random()<.3))speak(me(),'tee',{text:false});cadHello();snap=true;refresh();if(R.mp)mpCall();else if(R.i===0&&!store.seen){store.seen=1;persist();say((matchMedia('(pointer:coarse)').matches?'':'スペースキーか')+'「ショット」ボタンを3回。左で強さ、右の白線で打ちます。',9)}}}
  else if(state==='aim'||state==='wait'||state==='cpu'||state==='rem'||state==='gauge'||state==='swing'||(state==='fly'&&!fl.pt&&ball.t<Math.min(1.5,fl.tl*.36))){const s=Math.sin(aim),c=Math.cos(aim),y=h.height(ball.x,ball.d);
    if(top&&state==='aim'){const T=isPutt()?{x:h.pin[0],d:h.pin[1]}:predicted||{x:h.pin[0],d:h.pin[1]},D=isPutt()?pinD()*.6+3:Math.min(Math.hypot(T.x-ball.x,T.d-ball.d),60)+12;setW(T.x-s*D*.62,h.height(T.x,T.d)+D*1.15,-(T.d-c*D*.62),T.x+s*4,h.height(T.x,T.d),-(T.d+c*4),46);k=5}
    else if(isPutt()){const d=pinD(),b=nar?3.7:3.2,r=.62;const px=ball.x-s*b+c*r,pd=ball.d-c*b-s*r;setW(px,Math.max(y+1.35,ground(px,-pd,.75)),-pd,ball.x+s*Math.min(d*.55,7),y+lerp(.05,h.height(ball.x+s*d,ball.d+c*d)-y,.5),-(ball.d+c*Math.min(d*.55,7)),nar?56:44);k=9}
    else{const b=nar?5.8:4.7,r=nar?.1:.45,px=ball.x-s*b+c*r,pd=ball.d-c*b-s*r,gy=Math.max(y,h.height(px,pd));const fw=14,lx=ball.x+s*fw,ld=ball.d+c*fw,ly=y+clamp((h.height(ball.x+s*60,ball.d+c*60)-y)*.22,-1.6,2.2)-(nar?.55:.55);
      if(state==='fly'){const q=ss(ball.t/.5),B=ball;setW(ball.sx-s*b+c*r,h.height(ball.sx-s*b,ball.sd-c*b)+1.75,-(ball.sd-c*b-s*r),lerp(ball.sx+s*fw,B.x,q),lerp(ly,B.y,q),-lerp(ball.sd+c*fw,B.d,q),nar?56:46);k=12}
      else{setW(px,gy+1.75,-pd,lx,ly,-ld,nar?56:46);k=9}}}
  else if(state==='after'&&gf&&(fl.holed&&tShot>1.1||!fl.holed&&fl.mood==='sad'&&tShot>1.2)){if(!fl.re){fl.re=1;if(fl.holed)$('dist').style.opacity=0;snap=true}const s=Math.sin(aim),c=Math.cos(aim),G=gf.g.position,bx=G.x-c*.65,bz=G.z-s*.65,q=.35+tShot*.06;let mx=0;if(cadOn()){const vl=Math.hypot(c*3+s*q*3,s*3-c*q*3),vx=(c*3+s*q*3)/vl,vz=(s*3-c*q*3)/vl,rx=vz,rz=-vx,w=nar?.62:.95;if(!fl.cadP){const x=bx+rx*w-vx*.1,z=bz+rz*w-vz*.1;fl.cadP=[x,h.height(x,-z),z]}mx=nar?.31:.45;setW(bx+rx*mx+(c*3+s*q*3)*(nar?1.18:1.06),G.y+1.28,bz+rz*mx+(s*3-c*q*3)*(nar?1.18:1.06),bx+rx*mx,G.y+(nar?.82:.92),bz+rz*mx,nar?48:37);k=8}else setW(bx+c*3+s*q*3,G.y+1.25,bz+s*3-c*q*3,bx,G.y+1,bz,nar?46:36);k=8}
  else if(state==='fly'||state==='after'){const e=fl.end,B=ball,v=B.v,hv=Math.hypot(v[0],v[2]);
    if(fl.pt){const dp=Math.hypot(B.x-h.pin[0],B.d-h.pin[1]),s=Math.sin(aim),c=Math.cos(aim);if((e.mode==='in'&&dp<1.6||fl.close)&&pinD0>1.2){if(!fl.close){fl.close=1;snap=true}const px=h.pin[0]+c*1.05+s*.75,pd=h.pin[1]-s*1.05+c*.75;setW(px,ground(px,-pd,.5),-pd,h.pin[0],h.pinY+.02,-h.pin[1],38)}
      else{const px=B.x-s*2.7+c*.5,pd=B.d-c*2.7-s*.5;setW(px,Math.max(B.y+1.1,ground(px,-pd,.7)),-pd,lerp(B.x,h.pin[0],.35),B.y,-lerp(B.d,h.pin[1],.35),44);k=4}}
    else{const tr=fl.tl-B.t;if(!fl.land&&(tr<1.7||B.bounces)&&fl.tl>1.6){fl.land=landCam();snap=true}
      if(fl.land){const L=fl.land,gn=Math.hypot(B.x-e.x,B.d-e.d);if(!L.near&&B.mode!=='fly'&&hv<2.2&&gn<5&&fl.tl>1){L.near=1}const z=L.near?.78:1;setW(lerp(B.x,L.x,z),lerp(B.y+1.4,L.y,z),lerp(-B.d,-L.d,z),B.x,B.y+.1,-B.d,L.near?34:42);k=L.near?2.2:7;want.p.y=Math.max(want.p.y,ground(want.p.x,want.p.z,1))}
      else{const q=Math.max(hv,.01),s=hv>1?v[0]/q:Math.sin(aim),c=hv>1?v[2]/q:Math.cos(aim),b=fl.tl<1.6?6:11,px=B.x-s*b,pd=B.d-c*b;setW(px,Math.max(B.y+(fl.tl<1.6?1.6:2.6),ground(px,-pd,1.6)),-pd,B.x+s*3,B.y-.2,-(B.d+c*3),48);k=3.4}}}
  if(snap){cam.p.copy(want.p);cam.l.copy(want.l);cam.f=want.f;snap=false}else{const a=1-Math.exp(-k*dt),b=1-Math.exp(-Math.max(k,9)*dt);cam.p.lerp(want.p,a);cam.l.lerp(want.l,state==='title'?a:b);cam.f=lerp(cam.f,want.f,a)}
  const C=world.cam;C.position.copy(cam.p);if(state!=='title'){const gy=ground(cam.p.x,cam.p.z,.35);if(C.position.y<gy)C.position.y=gy}C.lookAt(cam.l);let F=cam.f;if(shake.t<.45&&!RM){shake.t+=dt;const e=Math.exp(-shake.t*11)*shake.k;C.rotateZ(Math.sin(shake.t*92)*e*.010);C.rotateX(Math.sin(shake.t*71+1)*e*.012);F*=1-.085*e}if(Math.abs(C.fov-F)>.01){C.fov=F;C.updateProjectionMatrix()}}
let pinD0=9;const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
function landCam(){const e=fl.end,s0=Math.atan2(e.x-ball.sx,e.d-ball.sd);let best=null,bs=-1e9;for(const a of[2.6,-2.6,2.2,-2.2,1.6,-1.6,3.14,.9,-.9])for(const r of[9,13,18]){const x=e.x+Math.sin(s0+a)*r,d=e.d+Math.cos(s0+a)*r;let v=-r*.12-Math.abs(Math.abs(a)-2.4)*1.2;const y=ground(x,-d,2.3+r*.1);let nt=99;for(let i=0;i<=8;i++){const t=i/8,qx=lerp(x,e.x,t),qd=lerp(d,e.d,t);for(const T of h.near(qx,qd))nt=Math.min(nt,Math.hypot(T.x-qx,T.d-qd));if(h.raw(qx,qd)>lerp(y,e.y,t)+.1&&i<8)v-=8}if(nt<5)v-=(5-nt)*3;if(e.mode==='in'||Math.hypot(e.x-h.pin[0],e.d-h.pin[1])<25)v+=Math.cos(Math.atan2(h.pin[0]-x,h.pin[1]-d)-Math.atan2(e.x-x,e.d-d))*2;if(v>bs){bs=v;best={x,y,d}}}return best}

// ---------- ループ ----------
let last=0,fpsN=0,fpsT=0,pr=1,uiT=0;
function tick(now){requestAnimationFrame(tick);const dt=Math.min(.05,(now-last)/1000||.016);last=now;if(!h||state==='load')return;step(dt);
  if(document.visibilityState==='visible'){fpsN++;fpsT+=dt;if(fpsT>2.2){const f=fpsN/fpsT,m=Math.min(devicePixelRatio||1,coarse?1.6:2);if(f<34&&pr>.55){pr=Math.max(.55,pr*.82);size()}else if(f>57&&pr<m&&!tick.dn){pr=Math.min(m,pr*1.1);size()}if(f<34)tick.dn=1;fpsN=fpsT=0}}}
// ---------- 1打30秒の持ち時間 ----------
// 人どうしの対戦だけで使う。時間切れになると、いまの向きのまま自動で打つ
const LIMIT=30,clkOn=()=>!!R&&(!!R.pt||!!R.mp&&!R.mp.cpu)&&!remote();
function clock(dt){const e=$('clk'),t=performance.now(),q=clock.q||(clock.q={});const w=Math.max(dt,Math.min(1.2,(t-(clock.w||t))/1e3));clock.w=t;if(!clkOn()||state!=='aim'&&state!=='gauge'&&state!=='pause'){if(!e.hidden)e.hidden=true;return}
  const k=[R.seed,R.i,R.mp?R.mp.cur:0,strokes].join();if(q.k!==k){q.k=k;q.t=LIMIT;q.n=LIMIT}if(state==='gauge'&&g?.cpu){e.hidden=true;return}q.t=Math.max(0,q.t-w);const n=Math.ceil(q.t);if(e.hidden||n!==q.n){q.n=n;e.hidden=false;e.textContent=n;e.classList.toggle('hot',n<=10);if(n<=10&&n>0&&state!=='gauge')snd.tick(n<=3?1320:940,.1)}
  if(q.t<=0&&state!=='gauge'&&!net?.full())autoShot()}
function autoShot(){if(state==='pause')ACT.back();if(state!=='aim')return;const d=pinD(),z=zone();top=false;power=false;spin=[0,0];state='gauge';g={ph:1,p:0,dir:1,pw:0,cpu:{pw:isPutt()?clamp((d*1.04+.25)/PUTR[rangeI],.05,.97):clamp(d*YD/carry(club),.08,.9),p:(Math.random()<.5?-1:1)*z*(1.4+Math.random()*1.2)}};snd.start1();say('時間切れ。自動で打ちます。',2.4);refresh()}
// 画面を裏に回しても、対戦相手を待たせないように進める
setInterval(()=>{if(!document.hidden||!R||!net&&!pty||!h||state==='load')return;const f=world.render;world.render=()=>{};try{for(let i=0;i<30&&R&&state!=='load';i++)step(1/30)}finally{world.render=f}},1000);
function step(dt){
  if(state==='aim'){const a=(keys.arrowright?1:0)-(keys.arrowleft?1:0)+(keys._al||0)+(keys._ar||0);if(a){step.h=(step.h||0)+dt;aim+=a*dt*(isPutt()?.09:.2)*Math.min(3.2,.4+step.h*1.8);g_tip=null;refresh()}else step.h=0}
  if(state==='gauge'){const v=isPutt()?.82:.9;if(g.ph===1){g.p+=g.dir*v*dt;if(g.cpu&&g.p>=g.cpu.pw){g.pw=g.p=g.cpu.pw;g.ph=2;g.dir=-1;snd.set(g.p);refresh()}else if(g.p>=1){g.p=1;g.dir=-1}if(g.ph===2){}else if(g.dir<0&&g.p<=.03){g=null;state='aim';anim={ph:'addr',amp:1};refresh()}else{anim.ph='back';anim.amp=g.p;anim.u=ss(g.p/.4)}}
    else{g.p-=v*1.06*dt;const V=v*1.06,D=gf.downDur(g.pw),k=Math.max(1,D/(g.pw/V)),t=g.p/V*k,e=.035;anim.ph='down';anim.amp=g.pw;anim.tau=t>0?t+e:e*Math.exp(t/e);if(!isPutt()&&!g.sw&&anim.tau<.2){g.sw=1;snd.whoosh(g.pw,.05)}if(g.cpu&&g.p<=g.cpu.p)impact(g.cpu.p);else if(g.p<-ZG)impact(-ZG)}if(g)drawGauge()}
  clock(dt);if(R?.mp)mpStep(dt);ptyStep(dt);
  if(state==='swing'){tShot+=dt;anim.tau-=dt*(anim.rate||1);if(anim.tau<=0){tShot=0;anim.ph='thru';anim.t=0;anim.tau=0;pinD0=pinD();contact()}}
  if(state==='fly'&&fl.stop>0)fl.stop-=dt;
  else if(state==='fly'||state==='after'){tShot+=dt;anim.t=(anim.t||0)+dt;
    if(state==='fly'){fl.acc+=dt*speed;while(fl.acc>=DT&&(ball.mode==='fly'||ball.mode==='roll')){ball.step(DT);fl.acc-=DT;if(ball.mode!=='water'&&h.sdAt(3,ball.x,ball.d)>1.2&&h.surface(ball.x,ball.d)<S.WATER)fl.last={x:ball.x,d:ball.d}}
      if(ball.ev.length)events();const n=Math.hypot(...ball.v);if(n>.02){const ax=new V3(-ball.v[2],0,-ball.v[0]).normalize();fl.sp={ax,a:-Math.min(.9,n*dt/.0214*.4)}}else fl.sp=null;
      if(!fl.pt){snd.gust(.12+Math.min(.3,ball.speed()*.006)+Math.hypot(...wind)*.05);big('',Math.round(Math.hypot(ball.x-origin.x,ball.d-origin.d)*YD),'y');$('d-sub').textContent=ball.mode==='fly'?`高さ ${Math.max(0,ball.y-h.height(ball.x,ball.d)).toFixed(0)}m`:'ラン'}
      if(ball.mode==='rest'||ball.mode==='in'||ball.mode==='water')finish()}
    else if(tShot>(fl.holed?3.7:fl.next?2.7:fl.pt?1.3:2.3)){if(R.mp)mpNext();else if(fl.holed)holeSheet();else{fl.next?.();if(strokes>=h.H.par+7){strokes=h.H.par+8;msg('ギブアップ','次のホールへ','bad',2);const f=fl;fl={...f,holed:true,next:null};R.sc[R.i]=strokes;R.riv.forEach((a,i)=>a[R.i]??=0);tShot=1.6;if(sv()){store.save=R.i>=R.order.length-1?null:{...R,i:R.i+1};persist()}}else{state='aim';setupShot();ptyPos();cadHello()}}}}
  // ゴルファー
  if(gf&&R){const af=state==='after',m=af&&fl?.mood,c=m==='happy'?ss((tShot-.2)/.4):0,sd=m==='sad'?ss((tShot-.2)/.6):0,P=gf.g.position,cp=world.cam.position,fy=Math.atan2(cp.x-P.x,cp.z-P.z)-gf.g.rotation.y-Math.PI/2,tee=!strokes||anim.tee;if(state==='aim'||state==='wait'||state==='cpu')anim.tee=!strokes;
    // 視線: 構えでは球と目標を交互に、打った後は球を追う
    const lk=state==='aim'&&!isPutt()?ss(Math.sin(gf.t*.62)*4-2.6):state==='aim'?ss(Math.sin(gf.t*.8)*4-2.2):0;if(c||sd)gf.gaze=cp.clone();else if(lk>.5)gf.gaze=new V3(ball.x+Math.sin(aim)*60,P.y+3,-ball.d-Math.cos(aim)*60);else gf.gaze=new V3(ball.x,ball.y,-ball.d);
    gf.update(state==='fly'&&fl.stop>0?dt*.08:dt,{ph:anim.ph,amp:anim.amp,tau:anim.tau,t:anim.t,u:anim.u,idle:state==='aim'||state==='wait'||state==='cpu'?1:0,up:tee?.024:0,cele:c,sad:sd,et:Math.max(0,tShot-.15),faceY:Math.atan2(Math.sin(fy),Math.cos(fy)),headY:lk*1.05})}
  {const q=state==='fly'||state==='after'||state==='swing';if(step.lo!==q){step.lo=q;$('say').classList.toggle('lo',q)}}camera(dt);cadStep(dt);const tg=R&&isPutt()&&(state==='aim'||state==='cpu'||state==='gauge'||state==='fly')?1:0;gridOn=lerp(gridOn,tg,1-Math.exp(-5*dt));world.U.grid.value=gridOn;
  const mk=state==='aim'||state==='cpu'||state==='gauge';world.line.visible=mk&&!!R;if(!mk)world.tgt.visible=world.beam.visible=false;
  if(ball&&R){world.ball.visible=ball.mode!=='water';world.setBall(ball.x,ball.mode==='in'?h.pinY-.1:ball.y,ball.d,state==='fly'?fl.sp:null,ball.mode==='fly');if(state==='fly'&&!fl.pt&&ball.mode==='fly'){step.tr=(step.tr||0)+dt*speed;if(step.tr>.025){step.tr=0;world.trailAdd()}}}else world.ball.visible=false;
  uiT+=dt;if(R&&uiT>.12){uiT=0;drawWind();if(state==='fly')drawMap()}
  const f=R&&gf?new V3(ball.x,ball.y,-ball.d):new V3(0,0,0);if(R&&gf&&f.distanceTo(gf.g.position)>4&&(state==='after'||ball.y-h.height(ball.x,ball.d)>4||world.cam.position.distanceTo(gf.g.position)<12))f.copy(gf.g.position);world.render(dt,f)}
function size(){world.resize(innerWidth,innerHeight,pr);if(R&&h){drawSpin();drawGauge();drawMap()}}
addEventListener('resize',()=>world&&size());

// ---------- 起動 ----------
CHARS.forEach(c=>c.img=`assets/ch/${c.id}_face.webp`);
let lowG=false;
// ギアの刻印に使う書体。届かなくても4秒で先へ進む
const fontsUp=Promise.race([Promise.all([['700 20px "Barlow Condensed"','CX10'],['400 20px "Zen Antique"','匠鍛金彩']].map(a=>document.fonts?.load(...a))).catch(()=>{}),new Promise(r=>setTimeout(r,4000))]);
async function boot(d){if(d?.store)store={...store,...d.store};store.ch=clamp(store.ch|0,0,3);
  try{const low=coarse||new URLSearchParams(location.search).has('low');pr=Math.min(devicePixelRatio||1,low?1.3:1.5);world=new World($('gl'),low);let a=0,b=0;const u=()=>$('load-b').value=(a*.7+b*.2);golfers=CHARS.map(c=>new Golfer(c));await fontsUp;await Promise.all([golfers[store.ch].load(low),world.load(p=>{a=p;u()}),snd.load(p=>{b=p;u()}),Promise.all(['700 20px "Zen Kaku Gothic New"','900 20px "Zen Kaku Gothic New"'].map(f=>document.fonts?.load(f,'0番ホール'))).catch(()=>{})]);
    snd.muted=store.mute;snd.music=store.music;snd.voiceOn=store.voice;golfers.forEach(q=>{q.g.visible=false;world.scene.add(q.g)});world.scene.add(cad.g);lowG=low;await frame();await setScene([9,10,12][Math.random()*3|0]);$('load-b').value=1;size();world.grass.visible=true;snap=true;title();{const c=cleanCode((location.hash.match(/room=(\d{6})/)||[])[1]);const c5=(location.hash.match(/party=(\d{5})(?!\d)/)||[])[1];if(c5){pCode=c5;history.replaceState(null,'',location.pathname+location.search);ptyPage('p');say2('招待された部屋番号が入っています。名前とプレイヤーを選んで「入る」を押してください。')}else if(c){joinCode=c;history.replaceState(null,'',location.pathname+location.search);vso();say2('招待された部屋番号が入っています。名前とプレイヤーを選んで「入る」を押してください。')}}requestAnimationFrame(tick);setTimeout(()=>busy('',false),120)}
  catch(e){console.error(e);$('load-t').textContent='3D表示を開始できませんでした。WebGL2 に対応したブラウザで開いてください。';$('load-b').hidden=true}}
boot();
// 動作確認用
self.__golf={get net(){return net},get pty(){return pty},get state(){return state},get R(){return R},get ball(){return ball},get strokes(){return strokes},get h(){return h},get fl(){return fl},get g(){return g},step,press,impact,caddie,ACT,sim:simulate,set aim(v){aim=v;refresh()},get aim(){return aim},get club(){return club},set club(v){club=v;refresh()},get world(){return world},snd,get anim(){return anim},get gf(){return gf},get tip(){return g_tip},cad,cadSay,AIB,place(x,d){ball.place(x,d);strokes=Math.max(1,strokes);setupShot()},zone,wind:()=>wind};
