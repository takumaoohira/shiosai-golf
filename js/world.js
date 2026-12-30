// 景観: 空・地形・水・樹木・芝・小物
import * as THREE from 'three';
import {ballMat} from './gear.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {rock02,rock05} from './rocks.js';
import {TREE_H,CUP} from './physics.js';
import {noise,rng} from './course.js';
import {cliff,props,makeCart} from './props.js';
const V3=THREE.Vector3,C=THREE.Color;
const A='assets/';
// 空: 実写パノラマ。u,el は HDR から測った太陽の位置
const SKY={
 morning:{u:.6001,el:37.8,sun:[1,.93,.8],I:3.3,amb:.85,fog:'#b9c9d8',fd:.00115,exp:1.16,bird:1,cl:.45},
 noon:{u:.5952,el:48,sun:[1,.97,.88],I:3.7,amb:.9,fog:'#a9c0dc',fd:.00085,exp:1.08,bird:1,cl:.8},
 after:{u:.6372,el:20,sun:[1,.86,.62],I:3.6,amb:.85,fog:'#c3cbd6',fd:.0009,exp:1.0,bird:.6,cl:.5},
 eve:{u:.6128,el:15,sun:[1,.68,.38],I:3.5,amb:.78,fog:'#c9b49c',fd:.0012,exp:1.06,bird:.3,cl:.5}};
const SPEC={firA:9.4225,firB:6.9842,jaca:12.0158,oakA:2.5835,oakB:2.9565,small:2.9099,bush:1.1574,matsu:5.4,azalea:1.02,reed:.98,tuft:.36}; // アトラス1コマの半幅(m)

