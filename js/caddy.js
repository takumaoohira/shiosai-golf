// キャディ「サクラ」: アニメ調の陰影、骨格の逆運動学、髪・袖・羽衣のゆれ、表情と口の動き
import * as THREE from 'three';
const A=new URL('../assets/caddy/',import.meta.url).href,V=THREE.Vector3,Q=THREE.Quaternion,v3=(x=0,y=0,z=0)=>new V(x,y,z),cl=(x,a=0,b=1)=>x<a?a:x>b?b:x,ss=t=>{t=cl(t);return t*t*(3-2*t)},lerp=(a,b,t)=>a+(b-a)*t;
export const FACE=A+'face_icon.webp';
const m4=new THREE.Matrix4();
const basis=(a,b)=>{const x=a.clone().normalize(),y=b.clone().addScaledVector(x,-b.dot(x)).normalize();return new Q().setFromRotationMatrix(m4.makeBasis(x,y,v3().crossVectors(x,y)))};
async function gunzip(s){const u=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
// ---- 陰影: 光と影を2段に分け、影には色を残す ----
const U={L:{value:v3(.4,.8,.4)},lit:{value:new THREE.Color(1,1,1)},sh:{value:new THREE.Color(.8,.74,.88)},rim:{value:new THREE.Color(1,.95,.85)}};
const KIND={skin:0,face:1,cloth:2,hair:3};
function toon(o,kind,k={}){const m=new THREE.MeshBasicMaterial({toneMapped:false,...o});m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uL:U.L,uLit:U.lit,uSh:U.sh,uRim:U.rim});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vNw,vPw;').replace(/#if defined \( USE_ENVMAP \) \|\| defined \( USE_SKINNING \)/,'#if 1').replace('#include <project_vertex>','#include <project_vertex>\nvNw=normalize(mat3(modelMatrix)*objectNormal);vPw=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vNw,vPw;uniform vec3 uL,uLit,uSh,uRim;').replace('#include <opaque_fragment>',`
    vec3 N=normalize(vNw);${o.side===THREE.DoubleSide?'if(!gl_FrontFacing)N=-N;':''}vec3 Vd=normalize(cameraPosition-vPw);float nl=dot(N,uL)*.5+.5;
    ${kind===1?'nl=mix(nl,.78,.62);':''}
    float t=smoothstep(${kind===3?'.40,.56':kind===2?'.36,.58':'.40,.50'},nl);
    vec3 base=outgoingLight,shc=${kind<2?'vec3(1.0,.80,.80)':kind===3?'vec3(.80,.70,.84)':'vec3(.80,.77,.93)'}*mix(vec3(1.),uSh,.55);
    outgoingLight=base*mix(shc,vec3(1.),t)*uLit;
    float fr=pow(1.-max(dot(N,Vd),0.),3.);outgoingLight+=uRim*fr*(.10+.22*t)*${kind===1?'.35':'.8'};
    ${kind===3?`float hb=dot(N,normalize(Vd+vec3(0.,.75,0.)));float strand=diffuseColor.r;outgoingLight+=vec3(1.,.86,.82)*smoothstep(.075,.0,abs(hb-.945+(fract(sin(floor(vMapUv.x*46.))*43.7)-.5)*.05))*.24*(.35+.65*t);`:''}
    #include <opaque_fragment>`)};m.customProgramCacheKey=()=>'toon'+kind+(o.side||0);return m}
