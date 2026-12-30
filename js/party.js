// 2〜4人が同時にまわるストロークプレーの通信(PeerJS / WebRTC)
// 各自が「自分の状態」に版番号を付けて配り、受け取った人が残りの人へ回す。
// 誰と誰が直接つながっているかによらず全員に届くので、部屋を作った人が抜けても続けられる
import {okKit} from './gear.js';
import {num,cleanName,cleanShot,LENS} from './net.js';
import {loadLib} from './room.js';
const PRE='shiosai-golf-',MAX=12000,SLOTS=12,FULL=4;
const rnd=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(v=>'abcdefghijklmnopqrstuvwxyz234567'[v&31]).join('');
const opts=()=>({debug:0,...(self.GOLF_PEER||{})}),now=()=>performance.now();
const code5=()=>String(10000+crypto.getRandomValues(new Uint32Array(1))[0]%90000);
export const cleanCode5=s=>String(s??'').normalize('NFKC').replace(/\D/g,'').slice(0,5);
const arr=(a,n,f)=>Array.isArray(a)?a.slice(0,n).map(f):[];
// 届いた値は信用せず、範囲を確かめて作り直す
function cleanState(g){if(!g||typeof g!=='object')return null;const q={n:cleanName(g.n),ch:num(g.ch,0,3)|0,k:okKit(g.k),h:num(g.h,0,17)|0,sc:arr(g.sc,18,v=>num(v,0,30)|0),s:num(g.s,0,30)|0,b:[num(g.b?.[0],-2e3,2e3),num(g.b?.[1],-2e3,2e3)],bn:num(g.bn,0,1e4)|0,dn:!!g.dn,left:!!g.left,fin:!!g.fin,to:typeof g.to==='string'?g.to.slice(0,60):''};
  if(g.sh&&typeof g.sh==='object'){const c=cleanShot({n:1,o:g.sh.o,ps:g.sh.ps,e:['rest',0,0]});if(c)q.sh={n:num(g.sh.n,0,1e4)|0,h:num(g.sh.h,0,17)|0,o:c.o,ps:c.ps,w:[num(g.sh.w?.[0],-30,30),num(g.sh.w?.[1],-30,30)]}}
  const r=g.room;if(r&&typeof r==='object')q.room={st:r.st==='play'?'play':'wait',len:LENS.includes(r.len)?r.len:'3',seed:num(r.seed,0,1e9)|0,ids:arr(r.ids,FULL,v=>String(v).slice(0,60)),at:Number.isFinite(r.at)?num(r.at,0,99)|0:null,pub:!!r.pub};return q}

