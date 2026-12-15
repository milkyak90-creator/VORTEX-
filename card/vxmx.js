/* VORTEX 실사 선수 (Mixamo Remy + 축구 동작 · 블렌더에서 vx_player.glb 로 만듦)
   window.VXM.make() → 선수 하나 (팀 색 · 피부 · 머리색 · 동작 재생) */
(function(){
const VXM=window.VXM={ok:false};
let D=null;
const san=n=>(THREE.PropertyBinding&&THREE.PropertyBinding.sanitizeNodeName?THREE.PropertyBinding.sanitizeNodeName(n):String(n).replace(/[\[\]\.:\/\s]/g,'_'));
function sRGB(t){if('colorSpace' in t)t.colorSpace='srgb';else t.encoding=THREE.sRGBEncoding;t.flipY=false;t.needsUpdate=true;return t;}
function loadImg(blob){return new Promise((res,rej)=>{const im=new Image(),u=URL.createObjectURL(blob);im.onload=()=>res(im);im.onerror=rej;im.src=u;});}
// 회색으로 바꾸고 밝기를 맞춘 그림 (색만 곱하면 어떤 팀 색도 나오게)
function grey(im,target){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);
  const d=g.getImageData(0,0,c.width,c.height),a=d.data;let s=0,n=0;
  for(let i=0;i<a.length;i+=4){const l=0.3*a[i]+0.59*a[i+1]+0.11*a[i+2];a[i]=a[i+1]=a[i+2]=l;if(a[i+3]>128){s+=l;n++;}}
  const k=target*255/Math.max(1,s/Math.max(1,n));for(let i=0;i<a.length;i+=4){const v=Math.min(255,a[i]*k);a[i]=a[i+1]=a[i+2]=v;}
  g.putImageData(d,0,0);return c;}
async function parse(buf){
  const dv=new DataView(buf),jl=dv.getUint32(12,true),J=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))),bo=20+jl+8;
  const CT={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},NC={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
  const acc=i=>{const a=J.accessors[i],v=J.bufferViews[a.bufferView],C=CT[a.componentType],n=NC[a.type],off=bo+(v.byteOffset||0)+(a.byteOffset||0);
    const st=v.byteStride||0,es=C.BYTES_PER_ELEMENT*n;let arr;
    if(st&&st!==es){arr=new C(a.count*n);const src=new DataView(buf);for(let k=0;k<a.count;k++){const t=new C(buf.slice(off+k*st,off+k*st+es));arr.set(t,k*n);}}
    else arr=new C(buf.slice(off,off+a.count*es));
    return {arr,n,norm:!!a.normalized};};
  // 그림
  const IM=[];for(const im of J.images||[]){const v=J.bufferViews[im.bufferView];IM.push(await loadImg(new Blob([new Uint8Array(buf,bo+(v.byteOffset||0),v.byteLength)],{type:im.mimeType})));}
  const texImg=ti=>{const t=J.textures[ti],e=t.extensions||{};const src=t.source!=null?t.source:(e.EXT_texture_webp||e.KHR_texture_basisu||{}).source;return IM[src];};
  const matImg={};(J.materials||[]).forEach((m,i)=>{const b=m.pbrMetallicRoughness||{};matImg[m.name]=b.baseColorTexture?texImg(b.baseColorTexture.index):null;});
  const T={};
  if(matImg.vx_skin)T.skin=sRGB(new THREE.Texture(matImg.vx_skin));
  if(matImg.vx_shirt)T.shirt=sRGB(new THREE.CanvasTexture(grey(matImg.vx_shirt,0.86)));
  if(matImg.vx_hair){const c=grey(matImg.vx_hair,0.8);T.hair=sRGB(new THREE.CanvasTexture(c));}
  if(matImg.vx_boots)T.boots=sRGB(new THREE.CanvasTexture(grey(matImg.vx_boots,0.75)));
  // 메시 (모든 선수가 같은 모양을 함께 씀)
  const G=[];
  J.nodes.forEach((n,ni)=>{if(n.mesh==null)return;const me=J.meshes[n.mesh];
    me.primitives.forEach(pr=>{const g=new THREE.BufferGeometry(),A=pr.attributes;
      const at=(k,nm)=>{if(A[k]==null)return;const x=acc(A[k]);g.setAttribute(nm,new THREE.BufferAttribute(x.arr,x.n,x.norm));};
      at('POSITION','position');at('NORMAL','normal');at('TEXCOORD_0','uv');at('JOINTS_0','skinIndex');at('WEIGHTS_0','skinWeight');
      if(pr.indices!=null){const x=acc(pr.indices);g.setIndex(new THREE.BufferAttribute(x.arr,1));}
      g.computeBoundingSphere();
      const mn=pr.material!=null?J.materials[pr.material].name:'';
      G.push({g,mat:mn,mesh:me.name,node:ni});});});
  const sk=J.skins[0],JS=new Set(sk.joints),IB=acc(sk.inverseBindMatrices).arr;
  const IBM=sk.joints.map((j,k)=>new THREE.Matrix4().fromArray(IB,k*16));
  // 동작 (엉덩이만 위치, 나머지 뼈는 회전만)
  const CL={};
  for(const an of J.animations||[]){const tr=[];let t0=1e9;
    for(const ch of an.channels){const s=an.samplers[ch.sampler];const ti=acc(s.input).arr;if(ti.length)t0=Math.min(t0,ti[0]);}
    for(const ch of an.channels){const s=an.samplers[ch.sampler],tg=ch.target;if(tg.node==null)continue;
      const nm=san(J.nodes[tg.node].name),hips=/Hips$/.test(J.nodes[tg.node].name);
      const ti=Float32Array.from(acc(s.input).arr,x=>x-t0),vo=acc(s.output);let va=vo.arr;
      if(!(va instanceof Float32Array)){const f=new Float32Array(va.length),dd=vo.norm?(va instanceof Int16Array?32767:va instanceof Int8Array?127:1):1;for(let i=0;i<va.length;i++)f[i]=Math.max(-1,va[i]/dd);va=f;}
      if(tg.path==='rotation')tr.push(new THREE.QuaternionKeyframeTrack(nm+'.quaternion',ti,va));
      else if(tg.path==='translation'&&hips){   // 동작은 키가 작은 마네킹(Y Bot) 기준 → 엉덩이 오르내림을 Remy 키에 맞게 키움
        const r=J.nodes[tg.node].translation||[0,0,0],K=2.27,o2=new Float32Array(va.length);for(let i=0;i<va.length;i++){const c=i%3;o2[i]=r[c]+(va[i]-r[c])*K;}
        tr.push(new THREE.VectorKeyframeTrack(nm+'.position',ti,o2));}}
    if(tr.length)CL[an.name]=new THREE.AnimationClip(an.name,-1,tr);}
  // ---- 유니폼 그림 좌표: 상의 그림의 각 칸이 몸 어디인지 (옛 선수 좌표계로 맞춤: bx -0.4~0.4, by 높이)
  const SW=512,body=G.find(x=>x.mat==='vx_skin'),shirt=G.find(x=>x.mat==='vx_shirt'),shorts=G.find(x=>x.mat==='vx_shorts'),socks=G.find(x=>x.mat==='vx_socks');let SM=null,SH=null,SO=null;
  let y0=0,k=1;if(body){const bp=body.g.attributes.position.array;let a0=1e9,a1=-1e9;for(let i=1;i<bp.length;i+=3){if(bp[i]<a0)a0=bp[i];if(bp[i]>a1)a1=bp[i];}y0=a0;k=1.85/(a1-a0);}
  // 그림 칸마다 몸 좌표 (bx 옆, by 높이, 앞/뒤, 바깥쪽 면인지)
  function rast(gm,W){if(!gm||!gm.g.attributes.uv)return null;
    const P=gm.g.attributes.position.array,N=gm.g.attributes.normal?gm.g.attributes.normal.array:null,U=gm.g.attributes.uv.array,I=gm.g.index.array;
    let zc=0;for(let i=2;i<P.length;i+=3)zc+=P[i];zc/=P.length/3;
    const BX=new Float32Array(W*W),BY=new Float32Array(W*W),NX=new Float32Array(W*W),BK=new Uint8Array(W*W);
    for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2];
      const ax=U[a*2]*W,ay=U[a*2+1]*W,bx=U[b*2]*W,by=U[b*2+1]*W,cx=U[c*2]*W,cy=U[c*2+1]*W;
      const minx=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxx=Math.min(W-1,Math.ceil(Math.max(ax,bx,cx))),miny=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxy=Math.min(W-1,Math.ceil(Math.max(ay,by,cy)));
      const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-9)continue;
      for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){const px=x+0.5,py=y+0.5;
        const w1=((by-cy)*(px-cx)+(cx-bx)*(py-cy))/den,w2=((cy-ay)*(px-cx)+(ax-cx)*(py-cy))/den,w3=1-w1-w2;
        if(w1<-0.02||w2<-0.02||w3<-0.02)continue;const q=y*W+x;
        const X=P[a*3]*w1+P[b*3]*w2+P[c*3]*w3,Y=P[a*3+1]*w1+P[b*3+1]*w2+P[c*3+1]*w3,Z=P[a*3+2]*w1+P[b*3+2]*w2+P[c*3+2]*w3;
        BX[q]=X*k;BY[q]=(Y-y0)*k;BK[q]=Z>=zc?1:2;if(N){const nx=N[a*3]*w1+N[b*3]*w2+N[c*3]*w3;NX[q]=nx/(N.BYTES_PER_ELEMENT===1?127:1);}}}
    for(let it=0;it<3;it++){const K2=BK.slice();for(let y=1;y<W-1;y++)for(let x=1;x<W-1;x++){const q=y*W+x;if(K2[q])continue;   // 이음새 번짐 막기
      for(const d of [1,-1,W,-W])if(K2[q+d]){BX[q]=BX[q+d];BY[q]=BY[q+d];NX[q]=NX[q+d];BK[q]=K2[q+d];break;}}}
    return {BX,BY,NX,BK,W};}
  SM=rast(shirt,SW);if(SM&&T.shirt){const cv=T.shirt.image;SM.sh=cv.getContext('2d').getImageData(0,0,cv.width,cv.height);}
  SH=rast(shorts,256);SO=rast(socks,256);
  const hairG=G.find(x=>x.mat==='vx_hair'),bootG=G.find(x=>x.mat==='vx_boots');
  const SK=rast(body,512),HR=rast(hairG,512),BT=rast(bootG,256);
  if(SK){SK.BZ=new Float32Array(512*512);   // 얼굴 앞뒤 판단용 z
    const P=body.g.attributes.position.array,U=body.g.attributes.uv.array,I=body.g.index.array,W=512;
    for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2],ax=U[a*2]*W,ay=U[a*2+1]*W,bx=U[b*2]*W,by=U[b*2+1]*W,cx=U[c*2]*W,cy=U[c*2+1]*W;
      const minx=Math.max(0,Math.floor(Math.min(ax,bx,cx))),maxx=Math.min(W-1,Math.ceil(Math.max(ax,bx,cx))),miny=Math.max(0,Math.floor(Math.min(ay,by,cy))),maxy=Math.min(W-1,Math.ceil(Math.max(ay,by,cy)));
      const den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-9)continue;
      for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){const px=x+0.5,py=y+0.5,w1=((by-cy)*(px-cx)+(cx-bx)*(py-cy))/den,w2=((cy-ay)*(px-cx)+(ax-cx)*(py-cy))/den,w3=1-w1-w2;
        if(w1<-0.02||w2<-0.02||w3<-0.02)continue;SK.BZ[y*W+x]=(P[a*3+2]*w1+P[b*3+2]*w2+P[c*3+2]*w3)*k;}}
    const im=matImg.vx_skin;if(im){const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.drawImage(im,0,0,512,512);SK.base=g.getImageData(0,0,512,512);}}
  if(HR&&T.hair){const cv=T.hair.image,c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.drawImage(cv,0,0,512,512);HR.base=g.getImageData(0,0,512,512);}
  if(BT&&T.boots){const cv=T.boots.image,c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');g.drawImage(cv,0,0,256,256);BT.base=g.getImageData(0,0,256,256);}
  // ---- 키퍼 장갑: 손 뼈에 붙은 정도 (0~1)
  const hj=new Set(sk.joints.map((j,k)=>/Hand/.test(J.nodes[j].name)?k:-1).filter(k=>k>=0));
  for(const x of G){if(x.mat!=='vx_skin')continue;const si=x.g.attributes.skinIndex,sw=x.g.attributes.skinWeight;if(!si)continue;
    const n=si.count,gv=new Float32Array(n);for(let i=0;i<n;i++){let s2=0;for(let c=0;c<4;c++){if(hj.has(si.array[i*4+c]))s2+=sw.getComponent?sw.getComponent(i,c):sw.array[i*4+c]/(sw.normalized&&sw.array instanceof Uint8Array?255:sw.normalized?65535:1);}gv[i]=Math.min(1,Math.max(0,(s2-0.25)*1.8));}
    x.g.setAttribute('glv',new THREE.BufferAttribute(gv,1));}
  return {J,G,T,IBM,JS,CL,SM,SH,SO,SK,HR,BT};
}
// ---- 유니폼 그림 만들기 (무늬 · 소매 · 등번호 · 이름 · 가슴 번호) — 같은 유니폼은 같이 씀
const SHC=new Map();
const FONTS=[['900','Oswald, "Noto Sans KR", Arial Narrow, sans-serif',''],['900','"Noto Sans KR", sans-serif',''],['900','Oswald, "Noto Sans KR", sans-serif','italic ']];
function glyph(num,name,col,out,nf,W2,H2,sp){const c=document.createElement('canvas');c.width=W2||256;c.height=H2||320;const g=c.getContext('2d'),F=FONTS[nf|0]||FONTS[0],cw=c.width,ch=c.height;
  g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
  if(sp){g.font='900 '+Math.round(ch*0.62)+'px Oswald, "Noto Sans KR", Arial, sans-serif';g.lineWidth=ch*0.08;g.strokeStyle=out;g.strokeText(sp,cw/2,ch/2,cw*0.96);g.fillStyle=col;g.fillText(sp,cw/2,ch/2,cw*0.96);return g.getImageData(0,0,cw,ch);}
  if(name){g.font=F[2]+F[0]+' 46px '+F[1];const nm=String(name).toUpperCase().slice(0,12);g.lineWidth=8;g.strokeStyle=out;g.strokeText(nm,128,36,240);g.fillStyle=col;g.fillText(nm,128,36,240);}
  g.font=F[2]+F[0]+' 230px '+F[1];g.lineWidth=14;g.strokeStyle=out;g.strokeText(String(num),128,196,236);g.fillStyle=col;g.fillText(String(num),128,196,236);
  return g.getImageData(0,0,cw,ch);}