function outline(src,c,w){const m=new THREE.MeshBasicMaterial({color:c,side:THREE.BackSide,toneMapped:false,...(src.alphaTest?{map:src.map,alphaTest:src.alphaTest}:{})});m.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`vec4 oc=modelViewMatrix*vec4(transformed,1.);transformed+=normalize(objectNormal)*${w.toFixed(5)}*clamp(-oc.z*.55,.35,3.2);\n#include <project_vertex>`);if(src.alphaTest)s.fragmentShader=s.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\ndiffuseColor.rgb=diffuse;')};m.customProgramCacheKey=()=>'ol'+w+(src.alphaTest?1:0);return m}
// ---- 花・帯の結び ----
const patches=()=>{const P=[],C=[],I=[];return{add(f,nu,nv,c0,c1,e=1){const b=P.length/3,a=new THREE.Color(c0),z=new THREE.Color(c1),c=new THREE.Color();for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const p=f(i/nu,j/nv);P.push(p.x,p.y,p.z);c.copy(a).lerp(z,Math.pow(j/nv,e));C.push(c.r,c.g,c.b)}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const q=b+j*(nu+1)+i;I.push(q,q+1,q+nu+1,q+1,q+nu+2,q+nu+1)}},geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setIndex(I);g.computeVertexNormals();return g}}};
// 花は局所座標で +z が正面
function petal(K,{a,r,w,open,cup,z0=0,c0,c1,wave=0,q},T){K.add((u,v)=>{const s=(u-.5)*2,wd=w*Math.sin(Math.PI*(.14+v*.60)),l=r*v*(1-.36*Math.pow(Math.abs(s),2.6)*v),th=open*(.35+.65*v),x=s*wd,up=Math.cos(th)*l,out=Math.sin(th)*l+r*.05,cz=cup*s*s*wd+wave*Math.sin(s*5+q)*v*r;const px=out-cz*Math.cos(th)*.8,py=x,pz=up+z0+cz*Math.sin(th);return T(v3(px*Math.cos(a)-py*Math.sin(a),px*Math.sin(a)+py*Math.cos(a),pz))},6,5,c0,c1,.8)}
function rose(K,T,r,ci,co){const L=[[3,.30,.42,.30,.9],[5,.52,.55,.62,.7],[6,.74,.62,1.0,.5],[7,.95,.66,1.32,.32],[8,1.1,.62,1.56,.18]];const a=new THREE.Color(ci),b=new THREE.Color(co);L.forEach(([n,R,w,o,c],k)=>{for(let i=0;i<n;i++){const t=k/4,c0=a.clone().lerp(b,t*.55),c1=a.clone().lerp(b,.25+t*.75);petal(K,{a:i/n*6.283+k*.7+.2*Math.sin(i*3+k),r:r*R,w:r*w*.62,open:o,cup:c*.9,z0:-r*.10*k,c0:'#'+c0.getHexString(),c1:'#'+c1.getHexString(),wave:.03,q:i+k},T)}})}
function blossom(K,T,r,ci,co){for(let i=0;i<5;i++)petal(K,{a:i*1.2566,r,w:r*.44,open:1.35,cup:.15,c0:ci,c1:co,wave:.02,q:i},T);K.add((u,v)=>T(v3(Math.cos(u*6.283)*r*.15*v,Math.sin(u*6.283)*r*.15*v,r*.16*(1-v*v)+r*.05)),8,2,'#ffe08a','#f4b850')}
function leaf(K,T,a,r,o=1.25){K.add((u,v)=>{const s=(u-.5)*2,w=r*.26*Math.sin(Math.PI*Math.pow(v,.75))*(1-.1*v),l=r*(.35+v),x=s*w,z=-r*.12+Math.cos(o)*l+Math.abs(x)*.5-v*v*r*.2,out=Math.sin(o)*l;return T(v3(out*Math.cos(a)-x*Math.sin(a),out*Math.sin(a)+x*Math.cos(a),z))},4,6,'#5f8f62','#a9cf8f')}
const at=(p,dir,roll=0)=>{const q=new Q().setFromUnitVectors(v3(0,0,1),v3(...dir).normalize()).multiply(new Q().setFromAxisAngle(v3(0,0,1),roll)),o=v3(...p);return w=>w.applyQuaternion(q).add(o)};
// ---- 身ぶり。手の位置は (外向き, 高さ, 前) メートル。ひじの向きも同じ座標 ----
const G={
 idle:{L:[.062,.965,.175],R:[.052,.985,.195],e:[1,-.35,-.5],c:.28,tw:[.35,.35],h:[.03,0,.03]},
 rest:{L:[.27,.86,.08],R:[-.03,1.02,.20],e:[.6,-.4,-.7],c:.3,h:[.02,0,-.05]},
 think:{L:[.0,1.07,.19],R:[.050,1.29,.150],e:[.28,-1,.12],c:.75,h:[.05,.05,.10],lean:.02},
 point:{L:[.045,1.01,.185],R:[.44,1.36,.40],e:[.5,-.8,-.2],c:.35,pt:1,h:[-.03,.2,.03]},
 clap:{L:[.030,1.17,.225],R:[.030,1.17,.225],e:[.8,-.9,-.1],c:.05,clap:1,h:[.02,0,.07]},
 cheer:{L:[.20,1.73,.08],R:[.20,1.73,.08],e:[1,-.1,.1],c:.85,hop:1,h:[-.12,0,0]},
 fight:{L:[.10,1.23,.235],R:[.10,1.23,.235],e:[.8,-.8,-.1],c:1,bob:1,h:[.03,0,.05]},
 wave:{L:[.05,.99,.185],R:[.30,1.56,.16],e:[.9,-.6,-.1],c:.05,wave:1,h:[0,0,.10]},
 sad:{L:[.055,1.165,.165],R:[.045,1.18,.185],e:[.6,-.8,0],c:.55,h:[.26,0,.06]},
 bow:{L:[.06,.93,.20],R:[.05,.95,.22],e:[1,-.35,-.5],c:.2,h:[.2,0,0],bow:1},
 oh:{L:[.06,1.285,.165],R:[.06,1.285,.165],e:[.8,-.8,0],c:.35,h:[-.05,0,0]}};
