// キャラクターの形状・骨・質感の読み込み
import * as THREE from 'three';
const A='assets/ch/';
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function gunzip(u){return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
export async function loadFigure(id,low){
  const{default:D}=await import(`./ch/${id}.js`),bin=await gunzip(b64(D.gz)),M=D.meta,B=bin.buffer,tl=new THREE.TextureLoader(),tex={};
  const T=(k,srgb)=>tl.loadAsync(`${A}${id}_${k}.webp`).then(t=>{if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=low?2:8;tex[k]=t}).catch(()=>{});
  const has=n=>M.parts.some(p=>p.m===n),col=['skin','shirt','pants','shoe','glove','cap','belt','hair','eye','brow','lash','teeth'].filter(has),nor=['shirtN','pantsN','gloveN'];await Promise.all([...col.map(k=>T(k,1)),...nor.map(k=>T(k,0))]);
  const geo={};for(const p of M.parts){const g=new THREE.BufferGeometry(),n=p.nv,q=new Uint16Array(B,p.p,n*3),P=new Float32Array(n*3);for(let i=0;i<n*3;i++)P[i]=p.lo[i%3]+(p.hi[i%3]-p.lo[i%3])*q[i]/65535;
    g.setAttribute('position',new THREE.BufferAttribute(P,3));const N0=new Int8Array(B,p.no,n*4),N=new Float32Array(n*3);for(let i=0;i<n;i++)for(let k=0;k<3;k++)N[i*3+k]=N0[i*4+k]/127;g.setAttribute('normal',new THREE.BufferAttribute(N,3));
    g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(B.slice(p.uv,p.uv+n*4)),2,true));g.setAttribute('skinIndex',new THREE.BufferAttribute(new Uint8Array(B,p.si,n*4),4));g.setAttribute('skinWeight',new THREE.BufferAttribute(new Uint8Array(B,p.sw,n*4),4,true));
    const ao=new Uint8Array(B,p.ao,n),C=new Float32Array(n*3),sk=p.n==='skin';for(let i=0;i<n;i++){const a=Math.pow(ao[i]/255,sk?(id==='mina'||id==='rio'?.6:1.1):1.35);C[i*3]=sk?.45+.55*a:.1+.9*a;C[i*3+1]=sk?.2+.8*a:.1+.9*a;C[i*3+2]=sk?.16+.84*a:.12+.88*a}g.setAttribute('color',new THREE.BufferAttribute(C,3));
    g.setIndex(new THREE.BufferAttribute(n<65536?new Uint16Array(B.slice(p.ix,p.ix+p.ni*2)):new Uint32Array(B.slice(p.ix,p.ix+p.ni*4)),1));
    const mk=Object.keys(p.mo);if(mk.length){g.morphTargetsRelative=true;g.morphAttributes.position=mk.map(k=>{const m=p.mo[k],I=new Uint16Array(B,m.i,m.n),d=new Int16Array(B,m.d,m.n*3),o=new Float32Array(n*3);for(let i=0;i<m.n;i++)for(let c=0;c<3;c++)o[I[i]*3+c]=d[i*3+c]/32767*m.r;const a=new THREE.BufferAttribute(o,3);a.name=k;return a});g.userData.mk=mk}
    geo[p.n]=g}
  return{meta:M,geo,tex}}
export function buildFigure(D,def){
  const{meta,geo,tex}=D,G=new THREE.Group(),bones=meta.bones.map(n=>{const b=new THREE.Bone();b.name=n;b.position.fromArray(meta.J[n]);G.add(b);return b}),inv=meta.bones.map(n=>new THREE.Matrix4().makeTranslation(...meta.J[n].map(v=>-v))),sk=new THREE.Skeleton(bones,inv);
  const P=(o)=>{if('map'in o&&!o.map)delete o.map;return new THREE.MeshPhysicalMaterial({vertexColors:true,...o})},C=c=>new THREE.Color(c),nm=(t,s)=>tex[t]?{normalMap:tex[t],normalScale:new THREE.Vector2(s,s)}:{};
  const mats={skin:P({map:tex.skin,roughness:.56,sheen:.55,sheenRoughness:.42,sheenColor:C(def.id==='rio'?'#a86a4a':def.id==='gen'?'#d08a68':'#ff9a80'),clearcoat:.08,clearcoatRoughness:.5}),
    shirt:P({map:tex.shirt,roughness:.84,sheen:.35,sheenRoughness:.6,sheenColor:C('#ffffff'),side:THREE.DoubleSide,...nm('shirtN',.8)}),pants:P({map:tex.pants,roughness:.88,sheen:.25,sheenRoughness:.6,side:THREE.DoubleSide,...nm('pantsN',.8)}),
    shoe:P({map:tex.shoe,side:THREE.DoubleSide,roughness:.42,clearcoat:.35,clearcoatRoughness:.35}),glove:P({map:tex.glove,roughness:.6,...nm('gloveN',.6)}),cap:P({map:tex.cap,roughness:.86,sheen:.35,side:THREE.DoubleSide}),
    belt:P({map:tex.belt,roughness:.45,clearcoat:.3}),hair:P({map:tex.hair,roughness:.42,alphaTest:.38,side:THREE.DoubleSide,clearcoat:.25,clearcoatRoughness:.45,sheen:.5,sheenRoughness:.35,sheenColor:C(def.hair).lerp(C('#fff'),.35)}),eye:P({map:tex.eye,roughness:.06,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.2,transparent:false}),
    brow:P({map:tex.brow,roughness:.8,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),lash:P({map:tex.lash,roughness:.7,transparent:true,depthWrite:false,side:THREE.DoubleSide}),teeth:P({map:tex.teeth,roughness:.25}),stache:P({color:def.hair,roughness:.7,sheen:.5})};
  for(const k in mats)if(!meta.parts.some(p=>p.m===k))delete mats[k];const M={};for(const p of meta.parts){const m=new THREE.SkinnedMesh(geo[p.n],mats[p.m]);m.bind(sk,new THREE.Matrix4());m.frustumCulled=false;m.castShadow=!['brow','lash','teeth','eye'].includes(p.n);m.receiveShadow=true;if(p.n==='brow')m.renderOrder=3;if(p.n==='lash')m.renderOrder=4;G.add(m);M[p.n]=m}
  // 靴の履き口をふさぐ靴下
  if(def.bottom==='pants'){const sm=P({color:def.id==='gen'?'#e9dfc6':'#f6f6f4',roughness:.9});sm.vertexColors=false;for(const s of'LR'){const a=new THREE.Vector3(...meta.J['foot'+s]),k=new THREE.Vector3(...meta.J['shin'+s]).sub(a).normalize(),fb=bones.find(b=>b.name==='foot'+s),sb=bones.find(b=>b.name==='shin'+s),e=new THREE.Mesh(new THREE.SphereGeometry(.043,16,12),sm);e.scale.set(1.12,.9,.95);e.position.set(-.008,-.008,0);fb.add(e);const c=new THREE.Mesh(new THREE.CylinderGeometry(.044,.039,.12,16,1),sm),o=a.clone().sub(new THREE.Vector3(...meta.J['shin'+s]));c.position.copy(o).addScaledVector(k,.05);c.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),k);sb.add(c)}}
  const morph=(k,v)=>{for(const n in M){const mk=M[n].geometry.userData.mk;if(mk){const i=mk.indexOf(k);if(i>=0)M[n].morphTargetInfluences[i]=v}}};
  return{G,bones:Object.fromEntries(bones.map(b=>[b.name,b])),J:meta.J,meta,M,mats,morph,sk}}