function texOf(cv){const t=new THREE.CanvasTexture(cv);if('colorSpace' in t)t.colorSpace='srgb';else t.encoding=THREE.sRGBEncoding;t.flipY=false;t.anisotropy=4;return t;}
function cache(key,mk){if(SHC.has(key))return SHC.get(key);const t=mk();if(SHC.size>60){const k0=SHC.keys().next().value;SHC.get(k0).dispose();SHC.delete(k0);}SHC.set(key,t);return t;}
const RGB=h=>[h>>16&255,h>>8&255,h&255];
// 반바지: 옆줄 (kd.ss) · 몸 쪽 바깥 면에 세로 줄
VXM.shortsTex=function(kd){if(!D||!D.SH)return null;const sc=kd.s!=null?kd.s:0xf4f4f4,tr=sc===kd.c?(kd.c2!=null?kd.c2:0xf4f4f4):kd.c;
  return cache('S|'+sc+'|'+(kd.ss?tr:''),()=>{const A=D.SH,W=A.W,cv=document.createElement('canvas');cv.width=cv.height=W;const g=cv.getContext('2d'),im=g.createImageData(W,W),o=im.data,c0=RGB(sc),c1=RGB(tr);
    for(let q=0;q<W*W;q++){const j=q*4;let c=c0;if(A.BK[q]&&kd.ss&&A.NX[q]*Math.sign(A.BX[q]||1)>0.82)c=c1;o[j]=c[0];o[j+1]=c[1];o[j+2]=c[2];o[j+3]=255;}
    g.putImageData(im,0,0);return texOf(cv);});};
