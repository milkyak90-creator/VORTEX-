/* ===== VORTEX 온라인 서버 (Supabase) =====
   로비(index.html)에서 불러오고, 게임(game.html)은 parent.VXN 으로 같이 씀
   ★ Supabase 대시보드 > Project Settings > API 에서 복사한 값 2개를 아래에 넣으세요 */
window.VX_SUPA={url:'https://sxdpwconuqanyjwpgcbg.supabase.co',key:'sb_publishable_lpRjf-qvDSe8XhfnZrqHeA_M1g9aR6m'};
(function(){
'use strict';
const CFG=()=>window.VX_SUPA||{};
let sb=null,initErr='',userP=null;
function client(){
  if(sb)return sb;
  const c=CFG();
  if(!c.url||!c.key){initErr='cfg';return null;}
  if(!window.supabase||!window.supabase.createClient){initErr='lib';return null;}
  try{sb=window.supabase.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'vx_sb_auth'},realtime:{params:{eventsPerSecond:20}}});}
  catch(e){initErr='init';console.error('Supabase 초기화 실패',e);return null;}
  return sb;}
const to=(p,ms,code)=>Promise.race([p,new Promise((_,j)=>setTimeout(()=>j({code:code||'timeout'}),ms))]);
// 로그인: 저장된 세션이 있으면 그대로, 없으면 익명 계정으로
function ready(){
  if(userP)return userP;
  userP=(async()=>{const c=client();if(!c)throw {code:initErr||'cfg'};
    const s=await to(c.auth.getSession(),9000);let u=s&&s.data&&s.data.session&&s.data.session.user;
    if(!u){const r=await to(c.auth.signInAnonymously(),9000);if(r.error)throw {code:r.error.code||'anon',msg:r.error.message};u=r.data.user;}
    return u;})();
  userP.catch(()=>{userP=null;});
  return userP;}
function err(e){return e&&(e.code||e.message)||'error';}
async function rpc(fn,args){const c=client();await ready();const r=await to(c.rpc(fn,args||{}),12000);if(r.error)throw {code:r.error.code||'rpc',msg:r.error.message};return r.data;}
async function sel(q){const r=await to(q,12000);if(r.error)throw {code:r.error.code||'select',msg:r.error.message};return r;}