const EX={calm:{Fun:.22,Surprised:.08},smile:{Fun:.5,Surprised:.12},joy:{Joy:1},sad:{Sorrow:.9},surprise:{Surprised:.9},proud:{Fun:1},wink:{Fun:.6,BlinkL:1}};
const VW={A:'あかさたなはまやらわがざだばぱぁゃアカサタナハマヤラワガザダバパァャ',I:'いきしちにひみりぎじぢびぴぃイキシチニヒミリギジヂビピィ',U:'うくすつぬふむゆるぐずづぶぷぅゅウクスツヌフムユルグズヅブプゥュ',E:'えけせてねへめれげぜでべぺぇエケセテネヘメレゲゼデベペェ',O:'おこそとのほもよろをごぞどぼぽぉょオコソトノホモヨロヲゴゾドボポォョ'};
export class Caddy{
  constructor(){this.g=new THREE.Group();this.g.visible=false;this.t=Math.random()*9;this.ge='idle';this.gt=0;this.ex={calm:1};this.w={};this.bl=2;this.wind=v3();this.env=null}
  load(low){return this._l||(this._l=this._load(low))}
  async _load(low){const{default:D}=await import('./ch/sakura.js'),B=await gunzip(D.gz),M=D.meta,tl=new THREE.TextureLoader(),tx={};
    await Promise.all(['face','mouth','white','iris','hl','line','lash','brow','body','dress','shoe','hair','hairb'].map(k=>tl.loadAsync(A+k+'.webp').then(t=>{t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=low?2:8;tx[k]=t})));
    const R=this.R=M.bones.map(b=>v3(...b[2])),bs=this.bs=M.bones.map(([n,p,w],i)=>{const b=new THREE.Bone();b.name=n;b.position.copy(R[i]);if(p>=0){b.position.sub(R[p]);b.userData.p=p}return b});M.bones.forEach(([,p],i)=>p>=0?bs[p].add(bs[i]):this.g.add(bs[i]));const J=this.J={},r=this.r={};bs.forEach((b,i)=>{J[b.name]=b;r[b.name]=R[i]});this.hip=J.C_Hips.position.clone();
    const sk=new THREE.Skeleton(bs,R.map(v=>new THREE.Matrix4().makeTranslation(-v.x,-v.y,-v.z)));this.g.updateMatrixWorld(true);
    const DS=THREE.DoubleSide,mat={face:toon({map:tx.face},1),mouth:toon({map:tx.mouth,side:DS},1),white:toon({map:tx.white},1),iris:toon({map:tx.iris,alphaTest:.5},1),hl:toon({map:tx.hl,transparent:true,depthWrite:false},1),line:toon({map:tx.line,transparent:true,depthWrite:false,side:DS},1),lash:toon({map:tx.lash,transparent:true,depthWrite:false,side:DS},1),brow:toon({map:tx.brow,transparent:true,depthWrite:false,side:DS},1),body:toon({map:tx.body},0),dress:toon({map:tx.dress,alphaTest:.5,side:DS},2),shoe:toon({map:tx.shoe,side:DS},2),hair:toon({map:tx.hair,vertexColors:true,side:DS},3),hairb:toon({map:tx.hairb,vertexColors:true,alphaTest:.5,side:DS},3)};
    const ord={line:3,lash:5,brow:4,hl:6};this.mo=[];const lin=new THREE.Color();
    for(const p of M.parts){const n=p.nv,g=new THREE.BufferGeometry(),q=new Uint16Array(B,p.p,n*3),P=new Float32Array(n*3);for(let i=0;i<n*3;i++)P[i]=p.lo[i%3]+(p.hi[i%3]-p.lo[i%3])*q[i]/65535;g.setAttribute('position',new THREE.BufferAttribute(P,3));const N0=new Int8Array(B,p.no,n*4),N=new Float32Array(n*3);for(let i=0;i<n;i++)for(let k=0;k<3;k++)N[i*3+k]=N0[i*4+k]/127;g.setAttribute('normal',new THREE.BufferAttribute(N,3));
      g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(B,p.uv,n*2),2,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint8Array(B,p.si,n*4),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(new Uint8Array(B,p.sw,n*4),4,true));g.setIndex(new THREE.BufferAttribute(new Uint16Array(B,p.ix,p.ni),1));
      if(p.c!==undefined){const c=new Uint8Array(B,p.c,n*4),o=new Float32Array(n*3);for(let i=0;i<n;i++){lin.setRGB(c[i*4]/255,c[i*4+1]/255,c[i*4+2]/255,THREE.SRGBColorSpace);lin.toArray(o,i*3)}g.setAttribute('color',new THREE.BufferAttribute(o,3))}
      const mk=Object.keys(p.mo);if(mk.length){g.morphTargetsRelative=true;g.morphAttributes.position=mk.map(k=>{const m=p.mo[k],I=new Uint16Array(B,m.i,m.n),d=new Int16Array(B,m.d,m.n*3),o=new Float32Array(n*3);for(let i=0;i<m.n;i++)for(let c=0;c<3;c++)o[I[i]*3+c]=d[i*3+c]/32767*m.r;const a=new THREE.BufferAttribute(o,3);a.name=k;return a})}
      const m=new THREE.SkinnedMesh(g,mat[p.n]);m.bind(sk,new THREE.Matrix4());m.frustumCulled=false;m.castShadow=['face','body','dress','hair','hairb','shoe'].includes(p.n);if(ord[p.n])m.renderOrder=ord[p.n];this.g.add(m);if(mk.length)this.mo.push([m,mk]);
      const ol={face:['#a8606a',.0011],body:['#a8606a',.0011],dress:['#7a5a96',.0014],hair:['#5b4352',.0011],shoe:['#8a7a92',.0011]}[p.n];if(ol&&!(low&&p.n==='hair')){const o=new THREE.SkinnedMesh(g,outline(mat[p.n],...ol));o.bind(sk,new THREE.Matrix4());o.frustumCulled=false;this.g.add(o);if(mk.length)this.mo.push([o,mk])}}
    this.sx=Math.sign(r.L_UpperArm.x);this.deco();this.spring();this.hago(low);this.ln={u:r.L_UpperArm.distanceTo(r.L_LowerArm),f:r.L_LowerArm.distanceTo(r.L_Hand)};
    this.cur={};for(const s of'LR')this.cur[s]={p:v3(...G.idle[s]),v:v3()};this.fc=this.pc=.25;this.hd=v3();this.tw=0;this.bw=0;this.step(1/60);return this}
  deco(){// 髪飾り: 片側に大輪を二つ、もう片側に一つ。小花と葉を添える
    const K=patches(),s=this.sx,h=this.r.C_Head,o=(x,y,z)=>[x*s,y-h.y+1.4219,z-h.z];const F=(x,y,z,d,r,ci,co)=>rose(K,at(o(x,y,z).map((v,i)=>i===1?v:v),[d[0]*s,d[1],d[2]],x*40),r,ci,co),S=(x,y,z,d,r,ci,co)=>blossom(K,at(o(x,y,z),[d[0]*s,d[1],d[2]],x*70),r,ci,co),Lf=(x,y,z,d,a,r)=>leaf(K,at(o(x,y,z),[d[0]*s,d[1],d[2]]),s>0?a:Math.PI-a,r);
    const y=.115;// 頭の骨から花の基準まで
    F(.088,y+.048,-.045,[.7,.38,-.8],.045,'#e8628f','#ffd3dc');F(.104,y-.022,-.036,[.9,-.02,-.66],.038,'#ef7f98','#ffdcd6');F(-.098,y+.012,-.046,[-.84,.18,-.74],.042,'#d86aa8','#f6c6e4');
    S(.050,y+.088,-.062,[.45,.7,-.7],.019,'#ff8fb4','#ffe6ef');S(.098,y-.068,-.052,[.85,-.2,-.7],.021,'#b79be8','#efe6ff');S(-.088,y+.066,-.048,[-.75,.5,-.65],.021,'#ff8fb4','#fff0f5');S(-.102,y-.042,-.050,[-.85,-.2,-.7],.019,'#b79be8','#efe6ff');S(.120,y+.022,-.010,[1,.1,-.1],.015,'#ffd9a0','#fff6e2');
    Lf(.088,y+.048,-.045,[.7,.38,-.8],2.3,.058);Lf(.104,y-.022,-.036,[.9,0,-.66],-1.2,.052);Lf(.104,y-.022,-.036,[.9,0,-.66],-.5,.05);Lf(.088,y+.048,-.045,[.7,.38,-.8],1.2,.055);Lf(-.098,y+.012,-.046,[-.84,.18,-.74],1.9,.055);Lf(-.098,y+.012,-.046,[-.84,.18,-.74],-1.6,.055);
    const m=toon({vertexColors:true,side:THREE.DoubleSide},2);const f=new THREE.Mesh(K.geo(),m);f.castShadow=true;this.J.C_Head.add(f);
    // 帯の結び (蝶)
    const W=patches(),b=(sg,a,l,w,z,c0,c1)=>W.add((u,v)=>{const t=(u-.5)*2,k=Math.sin(Math.PI*Math.min(1,.12+v*.86)),x=sg*(v*l*Math.cos(a))+t*w*k*Math.sin(a)*-.3*sg,y=v*l*Math.sin(a)+t*w*k,zz=z+Math.sin(v*Math.PI)*.05+(1-t*t)*.012;return v3(x,y,zz)},6,8,c0,c1);
    for(const sg of[-1,1]){b(sg,.32,.155,.052,.01,'#8a5fb0','#d9a7dc');b(sg,.05,.12,.045,.03,'#a872c4','#f3bfe0');W.add((u,v)=>v3(sg*(.02+v*.055)+(u-.5)*(.05+.03*v),-.02-v*.30,.015+.05*Math.sin(v*2.2)+.006*Math.sin(u*9)),4,8,'#8a5fb0','#f0b6d6')}
    W.add((u,v)=>{const a=(u-.5)*3;return v3(Math.sin(a)*.026,(v-.5)*.062,.055+Math.cos(a)*.018)},6,3,'#f6d68e','#f0a9c8');const bw=new THREE.Mesh(W.geo(),m);bw.castShadow=true;const sp=this.r.C_Spine;bw.position.set(0,1.075-sp.y,.088-sp.z);this.J.C_Spine.add(bw)}
  spring(){// ゆれもの: 骨の先端を質点として追いかける
    const C=[];this.bs.forEach((b,i)=>{const n=b.name,hair=/^H\d/.test(n),sk=/Skirt.*[12]$/.test(n),sl=/Sleeve/.test(n);if(!hair&&!sk&&!sl)return;const ch=b.children.find(c=>c.isBone),ax=ch?ch.position.clone():hair?b.position.clone().normalize().multiplyScalar(.05):v3(0,-.08,0);if(ax.length()<.004)ax.set(0,-.05,0);C.push({b,ax,l:ax.length(),st:hair?5.5:sk?26:16,dr:hair?.10:.16,gr:hair?2.6:.6,wd:hair?1:.35,hair,c:v3(),p:v3()})});this.sp=C}
  hago(low){// 羽衣: 両ひじに掛けた薄布
    const N=this.hn=29,P=this.hp=[];for(let i=0;i<N;i++)P.push({c:v3(),p:v3()});const g=this.hg=new THREE.BufferGeometry(),S=4;g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*(S+1)*3),3).setUsage(THREE.DynamicDrawUsage));const al=new Float32Array(N*(S+1)*4),I=[],a=new THREE.Color('#ffb4cc'),b=new THREE.Color('#cbb6ff'),c=new THREE.Color();for(let i=0;i<N;i++)for(let j=0;j<=S;j++){const e=Math.min(i,N-1-i)/((N-1)/2);c.copy(a).lerp(b,e);al.set([c.r,c.g,c.b,(j===0||j===S?.75:.34)*ss(e*9+.15)],(i*(S+1)+j)*4);if(i<N-1&&j<S){const q=i*(S+1)+j;I.push(q,q+1,q+S+1,q+1,q+S+2,q+S+1)}}g.setAttribute('color',new THREE.BufferAttribute(al,4));g.setIndex(I);this.hs=S;
    const m=new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false});this.hm=new THREE.Mesh(g,m);this.hm.frustumCulled=false;this.hm.renderOrder=7;this.g.add(this.hm)}
  // ---- 指示 ----
  gesture(k,d=2.4){if(!G[k])k='idle';this.ge=k;this.gt=d;this.g0=this.t}
  express(k,d=3){this.exk=k;this.et=d}
  // 声に合わせて口を動かす。env: 10ms ごとの音量
  talk(text,env,delay=0){const s=[];for(const c of text){let f=null;for(const k in VW)if(VW[k].includes(c))f=k;if(f)s.push(f);else if(/[一-龠]/.test(c))s.push('A','I');else if(c==='ー'&&s.length)s.push(s.at(-1))}this.env={s:s.length?s:['A'],e:env,t:-delay,d:env.length*.01}}
  place(x,y,z,look){const g=this.g,far=Math.hypot(g.position.x-x,g.position.z-z)>.4;g.position.set(x,y,z);this.yaw=Math.atan2(-(look.x-x),-(look.z-z));if(far||!this.ok){g.rotation.y=this.yaw;this.reset()}}
  reset(){this.ok=false}
  light(sun,col,shade){U.L.value.copy(sun);U.lit.value.copy(col);U.sh.value.copy(shade)}
  arm(s,T,pole){const J=this.J,sg=s==='L'?this.sx:-this.sx,ch=J[s+'_Shoulder'],S=v3().setFromMatrixPosition(J[s+'_UpperArm'].matrixWorld),inv=this.gi;S.applyMatrix4(inv);const d=T.clone().sub(S);let l=d.length();const{u,f}=this.ln,mx=(u+f)*.992,mn=Math.abs(u-f)+.02;l=cl(l,mn,mx);d.normalize();const x=(u*u-f*f+l*l)/(2*l),y=Math.sqrt(Math.max(0,u*u-x*x)),p=pole.clone().addScaledVector(d,-pole.dot(d)).normalize(),E=S.clone().addScaledVector(d,x).addScaledVector(p,y),H=S.clone().addScaledVector(d,l),b0=basis(v3(sg,0,0),v3(0,0,1)).invert(),q1=basis(E.clone().sub(S),p).multiply(b0),q2=basis(H.clone().sub(E),p).multiply(b0);
    const pq=new Q().setFromRotationMatrix(m4.multiplyMatrices(inv,ch.matrixWorld));J[s+'_UpperArm'].quaternion.copy(pq.invert().multiply(q1));J[s+'_LowerArm'].quaternion.copy(q1.clone().invert().multiply(q2));return q2}
  step(dt){if(!this.J)return;dt=Math.min(dt,.05);const J=this.J,g=this.g,e=(a,b,k)=>a+(b-a)*(1-Math.exp(-k*dt));this.t+=dt;const t=this.t;if(this.gt>0){this.gt-=dt;if(this.gt<=0)this.ge='idle'}let ge=G[this.ge];const tg=t-(this.g0||0);
    if(this.yaw!==undefined){let a=this.yaw-g.rotation.y;a=Math.atan2(Math.sin(a),Math.cos(a));g.rotation.y+=a*(1-Math.exp(-5*dt))}
    // 体: 呼吸、重心の移り、跳ねる・お辞儀
    const br=Math.sin(t*1.75),sw=Math.sin(t*.62),hop=ge.hop?Math.max(0,Math.sin(Math.min(tg,1.9)*8.2))*.075*ss(tg*5):0,bob=ge.bob?Math.abs(Math.sin(tg*6))*.012:0;this.bw=e(this.bw,ge.bow?.52*ss(tg/.45)*(1-ss((tg-1.35)/.6)):0,14);this.ho=e(this.ho||0,hop,40);const H=J.C_Hips;H.position.copy(this.hip);H.position.x+=sw*.012;H.position.y+=this.ho+br*.0014-Math.abs(sw)*.0015;H.rotation.set(0,sw*.03,-sw*.018);
    J.C_Spine.rotation.set(-this.bw*.55+bob*2,0,sw*.022);J.C_Chest.rotation.set(-this.bw*.35+br*.008,-sw*.02,sw*.012);J.C_UpperChest.rotation.set(-br*.010-this.bw*.1,0,0);
    // 足は地面に残す
    for(const s of'LR'){const U1=J[s+'_UpperLeg'],K=J[s+'_LowerLeg'],F=J[s+'_Foot'],dx=-(H.position.x-this.hip.x),L=.8,a=Math.atan2(dx,L),k=this.ho>.004?.12:0;U1.quaternion.setFromEuler(new THREE.Euler(k,-sw*.03,a+sw*.018));K.rotation.set(-k*2,0,0);F.rotation.set(k-(this.ho>.004?.35:0),0,-a)}
    g.updateMatrixWorld(true);this.gi=(this.gi||new THREE.Matrix4()).copy(g.matrixWorld).invert();
    // 視線と首
    const hw=v3().setFromMatrixPosition(J.C_Head.matrixWorld);let yw=0,pt=0;if(this.look){const l=this.look.clone().applyMatrix4(this.gi),h=hw.clone().applyMatrix4(this.gi).add(v3(0,.07,-.05));l.sub(h);yw=cl(Math.atan2(-l.x,-l.z),-1.1,1.1);pt=cl(Math.atan2(l.y,Math.hypot(l.x,l.z)),-.6,.6);if(Math.abs(Math.atan2(-l.x,-l.z))>2.2)yw=0}
    const hs=ge.h;this.hd.x=e(this.hd.x,-hs[0]+pt*.55+(ge.clap?Math.sin(t*9)*.012:0),7);this.hd.y=e(this.hd.y,yw*.62,6);this.hd.z=e(this.hd.z,hs[2]*this.sx+Math.sin(t*.47)*.022,5);J.C_Neck.rotation.set(this.hd.x*.4,this.hd.y*.4,this.hd.z*.4);J.C_Head.rotation.set(this.hd.x*.6-this.bw*.1,this.hd.y*.6,this.hd.z*.6,'YXZ');
    this.ey=e(this.ey||0,cl(yw-this.hd.y,-.5,.5),14);this.ep=e(this.ep||0,cl(pt-this.hd.x,-.3,.3),14);const sc=Math.sin(t*1.3)*Math.sin(t*.37)*.02;for(const s of'LR')J[s+'_FaceEye'].rotation.set(this.ep*.30,(this.ey+sc)*.34,0);
    // 腕
    const lift=v3(0,this.ho+br*.003,-this.bw*.24);for(const s of'LR'){const sg=s==='L'?this.sx:-this.sx,c=this.cur[s],T=v3(...ge[s]);if(ge.clap)T.x+=.055*Math.pow(.5+.5*Math.sin(t*17),.8);if(ge.wave&&s==='R')T.x+=Math.sin(t*9.5)*.07;if(ge.hop)T.y-=.10*(.5+.5*Math.cos(tg*8.2));if(ge.bob)T.y+=Math.sin(tg*12)*.012;if(ge.pt&&s==='R'&&this.aim){const a=this.aim.clone().applyMatrix4(this.gi).sub(v3(-.15*this.sx,1.25,0)).normalize();T.set(a.x*sg*.50+.14,1.27+a.y*.3,-a.z*.50)}
      const k=ge.clap||ge.wave?300:150,dm=2*Math.sqrt(k)*.86;c.v.addScaledVector(T.clone().sub(c.p),k*dt).multiplyScalar(Math.exp(-dm*dt*.62));c.p.addScaledVector(c.v,dt);const w=v3(c.p.x*sg,c.p.y,-c.p.z).add(lift),po=v3(ge.e[0]*sg,ge.e[1],-ge.e[2]);this.po=this.po||{};this.po[s]=(this.po[s]||po.clone()).lerp(po,1-Math.exp(-9*dt));const q=this.arm(s,w,this.po[s]);
      // 手首と指
      const hz=J[s+'_Hand'];const tw=ge.pt&&s==='R'?-1.2:this.ge==='think'&&s==='R'?-.9:ge.hop?0:ge.wave&&s==='R'?-1.5:0;this['w'+s]=e(this['w'+s]||0,tw,10);hz.rotation.set(this['w'+s]*sg*0,0,0);J[s+'_LowerArm'].quaternion.multiply(new Q().setFromAxisAngle(v3(1,0,0),this['w'+s]*.6));hz.quaternion.setFromAxisAngle(v3(1,0,0),this['w'+s]*.4);const down=this.ge==='idle'||ge.bow;this['d'+s]=e(this['d'+s]||0,down?.35:this.ge==='think'&&s==='R'?.5:0,8);hz.quaternion.multiply(new Q().setFromAxisAngle(v3(0,0,1),-this['d'+s]*sg*.4)).multiply(new Q().setFromAxisAngle(v3(0,1,0),this['d'+s]*sg*.6));
      const cu=this['c'+s]=e(this['c'+s]??.25,s==='L'&&ge.pt?.3:ge.c,12);['Index','Middle','Ring','Little'].forEach((f,i)=>{const pf=s==='R'&&(ge.pt||this.ge==='think')&&i===0,v=pf?.06:s==='R'&&ge.pt?1:cu;for(let j=1;j<4;j++){const b=J[s+'_'+f+j];if(b)b.rotation.z=e(b.rotation.z,-sg*(.08+v*(j===1?1.25:1.45)+i*.03),12)}});for(let j=1;j<4;j++){const b=J[s+'_Thumb'+j];if(b)b.rotation.y=e(b.rotation.y,sg*(.1+cu*.45),12)}}
    this.face(dt);g.updateMatrixWorld(true);this.swing(dt);this.cloth(dt)}
  face(dt){const e=(a,b,k)=>a+(b-a)*(1-Math.exp(-k*dt)),T={};if(this.et>0)this.et-=dt;Object.assign(T,EX[this.et>0?this.exk:'calm']);
    // まばたき (ときどき2回)
    this.bl-=dt;if(this.bl<-.16)this.bl=Math.random()<.18?.12:1.6+Math.random()*3.6;const joy=(this.w.Joy||0);if(this.bl<0&&!T.Joy&&!T.BlinkL)this.blk=Math.sin(cl(-this.bl/.16)*Math.PI);else this.blk=0;
    let lv=0,vw='A';const E=this.env;if(E){E.t+=dt;if(E.t>E.d)this.env=null;else if(E.t>=0){lv=cl(E.e[Math.min(E.e.length-1,E.t*100|0)]*1.25);vw=E.s[Math.min(E.s.length-1,E.t/E.d*E.s.length|0)]}}
    for(const k of'AIUEO')T[k]=k===vw?lv*(k==='A'?.85:.95):0;const W=this.w;for(const k of['A','I','U','E','O','Fun','Joy','Sorrow','Surprised','Angry','BlinkL','BlinkR'])W[k]=e(W[k]||0,T[k]||0,'AIUEO'.includes(k)?26:9);if(lv>.1&&W.Joy>.0){}W.Blink=Math.max(0,this.blk)*(1-joy);
    for(const[m,mk]of this.mo)mk.forEach((k,i)=>m.morphTargetInfluences[i]=W[k]||0)}
  swing(dt){const J=this.J,hc=v3(0,.085,-.005).applyMatrix4(J.C_Head.matrixWorld),bc=v3().setFromMatrixPosition(J.C_UpperChest.matrixWorld),col=[[hc,.098],[bc.clone().add(v3(0,.02,0)),.105],[v3().setFromMatrixPosition(J.C_Spine.matrixWorld),.115]],pq=new Q(),pp=v3(),n=v3(),f=v3(),q=new Q(),wq=new Q(),gu=.6+.4*Math.sin(this.t*1.1)+.35*Math.sin(this.t*2.7+1);
    for(const s of this.sp){const b=s.b,P=b.parent;P.matrixWorld.decompose(pp,pq,n);const o=b.position.clone().applyMatrix4(P.matrixWorld),r=f.copy(s.ax).applyQuaternion(pq);if(!this.ok){s.c.copy(o).add(r);s.p.copy(s.c)}
      const h=dt,x=s.c.clone().sub(s.p).multiplyScalar(Math.pow(1-s.dr,h*60)).add(s.c);n.copy(o).add(r).sub(s.c);x.addScaledVector(n,1-Math.exp(-s.st*h*(s.hair?.9:1)));x.y-=s.gr*h*h;x.addScaledVector(this.wind,s.wd*h*h*1.15*gu);x.sub(o).setLength(s.l).add(o);
      if(s.hair)for(const[c,R]of col){n.copy(x).sub(c);const d=n.length();if(d<R)x.copy(c).addScaledVector(n,R/d),x.sub(o).setLength(s.l).add(o)}
      s.p.copy(s.c);s.c.copy(x);n.copy(x).sub(o).normalize();const r0=v3().copy(s.ax).applyQuaternion(pq).normalize();wq.setFromUnitVectors(r0,n).multiply(pq);b.quaternion.copy(q.copy(pq).invert().multiply(wq));b.updateMatrix();b.matrixWorld.multiplyMatrices(P.matrixWorld,b.matrix)}}
  cloth(dt){const J=this.J,P=this.hp,N=this.hn,g=this.g,m=(N-1)/2,ia=8,ib=N-9,ey=new Q();g.getWorldQuaternion(ey);const bk=v3(0,0,1).applyQuaternion(ey),rt=v3(1,0,0).applyQuaternion(ey),w=n=>v3().setFromMatrixPosition(J[n].matrixWorld),mix=(a,b,t)=>a.clone().lerp(b,t);const s=this.sx,hold=S=>mix(w(S+'_LowerArm'),w(S+'_Hand'),.12).addScaledVector(bk,.035).add(v3(0,-.01,0)),a=hold(s>0?'R':'L'),b=hold(s>0?'L':'R'),c=w('C_Spine').addScaledVector(bk,.235).add(v3(0,.10,0)),seg=.082,gy=g.position.y+.06;
    const tgt=i=>{if(i===ia)return a;if(i===ib)return b;if(i>ia&&i<ib){const t=(i-ia)/(ib-ia),q=mix(a,b,t);return q.addScaledVector(bk,Math.sin(t*Math.PI)*.20).add(v3(0,-Math.sin(t*Math.PI)*.05,0))}const k=i<ia?ia-i:i-ib,o=i<ia?a:b,sg=i<ia?-1:1;return o.clone().addScaledVector(rt,sg*(.03+k*.012)).addScaledVector(bk,.05+k*.012).add(v3(0,-k*seg,0))};
    if(!this.ok){for(let i=0;i<N;i++){P[i].c.copy(tgt(i));P[i].p.copy(P[i].c)}this.ok=true}
    const gu=.5+.5*Math.sin(this.t*1.3)+.3*Math.sin(this.t*3.1);for(let i=0;i<N;i++){const q=P[i],T=tgt(i);if(i===ia||i===ib){q.p.copy(q.c);q.c.copy(T);continue}const x=q.c.clone().sub(q.p).multiplyScalar(.955).add(q.c);x.y-=3.2*dt*dt;x.addScaledVector(this.wind,dt*dt*(1.6+.8*Math.sin(i*.9+this.t*2.2))*gu);x.lerp(T,1-Math.exp(-(i>ia&&i<ib?9:1.6)*dt));q.p.copy(q.c);q.c.copy(x)}
    for(let k=0;k<5;k++)for(let i=0;i<N-1;i++){const A=P[i].c,B=P[i+1].c,d=B.clone().sub(A),l=d.length()||1e-4,mid=i>=ia&&i<ib;if(mid&&l<seg*1.25)continue;const f=(l-(mid?seg*1.25:seg))/l,wa=i===ia||i===ib?0:.5,wb=i+1===ia||i+1===ib?0:.5,t=wa+wb||1;A.addScaledVector(d,f*wa/t);B.addScaledVector(d,-f*wb/t)}
    const o=g.position,pa=this.hg.attributes.position,S=this.hs,out=v3(),tn=v3(),wd=v3(),lp=v3();for(let i=0;i<N;i++){const q=P[i].c;if(q.y<gy)q.y=gy;const dx=q.x-o.x,dz=q.z-o.z,rr=Math.hypot(dx,dz),y=q.y-g.position.y,R=y<1?.17+.17*(1-y):.15;if(rr<R&&rr>1e-4&&i!==ia&&i!==ib){q.x=o.x+dx/rr*R;q.z=o.z+dz/rr*R}}
    for(let i=0;i<N;i++){const q=P[i].c;out.set(q.x-o.x,0,q.z-o.z).normalize();tn.copy(P[Math.min(N-1,i+1)].c).sub(P[Math.max(0,i-1)].c).normalize();wd.crossVectors(tn,out).normalize();const e=Math.min(i,N-1-i)/m,W=(.05+.075*Math.sin(Math.PI*cl(e)))*(i===ia||i===ib?.55:1);for(let j=0;j<=S;j++){const u=j/S-.5;lp.copy(q).addScaledVector(wd,u*2*W).addScaledVector(out,Math.sin(u*7+i*.6+this.t*1.6)*.012).applyMatrix4(this.gi);pa.setXYZ(i*(S+1)+j,lp.x,lp.y,lp.z)}}pa.needsUpdate=true}
}