export class World{
  constructor(canvas,low){
    const r=this.r=new THREE.WebGLRenderer({canvas,context:canvas.getContext('webgl2',{alpha:false,antialias:!low,powerPreference:'high-performance'})||undefined,antialias:!low});
    r.toneMapping=THREE.ACESFilmicToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.outputColorSpace=THREE.SRGBColorSpace;
    this.scene=new THREE.Scene();this.cam=new THREE.PerspectiveCamera(46,1,.08,9000);this.low=low;this.time=0;
    this.sun=new THREE.DirectionalLight(0xffffff,3);this.sun.castShadow=true;const sh=this.sun.shadow;sh.mapSize.set(low?1024:2048,low?1024:2048);
    const sc=sh.camera;sc.left=sc.bottom=-5;sc.right=sc.top=5;sc.near=1;sc.far=80;sh.bias=-.0004;sh.normalBias=.012;sh.radius=3;
    this.scene.add(this.sun,this.sun.target);this.tex={};this.hole=null;this.group=new THREE.Group();this.scene.add(this.group);
    this.U={time:{value:0},sunDir:{value:new V3(0,1,0)},sunCol:{value:new C()},amb:{value:new C()},gnd:{value:new C()},fogCol:{value:new C()},fogD:{value:.001},sky:{value:null},skyRot:{value:0},
      sdf:{value:null},sd2:{value:null},hgt:{value:null},shd:{value:null},org:{value:new THREE.Vector4()},pin:{value:new V3()},cupR:{value:CUP},grid:{value:0},gridC:{value:new THREE.Vector4()},wind:{value:new THREE.Vector2()},
      gC:{value:new THREE.Vector2()},stripe:{value:new THREE.Vector2(0,1)},seaside:{value:0},cloudK:{value:.6}};
  }
  async load(prog){
    const tl=new THREE.TextureLoader(),jobs=[];const T=(k,f,srgb,rep=true)=>jobs.push(tl.loadAsync(A+f).then(t=>{if(srgb)t.colorSpace=THREE.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=this.low?4:8;this.tex[k]=t}));
    for(const k of['green','fair','rough','forest','sand','rock']){T('g_'+k,`g_${k}.webp`,1);T('gn_'+k,`gn_${k}.webp`,0)}
    T('water','gn_water.webp',0);for(const k of['roof','plaster','planks'])T(k,`g_${k}.webp`,1);
    for(const k in SPEC){T('t_'+k,`t_${k}.webp`,1,false);T('n_'+k,`n_${k}.webp`,0,false)}
    const gl=new GLTFLoader();this.rocks=[];for(const n of['02','05'])jobs.push(gl.parseAsync(Uint8Array.from(atob(n==='02'?rock02:rock05),c=>c.charCodeAt(0)).buffer,'').then(g=>{const w=[];g.scene.traverse(o=>{if(o.isMesh){o.updateWorldMatrix(true,false);const ge=o.geometry.clone();ge.applyMatrix4(o.matrixWorld);const m=o.material,R=(f,c)=>tl.loadAsync(A+`rock${n}_${f}.webp`).then(t=>{t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;if(c)t.colorSpace=THREE.SRGBColorSpace;return t});m.side=THREE.DoubleSide;this.rocks.push({g:ge,m});w.push(R('diff',1).then(t=>m.map=t),R('nor').then(t=>m.normalMap=t))}});return Promise.all(w)}));
    let n=0;for(const j of jobs)j.then(()=>prog?.(++n/jobs.length));await Promise.all(jobs);
    this.buildShared();
  }
  buildShared(){
    // 太陽方向に投影する木影用のシルエット
    this.sil={};for(const k in SPEC){const im=this.tex['t_'+k].image,s=im.width/4,c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.drawImage(im,s,0,s,s,0,0,128,128);x.globalCompositeOperation='source-in';x.fillStyle='#000';x.fillRect(0,0,128,128);this.sil[k]=c}
    // 空
    this.skyMat=new THREE.ShaderMaterial({uniforms:{sky:this.U.sky,skyRot:this.U.skyRot,fogCol:this.U.fogCol},side:THREE.BackSide,depthWrite:false,toneMapped:false,fog:false,
      vertexShader:`varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}`,
      fragmentShader:`uniform sampler2D sky;uniform float skyRot;uniform vec3 fogCol;varying vec3 d;void main(){vec3 n=normalize(d);float u=fract((atan(n.z,n.x)-skyRot)/6.2831853+.5),v=acos(clamp(n.y,-1.,1.))/3.14159265*2048./1088.;
        vec3 c=textureLod(sky,vec2(u,1.-min(v,.94)),0.).rgb;c=mix(c,fogCol,smoothstep(.06,-.02,n.y)*.55);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
    this.sky=new THREE.Mesh(new THREE.SphereGeometry(4000,32,24),this.skyMat);this.sky.frustumCulled=false;this.sky.renderOrder=-10;this.scene.add(this.sky);
    this.terrainMat=this.makeTerrain();this.outerMat=this.makeTerrain(true);this.waterMat=this.makeWater();this.treeMats={};for(const k in SPEC)this.treeMats[k]=this.makeTree(k);
    this.makeGrass();this.makePin();this.makeBall();this.makeMarkers();
  }
  GL(){return `
   uniform sampler2D sdf,sd2,shd;uniform vec4 org;uniform float time,cloudK;
   vec2 guv(vec2 p){return (vec2(p.x-org.x,-p.y-org.y)+.5)/org.zw;}
   float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
   float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
   float fb(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.2;}
   float cld(vec2 p){return 1.-cloudK*.62*smoothstep(.5,.64,fb(p*.0065+time*vec2(.006,.0045)));}
  `}
  makeTerrain(outer){
    const m=new THREE.MeshStandardMaterial({roughness:1,metalness:0,envMapIntensity:1}),U=this.U,t=this.tex;
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,{sdf:U.sdf,sd2:U.sd2,shd:U.shd,org:U.org,time:U.time,pin:U.pin,cupR:U.cupR,grid:U.grid,gridC:U.gridC,stripe:U.stripe,seaside:U.seaside,hgt:U.hgt,sunD:U.sunDir,cloudK:U.cloudK});
      for(const k of['green','fair','rough','forest','sand','rock']){s.uniforms['g_'+k]={value:t['g_'+k]};if(k!=='fair')s.uniforms['gn_'+k]={value:t['gn_'+k]}}
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;varying vec3 wn;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;wn=normal;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
       varying vec3 wp;varying vec3 wn;uniform sampler2D g_green,g_fair,g_rough,g_forest,g_sand,g_rock,gn_green,gn_rough,gn_forest,gn_sand,gn_rock,hgt;uniform vec3 pin,sunD;uniform float cupR,grid,seaside;uniform vec4 gridC;uniform vec2 stripe;
       ${this.GL()}
       float bsh=1.;vec3 dN=vec3(0,0,1);float rgh=.95;vec3 emi=vec3(0);
       vec3 det(sampler2D t,vec2 p,float a){vec3 c=texture2D(t,p*a).rgb/max(textureLod(t,p*a,9.).rgb,.02);vec3 e=texture2D(t,p.yx*a*.19+.37).rgb/max(textureLod(t,p,9.).rgb,.02);return mix(vec3(1.),c,.92)*mix(vec3(1.),e,.5);}
       float hb(vec2 p){vec2 q=vec2(p.x-org.x,-p.y-org.y);ivec2 i=ivec2(floor(q));vec2 f=q-vec2(i);
         return mix(mix(texelFetch(hgt,i,0).r,texelFetch(hgt,i+ivec2(1,0),0).r,f.x),mix(texelFetch(hgt,i+ivec2(0,1),0).r,texelFetch(hgt,i+ivec2(1,1),0).r,f.x),f.y);}
      `).replace('#include <map_fragment>',`
       vec2 P=wp.xz;vec3 N=normalize(wn);float dist=length(cameraPosition-wp);
       ${outer?'vec4 S=vec4(60.,60.,60.,60.);vec4 S2=vec4(60.,60.,60.,60.);bsh=mix(1.,.72,smoothstep(.42,.6,fb(P*.03)));':
        `vec2 q=P-pin.xz;if(dot(q,q)<cupR*cupR)discard;vec2 gu=guv(P);vec4 S=texture2D(sdf,gu);vec4 S2=texture2D(sd2,gu);bsh=1.-texture2D(shd,gu).r;`}
       bsh*=cld(P);
       float m1=fb(P*.045),m2=fb(P*.31+4.),eN=(vn(P*2.3)-.5)*.5+(vn(P*9.)-.5)*.22;
       float px=max(fwidth(P.x)+fwidth(P.y),.015);
       #define ED(v,w) smoothstep((w),-(w),(v))
       vec3 deep=mix(vec3(.078,.142,.03),vec3(.118,.172,.04),m1)*det(g_rough,P,.42);
       vec3 fst=mix(vec3(.10,.105,.045),vec3(.075,.12,.03),m2)*det(g_forest,P,.3);
       float wood=smoothstep(16.,30.,S.r+(m1-.5)*22.);
       vec3 col=mix(deep,fst,wood*.75);
       {float dry=smoothstep(.52,.72,fb(P*.085+9.));deep=mix(deep,vec3(.2,.19,.075)*det(g_rough,P,.42),dry*.6);col=mix(deep,fst,wood*.75);}
       vec3 rf=mix(vec3(.095,.18,.032),vec3(.12,.2,.04),m1)*det(g_rough,P,.5)*mix(.74,1.12,fb(P*.8+2.))*mix(vec3(1.),vec3(1.22,1.04,1.05),smoothstep(.56,.72,fb(P*.17+31.)));
       col=mix(col,rf,ED(S.r-17.+eN*8.,2.5));
       vec3 sm=vec3(.095,.195,.034)*mix(.92,1.08,m1)*det(g_fair,P,.45);
       col=mix(col,sm,ED(S.r-3.+eN,.12+px));
       // 刈り目
       vec2 ax=vec2(dot(P,vec2(stripe.y,stripe.x)),dot(P,vec2(-stripe.x,stripe.y)));
       float vd=dot(normalize(cameraPosition.xz-P),vec2(stripe.x,-stripe.y));
       float st=smoothstep(-.06,.06,sin(ax.x*.62))*2.-1.;
       vec3 fw=vec3(.112,.225,.04)*mix(vec3(.86,.9,.88),vec3(1.14,1.08,1.05),m1)*mix(.93,1.07,m2)*mix(1.,.9,smoothstep(.6,.75,fb(P*1.7+5.)))*(1.+st*.1*(.5+.8*abs(vd)))*det(g_fair,P,.55);
       col=mix(col,fw,ED(S.r+eN*.35,.06+px));
       float tz=ED(S2.r,.05+px);col=mix(col,vec3(.11,.225,.043)*(1.+.08*(smoothstep(-.1,.1,sin(P.x*3.6))*2.-1.))*det(g_fair,P,.6),tz);
       float gz=ED(S.g-1.3+eN*.12,.05+px);col=mix(col,vec3(.106,.215,.042)*det(g_fair,P,.7),gz);
       float g0=ED(S.g+eN*.06,.035+px);float gs=smoothstep(-.12,.12,sin(ax.x*2.3+ax.y*.9))*2.-1.;
       vec3 gr=vec3(.135,.265,.058)*mix(.95,1.05,m2)*(1.+gs*.055)*mix(vec3(1.),det(g_green,P,.9),.75);col=mix(col,gr,g0);
       // 木の根元の落ち葉
       float lt=smoothstep(4.6,.6,S2.a+eN*3.)*smoothstep(3.,8.,S.r);col=mix(col,mix(vec3(.15,.105,.055),vec3(.23,.155,.075),vn(P*5.))*det(g_forest,P,.6),lt*.72);
       // カート道
       float pw=S2.b+(vn(P*1.7)-.5)*.1,pz=ED(pw,.05+px)*smoothstep(.2,.6,S.a);vec3 asph=vec3(.235,.225,.205)*mix(.86,1.1,fb(P*.7))*mix(.9,1.08,vn(P*38.))*mix(.8,1.,smoothstep(.02,.05,abs(vn(P*.9+3.)-.5)));float curb=smoothstep(-.17,-.13,pw);asph=mix(asph,vec3(.42,.41,.38)*mix(.9,1.05,vn(P*9.)),curb);asph*=mix(.72,1.,smoothstep(0.,-.04,pw));
       col*=1.-.3*smoothstep(.55,.0,pw)*(1.-pz);col=mix(col,asph,pz);
       float sl=1.-N.y;
       // 岩肌・崖
       float rk=smoothstep(.2,.36,sl+(m2-.5)*.14)*(1.-g0);
       ${outer?'rk=max(rk,seaside*smoothstep(5.,1.5,wp.y+m2*3.));':'rk=max(rk,seaside*smoothstep(3.2,.8,S.a+m2*2.));rk*=step(.5,seaside)*.0+1.;'}
       vec3 tw=pow(abs(N),vec3(4.));tw/=tw.x+tw.y+tw.z;
       vec3 rc=texture2D(g_rock,wp.zy*.09).rgb*tw.x+texture2D(g_rock,P*.09).rgb*tw.y+texture2D(g_rock,wp.xy*.09).rgb*tw.z;rc=mix(rc,vec3(dot(rc,vec3(.33))),.55)*vec3(1.25,1.18,1.05);
       col=mix(col,rc,rk);
       // 砂
       float bz=ED(S.b+eN*.22,.04+px);vec3 snd=vec3(.66,.6,.47)*mix(vec3(1.),det(g_sand,P,.4),.55)*mix(.93,1.05,m2);
       float rake=sin((ax.x+m2*1.2)*34.)*.035*smoothstep(14.,3.,dist)*smoothstep(-.3,-1.,S.b);col=mix(col,snd*(1.+rake),bz);
       float lip=smoothstep(.0,.3,S.b)*smoothstep(.75,.3,S.b)*(1.-g0);col*=1.-.32*lip;
       // 水際
       float wt=smoothstep(1.2,-.3,S.a+eN)*(1.-rk);col=mix(col,vec3(.19,.16,.11)*det(g_sand,P,.4),wt*(1.-gz));col*=mix(1.,.5,smoothstep(.1,-1.6,S.a));
       col*=mix(.93,1.07,vn(P*.012));
       // 細部法線
       vec3 ng=texture2D(gn_green,P*.9).xyz*2.-1.,nr=texture2D(gn_rough,P*.5).xyz*2.-1.,ns=texture2D(gn_sand,P*.4).xyz*2.-1.,nk=(texture2D(gn_rock,wp.zy*.09).xyz*tw.x+texture2D(gn_rock,P*.09).xyz*tw.y+texture2D(gn_rock,wp.xy*.09).xyz*tw.z)*2.-1.;
       float sg=max(g0,ED(S.r,.1));dN=mix(nr*vec3(1.3,1.3,1.),ng*vec3(.6,.6,1.),sg);dN=mix(dN,ns*vec3(1.2,1.2,1.),bz);dN=mix(dN,nk*vec3(1.6,1.6,1.),rk);dN=mix(dN,vec3(0.,0.,1.),pz*.85);dN.xy*=smoothstep(90.,6.,dist);
       rgh=mix(.93,.8,sg*.6);
       ${outer?'':`if(grid>.01){float ga=grid*smoothstep(1.2,.2,S.g)*smoothstep(gridC.w,gridC.w*.72,length(P-gridC.xy));if(ga>.01){vec2 e=vec2(.5,0.);float h0=hb(P);vec2 gd=vec2(hb(P+e.xy)-hb(P-e.xy),hb(P+e.yx)-hb(P-e.yx));
         vec2 c=P;vec2 w=fwidth(c)*1.1+.007;vec2 l=smoothstep(w,vec2(0.),abs(fract(c+.5)-.5));
         float dh=clamp((h0-gridC.z)*7.,-1.,1.);vec3 gc=dh>0.?mix(vec3(.75,.95,1.),vec3(1.,.25,.12),dh):mix(vec3(.75,.95,1.),vec3(.1,.3,1.),-dh);
         float ln=max(l.x,l.y)*.42;vec2 dr=vec2(fract(c.x+time*gd.x*7.+.5)-.5,fract(c.y+time*gd.y*7.+.5)-.5);
         float dx=smoothstep(.055,.025,length(vec2(dr.x,(fract(c.y+.5)-.5)*1.)))*step(.012,abs(gd.x)),dy=smoothstep(.055,.025,length(vec2((fract(c.x+.5)-.5),dr.y)))*step(.012,abs(gd.y));
         col=mix(col,gc*.55,ln*ga);emi=gc*(ln*.16+max(dx,dy)*.85)*ga;}}`}
       diffuseColor.rgb=col;`)
       .replace('#include <roughnessmap_fragment>','float roughnessFactor=rgh;')
       .replace('#include <normal_fragment_maps>',`{vec3 T=normalize(vec3(1.,0.,0.)-N*N.x),B=normalize(cross(T,N));vec3 nn=normalize(T*dN.x-B*dN.y*-1.+N*max(dN.z,.3));normal=normalize((viewMatrix*vec4(nn,0.)).xyz);}`)
       .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=emi;')
       .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=bsh;'))
       // 芝の逆光透過
       .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n reflectedLight.directDiffuse+=diffuseColor.rgb*pow(max(dot(normalize(wp-cameraPosition),sunD),0.),3.)*.35*bsh*directionalLights[0].color*.32;')
    };m.customProgramCacheKey=()=>outer?'to':'ti';return m}
  makeTree(k){const U=this.U;return new THREE.ShaderMaterial({uniforms:{map:{value:this.tex['t_'+k]},nor:{value:this.tex['n_'+k]},half_:{value:SPEC[k]},sunDir:U.sunDir,sunCol:U.sunCol,amb:U.amb,gnd:U.gnd,fogCol:U.fogCol,fogD:U.fogD,time:U.time,cloudK:U.cloudK,flw:{value:k==='azalea'?1:k==='tuft'||k==='reed'?-1:0},far0:{value:k==='tuft'?95:k==='reed'?600:9e4},tint:{value:new C(k==='matsu'?'#f2ffe6':k==='tuft'?'#9caf7e':k==='reed'?'#b9b48e':k==='azalea'?'#ffffff':k[0]==='f'?'#cfe0c0':k==='jaca'?'#e4ecc8':'#e8efcf')},fadeA:{value:new THREE.Vector4(0,0,0,0)}},
    alphaToCoverage:!this.low,side:THREE.DoubleSide,
    vertexShader:`attribute vec4 ip;attribute vec2 ir;uniform float half_,time,cloudK,far0;varying float cs;varying vec2 uv0;varying vec2 cA,cB;varying float mx;varying vec3 R,F,wp;varying float hh,vv;
     vec2 cell(float i){i=mod(i,8.);return vec2(mod(i,4.),1.-floor(i/4.));}
     float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
     float v1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
     void main(){vec3 b=ip.xyz;vec2 d=cameraPosition.xz-b.xz;if(length(d)>far0){gl_Position=vec4(2.,2.,2.,1.);return;}{vec2 q=b.xz*.0065+time*vec2(.006,.0045);cs=1.-cloudK*.62*smoothstep(.5,.64,v1(q)*.5+v1(q*2.1+7.)*.3+v1(q*4.3+3.)*.2);}F=vec3(normalize(d+1e-4),0.).xzy;R=vec3(F.z,0.,-F.x);
      float a=atan(d.x,d.y)-ir.x;float f=mod(a/.78539816,8.);float i=floor(f);mx=smoothstep(.3,.7,f-i);cA=cell(i);cB=cell(i+1.);uv0=uv;vv=ir.y;
      vec3 p=b+R*position.x*half_*ip.w+vec3(0.,position.y*half_*ip.w,0.);hh=position.y*.5;
      p+=R*sin(time*1.3+b.x*.3+b.z*.2)*.018*half_*ip.w*hh*hh;wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform sampler2D map,nor;uniform vec3 sunDir,sunCol,amb,gnd,fogCol,tint;uniform float fogD,flw,far0;varying float cs;uniform vec4 fadeA;varying vec2 uv0,cA,cB;varying float mx,hh,vv;varying vec3 R,F,wp;
     void main(){vec2 u=clamp(uv0,.004,.996)*vec2(.25,.5),a=u+cA*vec2(.25,.5),b=u+cB*vec2(.25,.5);vec2 dx=dFdx(u),dy=dFdy(u);
      vec4 c1=textureGrad(map,a,dx,dy),c2=textureGrad(map,b,dx,dy);vec4 c=mix(c1,c2,mx);
      vec2 tx=vec2(textureSize(map,0));float lod=max(0.,.5*log2(max(dot(dx*tx,dx*tx),dot(dy*tx,dy*tx))));c.a*=1.+lod*.33;
      float al=clamp((c.a-.42)/max(fwidth(c.a),.0001)+.5,0.,1.);
      float cd=length(wp-cameraPosition);if(cd<6.)al*=smoothstep(1.5,6.,cd);al*=smoothstep(far0,far0*.8,cd);if(flw<-.5){float bx=uv0.x*46.+vv*9.,e=abs(uv0.x-.5)*2.;al*=smoothstep(0.,.07,hh-.13*fract(sin(floor(bx)*12.99)*43758.5)-.16*e*e);}if(al<.35)discard;
      vec3 n=mix(textureGrad(nor,a,dx,dy).xyz,textureGrad(nor,b,dx,dy).xyz,mx)*2.-1.;vec3 N=normalize(R*n.x+vec3(0,1,0)*n.y+F*n.z);
      vec3 round=normalize(R*(uv0.x-.5)*2.+vec3(0,1,0)*(hh-.45)*1.6+F*.7);N=normalize(mix(N,round,.45));
      vec3 V=normalize(cameraPosition-wp);float dl=dot(N,sunDir),w=clamp((dl+.25)/1.25,0.,1.);
      float tr=pow(max(dot(-V,sunDir),0.),4.)*.7;float ao=mix(.55,1.,smoothstep(.05,.8,hh));if(flw<-.5){w=mix(w,.8,.6);ao=mix(.92,1.12,hh);N=normalize(N+vec3(0.,1.2,0.));}
      vec3 alb=pow(c.rgb,vec3(.92))*tint*mix(vec3(.82,.9,.8),vec3(1.14,1.08,.95),vv);
      if(flw>.5){float fm=smoothstep(.3,.55,min(c.r,min(c.g,c.b)));vec3 fc=vv<.36?vec3(.86,.16,.36):vv<.62?vec3(.95,.42,.6):vv<.82?vec3(1.,.93,.95):vec3(.75,.13,.5);alb=mix(alb,c.rgb*fc*.82,fm);}
      vec3 col=alb*(sunCol*cs*(w*w*.9+tr*.7)*ao*.56+mix(gnd,amb,N.y*.5+.5)*ao*1.45);
      float f=1.-exp(-fogD*fogD*cd*cd);col=mix(col,fogCol,f);gl_FragColor=vec4(col,al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`})}
  makeWater(){const U=this.U;return new THREE.ShaderMaterial({uniforms:{wn:{value:this.tex.water},sky:U.sky,skyRot:U.skyRot,sunDir:U.sunDir,sunCol:U.sunCol,fogCol:U.fogCol,fogD:U.fogD,time:U.time,sdf:U.sdf,sd2:U.sd2,shd:U.shd,org:U.org,wind:U.wind,sea:{value:0},amb:U.amb,cloudK:U.cloudK},transparent:true,
    vertexShader:`varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform sampler2D wn,sky;uniform float skyRot,fogD,sea;uniform vec3 sunDir,sunCol,fogCol,amb;uniform vec2 wind;varying vec3 wp;${this.GL()}
     vec3 sk(vec3 n){float u=fract((atan(n.z,n.x)-skyRot)/6.2831853+.5),v=acos(clamp(n.y,-1.,1.))/3.14159265*2048./1088.;return textureLod(sky,vec2(u,1.-min(v,.93)),0.).rgb;}
     void main(){vec2 P=wp.xz,g=guv(P);bool inn=g.x>.002&&g.x<.998&&g.y>.002&&g.y<.998;float s=inn?texture2D(sdf,g).a:-40.;if(sea<.5&&(!inn||s>.9))discard;
      float d=length(cameraPosition-wp),k=mix(.11,.045,sea);vec2 w=vec2(.5,.3)*time;
      vec3 n=texture2D(wn,P*k+w*.05).xyz+texture2D(wn,P.yx*k*.61-w*.041).xyz+texture2D(wn,P*k*.17+w*.013).xyz*1.3+texture2D(wn,P*k*3.7-w*.09).xyz*.6;n=n/3.9*2.-1.;
      vec3 N=normalize(vec3(n.x*mix(.26,1.2,sea),1.,n.y*mix(.26,1.2,sea))*vec3(mix(1.,.45,smoothstep(60.,900.,d)),1.,mix(1.,.45,smoothstep(60.,900.,d))));
      vec3 V=normalize(cameraPosition-wp),R=reflect(-V,N);R.y=abs(R.y)+.01;float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);
      vec3 rf=sk(R);if(sea<.5)rf=mix(rf,vec3(.045,.07,.03)*(.6+amb),smoothstep(.3,.08,R.y+(vn(P*.05)-.5)*.16)*.75);
      float dep=clamp(-s*.16,0.,1.);vec3 deepC=mix(vec3(.018,.05,.04),vec3(.008,.055,.095),sea),shal=mix(vec3(.10,.115,.06),vec3(.05,.24,.25),sea);vec3 b=mix(shal,deepC,smoothstep(0.,1.,dep*mix(1.6,.8,sea)))*(amb*1.1+sunCol*.13);
      vec3 col=mix(b,rf,F);float sp=pow(max(dot(R,sunDir),0.),mix(420.,190.,sea));col+=sunCol*sp*mix(1.6,2.4,sea);
      float a=mix(.72,1.,smoothstep(0.,.35,dep+F));
      if(sea>.5&&inn){float t=time*.55;float wv=sin(s*.75+t*1.6+vn(P*.06)*7.);float fo=smoothstep(.55,1.,wv)*smoothstep(-15.,-1.5,s)+smoothstep(-2.6+sin(t+vn(P*.1)*5.)*.9,.4,s);fo*=smoothstep(.28,.75,fb(P*1.1+vec2(t*.4,0.))+fo*.25);col=mix(col,vec3(.9)*(amb+sunCol*.22),clamp(fo,0.,.92));a=max(a,fo);}
      if(sea>.5){vec2 q=vec2(P.x*.22+P.y*.1,P.y*.55-P.x*.18);float wc=smoothstep(.66,.84,fb(q+vec2(time*.16,0.)))*smoothstep(.46,.74,fb(P*2.3+vec2(0.,time*.3)))*.6*smoothstep(400.,40.,d);col=mix(col,vec3(.8)*(amb+sunCol*.2),wc);}
      float f=1.-exp(-fogD*fogD*d*d*mix(1.,.35,sea));col=mix(col,fogCol,f);gl_FragColor=vec4(col,max(a,f));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`})}
  makeGrass(){const n=this.low?9000:30000,B=6,pos=[],side=[],idx=[],R=rng(5);
    for(let b=0;b<B;b++){const a=R()*6.28,ox=(R()-.5)*.17,oz=(R()-.5)*.17,lean=.25+R()*.55,h=.65+R()*.6,o=pos.length/3;for(const[s,t]of[[-1,0],[1,0],[-.7,.5],[.7,.5],[0,1]]){pos.push(ox,t*h,oz);side.push(Math.cos(a)*s,Math.sin(a)*s,Math.cos(a+1.5)*lean*t*t*h,Math.sin(a+1.5)*lean*t*t*h)}idx.push(o,o+1,o+2,o+1,o+3,o+2,o+2,o+3,o+4)}
    const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('sd',new THREE.Float32BufferAttribute(side,4));g.setIndex(idx);
    const off=new Float32Array(n*3);for(let i=0;i<n;i++){off[i*3]=R();off[i*3+1]=R();off[i*3+2]=R()}g.setAttribute('of',new THREE.InstancedBufferAttribute(off,3));g.instanceCount=n;const U=this.U;this.grassR={value:this.low?11:17};
    const m=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{sdf:U.sdf,sd2:U.sd2,shd:U.shd,org:U.org,hgt:U.hgt,time:U.time,wind:U.wind,gC:U.gC,gr:this.grassR,sunDir:U.sunDir,sunCol:U.sunCol,amb:U.amb,gnd:U.gnd,fogCol:U.fogCol,fogD:U.fogD,cloudK:U.cloudK,ball:this.ballU={value:new V3()}},
     vertexShader:`attribute vec4 sd;attribute vec3 of;uniform sampler2D hgt;uniform vec2 wind,gC;uniform float gr;uniform vec3 ball;varying vec3 col,wp;varying float t,sh;${this.GL()}
      float hb(vec2 p){vec2 q=vec2(p.x-org.x,-p.y-org.y);ivec2 i=ivec2(floor(q));vec2 f=q-vec2(i);return mix(mix(texelFetch(hgt,i,0).r,texelFetch(hgt,i+ivec2(1,0),0).r,f.x),mix(texelFetch(hgt,i+ivec2(0,1),0).r,texelFetch(hgt,i+ivec2(1,1),0).r,f.x),f.y);}
      void main(){float L=gr*2.;vec2 c=(of.xy-floor(of.xy-gC/L+.5))*L;c=gC+mod(of.xy*L-gC+gr,L)-gr;vec2 g=guv(c);t=position.y;
       vec4 S=textureLod(sdf,g,0.);vec4 s2=textureLod(sd2,g,0.);float tee=s2.r;sh=(1.-textureLod(shd,g,0.).r)*cld(c);
       float n=vn(c*.7),H=S.r<0.?.016:S.r<3.?.038:S.r<17.?mix(.075,.12,n):mix(.13,.24,n);if(tee<0.)H=.013;if(S.g<1.3)H=.012;if(S.g<0.||S.b<.05||S.a<.5||s2.b<.04)H=0.;
       if(S.b>.05&&S.b<.7&&S.g>1.3)H=max(H,.07);
       float dc=length(c-gC)/gr;H*=smoothstep(1.,.72,dc)*(.7+.6*of.z);float bd=length(c-ball.xz);H*=mix(.35,1.,smoothstep(.03,.22,bd));
       if(H<.002||any(lessThan(g,vec2(.01)))||any(greaterThan(g,vec2(.99)))){gl_Position=vec4(2.,2.,2.,1.);return;}
       float wdt=mix(.0028,.0062,clamp(H*6.,0.,1.));vec3 p=vec3(c.x+position.x,0.,c.y+position.z);p.y=hb(p.xz)-.004;
       p.y+=position.y*H;p.xz+=sd.xy*wdt+sd.zw*H*.8;float gu=sin(time*2.6+c.x*.8+c.y*.6)*.5+sin(time*4.1+c.x*2.1)*.25;p.xz+=wind*(.02+.012*gu)*t*t*min(H*5.,1.)*.8;
       col=S.g<1.3||S.r<0.||tee<0.?vec3(.122,.24,.045):S.r<3.?vec3(.108,.21,.038):S.r<17.?mix(vec3(.095,.19,.033),vec3(.125,.21,.042),n):mix(vec3(.088,.16,.032),vec3(.15,.2,.05),n);col*=.72+.45*of.z;
       wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
     fragmentShader:`uniform vec3 sunDir,sunCol,amb,gnd,fogCol;uniform float fogD;varying vec3 col,wp;varying float t,sh;void main(){vec3 V=normalize(cameraPosition-wp);float tr=pow(max(dot(-V,sunDir),0.),3.);
      vec3 c=col*mix(.55,1.25,t)*(sunCol*sh*(.21+.4*tr*t)+amb*.8);gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`});
    this.grass=new THREE.Mesh(g,m);this.grass.frustumCulled=false;this.scene.add(this.grass)}
  makePin(){const G=this.pinG=new THREE.Group(),pole=new THREE.Mesh(new THREE.CylinderGeometry(.011,.011,2.15,10),new THREE.MeshStandardMaterial({color:'#f4f1e6',roughness:.35}));pole.position.y=1.0;pole.castShadow=true;
    const fg=new THREE.PlaneGeometry(.62,.42,14,8);fg.translate(.31,0,0);this.flagU={value:0};const fm=new THREE.MeshStandardMaterial({color:'#e23a2e',side:THREE.DoubleSide,roughness:.75});
    fm.onBeforeCompile=s=>{s.uniforms.time=this.U.time;s.uniforms.wa=this.flagU;s.vertexShader='uniform float time,wa;\n'+s.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position;float k=position.x/.62;transformed.z+=sin(k*7.-time*(5.+wa*6.))*.055*k*(.35+wa);transformed.y-=k*k*.34*(1.-wa)+sin(k*5.-time*6.)*.012*k;transformed.x*=mix(.72,.98,wa);`)};
    this.flag=new THREE.Mesh(fg,fm);this.flag.position.y=1.84;this.flag.castShadow=true;
    const cup=new THREE.Mesh(new THREE.CylinderGeometry(CUP,CUP,.13,28,1,true),new THREE.MeshStandardMaterial({color:'#dcdcd4',side:THREE.BackSide,roughness:.6}));cup.position.y=-.065-.012;const bot=new THREE.Mesh(new THREE.CircleGeometry(CUP,24),new THREE.MeshStandardMaterial({color:'#33352f'}));bot.rotation.x=-Math.PI/2;bot.position.y=-.14;
    this.pole=pole;this.flagG=new THREE.Group();this.flagG.add(pole,this.flag);G.add(this.flagG,cup,bot);this.scene.add(G)}
  makeBall(){const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,512,256);for(let j=0;j<16;j++)for(let i=0;i<30;i++){const X=(i+(j%2)*.5)*512/30,Y=(j+.5)*16,g=x.createRadialGradient(X,Y,1,X,Y,7.5);g.addColorStop(0,'#555');g.addColorStop(.8,'#999');g.addColorStop(1,'#fff');x.fillStyle=g;x.beginPath();x.arc(X,Y,7.5,0,7);x.fill()}
    const bt=new THREE.CanvasTexture(c);bt.wrapS=THREE.RepeatWrapping;this.ball=new THREE.Mesh(new THREE.SphereGeometry(.02135,28,20),new THREE.MeshPhysicalMaterial({color:'#fbfbf8',roughness:.3,bumpMap:bt,bumpScale:.6,clearcoat:.6,clearcoatRoughness:.2}));this.ball.castShadow=true;this.scene.add(this.ball);this.ball2=this.ball.clone();this.ball2.material=this.ball.material.clone();this.ball2.visible=false;this.scene.add(this.ball2);
    // 軌跡
    const N=this.trN=240,g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*6),3));g.setAttribute('al',new THREE.BufferAttribute(new Float32Array(N*2),1));const ix=[];for(let i=0;i<N-1;i++)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);g.setIndex(ix);
    this.trailMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{c:{value:new C('#fff')}},vertexShader:'attribute float al;varying float a;void main(){a=al;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;varying float a;void main(){gl_FragColor=vec4(c,a*.55);}'});
    this.trail=new THREE.Mesh(g,this.trailMat);this.trail.frustumCulled=false;this.scene.add(this.trail);this.tp=[]}
  makeMarkers(){const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:THREE.DoubleSide,uniforms:{time:this.U.time,c:{value:new C('#ffd23c')}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 u;uniform float time;uniform vec3 c;void main(){float r=length(u-.5)*2.;float a=smoothstep(.06,.0,abs(r-.85))+smoothstep(.05,.0,abs(r-.12))+smoothstep(.12,.0,abs(r-fract(time*.6)*.85))*.5*(1.-fract(time*.6));gl_FragColor=vec4(c,clamp(a,0.,1.)*.9);}'});
    this.tgt=new THREE.Mesh(new THREE.PlaneGeometry(1,1),m);this.tgt.renderOrder=5;this.scene.add(this.tgt);
    const beam=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{c:{value:new C('#ffd23c')}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform vec3 c;void main(){float a=smoothstep(.5,.0,abs(u.x-.5))*(1.-u.y);gl_FragColor=vec4(c,a*.6);}'}));beam.renderOrder=5;this.beam=beam;this.scene.add(beam);
    const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(41*6),3));const ix=[];for(let i=0;i<40;i++)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);lg.setIndex(ix);const uv=[];for(let i=0;i<41;i++)uv.push(0,i/40,1,i/40);lg.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    this.line=new THREE.Mesh(lg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,uniforms:{time:this.U.time,len:{value:5}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 u;uniform float time,len;void main(){float a=smoothstep(.5,.2,abs(u.x-.5))*(.45+.55*step(.5,fract(u.y*len*2.-time*1.6)));gl_FragColor=vec4(1.,.93,.5,a*.85*smoothstep(1.,.8,u.y));}'}));this.line.frustumCulled=false;this.scene.add(this.line);
    // 砂・水しぶき・芝片
    const n=140,pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));pg.setAttribute('ps',new THREE.BufferAttribute(new Float32Array(n*2),2));this.pt=new THREE.Points(pg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{c:{value:new C()},h:{value:800}},vertexShader:'attribute vec2 ps;varying float a;uniform float h;void main(){a=ps.y;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=ps.x*h/-p.z;gl_Position=projectionMatrix*p;}',fragmentShader:'uniform vec3 c;varying float a;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(c,smoothstep(.5,.15,r)*a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'}));
    this.pt.frustumCulled=false;this.scene.add(this.pt);this.pv=Array.from({length:n},()=>({l:0,p:new V3(),v:new V3(),s:0}))}
  // ジャストミートの閃光: 光条と広がる輪
  flare(p,k=1){if(!this.fl){const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,uniforms:{t:{value:1},s:{value:0}},vertexShader:'varying vec2 u;uniform float t;void main(){u=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);float z=length(modelMatrix[0].xyz);c.xy+=position.xy*z;c.z+=.3;gl_Position=projectionMatrix*c;}',fragmentShader:'varying vec2 u;uniform float t,s;void main(){float r=length(u),a=atan(u.y,u.x)+s;float ray=pow(max(0.,cos(a*4.)),26.)+.7*pow(max(0.,cos(a*5.+1.3)),44.);float e=1.-t;float core=exp(-r*r*(10.+90.*t))*2.2*e;float ln=ray*exp(-r*(2.4+4.*t))*smoothstep(0.,.05+t*.35,r)*2.*e*e;float rg=exp(-pow((r-.12-.8*sqrt(t))*(16.-6.*t),2.))*.75*e*e;float v=(core+ln+rg)*smoothstep(1.,.8,r);gl_FragColor=vec4(vec3(1.,.84,.5)*v*.55+vec3(.3)*core,1.);}'});this.fl=new THREE.Mesh(new THREE.PlaneGeometry(2,2),m);this.fl.frustumCulled=false;this.fl.renderOrder=20;this.scene.add(this.fl)}this.fl.position.copy(p);this.fl.scale.setScalar(k*.62);this.fl.material.uniforms.t.value=0;this.fl.material.uniforms.s.value=Math.random()*6;this.fl.visible=true}
  burst(p,kind,k=1){const K={sand:['#d9c79c',70,3.2,.045,1],water:['#e8f3f8',110,4.6,.06,1.1],turf:['#4c6b22',34,2.8,.022,1],leaf:['#567a2c',30,1.8,.07,.35],star:['#ffe27a',60,2.4,.035,.25]}[kind];this.pt.material.uniforms.c.value.set(K[0]);this.pk=K[4];let n=K[1];
    for(const q of this.pv){if(n--<=0)q.l=0;else{q.l=.6+Math.random()*.7;q.p.copy(p);const a=Math.random()*6.28,r=Math.random()*K[2]*.42*k;q.v.set(Math.cos(a)*r,K[2]*(.35+Math.random()*.75)*k,Math.sin(a)*r);q.s=K[3]*(.5+Math.random())*Math.max(.7,k)}}}
  async setHole(h){
    this.hole=h;const G=this.group,U=this.U;G.traverse(o=>{if(o.geometry&&!o.userData.keep)o.geometry.dispose()});G.clear();for(const k of['sdf','sd2','hgt','shd'])U[k].value?.dispose();
    const sk=SKY[h.H.sky],i=h.idx;this.skyDef=sk;
    if(this.skyName!==h.H.sky){const t=await new THREE.TextureLoader().loadAsync(A+`sky_${h.H.sky}.jpg`);t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.wrapS=THREE.RepeatWrapping;U.sky.value?.dispose();U.sky.value=t;this.skyName=h.H.sky;
      const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');const gr=x.createLinearGradient(0,128,0,256);gr.addColorStop(0,'#7c8a6a');gr.addColorStop(1,'#3d4a26');x.fillStyle=gr;x.fillRect(0,0,512,256);x.drawImage(t.image,0,0,t.image.width,1024,0,0,512,128);
      const et=new THREE.CanvasTexture(c);et.colorSpace=THREE.SRGBColorSpace;et.mapping=THREE.EquirectangularReflectionMapping;const pm=new THREE.PMREMGenerator(this.r);this.env?.dispose();this.env=pm.fromEquirectangular(et);this.scene.environment=this.env.texture;pm.dispose();et.dispose()}
    // 太陽は前方やや横に置き、ホールごとに少し回す
    const az=-Math.PI/2+[2.1,-2.2,1.7,-2.3,1.9,-1.8,2.3,-2,1.6,-1.5,-1.3,2.2,1.5,-2.1,2.2,-1.35,1.7,.8][i],th=(sk.u-.5)*6.28318,rot=az-th;U.skyRot.value=rot;
    const el=sk.el*Math.PI/180;U.sunDir.value.set(Math.cos(az)*Math.cos(el),Math.sin(el),Math.sin(az)*Math.cos(el));
    U.sunCol.value.setRGB(...sk.sun).multiplyScalar(sk.I);U.amb.value.set(sk.fog).multiplyScalar(sk.amb*.72);U.gnd.value.setRGB(.13,.15,.07).multiplyScalar(sk.amb);U.fogCol.value.set(sk.fog);U.fogD.value=sk.fd;
    this.scene.fog=new THREE.FogExp2(sk.fog,sk.fd);this.scene.environmentIntensity=sk.amb*.8;this.scene.environmentRotation.set(0,-rot,0);this.sun.color.setRGB(...sk.sun);this.sun.intensity=sk.I;this.r.toneMappingExposure=sk.exp;U.seaside.value=h.H.sea?1:0;
    // フィールドテクスチャ
    const hf=THREE.DataUtils.toHalfFloat,enc=(a,n)=>{const o=new Uint16Array(a.length);for(let k=0;k<a.length;k++)o[k]=hf(Math.max(-500,Math.min(500,a[k])));return o};
    const DT=(a,f)=>{const t=new THREE.DataTexture(a,h.W,h.D,f,THREE.HalfFloatType);t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t};
    U.sdf.value=DT(enc(h.sd),THREE.RGBAFormat);{const n=h.W*h.D,a=new Float32Array(n*4);for(let k=0;k<n;k++){a[k*4]=h.sd2[k*2];a[k*4+1]=h.sd2[k*2+1];a[k*4+2]=Math.min(50,h.pth[k]);a[k*4+3]=50}for(const t of h.trees)if(!t.far){const r=t.k==='bush'?3:6;for(let d=Math.max(h.d0,Math.ceil(t.d-r));d<=Math.min(h.d1,t.d+r);d++)for(let x=Math.max(h.x0,Math.ceil(t.x-r));x<=Math.min(h.x1,t.x+r);x++){const k=((d-h.d0)*h.W+x-h.x0)*4+3,q=Math.hypot(x-t.x,d-t.d)+(t.k==='bush'?3:0);if(q<a[k])a[k]=q}}U.sd2.value=DT(enc(a),THREE.RGBAFormat);U.cloudK.value=sk.cl}const ht=new THREE.DataTexture(h.ht,h.W,h.D,THREE.RedFormat,THREE.FloatType);ht.needsUpdate=true;U.hgt.value=ht;
    U.org.value.set(h.x0,h.d0,h.W,h.D);const P=h.P,a=Math.atan2(P[8][0]-P[0][0],P[8][1]-P[0][1])+.5;U.stripe.value.set(Math.sin(a),Math.cos(a));
    this.bakeShadow(h);this.buildTerrain(h);cliff(this,h);this.buildTrees(h);this.buildWater(h);this.buildProps(h);props(this,h);this.setPin(h);this.showFlag(true);this.cart||(this.cart=makeCart(this),this.scene.add(this.cart));this.cart.visible=false}
  setPin(h){this.U.pin.value.set(h.pin[0],h.pinY,-h.pin[1]);this.pinG.position.set(h.pin[0],h.pinY,-h.pin[1])}
  // 乗用カートを球に近い道の上へ
  parkCart(x,d,dir){const h=this.hole,C=h.cart,c=this.cart;c.visible=false;if(!C)return;let b=-1,bs=1e9;const L=C.line;for(let i=1;i<L.length-2;i++){const p=L[i];if(h.waterF(p[0],p[1])[0]<2)continue;const f=(p[0]-x)*Math.sin(dir)+(p[1]-d)*Math.cos(dir),q=Math.hypot(p[0]-x,p[1]-d),s=Math.abs(f-9)+q*.6+(q<6?50:0);if(s<bs){bs=s;b=i}}if(b<0)return;const p=L[b],n=L[b+1],a=Math.atan2(n[0]-p[0],n[1]-p[1]),[gx,gd]=h.grad(p[0],p[1],1);c.position.set(p[0],h.height(p[0],p[1])+.01,-p[1]);c.quaternion.setFromUnitVectors(new V3(0,1,0),new V3(-gx,1,gd).normalize());c.rotateY(-a);c.visible=true}
  showFlag(v){this.pole.visible=this.flag.visible=v}
  bakeShadow(h){const k=this.low?2.5:4,c=document.createElement('canvas');c.width=Math.min(4096,h.W*k);c.height=Math.min(4096,h.D*k);const kx=c.width/h.W,ky=c.height/h.D,x=c.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,c.width,c.height);
    // 影は赤成分に描く: 白シルエット
    if(!this.silW){this.silW={};for(const n in this.sil){const q=document.createElement('canvas');q.width=q.height=128;const y=q.getContext('2d');y.drawImage(this.sil[n],0,0);y.globalCompositeOperation='source-in';y.fillStyle='#fff';y.fillRect(0,0,128,128);this.silW[n]=q}}
    const s=this.U.sunDir.value,L=Math.min(3.2,Math.hypot(s.x,s.z)/s.y),l=Math.hypot(s.x,s.z),dx=-s.x/l,dd=s.z/l; // 影の伸びる向き(コース座標)
    for(const t of[...h.trees,...h.deco.filter(q=>q.k!=='tuft')]){if(t.x<h.x0-60||t.x>h.x1+60||t.d<h.d0-60||t.d>h.d1+60)continue;const hs=SPEC[t.k]*t.s,X=(t.x-h.x0+.5)*kx,Y=(h.d1-t.d+.5)*ky;x.globalAlpha=t.k==='bush'?.6:t.k==='reed'?.35:.8;
      // 画像座標(0..128): 横=影に直交, 縦(下→上)=影方向
      const w=2*hs/128,len=2*hs*L/128;x.setTransform(-dd*w*kx,-dx*w*ky,-dx*len*kx,dd*len*ky,X,Y);x.drawImage(this.silW[t.k],-64,-127);
      x.setTransform(kx,0,0,ky,X,Y);const r=hs*(t.k[0]==='f'?.42:.8),g=x.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.globalAlpha=.8;x.fillStyle=g;x.fillRect(-r,-r,2*r,2*r)}
    const t=new THREE.CanvasTexture(c);t.anisotropy=4;this.U.shd.value=t}
  buildTerrain(h){const N=64,W=h.W,D=h.D,ht=h.ht,H=(i,j)=>ht[Math.max(0,Math.min(D-1,j))*W+Math.max(0,Math.min(W-1,i))];
    for(let cj=0;cj<D-1;cj+=N)for(let ci=0;ci<W-1;ci+=N){const nx=Math.min(N,W-1-ci),nd=Math.min(N,D-1-cj),n=(nx+1)*(nd+1),p=new Float32Array(n*3),nr=new Float32Array(n*3),ix=new Uint16Array(nx*nd*6);let k=0;
      for(let j=0;j<=nd;j++)for(let i=0;i<=nx;i++,k++){const a=ci+i,b=cj+j,y=H(a,b);p[k*3]=h.x0+a;p[k*3+1]=y;p[k*3+2]=-(h.d0+b);let gx=(H(a+1,b)-H(a-1,b))/2,gd=(H(a,b+1)-H(a,b-1))/2;const l=Math.hypot(gx,1,gd);nr[k*3]=-gx/l;nr[k*3+1]=1/l;nr[k*3+2]=gd/l}
      k=0;for(let j=0;j<nd;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;ix[k++]=a;ix[k++]=b;ix[k++]=c;ix[k++]=b;ix[k++]=d;ix[k++]=c}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(nr,3));g.setIndex(new THREE.BufferAttribute(ix,1));const m=new THREE.Mesh(g,this.terrainMat);m.receiveShadow=true;this.group.add(m)}
    // 外周: 内側の縁に合わせ、外へ行くほど粗く
    const line=(a,b)=>{const o=[];let s=8,x=a;const L=[];while(x>a-2600){x-=s;s*=1.16;L.push(x)}o.push(...L.reverse());const n=Math.ceil((b-a)/8);for(let i=0;i<=n;i++)o.push(a+(b-a)*i/n);s=8;x=b;while(x<b+2600){x+=s;s*=1.16;o.push(x)}return[o,L.length,L.length+n]};
    const[X,xa,xb]=line(h.x0,h.x1),[Y,ya,yb]=line(h.d0,h.d1),nx=X.length,ny=Y.length,p=new Float32Array(nx*ny*3),ix=[];
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=(j*nx+i)*3,ins=i>xa&&i<xb&&j>ya&&j<yb;p[k]=X[i];p[k+1]=ins?0:(i>=xa&&i<=xb&&j>=ya&&j<=yb)?h.height(X[i],Y[j])-.05:h.raw(X[i],Y[j]);p[k+2]=-Y[j];
      if(i<nx-1&&j<ny-1&&!(i>=xa&&i<xb&&j>=ya&&j<yb)){const a=j*nx+i;ix.push(a,a+1,a+nx,a+1,a+nx+1,a+nx)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();this.group.add(new THREE.Mesh(g,this.outerMat))}
  buildTrees(h){const by={};for(const t of h.trees.concat(this.low?h.deco.filter((q,i)=>q.k!=='tuft'||i%2):h.deco))(by[t.k]||(by[t.k]=[])).push(t);const R=rng(3);
    for(const k in by){const L=by[k],near=L.filter(t=>!t.far),far=L.filter(t=>t.far);for(const S of[near,far]){if(!S.length)continue;const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,2,0,-1,2,0],3));g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3]);
      const n=S.length,a=new Float32Array(n*4),b=new Float32Array(n*2);S.forEach((t,i)=>{a.set([t.x,t.y-.12*t.s,-t.d,t.s],i*4);b.set([t.r,R()],i*2)});g.setAttribute('ip',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('ir',new THREE.InstancedBufferAttribute(b,2));g.instanceCount=n;const m=new THREE.Mesh(g,this.treeMats[k]);m.frustumCulled=false;this.group.add(m)}}}
  buildWater(h){h.waters.forEach(w=>{let m;const mt=this.waterMat.clone();for(const k in this.waterMat.uniforms)mt.uniforms[k]=this.waterMat.uniforms[k];mt.uniforms.sea={value:w.sea?1:0};
    const g=w.sea?new THREE.PlaneGeometry(14000,14000):new THREE.PlaneGeometry(h.W-2,h.D-2);g.rotateX(-Math.PI/2);m=new THREE.Mesh(g,mt);m.position.set((h.x0+h.x1)/2,w.lvl,-(h.d0+h.d1)/2);m.renderOrder=1;this.group.add(m)})}
  std(k,rep,col='#fff'){const t=this.tex[k].clone();t.repeat.set(rep,rep);t.needsUpdate=true;return new THREE.MeshStandardMaterial({map:t,color:col,roughness:.85})}
  buildProps(h){const G=this.group,add=(g,m,x,y,z,p=G)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o};
    // ティーマーカーとホール標識
    for(const s of[-1,1]){const m=add(new THREE.SphereGeometry(.085,18,12),new THREE.MeshStandardMaterial({color:'#f2f2ee',roughness:.3}),s*2.6,h.height(s*2.6,.8)+.06,-.8);m.castShadow=true}
    {const c=document.createElement('canvas');c.width=512;c.height=320;const x=c.getContext('2d');x.fillStyle='#f7f3e6';x.fillRect(0,0,512,320);x.fillStyle='#0f3329';x.fillRect(0,0,512,86);x.font='800 54px "Barlow Condensed","Zen Kaku Gothic New",sans-serif';x.fillStyle='#fff';x.textAlign='center';x.fillText(`HOLE ${h.idx+1}`,256,62);x.fillStyle='#0f3329';x.font='800 96px "Barlow Condensed","Zen Kaku Gothic New",sans-serif';x.fillText(`PAR ${h.H.par}`,256,190);x.font='700 56px "Barlow Condensed","Zen Kaku Gothic New",sans-serif';x.fillText(`${h.yards} yd`,256,272);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
      const y=h.height(4.1,1.5),g=new THREE.Group();g.position.set(4.1,y,-3.4);g.rotation.y=-.35;const w=this.std('planks',1);add(new THREE.BoxGeometry(.9,.58,.05),[w,w,w,w,new THREE.MeshStandardMaterial({map:t,roughness:.6}),w],0,.75,0,g);for(const s of[-.36,.36])add(new THREE.BoxGeometry(.06,.9,.06),w,s,.4,-.05,g);G.add(g)}
    if(h.H.house){const[x,d]=h.H.house,y=h.raw(x,d),g=new THREE.Group();g.position.set(x,y-.3,-d);const wall=this.std('plaster',5,'#fff7ea'),roof=this.std('roof',7,'#a9b4c4'),wd=this.std('planks',2,'#8a6a4c'),gl=new THREE.MeshPhysicalMaterial({color:'#20303c',roughness:.05,metalness:.2,envMapIntensity:2.2});
      const rf=(w,dd,hh,x,y,z)=>{const s=new THREE.Shape([[-dd/2,0],[dd/2,0],[0,hh]].map(p=>new THREE.Vector2(...p))),e=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:false});const uv=e.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.05,uv.getY(i)*.05);e.translate(0,0,-w/2);e.rotateY(Math.PI/2);return add(e,roof,x,y,z,g)};
      add(new THREE.BoxGeometry(34,6,11),wall,0,3,0,g);rf(37,14.5,4.6,0,6,0);add(new THREE.BoxGeometry(11,9.5,13),wall,0,4.75,1.5,g);const f=new THREE.Group();g.add(f);const e2=rf(17,14,4.4,0,0,0);g.remove(e2);e2.rotation.y=Math.PI/2;e2.position.set(0,9.4,1);g.add(e2);
      for(let i=-3;i<=3;i++){if(i===0)continue;add(new THREE.BoxGeometry(2.9,2.6,.2),gl,i*4.6+(i>0?1.2:-1.2),2.6,5.55,g)}add(new THREE.BoxGeometry(8,3.4,.2),gl,0,2.3,8.05,g);add(new THREE.BoxGeometry(6,2.4,.2),gl,0,6.8,8.05,g);
      add(new THREE.BoxGeometry(38,.35,5),wd,0,.4,9.2,g);for(let i=-4;i<=4;i++)add(new THREE.BoxGeometry(.25,3.6,.25),wd,i*4.6,2.2,11.4,g);add(new THREE.BoxGeometry(38.5,.22,5.6),roof,0,4.1,9,g);
      g.rotation.y=Math.atan2(h.G[0]-x,-(h.G[1]-d))*1;G.add(g)}
    if(h.H.sea){const s=h.H.sea.side==='L'?-1:1,x=s*(270+h.idx*7),d=h.P.at(-1)[1]+190,g=new THREE.Group();g.position.set(x,0,-d);const R=rng(h.idx);
      for(let i=0;i<9;i++){const r=this.rocks[i%2],m=new THREE.Mesh(r.g,r.m);m.userData.keep=1;m.scale.setScalar(12+R()*16);m.position.set((R()-.5)*34,-1+R()*2,(R()-.5)*26);m.rotation.y=R()*6;g.add(m)}
      const w=new THREE.MeshStandardMaterial({color:'#f6f4ee',roughness:.6}),rd=new THREE.MeshStandardMaterial({color:'#c8392c',roughness:.5});add(new THREE.CylinderGeometry(2.1,3.2,20,24),w,0,15,0,g);add(new THREE.CylinderGeometry(2.55,2.75,3.6,24),rd,0,14.5,0,g);add(new THREE.CylinderGeometry(3,3,.5,24),rd,0,25.2,0,g);add(new THREE.CylinderGeometry(1.5,1.5,2.6,16),new THREE.MeshStandardMaterial({color:'#ffe9b0',emissive:'#ffcf70',emissiveIntensity:.7}),0,26.7,0,g);add(new THREE.ConeGeometry(2.1,1.7,24),rd,0,28.8,0,g);G.add(g);
      // 沖のヨット
      for(let i=0;i<3;i++){const b=new THREE.Group();add(new THREE.CapsuleGeometry(.9,5,4,10).rotateZ(Math.PI/2),w,0,.4,0,b);const sh=new THREE.Shape([[0,0],[3.1,0],[0,9]].map(p=>new THREE.Vector2(...p)));const sm=new THREE.MeshStandardMaterial({color:i?'#fbfaf5':'#f0b04a',side:THREE.DoubleSide});add(new THREE.ShapeGeometry(sh),sm,.15,1.4,0,b);const j=add(new THREE.ShapeGeometry(sh),sm,-.15,1.4,0,b);j.scale.set(-.65,.8,1);b.position.set(s*(230+R()*420),0,-(R()*520));b.rotation.y=R()*6;G.add(b)}}
    // 岩
    const R=rng(h.idx*5+1);for(let i=0,n=0;i<500&&n<(h.H.sea?46:16);i++){const x=h.x0+R()*h.W,d=h.d0+R()*h.D,w=h.sdAt(3,x,d),f=h.sdAt(0,x,d);if(!(w<2.5&&w>-6&&h.waters.length||(!h.H.sea&&f>26&&R()<.1)))continue;if(h.sdAt(1,x,d)<4||f<4)continue;n++;const r=this.rocks[n%2],m=new THREE.Mesh(r.g,r.m);m.userData.keep=1;const s=(h.H.sea?1.2:.7)+R()*(h.H.sea?2.6:.9);m.scale.setScalar(s);m.position.set(x,h.height(x,d)-.12*s,-d);m.rotation.set(R()*.4,R()*6.3,R()*.4);G.add(m)}}
  setTarget(x,d,on,r=8){this.tgt.visible=this.beam.visible=on;if(!on)return;const h=this.hole,y=h.height(x,d),g=h.grad(x,d,2);this.tgt.position.set(x,y+.25,-d);this.tgt.quaternion.setFromUnitVectors(new V3(0,0,1),new V3(-g[0],1,g[1]).normalize());this.tgt.scale.setScalar(r);this.beam.position.set(x,y+r*.9,-d);this.beam.scale.set(r*.05,r*1.8,1)}
  setLine(x,d,dir,len,on){this.line.visible=on;if(!on)return;const p=this.line.geometry.attributes.position,h=this.hole,sx=Math.sin(dir),cx=Math.cos(dir);for(let i=0;i<41;i++){const t=.12+(len-.12)*i/40;for(const s of[0,1]){const w=(s-.5)*.05,X=x+sx*t+cx*w,D=d+cx*t-sx*w;p.setXYZ(i*2+s,X,h.height(X,D)+.012,-D)}}p.needsUpdate=true;this.line.material.uniforms.len.value=len}
  setBallColor(c,k=0){this.ball.material=this.ballM(k,c)}
  ballM(k,c){const id=k+c,m=this.bm||(this.bm={});if(!m[id]){m[id]=ballMat(k,512).clone();m[id].color.set(c==='#ffffff'||c==='#fbfbf8'?'#fff':c)}return m[id]}
  // 対戦相手の球
  other(o){const b=this.ball2;b.visible=!!o;if(o){b.material=this.ballM(o.kit||0,o.col);b.position.set(o.x,o.y,-o.d)}}
  setBall(x,y,d,spin,fly){if(this.ball2.visible){const q=this.ball2.position.distanceTo(this.cam.position),k=q*.15*this.cam.fov/46,n=Math.min(1,Math.max(0,(q-3)/5));this.ball2.scale.setScalar(1+Math.max(0,Math.min(40,k)-1)*n)}const b=this.ball;b.position.set(x,y,-d);const q=b.position.distanceTo(this.cam.position);/* 遠くでも見える最小サイズ */const k=q*(fly?.2:.15)*this.cam.fov/46,n=Math.min(1,Math.max(0,(q-3)/5));b.scale.setScalar(1+Math.max(0,Math.min(40,k)-1)*n);if(spin){b.rotateOnWorldAxis(spin.ax,spin.a)}}
  trailReset(col){this.tp.length=0;this.trailMat.uniforms.c.value.set(col||'#fff');this.updTrail()}
  trailAdd(){this.tp.push(this.ball.position.clone());if(this.tp.length>this.trN)this.tp.shift()}
  updTrail(){const p=this.trail.geometry.attributes.position,a=this.trail.geometry.attributes.al,n=this.tp.length,v=new V3(),s=new V3(),c=this.cam.position;this.trail.visible=n>2;for(let i=0;i<this.trN;i++){const q=this.tp[Math.min(i,n-1)];if(!q)break;const r=this.tp[Math.min(i+1,n-1)]||q,l=this.tp[Math.max(0,Math.min(i,n-1)-1)];v.subVectors(r,l);s.subVectors(c,q);const D=s.length();s.cross(v).normalize().multiplyScalar(Math.min(.35,.0016*D)*Math.min(1,i/n+.15));p.setXYZ(i*2,q.x+s.x,q.y+s.y,q.z+s.z);p.setXYZ(i*2+1,q.x-s.x,q.y-s.y,q.z-s.z);const al=i<n?Math.pow(i/n,1.4):0;a.setX(i*2,al);a.setX(i*2+1,al)}p.needsUpdate=a.needsUpdate=true}
  resize(w,h,pr){const o=w<h?0:h<=520?h*.12:Math.max(0,50-(h-620)*.22);if(o)this.cam.setViewOffset(w,h,0,o,w,h);else this.cam.clearViewOffset();this.r.setPixelRatio(pr);this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix();if(this.pt)this.pt.material.uniforms.h.value=h*pr*1.1}
  render(dt,focus){if(this.fl&&this.fl.visible){const u=this.fl.material.uniforms.t;u.value+=dt/.3;if(u.value>=1)this.fl.visible=false}const U=this.U;this.time+=dt;U.time.value=this.time;const c=this.cam;this.sky.position.copy(c.position);
    const f=new V3();c.getWorldDirection(f);f.y=0;f.normalize();const R=this.grassR.value;U.gC.value.set(c.position.x+f.x*R*.82,c.position.z+f.z*R*.82);const gy=this.hole?c.position.y-this.hole.height(c.position.x,-c.position.z):9;this.grass.visible=gy<9&&!this.noGrass;this.ballU.value.copy(this.ball.position);
    if(focus){this.sun.target.position.copy(focus);this.sun.position.copy(focus).addScaledVector(U.sunDir.value,30)}
    if(this.beam.visible){this.beam.rotation.y=Math.atan2(c.position.x-this.beam.position.x,c.position.z-this.beam.position.z)}
    {const k=Math.min(3.6,1+Math.max(0,c.position.distanceTo(this.pinG.position)-35)/75);this.flagG.scale.set(1+(k-1)*.9,1+(k-1)*.55,1+(k-1)*.9)}
    const w=U.wind.value,wl=w.length();this.flag.rotation.y=Math.atan2(-w.y,w.x);this.flagU.value=Math.min(1,.15+wl*.16);
    const p=this.pt.geometry.attributes;let any=false;this.pv.forEach((q,i)=>{if(q.l>0){any=true;q.l-=dt;q.v.y-=9.8*dt*(this.pk||1);q.p.addScaledVector(q.v,dt)}p.position.setXYZ(i,q.p.x,q.p.y,q.p.z);p.ps.setXY(i,q.l>0?q.s:0,Math.max(0,Math.min(1,q.l*2)))});this.pt.visible=any;p.position.needsUpdate=p.ps.needsUpdate=true;
    this.updTrail();this.r.render(this.scene,c)}
}
