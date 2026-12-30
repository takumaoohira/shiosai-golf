// 音: CC0 の実録音 + 合成
// hitwood / hitiron は、実際の打球音を計測した値 (立ち上がり・帯域ごとの減衰・共鳴) から合成した音。毎回少しずつ違う3種を使い回す
const F=['hitwood1','hitwood2','hitwood3','hitiron1','hitiron2','hitiron3','chip','putt','cup','land','wood','leaves','sand','splash','step','clap1','clap2','cheer','golfcheer','aww','birds','sea','wind','insects','uguisu'];
export class Sound{
  constructor(){this.b={};this.on={};this.raw={};this.loops={};this.vol=1;this.muted=false;this.music=true}
  async load(prog){let n=0;await Promise.all(F.map(async f=>{try{this.raw[f]=await(await fetch(`assets/s_${f}.${f.startsWith('hit')?'wav':'mp3'}`)).arrayBuffer()}catch(e){}prog?.(++n/F.length)}))}
  // 最初のユーザー操作で呼ぶ
  async start(ctx){if(this.c){this.c.resume?.();return}const c=this.c=ctx||new(window.AudioContext||window.webkitAudioContext)();c.resume?.();const m=this.m=c.createGain();m.gain.value=this.muted?0:1;const cp=c.createDynamicsCompressor();cp.threshold.value=-9;cp.knee.value=8;cp.ratio.value=4;cp.attack.value=.012;cp.release.value=.16;const sh=c.createWaveShaper(),cu=new Float32Array(1025);for(let i=0;i<1025;i++){const x=i/512-1,a=Math.abs(x);cu[i]=Math.sign(x)*(a<.7?a:.7+.28*Math.tanh((a-.7)/.28))}sh.curve=cu;m.connect(cp).connect(sh).connect(c.destination);this.synth();
    this.sfx=c.createGain();this.sfx.connect(m);this.amb=c.createGain();this.amb.gain.value=.55;this.amb.connect(m);this.mus=c.createGain();this.mus.gain.value=0;this.mus.connect(m);
    this.vox=c.createGain();this.vox.gain.value=1;this.vox.connect(m);
    // 屋外の反響
    const ir=c.createBuffer(2,c.sampleRate*1.3,c.sampleRate);for(let k=0;k<2;k++){const d=ir.getChannelData(k);for(let i=0;i<d.length;i++){const t=i/c.sampleRate;d[i]=(Math.random()*2-1)*Math.exp(-t*5.5)*(t<.06?0:.5)*(1+.8*Math.sin(t*31+k))}}
    const cv=c.createConvolver();cv.buffer=ir;const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2200;this.rev=c.createGain();this.rev.gain.value=.22;this.rev.connect(lp).connect(cv).connect(m);
    await Promise.all(Object.entries(this.raw).map(async([k,v])=>{try{const b=this.b[k]=await c.decodeAudioData(v);if(b.duration<4){const d=b.getChannelData(0);let m=0;for(let i=0;i<d.length;i++)m=Math.max(m,Math.abs(d[i]));let i=0;while(i<d.length&&Math.abs(d[i])<m*.06)i++;if(k.startsWith('hit'))i=0;this.on[k]=Math.max(0,i/b.sampleRate-.0015)}}catch(e){}}));this.raw={};if(this.want)this.ambience(...this.want);if(this.wantM)this.bgm(true)}
  mute(v){this.muted=v;if(this.m)this.m.gain.setTargetAtTime(v?0:1,this.c.currentTime,.05)}
  play(n,g=1,rate=1,pan=0,rev=0,at=0){if(!this.c||!this.b[n])return;const c=this.c,s=c.createBufferSource();s.buffer=this.b[n];s.playbackRate.value=rate;const G=c.createGain();G.gain.value=g;const p=c.createStereoPanner();p.pan.value=Math.max(-1,Math.min(1,pan));s.connect(G).connect(p).connect(this.sfx);if(rev){const r=c.createGain();r.gain.value=rev;G.connect(r).connect(this.rev)}s.start(c.currentTime+at,this.on[n]||0);return s}
  // キャラクターの声: 1人1ファイルにまとめ、必要になったときだけ読み込む
  async vload(id){const V=this.vb||(this.vb={});if(V[id])return V[id].b||V[id].p;const e=V[id]={};return e.p=(async()=>{try{const a=await(await fetch(`assets/voice/${id}.mp3`)).arrayBuffer();while(!this.c)await new Promise(r=>setTimeout(r,200));return e.b=await this.c.decodeAudioData(a)}catch(x){delete V[id];return null}})()}
  hush(){this.vn=(this.vn||0)+1;this.ve=0;const L=this.vs||[];this.vs=[];if(!L.length)return;const t=this.c.currentTime;for(const v of L){v.G.gain.cancelScheduledValues(t);v.G.gain.setTargetAtTime(0,t,.025);try{v.s.stop(t+.12)}catch(e){}}}
  // 声の大きさの移り変わり(10ミリ秒ごと、0–1)。口の動きに使う
  env(B,a,b){const d=B.getChannelData(0),sr=B.sampleRate,n=sr*.01|0,o=[];for(let i=a*sr|0;i<b*sr;i+=n){let s=0;for(let k=0;k<n;k+=4)s+=d[i+k]*d[i+k]||0;o.push(Math.sqrt(s*4/n))}const m=Math.max(...o)*.8||1;return o.map(v=>Math.min(1,v/m))}
  // a–b 秒の部分を鳴らす。q なら前の声が終わるのを待ち、そうでなければ前の声を止める。
  // 読み込みが間に合わない、待ちが長いなど、場面がずれるときは鳴らさない。start(遅れ, 波形) で鳴り始めを伝える
  async voice(id,a,b,{at=0,wait=1.2,q=0,far=0,start}={}){if(this.voiceOn===false||this.muted)return;if(!q)this.hush();const n=this.vn||0,t0=performance.now(),B=await this.vload(id);if(n!==(this.vn||0))return;if(!B||!this.c||performance.now()-t0>wait*1e3){start?.(0);return}
    const c=this.c,now=c.currentTime,s=c.createBufferSource(),G=c.createGain(),r=c.createGain();let t=now+Math.max(0,at-(performance.now()-t0)/1e3);if(q&&this.ve>now){t=Math.max(t,this.ve+.12);if(t-now>(far?6:4))return}const d=b-a;s.buffer=B;G.gain.setValueAtTime(0,t);G.gain.linearRampToValueAtTime(1,t+.012);G.gain.setValueAtTime(1,t+d-.05);G.gain.linearRampToValueAtTime(0,t+d);r.gain.value=.12;s.connect(G).connect(this.vox);G.connect(r).connect(this.rev);s.start(t,a,d+.02);this.ve=t+d;const v={s,G};(this.vs||(this.vs=[])).push(v);s.onended=()=>{this.vs=this.vs.filter(x=>x!==v)};this.said=(this.said||0)+1;start?.(t-now,B);
    // 声のあいだは環境音と曲を少し下げる
    for(const[g,k]of[[this.amb,.55],[this.mus,this.wantM&&this.music?.5:0]]){g.gain.setTargetAtTime(k*.45,t,.08);g.gain.setTargetAtTime(k,t+d,.35)}}
  noise(){if(this._n)return this._n;const b=this.c.createBuffer(1,this.c.sampleRate*2,this.c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;return this._n=b}
  // 打球音: 芯を食えば計測どおりの鋭さ、力が弱い・芯を外すほど高い成分が落ちて鈍くなる
  strike(n,g,rate,cut,low,rev,at=0){if(!this.c||!this.b[n])return;const c=this.c,s=c.createBufferSource();s.buffer=this.b[n];s.playbackRate.value=rate;const f=c.createBiquadFilter(),b=c.createBiquadFilter(),G=c.createGain(),r=c.createGain();f.type='lowpass';f.Q.value=.5;f.frequency.value=Math.min(cut,c.sampleRate*.46);b.type='lowshelf';b.frequency.value=420;b.gain.value=low;G.gain.value=g;r.gain.value=rev;s.connect(f).connect(b).connect(G).connect(this.sfx);G.connect(r).connect(this.rev);s.start(c.currentTime+at)}
  hit(type,p,sweet,lie,full,bad,club=0){const r=.988+Math.random()*.024,S=(n,g,rt=1,rv=0,at=0,pan=0)=>this.play(n,g,rt,pan,rv,at);
    if(type==='putt'){S('putt',.26+.4*p,1.02*r,.08);S('_tock',.08+.16*p,r,.05);if(sweet)S('_just2',.14,1,.25,.004);return}
    this.duck(sweet?.25:.5,sweet?.5:.25);
    if(lie===5){S('sand',1.1,.9*r,.3);S('chip',.35,.9);if(sweet)S('_just2',.3,1,.3,.05);return}
    this.k=((this.k??Math.floor(Math.random()*3))+1+Math.floor(Math.random()*2))%3;
    const w=type==='wood',n=(w?'hitwood':'hitiron')+(this.k+1),q=Math.max(0,Math.min(1,p)),g=.34+.66*Math.pow(q,1.15);
    // 番手: 短いクラブほど、わずかに低く柔らかい
    const rt=r*(w?1+.035*club:1.035-.012*(club-3)),soft=w?1:1-.035*Math.max(0,club-5);
    if(bad){this.strike(n,.8*g,.8*rt,1500+900*q,4,.12);S('land',.18,.85,.08);return}
    if(sweet)this.strike(n,1.3*g,rt,(3200+19000*q*q)*soft,1.5,.16);
    else this.strike(n,.95*g,.95*rt,(2200+5200*q)*soft,1,.14);
    if(!w&&p<.45)S('chip',.45*(1-p),r,.15);
    // 芝を削る音
    if(!w&&lie<3)S('land',.1*g,1.25,0,.012);
    // ジャストの合図は、打球音が鳴り終わってから控えめに
    if(sweet){S('_just2',.05+.03*q,1,.5,.15);S('_air',.03+.05*q,1,.3,.07);if(full)S('_just',.07,1,.6,.17)}
    if(lie>=3&&lie<=4)S('leaves',.45,1.3)}
  duck(to,t){const G=this.amb?.gain;if(!G)return;const n=this.c.currentTime;G.cancelScheduledValues(n);G.setValueAtTime(.55*to,n);G.setTargetAtTime(.55,n+t*.5,t)}
  // 合成音の波形をあらかじめ作る
  synth(){const c=this.c,sr=c.sampleRate,T=Math.PI*2,mk=(n,len,f,norm=.95)=>{const N=Math.floor(sr*len),st=f.length>2?2:1,b=c.createBuffer(st,N,sr);let pk=0;const ch=[];for(let k=0;k<st;k++){const d=b.getChannelData(k);f(d,N,k);ch.push(d);for(let i=0;i<N;i++)pk=Math.max(pk,Math.abs(d[i]))}ch.forEach(d=>{for(let i=0;i<N;i++){d[i]*=norm/pk;if(i>N-300)d[i]*=(N-i)/300}});this.b[n]=b},W=()=>Math.random()*2-1;
    mk('_tock',.12,(d,N)=>{for(let i=0;i<N;i++){const t=i/sr;d[i]=(Math.sin(T*1180*t)*Math.exp(-t*85)+.6*Math.sin(T*2460*t)*Math.exp(-t*120)+.5*Math.sin(T*330*t)*Math.exp(-t*60)+.5*W()*Math.exp(-t*900))*Math.min(1,t/.0003)}});
    // ジャストミート: 上へ抜ける澄んだ和音 (E6 B6 E7 G#7 B7) と倍音のきらめき
    const bell=(NT,len,up)=>(d,N,k)=>{for(const[f,a,at,dc]of NT){const n0=Math.floor(at*sr);for(let i=n0;i<N;i++){const t=(i-n0)/sr,dt=1+(k?.0011:-.0011),v=1+up*Math.exp(-t*60),ph=T*f*dt*(t-(up/60)*(Math.exp(-t*60)-1));d[i]+=a*Math.min(1,t/.0015)*(Math.sin(ph+.9*Math.sin(ph*2.0)*Math.exp(-t*14))*Math.exp(-t*dc)+.32*Math.sin(ph*2.756+k)*Math.exp(-t*dc*2.1)+.14*Math.sin(ph*5.404)*Math.exp(-t*dc*3.4)*v)}}
      let h=0;for(let i=0;i<N;i++){const t=i/sr,w=W();h+=(w-h)*.45;d[i]+=(w-h)*.16*Math.exp(-t*9)*(.55+.45*Math.sin(T*(23+k*4)*t))*Math.min(1,t/.004)}};
    mk('_just',1.5,(d,N,k)=>bell([[1318.5,.75,0,5.2],[1975.5,.6,.012,5.6],[2637,.7,.026,5],[3322.4,.42,.042,5.8],[3951,.36,.058,6.4]],1.5,-.05)(d,N,k));
    mk('_just2',.8,(d,N,k)=>bell([[1975.5,.7,0,9],[2637,.6,.045,8]],.8,-.03)(d,N,k));
    // 球が空気を裂いて遠ざかる音
    mk('_air',1.15,(d,N,k)=>{let a=0,b=0;for(let i=0;i<N;i++){const t=i/sr,f=5200*Math.exp(-t*2.1)+520,q=.16,F=2*Math.sin(Math.PI*Math.min(.2,f/sr));const x=W();const hp=x-a-q*b;b+=F*hp;a+=F*b;d[i]=b*Math.min(1,t/.02)*Math.exp(-t*3.6)*(1+.25*Math.sin(T*(38-14*t)*t+k))}});
    // 振り下ろしの風切り: インパクトの瞬間に最も鋭くなる
    mk('_whoosh',.42,(d,N,k)=>{let a=0,b=0,a2=0,b2=0;const p=.135;for(let i=0;i<N;i++){const t=i/sr,u=t<p?Math.pow(t/p,2.6):Math.exp(-(t-p)*13),f=170+1050*u,F=2*Math.sin(Math.PI*Math.min(.2,f/sr)),x=W();let h=x-a-.42*b;b+=F*h;a+=F*b;h=b-a2-.8*b2;b2+=F*h;a2+=F*b2;d[i]=(b2+.35*b)*u}})}
  whoosh(p=1,at=0){this.play('_whoosh',.03+.11*p*p,.82+.26*p,-.15,.12,at)}
  // ゲージ操作
  start1(){this.play('_tock',.22,1.25)}
  set(p){this.play('_tock',.34,1.7);if(p>=.985)this.play('_just2',.3,1.12,0,.15,.01)}
  // 距離減衰つき
  at(n,dist,g,rate,pan,rev=.1){this.play(n,g*Math.min(1,14/(dist+8)),rate,pan,rev)}
  loop(n,g){if(!this.c||!this.b[n])return;let l=this.loops[n];if(!l){const s=this.c.createBufferSource();s.buffer=this.b[n];s.loop=true;s.loopStart=.05;s.loopEnd=s.buffer.duration-.05;const G=this.c.createGain();G.gain.value=0;s.connect(G).connect(this.amb);s.start(0,Math.random()*s.buffer.duration*.8);l=this.loops[n]={s,G}}l.G.gain.setTargetAtTime(g,this.c.currentTime,1.2)}
  ambience(h,wind){this.want=[h,wind];if(!this.c)return;const sk=h.sky;this.loop('birds',sk==='eve'?.22:h.sea?.25:.75);this.loop('uguisu',sk==='morning'?.45:0);this.loop('sea',h.sea?.8:0);this.loop('wind',.1+wind*.055);this.loop('insects',sk==='eve'?.5:0)}
  gust(v){if(this.loops.wind)this.loops.wind.G.gain.setTargetAtTime(v,this.c.currentTime,.4)}
  crowd(k){if(k==='big'){this.play('cheer',.75);this.play('golfcheer',.6)}else if(k==='good'){this.play('golfcheer',.6);this.play('clap2',.45)}else if(k==='ok')this.play('clap1',.5);else if(k==='aww')this.play('aww',.6)}
  tick(f=880,g=.08,l=.05){if(!this.c)return;const c=this.c,t=c.currentTime,o=c.createOscillator(),G=c.createGain();o.type='triangle';o.frequency.setValueAtTime(f,t);G.gain.setValueAtTime(g,t);G.gain.exponentialRampToValueAtTime(.0001,t+l);o.connect(G).connect(this.sfx);o.start(t);o.stop(t+l+.02)}
  jingle(k){const S={birdie:[[0,72],[.11,76],[.22,79],[.33,84],[.5,79],[.61,84]],par:[[0,72],[.13,76],[.26,79]],bogey:[[0,67],[.18,64],[.36,60]],eagle:[[0,72],[.09,76],[.18,79],[.27,84],[.36,88],[.52,84],[.62,88],[.72,91]]}[k];S?.forEach(([t,n])=>{this.pluck(n,t,.5);this.pluck(n-12,t,.25)})}
  // 弦をはじく音 (Karplus-Strong)
  pluck(n,at=0,g=.4,bus){if(!this.c)return;const c=this.c,k=(this._p||(this._p={}));if(!k[n]){const sr=c.sampleRate,f=440*Math.pow(2,(n-69)/12),N=Math.round(sr/f),L=Math.floor(sr*1.7),b=c.createBuffer(1,L,sr),d=b.getChannelData(0),r=new Float32Array(N);let lp=0;for(let i=0;i<N;i++){lp+=.55*((Math.random()*2-1)-lp);r[i]=lp}let p=0;for(let i=0;i<L;i++){const q=(p+1)%N;d[i]=r[p];r[p]=(r[p]*.5+r[q]*.5)*.9955;p=q}k[n]=b}
    const s=c.createBufferSource();s.buffer=k[n];const G=c.createGain();G.gain.value=g;s.connect(G).connect(bus||this.sfx);s.start(c.currentTime+at)}
  bgm(on){this.wantM=on;if(!this.c)return;this.mus.gain.setTargetAtTime(on&&this.music?.5:0,this.c.currentTime,.5);if(on&&!this.mt){const CH=[[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,65],[60,64,67,71],[52,55,59,62],[53,57,60,64],[55,59,62,69]],ML=[[79,0],[76,1.5],[74,2],[72,3],[0,0],[72,0],[74,1],[76,2.5],[69,0],[72,1.5],[74,2],[76,3],[74,0],[71,1],[67,2]],MT=[[[0,76],[1.5,79],[2,83],[3,79]],[[0,76],[1.5,72],[2,74]],[[0,77],[1,76],[2,72],[3,69]],[[0,74],[1.5,71],[2.5,67]],[[0,76],[1,79],[1.5,84],[3,83]],[[0,79],[1.5,76],[2.5,74]],[[0,72],[1,74],[2,76],[3,77]],[[0,74],[2,79]]];let bar=0;const bt=.52;const go=()=>{if(!this.wantM||!this.music){this.mt=0;return}const ch=CH[bar%8];[0,2,1,3,2,1,3,2].forEach((k,i)=>this.pluck(ch[k],i*bt/2,.3+(i%4===0?.1:0),this.mus));this.pluck(ch[0]-12,0,.5,this.mus);this.pluck(ch[2]-12,bt*2,.35,this.mus);if(bar%16>=4||bar<8)MT[bar%8].forEach(([t,n])=>this.pluck(n,t*bt,.42,this.mus));bar++;this.mt=setTimeout(go,bt*4000)};go()}}
}
