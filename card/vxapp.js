/* ===== VORTEX + VELVET FC 통합 앱 연결 (로비 index.html · 게임 game.html 에서 vxnet.js 다음에 불러옴) =====
   1) 다이아 = 서버 지갑 하나 (VELVET 구단 다이아와 같은 값) · 기기 저장(vx_wallet.d)은 화면 표시용 사본
   2) 앱 안 구글 로그인 = 안드로이드 기본 로그인 창 (웹 로그인 화면이 앱에서 막히는 문제 해결)
   3) 다이아 충전 = 구글 플레이 결제 → 서버 영수증 확인(verify-purchase) → 지갑에 지급
   4) VELVET FC 구단 상점 바로가기 */
(function(){
'use strict';
const APP=!!(window.VelvetNative&&window.VelvetNative.isApp);
/* 온라인(VORTEX) 화면은 항상 가로: 처음 열 때 · 뒤로 가기로 돌아올 때(bfcache) · 앱으로 돌아올 때 · 2초마다 확인 */
(function(){function land(){try{if(window.VelvetNative&&VelvetNative.setOrientation&&window.top===window)VelvetNative.setOrientation('land')}catch(e){}}window.vxLand=land;land();
 addEventListener('pageshow',land);addEventListener('focus',land);document.addEventListener('visibilitychange',function(){if(!document.hidden)land()});
 setInterval(function(){if(!document.hidden&&(innerHeight>innerWidth))land()},2000)})();
const W='vx_wallet';
const rd=()=>{try{return JSON.parse(localStorage.getItem(W)||'null')||{c:0,d:0}}catch(e){return {c:0,d:0}}};
const wr=v=>{try{localStorage.__vxRaw?localStorage.__vxRaw(W,JSON.stringify(v)):localStorage.setItem(W,JSON.stringify(v))}catch(e){}};
const toast=(m,ms)=>{try{if(window.toast)return window.toast(m,ms||2500)}catch(e){}};
let on=false,busy=Promise.resolve();
function net(){return window.VXN||(window.parent&&window.parent!==window&&window.parent.VXN)||null}
function notify(){try{if(window.VXE&&VXE.add)VXE.add(0,0)}catch(e){}try{if(window.renderWal)renderWal()}catch(e){}}
function setD(d){const w=rd();if(w.d===d)return;w.d=d;wr(w);notify()}

/* ---- 1) 다이아 동기화: 기기에서 다이아가 바뀌면 그 차이만 서버로 ---- */
const raw=Storage.prototype.setItem;
localStorage.__vxRaw=(k,v)=>raw.call(localStorage,k,v);
Storage.prototype.setItem=function(k,v){
  if(this===localStorage&&k===W&&on){
    let a=0,b=0;try{a=(JSON.parse(localStorage.getItem(W)||'{}').d|0);b=(JSON.parse(v).d|0)}catch(e){}
    raw.call(this,k,v);
    const dd=b-a;if(dd!==0)push(dd);
    return}
  return raw.call(this,k,v)};
function push(dd){busy=busy.then(async()=>{const N=net();if(!N)return;
  try{const r=dd<0?await rpc('vx_dia_spend',{p_n:-dd,p_reason:'vortex'}):await rpc('vx_dia_reward',{p_n:dd,p_reason:'vortex'});
    if(r&&typeof r.dia==='number')setD(r.dia);
    if(r&&r.ok===false&&r.error==='NOT_ENOUGH_GEMS')toast('다이아가 부족합니다');
    if(r&&r.capped)toast('오늘 받을 수 있는 무료 다이아를 다 받았습니다')}
  catch(e){}})}
async function rpc(fn,args){const N=net();const c=N.client();await N.ready();const r=await c.rpc(fn,args||{});if(r.error)throw r.error;return r.data}
async function start(){const N=net();if(!N||!N.ok())return;
  try{await N.ready();let r=await rpc('vx_wallet_get');
    if(!r.imported){const loc=rd().d|0;r=await rpc('vx_wallet_import',{p_d:loc})}
    on=true;setD(r.dia|0)}catch(e){on=false}
  passSync();titleSync()}
/* 시즌 패스 하나로: 계정에 패스가 있으면 이번 달 VORTEX 패스 프리미엄도 열기 */
async function passSync(){try{const r=await rpc('vx_pass_status');if(!r||!r.premium)return;
  let P=null;try{P=JSON.parse(localStorage.getItem('vx_pass')||'null')}catch(e){}
  try{if(window.VXE&&VXE.pass)VXE.pass()}catch(e){}   // 이번 달 패스 자리 만들기
  try{P=JSON.parse(localStorage.getItem('vx_pass')||'null')}catch(e){}
  if(P&&!P.pr){P.pr=1;localStorage.__vxRaw('vx_pass',JSON.stringify(P));notify();try{if(window.renderPass)renderPass()}catch(e){}}}catch(e){}}
window.vxPassSync=passSync;
/* 칭호 같이 쓰기: VORTEX 칭호 목록 올리기 + VELVET 칭호를 VORTEX 칭호 목록에 넣기 */
async function titleSync(){if(!window.VXE)return;try{
  const up=[];try{const e=VXE.titlesEarned();for(let i=1;i<e.length;i++)if(e[i])up.push({id:String(i),name:VXE.TITLES[i],g:VXE.ttG(i),d:VXE.TCOND[i]||''})}catch(e){}
  try{for(const x of VXE.stList())if(!/^vf:/.test(x.id))up.push({id:x.id,name:x.n,g:x.g|0,d:x.d||''})}catch(e){}
  await rpc('vx_title_put',{p_list:up});
  const vf=await rpc('vx_titles_velvet')||[];const G={n:1,c:1,r:2,e:3,l:5,m:6};
  let d=null;try{d=JSON.parse(localStorage.getItem('vx_stt')||'null')}catch(e){}d=d&&typeof d==='object'?d:{};if(!Array.isArray(d.got))d.got=[];if(!d.chk)d.chk={};
  const keep=d.got.filter(g=>g.k!=='vf');for(const t of vf)keep.push({id:'vf:'+t.id,k:'vf',nm:t.name,g:G[t.r]||2,d:t.d||'',s:''});
  if(JSON.stringify(keep)!==JSON.stringify(d.got)){d.got=keep;localStorage.__vxRaw('vx_stt',JSON.stringify(d));notify()}}catch(e){}}
window.vxTitleSync=titleSync;
window.vxBuyPass=(plus)=>{window.vxBuyDia(plus?'pass_plus':'pass_premium')};
window.vxWalletSync=start;

/* ---- 2) 앱 안 구글 로그인 ---- */
const pend={};
const prevRes=window.vfcNativeResult;
window.vfcNativeResult=function(s){let j;try{j=typeof s==='string'?JSON.parse(s):s}catch(e){return}
  if(j&&pend[j.reqId]){pend[j.reqId](j);delete pend[j.reqId];return}
  if(prevRes)try{prevRes(s)}catch(e){}};
window.vxNativeGoogle=()=>new Promise(res=>{const id='vx'+Date.now()+Math.random().toString(36).slice(2,6);pend[id]=res;
  try{VelvetNative.googleSignIn(id)}catch(e){delete pend[id];res({ok:false,message:'구글 로그인을 시작하지 못했습니다'})}});
window.vxAppGoogle=async()=>{const N=net();const g=await vxNativeGoogle();if(!g.ok)throw new Error(g.error==='CANCEL'?'로그인을 취소했습니다':(g.message||'구글 로그인 실패'));
  const r=await N.client().auth.signInWithIdToken({provider:'google',token:g.idToken,nonce:g.nonce});if(r.error)throw r.error;
  await N.refresh();await start();return r.data.user};
window.vxIsApp=()=>APP;

/* ---- 3) 다이아 충전 (구글 플레이) ---- */
window.vxBuyDia=sku=>{
  if(!(window.VFCBilling&&VFCBilling.buy)){toast(/^pass/.test(sku)?'패스 결제는 플레이스토어 앱에서 가능합니다':'다이아 충전은 플레이스토어 앱에서 가능합니다');return}
  try{if(VFCBilling.payReady&&!VFCBilling.payReady()){toast('결제 준비 중입니다 · 잠시 후 다시 눌러 주세요');return}VFCBilling.buy(sku)}catch(e){toast('결제를 시작하지 못했습니다')}};
const prevIap=window.vfcIapDone;
window.vfcIapDone=async function(p){let o=p;try{if(typeof p==='string')o=JSON.parse(p)}catch(e){}
  if(!/velvet\.html/.test(location.pathname)&&o&&o.sku){
    try{const N=net();const c=N.client();await N.ready();const s=(await c.auth.getSession()).data.session;
      const r=await fetch(window.VX_SUPA.url+'/functions/v1/verify-purchase',{method:'POST',headers:{'Content-Type':'application/json',apikey:window.VX_SUPA.key,Authorization:'Bearer '+s.access_token},body:JSON.stringify({sku:o.sku,orderId:o.orderId,token:o.token})});
      const j=await r.json().catch(()=>({}));
      if(j&&j.ok){await start();toast(j.dup?'이미 지급된 결제입니다':j.pass?'👑 시즌 패스가 열렸습니다 · VORTEX · 구단 키우기 둘 다':'💎 다이아 '+(j.added||'')+'개 충전 완료',3000);try{VXE.sfx('reward')}catch(e){}}
      else toast('결제 확인에 실패했습니다 · 앱을 다시 켜면 다시 확인합니다',3500)}
    catch(e){toast('결제 확인 중 오류 · 앱을 다시 켜면 다시 확인합니다',3500)}
    return}
  if(prevIap)return prevIap(p)};

/* ---- 4) VELVET FC 구단 상점 ---- */
window.vxOpenVelvet=hash=>{location.href='velvet.html'+(hash?'#'+hash:'')};

/* 다이아 팩 = 서버 상품(구글 플레이 상품 ID) 과 같게 */
function packs(){try{if(window.VXE)VXE.DIA_PACKS=[
  {d:100,b:0,w:'1,200',sku:'gems_100'},
  {d:500,b:50,w:'5,900',sku:'gems_550',best:1},
  {d:1000,b:200,w:'11,000',sku:'gems_1200'},
  {d:2000,b:500,w:'22,000',sku:'gems_2500'},
  {d:5000,b:1500,w:'55,000',sku:'gems_6500'}]}catch(e){}}
packs();
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{packs();setTimeout(start,1200)});else{setTimeout(start,1200)}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&on)start()});
})();
