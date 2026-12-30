// 端末どうしの対戦: 同じページを開いている人と、各自の状態(1打ごとの記録)を見せ合う
import {okKit} from './gear.js';
const num=(x,a,b,d=0)=>{x=+x;return Number.isFinite(x)?Math.min(b,Math.max(a,x)):d};
export const cleanName=s=>String(s??'').replace(/[\p{C}\p{Zl}\p{Zp}]/gu,'').trim().slice(0,10)||'プレイヤー';
export const LENS=['3','out','in','18'];
// 相手から届く値は信用せず、範囲を確かめて作り直す
export function cleanShot(e){if(!e||typeof e!=='object')return null;const n=e.n|0;if(e.gu)return{n,gu:1};const o=e.o,q=e.e;if(!o||!Array.isArray(q))return null;
  const S={club:num(o.club,0,12)|0,dir:num(o.dir,-50,50),seed:num(o.seed,0,4e9)|0};if(S.club===12)S.dist=num(o.dist,.05,60,1);else Object.assign(S,{power:num(o.power,0,1.29,.5),side:num(o.side,-3,3),sp:num(o.sp,-1.5,1.5),loft:num(o.loft,-60,20),spinK:num(o.spinK,0,1.5,1)});
  const r=Array.isArray(e.r)?{x:num(e.r[0],-2e3,2e3),d:num(e.r[1],-2e3,2e3),s:num(e.r[2],1,40,1)|0,h:!!e.r[3]}:null;
  return{n,o:S,pw:num(e.pw,0,1,.5),j:!!e.j,k:num(e.k,0,9)|0,ps:[num(e.ps?.[0],-2e3,2e3),num(e.ps?.[1],-2e3,2e3)],e:[['rest','in','water','fly','roll'].includes(q[0])?q[0]:'rest',num(q[1],-2e3,2e3),num(q[2],-2e3,2e3)],r}}
let roomP=null;
const useRoom=()=>roomP||(roomP=(async()=>{const u=self.claude?.use;if(!u)return null;return Promise.race([u.call(self.claude,'room'),new Promise(r=>setTimeout(()=>r(null),12000))])})().catch(()=>null).then(r=>{if(!r)roomP=null;return r}));
export const warm=()=>{useRoom()};
export class Net{
  constructor(){this.st='idle';this.g=null;this.room=null;this.on={}}
  async open(){this.room=await useRoom();if(!this.room)return false;this.off=this.room.onPeers(()=>this.scan(),()=>{this.dead=true;this.on.dead?.()});return true}
  me(){return this.room?.peers().find(p=>p.sameTab)?.peer}
  put(patch){if(!this.room)return;this.g=patch===null?null:{...(this.g||{}),...patch};this.room.presence({golf:this.g}).catch(()=>{})}
  of(p){const g=p?.presence?.golf;return g&&typeof g==='object'&&g.v===1?g:null}
  info(p){const g=this.of(p);return{peer:p.peer,nick:cleanName(g.nick),ch:num(g.ch,0,3)|0,kit:okKit(g.kit),len:LENS.includes(g.len)?g.len:'3'}}
  waiting(){return this.room?this.room.peers().filter(p=>!p.sameTab&&p.kind==='viewer'&&this.of(p)?.st==='wait').map(p=>this.info(p)):[]}
  host(i){this.st='wait';this.g=null;this.put({v:1,st:'wait',...i});this.scan()}
  join(peer,i){const p=this.room.peers().find(q=>q.peer===peer);if(!p||!this.of(p)){this.idle();this.on.taken?.();return}this.st='join';this.want=peer;this.len=this.info(p).len;this.g=null;this.put({v:1,st:'join',to:peer,...i,len:this.len});this.scan()}
  idle(){if(this.st==='play')return;this.st='idle';this.put(null)}
  begin(p,id,seed,mine,len){this.op=p.peer;this.id=id;this.st='play';this.rx=0;this.tx=0;this.q=[];this.seen=performance.now();const o=this.info(p);this.put({st:'play',id,to:p.peer,seed,len,q:[],ack:0,lv:null});this.on.start?.({idx:mine,seed,len,opp:o})}
  scan(){const P=this.room.peers(),me=this.me();if(!me)return;
    if(this.st==='wait'||this.st==='join'){for(const p of P){const g=this.of(p);if(!g||p.sameTab)continue;
        // 参加希望が来たら始める。互いに参加を押したときは番号の小さい側が主催になる
        if(g.st==='join'&&g.to===me&&(this.st==='wait'||p.peer===this.want&&me<p.peer)){const seed=Math.random()*1e9|0;this.begin(p,Math.random().toString(36).slice(2,10),seed,0,this.g.len);return}
        if(this.st==='join'&&p.peer===this.want&&g.st==='play'){if(g.to===me){this.begin(p,String(g.id).slice(0,16),num(g.seed,0,1e9)|0,1,LENS.includes(g.len)?g.len:'3')}else{this.idle();this.on.taken?.()}return}}
      if(this.st==='join'&&!P.some(p=>p.peer===this.want)){this.idle();this.on.taken?.()}}
    else if(this.st==='play'){const p=P.find(q=>q.peer===this.op),g=this.of(p);if(p){this.seen=performance.now();if(!g||g.id!==this.id||g.st!=='play'){if(this.met&&!this.bye){this.bye=true;this.on.bye?.()}}else{this.met=true;this.o=g;const a=num(g.ack,0,1e4)|0;if(this.q.some(e=>e.n<=a))this.q=this.q.filter(e=>e.n>a)}}
      else this.o&&=this.o}
    this.on.list?.()}
  lost(){return this.st==='play'&&!this.bye&&!this.room.peers().some(p=>p.peer===this.op)&&performance.now()-this.seen>5000}
  flush(){this.put({q:this.q})}
  shot(e){e.n=++this.tx;this.q.push(e);this.flush();return e}
  settle(r){const e=this.q.find(e=>e.n===this.tx);if(e){e.r=r;this.flush()}}
  full(){return this.q.length>=8}
  find(n){const L=this.o?.q;return Array.isArray(L)?cleanShot(L.find(e=>e?.n===n)):null}
  next(){return this.find(this.rx+1)}
  ack(n){this.rx=n;this.put({ack:n})}
  live(a,c){const t=performance.now();if(t-(this.lt||0)<220||a===this.la&&c===this.lc)return;this.lt=t;this.la=a;this.lc=c;this.put({lv:[a,c]})}
  peerLive(){const l=this.o?.lv;return Array.isArray(l)?{a:num(l[0],-50,50),c:num(l[1],0,12)|0}:null}
  // 最後の1打が相手に届くまで少し待ってから退室する
  close(){if(!this.room)return;this.on={};const t0=performance.now(),id=this.id,end=()=>{this.off?.();if(this.g&&this.g.id===id)this.put(null);this.st='idle'};if(this.st!=='play'){this.st='idle';this.off?.();this.put(null);return}const w=()=>{if(!this.q.length||this.bye||performance.now()-t0>15000)end();else setTimeout(w,300)};w()}
}