const VXN={
  ok:()=>!!client(),
  ready:async()=>{const u=await ready();VXN._uid=u.id;VXN._u=u;return u;},
  uid:()=>VXN._uid||null,
  user:()=>VXN._u||null,
  refresh:async()=>{userP=null;VXN._u=null;VXN._uid=null;return VXN.ready();},
  isAnon:()=>!VXN._u||!!VXN._u.is_anonymous,
  client,
  // ---------- 경쟁전 순위표 (board = 시즌_시점, 예: 2026-12_tp)
  rankPush:(board,o)=>rpc('vx_rank_push',{p_board:board,p_nm:o.nm,p_pt:o.pt|0,p_t:o.t|0,p_d:o.d|0,p_n:o.n|0,p_w:o.w|0}),
  rankTop:async(board,n)=>{await ready();const r=await sel(client().from('vx_rank').select('uid,nm,pt,t,d').eq('board',board).order('pt',{ascending:false}).limit(n||100));return (r.data||[]).map(x=>Object.assign({id:x.uid},x));},
  rankAbove:async(board,pt)=>{await ready();const r=await sel(client().from('vx_rank').select('uid',{count:'exact',head:true}).eq('board',board).gt('pt',pt));return r.count|0;},
  // ---------- 클럽
  clubGet:async id=>{await ready();const r=await sel(client().from('vx_club').select('*').eq('id',id).limit(1));return r.data&&r.data[0]||null;},
  clubMembers:async id=>{await ready();let r;try{r=await sel(client().from('vx_club_m').select('uid,nm,pts,role,att').eq('club',id).order('pts',{ascending:false}).limit(30));}catch(e){r=await sel(client().from('vx_club_m').select('uid,nm,pts').eq('club',id).order('pts',{ascending:false}).limit(30));}return r.data||[];},
  // ---------- 클럽 v2 (vortex_club_v2.sql)
  clubAdd2:async(id,n,s,w)=>{try{return await rpc('vx_club_add2',{p_id:id,p_n:n|0,p_s:s,p_w:w});}catch(e){if(/function|PGRST202|42883/i.test((e.msg||'')+(e.code||'')))return rpc('vx_club_add',{p_id:id,p_n:n|0});throw e;}},
  clubReqs:async id=>{await ready();const r=await sel(client().from('vx_club_req').select('uid,nm,at').eq('club',id).order('at',{ascending:true}).limit(30));return r.data||[];},
  clubAccept:(id,uid,ok)=>rpc('vx_club_accept',{p_id:id,p_uid:uid,p_ok:!!ok}),
  clubKick:(id,uid)=>rpc('vx_club_kick',{p_id:id,p_uid:uid}),
  clubRole:(id,uid,role)=>rpc('vx_club_role',{p_id:id,p_uid:uid,p_role:role|0}),
  clubEdit:(id,o)=>rpc('vx_club_edit',{p_id:id,p_ds:o.ds||'',p_open:!!o.open,p_em:o.em|0,p_c:o.c|0}),
  clubAtt:id=>rpc('vx_club_att',{p_id:id}),
  clubSay:(id,msg)=>rpc('vx_club_say',{p_id:id,p_msg:msg}),
  clubChat:async(id,after)=>{await ready();let q=client().from('vx_club_chat').select('id,uid,nm,msg,at').eq('club',id);if(after)q=q.gt('id',after);const r=await sel(q.order('id',{ascending:false}).limit(40));return (r.data||[]).reverse();},
  clubPlace:async(s,pts)=>{await ready();const a=await sel(client().from('vx_club').select('id',{count:'exact',head:true}).eq('lss',s).gt('lsp',pts));const b=await sel(client().from('vx_club').select('id',{count:'exact',head:true}).eq('ss',s).gt('sp',pts));return (a.count|0)+(b.count|0)+1;},
  cwList:async()=>{await ready();const r=await sel(client().from('vx_cw').select('*').in('st',['open','on']).order('at',{ascending:false}).limit(30));return r.data||[];},
  cwPost:(id,sz,code)=>rpc('vx_cw_post',{p_id:id,p_sz:sz|0,p_code:code}),
  cwTake:cw=>rpc('vx_cw_take',{p_cw:cw}),
  cwResult:(cw,win)=>rpc('vx_cw_result',{p_cw:cw,p_win:win||null}),
  profMany:async uids=>{await ready();if(!uids.length)return [];const r=await sel(client().from('vx_prof').select('uid,data,at').in('uid',uids.slice(0,60)));return r.data||[];},
  clubTop:async n=>{await ready();const r=await sel(client().from('vx_club').select('*').order('pts',{ascending:false}).limit(n||50));return r.data||[];},
  clubFind:async t=>{await ready();const r=await sel(client().from('vx_club').select('*').ilike('nm',t.replace(/[%_]/g,'')+'%').limit(20));return r.data||[];},
  clubMake:async(o)=>{const A=[{p_nm:o.nm,p_ds:o.ds||'',p_em:o.em|0,p_c:o.c|0,p_mnm:o.mnm},{p_nm:o.nm,p_ds:o.ds||'',p_em:o.em|0,p_c:o.c|0},{p_nm:o.nm,p_em:o.em|0,p_c:o.c|0,p_mnm:o.mnm},{p_nm:o.nm,p_em:o.em|0,p_c:o.c|0}];let last;
    for(const a of A){try{return await rpc('vx_club_make',a);}catch(e){last=e;if(!/PGRST202|42883|function|schema cache/i.test((e.msg||'')+(e.code||'')))throw e;}}throw last;},   // 서버 함수가 옛 버전(인자 다름)이어도 만들어지게
  clubJoin:(id,mnm)=>rpc('vx_club_join',{p_id:id,p_mnm:mnm}),
  clubLeave:id=>rpc('vx_club_leave',{p_id:id}),
  clubAdd:(id,n)=>rpc('vx_club_add',{p_id:id,p_n:n|0}),
  // ---------- 클라우드 저장 (로그인한 계정)
  saveGet:async()=>{const u=await ready();const r=await sel(client().from('vx_save').select('data').eq('uid',u.id).limit(1));return r.data&&r.data[0]?r.data[0].data:null;},
  savePut:async data=>{const u=await ready();const r=await to(client().from('vx_save').upsert({uid:u.id,data,at:new Date().toISOString()}),12000);if(r.error)throw {code:r.error.code,msg:r.error.message};},
  // ---------- 닉네임 (로그인 화면용)
  nickClaim:(key,nick)=>rpc('vx_nick_claim',{p_key:key,p_nick:nick}),
  nickOf:async()=>{const u=await ready();const r=await sel(client().from('vx_nick').select('nick').eq('uid',u.id).limit(1));return r.data&&r.data[0]?r.data[0].nick:null;},
  // ---------- 공개 프로필 (친구 정보 보기용 · 테이블 vx_prof)
  profPut:async data=>{const u=await ready();const r=await to(client().from('vx_prof').upsert({uid:u.id,data,at:new Date().toISOString()}),12000);if(r.error)throw {code:r.error.code||'prof',msg:r.error.message};},
  profGet:async uid=>{await ready();const r=await sel(client().from('vx_prof').select('uid,data,at').eq('uid',uid).limit(1));return r.data&&r.data[0]||null;},
  profByNick:async n=>{await ready();const r=await sel(client().from('vx_nick').select('uid,nick').eq('key',VXN.keyOf(n)).limit(1));const x=r.data&&r.data[0];if(!x)return null;
    let p=null,err='';try{p=await VXN.profGet(x.uid);}catch(e){err=e.code||'prof';}return {uid:x.uid,nick:x.nick,data:p?p.data:null,at:p?p.at:null,err};},
  // ---------- 매너: 칭찬·신고 (하루에 같은 사람 한 번) · 매너 점수 (100점 · 신고 1명당 -8 · 14일 지나면 사라짐)
  rep:async(dst,kind)=>{await ready();const r=await to(client().from('vx_rep').insert({dst,kind}),12000);if(r.error){if(r.error.code==='23505')return 'dup';throw {code:r.error.code||'rep',msg:r.error.message};}return 'ok';},
  manner:async uid=>{const m=await rpc('vx_manner',{p_uid:uid});return typeof m==='number'?m:null;},
  // ---------- 친구
  keyOf:n=>Array.from(new TextEncoder().encode(String(n).normalize('NFC').toLowerCase()),x=>x.toString(16).padStart(2,'0')).join(''),
  friendReq:n=>rpc('vx_friend_req',{p_key:VXN.keyOf(n)}),
  friendOk:uid=>rpc('vx_friend_ok',{p_uid:uid}),
  friendDel:uid=>rpc('vx_friend_del',{p_uid:uid}),
  friendList:async()=>(await rpc('vx_friend_list'))||[],
  // 접속 중인 사람(presence) + 같이 하기 초대(broadcast) : 채널 하나 'vx-online'
  online:async meta=>{
    if(VXN._on)return VXN._on;const c=client();if(!c)throw {code:initErr||'cfg'};const u=await VXN.ready();
    for(const o of (c.getChannels?c.getChannels():[]))if(o.topic==='realtime:vx-online'){try{await c.removeChannel(o);}catch(e){}}
    const ch=c.channel('vx-online',{config:{presence:{key:u.id},broadcast:{self:false}}});
    let chg=()=>{},inv=()=>{},cur=Object.assign({},meta||{});
    const state=()=>{const st=ch.presenceState()||{},o={};for(const k in st){const a=st[k];if(a&&a.length)o[k]=a[a.length-1];}return o;};
    ch.on('presence',{event:'sync'},()=>chg(state()));
    ch.on('broadcast',{event:'inv'},({payload})=>{if(payload&&payload.to===u.id)inv(payload);});
    await new Promise((res,rej)=>{const t=setTimeout(()=>rej({code:'timeout'}),10000);
      ch.subscribe(async st=>{if(st==='SUBSCRIBED'){clearTimeout(t);try{await ch.track(cur);}catch(e){}res();}else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'){clearTimeout(t);rej({code:'realtime'});}});});
    VXN._on={state,onChange(fn){chg=fn;fn(state());},onInvite(fn){inv=fn;},
      set:async m=>{cur=Object.assign(cur,m);try{await ch.track(cur);}catch(e){}},
      invite:(to,p)=>ch.send({type:'broadcast',event:'inv',payload:Object.assign({to,from:u.id},p)})};
    return VXN._on;},
  // ---------- 경쟁전 매칭 대기열: 내 티어 ±1 안에서 사람을 기다리는 방을 찾아 들어가요
  // 대기열 채널(presence)에 {티어, 방, 들어온 시각}을 올려 두고, 범위 안에서 가장 먼저 기다린 사람의 방으로 모여요
  rkFind:async(o)=>{   // o {tier, v:'tp'|'fp', sz:5|3, range:2} → 방 코드 ('rk-xxxxx-random')
    const c=client();if(!c)throw {code:initErr||'cfg'};const u=await VXN.ready();
    await VXN.rkClose();
    const topic='vx-rkq-'+o.v+o.sz;
    for(const x of (c.getChannels?c.getChannels():[]))if(x.topic==='realtime:'+topic){try{await c.removeChannel(x);}catch(e){}}
    const ch=c.channel(topic,{config:{presence:{key:u.id}}});
    ch.on('presence',{event:'sync'},()=>{});   // presence 받기 켜기 (리스너가 있어야 목록이 와요)
    const pre=o.v==='fp'?'rkf-':'rk-',id=Math.random().toString(36).slice(2,7).replace(/[^a-z0-9]/g,'x').padEnd(5,'x');
    const ts=Array.isArray(o.tiers)&&o.tiers.length?o.tiers.map(t=>t|0):[o.tier|0];   // 파티면 파티원 모두의 티어
    const R=o.range==null?1:o.range;const mine={tier:o.tier|0,ts,R,room:pre+id+'-random',t0:Date.now()};
    await new Promise((res,rej)=>{const t=setTimeout(()=>rej({code:'timeout'}),10000);
      ch.subscribe(st=>{if(st==='SUBSCRIBED'){clearTimeout(t);res();}else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'){clearTimeout(t);rej({code:'realtime',msg:st});}});});
    try{await ch.track(mine);}catch(e){}   // 먼저 내 자리를 올리고
    await new Promise(r=>setTimeout(r,1200));   // 기다리는 사람 목록이 도착할 시간
    let best=null;const st=ch.presenceState()||{},rt={},rr={};
    for(const k in st){const a=st[k],p=a&&a[a.length-1];if(p&&typeof p.room==='string'){(rt[p.room]=rt[p.room]||[]).push(...(Array.isArray(p.ts)?p.ts.map(t=>t|0):[p.tier|0]));rr[p.room]=Math.max(rr[p.room]||1,+p.R||1);}}   // 방마다 들어간 사람들 티어 · 넓힌 범위
    for(const k in st){if(k===u.id)continue;const a=st[k],p=a&&a[a.length-1];if(!p||typeof p.room!=='string')continue;
      const Re=Math.max(R,rr[p.room]||1);if((rt[p.room]||[p.tier|0]).some(t=>ts.some(m=>Math.abs(t-m)>Re)))continue;   // 방 안 모든 사람이 우리 모두와 ±R 안 (어느 쪽이든 오래 기다려 넓혔으면 넓은 쪽)
      if(+p.t0>mine.t0||(+p.t0===mine.t0&&k>u.id))continue;   // 나보다 먼저 기다린 사람만
      if(!best||(+p.t0)<(+best.t0))best=p;}
    const room=best?best.room:mine.room;
    if(best){try{await ch.track(Object.assign({},mine,{room,t0:+best.t0}));}catch(e){}}   // 그 방으로 옮김 (다른 사람도 여기로 모이게)
    VXN._rkq=ch;VXN._rkMine=Object.assign({},mine,{room,t0:best?+best.t0:mine.t0,uid:u.id,R});return room;},
  // 기다리는 동안 다시 확인: 범위 안에서 나보다 '먼저'(t0, 아이디 순서)인 방이 있으면 그 방 코드를 알려 줌 (양쪽이 같은 기준이라 한쪽만 옮겨요)
  rkPeek:()=>{const ch=VXN._rkq,M=VXN._rkMine;if(!ch||!M)return null;const st=ch.presenceState()||{},rt={},rr={},R=M.R==null?1:M.R;
    for(const k in st){const a=st[k],p=a&&a[a.length-1];if(p&&typeof p.room==='string'){(rt[p.room]=rt[p.room]||[]).push(...(Array.isArray(p.ts)?p.ts.map(t=>t|0):[p.tier|0]));rr[p.room]=Math.max(rr[p.room]||1,+p.R||1);}}
    let best=null;for(const k in st){if(k===M.uid)continue;const a=st[k],p=a&&a[a.length-1];if(!p||typeof p.room!=='string'||p.room===M.room)continue;
      const Re=Math.max(R,rr[p.room]||1);if((rt[p.room]||[]).some(t=>M.ts.some(m=>Math.abs(t-m)>Re)))continue;
      const before=(+p.t0<M.t0)||(+p.t0===M.t0&&k<M.uid);if(!before)continue;if(!best||(+p.t0)<(+best.t0))best=p;}
    return best?{room:best.room,t0:+best.t0}:null;},
  rkMove:async(room,t0)=>{const ch=VXN._rkq,M=VXN._rkMine;if(!ch||!M)return;M.room=room;M.t0=t0;try{await ch.track({tier:M.tier,ts:M.ts,R:M.R,room,t0});}catch(e){}},
  // 오래 못 찾으면 범위 넓히기 (±1 → ±2 티어)
  rkWiden:async(R)=>{const ch=VXN._rkq,M=VXN._rkMine;if(!ch||!M||(M.R|0)>=R)return false;M.R=R;try{await ch.track({tier:M.tier,ts:M.ts,R,room:M.room,t0:M.t0});}catch(e){}return true;},
  rkClose:async()=>{const ch=VXN._rkq;VXN._rkq=null;VXN._rkMine=null;if(!ch)return;try{await ch.untrack();}catch(e){}try{await client().removeChannel(ch);}catch(e){}},
  // ---------- 연결 확인 (어디서 막혔는지)
  diag:async()=>{
    const c=client();
    if(!c){if(initErr==='cfg')return '① Supabase 주소와 키가 비어 있음 → vxnet.js 맨 위 VX_SUPA에 Project URL과 anon key 입력';
      if(initErr==='lib')return '① Supabase 불러오기 실패 · 인터넷 연결 확인 후 github.io 주소에서 열기';return '① Supabase 초기화 실패';}
    try{await VXN.ready();}catch(e){const m=(e.msg||'')+' '+(e.code||'');
      if(/anonymous/i.test(m)&&/disabled|not enabled/i.test(m))return '② 익명 로그인 꺼짐 → Supabase › Authentication › Sign In / Providers › Allow anonymous sign-ins 켜기';
      if(/timeout|fetch|network/i.test(m))return '② Supabase 서버 연결 실패 · 주소(URL)와 인터넷 확인';
      if(/invalid api key|apikey|jwt/i.test(m))return '② API 키 오류 → Project Settings › API 의 anon public 키 다시 복사';
      return '② 로그인 오류 ('+m.trim()+')';}
    try{await sel(client().from('vx_rank').select('uid',{head:true,count:'exact'}).limit(1));}catch(e){const m=(e.msg||'')+' '+(e.code||'');
      if(/42P01|does not exist|schema cache|PGRST205/i.test(m))return '③ 테이블 없음 → Supabase › SQL Editor 에 vortex_supabase.sql 전체를 붙여 넣고 Run';
      if(/permission|42501|RLS/i.test(m))return '③ 권한 막힘 → vortex_supabase.sql 을 다시 Run';
      return '③ 데이터베이스 오류 ('+m.trim()+')';}
    return '✓ 연결 정상 · 잠시 뒤 다시 시도';},
  // ---------- 온라인 방 (Realtime 채널: 접속자 목록 = presence, 연결 신호 = broadcast)
  // 반환: {id, members():[{id,uid,t0}], onMembers(fn), onSignal(fn), signal(to,obj), leave()}
  room:async(name,me)=>{
    const c=client();if(!c)throw {code:initErr||'cfg'};const u=await VXN.ready();
    // 같은 방 채널이 남아 있으면(이전 시도) 먼저 지워요 · 최신 supabase-js는 같은 이름 채널을 재사용해서 오류가 남
    for(const o of (c.getChannels?c.getChannels():[]))if(o.topic==='realtime:vx-'+name){try{await c.removeChannel(o);}catch(e){}}
    const ch=c.channel('vx-'+name,{config:{presence:{key:me.id},broadcast:{self:false,ack:false}}});
    let memFn=()=>{},sigFn=()=>{};
    const list=()=>{const st=ch.presenceState()||{},out=[];for(const k in st){const a=st[k];if(a&&a.length){const p=a[0];out.push({id:k,uid:p.uid,t0:+p.t0||0,lv:p.lv|0,sp:p.sp|0});}}return out;};
    ch.on('presence',{event:'sync'},()=>memFn(list()));
    ch.on('broadcast',{event:'sig'},({payload})=>{if(payload&&payload.to===me.id)sigFn(payload);});
    await new Promise((res,rej)=>{const t=setTimeout(()=>rej({code:'timeout',msg:'realtime'}),10000);
      ch.subscribe(async st=>{if(st==='SUBSCRIBED'){clearTimeout(t);try{await ch.track({uid:u.id,t0:me.t0,lv:0,sp:me.sp?1:0});}catch(e){}res();}
        else if(st==='CHANNEL_ERROR'||st==='TIMED_OUT'){clearTimeout(t);rej({code:'realtime',msg:st});}});});
    return {
      members:list,
      onMembers(fn){memFn=fn;fn(list());},
      onSignal(fn){sigFn=fn;},
      signal:(to2,obj)=>ch.send({type:'broadcast',event:'sig',payload:Object.assign({to:to2,from:me.id},obj)}),
      setLive:async(lv)=>{try{await ch.track({uid:u.id,t0:me.t0,lv:lv?1:0,sp:me.sp?1:0});}catch(e){}},
      leave:async()=>{try{await ch.untrack();}catch(e){}try{await c.removeChannel(ch);}catch(e){}}
    };}
};
window.VXN=VXN;
})();
