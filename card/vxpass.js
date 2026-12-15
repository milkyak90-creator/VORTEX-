/* ===== 시즌 패스 하나로 (온라인 + 팀 키우기) =====
   로그인하면 서버 패스(vx_pass_get)를 씀: 50레벨 · 레벨마다 온라인 보상 + 팀 키우기 보상 (무료/프리미엄)
   · 경험치: 온라인 경기(VXE.passAdd) → 서버 vx_pass_xp · 팀 키우기 활동은 서버가 직접 올림
   · 팀 키우기 보상은 받을 때 고른 구단으로 · 온라인 코인/꾸미기는 이 기기에 지급, 다이아는 서버 지갑
   로그인 안 했거나 서버가 안 되면 원래(이 기기 한 달 패스) 그대로 */
(function(){'use strict';
if(!window.VXE||window.__vxPassMerged)return;window.__vxPassMerged=1;
const E=window.VXE,O={pass:E.pass,passAdd:E.passAdd,passRw:E.passRw,passRwP:E.passRwP,passClaim:E.passClaim,passClaimP:E.passClaimP};
let ST=null,busy=null,lastT=0;
const net=()=>window.VXN||(window.parent&&window.parent!==window&&window.parent.VXN)||null;
async function rpc(fn,a){const N=net();if(!N||!N.ok||!N.ok())throw new Error('OFFLINE');const c=N.client();if(N.ready)await N.ready();const r=await c.rpc(fn,a||{});if(r.error)throw r.error;return r.data}
const rw=x=>{if(!x)return {c:0};if(x.it){const it=E.itemOf?E.itemOf(x.it):null;return {it:x.it,n:(it&&it.n)||'아이템'}}if(x.d)return {d:x.d|0};return {c:x.c|0}};
function setDia(d){if(typeof d!=='number')return;try{const w=JSON.parse(localStorage.getItem('vx_wallet')||'null')||{c:0,d:0};if(w.d===d)return;w.d=d;
  (localStorage.__vxRaw||((k,v)=>localStorage.setItem(k,v)))('vx_wallet',JSON.stringify(w));E.add(0,0)}catch(e){}}
function give(x){const r=rw(x);if(r.it){if(E.owns&&E.owns(r.it)){E.add(800,0);r.c=800;r.dup=1}else if(E.grant)E.grant(r.it)}else if(r.c)E.add(r.c,0);return r}
async function load(force){if(!force&&busy)return busy;busy=(async()=>{lastT=Date.now();try{const d=await rpc('vx_pass_get');ST=d&&d.season?d:null;lastT=Date.now();
   if(ST){try{const p=await rpc('vx_pass_pend_take');if(Array.isArray(p)&&p.length){p.forEach(give);try{window.toast&&toast('팀 키우기에서 받은 온라인 패스 보상 '+p.length+'개 지급')}catch(e){}}}catch(e){}}
  }catch(e){if(!ST)ST=null}busy=null;try{window.__vxPassRe&&window.__vxPassRe()}catch(e){}return ST})();return busy}
window.vxPassLoad=load;window.vxPassState=()=>ST;
const done=(a,l)=>(a||[]).includes(l);
function readyN(){if(!ST)return 0;let n=0;const cl=(ST.clubs||[]).length>0;for(let l=1;l<=ST.level;l++){if(!done(ST.vx_f,l))n++;if(ST.premium&&!done(ST.vx_p,l))n++;if(cl&&!done(ST.vf_f,l))n++;if(cl&&ST.premium&&!done(ST.vf_p,l))n++}return n}
/* VXE 덮어쓰기 (서버 패스가 있을 때만) */
E.pass=function(){const o=O.pass();if(!ST)return o;const per=ST.season.xp_per,mx=ST.season.levels,lv=ST.level;
  return Object.assign({},o,{s:ST.season.name,xp:ST.xp,lv,into:lv>=mx?per:ST.xp-lv*per,need:per,max:mx,cl:ST.vx_f||[],clp:ST.vx_p||[],pr:!!ST.premium,ready:readyN(),merged:1})};
E.passRw=l=>ST?rw((ST.rewards[l-1]||{}).xf):O.passRw(l);
E.passRwP=l=>ST?rw((ST.rewards[l-1]||{}).xp):O.passRwP(l);
let xq=0,xt=null;
E.passAdd=function(x){O.passAdd(x);x=Math.max(0,x|0);if(!x||!net())return;xq+=x;clearTimeout(xt);xt=setTimeout(async()=>{const n=xq;xq=0;try{const r=await rpc('vx_pass_xp',{p_n:n});if(ST&&r&&typeof r.xp==='number'){ST.xp=r.xp;ST.level=Math.min(ST.season.levels,Math.floor(r.xp/ST.season.xp_per))}}catch(e){}},400)};
/* 받기 (비동기) · tr: xf/xp 온라인 · f/p 팀 키우기 · all/vx/vf */
async function claim(lv,tr,club){const r=await rpc('vx_pass_claim',{p_lv:lv|0,p_tr:tr,p_club:club||null});
  const out={c:0,d:r.dia_added|0,its:[],team:0};(r.got||[]).forEach(g=>{if(g.tr==='xf'||g.tr==='xp'){if(g.r&&g.r.d)return;const x=give(g.r);if(x.it&&!x.dup)out.its.push(x.n);else out.c+=x.c|0}else out.team++});
  setDia(r.dia);if(r.status)ST=r.status;return out}
E.passClaimAsync=claim;
/* 받을 구단 고르기 (구단이 2개 이상일 때) */
function pickClub(cb){const C=(ST&&ST.clubs)||[];if(!C.length){cb(null);return}if(C.length===1){cb(C[0].id);return}
  let o=document.getElementById('psClub');if(o)o.remove();o=document.createElement('div');o.id='psClub';
  o.style.cssText='position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:#000a';
  o.innerHTML='<div style="background:#12203f;border:2px solid #ffd23a;border-radius:14px;padding:16px 18px;min-width:300px;max-width:90%;color:#fff;font:700 15px Noto Sans KR,system-ui"><b style="font-size:18px;color:#ffd23a">팀 키우기 보상 받을 구단</b><div style="font-size:12px;color:#9db3de;margin:4px 0 10px">훈련권 · 영입팩 · 경기장 꾸미기가 이 구단으로 들어감</div>'
   +C.map(c=>'<button data-c="'+c.id+'" style="display:block;width:100%;margin:6px 0;padding:11px 12px;border:0;border-radius:10px;background:#24345c;color:#fff;font:800 15px inherit;text-align:left;cursor:pointer">'+String(c.server_name||'').replace(/[<>&"]/g,'')+' · '+String(c.name||'').replace(/[<>&"]/g,'')+'</button>').join('')
   +'<button data-c="" style="display:block;width:100%;margin-top:8px;padding:9px;border:0;border-radius:10px;background:transparent;color:#9db3de;font:700 14px inherit;cursor:pointer">취소</button></div>';
  o.onclick=e=>{const b=e.target.closest('[data-c]');if(!b&&e.target!==o)return;o.remove();if(b&&b.dataset.c)cb(b.dataset.c)};document.body.appendChild(o)}
window.vxPassPickClub=pickClub;
/* ---- 로비 패스 화면 (index.html 에서만) ---- */
{
  let H=null;
  const st=document.createElement('style');st.textContent='#psR .pslist{gap:8px;padding:4px 2px 8px}#psR .pscol.m4 .psc .rw{max-height:38px!important}#psR .pa{display:flex;align-items:center;gap:4px;max-width:104px}#psR .pa .pt{font-size:10.5px;line-height:1.15;text-align:left;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}#psR .pa .vpi,#psR .pa .vpia{flex:none}#psR .pspn{margin:2px 0 6px;padding:6px 10px;border-radius:9px;background:linear-gradient(90deg,#3a2a08,#1a2a3a);color:#ffe7a3;font:700 12.5px Noto Sans KR,system-ui}#psR .pspn b{color:#fff}#psR .psk{flex-wrap:wrap}#psR .pscol.m4{gap:4px}#psR .pscol.m4 .psc{height:70px;width:112px;padding:4px 5px;justify-content:space-between}#psR .pscol.m4 .psc:first-child{height:88px}#psR .pscol.m4 .psc .lv{font-size:15px;line-height:1}#psR .pscol.m4 .psc .rw{font-size:12px;line-height:1.15;display:flex;align-items:center;justify-content:center;gap:4px;max-height:30px;overflow:hidden}#psR .pscol.m4 .psc .rw svg.vxi{width:22px!important;height:22px!important;margin:0!important;flex:none}#psR .pscol.m4 .psc button{height:22px;font-size:11.5px;border-radius:7px}#psR .pscol.m4 .psc.pp{height:70px}#psR .pscol.m4 .psc.tm{background:linear-gradient(160deg,#1d3a2a,#10241a);box-shadow:inset 0 0 0 2px #3fe0b8aa}#psR .pscol.m4 .psc.tm.pp{background:linear-gradient(160deg,#3a3010,#211a08);box-shadow:inset 0 0 0 2px #ffd23aaa}#psR .pscol.m4 .psc.rdy{box-shadow:inset 0 0 0 3px #ffd23a,0 0 12px rgba(255,200,60,.5)}#psR .psk{display:flex;gap:10px;flex-wrap:wrap;font:700 12px Noto Sans KR;color:#9db3de;margin:0 0 4px}#psR .psk i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}#psR>p{margin:2px 0 0}';
  if(document.head)document.head.appendChild(st);
  const IT={stat1:'능력치 훈련권',pot1:'잠재력 +1권',es1:'일반 강화석',es2:'고급 강화석',es3:'최고급 강화석',fit:'팀 체력 드링크',cond:'팀 컨디션 드링크',fit1:'체력 드링크',cond1:'컨디션 드링크'};
  const tx=r=>{if(!r)return '';switch(r.t){case 'coin':return '구단 자금 '+Number(r.n).toLocaleString();case 'gems':return r.n+' 다이아';case 'item':return (IT[r.k]||'아이템')+' ×'+r.n;default:return String(r.nm||'보상').replace(/\s*\(.*?\)/g,'')}};
  const tic=r=>{const IC=H.IC;return r&&r.t==='gems'?IC('gem'):r&&r.t==='coin'?IC('coin'):IC('gift')};
  window.vxPassRender=function(hh){H=hh;if(!ST){if(net()&&Date.now()-lastT>20000)load();return false}
    const {q,IC,esc,fmt,rwHTML,walHTML,renderWal,toast}=H,renderPass=H.rerender;
    q('psWal').innerHTML=walHTML();const PS=E.pass(),hasC=(ST.clubs||[]).length>0,pr=!!ST.premium,end=new Date(ST.season.ends_at),dl=Math.max(0,Math.ceil((end-Date.now())/864e5));
    q('psL').innerHTML='<div style="font-size:15px;color:#9db3de;font-weight:700">'+esc(ST.season.name)+' · '+dl+'일 남음</div><div class="big">Lv '+PS.lv+'</div>'
     +'<div class="lvbar" style="height:16px"><u style="width:'+Math.round(PS.into/PS.need*100)+'%;background:linear-gradient(90deg,#ffd23a,#ff8a2e)"></u></div><div style="font:700 16px Oswald,Noto Sans KR">'+(PS.lv>=PS.max?'최고 레벨!':fmt(PS.into)+' / '+fmt(PS.need)+' XP')+'</div>'
     +'<div class="kv2" style="margin-top:12px"><span>온라인 경기 승리</span><span>+360 XP</span></div><div class="kv2"><span>무승부 · 패배</span><span>+240 · +180 XP</span></div><div class="kv2"><span>온라인 하루 최대</span><span>'+fmt(ST.today_xp|0)+' / 9,000</span></div>'
     +'<button class="cbtn" id="psAll"'+(PS.ready?'':' disabled style="opacity:.5"')+'>'+(PS.ready?'받을 보상 '+PS.ready+'개 모두 받기':'레벨을 올리면 보상 지급')+'</button>';
    let h='<div style="display:flex;align-items:center;gap:10px;margin-bottom:4px"><b style="font-size:16px">시즌 패스</b>'+(pr?'<span class="prm on">프리미엄 열림'+(ST.plus?' · 프리미엄+':'')+'</span>':'<button class="prm" id="psPrem">프리미엄 열기 · ₩'+VXE.PASS_KRW+'</button>')+'</div>'
     +'<div class="pspn">프리미엄 하나 사면 <b>온라인 + 팀 키우기</b> 프리미엄 보상 둘 다 열림 · 경험치도 하나로 같이 오름</div><div class="psk"><span><i style="background:#4f8dff"></i>온라인 무료</span><span><i style="background:#ffb02e"></i>온라인 프리미엄</span><span><i style="background:#3fe0b8"></i>팀 키우기 무료</span><span><i style="background:#ffd23a"></i>팀 키우기 프리미엄</span></div><div class="pslist" id="psList">';
    for(let l=1;l<=PS.max;l++){const R=ST.rewards[l-1]||{},reach=l<=PS.lv;
      const c4=(cls,html,key,tr,got,ok,lockTxt)=>'<div class="psc '+cls+' '+(got?'got':ok?'rdy':'lock')+'">'+(key?'<span class="lv">Lv '+l+'</span>':'')+'<span class="rw">'+html+'</span><button data-mt="'+tr+'" data-ml="'+l+'"'+(ok?'':' disabled')+'>'+(got?'받음':ok?'받기':lockTxt)+'</button></div>';
      const gf=done(ST.vx_f,l),gp=done(ST.vx_p,l),tf=done(ST.vf_f,l),tp=done(ST.vf_p,l);
      const tH=r=>{const a=window.vxTeamArt?vxTeamArt(r,34):'';return '<span class="pa">'+(a||tic(r))+'<span class="pt">'+esc(tx(r))+'</span></span>'};const oH=r=>{const a=r&&r.it&&window.vxOnlineArt?vxOnlineArt(r.it,34):'';return a?'<span class="pa">'+a+'<span class="pt">'+esc(r.n)+'</span></span>':rwHTML(r)};
      h+='<div class="pscol m4">'+c4('',oH(E.passRw(l)),1,'xf',gf,reach&&!gf,'잠김')+c4('pp',oH(E.passRwP(l)),0,'xp',gp,reach&&pr&&!gp,pr?'잠김':'프리미엄')
        +c4('tm',tH(R.f),0,'f',tf,reach&&hasC&&!tf,hasC?'잠김':'구단 필요')+c4('tm pp',tH(R.p),0,'p',tp,reach&&hasC&&pr&&!tp,!hasC?'구단 필요':pr?'잠김':'프리미엄')
        +'</div>'}
    q('psR').innerHTML=h+'</div><p style="color:#9db3de;font-size:13px">시즌이 바뀌면 패스 레벨 초기화 · 선수 레벨은 유지</p>';
    const fin=(o,lab)=>{VXE.sfx('reward');setTimeout(()=>VXE.sfx('coin',0.7),250);toast(lab+(o.c?' · 🪙 '+fmt(o.c):'')+(o.d?' · 💎 '+o.d:'')+(o.its.length?' · '+o.its.join(', '):'')+(o.team?' · 팀 키우기 보상 '+o.team+'개':''),3000);renderPass();renderWal()};
    const err=e=>{const m=String(e&&e.message||e);VXE.sfx('error');toast(/NOTHING/.test(m)?'받을 보상이 없음':/NEED_CLUB/.test(m)?'팀 키우기에서 구단을 먼저 만들어야 함':/OFFLINE|LOGIN/.test(m)?'로그인 후 받을 수 있음':'잠시 후 다시 시도')};
    let lock=false;const go=async(lv,tr,club,lab)=>{if(lock)return;lock=true;try{fin(await claim(lv,tr,club),lab)}catch(e){err(e)}lock=false};
    q('psR').querySelectorAll('[data-mt]').forEach(b=>b.onclick=()=>{const l=+b.dataset.ml,t=b.dataset.mt,lab='Lv '+l+' 보상 받음';if(t==='f'||t==='p')pickClub(c=>{if(c)go(l,t,c,lab)});else go(l,t,null,lab)});
    const all=q('psAll');if(all&&PS.ready)all.onclick=()=>{const teamLeft=hasC&&ST.rewards.some(r=>r.lv<=ST.level&&(!done(ST.vf_f,r.lv)||(pr&&!done(ST.vf_p,r.lv))));
      if(teamLeft)pickClub(c=>{if(c)go(0,'all',c,'보상 모두 받음')});else go(0,'vx',null,'보상 모두 받음')};
    if(q('psPrem'))q('psPrem').onclick=()=>{if(window.vxBuyPass)vxBuyPass(false);else toast('패스 결제는 앱에서 가능')};
    const cur=q('psList').children[Math.max(0,Math.min(PS.max-1,PS.lv-2))];if(cur)q('psList').scrollLeft=cur.offsetLeft-20;
    if(window.VXI)VXI.fix(q('passV'));return true};
  window.__vxPassRe=()=>{try{const v=document.getElementById('passV');if(H&&v&&getComputedStyle(v).display!=='none'){const L=document.getElementById('psList'),sl=L?L.scrollLeft:null,R=document.getElementById('psR'),st=R?R.scrollTop:0;H.rerender();const L2=document.getElementById('psList');if(L2&&sl!==null)L2.scrollLeft=sl;if(R)R.scrollTop=st;}}catch(e){}};   // 다시 그려도 보던 위치 유지
}
/* 로그인되면 불러오기 · 앱으로 돌아올 때 새로 고침 */
let tries=0;(function wait(){const N=net();if(N&&N.ok&&N.ok()){load();return}if(++tries<40)setTimeout(wait,1500)})();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ST&&Date.now()-lastT>30000)load(true)});
})();