// 양말: 무릎 아래 두 줄 (kd.ks)
VXM.socksTex=function(kd){if(!D||!D.SO)return null;const sk=kd.k!=null?kd.k:kd.c,tr=sk===kd.c?(kd.c2!=null?kd.c2:0xf4f4f4):kd.c;
  return cache('K|'+sk+'|'+(kd.ks?tr:''),()=>{const A=D.SO,W=A.W,cv=document.createElement('canvas');cv.width=cv.height=W;const g=cv.getContext('2d'),im=g.createImageData(W,W),o=im.data,c0=RGB(sk),c1=RGB(tr);
    let top=0;for(let q=0;q<W*W;q++)if(A.BK[q]&&A.BY[q]>top)top=A.BY[q];
    for(let q=0;q<W*W;q++){const j=q*4,d=top-A.BY[q];let c=c0;if(A.BK[q]&&kd.ks&&((d>0.035&&d<0.06)||(d>0.08&&d<0.105)))c=c1;o[j]=c[0];o[j+1]=c[1];o[j+2]=c[2];o[j+3]=255;}
    g.putImageData(im,0,0);return texOf(cv);});};
// 얼굴 기준 높이 (키 1.85 기준): 코 · 눈 · 입 · 턱
const NOSE=1.684,EYE=1.727,MOUTH=1.648,CHIN=1.603,WRIST=0.80;
const mixc=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const BANDC={w:0xf2f2f2,b:0x15151a,r:0xe0475e,y:0xffd23a,p:0xff6fb5,c:0x38d6ff};
const REFS=[226,170,140];
// 피부 그림: 머리(삭발) · 수염 · 페이스페인팅 · 웃는 입 · 머리띠 · 손목밴드 · 긴소매
VXM.skinTex=function(L,kd,gk,V){
  if(!D||!D.SK||!D.SK.base)return null;
  const longS=gk||kd&&kd.sl==='l',bd=L.bd||'none',fp=L.fp||'none',hb=L.hb&&L.hb!=='none'?L.hb:'',wb=L.wb&&L.wb!=='none'?L.wb:'',buzz=L.hair==='buzz',smile=L.face===1;
  if(!longS&&bd==='none'&&fp==='none'&&!hb&&!wb&&!buzz&&!smile)return null;
  const c=kd?kd.c:0x2f56d6,c2=kd&&kd.c2!=null?kd.c2:0xf4f4f4,cf=kd&&kd.cf;
  const sk=V.SKIN[(L.skin|0)%V.SKIN.length],hc=V.HAIRC[(L.hairC|0)%V.HAIRC.length];
  const key=['K',L.skin,L.hairC,bd,fp,hb,wb,buzz?1:0,smile?1:0,longS?c+'/'+c2+'/'+(cf?1:0):0,fp!=='none'?c+'/'+c2:0].join('|');
  return cache(key,()=>{const A=D.SK,W=512,B=A.base.data,cv=document.createElement('canvas');cv.width=cv.height=W;const g=cv.getContext('2d'),im=g.createImageData(W,W),o=im.data;
    const skc=RGB(sk),tint=[skc[0]/REFS[0],skc[1]/REFS[1],skc[2]/REFS[2]],HC=RGB(hc),C1=RGB(c),C2=RGB(c2),BL=RGB(0x15151a),OR=RGB(0xff8a1a),MO=RGB(0x8a3a30),WH=RGB(0xf4f4f4);
    const hbC=hb?RGB(hb==='k'?c:BANDC[hb]||0xf2f2f2):null,wbC=wb?RGB(wb==='k'?c:BANDC[wb]||0xf2f2f2):null;
    for(let q=0;q<W*W;q++){const j=q*4;let col=[Math.min(255,B[j]*tint[0]),Math.min(255,B[j+1]*tint[1]),Math.min(255,B[j+2]*tint[2])];
      if(A.BK[q]){const bx=A.BX[q],by=A.BY[q],bz=A.BZ[q],ax=Math.abs(bx),x=q%W,y=(q/W)|0,lm=(0.3*B[j]+0.59*B[j+1]+0.11*B[j+2])/170;
        const head=by>1.56&&ax<0.14,face=head&&bz>0.03;
        if(head){
          if(buzz&&(by>EYE+0.03&&(bz<0.1||by>1.76)||(by>1.64&&bz<-0.02)||(by>1.68&&ax>0.075)))col=mixc(col,HC,0.55);
          if(face){
            if(bd==='stubble'||bd==='full'){const r=by>CHIN-0.02&&by<NOSE-0.02&&ax<0.078&&!(by>MOUTH-0.004&&by<MOUTH+0.006&&ax<0.026);if(r)col=bd==='full'?mixc(HC,col,0.12*lm):mixc(col,HC,0.38);}
            if((bd==='must'||bd==='goatee'||bd==='full')&&by>NOSE-0.035&&by<NOSE-0.013&&ax<0.034&&bz>0.08)col=mixc(HC,col,0.1);
            if(bd==='goatee'&&by>CHIN-0.012&&by<MOUTH-0.009&&ax<0.024)col=mixc(HC,col,0.1);
            if(fp!=='none'&&bz>0.05&&ax>0.02&&ax<0.072&&by>NOSE-0.014&&by<EYE-0.012){const f=(by-(NOSE-0.014))/(EYE-NOSE+0.002),ob=1.49+f*0.07;
              if(fp==='stripe')col=ob>1.52?C1:C2;else if(fp==='half')col=bx>0?C1:C2;else if(fp==='flag')col=ob>1.555?C1:ob>1.525?WH:C2;
              else if(fp==='tiger')col=Math.sin(ob*160+bx*40)>0.2?BL:OR;else if(fp==='freckle'&&((x*7+y*13)%9===0))col=mixc(col,[0,0,0],0.25);}
            if(smile&&bz>0.1&&ax<0.034&&Math.abs(by-(MOUTH+0.017*(bx/0.034)*(bx/0.034)-0.004))<0.0034)col=mixc(col,MO,0.65);}
          if(hbC&&L.hair!=='short'&&by>EYE+0.045&&by<EYE+0.072)col=hbC.map(v=>v*Math.min(1.1,0.75+0.3*lm));}
        else if(by>1.25&&by<1.62&&ax>0.2){   // 팔 (T자세라 옆으로 뻗어 있음)
          if(longS&&ax<WRIST)col=(cf&&ax>WRIST-0.06?C2:C1).map(v=>v*Math.min(1.08,0.7+0.35*lm));
          if(wbC&&ax>WRIST-0.055&&ax<WRIST+0.005)col=wbC.map(v=>v*Math.min(1.08,0.72+0.3*lm));}}
      o[j]=col[0];o[j+1]=col[1];o[j+2]=col[2];o[j+3]=255;}
    g.putImageData(im,0,0);return texOf(cv);});};
