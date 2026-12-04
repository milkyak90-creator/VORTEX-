/* VORTEX 경제·성장 공용 모듈 (로비 index.html 과 게임 game.html 이 같이 씀)
   코인·다이아 지갑, 상점 잠금 아이템, 일일 미션, 출석 보상, 랭킹전 티어·시즌, 온라인 칭호, 세리머니
   저장 위치: localStorage (vx_wallet, vx_own, vx_daily, vx_att, vx_rank, vx_celeb, vx_title)
   ※ 지금은 기기 안에 저장 → 출시 전에 결제·랭킹 점수는 서버(Firebase Functions)에서 확인하도록 바꿔야 함 */
(function(){
'use strict';
const J=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(e){return null;}};
const S=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const season=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
const dayNum=s=>Math.floor(Date.parse(s+'T00:00:00')/86400000);
const listeners=[];function changed(){for(const f of listeners)try{f();}catch(e){}}

/* ---------- 지갑 ---------- */
function wallet(){const w=J('vx_wallet');return {c:Math.max(0,(w&&w.c)|0),d:Math.max(0,(w&&w.d)|0)};}
function add(c,d){const w=wallet();w.c=Math.max(0,w.c+(c|0));w.d=Math.max(0,w.d+(d|0));S('vx_wallet',w);changed();return w;}

/* ---------- 상점 아이템 (key = 꾸미기 값 'k:v', 세리머니 'cel:n') ---------- */
const ITEMS=[
  {k:'p:chevron',n:'유니폼 무늬 · V자',g:'유니폼',c:300},
  {k:'p:grad',n:'유니폼 무늬 · 그라데이션',g:'유니폼',c:300},
  {k:'p:sash',n:'유니폼 무늬 · 대각 띠',g:'유니폼',c:250},
  {k:'nf:2',n:'번호 글꼴 · 기울임',g:'유니폼',c:150},
  {k:'gl:1',n:'검정 장갑',g:'소품',c:200},
  {k:'cap:1',n:'주장 완장',g:'소품',c:400},
  {k:'fp:stripe',n:'응원 페인팅',g:'소품',c:250},
  {k:'S:ball:gold',n:'골드 공',g:'경기장',c:600},
  {k:'S:ball:neon',n:'네온 공',g:'경기장',c:500},
  {k:'S:seats:gold',n:'금색 관중석',g:'경기장',c:500},
  {k:'S:pat:circle',n:'잔디 무늬 · 원형',g:'경기장',c:350},
  {k:'S:pat:diag',n:'잔디 무늬 · 대각선',g:'경기장',c:350},
  {k:'cel:3',n:'세리머니 · 비행기',g:'세리머니',c:800},
  {k:'cel:4',n:'세리머니 · 댄스',g:'세리머니',c:1200}];
const PRICE={};for(const it of ITEMS)PRICE[it.k]=it.c;
function ownList(){const o=J('vx_own');return Array.isArray(o)?o.filter(x=>typeof x==='string'):[];}
function owns(k){return !(k in PRICE)||ownList().includes(k);}
function buy(k){if(owns(k))return 'own';const p=PRICE[k],w=wallet();if(w.c<p)return 'poor';
  w.c-=p;S('vx_wallet',w);const o=ownList();o.push(k);S('vx_own',o);changed();return 'ok';}
// 예전엔 무료였던 아이템을 이미 쓰고 있었으면 그냥 가진 걸로 (처음 한 번)
(function migrate(){if(J('vx_own'))return;const o=[];const L=J('vx_look')||{},St=J('vx_stadium')||{};
  for(const it of ITEMS){const p=it.k.split(':');
    if(p[0]==='S'){if(String(St[p[1]])===p[2])o.push(it.k);}else if(p[0]!=='cel'&&String(L[p[0]])===p[1])o.push(it.k);}
  S('vx_own',o);})();

/* ---------- 세리머니 ---------- */
const CELEBS=['슬라이딩','시우','백플립','비행기','댄스'];
function celebOwned(){return CELEBS.map((_,i)=>owns('cel:'+i));}
function celebSel(v){if(v!==undefined){v=v|0;if(v>=0&&v<CELEBS.length&&owns('cel:'+v)){S('vx_celeb',{sel:v});changed();}}
  const c=J('vx_celeb');const s=c&&typeof c.sel==='number'?c.sel:0;return owns('cel:'+s)?s:0;}

/* ---------- 일일 미션 ---------- */
const MPOOL=[
  {id:'play',t:'경기 3번 하기',g:3,r:60},{id:'win',t:'경기 2번 이기기',g:2,r:80},{id:'goal',t:'골 3개 넣기',g:3,r:70},
  {id:'assist',t:'도움 2개 하기',g:2,r:70},{id:'online',t:'온라인 경기 2번 하기',g:2,r:100},{id:'mvp',t:'MVP 1번 받기',g:1,r:90},
  {id:'rank',t:'랭킹전 1번 하기',g:1,r:100}];
function daily(){
  const d=today();let D=J('vx_daily');
  if(!D||D.day!==d||!Array.isArray(D.m)){
    let seed=dayNum(d)*9301+49297;const rnd=()=>{seed=(seed*9301+49297)%233280;return seed/233280;};
    const pool=MPOOL.slice(),m=[];while(m.length<3){const i=Math.floor(rnd()*pool.length);m.push({id:pool[i].id,p:0,cl:0});pool.splice(i,1);}
    D={day:d,m};S('vx_daily',D);}
  return D.m.map(x=>{const def=MPOOL.find(q=>q.id===x.id)||MPOOL[0];return {id:x.id,t:def.t,g:def.g,r:def.r,p:Math.min(def.g,x.p|0),cl:!!x.cl};});
}
function missionProgress(st){   // st: {play,win,goal,assist,online,mvp,rank} 이번 경기에서 늘어난 값
  daily();const D=J('vx_daily');let any=false;
  for(const x of D.m){const v=st[x.id]|0;if(v>0&&!x.cl){x.p=(x.p|0)+v;any=true;}}
  if(any){S('vx_daily',D);changed();}
}
function claimMission(i){const m=daily()[i];if(!m||m.cl||m.p<m.g)return 0;const D=J('vx_daily');D.m[i].cl=1;S('vx_daily',D);add(m.r,0);return m.r;}

/* ---------- 출석 (7일 주기) ---------- */
const ATT=[{c:50},{c:70},{c:90},{c:120},{c:150},{c:200},{c:300,d:5}];
function att(){const a=J('vx_att')||{last:'',n:0};const t=today();
  const gap=a.last?dayNum(t)-dayNum(a.last):99;
  const n=gap===0?a.n:(gap===1?a.n%7:0);   // 하루라도 빠지면 1일차부터
  return {can:gap!==0,n,done:gap===0?a.n:n,rewards:ATT};}   // n: 오늘 받을 칸(0~6) · done: 이번 주기에 받은 칸 수
function claimAtt(){const s=att();if(!s.can)return null;const r=ATT[s.n%7];S('vx_att',{last:today(),n:s.n%7+1});add(r.c||0,r.d||0);return r;}

/* ---------- 랭킹전 ---------- */
const TIERS=[{n:'브론즈',p:0,c:'#c98a5a'},{n:'실버',p:200,c:'#c9d3e0'},{n:'골드',p:500,c:'#ffd23a'},{n:'플래티넘',p:900,c:'#5fe0d0'},{n:'다이아',p:1400,c:'#7fb4ff'},{n:'챌린저',p:2000,c:'#ff6fa8'}];
const tierOf=pt=>{let t=0;for(let i=0;i<TIERS.length;i++)if(pt>=TIERS[i].p)t=i;return t;};
function rank(){
  let R=J('vx_rank');const s=season();
  if(!R||typeof R!=='object')R={s,pt:0,best:0,n:0,w:0,hist:[],tro:[0,0,0,0,0,0]};
  if(!Array.isArray(R.tro))R.tro=[0,0,0,0,0,0];if(!Array.isArray(R.hist))R.hist=[];
  if(R.s!==s){   // 시즌이 바뀜: 지난 시즌 최고 티어 트로피 (5경기 이상) + 점수 절반으로
    if((R.n|0)>=5){R.tro[R.best|0]=(R.tro[R.best|0]|0)+1;R.hist.unshift({s:R.s,t:R.best|0,pt:R.pt|0});R.hist=R.hist.slice(0,24);}
    R.s=s;R.pt=Math.floor((R.pt|0)*0.5);R.best=tierOf(R.pt);R.n=0;R.w=0;S('vx_rank',R);changed();}
  R.tier=tierOf(R.pt|0);return R;}
function rankRecord(res,o){   // res 'w'|'d'|'l', o {mvp, aiOnly}
  const R=rank();let d=res==='w'?30:res==='d'?8:-20;if(o&&o.mvp)d+=5;if(o&&o.aiOnly)d=Math.round(d*0.5);
  R.pt=Math.max(0,(R.pt|0)+d);R.n=(R.n|0)+1;if(res==='w')R.w=(R.w|0)+1;R.best=Math.max(R.best|0,tierOf(R.pt));delete R.tier;S('vx_rank',R);changed();
  return {d,pt:R.pt,tier:tierOf(R.pt)};}
function seasonTrophies(){return rank().tro.reduce((a,b)=>a+(b|0),0);}

/* ---------- 온라인 칭호 ---------- */
const TITLES=['','온라인 루키','온라인 단골','온라인 골잡이','연승 머신','온라인 MVP','온라인 레전드'];
const TCOND=['','온라인 첫 승리','온라인 50경기','온라인 50골','온라인 5연승','온라인 MVP 20번','온라인 100승'];
function titlesEarned(c){c=c||J('vx_career')||{};return [false,(c.ow|0)>=1,(c.on|0)>=50,(c.og|0)>=50,(c.obst|0)>=5,(c.omvp|0)>=20,(c.ow|0)>=100];}
function titleBest(c){const e=titlesEarned(c);for(let i=e.length-1;i>0;i--)if(e[i])return i;return 0;}
function titleSel(v){   // -1 = 자동(가장 높은 것) · 0 = 안 달기 · 1~ = 고른 칭호
  if(v!==undefined){S('vx_title',{sel:v|0});changed();}
  const t=J('vx_title');return t&&typeof t.sel==='number'?t.sel:-1;}
function honor(){   // 라인업 카드용: 트로피(온라인 MVP + 시즌 트로피) · 칭호 · 랭킹 티어
  const c=J('vx_career')||{},e=titlesEarned(c),sel=titleSel();
  const tt=sel===-1?titleBest(c):(sel>0&&e[sel]?sel:0);
  const R=rank();return {tr:Math.min(999,(c.omvp|0)+seasonTrophies()),tt,rk:R.n>0||R.pt>0?R.tier:-1};}

/* ---------- 경기 보상 ---------- */
function matchReward(st){   // st {res, g, a, mvp, online, ranked}
  let c=st.res==='w'?50:st.res==='d'?25:15;c+=Math.min(5,st.g|0)*5+Math.min(5,st.a|0)*3+(st.mvp?20:0);
  if(st.online)c=Math.round(c*1.2);if(st.ranked)c=Math.round(c*1.5);
  add(c,0);
  missionProgress({play:1,win:st.res==='w'?1:0,goal:st.g|0,assist:st.a|0,online:st.online?1:0,mvp:st.mvp?1:0,rank:st.ranked?1:0});
  return c;}
function badge(){   // 로비 빨간 점: 받을 보상이 있는지
  const a=att().can,m=daily().some(x=>!x.cl&&x.p>=x.g);return a||m;}

window.VXE={wallet,add,ITEMS,PRICE,owns,buy,CELEBS,celebOwned,celebSel,daily,missionProgress,claimMission,
  ATT,att,claimAtt,TIERS,tierOf,rank,rankRecord,seasonTrophies,TITLES,TCOND,titlesEarned,titleBest,titleSel,honor,
  matchReward,badge,onChange:f=>listeners.push(f),KEYS:['vx_wallet','vx_own','vx_daily','vx_att','vx_rank','vx_celeb','vx_title']};
})();