export class Party{
  // pub: 世界の誰かと / code: その番号の部屋へ入る / どちらもなければ、仲間を呼ぶ部屋を作る
  constructor({pub=false,code='',len='3',me}){Object.assign(this,{pub,code,len,on:{},L:new Map(),S:new Map(),bad:new Map(),st:'open',role:'',v:0,g:{...me,h:0,sc:[],s:0,b:[0,0]}});
    if(!pub){if(code)this.want=PRE+'s-'+code;else this.code=code5()}this.boot()}
  async boot(){try{this.P=await loadLib()}catch(e){this.fail('通信の部品を読み込めませんでした。電波の状態を確かめてください。');return}if(this.gone)return;this.role=this.pub?'seek':this.want?'guest':'host';this.make();
    this.timer=setInterval(()=>this.tick(),500);this.wake=()=>{if(!document.hidden)this.tick()};document.addEventListener('visibilitychange',this.wake);this.quit=e=>{if(!e.persisted){this.put({left:1},true);this.bcn?.destroy()}};addEventListener('pagehide',this.quit)}
  fail(t){this.err=t;this.st='fail';this.emit()}
  emit(){this.on.change?.()}
  make(){this.id||(this.id=PRE+(this.role==='host'?'s-'+this.code:'r-'+rnd(14)));const p=this.peer=new this.P(this.id,opts());this.tryAt=now();
    p.on('open',()=>{if(p!==this.peer)return;this.up=true;if(this.st==='open'||this.st==='offline')this.st='ready';if(this.role==='host'&&!this.g.room)this.openRoom();this.emit()});
    p.on('disconnected',()=>{if(p===this.peer)this.up=false});p.on('close',()=>{if(p===this.peer)this.up=false});
    p.on('connection',c=>{if(this.L.size>=8){c.on('open',()=>c.close());return}this.bind(c)});
    p.on('error',e=>{if(p!==this.peer)return;if(e.type==='peer-unavailable'){const t=String(e.message).match(/shiosai-golf-\S+/)?.[0];if(this.ask?.bad&&t?.startsWith(this.spot(this.ask.k)))this.ask.bad();else this.miss?.(t)}
      else if(e.type==='unavailable-id'&&this.role==='host'&&!this.S.size){p.destroy();this.code=code5();this.id='';this.g.room=null;this.make()}
      else if(e.type==='browser-incompatible')this.fail('このブラウザは端末どうしの通信に対応していません。');else if(!this.up&&!this.L.size&&this.st!=='play'){this.st='offline';this.emit()}})}
  // ---- 線 ----
  bind(c){const e={c,seen:now()},id=c.peer;c.on('open',()=>{if(this.gone){c.close();return}const o=this.L.get(id);this.L.set(id,e);if(o&&o!==e)o.c.close();e.seen=now();this.one(e,this.id);for(const k of this.S.keys())if(k!==id)this.one(e,k);this.emit()});
    c.on('data',m=>{e.seen=now();if(m&&typeof m==='object')this.recv(id,e,m)});const end=()=>{if(this.L.get(id)===e)this.L.delete(id)};c.on('close',end);c.on('error',end);return e}
  dial(id){if(!this.up||id===this.id||this.L.has(id))return;const D=this.D||(this.D=new Map()),t=D.get(id);if(t&&now()-t<9000)return;D.set(id,now());const c=this.peer.connect(id,{reliable:true,serialization:'json'});if(c)this.bind(c)}
  one(e,k){const s=k===this.id?{v:this.v,raw:this.g}:this.S.get(k);if(s&&e.c.open)try{e.c.send({t:'s',i:k,v:s.v,g:s.raw})}catch(x){}}
  recv(from,e,m){if(m.t!=='s'||typeof m.i!=='string'||m.i.length>60||m.i===this.id||!Number.isSafeInteger(m.v))return;const o=this.S.get(m.i);if(o&&o.v>=m.v)return;if(!o&&this.S.size>=10)return;if(JSON.stringify(m.g)?.length>MAX)return;
    // 対戦中は、始めたときの顔ぶれ以外を受け付けない
    if(this.st==='play'&&!this.ids.includes(m.i)){this.one(e,this.id);return}
    const g=cleanState(m.g);if(!g)return;this.S.set(m.i,{v:m.v,g,raw:m.g,seen:now()});for(const[k,l]of this.L)if(k!==from&&k!==m.i)this.one(l,m.i);this.look();this.emit()}
  put(patch,sync){Object.assign(this.g,patch);const f=()=>{this.q=false;this.v++;this.sent=now();for(const l of this.L.values())this.one(l,this.id)};if(sync)f();else if(!this.q){this.q=true;queueMicrotask(f)}}
  alive(id){if(id===this.id)return true;const s=this.S.get(id);return!!s&&!s.g.left&&now()-s.seen<(this.st==='play'?16000:7000)}
  // ---- 部屋 ----
  openRoom(){this.role='host';this.host=this.id;this.st='wait';this.age=now();this.put({room:{st:'wait',len:this.len,seed:0,ids:[this.id],at:null,pub:this.pub},to:''})}
  room(){return this.role==='host'?this.g.room:this.S.get(this.host)?.g.room}
  members(){const r=this.room();return(this.st==='play'?this.ids:r?r.ids:[]).map(id=>({id,me:id===this.id,g:id===this.id?cleanState(this.g):this.S.get(id)?.g||(this.st==='play'?this.ph||(this.ph=cleanState({n:'…'})):null),real:id===this.id||this.S.has(id),on:this.alive(id)})).filter(p=>p.g)}
  // 部屋の主: 申し込んだ人を順に入れ、頃合いで始める
  tend(){const r=this.g.room,ids=[this.id,...r.ids.slice(1).filter(id=>this.alive(id)&&this.S.get(id).g.to===this.id)];for(const[id,s]of this.S)if(ids.length<FULL&&!ids.includes(id)&&s.g.to===this.id&&this.alive(id))ids.push(id);
    let at=r.at,ch=ids.join()!==r.ids.join();if(ch&&this.pub){this.due=ids.length<2?0:now()+(ids.length===FULL?4000:Math.max(15000,(this.due||0)-now()))}
    if(this.pub){at=this.due?Math.max(0,Math.ceil((this.due-now())/1e3)):null;if(at===0){this.go(ids);return}}
    if(ch||at!==r.at)this.put({room:{...r,ids,at,len:this.len}})}
  go(ids=this.g.room.ids){if(ids.length<2)return;const seed=Math.random()*1e9|0;this.bcn?.destroy();this.bcn=null;this.put({room:{...this.g.room,ids,st:'play',seed,at:null}});this.begin(ids,seed,this.len)}
  begin(ids,seed,len){this.st='play';this.ids=[...ids];this.len=len;const t=now();for(const[k,s]of this.S)if(ids.includes(k))s.seen=t;else this.S.delete(k);this.miss=null;this.on.start?.({ids:this.ids,seed,len})}
  // 参加する側: 主の部屋の様子を見る
  look(){if(this.st==='play'||this.role!=='guest'||!this.host&&!this.want)return;const h=this.host||this.want,s=this.S.get(h),r=s?.g.room;if(!r)return;
    this.host=h;if(this.g.to!==h&&r.st==='wait')this.put({to:h})
    if(r.st==='play'){if(r.ids.includes(this.id))this.begin(r.ids,r.seed,r.len);else this.refuse('その部屋は、もう対戦が始まっています。')}
    else if(r.ids.includes(this.id)){this.st='in';this.len=r.len}else this.st=r.ids.length>=FULL?'full':'join'}
  refuse(t){if(this.pub)this.reseek(this.host);else{this.on.taken?.(t)}}
  reseek(x){if(x)this.bad.set(x,now());this.L.get(x)?.c.close();this.host=null;this.role='seek';this.st='ready';this.slot=0;this.ask=null;this.S.clear();this.put({to:'',room:null})}
  // ---- 世界マッチ: 決まった名前の「受付」を順に見て、空いていれば自分が受付になる ----
  // 同じ名前は世界で1人しか名乗れないので、名乗れたら主、名乗れなければ先客がいる
  spot(k){return PRE+'w1-'+this.len+'-'+k}
  claim(k){const b=new this.P(this.spot(k),opts()),A=this.ask={k,t:now(),b};b.on('open',()=>{if(this.gone||this.ask!==A){b.destroy();return}this.ask=null;this.bcn=b;this.my=k;this.openRoom();this.chk=now()});
    b.on('connection',c=>c.on('open',()=>{const r=this.g.room;try{c.send({t:'room',id:this.id,ok:this.role==='host'&&r?.st==='wait'&&r.ids.length<FULL})}catch(x){}setTimeout(()=>c.close(),3000)}));
    b.on('error',e=>{if(this.bcn===b){return}b.destroy();if(this.ask!==A)return;if(e.type==='unavailable-id')this.visit(k);else{this.ask=null;this.slot=k;this.hold=now()+2500}});b.on('disconnected',()=>{if(this.bcn===b&&!b.destroyed)setTimeout(()=>{if(this.bcn===b&&!b.destroyed&&b.disconnected)b.reconnect()},2500)})}
  visit(k,peek){const id=this.spot(k),A=this.ask={k,t:now(),peek};const c=this.peer.connect(id,{reliable:true,serialization:'json'}),bad=()=>{if(this.ask!==A)return;this.ask=null;c?.close();if(!peek)this.slot=(k+1)%SLOTS};A.bad=bad;if(!c){bad();return}
    c.on('data',m=>{if(this.ask!==A||m?.t!=='room')return;const r=typeof m.id==='string'?m.id.slice(0,60):'';if(!m.ok||!r||r===this.id||now()-(this.bad.get(r)??-1e9)<60000){bad();return}this.ask=null;c.close();
      if(peek){if(this.role!=='host'||this.g.room.ids.length>1)return;this.bcn?.destroy();this.bcn=null}this.role='guest';this.host=null;this.want=r;this.st='join';this.S.clear();this.put({room:null,to:r});this.since=now();this.D?.delete(r);this.dial(r);this.emit()});c.on('error',bad)}
  tick(){if(this.gone)return;const t=now(),gap=t-(this.tk||t);this.tk=t;if(gap>3000){for(const e of this.L.values())e.seen+=gap;for(const s of this.S.values())s.seen+=gap}
    for(const[k,e]of this.L)if(t-e.seen>12000){this.L.delete(k);e.c.close()}
    if(t-(this.sent||0)>2000&&!this.q)this.put({});
    if(!this.up&&t-this.tryAt>4000){this.tryAt=t;if(this.peer.destroyed)this.make();else if(this.peer.disconnected)try{this.peer.reconnect()}catch(x){}}
    const A=this.ask;if(A&&t-A.t>(A.b?9000:7000)){if(A.b){A.b.destroy();this.ask=null}else A.bad()}
    if(this.st==='play'){const i=this.ids.indexOf(this.id);this.ids.forEach((id,j)=>{if(j<i&&!this.L.has(id)&&!this.S.get(id)?.g.left)this.dial(id)})}
    else if(this.role==='seek'){if(this.up&&!this.ask&&t>(this.hold||0))this.claim(this.slot||0)}
    else if(this.role==='host'){if(this.g.room){this.tend();
        // ひとりで待っているあいだは、若い番号の受付に先客がいないか見に行き、いれば合流する
        if(this.pub&&this.st==='wait'&&this.my>0&&!this.ask&&this.up&&this.g.room.ids.length===1&&t-this.chk>5000){this.chk=t;this.pk=((this.pk??-1)+1)%this.my;this.visit(this.pk,true)}}}
    else if(this.role==='guest'){const h=this.host||this.want;if(!this.L.has(h)&&![...this.L.values()].some(l=>l.c.peer===h))this.dial(h);
      if(this.pub){if(!this.alive(h)&&t-this.since>(this.host?0:9000))this.reseek(h)}else{const ok=this.alive(h);if(!ok){if(this.st==='in'||this.st==='join')this.st='lost';this.miss||(this.miss=x=>{if(x===h||!x){this.st='missing';this.D?.set(h,now()-6000);this.emit()}})}}}
    this.emit()}
  close(){if(this.gone)return;this.on={};this.put({left:1},true);this.gone=true;clearInterval(this.timer);if(this.wake)document.removeEventListener('visibilitychange',this.wake);if(this.quit)removeEventListener('pagehide',this.quit);this.ask?.b?.destroy();this.bcn?.destroy();setTimeout(()=>this.peer?.destroy(),900)}
}