// 머리카락: 머리띠가 있으면 머리카락 위에도 띠
VXM.hairTex=function(L,V){return null;if(!D||!D.HR||!D.HR.base)return null;const hb=L.hb&&L.hb!=='none'?L.hb:'';if(!hb)return null;
  const hc=V.HAIRC[(L.hairC|0)%V.HAIRC.length];
  return cache('H|'+hc+'|'+hb,()=>{const A=D.HR,W=512,B=A.base.data,cv=document.createElement('canvas');cv.width=cv.height=W;const g=cv.getContext('2d'),im=g.createImageData(W,W),o=im.data,HC=RGB(hc),BC=RGB(BANDC[hb]||0xf2f2f2);
    for(let q=0;q<W*W;q++){const j=q*4,l=B[j]/255;let col=[HC[0]*l,HC[1]*l,HC[2]*l];if(A.BK[q]&&A.BY[q]>EYE+0.04&&A.BY[q]<EYE+0.074)col=BC.map(v=>v*Math.min(1,0.55+0.5*l));
      o[j]=col[0];o[j+1]=col[1];o[j+2]=col[2];o[j+3]=B[j+3];}
    g.putImageData(im,0,0);return texOf(cv);});};
// 축구화: 포인트 색 (옆면 줄)
VXM.bootTex=function(L,V){if(!D||!D.BT||!D.BT.base)return null;const ba=L.ba==null?-1:L.ba|0;if(ba<0)return null;
  const bc=V.BOOTS[(L.boots|0)%V.BOOTS.length],ac=V.BOOTS[ba%V.BOOTS.length];
  return cache('B|'+bc+'|'+ac,()=>{const A=D.BT,W=256,B=A.base.data,cv=document.createElement('canvas');cv.width=cv.height=W;const g=cv.getContext('2d'),im=g.createImageData(W,W),o=im.data,C0=RGB(bc),C1=RGB(ac);
    for(let q=0;q<W*W;q++){const j=q*4,l=B[j]/191;const on=A.BK[q]&&Math.abs(A.NX[q])>0.55&&A.BY[q]>-0.02&&A.BY[q]<0.07;const cc=on?C1:C0;
      o[j]=Math.min(255,cc[0]*l);o[j+1]=Math.min(255,cc[1]*l);o[j+2]=Math.min(255,cc[2]*l);o[j+3]=255;}
    g.putImageData(im,0,0);return texOf(cv);});};
