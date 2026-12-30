// 端末どうしを部屋番号でつなぐ。部屋を作った側の番号を、参加する側が呼び出す(PeerJS / WebRTC)
// 各自の「いまの状態」をまるごと送り合うだけなので、切れてつなぎ直しても続きから遊べる
const PRE='shiosai-golf-',MAX=16000;
let lib=null;
export const loadLib=()=>lib||(lib=new Promise((ok,ng)=>{if(self.Peer)return ok(self.Peer);const s=document.createElement('script');s.src=new URL('../lib/peerjs.min.js',import.meta.url).href;s.onload=()=>self.Peer?ok(self.Peer):ng(Error('peerjs'));s.onerror=()=>{lib=null;s.remove();ng(Error('peerjs'))};document.head.append(s)}));
const rnd=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(v=>'abcdefghijklmnopqrstuvwxyz234567'[v&31]).join('');
const digits=()=>String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
export const cleanCode=s=>String(s??'').normalize('NFKC').replace(/\D/g,'').slice(0,6);
export class Room{
  // code があれば参加する側、なければ部屋を作る側
  constructor(code){this.guest=!!code;this.code=code||digits();this.C=new Map();this.mine=null;this.state='open';this.miss=0;this.start()}
  async start(){let P;try{P=await loadLib()}catch(e){this.fail('通信の部品を読み込めませんでした。電波の状態を確かめてください。');return}
    if(this.gone)return;this.P=P;this.make();this.timer=setInterval(()=>this.tick(),1000);
    this.wake=()=>{if(!document.hidden)this.tick(true)};document.addEventListener('visibilitychange',this.wake);addEventListener('online',this.wake);
    this.quit=e=>{if(!e.persisted){this.mine=null;this.send()}};addEventListener('pagehide',this.quit)}
  make(){if(this.guest)this.id||(this.id=PRE+'g-'+rnd(16));else this.id=PRE+this.code;const p=this.peer=new this.P(this.id,{debug:0,...(self.GOLF_PEER||{})});this.tryAt=performance.now();
    p.on('open',()=>{if(this.peer!==p)return;this.up=true;this.state='ready';if(this.guest)this.call();this.emit()});
    p.on('connection',c=>{if(this.guest||this.C.size>=4&&!this.C.has(c.peer)){c.on('open',()=>c.close());return}this.bind(c)});
    p.on('disconnected',()=>{if(this.peer===p)this.up=false});
    p.on('close',()=>{if(this.peer===p)this.up=false});
    p.on('error',e=>{if(this.peer!==p)return;
      if(e.type==='peer-unavailable'){this.miss++;this.state='missing';this.trying=0;this.emit()}
      // 番号がほかの部屋と重なったら、別の番号で作り直す
      else if(e.type==='unavailable-id'&&!this.guest&&!this.met){p.destroy();this.code=digits();this.make();this.emit()}
      else if(e.type==='browser-incompatible')this.fail('このブラウザは端末どうしの通信に対応していません。');
      else if(!this.up&&!this.C.size){this.state='offline';this.emit()}})}
  call(){if(!this.up||this.C.size)return;const now=performance.now();if(this.trying&&now-this.trying<15000)return;if(this.trying){this.state='blocked';this.emit()}this.pend?.close();this.trying=now;const c=this.peer.connect(PRE+this.code,{reliable:true,serialization:'json'});if(c){this.pend=c;this.bind(c)}}
  bind(c){const e={c,seen:performance.now(),g:null};
    c.on('open',()=>{if(this.gone){c.close();return}const o=this.C.get(c.peer);this.C.set(c.peer,e);if(o&&o!==e)o.c.close();e.seen=performance.now();this.met=true;this.trying=0;this.pend=null;this.state='linked';this.tell(e);this.emit()});
    c.on('data',m=>{e.seen=performance.now();if(!m||typeof m!=='object')return;if(m.t==='g'){const g=m.g;if(g!==null&&(typeof g!=='object'||JSON.stringify(g).length>MAX))return;e.g=g;e.has=true;if(this.C.get(c.peer)===e)this.emit()}});
    const end=()=>this.drop(c.peer,e);c.on('close',end);c.on('error',end)}
  drop(id,e){if(this.C.get(id)!==e)return;this.C.delete(id);if(this.guest)this.state='ready';this.emit()}
  tell(e){if(e.c.open)try{e.c.send({t:'g',g:this.mine})}catch(x){}}
  send(){for(const e of this.C.values())this.tell(e)}
  tick(now){if(this.gone)return;const t=performance.now(),p=this.peer,gap=t-(this.tk||t);this.tk=t;
    for(const[id,e]of this.C){
      // 画面を閉じていたあいだの分は、相手の沈黙に数えない
      if(gap>3000)e.seen=t;
      if(t-e.seen>9000){this.C.delete(id);e.c.close();if(this.guest)this.state='ready';this.emit();continue}if(e.c.open)try{e.c.send({t:'p'})}catch(x){}}
    if(!this.up&&(now||t-this.tryAt>4000)){this.tryAt=t;if(p.destroyed)this.make();else if(p.disconnected)try{p.reconnect()}catch(x){}}
    if(this.guest&&!this.C.size&&this.up&&(this.trying||t-(this.lc||0)>3000)){this.lc=t;this.call()}
    this.emit()}
  peers(){return[{peer:this.id,sameTab:true},...[...this.C].filter(([,e])=>e.has).map(([peer,e])=>({peer,kind:'viewer',presence:{golf:e.g}}))]}
  onPeers(f,dead){this.cb=f;this.dead=dead;return()=>{this.cb=this.dead=null}}
  emit(){this.cb?.()}
  presence(o){this.mine=o.golf??null;if(!this.q){this.q=true;queueMicrotask(()=>{this.q=false;this.send()})}return Promise.resolve()}
  fail(t){this.err=t;this.state='fail';this.emit()}
  // 退室の知らせが届くよう、少し待ってから切る
  leave(){if(this.gone)return;this.gone=true;clearInterval(this.timer);document.removeEventListener('visibilitychange',this.wake);removeEventListener('online',this.wake);removeEventListener('pagehide',this.quit);this.cb=this.dead=null;setTimeout(()=>this.peer?.destroy(),900)}
}
