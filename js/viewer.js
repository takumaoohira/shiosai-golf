// ギアを手に取って眺めるための小さな撮影台
import * as THREE from 'three';
import {buildClub,LIE_ANGLE} from './clubs.js';
import {ballMat} from './gear.js';
let V=null;
function studio(r){const s=new THREE.Scene(),box=(c,i,x,y,z,a,b,d)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(a,b,d),new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(i)}));m.position.set(x,y,z);m.lookAt(0,0,0);s.add(m)};s.background=new THREE.Color('#1a2422').multiplyScalar(.55);
  box('#fff6e8',9,0,6,-1,5,3,.1);box('#ffffff',6,-6,2,2,1.2,5,.1);box('#dfeaff',5,6,1.5,1,1,5,.1);box('#ffffff',3,1,1,-7,6,.7,.1);box('#ffe2b8',2.4,0,-5,3,6,2,.1);box('#ffffff',3.5,0,2.5,7,3,.5,.1);const p=new THREE.PMREMGenerator(r),t=p.fromScene(s,.03).texture;p.dispose();return t}
export function openViewer(cv,o={}){closeViewer();const r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:!!o.keep});r.setPixelRatio(o.pr||Math.min(2,devicePixelRatio||1));r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;const s=new THREE.Scene(),cam=new THREE.PerspectiveCamera(24,1,.01,10),pv=new THREE.Group(),it=new THREE.Group();s.environment=studio(r);pv.add(it);s.add(pv);const L=new THREE.DirectionalLight('#fff4e0',1.6);L.position.set(-.6,1.2,.8);s.add(L);
  V={r,s,cam,pv,it,cv,yaw:0,pit:0,auto:1,q:o.q||512};let d=null;
  cv.addEventListener('pointerdown',e=>{d=[e.clientX,e.clientY];V.auto=0;try{cv.setPointerCapture(e.pointerId)}catch(_){}});cv.addEventListener('pointermove',e=>{if(!d||!V)return;V.yaw+=(e.clientX-d[0])*.011;V.pit=Math.max(-1.5,Math.min(1.5,V.pit+(e.clientY-d[1])*.009));d=[e.clientX,e.clientY];draw()});for(const k of['pointerup','pointercancel'])cv.addEventListener(k,()=>{d=null});
  let t0=0;const me=V,loop=t=>{if(V!==me)return;if(!cv.isConnected){closeViewer();return}requestAnimationFrame(loop);const dt=Math.min(.05,(t-t0)/1e3);t0=t;if(V.auto&&!matchMedia('(prefers-reduced-motion:reduce)').matches){V.yaw+=dt*.45;draw()}};requestAnimationFrame(loop);return V}
export function closeViewer(){if(!V)return;const v=V;V=null;v.s.environment?.dispose();v.it.traverse(o=>{if(o.name==='ball')o.geometry.dispose()});v.r.dispose();v.r.forceContextLoss()}
// 最初に見せる角度: [yaw, pitch, 距離]
const POSE={wood:[3.72,.5,.4],iron:[-.3,.12,.27],putt:[3.6,.62,.36],ball:[-.35,.18,.135]};
export function showGear(k,i){if(!V)return;const{it,pv}=V;it.clear();pv.rotation.set(0,0,0);pv.updateMatrixWorld(true);it.position.set(0,0,0);it.rotation.set(0,0,0);
  if(k==='ball'){const b=new THREE.Mesh(new THREE.SphereGeometry(.02135,96,64),ballMat(i,2048));b.name='ball';b.rotation.set(.12,-.1,.16);it.add(b)}
  else{const c=new THREE.Group();buildClub(c,k,.62,i,V.q);c.position.y=.62;const w=new THREE.Group();w.add(c);w.rotation.z=Math.PI/2-LIE_ANGLE[k];const g=new THREE.Group();g.add(w);it.add(g);g.updateMatrixWorld(true);const h=c.getObjectByName('head'),b=new THREE.Box3().setFromObject(h),m=b.getCenter(new THREE.Vector3());g.position.set(-m.x,-m.y-.004,-m.z)}
  [V.yaw,V.pit,V.dist]=POSE[k];V.auto=1;V.k=k;draw()}
export function draw(){if(!V)return;const{r,cv,cam,pv,s}=V,w=cv.clientWidth||cv.width,h=cv.clientHeight||cv.height;if(V.w!==w||V.h!==h){V.w=w;V.h=h;r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()}{const D=V.dist*Math.max(1,1.35/cam.aspect)*(h<260&&V.k!=='ball'?1.12:1),up=V.k==='ball'?0:-D*.035*(h<260?1.5:1);cam.position.set(0,up,D);cam.lookAt(0,up,0)}pv.rotation.set(V.pit,V.yaw,0,'XYZ');r.render(s,cam)}
export const setView=(y,p,d)=>{if(V){V.yaw=y;V.pit=p;if(d)V.dist=d;V.auto=0;draw()}};