VXM.shirtTex=function(kd,num,name,V,cap){
  if(!D||!D.SM)return null;const key=JSON.stringify(kd)+'|'+num+'|'+(name||'')+'|'+(cap?1:0);if(SHC.has(key))return SHC.get(key);if(SHC.size>60){const k0=SHC.keys().next().value;SHC.get(k0).dispose();SHC.delete(k0);}
  const SM=D.SM,W=SM.W,cv=document.createElement('canvas');cv.width=cv.height=W;const g=cv.getContext('2d'),img=g.createImageData(W,W),o=img.data;
  const c=kd.c,p=kd.p||'plain',c2=kd.c2!=null?kd.c2:(V&&V.autoC2?V.autoC2(c,p):0xf4f4f4);
  const lumc=V&&V.lum?V.lum(c):0.5,nc=lumc>0.62?[24,24,28]:[250,250,250],ncol=lumc>0.62?'#18181c':'#fafafa',nout=lumc>0.62?'rgba(255,255,255,0.35)':'rgba(0,0,0,0.35)';
  const nm=String(name||'').replace(/^봇\s*/,'').slice(0,8),GL=glyph(num,nm,ncol,nout,kd.nf),GS=glyph(num,'',ncol,nout,kd.nf),SP=kd.sp?glyph(0,'',ncol,nout,0,320,80,String(kd.sp).toUpperCase()):null;
  const sc=V&&V.shirtCol;
  for(let q=0;q<W*W;q++){const k=SM.BK[q];if(!k)continue;
    const bx=SM.BX[q],by=SM.BY[q],sleeve=Math.abs(bx)>0.21;
    const obx=Math.max(-0.4,Math.min(0.4,bx*0.85)),oby=0.70+(by-0.95)/0.55*0.55;
    let col=sleeve?(kd.cf&&Math.abs(bx)>0.33?c2:c):(sc?sc(p,c,c2,obx,oby,q%W,(q/W)|0):c);
    if(cap&&bx>0.25&&bx<0.305)col=0xffd23a;   // 주장 완장 (왼팔)
    if(col==null||col<0)col=c;
    let r=col>>16&255,gg=col>>8&255,b=col&255;
    // 등: 이름 + 번호  /  앞: 가슴 왼쪽 작은 번호
    if(!sleeve){let gx=-1,gy=-1,G2=null;
      if(k===2&&Math.abs(bx)<0.15&&by>1.0&&by<1.44){gx=(0.15-bx)/0.30;gy=(1.44-by)/0.44;G2=GL;}
      else if(k===1&&bx>0.05&&bx<0.13&&by>1.30&&by<1.40){gx=(bx-0.05)/0.08;gy=(1.40-by)/0.10;G2=GS;}
      else if(SP&&k===1&&Math.abs(bx)<0.15&&by>1.10&&by<1.21){gx=(bx+0.15)/0.30;gy=(1.21-by)/0.11;G2=SP;}
      if(G2){const GW=G2.width,GH=G2.height,ix=Math.min(GW-1,Math.max(0,(gx*GW)|0)),iy=Math.min(GH-1,Math.max(0,(gy*GH)|0)),j=(iy*GW+ix)*4,a=G2.data[j+3]/255;
        if(a>0){r=r+(G2.data[j]-r)*a;gg=gg+(G2.data[j+1]-gg)*a;b=b+(G2.data[j+2]-b)*a;}}}
    let s2=1;if(SM.sh){const j=q*4;s2=SM.sh.data[j]/219;}   // 원래 옷 주름 명암
    const j=q*4;o[j]=Math.min(255,r*s2);o[j+1]=Math.min(255,gg*s2);o[j+2]=Math.min(255,b*s2);o[j+3]=255;}
  g.putImageData(img,0,0);
  const t=texOf(cv);SHC.set(key,t);return t;};
VXM.ready=fetch('vx_player.glb').then(r=>{if(!r.ok)throw new Error('no glb');return r.arrayBuffer();}).then(parse).then(d=>{D=d;VXM.ok=true;VXM.clips=Object.keys(d.CL);return true;}).catch(e=>{console.warn('VXM',e);VXM.fail=true;return false;});
const REF_SKIN=[226,170,140];
const GROUND=/tackle|diving_save|body_block|fallen|standing_up|soccer_trip|scissor/;
function hexRGB(h){return [(h>>16&255),(h>>8&255),(h&255)];}
VXM.make=function(){
  if(!D)return null;const J=D.J;
  const nodes=J.nodes.map((n,i)=>{const o=D.JS.has(i)?new THREE.Bone():new THREE.Object3D();o.name=san(n.name||('n'+i));
    if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);
    if(n.matrix)new THREE.Matrix4().fromArray(n.matrix).decompose(o.position,o.quaternion,o.scale);return o;});
  J.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>{if(J.nodes[c].mesh==null)nodes[i].add(nodes[c]);}));
  const inner=new THREE.Group();
  for(const i of J.scenes[J.scene||0].nodes)if(J.nodes[i].mesh==null)inner.add(nodes[i]);
  const bones=J.skins[0].joints.map(j=>nodes[j]);
  const skel=new THREE.Skeleton(bones,D.IBM.map(m=>m.clone()));
  const lam=o=>{const m=new THREE.MeshLambertMaterial(o);if('skinning' in m)m.skinning=true;return m;};
  const M={skin:lam({map:D.T.skin||null}),shirt:lam({map:D.T.shirt||null,color:0x2f56d6}),shorts:lam({color:0xf4f4f4}),socks:lam({color:0x2f56d6}),
    boots:lam({map:D.T.boots||null,color:0x222228}),hair:lam({map:D.T.hair||null,color:0x2a1c14,alphaTest:0.45,side:THREE.DoubleSide})};
  const gloveU={value:new THREE.Color(0xf2ead0)},gloveOn={value:0};
  M.skin.onBeforeCompile=sh=>{sh.uniforms.gloveCol=gloveU;sh.uniforms.gloveOn=gloveOn;
    sh.vertexShader='attribute float glv;\nvarying float vGlv;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGlv=glv;');
    sh.fragmentShader='varying float vGlv;\nuniform vec3 gloveCol;\nuniform float gloveOn;\n'+sh.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,gloveCol,vGlv*gloveOn);');};
  M.skin.customProgramCacheKey=()=>'vxglove';
  const KEY={vx_skin:'skin',vx_shirt:'shirt',vx_shorts:'shorts',vx_socks:'socks',vx_boots:'boots',vx_hair:'hair'};
  const meshes=[];
  for(const g of D.G){const m=new THREE.SkinnedMesh(g.g,M[KEY[g.mat]]||M.skin);m.frustumCulled=false;m.castShadow=true;m.receiveShadow=false;inner.add(m);m.bind(skel,new THREE.Matrix4());m.userData.part=KEY[g.mat]||'skin';meshes.push(m);}
  // 키를 게임 선수와 맞춤 (발바닥 0 · 키 1.85)
  inner.updateMatrixWorld(true);
  const bn=n=>bones.find(b=>new RegExp(n+'$').test(b.name));
  const top=bn('HeadTop_End')||bn('Head'),toe=bn('LeftToe_End')||bn('LeftToeBase')||bn('LeftFoot'),wp=new THREE.Vector3(),wq=new THREE.Vector3();
  top.getWorldPosition(wp);toe.getWorldPosition(wq);const H=Math.max(0.01,wp.y-wq.y+(top.name.endsWith('HeadTop_End')?0.0:0.12)),S=1.85/H;
  const root=new THREE.Group();root.add(inner);inner.scale.setScalar(S);inner.position.y=-(wq.y-0.02)*S;
  const mixer=new THREE.AnimationMixer(inner),act={};
  const GB=[['Hips',0.12],['Spine2',0.13],['Head',0.11],['LeftHand',0.04],['RightHand',0.04],['LeftForeArm',0.05],['RightForeArm',0.05],['LeftLeg',0.07],['RightLeg',0.07],['LeftFoot',0.06],['RightFoot',0.06],['LeftToeBase',0.03],['RightToeBase',0.03]].map(([n,m])=>[bn(n),m]).filter(x=>x[0]);
  // 머리띠: 머리 뼈에 붙인 고리 (머리카락 위로 감김)
  let band=null;{const hd=bn('Head');if(hd){root.updateMatrixWorld(true);
    const g=new THREE.CylinderGeometry(1,1,1,28,1,true),bm=lam({color:0xe0475e,side:THREE.DoubleSide});
    band=new THREE.Mesh(g,bm);band.frustumCulled=false;band.castShadow=false;
    const want=new THREE.Matrix4().compose(new THREE.Vector3(0,1.778,0.012),new THREE.Quaternion(),new THREE.Vector3(0.112,0.026,0.13));
    const inv=new THREE.Matrix4().copy(hd.matrixWorld).invert?new THREE.Matrix4().copy(hd.matrixWorld).invert():new THREE.Matrix4().getInverse(hd.matrixWorld);
    inv.multiply(want);inv.decompose(band.position,band.quaternion,band.scale);hd.add(band);band.visible=false;}}
  const head=bn('Head'),armL=bn('LeftArm'),armR=bn('RightArm');
  const REST=bones.map(b=>[b,b.quaternion.clone(),b.position.clone()]);
  const B=n=>bn(n);
  const LIMB=[['legL',B('LeftUpLeg'),B('LeftLeg'),B('LeftFoot')],['legR',B('RightUpLeg'),B('RightLeg'),B('RightFoot')],['armL',B('LeftArm'),B('LeftForeArm'),B('LeftHand')],['armR',B('RightArm'),B('RightForeArm'),B('RightHand')]];
  const HIPS=B('Hips'),HEADB=B('Head');
  const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_q3=new THREE.Quaternion(),_v1=new THREE.Vector3(),_v2=new THREE.Vector3(),_v3=new THREE.Vector3(),_m=new THREE.Matrix4();
  function setWorldQ(b,wq){b.parent.getWorldQuaternion(_q3);b.quaternion.copy(_q3.invert().multiply(wq));b.updateMatrixWorld(true);}
  function aim(b,child,dir){b.getWorldPosition(_v1);child.getWorldPosition(_v2);_v2.sub(_v1).normalize();if(_v2.lengthSq()<1e-6)return;
    _q.setFromUnitVectors(_v2,dir);b.getWorldQuaternion(_q2);setWorldQ(b,_q.multiply(_q2));}
  // ===== 옛날 캐릭터(큰 얼굴)에 지금 동작을 옮기기: 이 선수(보이지 않음)의 뼈 방향을 예전 관절에 그대로 씌움 =====
  const SP=B('Spine1')||B('Spine')||HIPS;
  root.updateMatrixWorld(true);
  const axes=(b,u,f)=>{b.updateMatrixWorld(true);const e=b.matrixWorld.elements;u.set(e[4],e[5],e[6]).normalize();f.set(e[8],e[9],e[10]).normalize();};
  const RS={H0:HIPS.getWorldPosition(new THREE.Vector3()),su:new THREE.Vector3(),sf:new THREE.Vector3(),hu:new THREE.Vector3(),hf:new THREE.Vector3()};
  axes(SP,RS.su,RS.sf);if(HEADB)axes(HEADB,RS.hu,RS.hf);
  const basis=(u,f,m)=>{const up=u.clone().normalize(),fw=f.clone().sub(up.clone().multiplyScalar(f.dot(up)));if(fw.lengthSq()<1e-8)fw.set(0,0,1);fw.normalize();const rt=new THREE.Vector3().crossVectors(up,fw);return m.makeBasis(rt,up,fw);};
  const mRot=(u0,f0,u,f)=>{const A=basis(u,f,new THREE.Matrix4()),B0=basis(u0,f0,new THREE.Matrix4());return new THREE.Quaternion().setFromRotationMatrix(A.multiply(B0.transpose()));};
  const DN=new THREE.Vector3(0,-1,0),_w=new THREE.Vector3(),_w2=new THREE.Vector3(),_u=new THREE.Vector3(),_f=new THREE.Vector3(),_rq=new THREE.Quaternion(),_pq=new THREE.Quaternion();
  function aimOld(bone,dirRoot,rootQ){   // dirRoot: p.root 기준 방향 → 그 관절의 부모 기준으로 바꿔서 아래(-y)가 그쪽을 보게
    bone.parent.updateMatrixWorld(true);bone.parent.getWorldQuaternion(_pq);
    _w2.copy(dirRoot).applyQuaternion(rootQ).applyQuaternion(_pq.invert()).normalize();bone.quaternion.setFromUnitVectors(DN,_w2);bone.updateMatrixWorld(true);}
  const X={root,inner,meshes,M,mixer,head,armL,armR,band,baseY:inner.position.y,gOff:0,
    // 세리머니: 예전 졸라맨 관절이 하는 동작(백플립·호우 등)을 새 선수 뼈에 그대로 옮김
    // 발 IK: 발목을 p.root 기준 좌표(x 왼쪽+, y 위, z 앞, 미터)로 보냄 · w 0~1
    footIK(left,lp,w){const up=left?B('LeftUpLeg'):B('RightUpLeg'),kn=left?B('LeftLeg'):B('RightLeg'),ft=left?B('LeftFoot'):B('RightFoot');if(!up||!kn||!ft||w<=0.001)return;
      const P=root.parent;if(!P)return;P.updateMatrixWorld(true);
      const H=up.getWorldPosition(new THREE.Vector3()),K=kn.getWorldPosition(new THREE.Vector3()),F=ft.getWorldPosition(new THREE.Vector3());
      const T=P.localToWorld(lp.clone());if(w<1)T.lerpVectors(F,T,w);
      const a=H.distanceTo(K),b=K.distanceTo(F),dv=T.clone().sub(H);let d=dv.length();d=Math.min(Math.max(d,0.05),(a+b)*0.999);dv.normalize();
      const cosA=Math.max(-1,Math.min(1,(a*a+d*d-b*b)/(2*a*d))),sinA=Math.sqrt(1-cosA*cosA);
      const kr=K.clone().sub(H);const perp=kr.sub(dv.clone().multiplyScalar(kr.dot(dv)));if(perp.lengthSq()<1e-8){perp.set(0,0,1).applyQuaternion(P.getWorldQuaternion(new THREE.Quaternion()));}perp.normalize();
      const kd=dv.clone().multiplyScalar(cosA).add(perp.multiplyScalar(sinA)).normalize();
      aim(up,kn,kd);const K2=kn.getWorldPosition(new THREE.Vector3());aim(kn,ft,T.clone().sub(K2).normalize());},
    hipsNudge(x,y,z,yaw,roll){if(!HIPS)return;const P=HIPS.parent;P.updateMatrixWorld(true);const R=root.parent;
      const wv=new THREE.Vector3(x,y,z).applyQuaternion(R.getWorldQuaternion(new THREE.Quaternion()));
      const m3=new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().copy(P.matrixWorld).invert());HIPS.position.add(wv.applyMatrix3(m3));
      if(yaw||roll){HIPS.getWorldQuaternion(_q2);const rq=R.getWorldQuaternion(new THREE.Quaternion());_q.setFromEuler(new THREE.Euler(0,yaw||0,roll||0));_q.premultiply(rq).multiply(rq.clone().invert());setWorldQ(HIPS,_q.multiply(_q2));}
      HIPS.updateMatrixWorld(true);},
    drive(h){if(!h||!h.rig||!HIPS)return;
      const P=h.root;P.updateMatrixWorld(true);root.updateMatrixWorld(true);
      const rq=P.getWorldQuaternion(new THREE.Quaternion()),irq=rq.clone().invert();
      const toR=v=>P.worldToLocal(v);
      // 몸통: 척추 방향 → 예전 몸 전체 회전 (엉덩이를 축으로)
      axes(SP,_u,_f);_u.applyQuaternion(irq);_f.applyQuaternion(irq);
      const R=mRot(RS.su,RS.sf,_u,_f);
      const H=toR(HIPS.getWorldPosition(new THREE.Vector3()));
      const J0=h.rig.legL.a.position,J1=h.rig.legR.a.position,Ho=new THREE.Vector3((J0.x+J1.x)/2,(J0.y+J1.y)/2,(J0.z+J1.z)/2).multiply(h.body.scale);
      const k=Ho.y/Math.max(0.3,RS.H0.y),T=H.sub(RS.H0).multiplyScalar(k).add(Ho);
      h.body.quaternion.copy(R);h.body.position.copy(T.sub(Ho.clone().applyQuaternion(R)));h.body.updateMatrixWorld(true);
      // 팔다리: 거울 동작이면 왼쪽·오른쪽을 바꿔서 따라감
      const m=X.mir;
      for(const [k2,u,l,e] of LIMB){if(!u||!l||!e)continue;let key=k2;if(m)key=k2.endsWith('L')?k2.slice(0,-1)+'R':k2.slice(0,-1)+'L';const C=h.rig[key];if(!C)continue;
        u.getWorldPosition(_v1);l.getWorldPosition(_v2);e.getWorldPosition(_v3);
        const d1=_v2.clone().sub(_v1).applyQuaternion(irq),d2=_v3.clone().sub(_v2).applyQuaternion(irq);
        aimOld(C.a,d1,rq);aimOld(C.b,d2,rq);}
      // 머리
      if(HEADB&&h.head){axes(HEADB,_u,_f);_u.applyQuaternion(irq);_f.applyQuaternion(irq);const Rh=mRot(RS.hu,RS.hf,_u,_f);
        const hs=h.head.scale.x;h.head.quaternion.copy(R.clone().invert().multiply(Rh));h.head.scale.setScalar(hs);h.head.updateMatrixWorld(true);}
    },
    followRig(h){X.fr=1;if(!h||!h.rig||!HIPS)return;
      if(X.cur){mixer.stopAllAction();X.cur=null;X.curKey='';}
      X.mirror(false);inner.position.y=X.baseY;X.gOff=0;
      for(const [b,q,p] of REST){b.quaternion.copy(q);b.position.copy(p);}
      h.root.updateMatrixWorld(true);root.updateMatrixWorld(true);
      // 엉덩이: 몸통 회전(발밑 기준) + 몸통 위치
      const bq=h.body.quaternion,rq=h.root.getWorldQuaternion(new THREE.Quaternion());
      HIPS.getWorldPosition(_v1);h.root.worldToLocal(_v1);_v1.applyQuaternion(bq).add(_v3.copy(h.body.position).multiplyScalar(1.65));   // 다리가 긴 만큼 점프·회전 높이도 키움
      h.root.localToWorld(_v1);
      HIPS.parent.updateMatrixWorld(true);_m.copy(HIPS.parent.matrixWorld).invert();HIPS.position.copy(_v1.applyMatrix4(_m));
      HIPS.getWorldQuaternion(_q2);_q.copy(rq).multiply(bq).multiply(rq.clone().invert()).multiply(_q2);setWorldQ(HIPS,_q);
      // 팔다리: 예전 관절 방향을 따라감
      for(const [k,u,l,e] of LIMB){const R=h.rig[k];if(!R||!u||!l||!e)continue;
        R.a.getWorldPosition(_v1);R.b.getWorldPosition(_v2);R.end.getWorldPosition(_v3);
        const d1=_v2.clone().sub(_v1).normalize(),d2=_v3.clone().sub(_v2).normalize();
        aim(u,l,d1);aim(l,e,d2);}
      // 머리
      if(HEADB&&h.head){HEADB.quaternion.multiply(h.head.quaternion);}
    },cur:null,curKey:'',mir:false,
    clip:n=>D.CL[n],
    play(n,o){o=o||{};const c=D.CL[n];if(!c)return;const key=n+'|'+(o.key||'');
      if(key===X.curKey){const a=act[n];if(a&&o.ts!=null)a.timeScale=o.ts;return;}
      const a=act[n]||(act[n]=mixer.clipAction(c));
      a.reset();a.setLoop(o.once?THREE.LoopOnce:THREE.LoopRepeat,Infinity);a.clampWhenFinished=!!o.once;a.timeScale=o.ts!=null?o.ts:1;
      if(o.start)a.time=o.start;a.enabled=true;a.setEffectiveWeight(1);
      const prev=X.cur&&act[X.cur];
      if(prev&&prev!==a){prev.fadeOut(o.fade!=null?o.fade:0.16);a.fadeIn(o.fade!=null?o.fade:0.16);}
      a.play();X.cur=n;X.curKey=key;},
    mirror(m){m=!!m;if(m!==X.mir){X.mir=m;inner.scale.x=Math.abs(inner.scale.x)*(m?-1:1);}},
    update(dt){mixer.update(dt);
      // 바닥 동작(슬라이딩·다이빙·넘어짐): 몸에서 가장 낮은 곳이 땅에 닿게 내림
      const want=X.cur&&GROUND.test(X.cur);let off=0;
      if(want){inner.position.y=X.baseY;inner.updateMatrixWorld(true);let mn=1e9;const v=X._v||(X._v=new THREE.Vector3());
        for(const [b,m] of GB){b.getWorldPosition(v);root.worldToLocal(v);const y=v.y-m;if(y<mn)mn=y;}
        off=Math.max(0,mn);}
      X.gOff+=(off-X.gOff)*Math.min(1,dt*14);inner.position.y=X.baseY-X.gOff;},
    kit(kd,num,name,V,gk){X._kd=kd;X._num=num;X._nm=name;X._V=V||X._V;X._gk=!!gk;X.refresh();},
    look(L,V){X._L=L;X._V=V||X._V;X.refresh();},
    refresh(){const V=X._V,L=X._L||{},kd=X._kd,gk=X._gk;if(!V)return;
      {const B=VXM.base||1,hh=(1+(L.ht|0)*0.04)*B,ww=1+(L.bw|0)*0.06;root.scale.set(hh*ww,hh,hh*ww);}   // 키 · 체격
      if(kd){const nm=L.nn===0?'':(X._nm||'');const t=VXM.shirtTex(kd,X._num==null?10:X._num,nm,V,!!L.cap&&!gk);
        if(t){M.shirt.map=t;M.shirt.color.setHex(0xffffff);}else M.shirt.color.setHex(kd.c);
        const ts=VXM.shortsTex(kd),tk=VXM.socksTex(kd);
        if(ts){M.shorts.map=ts;M.shorts.color.setHex(0xffffff);}else M.shorts.color.setHex(kd.s!=null?kd.s:0xf4f4f4);
        if(tk){M.socks.map=tk;M.socks.color.setHex(0xffffff);}else M.socks.color.setHex(kd.k!=null?kd.k:kd.c);}
      // 피부 (꾸밈이 있으면 그 선수만의 그림, 없으면 같이 쓰는 그림 + 피부색)
      const st=VXM.skinTex(L,kd,gk,V);
      if(st){M.skin.map=st;M.skin.color.setHex(0xffffff);}
      else{M.skin.map=D.T.skin||null;const sk=V.SKIN&&V.SKIN[(L.skin|0)%V.SKIN.length];if(sk!=null){const c=hexRGB(sk);M.skin.color.setRGB(Math.min(1.3,c[0]/REF_SKIN[0]),Math.min(1.3,c[1]/REF_SKIN[1]),Math.min(1.3,c[2]/REF_SKIN[2]));}}
      const hc=V.HAIRC&&V.HAIRC[(L.hairC|0)%V.HAIRC.length],ht=VXM.hairTex(L,V);
      if(ht){M.hair.map=ht;M.hair.color.setHex(0xffffff);}else{M.hair.map=D.T.hair||null;if(hc!=null)M.hair.color.setHex(hc);}
      for(const m of meshes)if(m.userData.part==='hair')m.visible=L.hair!=='bald'&&L.hair!=='buzz';
      if(band){const hb=L.hb&&L.hb!=='none'?L.hb:'';band.visible=!!hb&&L.hair==='short';if(hb)band.material.color.setHex(hb==='k'&&kd?kd.c:BANDC[hb]||0xf2f2f2);}
      const bt=VXM.bootTex(L,V);if(bt){M.boots.map=bt;M.boots.color.setHex(0xffffff);}else{M.boots.map=D.T.boots||null;const b=V.BOOTS&&V.BOOTS[(L.boots|0)%V.BOOTS.length];if(b!=null)M.boots.color.setHex(b);}
      // 장갑: 키퍼는 흰 장갑, 필드 선수는 '장갑' 꾸미기를 고르면 검은 장갑
      gloveOn.value=gk||L.gl?1:0;gloveU.value.setHex(gk?0xf2ead0:0x1b1b20);
      for(const k in M)M[k].needsUpdate=true;},
    arms(show){for(const b of [X.armL,X.armR])if(b)b.scale.setScalar(show?1:0.0001);},
};
  return X;
};
})();
