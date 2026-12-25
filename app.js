(function(){
'use strict';
var ORD_TABS=[['api','API 등록·수집'],['dash','대시보드'],['orders','주문관리'],['collect','주문수집'],['inv','송장관리'],['sku','상품매칭'],['logs','수집기록'],['chs','판매처 설정'],['hub','바로가기']];
var PAGE=/orders(\.html)?$/.test(location.pathname)?'orders':/video(\.html)?$/.test(location.pathname)?'video':'main';
var TABS=[['dash','대시보드'],['all','합산'],['watch','관심종목'],['alert','조건 알림'],['bt','백테스트'],['paper','모의 거래'],['man','수동 거래'],['lotto','로또 번호'],['sales','매출 전표'],['news','뉴스'],['buy','신규 매수'],['btc','비트코인'],['pen','연금'],['ana','대응 분석'],['rl','실현손익'],['day','일자별 거래'],['msum','월별 집계'],['items','종목·평단'],['notes','매매일지'],['set','설정'],['help','사용 방법']];
var AUTO=null;
function autoOn(tk){return S.set.auto===true&&AUTO&&AUTO.prices&&AUTO.prices[tk]&&num(AUTO.prices[tk].p)>0;}
function px(tk){return autoOn(tk)?num(AUTO.prices[tk].p):num(S.prices[tk]);}
var S=null,tab='dash',remote=null,timer=null,charts={};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(x){var n=parseFloat(String(x==null?'':x).replace(/,/g,''));return isFinite(n)?n:0;}
function won(x){return Math.round(x).toLocaleString('ko-KR');}
function sw(x){return (x>0?'+':'')+won(x);}
function pc(x,d){return (x*100).toFixed(d==null?1:d)+'%';}
function spc(x){return (x>0?'+':'')+pc(x);}
function cl(x){return x>0?'pos':(x<0?'neg':'');}
function iso(d){return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');}
function pdate(s){var p=s.split('-');return new Date(Date.UTC(+p[0],+p[1]-1,+p[2]));}
function mkey(s){return s.slice(0,7);}
function addMonth(m,k){var p=m.split('-');return iso(new Date(Date.UTC(+p[0],+p[1]-1+k,1))).slice(0,7);}
function weekStart(s){var d=pdate(s);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return iso(d);}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function nowKey(){return today().slice(0,7);}
function css(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim();}
function v(id){var e=document.getElementById(id);return e?e.value:'';}

/* ---------- seed: Toss 원화 평균가/현재가, 2026-11-25 screenshots. USD = 원화/1350 so 원화 values match exactly ---------- */
var FX0=1350;
function seed(){
  var d=today(),id=1,T=[];
  function add(acct,mkt,tk,krwAvg,qty){T.push({id:id++,date:'2026-11-24',acct:acct,mkt:mkt,tk:tk,side:'기초',price:mkt==='US'?krwAvg/FX0:krwAvg,qty:qty,fx:mkt==='US'?FX0:0,fee:0,memo:'토스 평균가 기준 합산'});}
  add('내 계좌','US','TQQQ',60712,322.096271);
  add('내 계좌','US','TSLL',26070,195.405027);
  add('내 계좌','US','PLTU',110691,35.80866);
  add('내 계좌','US','SOXL',71498,14.114256);
  add('내 계좌','US','TSLS',229743,4);
  add('내 계좌','US','SNXX',51368,79.284341);
  add('내 계좌','US','KORU',21233,1);
  add('내 계좌','US','RAM',17746,1);
  add('내 계좌','US','NVDA',198000,0.001);
  add('내 계좌','KR','비덴트',0,85);
  add('내 계좌','KR','KODEX',0,12);
  add('내 계좌','KR','일진하이솔루스',0,2);
  add('어머니 계좌','US','TQQQ',98607,189.916386);
  add('어머니 계좌','US','SOXL',174821,12.052898);
  add('어머니 계좌','US','SNXX',39085,0.082384);
  var P={TQQQ:56955,TSLL:12589,PLTU:47617,SOXL:37835,TSLS:69974,SNXX:1921,KORU:6516,RAM:4648,NVDA:198474};
  sellsNew().forEach(function(t){t.id=id++;T.push(t);});
  var prices={};Object.keys(P).forEach(function(k){prices[k]=+(P[k]/FX0).toFixed(4);});
  return {v:1,sellVer:1,acct:'전체',month:nowKey(),trades:T,prices:prices,notes:[],
    set:{pcap:9000000,prate:0.132,fx:FX0,cash:5828186,loan:0,taxRate:0.22,deduct:2500000},rlVer:7,rl:rlNew().map(function(r,i){r.id=i+1;return r;}),pensVer:3,pens:[{id:1,acct:'퇴직연금 DC',kind:'원리금보장형',name:'농협은행 퇴직연금정기예금 (DC/IRP) 1년',principal:291670,value:295459}].concat(pensNew().map(function(p,i){p.id=i+2;return p;})),pc:[],sim:{},memos:(function(){var m={};m[d]='토스 화면 기준으로 평균단가와 현재가를 입력했습니다.';return m;})(),jtab:'ALL',nextId:{trades:id,notes:2}};
}
function norm(o){if(!o||!Array.isArray(o.trades))return null;
  o.sim=o.sim||{};o.watch=o.watch||[];o.alerts=Array.isArray(o.alerts)?o.alerts:[];o.alertLog=Array.isArray(o.alertLog)?o.alertLog:[];o.cp=o.cp||{drafts:[],cur:0,cfg:{},next:1};if(!o.pens)o.pens=[{id:1,acct:'퇴직연금 DC',name:'농협은행 퇴직연금정기예금 (DC/IRP) 1년',principal:291670,value:295459}];o.pc=o.pc||[];if((o.pensVer||0)<2){var mx=0;o.pens.forEach(function(p){mx=Math.max(mx,+p.id||0);if(p.id===1&&!p.kind)p.kind='원리금보장형';});pensNew().forEach(function(p){p.id=++mx;o.pens.push(p);});o.pensVer=2;}if((o.pensVer||0)<3){o.pens.forEach(function(p){if(!p.qty&&/TIGER 미국필라델피아반도체/.test(p.name||''))p.qty=86;});o.pensVer=3;}o.plans=o.plans||{};o.p30=o.p30||p30Def();if(!o.p30.s39){o.p30.start=39;o.p30.s39=1;}if(o.rl&&(o.rlVer||0)<2){o.rl.forEach(function(r){if(/^화면4/.test(r.src||'')){r.kind='해외주식';r.on=true;r.memo='해외 실현손익';}if(/판매수익/.test(r.src||'')&&r.on===false){r.kind='해외주식';r.src='토스 양도소득세 · 판매수익 (대조용 합계)';r.memo='판매수익 +5,580,709원 (12.1%). 화면1~4 합계와 대조하는 행이라 합산에서 뺐습니다.';}});}if(o.rl&&(o.rlVer||0)<3){o.rl.forEach(function(r){if(/^화면[1-4]/.test(r.src||''))r.on=false;if(/판매수익/.test(r.src||'')){r.on=true;r.kind='해외주식';r.src='토스증권 · 판매수익 (해외 합계)';r.memo='토스증권 한 곳 합계, +12.1%. 화면1~4는 같은 토스증권의 세부 화면이라 합산에서 뺐습니다.';}});}if(o.rl&&(o.rlVer||0)<4){o.rl.forEach(function(r){var m=/^화면([1-4])/.exec(r.src||'');if(m){r.on=true;r.kind='해외주식';r.src=r.src.replace(/^화면(\d) · .*$/,function(_,d){return '토스증권 계좌'+d+' (화면'+d+(d==='4'?', 01-25~11-25':'')+')';});}if(/판매수익/.test(r.src||'')){r.on=false;r.src='토스 양도소득세 · 판매수익 (대조용)';r.memo='+12.1%. 계좌1~4 합계 5,502,410원과 대조하는 행이라 합산에서 뺐습니다. 차이 78,299원.';}});}if(o.rl&&(o.rlVer||0)<5){o.rl.forEach(function(r){if(/판매수익/.test(r.src||'')){r.on=true;r.src='토스증권 · 판매수익';r.memo='토스증권 양도소득세 화면, +12.1%';}});}o.rlVer=5;if(!o.rl){o.rl=rlNew().map(function(r,i){r.id=i+1;return r;});}o.notes=o.notes||[];o.memos=o.memos||{};o.notes.forEach(function(n){o.memos[n.date]=(o.memos[n.date]?o.memos[n.date]+' / ':'')+n.text;});o.notes=[];o.notes=o.notes||[];o.prices=o.prices||{};o.acct=o.acct||'전체';o.month=o.month||nowKey();
  o.set=Object.assign({pcap:9000000,prate:0.132,auto:false,fx:FX0,cash:0,loan:0,taxRate:0.22,deduct:2500000},o.set||{});
  o.nextId=o.nextId||{};
  o.nextId.trades=Math.max(o.nextId.trades||1,Math.max.apply(null,[0].concat(o.trades.map(function(x){return +x.id||0;})))+1);
  o.nextId.notes=Math.max(o.nextId.notes||1,Math.max.apply(null,[0].concat(o.notes.map(function(x){return +x.id||0;})))+1);
  if((o.sellVer||0)<1){
    o.trades.forEach(function(t){if(t.side==='기초'&&t.date>'2026-11-25'&&/토스 평균가 기준 합산/.test(t.memo||''))t.date='2026-11-24';});
    var has=o.trades.some(function(t){return String(t.memo||'').indexOf(SELL_TAG)>=0;});
    if(!has)sellsNew().forEach(function(t){t.id=o.nextId.trades++;o.trades.push(t);});
    o.memos=o.memos||{};var mk0='2026-11-25';o.memos[mk0]=(o.memos[mk0]?o.memos[mk0]+' / ':'')+'TSLL 100주, PLTU 18주 손절';
    o.sellVer=1;}
  if((o.rlVer||0)<6){
    o.rl=o.rl||[];var mx2=0;o.rl.forEach(function(r){mx2=Math.max(mx2,+r.id||0);});
    rlNew().forEach(function(r){if(/손절 \(11\/25|11\/25\)/.test(r.src)&&!o.rl.some(function(x){return x.src===r.src;})){r.id=++mx2;o.rl.push(r);}});
    o.rlVer=6;}
  if((o.rlVer||0)<7){o.rl=o.rl||[];var mx3=0;o.rl.forEach(function(r){mx3=Math.max(mx3,+r.id||0);});rlNew().forEach(function(r){if(/SOXL 단타/.test(r.src)&&!o.rl.some(function(x){return x.src===r.src;})){r.id=++mx3;o.rl.push(r);}});o.rlVer=7;}
  return o;}

/* ---------- calc ---------- */
var PKIND=['현금성자산','ETF','원리금보장형','펀드','기타'];
var SELL_TAG='손절 11/25';
function sellsNew(){return [
 {date:'2026-11-25',acct:'내 계좌',mkt:'US',tk:'TSLL',side:'매도',price:8.635,qty:100,fx:1343.61,fee:1074,memo:'TSLL 100주 '+SELL_TAG},
 {date:'2026-11-25',acct:'내 계좌',mkt:'US',tk:'PLTU',side:'매도',price:34.8647,qty:18,fx:1343.61,fee:2364,memo:'PLTU 18주 '+SELL_TAG+' (토스 최종수익 −1,151,628원)'}];}
var RKIND=['해외주식','국내주식','배당·이자','기타'];
function rlNew(){return [
 {year:'2026',on:true,src:'토스증권 계좌1 (화면1)',kind:'해외주식',real:-1363581,sell:5819941,buy:7171775,fee:11747,memo:'GLLD −15,912 · TSLL −416,526 · PLTU −732,928 외 (화면에 일부만 보임). 실현손익 = 매매손익 −1,351,834 − 제비용'},
 {year:'2026',on:true,src:'토스증권 계좌2 (화면2)',kind:'해외주식',real:3665955,sell:10264265,buy:6582940,fee:15370,memo:'TQQQ +3,665,955 (+55.68%) · SOXL 매도'},
 {year:'2026',on:true,src:'토스증권 계좌3 (화면3)',kind:'해외주식',real:249756,sell:444312,buy:193981,fee:575,memo:'NVDL +249,756 (+128.75%)'},
 {year:'2026',on:true,src:'토스증권 계좌4 (화면4, 01-25~11-25)',kind:'해외주식',real:2950280,sell:0,buy:0,fee:0,memo:'해외 실현손익 (원화 기준 조회)'},
 {year:'2026',on:true,src:'토스증권 · 판매수익',kind:'해외주식',real:5580709,sell:0,buy:0,fee:0,memo:'토스증권 양도소득세 화면, +12.1%'},
 {year:'2026',on:true,src:'TSLL 100주 손절 (11/25)',kind:'해외주식',real:-1459889,sell:1160198,buy:2616663,fee:3424,memo:'매매손익 −1,456,465 − 제비용 3,424 · 실현손익률 −55.79%'},
 {year:'2026',on:true,src:'PLTU 18주 손절 (11/25, 토스)',kind:'해외주식',real:-1151628,sell:843188,buy:1992452,fee:2364,memo:'판매수익 −1,149,264 · 수수료 −2,351 · 제세금 −13 · 최종 −57.7%'},
 {year:'2026',on:true,src:'SOXL 단타 절반 매도 (11/26)',kind:'해외주식',real:100000,sell:0,buy:0,fee:0,memo:'11/25 하락 때 신규 자금으로 매수, +33%에 절반 매도. 대략 금액이므로 증권사 화면 값으로 고치세요'},
 {year:'2026',on:true,src:'토스 양도소득세 · 배당금',kind:'배당·이자',real:378766,sell:0,buy:0,fee:0,memo:''},
 {year:'2026',on:true,src:'토스 양도소득세 · 계좌이자',kind:'배당·이자',real:32494,sell:0,buy:0,fee:0,memo:''}];}
function rlYear(y){var o={ovs:0,dom:0,div:0,etc:0,all:0};S.rl.forEach(function(r){if(!r.on||String(r.year)!==String(y))return;var x=num(r.real);o.all+=x;if(r.kind==='해외주식')o.ovs+=x;else if(r.kind==='국내주식')o.dom+=x;else if(r.kind==='배당·이자')o.div+=x;else o.etc+=x;});
  var ded=num(S.set.deduct),rt=num(S.set.taxRate);o.ded=ded;o.taxable=Math.max(0,o.ovs-ded);o.tax=o.taxable*rt;o.left=ded-o.ovs;return o;}
function pensNew(){return [
 {acct:'퇴직연금 DC',kind:'현금성자산',name:'(시장금리 연동형)현금성 대기자산_2013',principal:5822958,value:5828648,memo:'연 2.896% · 원금은 평가금액에서 수익 5,690원을 뺀 값'},
 {acct:'퇴직연금 DC',kind:'펀드',name:'한국밸류10년투자퇴직연금배당증권투자신탁[채권혼합]종류C-E',principal:1441229,value:1136297,memo:'매수일 2026-06-16'},
 {acct:'퇴직연금 DC',kind:'ETF',name:'TIGER 미국필라델피아반도체나스닥',qty:86,principal:4699099,value:2582150,memo:'86좌 · 종가 30,025원'},
 {acct:'퇴직연금 DC',kind:'원리금보장형',name:'농협은행 퇴직연금정기예금 (DC/IRP) 12개월',principal:1458350,value:1470405,memo:'연 3.12~3.45%'}];}
function accts(){var a=[];S.trades.forEach(function(t){if(t.mkt==='CR')return;if(a.indexOf(t.acct)<0)a.push(t.acct);});if(!a.length)a=['내 계좌'];return a;}
var ORD={'기초':0,'매수':1,'매도':2};
function calc(opt){
  var tr=S.trades.filter(function(t){var cr=t.mkt==='CR';if(opt==='CR')return cr;return !cr&&(S.acct==='전체'||t.acct===S.acct);}).slice().sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:(ORD[a.side]-ORD[b.side])||(a.id-b.id);});
  var m={},ev=[];
  tr.forEach(function(t){
    var key=t.acct+'|'+t.mkt+'|'+t.tk.toUpperCase();
    var h=m[key]||(m[key]={acct:t.acct,mkt:t.mkt,tk:t.tk.toUpperCase(),qty:0,cost:0,missing:false});
    var fx=t.mkt==='US'?(num(t.fx)||num(S.set.fx)):1,q=num(t.qty),p=num(t.price),gross=p*q*fx,fee=num(t.fee);
    if(t.side==='매도'){
      var sq=Math.min(q,h.qty),avg=h.qty>0?h.cost/h.qty:0;
      var real=h.missing?0:(p*sq*fx-fee-avg*sq);
      h.cost-=avg*sq;h.qty-=sq;if(h.qty<1e-9){h.qty=0;h.cost=0;}
      ev.push({date:t.date,acct:t.acct,mkt:t.mkt,tk:h.tk,side:'매도',q:sq,p:p,buy:0,sell:p*sq*fx,real:real,n:1});
    }else{
      h.qty+=q;if(p<=0)h.missing=true;else h.cost+=gross+fee;
      if(t.side==='매수')ev.push({date:t.date,acct:t.acct,mkt:t.mkt,tk:h.tk,side:'매수',q:q,p:p,buy:gross,sell:0,real:0,n:1});
    }
  });
  var hm={};
  Object.keys(m).forEach(function(k){var h=m[k];if(h.qty<=0)return;var key=h.mkt+'|'+h.tk;var g=hm[key]||(hm[key]={mkt:h.mkt,tk:h.tk,qty:0,cost:0,missing:false,accts:{}});g.qty+=h.qty;g.cost+=h.cost;g.missing=g.missing||h.missing;g.accts[h.acct]=1;});
  var fx=num(S.set.fx),H=Object.keys(hm).map(function(k){
    var h=hm[k];h.hasCost=!h.missing&&h.qty>0;h.avgWon=h.qty>0?h.cost/h.qty:0;h.avgUsd=h.mkt==='US'?h.avgWon/fx:0;
    h.cur=px(h.tk);h.hasVal=h.cur>0;h.valWon=h.hasVal?(h.mkt==='US'?h.cur*fx:h.cur)*h.qty:0;
    h.pl=(h.hasCost&&h.hasVal)?h.valWon-h.cost:null;h.ret=(h.pl!==null&&h.cost>0)?h.pl/h.cost:null;
    h.breakeven=(h.ret!==null&&h.valWon>0)?h.cost/h.valWon-1:null;
    return h;}).sort(function(a,b){return b.valWon-a.valWon;});
  return {H:H,ev:ev};
}
function flows(ev){var a={buy:0,sell:0,real:0,n:0};ev.forEach(function(e){a.buy+=e.buy;a.sell+=e.sell;a.real+=e.real;a.n+=e.n;});a.net=a.buy-a.sell;return a;}
function groupEv(ev,fn){var m={},ks=[];ev.forEach(function(e){var k=fn(e);if(!m[k]){m[k]=[];ks.push(k);}m[k].push(e);});ks.sort();return ks.map(function(k){return {k:k,a:flows(m[k]),ev:m[k]};});}
function yearTax(C){
  var y=S.month.slice(0,4),r=0;
  C.ev.forEach(function(e){if(e.mkt==='US'&&e.acct==='내 계좌'&&e.date.slice(0,4)===y)r+=e.real;});
  var base=Math.max(0,r-num(S.set.deduct));return {real:r,tax:base*num(S.set.taxRate)};
}

/* ---------- views ---------- */
function tile(k,val,s,c){return '<div class="tile"><div class="k">'+esc(k)+'</div><div class="v num '+(c||'')+'">'+val+'</div><div class="s num">'+s+'</div></div>';}
function judge(h){if(h.ret===null)return '<span class="pill warn">입력 필요</span>';if(h.ret<=-0.5)return '<span class="pill bad">−50% 이하</span>';if(h.ret<0)return '<span class="pill warn">손실</span>';return '<span class="pill">수익</span>';}
function p30Def(){return {budget:18000000,n:30,start:39,end:0,done:{},s39:1};}
function p30Hold(){var a=S.acct;S.acct='전체';var C=calc();S.acct=a;return C.H.filter(function(x){return x.tk==='TQQQ'&&x.mkt==='US';})[0]||null;}
function p30Rows(){
  var P=S.p30=S.p30||p30Def(),fx=num(S.set.fx)||1,cur=px('TQQQ'),h=p30Hold();
  var n=Math.max(1,Math.min(100,Math.round(num(P.n))||30)),start=num(P.start)>0?num(P.start):(cur>0?Math.round(cur*100)/100:0),end=num(P.end)>0?num(P.end):start*0.5;
  var step=n>1?(start-end)/(n-1):0,per=num(P.budget)/n;
  var q0=h?h.qty:0,c0=h?h.cost:0,rows=[],cq=0,cc=0,planQ=q0,planC=c0,spent=0,doneN=0;
  for(var i=0;i<n;i++){var p=Math.round((start-step*i)*100)/100,q=p>0?Math.floor(per/(p*fx)*100)/100:0,amt=p*q*fx,isDone=!!(P.done&&P.done[i]);
    cq+=q;cc+=amt;if(isDone){doneN++;spent+=amt;}else{planQ+=q;planC+=amt;}
    rows.push({i:i,p:p,q:q,amt:amt,cq:cq,cc:cc,navg:planQ>0?planC/planQ:0,done:isDone});}
  return {P:P,fx:fx,cur:cur,h:h,n:n,start:start,end:end,step:step,per:per,rows:rows,doneN:doneN,spent:spent,q0:q0,c0:c0,avg0:q0>0?c0/q0:0};
}
function vP30(){
  var R=p30Rows(),P=R.P,h='<div class="card"><h2>TQQQ '+R.n+'분할 매수 계획 ('+won(num(P.budget))+'원)</h2>';
  h+='<div class="form"><label class="f">총 예산 (원)<input id="p30Budget" class="n" type="number" step="10000" value="'+num(P.budget)+'"></label><label class="f">분할 수<input id="p30N" class="n" type="number" step="1" min="1" max="100" value="'+R.n+'"></label><label class="f">시작가 ($)<input id="p30Start" class="n" type="number" step="any" value="'+(num(P.start)>0?num(P.start):'')+'" placeholder="'+(R.cur>0?R.cur.toFixed(2):'')+'"></label><label class="f">하단가 ($)<input id="p30End" class="n" type="number" step="any" value="'+(num(P.end)>0?num(P.end):'')+'" placeholder="'+(R.start>0?(R.start/2).toFixed(2):'')+'"></label></div>';
  if(!(R.start>0)){return h+'<p class="note">TQQQ 현재가를 먼저 입력하거나 시작가를 넣으세요.</p></div>';}
  h+='<section class="tiles" style="margin-top:12px">'+tile('회차당 예산',won(R.per)+'원',R.n+'회 균등')+tile('가격 범위','$'+R.start.toFixed(2)+' → $'+R.end.toFixed(2),'간격 $'+R.step.toFixed(2))
   +tile('현재 보유 / 평단',(R.q0?R.q0.toLocaleString('ko-KR',{maximumFractionDigits:3}):'0')+'주','평단 '+(R.q0>0?'$'+(R.avg0/R.fx).toFixed(2)+' ('+won(R.avg0)+'원)':'—'))
   +tile('현재가',(R.cur>0?'$'+R.cur.toFixed(2):'—'),R.cur>0&&R.q0>0?'평단 대비 '+spc(R.cur*R.fx/R.avg0-1):'',R.cur>0&&R.q0>0?cl(R.cur*R.fx-R.avg0):'')
   +tile('체결 진행',R.doneN+' / '+R.n+'회',won(R.spent)+'원 사용 · 남은 '+won(num(P.budget)-R.spent)+'원')+'</section>';
  h+='<div class="scroll" style="max-height:520px;overflow:auto"><table style="min-width:1050px"><thead><tr><th>회차</th><th>목표가 ($)</th><th>목표가 (원)</th><th>매수 금액 (원)</th><th>수량 (주)</th><th>누적 금액</th><th>누적 수량</th><th>체결 시 평단 ($)</th><th>평단 (원)</th><th>현재 평단 대비</th><th>상태</th><th></th></tr></thead><tbody>';
  R.rows.forEach(function(r){var reached=R.cur>0&&R.cur<=r.p,d=R.avg0>0?r.navg/R.avg0-1:null;
    h+='<tr class="'+(r.done?'off':'')+'"><td class="num">'+(r.i+1)+'차</td><td class="num strong">$'+r.p.toFixed(2)+'</td><td class="num">'+won(r.p*R.fx)+'</td><td class="num">'+won(r.amt)+'</td><td class="num">'+r.q.toLocaleString('ko-KR',{maximumFractionDigits:2})+'</td><td class="num">'+won(r.cc)+'</td><td class="num">'+r.cq.toLocaleString('ko-KR',{maximumFractionDigits:2})+'</td><td class="num">$'+(r.navg/R.fx).toFixed(2)+'</td><td class="num">'+won(r.navg)+'</td><td class="num '+(d!==null&&d<0?'pos':'')+'">'+(d===null?'—':spc(d))+'</td>'
     +'<td>'+(r.done?'<span class="pill">체결</span>':(reached?'<span class="pill warn">도달</span>':'<span class="pill">대기</span>'))+'</td><td>'+(r.done?'<button class="ghost" type="button" data-p30undo="'+r.i+'">취소</button>':'<button type="button" data-p30rec="'+r.i+'">체결 기록</button>')+'</td></tr>';});
  return h+'</tbody></table></div><p class="note">현재 평단 대비는 아직 체결하지 않은 회차를 모두 체결했다고 볼 때의 평단입니다. 체결 기록을 누르면 목표가 그대로 매수 거래가 만들어지고 평단이 갱신됩니다. 실제 체결가가 다르면 일지 탭에서 고치세요. 시작가와 하단가를 비워 두면 시작가는 현재가, 하단가는 그 절반으로 계산합니다.</p></div>';
}
function bindP30(){
  var P=S.p30=S.p30||p30Def();
  [['p30Budget','budget'],['p30N','n'],['p30Start','start'],['p30End','end']].forEach(function(a){var e=document.getElementById(a[0]);if(e)e.onchange=function(){P[a[1]]=num(e.value);save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-p30rec]'),function(b){b.onclick=function(){var i=+b.getAttribute('data-p30rec'),R=p30Rows(),r=R.rows[i];if(!r||!(r.q>0))return;
    var acct=R.h?(Object.keys(R.h.accts)[0]||accts()[0]):accts()[0],id=S.nextId.trades++;
    S.trades.push({id:id,date:today(),acct:acct,mkt:'US',tk:'TQQQ',side:'매수',price:r.p,qty:r.q,fx:R.fx,fee:0,memo:'30분할 '+(i+1)+'차'});P.done=P.done||{};P.done[i]=id;save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-p30undo]'),function(b){b.onclick=function(){var i=+b.getAttribute('data-p30undo'),id=P.done&&P.done[i];S.trades=S.trades.filter(function(t){return t.id!==id;});if(P.done)delete P.done[i];save();render();};});
}
function vDash(){
  var C=calc(),H=C.H,m=S.month;
  var cost=0,val=0,tv=0,inc=0;
  H.forEach(function(h){tv+=h.valWon;if(h.pl!==null){cost+=h.cost;val+=h.valWon;}else inc++;});
  var pl=val-cost,ret=cost>0?pl/cost:0;
  var mf=flows(C.ev.filter(function(e){return mkey(e.date)===m;}));
  var yt=yearTax(C);
  var coinV=0;calc('CR').H.forEach(function(x){coinV+=x.valWon;});var penV=0;(S.pens||[]).forEach(function(p){penV+=num(p.value);});
  var cc=0,cv=0,cvAll=0;calc('CR').H.forEach(function(x){cvAll+=x.valWon;if(x.pl!==null){cc+=x.cost;cv+=x.valWon;}});
  var pp=0,pv=0;(S.pens||[]).forEach(function(p){pp+=num(p.principal);pv+=num(p.value);});
  var allC=cost+cc+pp,allV=val+cv+pv,allPl=allV-allC,allAll=tv+cvAll+pv;
  var net=tv+coinV+penV+num(S.set.cash)-num(S.set.loan);
  var hero='<section class="hero"><div class="hm"><div class="hk">내 투자자산 (주식·코인·연금)</div><div class="hv">'+won(allAll)+'<span style="font-size:20px;font-weight:600">원</span></div><div class="hd2 num '+cl(allPl)+'">'+sw(allPl)+'원 '+(allC>0?'('+spc(allPl/allC)+')':'')+' <span class="hmute" style="font-weight:400">입력 완료분 손익</span></div></div><div class="hs"><div><span>주식</span><b>'+won(tv)+'원</b></div><div><span>코인</span><b>'+won(cvAll)+'원</b></div><div><span>연금</span><b>'+won(pv)+'원</b></div><div><span>순자산 (예수금·대출 반영)</span><b>'+won(net)+'원</b></div></div></section>';
  var side=vNewsCard(),h=hero+vMkt()+vDip();
  h+='<section class="tiles">'
   +tile('전체 투자자산 (주식+코인+연금)',won(allAll)+'원','주식 '+won(tv)+' · 코인 '+won(cvAll)+' · 연금 '+won(pv))
   +tile('전체 투자 손익 (입력 완료분)',sw(allPl)+'원',allC>0?spc(allPl/allC):'—',cl(allPl))
   +tile('주식 평가금액',won(tv)+'원',H.length+'개 종목')
   +tile('총 매수금액 (입력 완료)',won(cost)+'원',inc?'입력 필요 '+inc+'개 제외':'전 종목 포함')
   +tile('평가손익',sw(pl)+'원',spc(ret),cl(pl))
   +tile('순자산 (주식+코인+연금+예수금−대출)',won(net)+'원','주식 '+won(tv)+' · 코인 '+won(coinV)+' · 연금 '+won(penV)+' · 예수금 '+won(S.set.cash)+' · 대출 '+won(S.set.loan))
   +tile(m+' 순매수',sw(mf.net)+'원','매수 '+won(mf.buy)+' · 매도 '+won(mf.sell))
   +tile(m+' 실현손익',sw(mf.real)+'원','거래 '+mf.n+'건',cl(mf.real))
   +tile(m.slice(0,4)+'년 실현손익 (증권사 기준 합산)',sw(rlYear(m.slice(0,4)).all)+'원','해외 '+sw(rlYear(m.slice(0,4)).ovs)+' · 예상 양도세 '+won(rlYear(m.slice(0,4)).tax)+'원 · 실현손익 탭',cl(rlYear(m.slice(0,4)).all))
   +tile(m.slice(0,4)+'년 해외 실현손익 (내 계좌)',sw(yt.real)+'원','예상 양도세 '+won(yt.tax)+'원 (공제 '+won(S.set.deduct)+')',cl(yt.real))
   +'</section>';
  h+=vP30();
  var warn=[];
  H.forEach(function(x){if(x.ret!==null&&x.ret<=-0.5)warn.push('<div><b>'+esc(x.tk)+'</b> 수익률 <span class="num neg">'+spc(x.ret)+'</span> · 본전까지 <span class="num">'+spc(x.breakeven)+'</span> 필요 · 평가 '+won(x.valWon)+'원</div>');
    if(tv>0&&x.valWon/tv>=0.4)warn.push('<div><b>'+esc(x.tk)+'</b> 비중 <span class="num">'+pc(x.valWon/tv)+'</span> · 한 종목에 40% 이상 몰려 있습니다</div>');});
  if(warn.length)side='<div class="card"><h2>점검할 종목</h2><div class="alert">'+warn.join('')+'</div></div>'+side;
  var rowsA=[['주식',cost,val,tv],['코인',cc,cv,cvAll],['연금',pp,pv,pv]];
  h+='<div class="grid2">'+chartCard('c3','자산군별 비중')+'<div class="card"><h2>자산군별 합산 (주식 + 코인 + 연금)</h2><div class="scroll"><table><thead><tr><th>자산군</th><th>매수금액·원금</th><th>평가금액</th><th>손익</th><th>수익률</th><th>비중</th></tr></thead><tbody>'
   +rowsA.map(function(r){var g=r[2]-r[1];return '<tr><td class="l"><b>'+r[0]+'</b></td><td class="num">'+won(r[1])+'</td><td class="num">'+won(r[3])+'</td><td class="num '+cl(g)+'">'+sw(g)+'</td><td class="num '+cl(g)+'">'+(r[1]>0?spc(g/r[1]):'—')+'</td><td class="num">'+(allAll>0?pc(r[3]/allAll):'—')+'</td></tr>';}).join('')
   +'</tbody><tfoot><tr><td class="l">합계</td><td class="num">'+won(allC)+'</td><td class="num">'+won(allAll)+'</td><td class="num '+cl(allPl)+'">'+sw(allPl)+'</td><td class="num '+cl(allPl)+'">'+(allC>0?spc(allPl/allC):'—')+'</td><td></td></tr></tfoot></table></div><p class="note">손익과 수익률은 매수금액이 입력된 항목만 계산합니다. 평가금액 합계에는 모두 포함됩니다. 주식은 위에서 고른 계좌 기준입니다.</p></div></div>';
  h+='<div class="grid2">'+chartCard('c1','평가금액 비중')+chartCard('c2','종목별 평가손익 (원)')+'</div>';
  h+='<div class="card"><h2>종목별 현황 ('+esc(S.acct)+')</h2><div class="scroll"><table><thead><tr><th>종목</th><th>수량</th><th>평균단가 (원)</th><th>평균단가 ($ 환산)</th><th>현재가</th><th>매수금액</th><th>평가금액</th><th>손익</th><th>수익률</th><th>본전까지</th><th>비중</th><th>판정</th></tr></thead><tbody>';
  H.forEach(function(x){var us=x.mkt==='US';
    h+='<tr class="'+(x.pl!==null&&x.pl<0?'neg-row':'')+'"><td class="l"><b>'+esc(x.tk)+'</b> <span class="pill">'+(us?'미국':'국내')+'</span></td><td class="num">'+x.qty.toLocaleString('ko-KR',{maximumFractionDigits:6})+'</td><td class="num">'+(x.hasCost?won(x.avgWon):'—')+'</td><td class="num">'+(x.hasCost&&us?'$'+x.avgUsd.toFixed(2):'—')+'</td>'
     +'<td><input class="n price" style="width:84px" data-tk="'+esc(x.tk)+'" type="number" step="any" min="0" value="'+(x.cur||'')+'" placeholder="'+(us?'$':'원')+'" aria-label="'+esc(x.tk)+' 현재가"'+(autoOn(x.tk)?' readonly title="자동 종가 사용 중"':'')+'></td>'
     +'<td class="num">'+(x.hasCost?won(x.cost):'—')+'</td><td class="num">'+(x.hasVal?won(x.valWon):'—')+'</td><td class="num '+cl(x.pl)+'">'+(x.pl===null?'—':sw(x.pl))+'</td><td class="num '+cl(x.ret)+'">'+(x.ret===null?'—':spc(x.ret))+'</td><td class="num">'+(x.breakeven===null?'—':spc(x.breakeven))+'</td><td class="num">'+(tv>0&&x.hasVal?pc(x.valWon/tv):'—')+'</td><td>'+judge(x)+'</td></tr>';});
  h+='</tbody><tfoot><tr><td class="l">합계 (입력 완료 종목)</td><td></td><td></td><td></td><td></td><td class="num">'+won(cost)+'</td><td class="num">'+won(val)+'</td><td class="num '+cl(pl)+'">'+sw(pl)+'</td><td class="num '+cl(ret)+'">'+spc(ret)+'</td><td class="num">'+(val>0?spc(cost/val-1):'—')+'</td><td></td><td></td></tr></tfoot></table></div><p class="note">현재가는 직접 입력합니다. 미국 종목은 달러, 국내 종목은 원입니다. 본전까지는 현재 평가금액이 매수금액이 되려면 필요한 상승률입니다.</p></div>';
  return '<div class="dash">'+hero+vMkt()+'<div class="dgrid"><div class="dmain">'+h.slice(hero.length+vMkt().length)+'</div><div class="dside">'+side+'</div></div></div>';
}
function chartCard(id,t){return '<div class="card"><h2>'+esc(t)+'</h2><div class="chartbox"><canvas id="'+id+'"></canvas></div></div>';}
function periodTable(g,labelFn,head){
  var cum=0;
  var h='<div class="card"><h2>'+esc(head)+'</h2><div class="scroll"><table><thead><tr><th>기간</th><th>거래</th><th>매수금액</th><th>매도금액</th><th>순매수</th><th>누적 순매수</th><th>실현손익</th><th>전기간 대비 실현손익</th></tr></thead><tbody>';
  g.forEach(function(x,i){var a=x.a;cum+=a.net;var pv=i>0?g[i-1].a.real:null;
    h+='<tr><td class="l">'+labelFn(x)+'</td><td class="num">'+a.n+'</td><td class="num">'+won(a.buy)+'</td><td class="num">'+won(a.sell)+'</td><td class="num">'+sw(a.net)+'</td><td class="num">'+sw(cum)+'</td><td class="num '+cl(a.real)+'">'+sw(a.real)+'</td><td class="num '+(pv===null?'':cl(a.real-pv))+'">'+(pv===null?'—':sw(a.real-pv))+'</td></tr>';});
  return h+'</tbody></table></div><p class="note">실현손익은 매도 시점의 이동평균 단가와 비교해 계산하며 수수료를 뺍니다. 기초 잔고는 매수 금액에 포함하지 않습니다.</p></div>';
}
function vRl(){
  var y=S.month.slice(0,4),t=rlYear(y),g=function(x){return +x;};
  var h='<section class="tiles">'+tile(y+'년 실현손익 합계 (합산 체크한 행)',sw(t.all)+'원','해외 '+sw(t.ovs)+' · 국내 '+sw(t.dom)+' · 배당·이자 '+sw(t.div)+(t.etc?' · 기타 '+sw(t.etc):''),cl(t.all))
   +tile('해외주식 실현손익',sw(t.ovs)+'원','양도세 과세 대상 (손익 통산)',cl(t.ovs))
   +tile('예상 양도세 (해외)',won(t.tax)+'원','공제 '+won(t.ded)+'원 · 세율 '+(num(S.set.taxRate)*100).toFixed(0)+'%')
   +tile('기본공제 남은 금액',won(Math.max(0,t.left))+'원',t.left<0?'공제 초과 '+won(-t.left)+'원':'이만큼 더 벌어도 세금 없음')+'</section>';
  h+='<div class="card"><h2>'+y+'년 실현손익 기록 (증권사 화면 기준)</h2><div class="scroll"><table style="min-width:1150px"><thead><tr><th>합산</th><th>연도</th><th class="l">출처 / 계좌</th><th>구분</th><th>실현손익 (원)</th><th>매도금액</th><th>매입금액</th><th>제비용</th><th class="l">메모</th><th></th></tr></thead><tbody>';
  S.rl.forEach(function(r){h+='<tr data-rid="'+r.id+'" class="'+(r.on?'':'off')+'"><td><input type="checkbox" data-rf="on"'+(r.on?' checked':'')+' aria-label="합산 포함"></td><td><input class="n" style="width:64px" data-rf="year" value="'+esc(r.year)+'" aria-label="연도"></td><td class="l"><input data-rf="src" value="'+esc(r.src)+'" style="width:230px" aria-label="출처"></td><td class="l"><select data-rf="kind" aria-label="구분">'+RKIND.map(function(k){return '<option'+(k===r.kind?' selected':'')+'>'+k+'</option>';}).join('')+'</select></td>'
    +'<td><input class="n" style="width:120px" data-rf="real" type="number" step="1" value="'+(r.real||'')+'" aria-label="실현손익"></td><td><input class="n" style="width:110px" data-rf="sell" type="number" step="1" value="'+(r.sell||'')+'" aria-label="매도금액"></td><td><input class="n" style="width:110px" data-rf="buy" type="number" step="1" value="'+(r.buy||'')+'" aria-label="매입금액"></td><td><input class="n" style="width:80px" data-rf="fee" type="number" step="1" value="'+(r.fee||'')+'" aria-label="제비용"></td>'
    +'<td class="l"><input data-rf="memo" value="'+esc(r.memo||'')+'" style="width:300px" aria-label="메모"></td><td><button class="ghost" type="button" data-rdel="'+r.id+'">삭제</button></td></tr>';});
  h+='</tbody></table></div><form class="form" id="rForm" style="margin-top:12px"><label class="f">연도<input id="rYear" value="'+y+'" required></label><label class="f" style="grid-column:span 2">출처 / 계좌<input id="rSrc" required></label><label class="f">구분<select id="rKind">'+RKIND.map(function(k){return '<option>'+k+'</option>';}).join('')+'</select></label><label class="f">실현손익 (원)<input id="rReal" class="n" type="number" step="1" required></label><label class="f">메모<input id="rMemo"></label><button class="pri" type="submit">행 추가</button></form>'
   +'<p class="note">합산 칸을 끄면 그 행은 합계와 세금 계산에서 빠집니다. 같은 거래가 여러 화면에 겹쳐 보일 수 있으니 중복 행은 끄세요. 증권사 실현손익은 매매손익에서 제비용을 뺀 값이고 체결일 기준입니다. 국내 상장주식은 소액주주 양도차익이 과세되지 않아 세금 계산에서 뺍니다. 예상 양도세는 해외주식 합계에서 기본공제를 빼고 세율을 곱한 참고값이며, 실제 신고는 환율과 취득가 기준이 달라 차이가 날 수 있습니다.</p></div>';
  return h;
}
function bindRl(){
  Array.prototype.forEach.call(document.querySelectorAll('tr[data-rid] [data-rf]'),function(e){e.onchange=function(){var id=+e.closest('tr').getAttribute('data-rid'),r=S.rl.filter(function(x){return x.id===id;})[0],f=e.getAttribute('data-rf');
    r[f]=f==='on'?e.checked:(f==='year'||f==='src'||f==='kind'||f==='memo')?e.value:num(e.value);save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-rdel]'),function(b){b.onclick=function(){var id=+b.getAttribute('data-rdel');S.rl=S.rl.filter(function(x){return x.id!==id;});save();render();};});
  var f=document.querySelector('#rForm');if(f)f.onsubmit=function(e){e.preventDefault();var id=Math.max.apply(null,[0].concat(S.rl.map(function(x){return x.id;})))+1;S.rl.push({id:id,year:v('rYear'),on:true,src:v('rSrc').trim(),kind:v('rKind'),real:num(v('rReal')),sell:0,buy:0,fee:0,memo:v('rMemo')});save();render();};
}
var LEV=['TQQQ','SOXL','TSLL','PLTU','TSLS','SNXX','KORU'];
function anaItems(x,tv,fxv){
  var us=x.mkt==='US',cur=x.cur>0?x.cur:0,curW=cur>0?(us?cur*fxv:cur):0,avg=x.hasCost?x.avgWon:0,it=[];
  var fmtP=function(w){return us?'$'+(w/fxv).toFixed(2)+' ('+won(w)+'원)':won(w)+'원';};
  // 1
  if(!x.hasCost||!x.hasVal){it.push(['현재 상태','평균단가나 현재가가 비어 있습니다. 신규 매수 탭이나 종목·평단 탭에서 입력하면 아래 분석이 채워집니다.']);return it;}
  it.push(['현재 상태','보유 '+x.qty.toLocaleString('ko-KR',{maximumFractionDigits:6})+' · 평단 '+fmtP(avg)+' · 현재가 '+fmtP(curW)+' · 평가손익 <b class="'+cl(x.pl)+'">'+sw(x.pl)+'원 ('+spc(x.ret)+')</b> · 포트폴리오 비중 '+(tv>0?pc(x.valWon/tv):'—')]);
  // 2
  if(x.ret>=0)it.push(['본전 조건','이미 평단 위입니다. 평단까지 여유는 '+spc(curW/avg-1)+'입니다. 이익 구간이라 아래 5번의 목표선을 미리 정해 두세요.']);
  else{var be=x.breakeven;it.push(['본전 조건','본전까지 현재가에서 <b>'+spc(be)+'</b> 올라야 합니다. 본전 가격은 '+fmtP(avg)+'입니다.'+(LEV.indexOf(x.tk.toUpperCase())>=0&&x.ret<=-0.3?' 레버리지 상품은 등락이 반복되면 기초지수가 제자리로 돌아와도 상품 가격은 덜 회복될 수 있어, 본전 기대치를 보수적으로 보세요.':'')]);}
  // 3
  var t3=[];
  if(curW>0&&curW<avg){[0.05,0.10,0.20].forEach(function(d){var T=avg*(1-d),xq=(x.cost-T*x.qty)/(T-curW);if(isFinite(xq)&&xq>0)t3.push('평단 −'+(d*100)+'% ('+fmtP(T)+') 만들기: '+xq.toLocaleString('ko-KR',{maximumFractionDigits:2})+'주 추가, 약 <b>'+won(xq*curW)+'원</b>');else t3.push('평단 −'+(d*100)+'%는 현재가가 목표 평단 위라 추가 매수로 만들 수 없습니다.');});
    var q1=1000000/curW,na=(x.cost+1000000)/(x.qty+q1);t3.push('참고: 지금가로 100만원 추가하면 평단 '+fmtP(na)+' ('+spc(na/avg-1)+')');}
  else if(curW>0)t3.push('현재가가 평단 위라 추가 매수하면 평단이 올라갑니다. 100만원 추가 시 평단 '+fmtP((x.cost+1000000)/(x.qty+1000000/curW))+'.');
  t3.push('정확한 수량 계산은 신규 매수 탭에서 단가와 수량을 넣어 보세요.');
  it.push(['평단 낮추기 (추가 매수 시나리오)',t3.join('<br>')]);
  // 4
  var t4=[],lev=LEV.indexOf(x.tk.toUpperCase())>=0;
  if(tv>0&&x.valWon/tv>=0.4)t4.push('비중 '+pc(x.valWon/tv)+'로 한 종목에 40% 이상입니다. 추가 매수보다 비중 낮추기를 먼저 보세요.');
  else if(tv>0&&x.valWon/tv>=0.25)t4.push('비중 '+pc(x.valWon/tv)+'로 큰 편입니다. 추가 매수 시 한 번에 몰지 말고 나눠서 하세요.');
  else t4.push('비중 '+(tv>0?pc(x.valWon/tv):'—')+'로 부담스러운 수준은 아닙니다.');
  if(lev)t4.push('레버리지·인버스 계열로 분류된 종목입니다. 하락장에서 손실이 커지고 오래 들고 가면 가격이 깎일 수 있으니 기간과 한도를 정해 두세요.');
  if(x.ret<=-0.5)t4.push('손실이 −50% 이하입니다. 같은 금액을 추가해도 본전에 필요한 상승이 크니, 추가 매수 한도를 따로 정해 두세요.');
  it.push(['위험·비중 점검',t4.join('<br>')]);
  // 5
  var lv=[['점검 (평단 −30%)',0.7],['본전 (평단)',1],['1차 목표 (평단 +10%)',1.1],['2차 목표 (평단 +20%)',1.2]];
  it.push(['기준 가격과 내 대응 메모',lv.map(function(a){return a[0]+': '+fmtP(avg*a[1]);}).join(' · ')+'<br><span class="note">가격선은 평단 기준 예시입니다. 아래 메모에 내 규칙을 적어 두세요.</span>']);
  return it;
}
function vAna(){
  var C=calc(),H=C.H,tv=0,fxv=num(S.set.fx)||1,loss=[],big=[],levV=0;
  H.forEach(function(x){tv+=x.valWon;if(LEV.indexOf(x.tk.toUpperCase())>=0)levV+=x.valWon;});
  H.forEach(function(x){if(x.ret!==null&&x.ret<0)loss.push(x);if(tv>0&&x.valWon/tv>=0.4)big.push(x);});
  loss.sort(function(a,b){return a.ret-b.ret;});
  var cash=num(S.set.cash);S.plans=S.plans||{};
  var h='<div class="card"><h2>현재 대응 요약 ('+esc(S.acct)+')</h2><div class="alert">'
   +'<div><b>1.</b> 손실 종목 '+loss.length+'개 / 전체 '+H.length+'개'+(loss.length?' · 가장 큰 손실: <b>'+esc(loss[0].tk)+'</b> <span class="num neg">'+spc(loss[0].ret)+'</span>':'')+'</div>'
   +'<div><b>2.</b> 레버리지·인버스 계열 비중 <span class="num">'+(tv>0?pc(levV/tv):'—')+'</span> ('+won(levV)+'원)</div>'
   +'<div><b>3.</b> 한 종목 40% 이상: '+(big.length?big.map(function(x){return '<b>'+esc(x.tk)+'</b> '+pc(x.valWon/tv);}).join(', '):'없음')+'</div>'
   +'<div><b>4.</b> 예수금 '+won(cash)+'원 · 주식 평가금액의 '+(tv>0?pc(cash/tv):'—')+'</div>'
   +'<div><b>5.</b> 추가 매수 전에 아래 종목별 1~5번을 읽고, 내 대응 메모에 규칙을 적어 두세요.</div></div></div>';
  H.slice().sort(function(a,b){return (a.ret===null?9:a.ret)-(b.ret===null?9:b.ret);}).forEach(function(x){
    var it=anaItems(x,tv,fxv);
    h+='<div class="card"><h2>'+esc(x.tk)+' <span class="pill">'+(x.mkt==='US'?'미국':'국내')+'</span> '+judge(x)+'</h2><ol class="ana">'
      +it.map(function(a,i){return '<li><b>'+(i+1)+'. '+a[0]+'</b><div>'+a[1]+'</div></li>';}).join('')+'</ol>'
      +'<label class="f" style="margin-top:8px">내 대응 메모<textarea data-plan="'+esc(x.tk)+'" rows="3" style="width:100%" placeholder="예: 평단 −20%까지 2회 나눠 매수, 본전 도달 시 절반 정리">'+esc(S.plans[x.tk]||'')+'</textarea></label></div>';});
  if(!H.length)h+='<div class="card"><p class="note">보유 종목이 없습니다.</p></div>';
  return h+'<p class="note">규칙에 따라 계산한 참고 자료이며 매수·매도 권유가 아닙니다. 레버리지 분류 종목은 코드의 LEV 목록 기준입니다.</p>';
}
function bindAna(){Array.prototype.forEach.call(document.querySelectorAll('textarea[data-plan]'),function(t){t.onchange=function(){S.plans[t.getAttribute('data-plan')]=t.value;save();};});}
function vWk(){
  var C=calc(),ev=C.ev.filter(function(e){return mkey(e.date)===S.month;}),g=groupEv(ev,function(e){return weekStart(e.date);});
  if(!g.length)return '<div class="card">이 달에는 매수·매도 기록이 없습니다. 일자별 거래 탭에서 추가하세요.</div>';
  return '<div class="grid2">'+chartCard('c1','주차별 순매수 (원)')+chartCard('c2','주차별 실현손익 (원)')+'</div>'
   +periodTable(g,function(x){var e=pdate(x.k);e.setUTCDate(e.getUTCDate()+6);return x.k.slice(5)+' ~ '+iso(e).slice(5);},S.month+' 주간 분석 (월요일 시작)');
}
function vMo(){
  var C=calc(),g=groupEv(C.ev,function(e){return mkey(e.date);}).filter(function(x){return x.k<=S.month;}).slice(-12);
  if(!g.length)return '<div class="card">매수·매도 기록이 없습니다.</div>';
  return '<div class="grid2">'+chartCard('c1','월별 매수금액과 매도금액 (원)')+chartCard('c2','월별 실현손익 (원)')+'</div>'+periodTable(g,function(x){return x.k;},'월간 분석 (최근 12개월)');
}

function tradeFormHtml(){
  var tks=[];S.trades.forEach(function(t){if(t.mkt!=='CR'&&tks.indexOf(t.tk)<0)tks.push(t.tk);});
  var A=accts();
  var h='<div class="card"><h2>거래 입력</h2><form class="form" id="trForm">'
   +'<label class="f">날짜<input id="tDate" type="date" required value="'+today()+'"></label>'
   +'<label class="f">계좌<select id="tAcct">'+A.map(function(a){return '<option>'+esc(a)+'</option>';}).join('')+'</select></label>'
   +'<label class="f">구분<select id="tSide"><option>매수</option><option>매도</option></select></label>'
   +'<label class="f">시장<select id="tMkt"><option value="US">미국 ($)</option><option value="KR">국내 (원)</option></select></label>'
   +'<label class="f">종목<input id="tTk" list="tkList" required></label><datalist id="tkList">'+tks.map(function(t){return '<option value="'+esc(t)+'">';}).join('')+'</datalist>'
   +'<label class="f">단가<input id="tPrice" class="n" type="number" step="any" min="0" required></label>'
   +'<label class="f">수량<input id="tQty" class="n" type="number" step="any" min="0" required></label>'
   +'<label class="f">환율 (비우면 현재)<input id="tFx" class="n" type="number" step="0.1" min="0"></label>'
   +'<label class="f">수수료 (원)<input id="tFee" class="n" type="number" step="1" min="0"></label>'
   +'<label class="f">메모<input id="tMemo"></label><button class="pri" type="submit">추가</button></form>'
   +'<p class="note">매수하면 이동평균으로 평균단가가 다시 계산됩니다. 매도하면 그때의 평균단가와 비교해 실현손익이 나옵니다.</p></div>';
  return h;
}
function vDay(){
  var h=tradeFormHtml();
  h+='<div class="card"><h2>거래 붙여넣기</h2><textarea id="csv" placeholder="날짜,계좌,구분,시장,종목,단가,수량,환율,수수료&#10;2026-11-26,내 계좌,매수,US,TQQQ,41.5,10,1350,0"></textarea><div class="bar" style="margin-top:8px"><button id="csvBtn" type="button" class="pri">붙여넣은 줄 추가</button><span class="sub" id="csvMsg"></span></div></div>';
  var rows=S.trades.filter(function(t){return t.mkt!=='CR'&&mkey(t.date)===S.month&&(S.acct==='전체'||t.acct===S.acct);}).sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:b.id-a.id;});
  h+='<div class="card"><h2>'+esc(S.month)+' 거래 내역 ('+rows.length+'건)</h2><div class="scroll" style="max-height:520px;overflow-y:auto"><table><thead><tr><th>날짜</th><th>계좌</th><th>구분</th><th>종목</th><th>단가</th><th>수량</th><th>환율</th><th>금액 (원)</th><th>수수료</th><th>메모</th><th></th></tr></thead><tbody>';
  rows.forEach(function(t){var fx=t.mkt==='US'?(num(t.fx)||num(S.set.fx)):1;
    h+='<tr><td class="l num">'+esc(t.date)+'</td><td class="l">'+esc(t.acct)+'</td><td class="l"><span class="pill'+(t.side==='매도'?' bad':'')+'">'+esc(t.side)+'</span></td><td class="l"><b>'+esc(t.tk)+'</b></td><td class="num">'+(t.mkt==='US'?'$':'')+num(t.price).toLocaleString('en-US',{maximumFractionDigits:4})+'</td><td class="num">'+num(t.qty).toLocaleString('ko-KR',{maximumFractionDigits:6})+'</td><td class="num">'+(t.mkt==='US'?won(fx):'—')+'</td><td class="num">'+won(num(t.price)*num(t.qty)*fx)+'</td><td class="num">'+won(num(t.fee))+'</td><td class="l">'+esc(t.memo||'')+'</td><td><button class="ghost" type="button" data-del="'+t.id+'">삭제</button></td></tr>';});
  return h+'</tbody></table></div></div>';
}
function vMsum(){
  var C=calc(),ms=[];for(var i=5;i>=0;i--)ms.push(addMonth(S.month,-i));
  var tks=[];C.H.forEach(function(x){tks.push(x.tk);});C.ev.forEach(function(e){if(tks.indexOf(e.tk)<0)tks.push(e.tk);});
  function block(title,pick,color){
    var h='<div class="card"><h2>'+esc(title)+'</h2><div class="scroll"><table><thead><tr><th>종목</th>'+ms.map(function(m){return '<th>'+m+'</th>';}).join('')+'<th>6개월 합계</th></tr></thead><tbody>';
    tks.forEach(function(t){h+='<tr><td class="l"><b>'+esc(t)+'</b></td>';var tot=0,any=false;
      ms.forEach(function(m){var es=C.ev.filter(function(e){return e.tk===t&&mkey(e.date)===m;});var x=pick(flows(es));if(es.length)any=true;tot+=x;h+='<td class="num '+(es.length&&color?cl(x):'')+'">'+(es.length?sw(x):'—')+'</td>';});
      h+='<td class="num '+(color?cl(tot):'')+'"><b>'+(any?sw(tot):'—')+'</b></td></tr>';});
    var tt=0;h+='</tbody><tfoot><tr><td class="l">전체</td>';
    ms.forEach(function(m){var x=pick(flows(C.ev.filter(function(e){return mkey(e.date)===m;})));tt+=x;h+='<td class="num '+(color?cl(x):'')+'">'+sw(x)+'</td>';});
    return h+'<td class="num '+(color?cl(tt):'')+'">'+sw(tt)+'</td></tr></tfoot></table></div></div>';
  }
  return block('종목 × 월 실현손익 (원)',function(a){return a.real;},true)+block('종목 × 월 순매수 (원)',function(a){return a.net;},false);
}
function vItems(){
  var h='';
  h+='<div class="card"><h2>보유 잔고 수정 (평균단가와 수량)</h2><div class="scroll"><table><thead><tr><th>계좌</th><th>종목</th><th>시장</th><th>평균단가 ($)</th><th>평균단가 (원)</th><th>수량</th><th>환율</th><th>매수금액 (원)</th><th></th></tr></thead><tbody>';
  S.trades.forEach(function(t){if(t.side!=='기초'||t.mkt==='CR')return;
    var us=t.mkt==='US',fx=us?(num(t.fx)||num(S.set.fx)):1;
    h+='<tr data-id="'+t.id+'" data-us="'+(us?1:0)+'"><td class="l">'+esc(t.acct)+'</td><td class="l"><b>'+esc(t.tk)+'</b></td><td class="l">'+(us?'미국':'국내')+'</td>'
     +'<td>'+(us?'<input class="n" style="width:110px" data-f="usd" type="number" step="any" min="0" value="'+(t.price?+num(t.price).toFixed(4):'')+'" aria-label="평균단가 달러">':'—')+'</td>'
     +'<td><input class="n" style="width:120px" data-f="krw" type="number" step="any" min="0" value="'+(t.price?Math.round(num(t.price)*fx):'')+'" aria-label="평균단가 원"></td>'
     +'<td><input class="n" style="width:110px" data-f="qty" type="number" step="any" min="0" value="'+(t.qty||'')+'" aria-label="수량"></td>'
     +'<td>'+(us?'<input class="n" style="width:80px" data-f="fx" type="number" step="0.1" value="'+(t.fx||'')+'" placeholder="'+num(S.set.fx)+'" aria-label="환율">':'—')+'</td>'
     +'<td class="num" data-o="amt">'+(t.price?won(num(t.price)*num(t.qty)*fx):'—')+'</td>'
     +'<td><button class="ghost" type="button" data-del="'+t.id+'">삭제</button></td></tr>';});
  h+='</tbody></table></div><p class="note">달러나 원 어느 쪽을 입력해도 다른 쪽이 환율로 자동 계산됩니다. 환율 칸을 비우면 설정의 현재 환율(예: '+won(S.set.fx)+'원)을 씁니다.</p></div>';
  h+='<div class="card"><h2>기초 잔고 추가</h2><form class="form" id="baseForm"><label class="f">계좌<input id="bAcct" list="acctList" value="내 계좌" required></label><datalist id="acctList">'+accts().map(function(a){return '<option value="'+esc(a)+'">';}).join('')+'</datalist><label class="f">시장<select id="bMkt"><option value="US">미국 ($)</option><option value="KR">국내 (원)</option></select></label><label class="f">종목<input id="bTk" required></label><label class="f">평균단가<input id="bP" class="n" type="number" step="any" min="0" required></label><label class="f">수량<input id="bQ" class="n" type="number" step="any" min="0" required></label><label class="f">환율<input id="bFx" class="n" type="number" step="0.1"></label><button class="pri" type="submit">추가</button></form></div>';
  return h;
}
function dow(d){return '일월화수목금토'[pdate(d).getUTCDay()];}
function qtyTxt(x){return num(x).toLocaleString('ko-KR',{maximumFractionDigits:6});}
function vNotes(){
  var C=calc(),jt=S.jtab||'ALL';
  var chips='<div class="bar" style="margin-bottom:2px"><button type="button" data-jt="ALL" class="'+(jt==='ALL'?'pri':'')+'">일자별 전체</button>'
   +C.H.map(function(x){return '<button type="button" data-jt="'+esc(x.tk)+'" class="'+(jt===x.tk?'pri':'')+'">'+esc(x.tk)+'</button>';}).join('')+'</div>';
  if(jt==='ALL')return chips+vJournalAll(C);
  var h0=C.H.filter(function(x){return x.tk===jt;})[0];
  if(!h0){S.jtab='ALL';return chips+vJournalAll(C);}
  return chips+vJournalStock(h0);
}
function vJournalAll(C){
  var m=S.month,ev=C.ev.filter(function(e){return mkey(e.date)===m;}),g=groupEv(ev,function(e){return e.date;});
  var dates=g.map(function(x){return x.k;});
  Object.keys(S.memos||{}).forEach(function(d){if(mkey(d)===m&&dates.indexOf(d)<0)dates.push(d);});
  dates.sort();
  var f=flows(ev),buyDays=0;g.forEach(function(x){if(x.a.buy>0)buyDays++;});
  var h='<section class="tiles">'+tile(m+' 총 매수',won(f.buy)+'원','매수한 날 '+buyDays+'일')+tile(m+' 총 매도',won(f.sell)+'원','')+tile('순매수',sw(f.net)+'원','')+tile('실현손익',sw(f.real)+'원','',cl(f.real))+tile('하루 평균 매수',won(buyDays?f.buy/buyDays:0)+'원','매수한 날 기준')+'</section>';
  h+=tradeFormHtml();
  h+='<div class="card"><h2>'+esc(m)+' 일자별 매매일지 ('+esc(S.acct)+')</h2><div class="scroll"><table style="min-width:980px"><thead><tr><th>날짜</th><th>매수 금액</th><th>매도 금액</th><th>순매수</th><th>실현손익</th><th>월 누적 매수</th><th class="l">거래 내역</th><th class="l">메모</th></tr></thead><tbody>';
  var cum=0;
  dates.forEach(function(d){
    var x=g.filter(function(y){return y.k===d;})[0],a=x?x.a:{buy:0,sell:0,net:0,real:0};cum+=a.buy;
    var chips2=x?x.ev.map(function(e){var us=e.mkt==='US';return '<span class="pill'+(e.side==='매도'?' bad':'')+'" style="margin:1px 3px 1px 0">'+esc(e.tk)+' '+e.side+' '+won(e.side==='매수'?e.buy:e.sell)+'원 · '+qtyTxt(e.q)+'주 @ '+(us?'$'+num(e.p).toLocaleString('en-US',{maximumFractionDigits:2}):won(e.p)+'원')+'</span>';}).join(''):'';
    h+='<tr><td class="l num">'+esc(d.slice(5))+' ('+dow(d)+')</td><td class="num '+(a.buy?'strong':'')+'">'+(a.buy?won(a.buy):'—')+'</td><td class="num">'+(a.sell?won(a.sell):'—')+'</td><td class="num">'+(a.buy||a.sell?sw(a.net):'—')+'</td><td class="num '+cl(a.real)+'">'+(a.sell?sw(a.real):'—')+'</td><td class="num">'+(cum?won(cum):'—')+'</td><td class="l" style="white-space:normal;min-width:260px">'+chips2+'</td><td class="l"><input data-memo="'+esc(d)+'" value="'+esc((S.memos||{})[d]||'')+'" style="width:220px" placeholder="메모" aria-label="'+esc(d)+' 메모"></td></tr>';});
  if(!dates.length)h+='<tr><td class="l" colspan="8">이 달에는 기록이 없습니다. 위 입력란에서 매수나 매도를 추가하세요.</td></tr>';
  h+='</tbody></table></div><p class="note">종목 버튼을 누르면 그 종목의 매수 내역과 평단 계산기가 나옵니다.</p></div>';
  return h;
}
function ledger(tk){
  var us0=null,tr=S.trades.filter(function(t){return t.tk.toUpperCase()===tk&&(t.mkt==='CR'||S.acct==='전체'||t.acct===S.acct);}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:(ORD[a.side]-ORD[b.side])||(a.id-b.id);});
  var q=0,cU=0,cW=0,rows=[];
  tr.forEach(function(t){
    var us=t.mkt==='US',fx=us?(num(t.fx)||num(S.set.fx)):1,tq=num(t.qty),p=num(t.price),amtU=us?p*tq:0,amtW=p*tq*fx,real=null;
    if(t.side==='매도'){var sq=Math.min(tq,q),au=q>0?cU/q:0,aw=q>0?cW/q:0;real=p*sq*fx-aw*sq-num(t.fee);cU-=au*sq;cW-=aw*sq;q-=sq;if(q<1e-9){q=0;cU=0;cW=0;}}
    else{q+=tq;if(p>0){cU+=amtU;cW+=amtW+num(t.fee);}}
    rows.push({t:t,us:us,fx:fx,amtU:amtU,amtW:amtW,q:q,cU:cU,cW:cW,avgU:q>0?cU/q:0,avgW:q>0?cW/q:0,real:real});
  });
  return {rows:rows,q:q,cU:cU,cW:cW,us:rows.length?rows[0].us:true};
}
var jsim={};
function vJournalStock(h0){
  var tk=h0.tk,L=ledger(tk),us=h0.mkt==='US',fxb=num(S.set.fx),cur=px(tk);
  var avgU=L.q>0?L.cU/L.q:0,avgW=L.q>0?L.cW/L.q:0;
  var valU=us?cur*L.q:0,valW=cur>0?(us?cur*fxb:cur)*L.q:0;
  var plU=valU-L.cU,plW=valW-L.cW;
  function row(k,val,c){return '<tr><td class="l">'+k+'</td><td class="num '+(c||'')+'" style="text-align:right">'+val+'</td></tr>';}
  var h='<div class="grid2"><div class="card"><h2>'+esc(tk)+' 기본 입력</h2><div class="form"><label class="f">현재가 ('+(us?'$':'원')+')<input id="jCur" class="n" type="number" step="any" min="0" value="'+(cur||'')+'"'+(autoOn(tk)?' readonly title="자동 종가 사용 중"':'')+'></label><label class="f">기준 환율 (원/$)<input id="jFx" class="n" type="number" step="0.1" value="'+fxb+'"></label></div>'
   +'<h2 style="margin-top:16px">현재 보유 요약</h2><table style="min-width:0"><tbody>'
   +row('총 수량 (주)',qtyTxt(L.q))
   +(us?row('총 매수금액 ($)','$'+L.cU.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})):'')
   +row('총 매수금액 (원)',won(L.cW))
   +(us?row('<b>평단가 ($)</b>','<b>$'+avgU.toFixed(2)+'</b>','strong'):'')
   +row('<b>평단가 (원, 매수 당시 환율 반영)</b>','<b>'+won(avgW)+'</b>','strong')
   +(us?row('평단가 (원, 기준환율로 환산)',won(avgU*fxb)):'')
   +(us&&cur>0?row('평가금액 ($)','$'+valU.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})):'')
   +(cur>0?row('평가금액 (원, 기준환율)',won(valW)):'')
   +(us&&cur>0&&L.cU>0?row('평가손익 ($)',(plU>=0?'+$':'-$')+Math.abs(plU).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}),cl(plU)):'')
   +(cur>0&&L.cW>0?row('<b>평가손익 (원)</b>','<b>'+sw(plW)+'</b>',cl(plW)):'')
   +(us&&cur>0&&L.cU>0?row('수익률 (달러 기준)',spc(plU/L.cU),cl(plU)):'')
   +(cur>0&&L.cW>0?row('수익률 (원화 기준)',spc(plW/L.cW),cl(plW)):'')
   +(cur>0&&L.cU+L.cW>0?row('본전까지 필요 상승률',spc((us?L.cU/valU:L.cW/valW)-1)):'')
   +'</tbody></table></div>'
   +'<div class="card"><h2>추가 매수 시뮬레이터 (사기 전에 평단이 얼마가 되는지)</h2><div class="form"><label class="f">추가 매수 단가 ('+(us?'$':'원')+')<input id="jP" class="n" type="number" step="any" min="0"></label><label class="f">추가 매수 수량 (주)<input id="jQ" class="n" type="number" step="any" min="0"></label>'+(us?'<label class="f">매수 환율 (비우면 기준환율)<input id="jF" class="n" type="number" step="0.1" min="0"></label>':'')+'</div>'
   +'<table style="min-width:0;margin-top:12px"><tbody>'
   +row('추가 매수금액 (원)','<span id="jo-amt">—</span>')+(us?row('매수 후 평단가 ($)','<span id="jo-au" class="strong">—</span>'):'')+row('매수 후 평단가 (원)','<span id="jo-aw" class="strong">—</span>')+(us?row('평단 변화 ($)','<span id="jo-du">—</span>'):'')+row('평단 변화율','<span id="jo-dp">—</span>')+row('매수 후 평가손익 (원)','<span id="jo-pl">—</span>')+row('매수 후 본전 필요 상승률','<span id="jo-be">—</span>')
   +'</tbody></table></div></div>';
  h+='<div class="card"><h2>'+esc(tk)+' 매수 내역 (한 줄에 한 번씩, 맨 위 줄은 기존 보유 합산)</h2><div class="scroll"><table style="min-width:1250px"><thead><tr><th>날짜</th><th>구분</th><th>구매단가 ('+(us?'$':'원')+')</th><th>수량 (주)</th>'+(us?'<th>환율 (원/$)</th><th>적용 환율</th><th>매수금액 ($)</th>':'')+'<th>매수금액 (원)</th><th>누적 수량</th>'+(us?'<th>누적 매수 ($)</th>':'')+'<th>누적 매수 (원)</th>'+(us?'<th>평단가 ($)</th>':'')+'<th>평단가 (원)</th><th>실현손익</th><th></th></tr></thead><tbody>';
  L.rows.forEach(function(r){var t=r.t;
    h+='<tr data-jid="'+t.id+'"><td class="l"><input type="date" data-jf="date" value="'+esc(t.date)+'" aria-label="날짜"></td><td class="l"><span class="pill'+(t.side==='매도'?' bad':'')+'">'+(t.side==='기초'?'기존 보유':t.side)+'</span>'+(S.acct==='전체'?' <span class="sub">'+esc(t.acct)+'</span>':'')+'</td>'
     +'<td><input class="n" style="width:96px" data-jf="price" type="number" step="any" min="0" value="'+(t.price?+num(t.price).toFixed(4):'')+'" aria-label="구매단가"></td><td><input class="n" style="width:100px" data-jf="qty" type="number" step="any" min="0" value="'+(t.qty||'')+'" aria-label="수량"></td>'
     +(us?'<td><input class="n" style="width:76px" data-jf="fx" type="number" step="0.1" value="'+(t.fx||'')+'" placeholder="기준" aria-label="환율"></td><td class="num">'+won(r.fx)+'</td><td class="num">'+(r.amtU?'$'+r.amtU.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—')+'</td>':'')
     +'<td class="num">'+(r.amtW?won(r.amtW):'—')+'</td><td class="num">'+qtyTxt(r.q)+'</td>'+(us?'<td class="num">$'+r.cU.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+'</td>':'')+'<td class="num">'+won(r.cW)+'</td>'+(us?'<td class="num strong">'+(r.q>0?'$'+r.avgU.toFixed(2):'—')+'</td>':'')+'<td class="num strong">'+(r.q>0?won(r.avgW):'—')+'</td><td class="num '+cl(r.real||0)+'">'+(r.real===null?'—':sw(r.real))+'</td><td><button class="ghost" type="button" data-jdel="'+t.id+'">삭제</button></td></tr>';});
  var acct=S.acct!=='전체'?S.acct:(Object.keys(h0.accts)[0]||'내 계좌');
  h+='<tr class="addrow"><td class="l"><input id="aDate" type="date" value="'+today()+'" aria-label="새 거래 날짜"></td><td class="l"><select id="aSide"><option>매수</option><option>매도</option></select></td><td><input id="aP" class="n" style="width:96px" type="number" step="any" min="0" aria-label="새 거래 단가"></td><td><input id="aQ" class="n" style="width:100px" type="number" step="any" min="0" aria-label="새 거래 수량"></td>'+(us?'<td><input id="aF" class="n" style="width:76px" type="number" step="0.1" placeholder="기준" aria-label="새 거래 환율"></td><td></td><td></td>':'')+'<td colspan="'+(us?7:4)+'" class="l"><button id="aBtn" class="pri" type="button">이 줄 추가 ('+esc(acct)+')</button> <span class="sub" id="aMsg"></span></td></tr>';
  h+='</tbody></table></div><p class="note">환율을 비우면 기준 환율을 씁니다. 매도 줄은 그 시점의 평단과 비교해 실현손익을 계산하고 평단은 그대로 둡니다.</p></div>';
  return h;
}
function bindJournal(){
  var q=function(s,f){var e=document.querySelector(s);if(e)f(e);};
  Array.prototype.forEach.call(document.querySelectorAll('[data-jt]'),function(b){b.onclick=function(){S.jtab=b.getAttribute('data-jt');save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('input[data-memo]'),function(e){e.onchange=function(){S.memos[e.getAttribute('data-memo')]=e.value;save();};});
  var jt=S.jtab||'ALL';if(jt==='ALL')return;
  var h0=calc().H.filter(function(x){return x.tk===jt;})[0];if(!h0)return;
  q('#jCur',function(e){e.onchange=function(){S.prices[jt]=num(e.value);save();render();};});
  q('#jFx',function(e){e.onchange=function(){S.set.fx=num(e.value)||FX0;save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('tr[data-jid] [data-jf]'),function(e){e.onchange=function(){
    var id=+e.closest('tr').getAttribute('data-jid'),t=S.trades.filter(function(x){return x.id===id;})[0],f=e.getAttribute('data-jf');
    t[f]=f==='date'?e.value:num(e.value);save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-jdel]'),function(b){b.onclick=function(){var id=+b.getAttribute('data-jdel');S.trades=S.trades.filter(function(x){return x.id!==id;});save();render();};});
  q('#aBtn',function(b){b.onclick=function(){
    var p=num(v('aP')),qq=num(v('aQ'));if(!(p>0&&qq>0)){document.getElementById('aMsg').textContent='단가와 수량을 입력하세요';return;}
    var acct=S.acct!=='전체'?S.acct:(Object.keys(h0.accts)[0]||'내 계좌'),us=h0.mkt==='US';
    S.trades.push({id:S.nextId.trades++,date:v('aDate')||today(),acct:acct,mkt:h0.mkt,tk:jt,side:v('aSide'),price:p,qty:qq,fx:us?num(v('aF')):0,fee:0,memo:''});save();render();};});
  var us=h0.mkt==='US',L=ledger(jt);
  function simUpdate(){
    var p=num(v('jP')),qq=num(v('jQ')),f=us?(num(v('jF'))||num(S.set.fx)):1,fb=num(S.set.fx),cur=px(jt);
    function set(id,t,c){var e=document.getElementById(id);if(e){e.textContent=t;e.className=c||'';}}
    if(!(p>0&&qq>0)||L.cW<=0){['jo-amt','jo-au','jo-aw','jo-du','jo-dp','jo-pl','jo-be'].forEach(function(i){set(i,'—');});return;}
    var addW=p*qq*f,addU=us?p*qq:0,nq=L.q+qq,ncU=L.cU+addU,ncW=L.cW+addW,nau=ncU/nq,naw=ncW/nq,oaw=L.cW/L.q,oau=L.cU/L.q;
    set('jo-amt',won(addW)+'원');set('jo-au','$'+nau.toFixed(2),'strong');set('jo-aw',won(naw)+'원','strong');set('jo-du',(nau-oau>=0?'+':'-')+'$'+Math.abs(nau-oau).toFixed(2));set('jo-dp',spc(naw/oaw-1),naw<oaw?'pos':'');
    if(cur>0){var vW=(us?cur*fb:cur)*nq,vU=us?cur*nq:0;set('jo-pl',sw(vW-ncW)+'원',cl(vW-ncW));set('jo-be',spc((us?ncU/vU:ncW/vW)-1));}else{set('jo-pl','현재가 입력 필요');set('jo-be','—');}
  }
  ['jP','jQ','jF'].forEach(function(id){q('#'+id,function(e){e.oninput=simUpdate;});});simUpdate();
}
function vSet(){
  return '<div class="card"><h2>기본값</h2><div class="form"><label class="f">종가 자동 반영<select id="sAuto"><option value="1"'+(S.set.auto===true?' selected':'')+'>켜기</option><option value="0"'+(S.set.auto!==true?' selected':'')+'>끄기 (직접 입력)</option></select></label><label class="f">환율 (원/달러)<input id="sFx" class="n" type="number" step="0.1" value="'+S.set.fx+'"></label><label class="f">예수금 (원)<input id="sCash" class="n" type="number" step="1" value="'+S.set.cash+'"></label><label class="f">대출 (원)<input id="sLoan" class="n" type="number" step="1" value="'+S.set.loan+'"></label><label class="f">양도세율 (%)<input id="sTax" class="n" type="number" step="0.1" value="'+(S.set.taxRate*100)+'"></label><label class="f">기본공제 (원)<input id="sDed" class="n" type="number" step="1" value="'+S.set.deduct+'"></label></div><p class="note">예수금은 토스 화면의 현금성 대기자산 값을 넣어 둔 것이니 실제 금액으로 고치세요. 환율을 바꾸면 미국 종목 평가금액이 다시 계산됩니다.</p></div>'
   +'<div class="card"><h2>실시간 시세</h2><label class="f" style="flex-direction:row;gap:8px;align-items:center"><input type="checkbox" id="liveChk"'+(S.set.live===false?'':' checked')+'> 야후 파이낸스 시세를 열 때와 1분마다 자동 반영</label><label class="f" style="margin-top:10px">시세 서버 주소 (선택)<input id="apiUrl" value="'+esc(S.set.api||'')+'" placeholder="https://내사이트.pages.dev"></label><p class="note">삼성전자, SK하이닉스, 현대차, 나스닥100, S&P500은 하이퍼리퀴드(trade.xyz)의 24시간 선물 가격을 그대로 쓰고 달러는 원/달러 환율로 바꿉니다. 코스피와 코스닥 같은 지수는 야후 파이낸스에서 가져옵니다. 미국 종목, 코인(원화), 달러 환율을 가져와 현재가와 환율 칸을 덮어씁니다. 가져가는 정보는 티커 이름뿐이고 보유 수량이나 금액은 보내지 않습니다. 정규장 기준 가격이며 프리마켓이나 애프터마켓 가격은 아닙니다. 국내 종목은 직접 입력합니다. 이 기능은 GitHub 주소나 내려받은 파일에서 작동하고 Claude 안에서 여는 페이지에서는 막혀 있을 수 있습니다.</p></div>'
   +'<div class="card"><h2>데이터</h2><div class="bar"><button id="resetBtn" type="button">토스 화면 기준 값으로 되돌리기</button></div><p class="note" id="armMsg"></p><h2 style="margin-top:12px">백업과 복원</h2><textarea id="backup" aria-label="백업"></textarea><div class="bar" style="margin-top:8px"><button id="copyBtn" type="button">복사</button><button id="loadBtn" type="button">붙여넣은 내용 불러오기</button><span class="sub" id="bkMsg"></span></div></div>';
}
function vHelp(){
  return '<div class="card help"><h2>사용 방법</h2><ol><li>종목·평단 탭에서 현재 보유 종목의 평균단가와 수량을 확인하고 고칩니다.</li><li>대시보드의 현재가 칸에 종목별 현재가를 넣으면 평가금액과 손익이 계산됩니다.</li><li>사고 팔 때마다 일자별 거래 탭에 입력합니다. 평균단가와 실현손익이 자동으로 이어집니다.</li><li>주간·월간 분석과 월별 집계에서 순매수와 실현손익 흐름을 봅니다.</li></ol>'
   +'<p><b>평균단가</b>는 이동평균입니다. 매수하면 (기존 매수금액 + 새 매수금액) ÷ (기존 수량 + 새 수량)으로 바뀌고, 매도해도 평균단가는 그대로입니다.</p><p><b>예상 양도세</b>는 선택한 해의 해외 주식 실현손익(내 계좌)에서 기본공제를 빼고 세율을 곱한 참고 값입니다. 손실은 다음 해로 넘어가지 않습니다. 실제 신고 금액은 증권사 자료로 확인하세요.</p><p>현재가는 직접 입력한 값이고 실시간 시세가 아닙니다. 투자 권유가 아니라 기록용 도구입니다. 데이터는 이 페이지에 로그인한 계정에 저장됩니다.</p></div>';
}


/* ---------- 신규 매수 계산기 ---------- */
var simH={};
function simCalc(h,sm){
  var fx=num(S.set.fx),us=h.mkt==='US';
  var krw=num(sm.krw),usd=num(sm.usd),q=num(sm.qty);
  var p=us?(krw>0?krw:usd*fx):krw;
  var cur=px(h.tk),curWon=cur>0?(us?cur*fx:cur):0;
  var r={p:p,q:q,ok:false,curWon:curWon};
  if(!h.hasCost||!(p>0)||!(q>0))return r;
  var nq=h.qty+q,nc=h.cost+p*q,navg=nc/nq,val=curWon*nq;
  r.ok=true;r.nq=nq;r.nc=nc;r.navg=navg;r.navgUsd=us?navg/fx:0;r.add=p*q;r.diff=navg/h.avgWon-1;
  r.val=curWon>0?val:0;r.pl=curWon>0?val-nc:null;r.ret=(r.pl!==null&&nc>0)?r.pl/nc:null;r.be=curWon>0?nc/val-1:null;
  return r;
}
function vBuy(){
  var C=calc(),H=C.H;simH={};
  var h='<div class="card"><h2>신규 매수 계산기 ('+esc(S.acct)+')</h2><p class="note" style="margin:0 0 10px">매수 단가는 달러와 원화 중 어느 쪽에 입력해도 다른 쪽이 자동으로 채워집니다. 새 평균단가, 총 투자금, 손익이 바로 계산됩니다. 마음에 들면 "거래로 기록"을 눌러 장부에 반영하세요.</p><div class="scroll"><table class="wide"><thead><tr><th>종목</th><th>보유 수량</th><th>현재 평단 (원)</th><th>현재 평단 ($)</th><th>현재가</th><th>현재 손익</th><th class="grp">신규 매수 단가 ($)</th><th class="grp">신규 매수 단가 (원)</th><th class="grp">신규 수량</th><th>새 평단 (원)</th><th>새 평단 ($)</th><th>평단 변화</th><th>추가 투입 (원)</th><th>총 수량</th><th>총 투자금</th><th>평가금액</th><th>예상 손익</th><th>예상 수익률</th><th>본전까지</th><th></th></tr></thead><tbody>';
  H.forEach(function(x){
    simH[x.tk]=x;var us=x.mkt==='US',sm=S.sim[x.tk]||{};
    h+='<tr data-tk="'+esc(x.tk)+'"><td class="l"><b>'+esc(x.tk)+'</b> <span class="pill">'+(us?'미국':'국내')+'</span></td>'
     +'<td class="num">'+x.qty.toLocaleString('ko-KR',{maximumFractionDigits:6})+'</td><td class="num">'+(x.hasCost?won(x.avgWon):'—')+'</td><td class="num">'+(x.hasCost&&us?'$'+x.avgUsd.toFixed(2):'—')+'</td>'
     +'<td><input class="n" style="width:84px" data-s="cur" type="number" step="any" min="0" value="'+(x.cur||'')+'" placeholder="'+(us?'$':'원')+'" aria-label="'+esc(x.tk)+' 현재가"'+(autoOn(x.tk)?' readonly title="자동 종가 사용 중"':'')+'></td>'
     +'<td class="num '+cl(x.pl)+'">'+(x.pl===null?'—':sw(x.pl)+' ('+spc(x.ret)+')')+'</td>'
     +'<td class="grp">'+(us?'<input class="n" style="width:92px" data-s="usd" type="number" step="any" min="0" value="'+(sm.usd?+num(sm.usd).toFixed(4):'')+'" aria-label="'+esc(x.tk)+' 신규 매수 단가 달러">':'—')+'</td>'
     +'<td class="grp"><input class="n" style="width:104px" data-s="krw" type="number" step="any" min="0" value="'+(sm.krw?Math.round(num(sm.krw)):'')+'" aria-label="'+esc(x.tk)+' 신규 매수 단가 원"></td>'
     +'<td class="grp"><input class="n" style="width:92px" data-s="qty" type="number" step="any" min="0" value="'+(sm.qty||'')+'" aria-label="'+esc(x.tk)+' 신규 수량"></td>'
     +['navg','navgUsd','diff','add','nq','nc','val','pl','ret','be'].map(function(k){return '<td class="num" data-o="'+k+'">—</td>';}).join('')
     +'<td><button type="button" data-rec="'+esc(x.tk)+'">거래로 기록</button></td></tr>';});
  h+='</tbody></table></div><p class="note" id="buyMsg">'+(x0(H)?'':'보유 종목이 없습니다.')+'</p></div>';
  return h;
}
function x0(H){return H.length>0;}
function updateBuyRow(tr){
  var tk=tr.getAttribute('data-tk'),h=simH[tk];if(!h)return;
  var r=simCalc(h,S.sim[tk]||{});
  function set(k,txt,c){var e=tr.querySelector('[data-o="'+k+'"]');if(!e)return;e.textContent=txt;e.className='num '+(c||'');}
  if(!r.ok){['navg','navgUsd','diff','add','nq','nc','val','pl','ret','be'].forEach(function(k){set(k,'—');});return;}
  var us=h.mkt==='US';
  set('navg',won(r.navg),'strong');set('navgUsd',us?'$'+r.navgUsd.toFixed(2):'—','strong');set('diff',spc(r.diff),r.diff<0?'pos':'');
  set('add',won(r.add));set('nq',r.nq.toLocaleString('ko-KR',{maximumFractionDigits:6}));set('nc',won(r.nc));
  set('val',r.curWon>0?won(r.val):'—');set('pl',r.pl===null?'—':sw(r.pl),cl(r.pl));set('ret',r.ret===null?'—':spc(r.ret),cl(r.ret));set('be',r.be===null?'—':spc(r.be));
}
function bindBuy(){
  var fx=num(S.set.fx);
  Array.prototype.forEach.call(document.querySelectorAll('tr[data-tk]'),function(tr){
    var tk=tr.getAttribute('data-tk'),h=simH[tk];if(!h)return;
    function inp(k){return tr.querySelector('input[data-s="'+k+'"]');}
    updateBuyRow(tr);
    ['usd','krw','qty','cur'].forEach(function(k){var e=inp(k);if(!e)return;
      e.oninput=function(){
        var x=num(e.value),sm=S.sim[tk]||(S.sim[tk]={});
        if(k==='usd'){sm.usd=x;sm.krw=x*fx;inp('krw').value=x?Math.round(x*fx):'';}
        else if(k==='krw'){sm.krw=x;sm.usd=h.mkt==='US'?x/fx:0;var u=inp('usd');if(u)u.value=x?+(x/fx).toFixed(4):'';}
        else if(k==='qty'){sm.qty=x;}
        else if(k==='cur'){S.prices[tk]=x;}
        save();updateBuyRow(tr);};
      if(k==='cur')e.onchange=function(){render();};
    });
    var b=tr.querySelector('[data-rec]');
    b.onclick=function(){
      var sm=S.sim[tk]||{},r=simCalc(h,sm),m=document.getElementById('buyMsg');
      if(!r.ok){m.textContent=tk+': 매수 단가와 수량을 먼저 입력하세요.';return;}
      var acct=S.acct!=='전체'?S.acct:Object.keys(h.accts)[0];
      S.trades.push({id:S.nextId.trades++,date:today(),acct:acct,mkt:h.mkt,tk:tk,side:'매수',price:h.mkt==='US'?(num(sm.usd)||num(sm.krw)/fx):num(sm.krw),qty:num(sm.qty),fx:h.mkt==='US'?fx:0,fee:0,memo:'신규 매수 계산기'});
      delete S.sim[tk];save();render();
      var mm=document.getElementById('buyMsg');if(mm)mm.textContent=tk+' 매수를 '+acct+' 거래로 기록했습니다. 평균단가가 새로 반영되었습니다.';};
  });
}


/* ---------- 비트코인 ---------- */
function q8(x){return num(x).toLocaleString('ko-KR',{maximumFractionDigits:8});}
var coinH={};
function coinSim(h,sm){var p=num(sm.p),q=num(sm.q),cur=px(h.tk),r={ok:false};
  if(!h.hasCost||!(p>0)||!(q>0))return r;
  var nq=h.qty+q,nc=h.cost+p*q;r.ok=true;r.navg=nc/nq;r.nq=nq;r.nc=nc;r.pl=cur>0?cur*nq-nc:null;r.ret=(r.pl!==null&&nc>0)?r.pl/nc:null;r.diff=r.navg/h.avgWon-1;return r;}
function vBtc(){
  var C=calc('CR'),H=C.H,cost=0,val=0,inc=0,tv=0,real=0;
  H.forEach(function(x){tv+=x.valWon;if(x.pl!==null){cost+=x.cost;val+=x.valWon;}else inc++;});
  C.ev.forEach(function(e){real+=e.real;});
  var pl=val-cost,ret=cost>0?pl/cost:0;
  var h='<section class="tiles">'+tile('총 평가금액',won(tv)+'원',H.length+'개 코인')+tile('총 매수금액 (입력 완료)',won(cost)+'원',inc?'입력 필요 '+inc+'개 제외':'전체 포함')+tile('평가손익',sw(pl)+'원',spc(ret),cl(pl))+tile('실현손익',sw(real)+'원','매도 기준',cl(real))+'</section>';
  var ctl=H.filter(function(x){return MKT[x.tk+'-KRW'];}).map(function(x){var d=MKT[x.tk+'-KRW'];return mkTile(x.tk,d.src||'',d,function(v){return Math.round(v).toLocaleString('ko-KR')+'원';},false,'');}).join('');
  if(ctl)h+='<div class="card"><h2>코인 시세 <span class="sub">'+(LIVE.t?new Date(LIVE.t).toLocaleTimeString('ko-KR')+' 기준':'')+'</span></h2><div class="mk">'+ctl+'</div></div>';
  h+='<div class="card"><h2>거래 입력</h2><form class="form" id="cForm"><label class="f">날짜<input id="cDate" type="date" value="'+today()+'" required></label><label class="f">거래소<input id="cAcct" list="exList" value="업비트" required></label><datalist id="exList"><option value="업비트"><option value="빗썸"><option value="코인원"><option value="코빗"><option value="개인지갑"></datalist>'
   +'<label class="f">코인<input id="cTk" value="BTC" required></label><label class="f">구분<select id="cSide"><option>매수</option><option>매도</option><option>기초</option></select></label>'
   +'<label class="f">단가 (원)<input id="cP" class="n" type="number" step="any" min="0" required></label><label class="f">수량<input id="cQ" class="n" type="number" step="any" min="0" required></label><label class="f">수수료 (원)<input id="cFee" class="n" type="number" step="1" min="0"></label><label class="f">메모<input id="cMemo"></label><button class="pri" type="submit">추가</button></form>'
   +'<p class="note">이미 갖고 있는 코인은 구분을 "기초"로 하고 평균 매수가와 보유 수량을 넣으세요. 이후 매수와 매도는 이동평균으로 이어집니다.</p></div>';
  coinH={};
  h+='<div class="card"><h2>코인별 현황과 신규 매수 계산</h2><div class="scroll"><table style="min-width:1250px"><thead><tr><th>코인</th><th>보유 수량</th><th>평단가 (원)</th><th>현재가 (원)</th><th>매수금액</th><th>평가금액</th><th>평가손익</th><th>수익률</th><th>본전까지</th><th>비중</th><th class="grp">신규 단가 (원)</th><th class="grp">신규 수량</th><th>새 평단가</th><th>평단 변화</th><th>예상 손익</th></tr></thead><tbody>';
  H.forEach(function(x){coinH[x.tk]=x;var sm=S.sim['CR:'+x.tk]||{};
    h+='<tr data-ck="'+esc(x.tk)+'"><td class="l"><b>'+esc(x.tk)+'</b></td><td class="num">'+q8(x.qty)+'</td><td class="num">'+(x.hasCost?won(x.avgWon):'—')+'</td>'
     +'<td><input class="n" style="width:120px" data-cp="cur" type="number" step="any" min="0" value="'+(x.cur||'')+'" aria-label="'+esc(x.tk)+' 현재가"></td>'
     +'<td class="num">'+(x.hasCost?won(x.cost):'—')+'</td><td class="num">'+(x.hasVal?won(x.valWon):'—')+'</td><td class="num '+cl(x.pl)+'">'+(x.pl===null?'—':sw(x.pl))+'</td><td class="num '+cl(x.ret)+'">'+(x.ret===null?'—':spc(x.ret))+'</td><td class="num">'+(x.breakeven===null?'—':spc(x.breakeven))+'</td><td class="num">'+(tv>0&&x.hasVal?pc(x.valWon/tv):'—')+'</td>'
     +'<td class="grp"><input class="n" style="width:120px" data-cp="p" type="number" step="any" min="0" value="'+(sm.p||'')+'" aria-label="'+esc(x.tk)+' 신규 단가"></td><td class="grp"><input class="n" style="width:100px" data-cp="q" type="number" step="any" min="0" value="'+(sm.q||'')+'" aria-label="'+esc(x.tk)+' 신규 수량"></td>'
     +['navg','diff','pl'].map(function(k){return '<td class="num" data-o="'+k+'">—</td>';}).join('')+'</tr>';});
  if(!H.length)h+='<tr><td class="l" colspan="15">보유 코인이 없습니다. 위에서 "기초"나 "매수"를 입력하세요.</td></tr>';
  h+='</tbody></table></div></div>';
  var tks=[];S.trades.forEach(function(t){if(t.mkt==='CR'&&tks.indexOf(t.tk.toUpperCase())<0)tks.push(t.tk.toUpperCase());});
  tks.forEach(function(tk){var L=ledger(tk);
    h+='<div class="card"><h2>'+esc(tk)+' 거래 내역</h2><div class="scroll"><table style="min-width:980px"><thead><tr><th>날짜</th><th>거래소</th><th>구분</th><th>단가 (원)</th><th>수량</th><th>금액 (원)</th><th>누적 수량</th><th>누적 매수 (원)</th><th>평단가 (원)</th><th>실현손익</th><th></th></tr></thead><tbody>';
    L.rows.forEach(function(r){var t=r.t;h+='<tr><td class="l num">'+esc(t.date)+'</td><td class="l">'+esc(t.acct)+'</td><td class="l"><span class="pill'+(t.side==='매도'?' bad':'')+'">'+(t.side==='기초'?'기존 보유':t.side)+'</span></td><td class="num">'+won(num(t.price))+'</td><td class="num">'+q8(t.qty)+'</td><td class="num">'+won(r.amtW)+'</td><td class="num">'+q8(r.q)+'</td><td class="num">'+won(r.cW)+'</td><td class="num strong">'+(r.q>0?won(r.avgW):'—')+'</td><td class="num '+cl(r.real||0)+'">'+(r.real===null?'—':sw(r.real))+'</td><td><button class="ghost" type="button" data-del="'+t.id+'">삭제</button></td></tr>';});
    h+='</tbody></table></div></div>';});
  return h+'<p class="note">현재가는 직접 입력합니다. 코인 가격은 변동이 커서 평가금액은 입력한 시점의 값입니다.</p>';
}
function updateCoinRow(tr){var tk=tr.getAttribute('data-ck'),h=coinH[tk];if(!h)return;var r=coinSim(h,S.sim['CR:'+tk]||{});
  function set(k,t,c){var e=tr.querySelector('[data-o="'+k+'"]');if(e){e.textContent=t;e.className='num '+(c||'');}}
  if(!r.ok){['navg','diff','pl'].forEach(function(k){set(k,'—');});return;}
  set('navg',won(r.navg),'strong');set('diff',spc(r.diff),r.diff<0?'pos':'');set('pl',r.pl===null?'현재가 입력 필요':sw(r.pl)+' ('+spc(r.ret)+')',cl(r.pl));}
function bindCoin(){}
function bindBtc(){
  var f=document.querySelector('#cForm');
  if(f)f.onsubmit=function(e){e.preventDefault();S.trades.push({id:S.nextId.trades++,date:v('cDate'),acct:v('cAcct').trim(),mkt:'CR',tk:v('cTk').trim().toUpperCase(),side:v('cSide'),price:num(v('cP')),qty:num(v('cQ')),fx:0,fee:num(v('cFee')),memo:v('cMemo')});save();render();};
  Array.prototype.forEach.call(document.querySelectorAll('tr[data-ck]'),function(tr){var tk=tr.getAttribute('data-ck');updateCoinRow(tr);
    Array.prototype.forEach.call(tr.querySelectorAll('input[data-cp]'),function(inp){var k=inp.getAttribute('data-cp');
      inp.oninput=function(){var x=num(inp.value);if(k==='cur'){S.prices[tk]=x;}else{var sm=S.sim['CR:'+tk]||(S.sim['CR:'+tk]={});sm[k]=x;}save();updateCoinRow(tr);};
      if(k==='cur')inp.onchange=function(){render();};});});
}

/* ---------- 연금 ---------- */
var PT=['연금저축','IRP','퇴직연금 DC','ISA','기타'],PDED=['연금저축','IRP','퇴직연금 DC'];
function penSim(p,sm){var a=num(sm.a),pr=num(sm.p),qty=num(p.qty),r={ok:false};
  if(!(a>0))return r;r.ok=true;r.nprin=num(p.principal)+a;
  if(qty>0&&pr>0){var nq=qty+a/pr,cur=num(p.value)/qty;r.nq=nq;r.navg=r.nprin/nq;r.nval=nq*cur;}else{r.nval=num(p.value)+a;}
  r.pl=r.nval-r.nprin;r.ret=r.nprin>0?r.pl/r.nprin:0;r.old=qty>0?num(p.principal)/qty:null;r.diff=(r.navg&&r.old)?r.navg/r.old-1:null;return r;}
function updatePenRow(tr){var id=+tr.getAttribute('data-pn'),p=S.pens.filter(function(x){return x.id===id;})[0];if(!p)return;var r=penSim(p,S.sim['PN:'+id]||{});
  function set(k,t,c){var e=tr.querySelector('[data-o="'+k+'"]');if(e){e.textContent=t;e.className='num '+(c||'');}}
  if(!r.ok){['nprin','navg','diff','pl'].forEach(function(k){set(k,'—');});return;}
  set('nprin',won(r.nprin));set('navg',r.navg?won(r.navg):'좌수 입력 필요','strong');set('diff',r.diff===null?'—':spc(r.diff),r.diff!==null&&r.diff<0?'pos':'');set('pl',sw(r.pl)+' ('+spc(r.ret)+')',cl(r.pl));}
function vPen(){
  var y=S.month.slice(0,4),tv=0,tp=0;
  S.pens.forEach(function(p){tv+=num(p.value);tp+=num(p.principal);});
  var ded=0,yc=0;S.pc.forEach(function(c){if(c.date.slice(0,4)===y){yc+=num(c.amount);if(PDED.indexOf(c.acct)>=0)ded+=num(c.amount);}});
  var cap=num(S.set.pcap),rate=num(S.set.prate),base=Math.min(ded,cap),pl=tv-tp;
  var h='<section class="tiles">'+tile('연금 총 평가금액',won(tv)+'원',S.pens.length+'개 상품')+tile('총 납입 원금',won(tp)+'원','')+tile('총 수익',sw(pl)+'원',tp>0?spc(pl/tp):'—',cl(pl))
   +tile(y+'년 납입액',won(yc)+'원','공제 대상 '+won(ded)+'원')+tile('세액공제 한도 남은 금액',won(Math.max(0,cap-ded))+'원','한도 '+won(cap)+'원')+tile('예상 세액공제',won(base*rate)+'원','공제율 '+(rate*100).toFixed(1)+'% 기준')+'</section>';
  h+='<div class="grid2">'+chartCard('c1','상품 유형별 평가금액')+chartCard('c2','월별 납입액 (원)')+'</div>';
  h+='<div class="card"><h2>세액공제 기준 (직접 확인해서 수정)</h2><div class="form"><label class="f">연간 공제 한도 (원)<input id="pCap" class="n" type="number" step="1" value="'+cap+'"></label><label class="f">세액공제율 (%)<input id="pRate" class="n" type="number" step="0.1" value="'+(rate*100)+'"></label></div><p class="note">연금저축, IRP, 퇴직연금 DC 본인 납입분만 공제 대상으로 계산합니다. 한도와 공제율은 소득과 해마다 달라질 수 있으니 국세청 안내로 확인하세요. 참고용 계산입니다.</p></div>';
  h+='<div class="card"><h2>연금 상품 (수정하면 바로 반영)</h2><div class="scroll"><table style="min-width:1250px"><thead><tr><th>계좌 종류</th><th>상품 유형</th><th>금융사 / 상품명</th><th>납입 원금 (원)</th><th>평가금액 (원)</th><th>수익 (원)</th><th>수익률</th><th>비중</th><th class="l">메모</th><th></th></tr></thead><tbody>';
  S.pens.forEach(function(p){var g=num(p.value)-num(p.principal),kd=p.kind||'기타';
    h+='<tr data-pid="'+p.id+'"><td class="l"><select data-pf="acct" aria-label="계좌 종류">'+PT.map(function(t){return '<option'+(t===p.acct?' selected':'')+'>'+t+'</option>';}).join('')+'</select></td><td class="l"><select data-pf="kind" aria-label="상품 유형">'+PKIND.map(function(t){return '<option'+(t===kd?' selected':'')+'>'+t+'</option>';}).join('')+'</select></td><td class="l"><input data-pf="name" value="'+esc(p.name)+'" style="width:280px" aria-label="상품명"></td><td><input class="n" style="width:120px" data-pf="principal" type="number" step="1" value="'+(p.principal||'')+'" aria-label="납입 원금"></td><td><input class="n" style="width:120px" data-pf="value" type="number" step="1" value="'+(p.value||'')+'" aria-label="평가금액"></td><td class="num '+cl(g)+'">'+sw(g)+'</td><td class="num '+cl(g)+'">'+(num(p.principal)>0?spc(g/num(p.principal)):'—')+'</td><td class="num">'+(tv>0?pc(num(p.value)/tv):'—')+'</td><td class="l"><input data-pf="memo" value="'+esc(p.memo||'')+'" style="width:220px" aria-label="메모"></td><td><button class="ghost" type="button" data-pdel="'+p.id+'">삭제</button></td></tr>';});
  h+='</tbody><tfoot><tr><td class="l">합계</td><td></td><td></td><td class="num">'+won(tp)+'</td><td class="num">'+won(tv)+'</td><td class="num '+cl(pl)+'">'+sw(pl)+'</td><td class="num '+cl(pl)+'">'+(tp>0?spc(pl/tp):'—')+'</td><td></td><td></td><td></td></tr></tfoot></table></div>'
   +'<form class="form" id="pForm" style="margin-top:12px"><label class="f">계좌 종류<select id="pAcct">'+PT.map(function(t){return '<option>'+t+'</option>';}).join('')+'</select></label><label class="f">상품 유형<select id="pKind">'+PKIND.map(function(t){return '<option>'+t+'</option>';}).join('')+'</select></label><label class="f" style="grid-column:span 2">금융사 / 상품명<input id="pName" required></label><label class="f">납입 원금<input id="pPrin" class="n" type="number" step="1"></label><label class="f">평가금액<input id="pVal" class="n" type="number" step="1" required></label><label class="f">메모<input id="pMemo"></label><button class="pri" type="submit">상품 추가</button></form>'
   +'<p class="note">평가금액은 금융사 앱에서 확인한 값을 직접 입력합니다. 원금과 평가금액을 고치면 수익과 수익률이 다시 계산됩니다.</p></div>';
  h+='<div class="card"><h2>상품별 추가 매수 계산</h2><div class="scroll"><table style="min-width:1250px"><thead><tr><th>상품</th><th>보유 좌수</th><th>평단가 (원)</th><th>현재가 (원)</th><th>원금</th><th>평가금액</th><th>수익률</th><th class="grp">추가 매수금액 (원)</th><th class="grp">매수 단가 (원)</th><th>새 원금</th><th>새 평단가</th><th>평단 변화</th><th>예상 손익</th></tr></thead><tbody>';
  S.pens.forEach(function(p){var sm=S.sim['PN:'+p.id]||{},q=num(p.qty),g=num(p.value)-num(p.principal);
    h+='<tr data-pn="'+p.id+'"><td class="l"><b>'+esc(p.name)+'</b><div class="note">'+esc(p.kind||'기타')+'</div></td><td><input class="n" style="width:90px" data-pq="qty" type="number" step="any" min="0" value="'+(p.qty||'')+'" aria-label="보유 좌수"></td><td class="num">'+(q>0?won(num(p.principal)/q):'—')+'</td><td class="num">'+(q>0?won(num(p.value)/q):'—')+'</td><td class="num">'+won(num(p.principal))+'</td><td class="num">'+won(num(p.value))+'</td><td class="num '+cl(g)+'">'+(num(p.principal)>0?spc(g/num(p.principal)):'—')+'</td>'
     +'<td class="grp"><input class="n" style="width:120px" data-pq="a" type="number" step="1" min="0" value="'+(sm.a||'')+'" aria-label="추가 매수금액"></td><td class="grp"><input class="n" style="width:110px" data-pq="p" type="number" step="any" min="0" value="'+(sm.p||'')+'" aria-label="매수 단가"></td>'
     +['nprin','navg','diff','pl'].map(function(k){return '<td class="num" data-o="'+k+'">—</td>';}).join('')+'</tr>';});
  h+='</tbody></table></div><p class="note">ETF나 펀드는 보유 좌수를 입력하면 평단가가 계산됩니다. 매수 단가를 넣으면 늘어나는 좌수까지 반영해 새 평단가를 구합니다. 좌수가 없는 예금이나 현금성 자산은 금액만 넣으면 원금과 평가금액이 함께 늘어난 것으로 봅니다.</p></div>';
  h+='<div class="card"><h2>납입 내역</h2><form class="form" id="pcForm"><label class="f">날짜<input id="pcDate" type="date" value="'+today()+'" required></label><label class="f">계좌 종류<select id="pcAcct">'+PT.map(function(t){return '<option>'+t+'</option>';}).join('')+'</select></label><label class="f">금액 (원)<input id="pcAmt" class="n" type="number" step="1" required></label><label class="f">메모<input id="pcMemo"></label><button class="pri" type="submit">추가</button></form>'
   +'<div class="scroll" style="margin-top:12px"><table style="min-width:640px"><thead><tr><th>날짜</th><th>계좌 종류</th><th>금액 (원)</th><th>누적 납입 (원)</th><th class="l">메모</th><th></th></tr></thead><tbody>';
  var cum=0;S.pc.slice().sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:a.id-b.id;}).forEach(function(c){cum+=num(c.amount);
    h+='<tr><td class="l num">'+esc(c.date)+'</td><td class="l">'+esc(c.acct)+'</td><td class="num">'+won(num(c.amount))+'</td><td class="num">'+won(cum)+'</td><td class="l">'+esc(c.memo||'')+'</td><td><button class="ghost" type="button" data-cdel="'+c.id+'">삭제</button></td></tr>';});
  if(!S.pc.length)h+='<tr><td class="l" colspan="6">납입 내역이 없습니다. 월 납입액을 입력하면 올해 세액공제 한도가 계산됩니다.</td></tr>';
  return h+'</tbody></table></div></div>';
}
function bindPen(){
  var q=function(s,f){var e=document.querySelector(s);if(e)f(e);};
  Array.prototype.forEach.call(document.querySelectorAll('tr[data-pn]'),function(tr){var id=+tr.getAttribute('data-pn');updatePenRow(tr);
    Array.prototype.forEach.call(tr.querySelectorAll('input[data-pq]'),function(inp){var k=inp.getAttribute('data-pq');
      if(k==='qty'){inp.onchange=function(){var p=S.pens.filter(function(x){return x.id===id;})[0];p.qty=num(inp.value);save();render();};}
      else inp.oninput=function(){var sm=S.sim['PN:'+id]||(S.sim['PN:'+id]={});sm[k]=num(inp.value);save();updatePenRow(tr);};});});
  q('#pCap',function(e){e.onchange=function(){S.set.pcap=num(e.value);save();render();};});
  q('#pRate',function(e){e.onchange=function(){S.set.prate=num(e.value)/100;save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('tr[data-pid] [data-pf]'),function(e){e.onchange=function(){var id=+e.closest('tr').getAttribute('data-pid'),p=S.pens.filter(function(x){return x.id===id;})[0],f=e.getAttribute('data-pf');p[f]=(f==='acct'||f==='name'||f==='kind'||f==='memo')?e.value:num(e.value);save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-pdel]'),function(b){b.onclick=function(){var id=+b.getAttribute('data-pdel');S.pens=S.pens.filter(function(x){return x.id!==id;});save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-cdel]'),function(b){b.onclick=function(){var id=+b.getAttribute('data-cdel');S.pc=S.pc.filter(function(x){return x.id!==id;});save();render();};});
  q('#pForm',function(f){f.onsubmit=function(e){e.preventDefault();var id=Math.max.apply(null,[0].concat(S.pens.map(function(x){return x.id;})))+1;S.pens.push({id:id,acct:v('pAcct'),kind:v('pKind'),name:v('pName').trim(),principal:num(v('pPrin')),value:num(v('pVal')),memo:v('pMemo')});save();render();};});
  q('#pcForm',function(f){f.onsubmit=function(e){e.preventDefault();var id=Math.max.apply(null,[0].concat(S.pc.map(function(x){return x.id;})))+1;S.pc.push({id:id,date:v('pcDate'),acct:v('pcAcct'),amount:num(v('pcAmt')),memo:v('pcMemo')});save();render();};});
}

/* ---------- charts ---------- */
function mk(id,cfg){if(typeof Chart==='undefined')return;var c=document.getElementById(id);if(!c)return;if(charts[id])charts[id].destroy();
  var ink=css('--ink'),line=css('--line'),mu=css('--muted');
  cfg.options=cfg.options||{};cfg.options.maintainAspectRatio=false;cfg.options.animation=false;
  cfg.options.plugins=cfg.options.plugins||{};cfg.options.plugins.legend=cfg.options.plugins.legend||{labels:{color:ink}};
  cfg.options.scales=cfg.options.scales||{};
  Object.keys(cfg.options.scales).forEach(function(k){var s=cfg.options.scales[k];s.ticks=Object.assign({color:mu},s.ticks||{});s.grid=Object.assign({color:line},s.grid||{});});
  try{if(window.Chart){var _cs=getComputedStyle(document.documentElement);Chart.defaults.color=_cs.getPropertyValue('--muted').trim()||'#6b7684';Chart.defaults.borderColor=_cs.getPropertyValue('--line').trim()||'#e5e8eb';}charts[id]=new Chart(c,cfg);}catch(e){}}
function drawCharts(){
  var pos=css('--pos'),neg=css('--neg'),acc=css('--accent'),warn=css('--warn');
  var k=function(x){return (x/10000).toLocaleString('ko-KR')+'만';};
  var pal=['#2f6fed','#e0703a','#2aa198','#a35cc9','#c9a227','#4c9a2a','#d94f7a','#6b7686','#8c564b','#17becf'];
  if(tab==='pen'){
    var byA={};S.pens.forEach(function(p){var kk=p.kind||'기타';byA[kk]=(byA[kk]||0)+num(p.value);});var ks=Object.keys(byA);
    mk('c1',{type:'doughnut',data:{labels:ks,datasets:[{data:ks.map(function(k){return Math.round(byA[k]);}),backgroundColor:ks.map(function(_,i){return pal[i%pal.length];}),borderColor:css('--surface'),borderWidth:2}]},options:{plugins:{legend:{position:'right',labels:{color:css('--ink')}},tooltip:{callbacks:{label:function(c){return c.label+' '+won(c.parsed)+'원';}}}}}});
    var bm={};S.pc.forEach(function(c){var m=c.date.slice(0,7);bm[m]=(bm[m]||0)+num(c.amount);});var mm=Object.keys(bm).sort().slice(-12);
    mk('c2',{type:'bar',data:{labels:mm,datasets:[{data:mm.map(function(m){return Math.round(bm[m]);}),backgroundColor:acc}]},options:{plugins:{legend:{display:false}},scales:{x:{},y:{ticks:{callback:k}}}}});
  }
  if(tab==='dash'){
    var H=calc().H,wv=H.filter(function(x){return x.hasVal;}),pl=H.filter(function(x){return x.pl!==null;});
    var sv=0;H.forEach(function(x){sv+=x.valWon;});var cv2=0;calc('CR').H.forEach(function(x){cv2+=x.valWon;});var pv2=0;S.pens.forEach(function(p){pv2+=num(p.value);});
    mk('c3',{type:'doughnut',data:{labels:['주식','코인','연금'],datasets:[{data:[Math.round(sv),Math.round(cv2),Math.round(pv2)],backgroundColor:[pal[0],pal[1],pal[2]],borderColor:css('--surface'),borderWidth:2}]},options:{plugins:{legend:{position:'right',labels:{color:css('--ink')}},tooltip:{callbacks:{label:function(c){return c.label+' '+won(c.parsed)+'원';}}}}}});
    mk('c1',{type:'doughnut',data:{labels:wv.map(function(x){return x.tk;}),datasets:[{data:wv.map(function(x){return Math.round(x.valWon);}),backgroundColor:wv.map(function(_,i){return pal[i%pal.length];}),borderColor:css('--surface'),borderWidth:2}]},options:{plugins:{legend:{position:'right',labels:{color:css('--ink')}},tooltip:{callbacks:{label:function(c){return c.label+' '+won(c.parsed)+'원';}}}}}});
    mk('c2',{type:'bar',data:{labels:pl.map(function(x){return x.tk;}),datasets:[{data:pl.map(function(x){return Math.round(x.pl);}),backgroundColor:pl.map(function(x){return x.pl>=0?pos:neg;})}]},options:{indexAxis:'y',plugins:{legend:{display:false},tooltip:{callbacks:{label:function(c){return sw(c.parsed.x)+'원';}}}},scales:{x:{ticks:{callback:k}},y:{grid:{display:false},ticks:{color:css('--ink')}}}}});
  }else if(tab==='wk'||tab==='mo'){
    var C=calc(),g=tab==='wk'?groupEv(C.ev.filter(function(e){return mkey(e.date)===S.month;}),function(e){return weekStart(e.date);}):groupEv(C.ev,function(e){return mkey(e.date);}).filter(function(x){return x.k<=S.month;}).slice(-12);
    var L=g.map(function(x){return tab==='wk'?x.k.slice(5):x.k;});
    if(tab==='wk')mk('c1',{type:'bar',data:{labels:L,datasets:[{label:'순매수',data:g.map(function(x){return Math.round(x.a.net);}),backgroundColor:acc}]},options:{plugins:{legend:{display:false}},scales:{x:{},y:{ticks:{callback:k}}}}});
    else mk('c1',{type:'bar',data:{labels:L,datasets:[{label:'매수',data:g.map(function(x){return Math.round(x.a.buy);}),backgroundColor:acc},{label:'매도',data:g.map(function(x){return Math.round(x.a.sell);}),backgroundColor:warn}]},options:{scales:{x:{},y:{ticks:{callback:k}}}}});
    mk('c2',{type:'bar',data:{labels:L,datasets:[{label:'실현손익',data:g.map(function(x){return Math.round(x.a.real);}),backgroundColor:g.map(function(x){return x.a.real>=0?pos:neg;})}]},options:{plugins:{legend:{display:false}},scales:{x:{},y:{ticks:{callback:k}}}}});
  }
}

/* ---------- shell ---------- */

function vAll(){
  var sv=S.acct;S.acct='전체';var C;try{C=calc();}finally{S.acct=sv;}
  var per={};S.acct='전체';
  var as=accts();
  as.forEach(function(a){S.acct=a;try{calc().H.forEach(function(x){per[x.mkt+'|'+x.tk]=per[x.mkt+'|'+x.tk]||{};per[x.mkt+'|'+x.tk][a]=x.qty;});}catch(e){}});
  S.acct=sv;
  var H=C.H,fx=num(S.set.fx)||1,cost=0,val=0,tv=0;
  H.forEach(function(x){if(x.hasVal)tv+=x.valWon;if(x.hasCost&&x.hasVal){cost+=x.cost;val+=x.valWon;}});
  var pl=val-cost,ret=cost>0?pl/cost:0;
  var h='<section class="tiles">'+tile('합산 평가금액',won(tv)+'원','계좌 '+as.length+'개 · 종목 '+H.length+'개')
   +tile('합산 매수금액',won(cost)+'원','같은 종목은 수량·평단을 합쳐 계산')
   +tile('합산 평가손익',sw(pl)+'원',spc(ret),cl(pl))+'</section>';
  h+='<div class="card"><h2>합산 보유 종목 ('+as.map(esc).join(' + ')+')</h2><div class="scroll"><table><thead><tr><th>종목</th><th>합산 수량</th><th class="l">계좌별 수량</th><th>평균단가 (원)</th><th>평균단가 ($)</th><th>현재가</th><th>매수금액</th><th>평가금액</th><th>손익</th><th>수익률</th><th>비중</th></tr></thead><tbody>';
  H.forEach(function(x){var us=x.mkt==='US',pa=per[x.mkt+'|'+x.tk]||{};
    var br=Object.keys(pa).filter(function(a){return pa[a]>0;}).map(function(a){return esc(a)+' '+pa[a].toLocaleString('ko-KR',{maximumFractionDigits:6});}).join(' · ');
    h+='<tr class="'+(x.pl!==null&&x.pl<0?'neg-row':'')+'"><td class="l"><b>'+esc(x.tk)+'</b> <span class="pill">'+(us?'미국':'국내')+'</span></td><td class="num"><b>'+x.qty.toLocaleString('ko-KR',{maximumFractionDigits:6})+'</b></td><td class="l sub">'+br+'</td><td class="num">'+(x.hasCost?won(x.avgWon):'—')+'</td><td class="num">'+(x.hasCost&&us?'$'+x.avgUsd.toFixed(2):'—')+'</td><td class="num">'+(x.hasVal?(us?'$'+x.cur.toFixed(2):won(x.cur)):'—')+'</td><td class="num">'+(x.hasCost?won(x.cost):'—')+'</td><td class="num">'+(x.hasVal?won(x.valWon):'—')+'</td><td class="num '+cl(x.pl)+'">'+(x.pl===null?'—':sw(x.pl))+'</td><td class="num '+cl(x.ret)+'">'+(x.ret===null?'—':spc(x.ret))+'</td><td class="num">'+(tv>0&&x.hasVal?pc(x.valWon/tv):'—')+'</td></tr>';});
  h+='</tbody><tfoot><tr><td class="l">합계 (입력 완료 종목)</td><td></td><td></td><td></td><td></td><td></td><td class="num">'+won(cost)+'</td><td class="num">'+won(val)+'</td><td class="num '+cl(pl)+'">'+sw(pl)+'</td><td class="num '+cl(ret)+'">'+spc(ret)+'</td><td></td></tr></tfoot></table></div><p class="note">모든 계좌의 같은 종목을 하나로 합쳤습니다. 평균단가 = 계좌별 매수금액 합계 ÷ 합산 수량입니다. 현재가는 시세 연동 값이며 수정은 종목·평단 탭에서 합니다. 코인·연금은 제외하고 주식만 표시합니다.</p></div>';
  return h;
}

/* ---------- 쿠팡 상품등록 ---------- */
var CP_BASE='/v2/providers/seller_api/apis/api/v1/marketplace/seller-products';
function cpNew(){var c=S.cp;return {id:c.next++,name:'',brand:'',cat:'',price:0,orig:0,cost:0,stock:100,maxBuy:0,ship:0,feeRate:10.8,imgs:'',desc:'',tags:'',made:'',sku:'',payload:'',sent:''};}
function cpCur(){var c=S.cp,d=c.drafts.filter(function(x){return x.id===c.cur;})[0];return d||c.drafts[0]||null;}
function cpMargin(d){var p=num(d.price),fee=p*num(d.feeRate)/100*1.1,m=p-fee-num(d.cost)-num(d.ship);return {fee:fee,m:m,r:p>0?m/p:0};}
function cpPayload(d){var g=S.cp.cfg||{},imgs=String(d.imgs||'').split(/\s*\n\s*/).filter(Boolean);
  return {vendorId:g.vendorId||'',sellerProductName:d.name,displayCategoryCode:num(d.cat)||0,saleStartedAt:new Date().toISOString().slice(0,19),saleEndedAt:'2099-01-01T23:59:59',
   brand:d.brand,manufacture:d.made||d.brand,deliveryMethod:'SEQUENCIAL',deliveryCompanyCode:g.dc||'KGB',deliveryChargeType:num(d.ship)>0?'NOT_FREE':'FREE',deliveryCharge:num(d.ship),freeShipOverAmount:0,deliveryChargeOnReturn:num(d.ship)>0?num(d.ship)*2:5000,remoteAreaDeliverable:'N',unionDeliveryType:'NOT_UNION_DELIVERY',
   returnCenterCode:g.ret||'',outboundShippingPlaceCode:g.out||'',vendorUserId:g.userId||'',requested:false,
   items:[{itemName:d.name,originalPrice:num(d.orig)||num(d.price),salePrice:num(d.price),maximumBuyCount:num(d.stock),maximumBuyForPerson:num(d.maxBuy),maximumBuyForPersonPeriod:1,outboundShippingTimeDay:2,unitCount:1,adultOnly:'EVERYONE',taxType:'TAX',parallelImported:'NOT_PARALLEL_IMPORTED',overseasPurchased:'NOT_OVERSEAS_PURCHASED',externalVendorSku:d.sku||'',emptyBarcode:true,emptyBarcodeReason:'상품확인불가_바코드없음',offerCondition:'NEW',
    certifications:[{certificationType:'NOT_REQUIRED',certificationCode:''}],searchTags:String(d.tags||'').split(/\s*,\s*/).filter(Boolean),
    images:imgs.map(function(u,i){return {imageOrder:i,imageType:i?'DETAIL':'REPRESENTATION',vendorPath:u};}),
    attributes:[],notices:[],contents:[{contentsType:'HTML',contentDetails:[{content:d.desc||'',detailType:'TEXT'}]}]}]};}
function vCp(){
  S.cp=S.cp||{drafts:[],cur:0,cfg:{},next:1};S.cp.cfg=S.cp.cfg||{};
  var c=S.cp,g=c.cfg||{},d=cpCur();
  var h='<div class="card"><h2>쿠팡 상품등록 <span class="sub">초안 작성 → 마진 확인 → 전송</span></h2>'
   +'<div class="alert" style="margin-bottom:10px"><b>쿠팡 키는 이 페이지에 넣지 않습니다.</b> 키는 Cloudflare 서버(Pages Function)의 비밀값에만 저장합니다. 이 페이지는 서버 주소와 접근 코드만 씁니다. 서버가 없으면 초안과 마진 계산, JSON 만들기까지만 됩니다.</div>'
   +'<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center"><select id="cpSel" aria-label="초안">'+c.drafts.map(function(x){return '<option value="'+x.id+'"'+(d&&x.id===d.id?' selected':'')+'>'+esc(x.name||'(이름 없음)')+(x.sent?' ✓':'')+'</option>';}).join('')+'</select><button type="button" id="cpAdd">새 초안</button>'+(d?'<button type="button" class="ghost" id="cpDel">초안 삭제</button>':'')+'</div></div>';
  if(d){var m=cpMargin(d);
   var f=function(k,l,t,w){return '<label class="fld"><span>'+l+'</span><input data-cf="'+k+'" type="'+(t||'text')+'" '+(t==='number'?'step="any" ':'')+'value="'+esc(d[k])+'" style="'+(w||'width:100%')+'"></label>';};
   h+='<div class="card"><h2>상품 정보</h2><div class="cpgrid">'+f('name','상품명')+f('brand','브랜드')+f('made','제조사')+f('cat','카테고리 코드','number')+f('sku','판매자 상품코드(SKU)')+f('tags','검색 태그 (쉼표로 구분)')+'</div>'
    +'<h2 style="margin-top:14px">가격·재고</h2><div class="cpgrid">'+f('orig','정가 (원)','number')+f('price','판매가 (원)','number')+f('cost','원가 (원)','number')+f('ship','배송비 (원, 0=무료)','number')+f('stock','재고','number')+f('maxBuy','1인 최대 구매 (0=제한 없음)','number')+f('feeRate','수수료율 (%)','number')+'</div>'
    +'<div class="tiles" style="margin-top:10px">'+tile('예상 수수료 (VAT 포함)',won(m.fee)+'원','판매가 '+won(num(d.price))+'원 × '+num(d.feeRate)+'% × 1.1')+tile('예상 마진',sw(m.m)+'원','원가 '+won(num(d.cost))+' · 배송비 '+won(num(d.ship)),cl(m.m))+tile('마진율',m.r?spc(m.r):'—','판매가 기준',cl(m.m))+'</div>'
    +'<h2 style="margin-top:14px">이미지·상세</h2><label class="fld"><span>이미지 주소 (한 줄에 하나, 첫 줄이 대표 이미지)</span><textarea data-cf="imgs" rows="3" style="width:100%">'+esc(d.imgs)+'</textarea></label><label class="fld"><span>상세설명 (HTML)</span><textarea data-cf="desc" rows="5" style="width:100%">'+esc(d.desc)+'</textarea></label></div>';
   var pj=d.payload||JSON.stringify(cpPayload(d),null,2);
   h+='<div class="card"><h2>쿠팡에 보낼 데이터 <span class="sub">직접 고칠 수 있습니다</span></h2><textarea id="cpJson" rows="14" style="width:100%;font-family:monospace;font-size:12px">'+esc(pj)+'</textarea><div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button type="button" id="cpGen">위 정보로 다시 만들기</button><button type="button" id="cpSend" '+(S.set.cpApi?'':'disabled title="설정에서 서버 주소를 먼저 넣으세요"')+'>쿠팡에 전송</button></div><p class="note" id="cpRes">'+(d.sent?esc(d.sent):'전송 결과가 여기에 표시됩니다.')+'</p><p class="note">상품고시정보(notices)와 속성(attributes)은 카테고리마다 필수 항목이 달라 비워 두었습니다. 쿠팡 윙의 카테고리 필수 항목에 맞게 JSON에 직접 추가하세요. 처음에는 요청 승인(requested)을 false로 두어 임시저장 상태로 올립니다.</p></div>';}
  h+='<div class="card"><h2>쿠팡 연결 설정</h2><div class="cpgrid">'
   +'<label class="fld"><span>서버 주소 (예: https://내사이트.pages.dev)</span><input id="cpApi" value="'+esc(S.set.cpApi||'')+'" style="width:100%"></label>'
   +'<label class="fld"><span>접근 코드</span><input id="cpCode" type="password" value="'+esc(S.set.cpCode||'')+'" style="width:100%" autocomplete="off"></label>'
   +[['vendorId','판매자 ID (vendorId, A로 시작)'],['userId','윙 로그인 ID (vendorUserId)'],['out','출고지 코드'],['ret','반품지 코드'],['dc','택배사 코드 (기본 KGB)']].map(function(a){return '<label class="fld"><span>'+a[1]+'</span><input data-cg="'+a[0]+'" value="'+esc(g[a[0]]||'')+'" style="width:100%"></label>';}).join('')
   +'</div><p class="note">접근 코드는 이 기기와 내 저장소에만 저장됩니다. 서버 설치 방법은 저장소의 README를 보세요.</p></div>';
  return h;}
function bindCp(){
  var q=function(s,f){var e=document.querySelector(s);if(e)f(e);};
  q('#cpAdd',function(e){e.onclick=function(){var d=cpNew();S.cp.drafts.push(d);S.cp.cur=d.id;save();render();};});
  q('#cpDel',function(e){e.onclick=function(){var d=cpCur();if(!d||!confirm('이 초안을 삭제할까요?'))return;S.cp.drafts=S.cp.drafts.filter(function(x){return x.id!==d.id;});S.cp.cur=0;save();render();};});
  q('#cpSel',function(e){e.onchange=function(){S.cp.cur=+e.value;save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-cf]'),function(inp){inp.onchange=function(){var d=cpCur();if(!d)return;d[inp.getAttribute('data-cf')]=inp.value;d.payload='';save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-cg]'),function(inp){inp.onchange=function(){S.cp.cfg[inp.getAttribute('data-cg')]=inp.value.trim();save();var d=cpCur();if(d)d.payload='';render();};});
  q('#cpApi',function(e){e.onchange=function(){S.set.cpApi=e.value.trim().replace(/\/+$/,'');save();render();};});
  q('#cpCode',function(e){e.onchange=function(){S.set.cpCode=e.value;save();};});
  q('#cpJson',function(e){e.onchange=function(){var d=cpCur();if(d){d.payload=e.value;save();}};});
  q('#cpGen',function(e){e.onclick=function(){var d=cpCur();if(d){d.payload='';save();render();}};});
  q('#cpSend',function(e){e.onclick=async function(){var d=cpCur(),res=document.getElementById('cpRes'),body;
    try{body=JSON.parse(document.getElementById('cpJson').value);}catch(x){res.textContent='JSON 형식 오류: '+x.message;return;}
    if(!body.vendorId||!body.sellerProductName){res.textContent='판매자 ID와 상품명이 필요합니다.';return;}
    if(!confirm('쿠팡에 상품을 전송할까요?\n'+body.sellerProductName))return;
    res.textContent='전송 중…';
    try{var r=await fetch(S.set.cpApi+'/api/coupang',{method:'POST',headers:{'content-type':'application/json','x-access-code':S.set.cpCode||''},body:JSON.stringify({method:'POST',path:CP_BASE,body:body})});
      var t=await r.text();d.sent=(r.ok?'응답 ':'오류 ')+r.status+' · '+new Date().toLocaleTimeString('ko-KR')+' · '+t.slice(0,400);}
    catch(x){d.sent='서버에 연결하지 못했습니다: '+x.message;}
    save();res.textContent=d.sent;};});
}

/* ---------- 하락 매수 추천 ---------- */
function dipCfg(){var d=S.set.dip=S.set.dip||{l1:-10,l2:-15,l3:-20,budget:500000,tp:30,sl:-25};return d;}
function dipRows(){
  var c=dipCfg(),sv=S.acct,H;S.acct='전체';try{H=calc().H;}finally{S.acct=sv;}
  var fx=num(S.set.fx)||1350,out=[];
  H.forEach(function(x){if(x.mkt!=='US'||x.qty<0.01)return;var m=MKT[x.tk];if(!m||!(m.prev>0)||!(m.p>0))return;
    var chg=m.p/m.prev-1,lv=chg*100<=num(c.l3)?3:chg*100<=num(c.l2)?2:chg*100<=num(c.l1)?1:0;
    var amt=num(c.budget)*(lv||1),qty=Math.floor(amt/(m.p*fx)*100)/100;
    out.push({tk:x.tk,p:m.p,chg:chg,lv:lv,amt:amt,qty:qty,tp:m.p*(1+num(c.tp)/100)});});
  return out.sort(function(a,b){return a.chg-b.chg;});}
function dipHold(){var sv=S.acct,H=[];S.acct='단타';try{H=calc().H;}finally{S.acct=sv;}return H;}
function vDip(){
  var c=dipCfg(),R=dipRows(),hot=R.filter(function(r){return r.lv>0;}),T=dipHold();
  var lab=['','1단계 관찰','2단계 분할매수','3단계 적극 매수'];
  var h='<div class="card"><h2>하락 매수 추천 <span class="sub">내 보유 종목 · 전일 대비 등락 기준 · 1분마다 갱신</span></h2>';
  if(!R.length)return h+'<p class="note">시세가 연결된 보유 종목이 없어 계산할 수 없습니다.</p></div>';
  if(hot.length)h+='<div class="alert" style="margin-bottom:10px"><b>하락 신호 '+hot.length+'개:</b> '+hot.map(function(r){return esc(r.tk)+' '+spc(r.chg);}).join(' · ')+'</div>';
  h+='<div class="scroll"><table><thead><tr><th>종목</th><th>현재가</th><th>전일 대비</th><th>신호</th><th>추천 매수금액</th><th>수량</th><th>목표 매도가 (+'+num(c.tp)+'%)</th><th></th></tr></thead><tbody>';
  R.forEach(function(r){h+='<tr class="'+(r.lv?'neg-row':'')+'"><td class="l"><b>'+esc(r.tk)+'</b></td><td class="num">$'+r.p.toFixed(2)+'</td><td class="num '+cl(r.chg)+'">'+spc(r.chg)+'</td><td>'+(r.lv?'<span class="pill bad">'+lab[r.lv]+'</span>':'<span class="pill">대기</span>')+'</td><td class="num">'+(r.lv?won(r.amt)+'원':'—')+'</td><td class="num">'+(r.lv?r.qty:'—')+'</td><td class="num">'+(r.lv?'$'+r.tp.toFixed(2):'—')+'</td><td>'+(r.lv&&r.qty>0?'<button type="button" class="ghost" data-dip="'+esc(r.tk)+'">단타로 기록</button>':'')+'</td></tr>';});
  h+='</tbody></table></div>';
  if(T.length){h+='<h2 style="margin:14px 0 8px">단타 보유 (기존 평단과 따로 관리)</h2><div class="scroll"><table><thead><tr><th>종목</th><th>수량</th><th>평단 ($)</th><th>수익률</th><th>신호</th></tr></thead><tbody>';
   T.forEach(function(x){var sg=x.ret===null?'—':x.ret*100>=num(c.tp)?'<span class="pill">목표 도달 · 절반 매도 검토</span>':x.ret*100<=num(c.sl)?'<span class="pill bad">손절선 · 정리 검토</span>':'보유';
    h+='<tr><td class="l"><b>'+esc(x.tk)+'</b></td><td class="num">'+x.qty.toLocaleString('ko-KR',{maximumFractionDigits:4})+'</td><td class="num">'+(x.hasCost?'$'+x.avgUsd.toFixed(2):'—')+'</td><td class="num '+cl(x.ret)+'">'+(x.ret===null?'—':spc(x.ret))+'</td><td>'+sg+'</td></tr>';});
   h+='</tbody></table></div>';}
  h+='<details style="margin-top:10px"><summary>기준 설정</summary><div class="cpgrid" style="margin-top:8px">'
   +[['l1','1단계 하락 (%)'],['l2','2단계 하락 (%)'],['l3','3단계 하락 (%)'],['budget','단계당 매수금액 (원)'],['tp','목표 수익 (%)'],['sl','손절선 (%)']].map(function(a){return '<label class="fld"><span>'+a[1]+'</span><input type="number" step="any" data-dc="'+a[0]+'" value="'+esc(c[a[0]])+'"></label>';}).join('')
   +'</div></details><p class="note">추천은 단순 규칙(전일 대비 하락률)이며 투자 권유가 아닙니다. 3배 레버리지는 더 빠질 수 있으니 금액은 여유 자금으로만 정하세요. "단타로 기록"은 현재가로 <b>단타</b> 계좌에 매수를 넣어 기존 평단과 섞이지 않게 합니다. 3단계 금액은 단계 수 × 단계당 금액입니다. 24시간 선물가 기준 종목은 미국 장 시간이 아니면 실제 종가와 다를 수 있습니다.</p></div>';
  return h;}
function bindDip(){
  Array.prototype.forEach.call(document.querySelectorAll('[data-mkn]'),function(e){e.onclick=function(){openMk(e.getAttribute('data-mkn'));};});
  var wa=function(){var i=document.getElementById('wAdd');if(!i)return;var k=i.value.trim().toUpperCase();if(!/^([A-Z][A-Z.\-]{0,5}|\d{6})$/.test(k)){i.value='';i.placeholder='형식 오류: 영문 티커 또는 6자리 숫자';return;}
    S.watch=S.watch||[];if(S.watch.indexOf(k)<0)S.watch.push(k);save();render();setTimeout(function(){liveRefresh();},50);};
  var wb=document.getElementById('wBtn');if(wb)wb.onclick=wa;var wi=document.getElementById('wAdd');if(wi)wi.onkeydown=function(e){if(e.key==='Enter')wa();};
  Array.prototype.forEach.call(document.querySelectorAll('[data-wdel]'),function(a){a.onclick=function(e){e.preventDefault();S.watch=(S.watch||[]).filter(function(x){return x!==a.getAttribute('data-wdel');});save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-mkv]'),function(b){b.onclick=function(){S.set.mkView=b.getAttribute('data-mkv');save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-dc]'),function(i){i.onchange=function(){dipCfg()[i.getAttribute('data-dc')]=num(i.value);save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-dip]'),function(b){b.onclick=function(){var tk=b.getAttribute('data-dip'),r=dipRows().filter(function(x){return x.tk===tk;})[0];if(!r||!(r.qty>0))return;
    if(!confirm(tk+' '+r.qty+'주를 $'+r.p.toFixed(2)+'에 단타 계좌로 기록할까요?'))return;
    S.trades.push({id:S.nextId.trades++,date:today(),acct:'단타',mkt:'US',tk:tk,side:'매수',price:r.p,qty:r.qty,fx:num(S.set.fx),fee:0,memo:'하락 매수 '+spc(r.chg)});save();render();};});}

/* ---------- 관심종목 (미장/국장) ---------- */
var SDB=[['TSLA','테슬라','US'],['NVDA','엔비디아','US'],['AAPL','애플','US'],['MSFT','마이크로소프트','US'],['GOOGL','구글 알파벳','US'],['AMZN','아마존','US'],['META','메타','US'],['AVGO','브로드컴','US'],['AMD','AMD','US'],['INTC','인텔','US'],['MU','마이크론','US'],['TSM','TSMC 대만반도체','US'],['PLTR','팔란티어','US'],['COIN','코인베이스','US'],['MSTR','마이크로스트래티지','US'],['NFLX','넷플릭스','US'],['ORCL','오라클','US'],['SMCI','슈퍼마이크로','US'],['ARM','ARM','US'],['QQQ','나스닥100 QQQ','US'],['SPY','S&P500 SPY','US'],['SCHD','슈드 SCHD','US'],['TQQQ','TQQQ 나스닥3배','US'],['SQQQ','SQQQ 나스닥인버스3배','US'],['SOXL','SOXL 반도체3배','US'],['SOXS','SOXS 반도체인버스3배','US'],['TSLL','TSLL 테슬라2배','US'],['TSLS','TSLS 테슬라인버스','US'],['PLTU','PLTU 팔란티어2배','US'],['NVDL','NVDL 엔비디아2배','US'],['SNXX','SNXX 샌디스크2배','US'],['KORU','KORU 한국3배','US'],['RAM','RAM','US'],['IQQQ','IQQQ','US'],['SNDK','샌디스크','US'],['SOXX','SOXX 반도체','US'],['SMH','SMH 반도체','US'],['VOO','VOO S&P500','US'],['JEPI','JEPI 커버드콜','US'],['TLT','TLT 미국장기채','US'],
['005930','삼성전자','KR'],['000660','SK하이닉스','KR'],['005380','현대차','KR'],['000270','기아','KR'],['066570','LG전자','KR'],['009150','삼성전기','KR'],['035420','NAVER 네이버','KR'],['035720','카카오','KR'],['012450','한화에어로스페이스','KR'],['042660','한화오션','KR'],['042700','한미반도체','KR'],['207940','삼성바이오로직스','KR'],['068270','셀트리온','KR'],['005490','POSCO홀딩스 포스코','KR'],['105560','KB금융','KR'],['055550','신한지주','KR'],['373220','LG에너지솔루션','KR'],['051910','LG화학','KR'],['006400','삼성SDI','KR'],['003670','포스코퓨처엠','KR'],['086520','에코프로','KR'],['247540','에코프로비엠','KR'],['196170','알테오젠','KR'],['329180','HD현대중공업','KR'],['028260','삼성물산','KR'],['352820','하이브','KR'],['259960','크래프톤','KR'],['102110','TIGER 200','KR'],['069500','KODEX 200','KR'],['122630','KODEX 레버리지','KR'],['114800','KODEX 인버스','KR'],['133690','TIGER 미국나스닥100','KR'],['379800','KODEX 미국S&P500','KR']];
function symInfo(k){var e=SDB.filter(function(x){return x[0]===k;})[0];return e?{tk:k,name:e[1],m:e[2]}:{tk:k,name:k,m:/^\d{6}$/.test(k)?'KR':'US'};}
function watchAdd(k){S.watch=S.watch||[];if(S.watch.indexOf(k)<0)S.watch.push(k);save();}
function vWatch(){
  var f=S.wf||'전체',W=(S.watch||[]).map(symInfo).filter(function(x){return f==='전체'||(f==='미장'?x.m==='US':x.m==='KR');});
  var h='<div class="card"><h2>관심종목 <span class="sub">검색해서 ★ 추가 · 줄을 누르면 차트</span></h2><div class="row" style="gap:6px;flex-wrap:wrap"><input id="wq" placeholder="종목 검색 (예: 테슬라, 삼성전자, TSLA, 005930)" style="width:300px;max-width:100%" aria-label="종목 검색" autocomplete="off"></div><div id="wRes" style="margin-top:8px"></div></div>'
   +'<div class="card"><div class="row" style="gap:6px;margin-bottom:8px">'+['전체','미장','국장'].map(function(t){return '<button type="button" class="'+(t===f?'':'ghost')+'" data-wf="'+t+'">'+t+'</button>';}).join('')+'</div>';
  if(!W.length)return h+'<p class="note">아직 추가한 종목이 없습니다. 위에서 검색해 ★ 추가를 눌러 보세요.</p></div>';
  h+='<div class="scroll"><table><thead><tr><th>종목</th><th>시장</th><th>현재가</th><th>일간%</th><th></th></tr></thead><tbody>';
  W.forEach(function(x){var d=MKT[x.tk],ch=d&&d.prev>0?d.p/d.prev-1:null,kr=x.m==='KR';
    h+='<tr data-mkn="'+esc(x.tk)+'" style="cursor:pointer"><td class="l"><b>'+esc(x.name)+'</b> <span class="sub">'+esc(x.tk)+'</span></td><td><span class="pill">'+(kr?'국장':'미장')+'</span></td><td class="num">'+(d?(kr?'₩ ':'$ ')+d.p.toLocaleString('ko-KR',{minimumFractionDigits:kr?0:2,maximumFractionDigits:kr?0:2}):'차트로 보기')+'</td><td class="num '+cl(ch)+'">'+(ch===null?'—':spc(ch))+'</td><td><a href="#" data-wdel="'+esc(x.tk)+'" aria-label="삭제" style="text-decoration:none">✕</a></td></tr>';});
  return h+'</tbody></table></div><p class="note">미장 시세는 시세 연동 상태에 따라 표시됩니다. 국장은 시세 서버가 없어 현재가는 비고, 차트만 볼 수 있습니다. 검색 목록은 자주 찾는 종목만 들어 있어서, 없는 종목은 티커나 6자리 코드를 그대로 입력하면 추가됩니다.</p></div>';}
function bindWatch(){
  var res=document.getElementById('wRes'),q=document.getElementById('wq');
  var show=function(){var v=q.value.trim(),u=v.toUpperCase(),l=v.toLowerCase();if(!v){res.innerHTML='';return;}
    var hit=SDB.filter(function(x){return x[0].toLowerCase().indexOf(l)>=0||x[1].toLowerCase().indexOf(l)>=0;}).slice(0,8),h='';
    hit.forEach(function(x){var on=(S.watch||[]).indexOf(x[0])>=0;h+='<div class="row" style="gap:8px;align-items:center;padding:4px 0"><span class="pill">'+(x[2]==='KR'?'국장':'미장')+'</span><b>'+esc(x[1])+'</b><span class="sub">'+esc(x[0])+'</span><button type="button" class="'+(on?'ghost':'')+'" data-wadd="'+esc(x[0])+'">'+(on?'★ 추가됨':'☆ 추가')+'</button></div>';});
    if(/^([A-Z][A-Z.\-]{0,5}|\d{6})$/.test(u)&&!SDB.some(function(x){return x[0]===u;}))h+='<div class="row" style="gap:8px;align-items:center;padding:4px 0"><span class="pill">'+(/^\d/.test(u)?'국장':'미장')+'</span><b>'+esc(u)+'</b><span class="sub">코드로 직접 추가</span><button type="button" data-wadd="'+esc(u)+'">☆ 추가</button></div>';
    res.innerHTML=h||'<span class="sub">검색 결과가 없습니다. 티커(영문)나 6자리 코드를 입력해 보세요.</span>';
    Array.prototype.forEach.call(res.querySelectorAll('[data-wadd]'),function(b){b.onclick=function(){watchAdd(b.getAttribute('data-wadd'));render();setTimeout(function(){liveRefresh();},50);};});};
  if(q)q.oninput=show;
  Array.prototype.forEach.call(document.querySelectorAll('[data-wf]'),function(b){b.onclick=function(){S.wf=b.getAttribute('data-wf');save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-mkn]'),function(e){e.onclick=function(){openMk(e.getAttribute('data-mkn'));};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-wdel]'),function(a){a.onclick=function(ev){ev.preventDefault();ev.stopPropagation();S.watch=(S.watch||[]).filter(function(x){return x!==a.getAttribute('data-wdel');});save();render();};});}

/* ---------- 뉴스 (자동 수집 · 중요도 점수 · 한국어 번역) ---------- */
var NEWS={items:[],t:0,busy:false,ok:0,src:''};
var NFEEDS=[
 {n:'구글뉴스 이슈',u:'https://news.google.com/rss/search?q='+encodeURIComponent('은행 파산 OR 뱅크런 OR 구제금융 OR 긴급 OR 행정명령 OR 제재 OR 관세 OR 신용등급 OR 상장폐지 OR 거래정지 OR 금융위기 when:12h')+'&hl=ko&gl=KR&ceid=KR:ko'},
 {n:'구글뉴스 종목이슈',u:'https://news.google.com/rss/search?q='+encodeURIComponent('(엔비디아 OR 테슬라 OR 팔란티어 OR 반도체 OR 비트코인) (규제 OR 소송 OR 인수 OR 승인 OR 리콜 OR 수출규제 OR 조사 OR 해킹 OR 제재) when:12h')+'&hl=ko&gl=KR&ceid=KR:ko'},
 {n:'Google News US',u:'https://news.google.com/rss/search?q='+encodeURIComponent('"bank failure" OR FDIC OR "emergency" OR "executive order" OR tariffs OR sanctions OR "SEC charges" OR "trading halt" OR downgrade OR bankruptcy when:12h')+'&hl=en-US&gl=US&ceid=US:en'},
 {n:'CNBC Top',u:'https://www.cnbc.com/id/100003114/device/rss/rss.html'}];
var NK_HI=/파산|부도|디폴트|뱅크런|구제금융|긴급|서킷|거래정지|상장폐지|국유화|bankruptcy|bank failure|bank run|collapse|default|insolven|emergency|trading halt|circuit breaker|bailout|FDIC/i;
var NK_MID=/행정명령|제재|관세|규제|소송|조사|수사|해킹|리콜|인수|합병|승인|금리\s*(인상|인하|동결|결정)|연준|FOMC|신용등급|강등|파월|전쟁|침체|executive order|sanction|tariff|regulat|lawsuit|probe|investigat|hack|recall|acquisition|merger|approv|rate (hike|cut|decision)|downgrade|powell|\bwar\b|recession/i;
var NK_STK=/엔비디아|테슬라|팔란티어|반도체|삼성전자|하이닉스|비트코인|nvidia|tesla|palantir|semiconductor|bitcoin|tqqq|soxl|tsll|pltu/i;
var NK_NOISE=/마감|브리핑|BRIEF|주간|반등|급등|급락|폭락|상승\s*출발|하락\s*출발|올랐|내렸|전망|오늘의|시황|증시 요약|코스피|코스닥|나스닥 지수|종가|weekly|rall(y|ies)|closes?\b|stocks? (rise|fall|gain|slip)|market wrap|what to watch|futures/i;
function newsScore(t){var s=0;if(NK_HI.test(t))s+=6;if(NK_MID.test(t))s+=4;if(NK_STK.test(t))s+=2;if(NK_NOISE.test(t)&&!NK_HI.test(t))s-=6;return s;}
async function nfetch(u,ms){try{var ac=new AbortController(),tm=setTimeout(function(){ac.abort();},ms||7000);var r=await fetch(u,{cache:'no-store',signal:ac.signal});clearTimeout(tm);return r.ok?await r.text():null;}catch(e){return null;}}
function parseRss(txt){var out=[];try{var d=new DOMParser().parseFromString(txt,'text/xml');Array.prototype.forEach.call(d.querySelectorAll('item'),function(it){var g=function(k){var e=it.querySelector(k);return e?e.textContent:'';};out.push({title:g('title'),link:g('link'),date:g('pubDate'),source:g('source')});});}catch(e){}return out;}
async function rssGet(u){
  u=u+(u.indexOf('?')<0?'?':'&')+'_='+Math.floor(Date.now()/60000);
  var j=await jget('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(u),7000);
  if(j&&j.items&&j.items.length)return j.items.map(function(x){return {title:x.title,link:x.link,date:x.pubDate,source:''};});
  var prox=['https://api.allorigins.win/raw?url=','https://corsproxy.io/?','https://api.codetabs.com/v1/proxy?quest='];
  for(var i=0;i<prox.length;i++){var t=await nfetch(prox[i]+encodeURIComponent(u),7000);if(t){var it=parseRss(t);if(it.length)return it;}}
  return [];}
function ntr(){try{return JSON.parse(localStorage.getItem('stk_news_tr')||'{}');}catch(e){return {};}}
async function transl(text){
  var j=await jget('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=ko&dt=t&q='+encodeURIComponent(text),6000);
  if(j&&j[0]&&j[0].length){var r='';j[0].forEach(function(p){if(p&&p[0])r+=p[0];});if(r)return r;}
  var m=await jget('https://api.mymemory.translated.net/get?q='+encodeURIComponent(text)+'&langpair=en|ko',6000);
  if(m&&m.responseData&&m.responseData.translatedText&&!/MYMEMORY|QUERY LENGTH/i.test(m.responseData.translatedText))return m.responseData.translatedText;
  return '';}
async function newsRefresh(){
  if(NEWS.busy&&Date.now()-(NEWS.bt||0)<45000)return;NEWS.busy=true;NEWS.bt=Date.now();NEWS.last=Date.now();newsPaint();
  try{
    var res=await Promise.all(NFEEDS.map(function(f){return rssGet(f.u).then(function(a){return a.map(function(x){x.feed=f.n;return x;});});}));
    NEWS.st=NFEEDS.map(function(f,i){return f.n+' '+res[i].length+'건';}).join(' · ');var seen={},all=[],now=Date.now();
    res.forEach(function(a){a.forEach(function(x){
      var title=String(x.title||'').replace(/\s+/g,' ').trim(),src=x.source||'',m=title.match(/^(.*) - ([^-]{2,40})$/);
      if(m){title=m[1];if(!src)src=m[2];}
      if(!title||!/^https?:/.test(x.link||''))return;
      var ds=String(x.date||''),ts=(/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(ds)?Date.parse(ds.replace(' ','T')+'Z'):Date.parse(ds))||0;if(ts&&now-ts>36*3600e3)return;
      var k=title.toLowerCase().replace(/[^a-z0-9가-힣]/g,'').slice(0,28);if(seen[k])return;seen[k]=1;
      all.push({title:title,ko:/[가-힣]/.test(title)?title:'',link:x.link,ts:ts,src:src||x.feed,score:newsScore(title)});});});
    all.forEach(function(x){x.rank=x.score-(x.ts?Math.max(0,(now-x.ts)/3600e3)/1.5:9);});all.sort(function(a,b){return b.rank-a.rank||b.ts-a.ts;});
    var cache=ntr(),todo=[];
    all.forEach(function(x){if(!x.ko){if(cache[x.title])x.ko=cache[x.title];else if(x.score>=3&&todo.length<14)todo.push(x);}});
    NEWS.ok=res.filter(function(a){return a.length;}).length;if(NEWS.ok&&all.length){NEWS.items=all;NEWS.t=now;}NEWS.src=NFEEDS.length+'곳 중 '+NEWS.ok+'곳 연결';
    newsPaint();
    await Promise.all(todo.map(function(x){return transl(x.title).then(function(t){if(t){x.ko=t;cache[x.title]=t;}});}));
    try{var ks=Object.keys(cache);if(ks.length>300)ks.slice(0,ks.length-300).forEach(function(k){delete cache[k];});localStorage.setItem('stk_news_tr',JSON.stringify(cache));}catch(e){}
  }catch(e){}
  NEWS.busy=false;newsPaint();}
function newsPaint(){if(tab!=='news'&&tab!=='dash')return;var a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;render();}
function ago(ts){if(!ts)return '';var m=Math.round((Date.now()-ts)/60000);return m<1?'방금':m<60?m+'분 전':m<1440?Math.floor(m/60)+'시간 전':Math.floor(m/1440)+'일 전';}
function newsRow(x){return '<div style="padding:8px 0;border-bottom:1px solid var(--line,#e5e7ee)">'+(NK_HI.test(x.title)?'<span class="pill bad">🚨 속보성</span> ':'')+'<a href="'+esc(x.link)+'" target="_blank" rel="noopener noreferrer" style="font-weight:600;text-decoration:none">'+esc(x.ko||x.title)+'</a>'+(x.ko&&x.ko!==x.title?'<div class="sub" style="margin-top:2px">'+esc(x.title)+'</div>':(!x.ko?'<div class="sub" style="margin-top:2px">번역 대기 중이거나 번역 실패 (원문)</div>':''))+'<div class="sub">'+esc(x.src)+(x.ts?' · '+ago(x.ts):'')+'</div></div>';}
function vNewsCard(){
  var it=NEWS.items.filter(function(x){return x.score>=4;}).slice(0,6),fb=false;if(!it.length&&NEWS.items.length){it=NEWS.items.slice().sort(function(a,b){return b.ts-a.ts;}).slice(0,6);fb=true;}
  var h='<div class="card"><h2>중요 뉴스 <span class="sub">'+(NEWS.t?new Date(NEWS.t).toLocaleTimeString('ko-KR')+' 기준 · 5분마다 자동 갱신'+(NEWS.last&&NEWS.t&&NEWS.last-NEWS.t>60000&&!NEWS.busy?' (최근 갱신 실패, 이전 결과)':''):'불러오는 중…')+'</span> <button type="button" class="ghost" id="nRef2">'+(NEWS.busy?'불러오는 중…':'새로고침')+'</button></h2>';
  if(!it.length)h+='<p class="note">'+(NEWS.busy||!NEWS.t?'뉴스를 불러오는 중입니다.':'지금 표시할 중요 뉴스가 없거나 뉴스 서버 연결에 실패했습니다.')+'</p>';
  else h+=(fb?'<p class="sub">중요 이슈가 없어 시황 뉴스를 최신순으로 보여 드립니다.</p>':'')+it.map(newsRow).join('')+'<div style="margin-top:8px"><a href="#news">뉴스 더 보기 →</a></div>';
  return h+'</div>';}
function vNews(){
  var f=S.nf||'중요',L=NEWS.items.filter(function(x){return f==='전체'||(f==='중요'?x.score>=4:NK_STK.test(x.title));}).slice(0,60),fb=false;if(!L.length&&NEWS.items.length&&f==='중요'){L=NEWS.items.slice().sort(function(a,b){return b.ts-a.ts;}).slice(0,30);fb=true;}
  var h='<div class="card"><h2>금융·미국 뉴스 <span class="sub">'+(NEWS.t?new Date(NEWS.t).toLocaleTimeString('ko-KR')+' 기준 · '+esc(NEWS.src)+(NEWS.last&&NEWS.last-NEWS.t>60000&&!NEWS.busy?' (최근 갱신 실패, 이전 결과)':''):'불러오는 중…')+'</span></h2><div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">'
   +['중요','내 관심','전체'].map(function(t){return '<button type="button" class="'+(t===f?'':'ghost')+'" data-nf="'+t+'">'+t+'</button>';}).join('')+'<button type="button" class="ghost" id="nRef">'+(NEWS.busy?'불러오는 중…':'새로고침')+'</button></div>';
  h+=(fb?'<p class="note">지금은 파산·규제·관세 같은 중요 이슈가 없어서, 시황 뉴스를 최신순으로 보여 드립니다.</p>':'')+(L.length?L.map(newsRow).join(''):'<p class="note">'+(NEWS.busy?'뉴스를 불러오는 중입니다.':(NEWS.t?'이 조건에 맞는 뉴스가 없습니다. 전체를 눌러 보세요.':'뉴스 서버 연결에 실패했습니다. 새로고침을 눌러 보세요. (뉴스 중계 서비스가 막혔거나 인터넷 연결 문제일 수 있어요.)'))+'</p>')+(NEWS.st?'<p class="sub">수집 상태: '+esc(NEWS.st)+'</p>':'');
  return h+'<p class="note">여러 뉴스 서비스(구글뉴스, CNBC)의 제목을 모아 키워드(파산, 금리, 관세, 급락 등)로 중요도를 매기고, 영어는 자동 번역합니다. 번역과 중요도는 자동이라 틀릴 수 있고 속보성 표시는 사실 확인이 아닙니다. 중요한 내용은 링크로 원문과 출처를 꼭 확인하세요.</p></div>';}
function bindNews(){
  Array.prototype.forEach.call(document.querySelectorAll('[data-nf]'),function(b){b.onclick=function(){S.nf=b.getAttribute('data-nf');save();render();};});
  var r=document.getElementById('nRef');if(r)r.onclick=function(){NEWS.last=0;newsRefresh();};
  if(Date.now()-(NEWS.last||0)>300000)newsRefresh();}
function newsLoop(){var go=function(){if(document.visibilityState==='hidden'||S.set.live===false)return;if(Date.now()-(NEWS.last||0)>=290000)newsRefresh();};setInterval(go,30000);document.addEventListener('visibilitychange',go);window.addEventListener('focus',go);}
/* ---------- 주문 통합관리 (order_hub 웹 방식, 브라우저 내장형) ---------- */
var OH_FIELDS=[['order_no','주문번호',1],['item_no','상품주문번호'],['ordered_at','주문일시'],['product_name','상품명',1],['option_name','옵션'],['quantity','수량'],['price','결제금액'],['seller_code','판매자상품코드'],['buyer_name','주문자'],['receiver_name','받는분'],['receiver_phone','연락처'],['zipcode','우편번호'],['address','주소'],['memo','배송메모']];
var OH_SYN={order_no:['주문번호','주문 번호','Order No'],item_no:['상품주문번호','상품주문 번호','주문상세번호'],ordered_at:['주문일시','주문일','결제일','결제일시','주문일자'],product_name:['상품명','등록상품명','노출상품명','품명'],option_name:['옵션','옵션명','옵션정보','옵션 정보'],quantity:['수량','구매수(수량)','구매수량','주문수량'],price:['결제금액','결제액','최종 상품별 총 주문금액','상품별 총 주문금액','주문금액','판매가'],seller_code:['판매자상품코드','판매자 상품코드','상품코드','판매자코드','SKU'],buyer_name:['주문자','주문자명','구매자','구매자명'],receiver_name:['수령인','수취인','수취인명','수취인이름','받는분','받는사람','수령자','수령인명'],receiver_phone:['수령인연락처','수취인연락처1','수취인전화번호','연락처','받는분연락처','수령인 연락처','수취인 연락처','휴대폰','핸드폰','수령자연락처'],zipcode:['우편번호','수취인우편번호'],address:['주소','통합배송지','수취인 주소','배송지','배송지주소','수령인주소','수취인주소'],memo:['배송메모','배송메세지','배송요청사항','배송 메모','배송요청','요청사항']};
var OH_ST={NEW:'신규',CONFIRMED:'발주확인',SHIPPED:'발송완료',CANCELED:'취소'};
var OH_ABLY={order_no:'주문번호',item_no:'상품주문번호',ordered_at:'주문일시',product_name:'상품명',option_name:'옵션',quantity:'수량',price:'결제금액',receiver_name:'수령인',receiver_phone:'수령인연락처',zipcode:'우편번호',address:'주소',memo:'배송메모'};
var OH_VIEWS=[['dash','대시보드'],['orders','주문관리'],['collect','주문수집'],['inv','송장관리'],['sku','상품매칭'],['logs','수집기록'],['chs','판매처 설정']];
var OH_MSG={};
function ohInit(){var o=S.oh=S.oh||{};o.orders=o.orders||[];o.sku=o.sku||[];o.logs=o.logs||[];o.next=o.next||1;o.view=o.view||'dash';if(!o.v3){o.v3=1;o.mode='api';}o.mode=o.mode||'api';o.srv=o.srv||'';o.tok=o.tok||'';o.sites=o.sites||[{name:'쿠팡 주문수집',url:o.url||'',memo:'하루 2회 자동 수집(07:00·19:00) · 송장 전송'}];o.url=o.url||'';o.courier=o.courier||'CJ대한통운';o.f=o.f||{status:'NEW',ch:'',q:'',from:'',to:''};
  o.chs=o.chs||[{code:'ably',name:'에이블리',cols:Object.assign({},OH_ABLY),hr:1,on:true},{code:'smartstore',name:'스마트스토어(엑셀)',cols:{},hr:1,on:true},{code:'coupang',name:'쿠팡(엑셀)',cols:{},hr:1,on:true}];return o;}
function ohCh(code){var c=ohInit().chs.filter(function(x){return x.code===code;})[0];return c?c.name:code;}
function ohDate(v){if(v==null||v==='')return '';var s=String(v).trim();if(/^\d{5}(\.\d+)?$/.test(s)&&+s>20000&&+s<80000){return new Date(Math.round((+s-25569)*86400000)).toISOString().slice(0,19);}
  s=s.replace(/\./g,'-').replace(/\//g,'-');var m=s.match(/(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);if(!m)return s;var z=function(x){return ('0'+x).slice(-2);};return m[1]+'-'+z(m[2])+'-'+z(m[3])+(m[4]?'T'+z(m[4])+':'+m[5]+':'+z(m[6]||'00'):'');}
/* --- 파일 읽기: xlsx(브라우저 내장 압축해제) / csv --- */
function ohXmlDec(s){return String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,function(_,d){return String.fromCharCode(+d);}).replace(/&amp;/g,'&');}
async function ohInflate(u8){var ds=new DecompressionStream('deflate-raw'),w=ds.writable.getWriter();w.write(u8);w.close();return new Uint8Array(await new Response(ds.readable).arrayBuffer());}
function ohEntries(buf){var u=new Uint8Array(buf),dv=new DataView(buf),n=u.length,e=-1;for(var i=n-22;i>=Math.max(0,n-66000);i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break;}}
  if(e<0)throw new Error('xlsx 파일이 아닙니다 (.xlsx 또는 .csv 로 올려 주세요)');var cnt=dv.getUint16(e+10,true),off=dv.getUint32(e+16,true),out={},td=new TextDecoder();
  for(var k=0;k<cnt;k++){var m=dv.getUint16(off+10,true),cs=dv.getUint32(off+20,true),nl=dv.getUint16(off+28,true),xl=dv.getUint16(off+30,true),cl=dv.getUint16(off+32,true),lo=dv.getUint32(off+42,true),name=td.decode(u.subarray(off+46,off+46+nl));
    var s0=lo+30+dv.getUint16(lo+26,true)+dv.getUint16(lo+28,true);out[name]={m:m,d:u.subarray(s0,s0+cs)};off+=46+nl+xl+cl;}return out;}
async function ohEntText(ent,name){var x=ent[name];if(!x)return '';var d=x.m===8?await ohInflate(x.d):x.d;return new TextDecoder().decode(d);}
function ohColIdx(ref){var m=/^([A-Z]+)/.exec(ref),n=0;if(!m)return 0;for(var i=0;i<m[1].length;i++)n=n*26+m[1].charCodeAt(i)-64;return n-1;}
async function ohReadXlsx(buf){var ent=ohEntries(buf),wb=await ohEntText(ent,'xl/workbook.xml'),rel=await ohEntText(ent,'xl/_rels/workbook.xml.rels'),path='xl/worksheets/sheet1.xml';
  var sm=/<sheet\b[^>]*?r:id="([^"]+)"/.exec(wb);if(sm){var rm=new RegExp('<Relationship\\b[^>]*?Id="'+sm[1]+'"[^>]*?>').exec(rel);if(rm){var tg=/Target="([^"]+)"/.exec(rm[0]);if(tg)path=tg[1].charAt(0)==='/'?tg[1].slice(1):'xl/'+tg[1].replace(/^\.\//,'');}}
  if(!ent[path]){var ks=Object.keys(ent).filter(function(k){return /^xl\/worksheets\/sheet\d+\.xml$/.test(k);}).sort();path=ks[0];}
  if(!path)throw new Error('시트를 찾지 못했습니다');
  var ss=[],sx=(await ohEntText(ent,'xl/sharedStrings.xml')).replace(/<rPh\b[\s\S]*?<\/rPh>/g,'');sx.replace(/<si\b[^>]*>([\s\S]*?)<\/si>/g,function(_,b){var t='';b.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g,function(_,v){t+=ohXmlDec(v);return '';});ss.push(t);return '';});
  var sh=await ohEntText(ent,path),rows=[];
  sh.replace(/<row\b[^>]*>([\s\S]*?)<\/row>/g,function(_,rb){var r=[];rb.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g,function(_,at,body){var ref=/\br="([A-Z]+\d+)"/.exec(at),t=/\bt="([^"]+)"/.exec(at),ci=ref?ohColIdx(ref[1]):r.length,val='';
      if(body){if(t&&t[1]==='inlineStr'){body.replace(/<t\b[^>]*>([\s\S]*?)<\/t>/g,function(_,v){val+=ohXmlDec(v);return '';});}else{var v=/<v>([\s\S]*?)<\/v>/.exec(body);if(v){val=ohXmlDec(v[1]);if(t&&t[1]==='s')val=ss[+val]||'';else if(t&&t[1]==='b')val=val==='1'?'TRUE':'FALSE';}}}
      r[ci]=val;return '';});rows.push(r);return '';});
  return rows;}
function ohCsv(txt){var rows=[],r=[],f='',q=false;txt=txt.replace(/^﻿/,'');for(var i=0;i<txt.length;i++){var c=txt[i];if(q){if(c==='"'){if(txt[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;}else if(c==='"')q=true;else if(c===','){r.push(f);f='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;r.push(f);f='';rows.push(r);r=[];}else f+=c;}
  if(f!==''||r.length){r.push(f);rows.push(r);}return rows;}
async function ohReadFile(file){var buf=await file.arrayBuffer(),u=new Uint8Array(buf);
  if(u[0]===0x50&&u[1]===0x4B)return ohReadXlsx(buf);
  var txt;try{txt=new TextDecoder('utf-8',{fatal:true}).decode(buf);}catch(e){txt=new TextDecoder('euc-kr').decode(buf);}return ohCsv(txt);}
/* --- 엑셀 만들기 (압축 없는 xlsx) --- */
function ohCrc(u){var t=ohCrc.t;if(!t){t=ohCrc.t=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}}var c2=0xFFFFFFFF;for(var i=0;i<u.length;i++)c2=t[(c2^u[i])&255]^(c2>>>8);return (c2^0xFFFFFFFF)>>>0;}
function ohZip(files){var enc=new TextEncoder(),parts=[],cd=[],off=0;
  files.forEach(function(f){var nm=enc.encode(f.n),crc=ohCrc(f.d),h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,f.d.length,true);h.setUint32(22,f.d.length,true);h.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(h.buffer),nm,f.d);var c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,f.d.length,true);c.setUint32(24,f.d.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cd.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+f.d.length;});
  var cdl=0;cd.forEach(function(x){cdl+=x.length;});var e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdl,true);e.setUint32(16,off,true);
  return new Blob(parts.concat(cd,[new Uint8Array(e.buffer)]),{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
function ohColName(i){var s='';i++;while(i>0){var m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;}
function ohXlsx(rows){var enc=new TextEncoder(),x=function(s){return String(s==null?'':s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');};
  var sh='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetData>';
  rows.forEach(function(r,ri){sh+='<row r="'+(ri+1)+'">';r.forEach(function(v,ci){sh+='<c r="'+ohColName(ci)+(ri+1)+'" t="inlineStr"><is><t xml:space="preserve">'+x(v)+'</t></is></c>';});sh+='</row>';});sh+='</sheetData></worksheet>';
  var H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return ohZip([{n:'[Content_Types].xml',d:enc.encode(H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>')},
    {n:'_rels/.rels',d:enc.encode(H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>')},
    {n:'xl/workbook.xml',d:enc.encode(H+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="주문" sheetId="1" r:id="rId1"/></sheets></workbook>')},
    {n:'xl/_rels/workbook.xml.rels',d:enc.encode(H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')},
    {n:'xl/worksheets/sheet1.xml',d:enc.encode(sh)}]);}
function ohDl(name,blob){var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},800);}
var OH_COLS=[['판매처','ch'],['주문번호','no'],['주문일시','at'],['받는분','rcv'],['연락처','phone'],['우편번호','zip'],['주소','addr'],['상품명','name'],['옵션','opt'],['수량','qty'],['금액','price'],['내상품코드','sku'],['배송메모','memo'],['상태','st'],['택배사','courier'],['송장번호','inv']];
function ohExport(list,fname){var rows=[OH_COLS.map(function(c){return c[0];})];list.forEach(function(o){rows.push(OH_COLS.map(function(c){var v=o[c[1]];if(c[1]==='ch')v=ohCh(v);else if(c[1]==='st')v=OH_ST[v]||v;else if(c[1]==='at')v=String(v||'').replace('T',' ');return v==null?'':v;}));});ohDl(fname+'.xlsx',ohXlsx(rows));}
/* --- 수집 (엑셀 → 주문) --- */
function ohParse(rows,ch){var all=[];Object.keys(OH_SYN).forEach(function(k){all=all.concat(OH_SYN[k]);});var best=-1,bi=0;
  for(var i=0;i<Math.min(rows.length,10);i++){var n=0;(rows[i]||[]).forEach(function(h){if(all.indexOf(String(h==null?'':h).trim())>=0)n++;});if(n>best){best=n;bi=i;}}
  if(best<2)bi=Math.max(0,(ch.hr||1)-1);
  var hd=(rows[bi]||[]).map(function(h){return String(h==null?'':h).trim();}),ix={};hd.forEach(function(h,i){if(h&&ix[h]==null)ix[h]=i;});
  var col={};OH_FIELDS.forEach(function(f){var k=f[0],c=null,m=(ch.cols||{})[k];if(m&&ix[m]!=null)c=ix[m];else{var s=OH_SYN[k]||[];for(var j=0;j<s.length;j++)if(ix[s[j]]!=null){c=ix[s[j]];break;}}col[k]=c;});
  var miss=OH_FIELDS.filter(function(f){return f[2]&&col[f[0]]==null;}).map(function(f){return f[1];});
  if(miss.length)throw new Error('엑셀에서 못 찾은 열: '+miss.join(', ')+' · 파일의 머리글: '+hd.filter(Boolean).slice(0,15).join(', ')+' → [판매처 설정]에서 열 이름을 맞춰 주세요');
  var get=function(r,k,d){var c=col[k];if(c==null)return d==null?'':d;var v=r[c];return v==null||v===''?(d==null?'':d):String(v).trim();},out=[];
  rows.slice(bi+1).forEach(function(r){if(!r||!r.some(function(v){return v!=null&&v!=='';}))return;var no=get(r,'order_no');if(!no)return;
    var nm=get(r,'product_name'),op=get(r,'option_name'),it=get(r,'item_no')||(no+'|'+nm+'|'+op);
    out.push({ch:ch.code,no:no,item:it,at:ohDate(get(r,'ordered_at')),name:nm,opt:op,qty:Math.max(1,Math.round(num(get(r,'quantity','1')))),price:Math.round(num(get(r,'price','0'))),code:get(r,'seller_code'),buyer:get(r,'buyer_name'),rcv:get(r,'receiver_name'),phone:get(r,'receiver_phone'),zip:get(r,'zipcode'),addr:get(r,'address'),memo:get(r,'memo')});});
  return out;}
function ohSkuOf(o,ch,nm,op){var m=o.sku.filter(function(s){return s.ch===ch&&s.name===nm&&s.opt===op;})[0];return m?m.code:'';}
function ohAdd(list,chCode,by){var o=ohInit(),seen={};o.orders.forEach(function(x){seen[x.ch+'\u0001'+x.item]=1;});var ins=0;
  list.forEach(function(x){var k=x.ch+'\u0001'+x.item;if(seen[k])return;seen[k]=1;x.id=o.next++;x.sku=ohSkuOf(o,x.ch,x.name,x.opt);x.st='NEW';x.courier='';x.inv='';x.by='';x.col=new Date().toISOString().slice(0,19);o.orders.push(x);ins++;});
  o.logs.unshift({at:new Date().toISOString().slice(0,19).replace('T',' '),ch:chCode,fetched:list.length,ins:ins,err:'',by:by||'나'});o.logs=o.logs.slice(0,200);return ins;}
function ohFiltered(){var f=ohInit().f,q=(f.q||'').toLowerCase();return ohInit().orders.filter(function(x){if(f.status&&x.st!==f.status)return false;if(f.ch&&x.ch!==f.ch)return false;var d=String(x.at||'').slice(0,10);if(f.from&&(!d||d<f.from))return false;if(f.to&&(!d||d>f.to))return false;
  if(q&&[x.no,x.name,x.opt,x.rcv,x.buyer,x.phone,x.sku].join(' ').toLowerCase().indexOf(q)<0)return false;return true;}).sort(function(a,b){return String(b.at).localeCompare(String(a.at));});}
/* --- 화면 --- */
function ohKpi(l,v){return '<div class="card" style="margin:0;padding:12px"><div class="sub">'+l+'</div><div class="num" style="font-size:22px;font-weight:700;margin-top:4px">'+v+'</div></div>';}
function vOh(){var o=ohInit();
  if(PAGE==='orders'){if(o.mode==='api')return vOhApi();if(o.mode==='hub')return vOhHub();var f0={dash:ohDash,orders:ohOrders,collect:ohCollect,inv:ohInv,sku:ohSku,logs:ohLogs,chs:ohChs}[o.view]||ohDash;return f0();}
  var h='<div class="card"><h2>주문 통합관리 <span class="sub">이셀러스·사방넷 같은 주문 수집</span></h2><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center">'
   +'<button type="button" id="ohMA" class="'+(o.mode==='api'?'':'ghost')+'">쿠팡 API 등록·수집</button><button type="button" id="ohM0" class="'+(o.mode==='hub'?'':'ghost')+'">사이트 바로가기</button><button type="button" id="ohM1" class="'+(o.mode==='local'?'':'ghost')+'">내장형 (이 대시보드에 저장)</button><button type="button" id="ohM2" class="'+(o.mode==='server'?'':'ghost')+'">서버 연결형 (order_hub 웹)</button></div>';
  if(o.mode==='api')return h+'</div>'+vOhApi();
  if(o.mode==='hub')return h+'</div>'+vOhHub();
  if(o.mode==='server')return h+vOhServer()+'</div>';
  h+='<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">'+OH_VIEWS.map(function(v){return '<button type="button" data-ohv="'+v[0]+'" class="'+(o.view===v[0]?'':'ghost')+'">'+v[1]+'</button>';}).join('')+'</div></div>';
  var fn={dash:ohDash,orders:ohOrders,collect:ohCollect,inv:ohInv,sku:ohSku,logs:ohLogs,chs:ohChs}[o.view]||ohDash;return h+fn();}
var OH_API={msg:'',orders:null};
function vOhApi(){var o=ohInit(),ok=/^https:\/\//.test(o.srv||'');
  var h='<div class="card"><h2>쿠팡 API 등록 <span class="sub">업체코드 · Access Key · Secret Key</span></h2>'
   +'<p class="note">쿠팡 Wing 아이디/비밀번호는 받지 않습니다. 키는 내 주문서버(order_hub)에만 암호화되어 저장되고, 이 화면에는 남기지 않습니다. 자동 수집은 서버가 하루 2번(07:00·19:00) 합니다.</p>'
   +'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-top:8px">'
   +'<label class="fld"><span>내 주문서버 주소 (https://...)</span><input id="oaS" value="'+esc(o.srv)+'" placeholder="https://order.내도메인.co.kr"></label>'
   +'<label class="fld"><span>서버 관리 비밀번호 (ADMIN_TOKEN)</span><input id="oaT" type="password" autocomplete="off" value="'+esc(o.tok)+'"></label>'
   +'<label class="fld"><span>업체코드 (A로 시작)</span><input id="oaV" autocomplete="off"></label>'
   +'<label class="fld"><span>Access Key</span><input id="oaA" type="password" autocomplete="off"></label>'
   +'<label class="fld"><span>Secret Key</span><input id="oaK" type="password" autocomplete="off"></label></div>'
   +'<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px"><button type="button" id="oaReg">등록</button><button type="button" class="ghost" id="oaTest">연결 테스트</button><button type="button" class="ghost" id="oaIp">서버 IP 확인</button><button type="button" class="ghost" id="oaRun">지금 주문 수집</button><button type="button" class="ghost" id="oaInv">송장 쿠팡 전송</button><button type="button" class="ghost" id="oaList">수집된 주문 보기</button>'+(ok?'<a href="'+esc(o.srv)+'" target="_blank" rel="noopener noreferrer"><button type="button" class="ghost">서버 화면 열기 ↗</button></a>':'')+'</div>'
   +'<p class="note" id="oaMsg">'+esc(OH_API.msg)+'</p>'
   +'<p class="note">서버가 없으면 등록·수집이 되지 않습니다. 쿠팡은 등록한 고정 IP의 서버에서만 호출을 받습니다. 키 발급 때 IP 칸에 서버 IP를 넣으세요. 키는 약 6개월마다 만료됩니다.</p></div>';
  var L=OH_API.orders;
  if(L)h+='<div class="card"><h2>수집된 주문 <span class="sub">'+L.length+'건 (최근)</span></h2><div class="scroll"><table><thead><tr><th>주문일시</th><th>주문번호</th><th>상품명</th><th>옵션</th><th>수량</th><th>금액</th><th>받는분</th><th>상태</th><th>송장</th></tr></thead><tbody>'
   +(L.map(function(x){return '<tr><td>'+esc(String(x.ordered_at||'').replace('T',' '))+'</td><td>'+esc(x.order_no)+'</td><td>'+esc(x.product_name)+'</td><td>'+esc(x.option_name)+'</td><td class="num">'+esc(x.quantity)+'</td><td class="num">'+won(+x.price||0)+'</td><td>'+esc(x.receiver_name)+'</td><td>'+esc(({NEW:'신규',CONFIRMED:'발주확인',SHIPPED:'발송완료',CANCELED:'취소'})[x.status]||x.status)+'</td><td>'+esc((x.courier||'')+' '+(x.invoice_no||''))+'</td></tr>';}).join('')||'<tr><td colspan="9" class="sub">주문 없음</td></tr>')+'</tbody></table></div></div>';
  return h;}
async function ohSrv(path,method,body){var o=ohInit();if(!/^https:\/\//.test(o.srv||''))throw new Error('서버 주소(https://)를 먼저 입력하세요');
  var r=await fetch(o.srv.replace(/\/+$/,'')+path,{method:method||'GET',headers:{'X-Admin-Token':o.tok,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
  var j=await r.json().catch(function(){return {};});if(!r.ok)throw new Error(j.detail||('서버 응답 '+r.status));return j;}
function vOhHub(){var o=ohInit(),L=o.sites;
  var h='<div class="card"><h2>내 사이트 바로가기 <span class="sub">누르면 새 페이지로 열립니다</span></h2><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px">';
  L.forEach(function(x,i){var ok=/^https:\/\//.test(x.url||'');
    h+='<div class="card" style="margin:0"><b>'+esc(x.name)+'</b><p class="sub" style="margin:4px 0 8px">'+esc(x.memo||'')+'</p>'
     +(ok?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer"><button type="button">열기 ↗</button></a>':'<span class="sub err">주소를 입력하세요</span>')
     +' <button type="button" class="ghost" data-hedit="'+i+'">주소 수정</button> <button type="button" class="ghost" data-hdel="'+i+'">삭제</button></div>';});
  h+='</div></div><div class="card"><h2>사이트 추가</h2><div class="row" style="gap:6px;flex-wrap:wrap"><input id="hbN" placeholder="이름 (예: 네이버 주문)" style="width:170px"><input id="hbU" placeholder="https://..." style="min-width:240px;flex:1"><input id="hbM" placeholder="메모(선택)" style="width:200px"><button type="button" id="hbAdd">추가</button></div>'
   +'<p class="note">주문 수집 서버(order_hub)는 따로 운영되는 별도 사이트입니다. 서버를 올린 뒤 주소를 넣어 두면 여기서 바로 열 수 있고, 다른 마켓/사이트도 같은 방식으로 추가합니다.</p></div>';
  return h;}
function vOhServer(){var o=ohInit(),u=o.url||'',ok=/^https:\/\/|^http:\/\/localhost/.test(u);
  var h='<p class="note">올려주신 <b>order_hub</b>(서버 + 로그인 + DB)를 서버에 올린 뒤 주소를 넣으면, 그 웹 화면이 이 탭 안에 그대로 열립니다. 마켓 API 수집·송장 전송은 이 방식이 맞습니다.</p>'
   +'<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px"><input id="ohUrl" placeholder="https://order.내도메인.co.kr" value="'+esc(u)+'" style="min-width:260px;flex:1"><button type="button" id="ohUrlSave">저장</button>'+(ok?'<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer"><button type="button" class="ghost">새 창으로 열기</button></a>':'')+'</div>';
  if(u&&!ok)h+='<p class="sub err" style="margin-top:6px">https:// 로 시작하는 주소만 쓸 수 있습니다.</p>';
  if(ok)h+='<iframe id="ohFrame" src="'+esc(u)+'" title="order_hub" referrerpolicy="no-referrer" sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-downloads" style="width:100%;height:78vh;border:1px solid var(--line,#e5e7ee);border-radius:8px;margin-top:10px;background:#fff"></iframe><p class="note">화면이 비어 있거나 로그인이 계속 풀리면 [새 창으로 열기]를 쓰세요. 서버를 이 대시보드 안에서 열려면 서버 설정에 EMBED_ORIGINS 가 필요합니다 (수정본 order_hub 참고).</p>';
  else h+='<p class="note" style="margin-top:10px">아직 서버 주소가 없습니다. 서버가 없다면 위의 [내장형]으로 먼저 쓰세요. 엑셀 수집·주문관리·송장·상품매칭은 서버 없이 됩니다.</p>';
  return h;}
function ohDash(){var o=ohInit(),td=today(),L=o.orders,c={NEW:0,CONFIRMED:0,SHIPPED:0,CANCELED:0},tN=0,tA=0,by={},wk={};
  L.forEach(function(x){c[x.st]=(c[x.st]||0)+1;var d=String(x.at||'').slice(0,10);if(d===td&&x.st!=='CANCELED'){tN++;tA+=x.price;by[x.ch]=by[x.ch]||{n:0,a:0};by[x.ch].n++;by[x.ch].a+=x.price;}if(d)wk[d]=(wk[d]||0)+1;});
  var days=[];for(var i=0;i<7;i++){var dt=new Date();dt.setDate(dt.getDate()-i);days.push(dt.getFullYear()+'-'+('0'+(dt.getMonth()+1)).slice(-2)+'-'+('0'+dt.getDate()).slice(-2));}
  return '<div class="card"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px">'+ohKpi('오늘 주문',tN+'건')+ohKpi('오늘 매출',won(tA)+'원')+ohKpi('신규(미처리)',(c.NEW||0)+'건')+ohKpi('발주확인(출고대기)',(c.CONFIRMED||0)+'건')+ohKpi('발송완료',(c.SHIPPED||0)+'건')+'</div></div>'
   +'<div class="grid2"><div class="card"><h2>오늘 판매처별</h2><table style="min-width:0"><thead><tr><th>판매처</th><th>건수</th><th>금액</th></tr></thead><tbody>'+(Object.keys(by).map(function(k){return '<tr><td>'+esc(ohCh(k))+'</td><td class="num">'+by[k].n+'</td><td class="num">'+won(by[k].a)+'</td></tr>';}).join('')||'<tr><td colspan="3" class="sub">오늘 주문 없음</td></tr>')+'</tbody></table></div>'
   +'<div class="card"><h2>최근 7일</h2><table style="min-width:0"><thead><tr><th>날짜</th><th>건수</th></tr></thead><tbody>'+days.map(function(d){return '<tr><td>'+d+'</td><td class="num">'+(wk[d]||0)+'</td></tr>';}).join('')+'</tbody></table></div></div>'
   +(L.length?'':'<div class="card"><p class="note" style="margin:0">아직 주문이 없습니다. [주문수집]에서 판매자센터 엑셀을 올리거나 샘플을 넣어 보세요.</p></div>');}
function ohOrders(){var o=ohInit(),f=o.f,L=ohFiltered(),show=L.slice(0,300);
  var h='<div class="card"><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><select id="ohfS"><option value="">전체 상태</option>'+Object.keys(OH_ST).map(function(k){return '<option value="'+k+'"'+(f.status===k?' selected':'')+'>'+OH_ST[k]+'</option>';}).join('')+'</select>'
   +'<select id="ohfC"><option value="">전체 판매처</option>'+o.chs.map(function(c){return '<option value="'+esc(c.code)+'"'+(f.ch===c.code?' selected':'')+'>'+esc(c.name)+'</option>';}).join('')+'</select>'
   +'<input type="date" id="ohfF" value="'+esc(f.from)+'"> ~ <input type="date" id="ohfT" value="'+esc(f.to)+'"><input id="ohfQ" placeholder="주문번호·이름·상품·전화" value="'+esc(f.q)+'" style="width:190px"><button type="button" id="ohfGo">조회</button></div>'
   +'<div class="row" style="gap:6px;flex-wrap:wrap;align-items:center;margin-top:8px"><button type="button" class="ghost" data-ohb="CONFIRMED">선택 발주확인</button><button type="button" class="ghost" data-ohb="CANCELED">선택 취소처리</button><button type="button" class="ghost" data-ohb="NEW">신규로 되돌리기</button><button type="button" class="ghost" id="ohExp">조회결과 엑셀</button><span class="sub">'+L.length+'건'+(L.length>300?' (300건만 표시, 조건을 좁혀 주세요)':'')+'</span></div>'
   +'<div style="overflow:auto;max-height:62vh;margin-top:8px"><table style="min-width:1300px"><thead><tr><th><input type="checkbox" id="ohAll"></th><th>판매처</th><th>주문일시</th><th>주문번호</th><th>상품명</th><th>옵션</th><th>수량</th><th>금액</th><th>내상품코드</th><th>받는분</th><th>연락처</th><th>주소</th><th>메모</th><th>상태</th><th>송장</th></tr></thead><tbody>'
   +show.map(function(x){return '<tr><td><input type="checkbox" class="ohSel" value="'+x.id+'"></td><td><span class="pill">'+esc(ohCh(x.ch))+'</span></td><td>'+esc(String(x.at||'').replace('T',' '))+'</td><td>'+esc(x.no)+'</td><td>'+esc(x.name)+'</td><td>'+esc(x.opt)+'</td><td class="num">'+x.qty+'</td><td class="num">'+won(x.price)+'</td><td>'+esc(x.sku)+'</td><td>'+esc(x.rcv)+'</td><td>'+esc(x.phone)+'</td><td>'+esc(x.addr)+'</td><td>'+esc(x.memo)+'</td>'
     +'<td><span class="pill'+(x.st==='CANCELED'?' bad':x.st==='NEW'?' warn':'')+'">'+(OH_ST[x.st]||x.st)+'</span></td><td>'+(x.inv?esc(x.courier+' '+x.inv):'<input class="ohIv" data-id="'+x.id+'" placeholder="송장번호" style="width:120px">')+'</td></tr>';}).join('')
   +'</tbody></table></div></div>';return h;}
function ohCollect(){var o=ohInit(),on=o.chs.filter(function(c){return c.on;});
  return '<div class="card"><h2>엑셀 업로드 수집 <span class="sub">판매자센터에서 받은 주문 엑셀(.xlsx) 또는 .csv</span></h2><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><select id="ohUpC">'+on.map(function(c){return '<option value="'+esc(c.code)+'">'+esc(c.name)+'</option>';}).join('')+'</select><input type="file" id="ohUpF" accept=".xlsx,.csv"><button type="button" id="ohUpGo">업로드</button><button type="button" class="ghost" id="ohSample">샘플 주문 3건 넣기</button></div>'
   +'<p class="note" id="ohRes">'+esc(OH_MSG.up||'')+'</p><p class="note">열 이름은 자동으로 찾습니다(주문번호·상품명·수령인·주소 등). 못 찾는 열이 있으면 [판매처 설정]에서 맞추세요. 같은 상품주문번호는 중복으로 보고 새로 넣지 않습니다.</p>'
   +'<p class="note"><b>API 자동 수집</b>(스마트스토어·쿠팡·11번가 등)은 키 보관과 서명이 필요해 [서버 연결형]에서 합니다.</p></div>';}
function ohInv(){return '<div class="card"><h2>1. 택배 출력용 엑셀 받기</h2><div class="row" style="gap:6px;flex-wrap:wrap"><button type="button" id="ohXc">발주확인 주문 엑셀</button><button type="button" class="ghost" id="ohXn">신규 주문 엑셀</button></div><p class="note">택배사 프로그램(CJ대한통운 등)에 올려 송장을 출력하세요.</p></div>'
   +'<div class="card"><h2>2. 송장번호 일괄 등록</h2><div class="row" style="gap:6px;flex-wrap:wrap;align-items:center"><input id="ohCour" value="'+esc(ohInit().courier)+'" style="width:130px" aria-label="기본 택배사"><input type="file" id="ohIvF" accept=".xlsx,.csv"><button type="button" id="ohIvGo">업로드</button></div><p class="note" id="ohIvRes">'+esc(OH_MSG.iv||'')+'</p><p class="note">첫 줄에 <b>주문번호</b>, <b>송장번호</b> 열이 필요합니다. <b>택배사</b> 열이 없으면 왼쪽 입력칸의 택배사로 등록하고, 상태는 \'발송완료\'로 바뀝니다. 마켓으로의 송장 전송은 서버 연결형에서 합니다.</p></div>';}
function ohSku(){var o=ohInit(),un={},h;o.orders.forEach(function(x){if(x.sku)return;var k=x.ch+'\u0001'+x.name+'\u0001'+x.opt;un[k]=un[k]||{ch:x.ch,name:x.name,opt:x.opt,n:0};un[k].n++;});var U=Object.keys(un).map(function(k){return un[k];});
  return '<div class="card"><h2>매칭 안 된 상품</h2><p class="note" style="margin:0 0 8px">마켓 상품명·옵션을 내 상품코드에 연결하면 이후 주문에도 자동으로 붙습니다.</p><div style="overflow:auto;max-height:50vh"><table style="min-width:640px"><thead><tr><th>판매처</th><th>상품명</th><th>옵션</th><th>주문수</th><th>내 상품코드</th><th></th></tr></thead><tbody>'
   +(U.map(function(r,i){return '<tr><td>'+esc(ohCh(r.ch))+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.opt)+'</td><td class="num">'+r.n+'</td><td><input id="ohSk'+i+'" placeholder="예: KN-001-IV" style="width:130px"></td><td><button type="button" class="ghost" data-ohsk="'+i+'">저장</button></td></tr>';}).join('')||'<tr><td colspan="6" class="sub">모두 매칭됨</td></tr>')+'</tbody></table></div></div>'
   +'<div class="card"><h2>매칭 목록</h2><div style="overflow:auto;max-height:40vh"><table style="min-width:560px"><thead><tr><th>판매처</th><th>상품명</th><th>옵션</th><th>내 상품코드</th></tr></thead><tbody>'+(o.sku.map(function(r){return '<tr><td>'+esc(ohCh(r.ch))+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.opt)+'</td><td>'+esc(r.code)+'</td></tr>';}).join('')||'<tr><td colspan="4" class="sub">없음</td></tr>')+'</tbody></table></div></div>';}
function ohLogs(){return '<div class="card"><div style="overflow:auto;max-height:62vh"><table style="min-width:620px"><thead><tr><th>일시</th><th>판매처</th><th>가져온 건</th><th>신규</th><th>오류</th></tr></thead><tbody>'+(ohInit().logs.map(function(r){return '<tr><td>'+esc(r.at)+'</td><td>'+esc(ohCh(r.ch))+'</td><td class="num">'+r.fetched+'</td><td class="num">'+r.ins+'</td><td class="sub err">'+esc(r.err)+'</td></tr>';}).join('')||'<tr><td colspan="5" class="sub">기록 없음</td></tr>')+'</tbody></table></div></div>';}
function ohChs(){var o=ohInit();return '<div class="grid2">'+o.chs.map(function(c,i){return '<div class="card"><h2>'+esc(c.name)+' <span class="pill">엑셀</span></h2><label class="fld"><span><input type="checkbox" id="ohOn'+i+'"'+(c.on?' checked':'')+'> 사용</span></label><label class="fld"><span>이름</span><input id="ohNm'+i+'" value="'+esc(c.name)+'"></label><label class="fld"><span>머리글 줄 번호 (자동으로 못 찾을 때만)</span><input id="ohHr'+i+'" type="number" min="1" value="'+(c.hr||1)+'"></label>'
   +'<label class="fld"><span>열 매핑 (비워 두면 자동 인식) · 항목: 엑셀 머리글</span><textarea id="ohCl'+i+'" rows="6" style="font:12px monospace;width:100%">'+esc(Object.keys(c.cols||{}).map(function(k){return k+': '+c.cols[k];}).join('\n'))+'</textarea></label><p class="sub">항목: '+OH_FIELDS.map(function(f){return f[0]+'='+f[1];}).join(', ')+'</p>'
   +'<div class="row" style="gap:6px"><button type="button" data-ohcs="'+i+'">저장</button><button type="button" class="ghost" data-ohcd="'+i+'">삭제</button></div></div>';}).join('')+'</div>'
   +'<div class="card"><h2>엑셀 판매처 추가</h2><div class="row" style="gap:6px;flex-wrap:wrap"><input id="ohNc" placeholder="코드 (예: zigzag)"><input id="ohNn" placeholder="이름 (예: 지그재그)"><button type="button" id="ohNa">추가</button></div></div>';}
function bindOh(){var o=ohInit(),$=function(i){return document.getElementById(i);},on=function(i,f){var e=$(i);if(e)e.onclick=f;},re=function(){save();render();};
  on('ohMA',function(){o.mode='api';re();});
  (function(){var g=function(i){var e=$(i);return e?e.value.trim():'';};
    var run=function(id,fn){on(id,async function(){o.srv=g('oaS');o.tok=g('oaT');save();OH_API.msg='처리 중...';var m=$('oaMsg');if(m)m.textContent=OH_API.msg;try{OH_API.msg=await fn();}catch(e){OH_API.msg='❌ '+(e&&e.message||e);}var keep=OH_API.orders;re();});};
    run('oaReg',async function(){var v=g('oaV'),a=g('oaA'),k=g('oaK');if(!v||!a||!k)throw new Error('업체코드, Access Key, Secret Key를 모두 입력하세요');
      await ohSrv('/api/admin/channels/coupang','POST',{enabled:true,secrets:{vendor_id:v,access_key:a,secret_key:k}});return '✅ 등록했습니다. [연결 테스트]를 눌러 확인하세요.';});
    run('oaTest',async function(){var r=await ohSrv('/api/admin/channels/coupang/test','POST');return (r.ok?'✅ ':'❌ ')+r.msg;});
    run('oaIp',async function(){var r=await ohSrv('/api/admin/myip');return r.ip?'이 서버 IP: '+r.ip+' (쿠팡 키 발급 화면의 IP 칸에 입력)':(r.msg||'확인 실패');});
    run('oaRun',async function(){var r=await ohSrv('/api/collect?days=2','POST');OH_API.orders=await ohSrv('/api/orders?channel=coupang&status=');return r.map(function(x){return x.error?('❌ '+x.channel+': '+x.error):('✅ '+x.channel+' '+x.fetched+'건 중 신규 '+x.inserted+'건');}).join(' / ');});
    run('oaInv',async function(){var r=await ohSrv('/api/market/send-invoices?channel=coupang','POST');return r.msg||('송장 전송 '+r.sent+'건'+(r.fail.length?' / 실패 '+r.fail.length+'건: '+r.fail.slice(0,3).join(' | '):''));});
    run('oaList',async function(){OH_API.orders=await ohSrv('/api/orders?channel=coupang&status=');return '불러왔습니다';});
  })();
  on('ohM0',function(){o.mode='hub';re();});on('ohM1',function(){o.mode='local';re();});
  on('hbAdd',function(){var n=$('hbN').value.trim(),u=$('hbU').value.trim();if(!n||!/^https:\/\//.test(u)){alert('이름과 https:// 주소를 입력하세요');return;}o.sites.push({name:n,url:u,memo:$('hbM').value.trim()});re();});
  Array.prototype.forEach.call(document.querySelectorAll('[data-hdel]'),function(b){b.onclick=function(){if(confirm('삭제할까요?')){o.sites.splice(+b.getAttribute('data-hdel'),1);re();}};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-hedit]'),function(b){b.onclick=function(){var x=o.sites[+b.getAttribute('data-hedit')],u=prompt('주소 (https://...)',x.url||'');if(u!=null){u=u.trim();if(u&&!/^https:\/\//.test(u)){alert('https:// 로 시작해야 합니다');return;}x.url=u;re();}};});on('ohM2',function(){o.mode='server';re();});
  on('ohUrlSave',function(){o.url=($('ohUrl').value||'').trim();re();});
  Array.prototype.forEach.call(document.querySelectorAll('[data-ohv]'),function(b){b.onclick=function(){o.view=b.getAttribute('data-ohv');re();};});
  on('ohfGo',function(){o.f={status:$('ohfS').value,ch:$('ohfC').value,from:$('ohfF').value,to:$('ohfT').value,q:$('ohfQ').value.trim()};re();});
  var q=$('ohfQ');if(q)q.onkeydown=function(e){if(e.key==='Enter')$('ohfGo').onclick();};
  var all=$('ohAll');if(all)all.onclick=function(){Array.prototype.forEach.call(document.querySelectorAll('.ohSel'),function(c){c.checked=all.checked;});};
  Array.prototype.forEach.call(document.querySelectorAll('[data-ohb]'),function(b){b.onclick=function(){var st=b.getAttribute('data-ohb'),ids=Array.prototype.map.call(document.querySelectorAll('.ohSel:checked'),function(c){return +c.value;});if(!ids.length){alert('주문을 선택하세요');return;}
    if(st==='CANCELED'&&!confirm(ids.length+'건을 취소 처리할까요?'))return;o.orders.forEach(function(x){if(ids.indexOf(x.id)>=0)x.st=st;});re();};});
  Array.prototype.forEach.call(document.querySelectorAll('.ohIv'),function(i){i.onchange=function(){var v=i.value.trim();if(!v)return;var id=+i.getAttribute('data-id');o.orders.forEach(function(x){if(x.id===id){x.inv=v;x.courier=o.courier;x.st='SHIPPED';}});re();};});
  on('ohExp',function(){ohExport(ohFiltered(),'주문_'+today());});
  on('ohXc',function(){ohExport(o.orders.filter(function(x){return x.st==='CONFIRMED';}),'발주확인주문_'+today());});
  on('ohXn',function(){ohExport(o.orders.filter(function(x){return x.st==='NEW';}),'신규주문_'+today());});
  on('ohSample',function(){var t=new Date().toISOString().slice(0,10),L=[['A1001','롱 니트 가디건','아이보리 / F',1,39000,'김민지','010-1111-2222','06236','서울 강남구 테헤란로 1','문 앞에 놓아주세요'],['A1002','와이드 슬랙스','블랙 / M',2,58000,'박서준','010-3333-4444','04524','서울 중구 세종대로 2',''],['A1003','롱 니트 가디건','베이지 / F',1,39000,'이하은','010-5555-6666','13529','경기 성남시 분당구 판교로 3','부재 시 경비실']].map(function(r){return {ch:'ably',no:r[0],item:r[0],at:t+'T10:00:00',name:r[1],opt:r[2],qty:r[3],price:r[4],code:'',buyer:r[5],rcv:r[5],phone:r[6],zip:r[7],addr:r[8],memo:r[9]};});
    var n=ohAdd(L,'ably','샘플');OH_MSG.up='✅ 샘플 '+n+'건을 넣었습니다 (이미 있으면 건너뜀)';re();});
  on('ohUpGo',async function(){var f=$('ohUpF').files[0],code=$('ohUpC').value,ch=o.chs.filter(function(c){return c.code===code;})[0];if(!f||!ch){alert('판매처와 파일을 선택하세요');return;}
    try{var rows=await ohReadFile(f),L=ohParse(rows,ch),n=ohAdd(L,code,'나');OH_MSG.up='✅ '+ch.name+': '+L.length+'건 중 신규 '+n+'건';}catch(e){OH_MSG.up='❌ '+(e&&e.message||e);o.logs.unshift({at:new Date().toISOString().slice(0,19).replace('T',' '),ch:code,fetched:0,ins:0,err:String(e&&e.message||e).slice(0,200),by:'나'});}re();});
  on('ohIvGo',async function(){var f=$('ohIvF').files[0];if(!f){alert('파일을 선택하세요');return;}o.courier=($('ohCour').value||'').trim()||'CJ대한통운';
    try{var rows=await ohReadFile(f),hi=-1,hd;for(var i=0;i<Math.min(rows.length,10);i++){var h=(rows[i]||[]).map(function(x){return String(x==null?'':x).trim();});if(h.indexOf('주문번호')>=0&&(h.indexOf('송장번호')>=0||h.indexOf('운송장번호')>=0)){hi=i;hd=h;break;}}
      if(hi<0)throw new Error('첫 줄에 주문번호, 송장번호 열이 필요합니다');var a=hd.indexOf('주문번호'),b=hd.indexOf('송장번호')>=0?hd.indexOf('송장번호'):hd.indexOf('운송장번호'),c=hd.indexOf('택배사'),up=0,nf=0;
      rows.slice(hi+1).forEach(function(r){var no=String(r[a]==null?'':r[a]).trim(),iv=String(r[b]==null?'':r[b]).trim();if(!no||!iv)return;var m=o.orders.filter(function(x){return x.no===no;});if(!m.length){nf++;return;}m.forEach(function(x){x.inv=iv;x.courier=(c>=0&&r[c])?String(r[c]).trim():o.courier;x.st='SHIPPED';up++;});});
      OH_MSG.iv='✅ '+up+'건 등록'+(nf?', 주문번호 못 찾음 '+nf+'건':'');}catch(e){OH_MSG.iv='❌ '+(e&&e.message||e);}re();});
  Array.prototype.forEach.call(document.querySelectorAll('[data-ohsk]'),function(b){b.onclick=function(){var i=+b.getAttribute('data-ohsk'),v=($('ohSk'+i).value||'').trim();if(!v)return;var un={},U=[];o.orders.forEach(function(x){if(x.sku)return;var k=x.ch+'\u0001'+x.name+'\u0001'+x.opt;if(!un[k]){un[k]=1;U.push({ch:x.ch,name:x.name,opt:x.opt});}});var r=U[i];if(!r)return;
    o.sku.push({ch:r.ch,name:r.name,opt:r.opt,code:v});o.orders.forEach(function(x){if(x.ch===r.ch&&x.name===r.name&&x.opt===r.opt)x.sku=v;});re();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-ohcs]'),function(b){b.onclick=function(){var i=+b.getAttribute('data-ohcs'),c=o.chs[i];c.on=$('ohOn'+i).checked;c.name=($('ohNm'+i).value||'').trim()||c.name;c.hr=Math.max(1,+$('ohHr'+i).value||1);var cols={};$('ohCl'+i).value.split('\n').forEach(function(l){var p=l.split(':');if(p.length>=2&&p[0].trim()&&p.slice(1).join(':').trim())cols[p[0].trim()]=p.slice(1).join(':').trim();});c.cols=cols;re();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-ohcd]'),function(b){b.onclick=function(){var i=+b.getAttribute('data-ohcd'),c=o.chs[i];if(o.orders.some(function(x){return x.ch===c.code;})){alert('이 판매처의 주문이 있어 삭제할 수 없습니다. [사용]을 끄세요.');return;}if(!confirm(c.name+' 판매처를 삭제할까요?'))return;o.chs.splice(i,1);re();};});
  on('ohNa',function(){var c=($('ohNc').value||'').trim().toLowerCase().replace(/[^a-z0-9_-]/g,''),n=($('ohNn').value||'').trim();if(!c||!n){alert('영문 코드와 이름을 입력하세요');return;}if(o.chs.some(function(x){return x.code===c;})){alert('이미 있는 코드입니다');return;}o.chs.push({code:c,name:n,cols:{},hr:1,on:true});re();});}

function render(){
  var nav=document.getElementById('monthNav');
  var as=['전체'].concat(accts());
  nav.innerHTML='<select id="acctSel" aria-label="계좌">'+as.map(function(a){return '<option'+(a===S.acct?' selected':'')+'>'+esc(a)+'</option>';}).join('')+'</select><button id="pm" type="button" aria-label="이전 달">◀</button><b class="num">'+S.month+(S.month===nowKey()?' · 이번 달':'')+'</b><button id="nm" type="button" aria-label="다음 달">▶</button>';
  document.getElementById('acctSel').onchange=function(e){S.acct=e.target.value;save();render();};
  document.getElementById('pm').onclick=function(){S.month=addMonth(S.month,-1);save();render();};
  document.getElementById('nm').onclick=function(){S.month=addMonth(S.month,1);save();render();};
  var an=document.getElementById('autoNote');
  if(an){var ks=AUTO&&AUTO.prices?Object.keys(AUTO.prices):[];an.textContent=S.set.auto!==true?'종가 자동 반영 꺼짐 · 현재가는 직접 입력한 값입니다':(ks.length?'종가 자동 반영 중 · 기준일 '+(AUTO.asOf||'—')+' · '+ks.length+'개 종목'+(AUTO.source?' · 출처 '+AUTO.source:''):'종가 자료 없음 · 현재가는 직접 입력한 값입니다');}
  liveNote();
  var t=document.getElementById('tabs');t.innerHTML='';
  var sl=document.getElementById('sideLink');
  if(PAGE==='orders'){var o0=ohInit(),cur=o0.mode==='api'?'api':o0.mode==='hub'?'hub':o0.view;
    ORD_TABS.forEach(function(x){var b=document.createElement('button');b.type='button';b.textContent=x[1];if(x[0]===cur)b.className='on';b.onclick=function(){if(x[0]==='api'||x[0]==='hub')o0.mode=x[0];else{o0.mode='local';o0.view=x[0];}save();render();};t.appendChild(b);});
    var h1=document.querySelector('h1');if(h1)h1.textContent='쿠팡 주문관리';var mn=document.getElementById('monthNav');if(mn)mn.style.display='none';document.title='쿠팡 주문관리';
    if(sl){sl.textContent='← 주식 투자 장부로';sl.setAttribute('href','./');}var s4=document.getElementById('sideLink2');if(s4)s4.style.display='none';}
  else if(PAGE==='video'){var h2=document.querySelector('h1');if(h2)h2.textContent='영상 만들기';var mn2=document.getElementById('monthNav');if(mn2)mn2.style.display='none';document.title='영상 만들기';if(sl){sl.textContent='← 주식 투자 장부로';sl.setAttribute('href',(window.SERVER_MODE?'./':(srvBase()?srvBase()+'/':'./')));}var s2=document.getElementById('sideLink2');if(s2)s2.style.display='none';}
  else{if(sl){sl.textContent='쿠팡 주문관리 →';sl.setAttribute('href','orders.html');}var s3=document.getElementById('sideLink2');if(s3){s3.textContent='영상 만들기 →';s3.setAttribute('href',window.SERVER_MODE?'video.html':(srvBase()?srvBase()+'/video.html':'video.html'));}}
  if(PAGE==='main')TABS.forEach(function(x){var b=document.createElement('button');b.type='button';b.textContent=x[1];if(x[0]===tab)b.className='on';b.onclick=function(){location.hash=x[0];};t.appendChild(b);});
  var fn={dash:vDash,all:vAll,news:vNews,watch:vWatch,alert:vAlert,bt:vBt,paper:vPaper,man:vMan,vid:vVid,lotto:vLotto,sales:vSales,ad:vAd,cp:vCp,oh:vOh,ana:vAna,rl:vRl,day:vDay,msum:vMsum,buy:vBuy,btc:vBtc,pen:vPen,items:vItems,notes:vNotes,set:vSet,help:vHelp}[tab];
  document.getElementById('main').innerHTML=fn();
  bind();
  if(tab==='set')document.getElementById('backup').value=JSON.stringify(S);
  drawCharts();mkPanelUpd();
}
function bind(){
  var q=function(s,f){var e=document.querySelector(s);if(e)f(e);};
  Array.prototype.forEach.call(document.querySelectorAll('input.price'),function(inp){inp.onchange=function(){S.prices[inp.getAttribute('data-tk')]=num(inp.value);save();render();};});
  q('#apiUrl',function(e){e.onchange=function(){S.set.api=e.value.trim();save();liveRefresh();};});
  q('#liveChk',function(c){c.onchange=function(){S.set.live=c.checked;save();if(c.checked)liveRefresh();else render();};});
  q('#trForm',function(f){f.onsubmit=function(e){e.preventDefault();
    S.trades.push({id:S.nextId.trades++,date:v('tDate'),acct:v('tAcct'),mkt:v('tMkt'),tk:v('tTk').trim(),side:v('tSide'),price:num(v('tPrice')),qty:num(v('tQty')),fx:num(v('tFx')),fee:num(v('tFee')),memo:v('tMemo')});
    S.month=mkey(v('tDate'));save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-del]'),function(b){b.onclick=function(){var id=+b.getAttribute('data-del');S.trades=S.trades.filter(function(x){return x.id!==id;});save();render();};});
  q('#csvBtn',function(b){b.onclick=function(){var n=0,bad=0;
    v('csv').split(/\r?\n/).filter(function(x){return x.trim();}).forEach(function(ln,i){var c=ln.split(/\t|,/).map(function(x){return x.trim();});
      var m=(c[0]||'').match(/^(\d{4})[-./]?(\d{1,2})[-./]?(\d{1,2})$/);
      if(!m||c.length<7||(c[2]!=='매수'&&c[2]!=='매도')){if(i>0||m)bad++;return;}
      S.trades.push({id:S.nextId.trades++,date:m[1]+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0'),acct:c[1],side:c[2],mkt:/^(KR|국내)$/i.test(c[3])?'KR':'US',tk:c[4],price:num(c[5]),qty:num(c[6]),fx:num(c[7]),fee:num(c[8]),memo:''});n++;});
    document.getElementById('csvMsg').textContent=n+'줄 추가'+(bad?', '+bad+'줄은 형식이 맞지 않아 건너뜀':'');if(n){save();setTimeout(render,900);}};});
  Array.prototype.forEach.call(document.querySelectorAll('tr[data-id] input[data-f]'),function(inp){
    var tr=inp.closest('tr'),id=+tr.getAttribute('data-id'),t=S.trades.filter(function(x){return x.id===id;})[0],us=tr.getAttribute('data-us')==='1';
    function fxOf(){return us?(num(t.fx)||num(S.set.fx)):1;}
    function field(f){return tr.querySelector('input[data-f="'+f+'"]');}
    function refresh(){var a=tr.querySelector('[data-o="amt"]');if(a)a.textContent=t.price?won(num(t.price)*num(t.qty)*fxOf()):'—';}
    inp.oninput=function(){var f=inp.getAttribute('data-f'),x=num(inp.value);
      if(f==='usd'){t.price=x;field('krw').value=x?Math.round(x*fxOf()):'';}
      else if(f==='krw'){t.price=us?x/fxOf():x;if(us)field('usd').value=x?+(x/fxOf()).toFixed(4):'';}
      else if(f==='qty'){t.qty=x;}
      else if(f==='fx'){t.fx=x;if(t.price)field('krw').value=Math.round(t.price*fxOf());}
      refresh();save();};
    inp.onchange=function(){render();};
  });
  q('#baseForm',function(f){f.onsubmit=function(e){e.preventDefault();S.trades.push({id:S.nextId.trades++,date:today(),acct:v('bAcct').trim(),mkt:v('bMkt'),tk:v('bTk').trim(),side:'기초',price:num(v('bP')),qty:num(v('bQ')),fx:num(v('bFx')),fee:0,memo:''});save();render();};});
  if(tab==='buy')bindBuy();
  if(tab==='btc')bindBtc();
  if(tab==='pen')bindPen();
  if(tab==='ana')bindAna();
  if(tab==='dash'){var r2=document.getElementById('nRef2');if(r2)r2.onclick=function(){NEWS.last=0;newsRefresh();};bindP30();bindDip();if(Date.now()-(NEWS.last||0)>300000)newsRefresh();}
  if(tab==='news')bindNews();
  if(tab==='cp')bindCp();
  if(tab==='oh')bindOh();
  if(tab==='watch')bindWatch();
  if(tab==='alert')bindAlert();
  if(tab==='bt')bindBt();
  if(tab==='paper')bindPaper();
  if(tab==='man')bindMan();
  if(tab==='vid')bindVid();
  if(tab==='lotto')bindLotto();
  if(tab==='sales')bindSales();
  if(tab==='ad')bindAd();
  if(tab==='rl')bindRl();
  if(tab==='notes')bindJournal();
  q('#noteForm',function(f){f.onsubmit=function(e){e.preventDefault();S.notes.push({id:S.nextId.notes++,date:v('nDate'),tag:v('nTag'),text:v('nText')});save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-delnote]'),function(b){b.onclick=function(){var id=+b.getAttribute('data-delnote');S.notes=S.notes.filter(function(x){return x.id!==id;});save();render();};});
  q('#sAuto',function(e){e.onchange=function(){S.set.auto=e.value==='1';save();render();};});
  var setters={sFx:['fx',1],sCash:['cash',1],sLoan:['loan',1],sTax:['taxRate',0.01],sDed:['deduct',1]};
  Object.keys(setters).forEach(function(id){q('#'+id,function(e){e.onchange=function(){S.set[setters[id][0]]=num(e.value)*setters[id][1];save();render();};});});
  q('#resetBtn',function(b){b.onclick=function(){if(b.getAttribute('data-arm')!=='1'){b.setAttribute('data-arm','1');document.getElementById('armMsg').textContent='한 번 더 누르면 지금까지 입력한 거래와 일지가 모두 지워집니다.';setTimeout(function(){b.removeAttribute('data-arm');var m=document.getElementById('armMsg');if(m)m.textContent='';},4000);return;}S=seed();save();render();};});
  q('#copyBtn',function(b){b.onclick=function(){var m=document.getElementById('bkMsg');try{navigator.clipboard.writeText(v('backup')).then(function(){m.textContent='복사했습니다';},function(){m.textContent='복사하지 못했습니다. 직접 선택해 복사하세요';});}catch(e){m.textContent='복사하지 못했습니다. 직접 선택해 복사하세요';}};});
  q('#loadBtn',function(b){b.onclick=function(){var m=document.getElementById('bkMsg');try{var o=norm(JSON.parse(v('backup')));if(!o){m.textContent='형식이 맞지 않습니다';return;}S=o;save();render();}catch(e){m.textContent='형식이 맞지 않습니다';}};});
}

/* ---------- persistence ---------- */

var AL_OPS={ge:'가격이 이 값 이상',le:'가격이 이 값 이하',up:'전일 대비 +% 이상 상승',dn:'전일 대비 −% 이상 하락'};
var ALQ={};
function alInit(){if(S){if(!Array.isArray(S.alerts))S.alerts=[];if(!Array.isArray(S.alertLog))S.alertLog=[];}}
function alertsOn(){alInit();return (S.alerts||[]).some(function(a){return a.on;});}
function alCond(a,q){var p=q.p,pc=q.prev>0?(p-q.prev)/q.prev*100:null;
  if(a.op==='ge')return p>=a.v;if(a.op==='le')return p<=a.v;
  if(pc===null)return false;if(a.op==='up')return pc>=a.v;if(a.op==='dn')return pc<=-a.v;return false;}
function alDesc(a){return a.op==='ge'?'≥ '+a.v:a.op==='le'?'≤ '+a.v:a.op==='up'?'전일 대비 +'+a.v+'% 이상':'전일 대비 −'+a.v+'% 이상';}
function alBeep(){try{var C=window.AudioContext||window.webkitAudioContext,c=new C(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.frequency.value=880;g.gain.value=0.08;o.start();setTimeout(function(){o.stop();c.close();},350);}catch(e){}}
async function alertQuote(sym){var m=MKT[sym];if(m&&m.p>0&&Date.now()-(m.t||0)<75000)return m;var d=await liveFull(sym);if(d){MKT[sym]=d;return d;}return null;}
var AL_BUSY=false;
async function alertCheck(){alInit();if(AL_BUSY||!S||!alertsOn())return;AL_BUSY=true;var fired=[];
  try{var list=S.alerts.filter(function(a){return a.on;}),done={};
    for(var i=0;i<list.length;i++){var a=list[i];if(!(a.v>=0))continue;
      var q=await alertQuote(a.sym);ALQ[a.sym]=q;if(!q)continue;
      if(alCond(a,q)){var cool=a.rep?30*60000:0;if(Date.now()-(a.hit||0)<cool)continue;
        a.hit=Date.now();a.last=q.p;if(!a.rep)a.on=false;
        var pc=q.prev>0?((q.p-q.prev)/q.prev*100):null;
        var msg=(a.name||a.sym)+' '+alDesc(a)+' 도달 · 현재 '+q.p+(pc===null?'':' ('+(pc>=0?'+':'')+pc.toFixed(2)+'%)');
        fired.push(msg);S.alertLog.unshift({t:Date.now(),m:msg});}}
    S.alertLog=S.alertLog.slice(0,30);
  }catch(e){}
  AL_BUSY=false;
  if(fired.length){save();alBeep();try{document.title='🔔 '+fired[0];}catch(e){}
    fired.forEach(function(m){try{if(window.Notification&&Notification.permission==='granted')new Notification('조건 알림',{body:m});}catch(e){}});
    if(tab==='alert'){var a0=document.activeElement,typ=a0&&/^(INPUT|TEXTAREA|SELECT)$/.test(a0.tagName);if(!typ)render();}
    else setStatus('🔔 '+fired[0],true);}
  else if(tab==='alert'){var a1=document.activeElement,t1=a1&&/^(INPUT|TEXTAREA|SELECT)$/.test(a1.tagName);if(!t1)render();}}
function vAlert(){alInit();var perm=(window.Notification&&Notification.permission)||'unsupported';
  var h='<div class="card"><h2>조건 알림 <span class="sub">가격이 정한 조건에 닿으면 알려 드립니다 (주문은 하지 않습니다)</span></h2>'
   +'<div class="row" style="gap:6px;flex-wrap:wrap;align-items:end">'
   +'<label class="fld"><span>종목 코드</span><input id="alS" placeholder="TQQQ, 005930.KS, BTC-USD" style="width:190px"></label>'
   +'<label class="fld"><span>이름(선택)</span><input id="alN" placeholder="TQQQ" style="width:120px"></label>'
   +'<label class="fld"><span>조건</span><select id="alO">'+Object.keys(AL_OPS).map(function(k){return '<option value="'+k+'">'+AL_OPS[k]+'</option>';}).join('')+'</select></label>'
   +'<label class="fld"><span>값 (가격 또는 %)</span><input id="alV" inputmode="decimal" style="width:110px"></label>'
   +'<label class="fld"><span>&nbsp;</span><label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="alR"> 반복(30분마다)</label></label>'
   +'<button type="button" id="alAdd">추가</button></div>'
   +'<p class="note">종목 코드: 미국은 <b>TQQQ</b>, 코스피는 <b>005930.KS</b>, 코스닥은 <b>.KQ</b>, 코인은 <b>BTC-USD</b>처럼 입력합니다. 가격은 그 시장의 통화 기준입니다(미국 달러, 한국 원).</p>'
   +'<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">'+(perm==='granted'?'<span class="sub">✅ 브라우저 알림 켜짐</span>':perm==='denied'?'<span class="sub err">브라우저 알림이 차단돼 있습니다 (주소창 자물쇠에서 허용)</span>':perm==='unsupported'?'':'<button type="button" class="ghost" id="alPerm">브라우저 알림 켜기</button>')+'<button type="button" class="ghost" id="alTest">알림 소리 시험</button></div></div>';
  var L=S.alerts;h+='<div class="card"><h2>내 알림 <span class="sub">'+(alertsOn()?'확인 중 · 1분마다 시세를 가져와 비교':'켜진 알림 없음')+'</span></h2><div class="scroll"><table><thead><tr><th>종목</th><th>조건</th><th>현재가</th><th>상태</th><th></th></tr></thead><tbody>'
   +(L.map(function(a,i){var q=ALQ[a.sym]||MKT[a.sym];var cur=q&&q.p>0?String(q.p)+(q.prev>0?' ('+((q.p-q.prev)/q.prev*100>=0?'+':'')+((q.p-q.prev)/q.prev*100).toFixed(2)+'%)':''):'—';
     var st=a.on?'<b style="color:var(--ok)">감시 중</b>':(a.hit?'발동 '+new Date(a.hit).toLocaleString('ko-KR'):'꺼짐');
     return '<tr><td>'+esc(a.name||a.sym)+' <span class="sub">'+esc(a.sym)+'</span></td><td>'+esc(alDesc(a))+(a.rep?' · 반복':'')+'</td><td class="num">'+esc(cur)+'</td><td>'+st+'</td><td><button type="button" class="ghost" data-altog="'+i+'">'+(a.on?'끄기':'다시 켜기')+'</button> <button type="button" class="ghost" data-aldel="'+i+'">삭제</button></td></tr>';}).join('')||'<tr><td colspan="5" class="sub">알림이 없습니다</td></tr>')+'</tbody></table></div></div>';
  h+='<div class="card"><h2>알림 기록</h2>'+((S.alertLog||[]).length?'<ul style="margin:0;padding-left:18px">'+S.alertLog.map(function(x){return '<li>'+esc(new Date(x.t).toLocaleString('ko-KR'))+' · '+esc(x.m)+'</li>';}).join('')+'</ul>':'<p class="sub">아직 없습니다</p>')+'</div>'
   +'<div class="card"><p class="note"><b>알아 둘 점</b><br>· 이 페이지(탭)가 <b>열려 있는 동안만</b> 확인합니다. 닫으면 알림이 오지 않습니다. 탭은 다른 창 뒤에 있어도 되지만, 컴퓨터가 절전 상태면 멈춥니다.<br>· 시세는 약 1분마다 가져오는 방식이라 초 단위 실시간이 아니고, 종목에 따라 몇 분 지연될 수 있습니다(특히 국내 종목).<br>· 이 기능은 알림만 하고 주문은 하지 않습니다. 매수·매도는 직접 하세요.</p></div>';
  return h;}
function bindAlert(){alInit();var $g=function(i){return document.getElementById(i);};
  var on=function(id,f){var e=$g(id);if(e)e.onclick=f;};
  on('alAdd',function(){var sym=$g('alS').value.trim().toUpperCase(),v=parseFloat(String($g('alV').value).replace(/,/g,''));
    if(!/^[A-Z0-9.\-=^]{1,15}$/.test(sym)){alert('종목 코드를 확인하세요 (예: TQQQ, 005930.KS)');return;}
    if(!(v>0)){alert('값을 입력하세요');return;}
    S.alerts.push({id:Date.now(),sym:sym,name:$g('alN').value.trim(),op:$g('alO').value,v:v,rep:$g('alR').checked,on:true,hit:0});save();render();alertCheck();});
  on('alPerm',function(){try{Notification.requestPermission().then(function(){render();});}catch(e){}});
  on('alTest',function(){alBeep();try{if(window.Notification&&Notification.permission==='granted')new Notification('조건 알림',{body:'알림 시험입니다'});}catch(e){}});
  Array.prototype.forEach.call(document.querySelectorAll('[data-aldel]'),function(b){b.onclick=function(){S.alerts.splice(+b.getAttribute('data-aldel'),1);save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-altog]'),function(b){b.onclick=function(){var a=S.alerts[+b.getAttribute('data-altog')];a.on=!a.on;if(a.on)a.hit=0;save();render();if(a.on)alertCheck();};});}
/* ===== 로또 6/45 번호 생성기 (역대 당첨번호 통계 + 가중 추첨) ===== */
var LT={rows:null,busy:false,err:'',src:'',t:0,tried:0,out:[],msg:'',cfgLoaded:false,
  cfg:{mode:'all',str:1,win:100,sumLo:100,sumHi:175,oddMin:2,oddMax:4,maxRun:2,pop:true,inc:'',exc:'',cnt:5}};
var LT_MODES={all:'전체 회차 출현 빈도',rec:'최근 N회 출현 빈도',gap:'오래 안 나온 번호 가중',mix:'전체 + 최근 혼합'};
function ltInit(){if(!S)return;if(!S.lotto)S.lotto={saved:[],cfg:null};if(!Array.isArray(S.lotto.saved))S.lotto.saved=[];
  if(!LT.cfgLoaded){LT.cfgLoaded=true;if(S.lotto.cfg)Object.assign(LT.cfg,S.lotto.cfg);}}
function ltLoad(force){if(LT.busy)return;
  if(!LT.rows){try{var c=JSON.parse(localStorage.getItem('lotto_v1')||'null');if(c&&c.rows&&c.rows.length>100){LT.rows=c.rows;LT.t=c.t||0;LT.src='저장해 둔 데이터';}}catch(e){}}
  if(!force&&LT.rows&&Date.now()-LT.t<6*3600e3)return;
  if(!force&&Date.now()-LT.tried<60000)return;
  LT.tried=Date.now();LT.busy=true;LT.err='';
  var done=function(){LT.busy=false;if(tab==='lotto'){var a=document.activeElement,typ=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);if(!typ)render();}};
  try{fetch('https://smok95.github.io/lotto/results/all.json',{cache:'no-store'}).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.json();}).then(function(a){
      var rows=[];(a||[]).forEach(function(x){if(!x||!x.numbers||x.numbers.length!==6||!(x.draw_no>0))return;var ns=x.numbers.map(Number).sort(function(p,q){return p-q;});
        if(ns.some(function(n,i){return !(n>=1&&n<=45)||(i&&n===ns[i-1]);}))return;rows.push([+x.draw_no].concat(ns,[+x.bonus_no||0,String(x.date||'').slice(0,10)]));});
      rows.sort(function(p,q){return p[0]-q[0];});if(rows.length<100)throw new Error('데이터 형식이 예상과 다릅니다');
      LT.rows=rows;LT.t=Date.now();LT.src='동행복권 추첨결과 (smok95 미러)';try{localStorage.setItem('lotto_v1',JSON.stringify({t:LT.t,rows:rows}));}catch(e){}
    }).catch(function(e){LT.err='데이터를 불러오지 못했습니다: '+(e&&e.message||e)+(LT.rows?' (저장해 둔 데이터를 사용 중)':'');}).then(done);}
  catch(e){LT.err='데이터를 불러오지 못했습니다: '+e.message;done();}}
function ltStat(rows,n){var r=n>0?rows.slice(-n):rows,f=[],g=[],i,k;for(i=0;i<=45;i++){f[i]=0;g[i]=null;}
  r.forEach(function(x){for(var j=1;j<=6;j++)f[x[j]]++;});
  for(i=rows.length-1;i>=0;i--)for(k=1;k<=6;k++){var v=rows[i][k];if(g[v]==null)g[v]=rows.length-1-i;}
  for(i=1;i<=45;i++)if(g[i]==null)g[i]=rows.length;
  return {f:f,g:g,n:r.length};}
function ltWeights(rows,c){var all=ltStat(rows,0),rec=ltStat(rows,Math.max(10,+c.win||100)),w=[0],i,s=+c.str;if(!(s>=0))s=1;
  var m=all.n*6/45,mr=rec.n*6/45;
  for(i=1;i<=45;i++){var b;
    if(c.mode==='all')b=all.f[i]/m;else if(c.mode==='rec')b=rec.f[i]/mr;else if(c.mode==='gap')b=(all.g[i]+1)/7.5;else b=0.5*all.f[i]/m+0.5*rec.f[i]/mr;
    w[i]=Math.pow(Math.max(b,0.05),s);}
  return w;}
function ltParse(t){var out=[];String(t||'').split(/[^0-9]+/).forEach(function(x){var n=parseInt(x,10);if(n>=1&&n<=45&&out.indexOf(n)<0)out.push(n);});return out;}
function ltPick(w,inc,exc){var set=inc.slice(),pool=[],i;for(i=1;i<=45;i++)if(set.indexOf(i)<0&&exc.indexOf(i)<0)pool.push(i);
  while(set.length<6&&pool.length){var tot=0;pool.forEach(function(n){tot+=w[n];});var r=Math.random()*tot,j=0;for(;j<pool.length-1;j++){r-=w[pool[j]];if(r<=0)break;}set.push(pool.splice(j,1)[0]);}
  return set.sort(function(a,b){return a-b;});}
function ltInfo(s){var sum=0,odd=0,run=1,mx=1,lo=0;s.forEach(function(n,i){sum+=n;if(n%2)odd++;if(n<=31)lo++;if(i&&n===s[i-1]+1){run++;if(run>mx)mx=run;}else run=1;});return {sum:sum,odd:odd,run:mx,lo:lo};}
function ltOk(s,c){if(s.length!==6)return false;var f=ltInfo(s);if(f.sum<c.sumLo||f.sum>c.sumHi)return false;if(f.odd<c.oddMin||f.odd>c.oddMax)return false;if(f.run>c.maxRun)return false;if(c.pop&&f.lo>4)return false;return true;}
function ltGen(){ltInit();var c=LT.cfg;LT.msg='';
  if(!LT.rows){LT.msg='당첨번호 데이터가 아직 없습니다. 먼저 불러오세요.';return;}
  var inc=ltParse(c.inc),exc=ltParse(c.exc);
  if(inc.length>5){LT.msg='고정수는 5개까지만 넣을 수 있습니다.';return;}
  if(inc.some(function(n){return exc.indexOf(n)>=0;})){LT.msg='고정수와 제외수에 같은 번호가 있습니다.';return;}
  if(45-exc.length<6){LT.msg='제외수가 너무 많습니다.';return;}
  var w=ltWeights(LT.rows,c),out=[],seen={},cnt=Math.min(10,Math.max(1,+c.cnt||5)),relaxed=0,g;
  for(g=0;g<cnt;g++){var best=null,ok=false,t;
    for(t=0;t<5000;t++){var s=ltPick(w,inc,exc);var key=s.join(',');if(seen[key])continue;best=s;if(ltOk(s,c)){ok=true;break;}}
    if(!best)break;if(!ok)relaxed++;seen[best.join(',')]=1;out.push({nums:best,ok:ok});}
  LT.out=out;S.lotto.cfg=Object.assign({},c);save();
  if(relaxed)LT.msg='필터 조건을 만족하는 조합을 못 찾은 게임이 '+relaxed+'개 있습니다(표시됨). 합계·홀짝·고정수 조건을 완화해 보세요.';}
function ltPhi(z){var t=1/(1+0.2316419*Math.abs(z)),d=0.3989423*Math.exp(-z*z/2),p=d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));return z>0?1-p:p;}
function ltChi(rows){var f=ltStat(rows,0).f,E=rows.length*6/45,x=0,i;for(i=1;i<=45;i++)x+=Math.pow(f[i]-E,2)/E;var df=44,z=(Math.pow(x/df,1/3)-(1-2/(9*df)))/Math.sqrt(2/(9*df));return {x:x,p:1-ltPhi(z),E:E};}
function ltBall(n,sm){var col=n<=10?'#f5b400':n<=20?'#3b82f6':n<=30?'#ef4444':n<=40?'#6b7280':'#22a65a';
  return '<span style="display:inline-block;min-width:'+(sm?24:34)+'px;height:'+(sm?24:34)+'px;line-height:'+(sm?24:34)+'px;border-radius:50%;background:'+col+';color:#fff;text-align:center;font-weight:700;font-size:'+(sm?12:15)+'px;margin:2px">'+n+'</span>';}
function ltRank(nums,win,bonus){var m=0;nums.forEach(function(n){if(win.indexOf(n)>=0)m++;});var b=nums.indexOf(bonus)>=0;
  return {m:m,r:m===6?'1등':m===5&&b?'2등':m===5?'3등':m===4?'4등':m===3?'5등':'낙첨'};}
function vLotto(){ltInit();var c=LT.cfg,rows=LT.rows,h='';
  var last=rows&&rows[rows.length-1];
  h+='<div class="card"><h2>로또 6/45 번호 생성기 <span class="sub">역대 당첨번호 통계로 번호마다 뽑힐 확률을 다르게 정해 추첨합니다</span></h2>'
   +'<p class="note">'+(rows?('데이터: <b>'+rows.length+'회차</b> (최근 '+last[0]+'회, '+esc(last[8]||'')+') · '+esc(LT.src)):'아직 당첨번호 데이터가 없습니다.')+(LT.busy?' · 불러오는 중…':'')+' <button type="button" class="ghost" id="ltReload">당첨번호 새로 불러오기</button></p>'
   +(LT.err?'<p class="note err">'+esc(LT.err)+'</p>':'')+'</div>';
  var sel=function(k,opts){return '<select data-ltc="'+k+'">'+opts.map(function(o){return '<option value="'+o[0]+'"'+(String(c[k])===String(o[0])?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>';};
  var inp=function(k,w,ph){return '<input data-ltc="'+k+'" value="'+esc(c[k])+'" style="width:'+w+'px"'+(ph?' placeholder="'+ph+'"':'')+'>';};
  h+='<div class="card"><h2>생성 조건</h2><div class="row" style="gap:8px;flex-wrap:wrap;align-items:end">'
   +'<label class="fld"><span>확률 계산 방식</span>'+sel('mode',Object.keys(LT_MODES).map(function(k){return [k,LT_MODES[k]];}))+'</label>'
   +'<label class="fld"><span>편향 강도</span>'+sel('str',[[0,'0 (완전 무작위)'],[0.5,'약하게'],[1,'보통'],[2,'강하게'],[3,'아주 강하게']])+'</label>'
   +'<label class="fld"><span>최근 N회</span>'+inp('win',70)+'</label>'
   +'<label class="fld"><span>게임 수</span>'+sel('cnt',[1,2,3,4,5,6,7,8,9,10].map(function(n){return [n,n+'게임'];}))+'</label></div>'
   +'<div class="row" style="gap:8px;flex-wrap:wrap;align-items:end;margin-top:8px">'
   +'<label class="fld"><span>합계 범위</span><span>'+inp('sumLo',60)+' ~ '+inp('sumHi',60)+'</span></label>'
   +'<label class="fld"><span>홀수 개수</span><span>'+sel('oddMin',[0,1,2,3,4,5,6].map(function(n){return [n,n];}))+' ~ '+sel('oddMax',[0,1,2,3,4,5,6].map(function(n){return [n,n];}))+'</span></label>'
   +'<label class="fld"><span>연속번호 최대</span>'+sel('maxRun',[[1,'없음'],[2,'2개까지'],[3,'3개까지'],[6,'제한 없음']])+'</label>'
   +'<label class="fld"><span>&nbsp;</span><label style="display:flex;gap:4px;align-items:center"><input type="checkbox" data-ltc="pop"'+(c.pop?' checked':'')+'> 1~31 편중 피하기</label></label></div>'
   +'<div class="row" style="gap:8px;flex-wrap:wrap;align-items:end;margin-top:8px">'
   +'<label class="fld"><span>꼭 넣을 번호(최대 5개)</span>'+inp('inc',150,'예: 7, 21')+'</label>'
   +'<label class="fld"><span>빼고 싶은 번호</span>'+inp('exc',190,'예: 4, 13')+'</label>'
   +'<button type="button" id="ltGen"'+(rows?'':' disabled')+'>번호 생성</button></div>'
   +'<p class="note">합계 100~175, 홀수 2~4개는 역대 당첨 조합의 약 70~80%가 속하는 범위입니다. 편향 강도 0이면 단순 무작위와 같습니다.</p>'
   +(LT.msg?'<p class="note err">'+esc(LT.msg)+'</p>':'')+'</div>';
  if(LT.out.length){h+='<div class="card"><h2>생성 결과 <span class="sub">'+esc(LT_MODES[c.mode])+' · 강도 '+esc(c.str)+'</span> <button type="button" class="ghost" id="ltSaveAll">전부 저장</button></h2>';
    LT.out.forEach(function(g,i){var f=ltInfo(g.nums);
      h+='<div class="row" style="gap:6px;align-items:center;flex-wrap:wrap;border-bottom:1px solid #eee;padding:4px 0"><b style="width:22px">'+'ABCDEFGHIJ'.charAt(i)+'</b><span>'+g.nums.map(function(n){return ltBall(n);}).join('')+'</span>'
       +'<span class="sub">합 '+f.sum+' · 홀 '+f.odd+':짝 '+(6-f.odd)+(g.ok?'':' · <span class="err">필터 미충족</span>')+'</span> <button type="button" class="ghost" data-ltsv="'+i+'">저장</button></div>';});
    h+='</div>';}
  if(rows){var all=ltStat(rows,0),rec=ltStat(rows,Math.max(10,+c.win||100)),w=ltWeights(rows,c),tot=0,i;for(i=1;i<=45;i++)tot+=w[i];
    var avgF=rows.length*6/45,mx=0;for(i=1;i<=45;i++)if(all.f[i]>mx)mx=all.f[i];
    h+='<div class="card"><h2>번호별 통계와 뽑힐 비중 <span class="sub">현재 설정 기준</span></h2><div class="scroll" style="max-height:380px;overflow:auto"><table><thead><tr><th>번호</th><th>전체 출현</th><th></th><th>최근 '+rec.n+'회</th><th>안 나온 회차</th><th>뽑힐 비중</th></tr></thead><tbody>'
     +(function(){var s='';for(var n=1;n<=45;n++){s+='<tr><td>'+ltBall(n,1)+'</td><td class="num">'+all.f[n]+'</td><td style="width:90px"><div style="height:8px;background:#3b82f6;opacity:.7;width:'+Math.round(all.f[n]/mx*90)+'px"></div></td><td class="num">'+rec.f[n]+'</td><td class="num">'+all.g[n]+'</td><td class="num">'+(w[n]/tot*100).toFixed(2)+'%</td></tr>';}return s;})()
     +'</tbody></table></div><p class="note">균등하면 번호마다 2.22%입니다. 전체 평균 출현은 번호당 약 '+avgF.toFixed(0)+'회입니다.</p></div>';
    var ch=ltChi(rows);
    h+='<div class="card"><h2>이 통계가 정말 쓸모 있을까? <span class="sub">균등성 검정</span></h2>'
     +'<p class="note">45개 번호의 출현 횟수가 "모든 번호가 똑같이 나온다"는 가정과 얼마나 다른지 카이제곱으로 확인했습니다. 카이제곱 <b>'+ch.x.toFixed(1)+'</b> (자유도 44), 근사 p값 <b>'+ch.p.toFixed(2)+'</b>. '
     +(ch.p>0.05?'차이가 우연으로 설명되는 수준입니다. 많이 나온 번호가 따로 "잘 나오는" 번호라는 증거는 없습니다.':'차이가 우연보다 크게 나왔습니다. 다만 이것만으로 다음 회차를 예측할 수는 없습니다.')+'</p></div>';
    h+='<div class="card"><h2>당첨 확률 (어떤 번호를 골라도 같습니다)</h2><table><thead><tr><th>등수</th><th>조건</th><th>확률</th></tr></thead><tbody>'
     +'<tr><td>1등</td><td>6개 일치</td><td class="num">1 / 8,145,060</td></tr><tr><td>2등</td><td>5개 + 보너스</td><td class="num">1 / 1,357,510</td></tr><tr><td>3등</td><td>5개 일치</td><td class="num">1 / 35,725</td></tr><tr><td>4등</td><td>4개 일치</td><td class="num">1 / 733</td></tr><tr><td>5등</td><td>3개 일치</td><td class="num">1 / 45</td></tr></tbody></table>'
     +'<p class="note"><b>솔직하게</b><br>· 추첨은 매번 독립이라 과거 빈도가 다음 추첨에 영향을 주지 않습니다. 이 생성기가 당첨 확률을 올리지는 못합니다. 1,2,3,4,5,6도 이 표와 똑같은 확률입니다.<br>· 다만 <b>1~31 편중(생일 번호)과 연속번호를 피하면</b> 같은 번호를 고른 사람이 적어, 만약 1등이 되었을 때 당첨금을 나눠 갖는 인원이 줄 가능성은 있습니다. 필터가 하는 일은 그것뿐입니다.<br>· 데이터는 외부 미러(smok95)에서 가져오며 오류가 있을 수 있습니다. 정확한 결과는 동행복권에서 확인하세요.</p></div>';}
  var sv=S.lotto.saved;
  h+='<div class="card"><h2>저장한 번호 <span class="sub">'+(last?'최근 '+last[0]+'회 당첨번호와 대조':'')+'</span></h2>'
   +(sv.length?'<div class="scroll"><table><thead><tr><th>저장일</th><th>번호</th>'+(last?'<th>최근 회차 결과</th>':'')+'<th></th></tr></thead><tbody>'
    +sv.map(function(x,i){var r=last?ltRank(x.nums,last.slice(1,7),last[7]):null;return '<tr><td>'+esc(new Date(x.t).toLocaleDateString('ko-KR'))+'</td><td>'+x.nums.map(function(n){return ltBall(n,1);}).join('')+'</td>'+(r?'<td>'+r.m+'개 일치 · '+r.r+'</td>':'')+'<td><button type="button" class="ghost" data-ltdel="'+i+'">삭제</button></td></tr>';}).join('')+'</tbody></table></div>'
    :'<p class="sub">저장한 번호가 없습니다</p>')+'</div>';
  return h;}
function bindLotto(){ltInit();ltLoad(false);var $g=function(i){return document.getElementById(i);};
  Array.prototype.forEach.call(document.querySelectorAll('[data-ltc]'),function(e){e.onchange=function(){var k=e.getAttribute('data-ltc'),v=e.type==='checkbox'?e.checked:e.value;
    if(/^(win|sumLo|sumHi|oddMin|oddMax|maxRun|cnt)$/.test(k)){v=parseInt(v,10);if(!(v>=0))v=LT.cfg[k];}else if(k==='str'){v=parseFloat(v);if(!(v>=0))v=1;}
    LT.cfg[k]=v;S.lotto.cfg=Object.assign({},LT.cfg);save();render();};});
  var on=function(id,f){var e=$g(id);if(e)e.onclick=f;};
  on('ltReload',function(){ltLoad(true);render();});
  on('ltGen',function(){ltGen();render();});
  on('ltSaveAll',function(){LT.out.forEach(function(g){S.lotto.saved.unshift({t:Date.now(),nums:g.nums.slice()});});S.lotto.saved=S.lotto.saved.slice(0,40);save();render();});
  Array.prototype.forEach.call(document.querySelectorAll('[data-ltsv]'),function(b){b.onclick=function(){var g=LT.out[+b.getAttribute('data-ltsv')];if(!g)return;S.lotto.saved.unshift({t:Date.now(),nums:g.nums.slice()});S.lotto.saved=S.lotto.saved.slice(0,40);save();render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-ltdel]'),function(b){b.onclick=function(){S.lotto.saved.splice(+b.getAttribute('data-ltdel'),1);save();render();};});}
/* ===== 매출 전표 (일별 매출 · 월별 실적) ===== */
var SL={ym:'',yr:0,edit:0,cust:'',st:null,mc:'',im:''};
var SL_DEF=['쿠팡','옥션','지마켓','스마트 스토어','11번가','에이블리','지그재그','토스쇼핑','현대샵','SK티딜','올웨이즈','카카오톡 스토어','오늘의집'];
var SL_TAG={'현대샵':'입점 등록 완료','SK티딜':'입점 등록 완료'};
function slInit(){if(!S)return;if(!Array.isArray(S.sales))S.sales=[];if(!Array.isArray(S.salesCust)||!S.salesCust.length)S.salesCust=SL_DEF.slice();if(!S.salesBiz)S.salesBiz={};if(!Array.isArray(S.salesItems))S.salesItems=[];if(!S.salesCustInfo)S.salesCustInfo={};S.sales.slice().sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:(a.id||0)-(b.id||0);}).forEach(function(x){if(!x.no)x.no=slNext(x.date);});if(!S.salesNext)S.salesNext=1+S.sales.reduce(function(m,x){return Math.max(m,x.id||0);},0);if(!SL.ym)SL.ym=String(today()).slice(0,7);if(!SL.yr)SL.yr=+SL.ym.slice(0,4);}
function slNext(date){var p=String(date).replace(/-/g,'')+'-',mx=0;S.sales.forEach(function(x){if(x.no&&x.no.indexOf(p)===0){var n=parseInt(x.no.slice(p.length),10);if(n>mx)mx=n;}});return p+String(mx+1).padStart(3,'0');}
function slFmt(n){return Math.round(n||0).toLocaleString('ko-KR');}
function slAmt(x){var tot=Math.round((+x.qty||0)*(+x.price||0)),sup=x.vat===false?tot:Math.round(tot/1.1),vat=tot-sup;return {sup:sup,vat:vat,tot:tot,cst:Math.round((+x.qty||0)*(+x.cost||0))};}
function slSum(list){var r={n:0,sup:0,vat:0,tot:0,due:0,cst:0};list.forEach(function(x){var a=slAmt(x);r.cst+=a.cst;r.n++;r.sup+=a.sup;r.vat+=a.vat;r.tot+=a.tot;if(!x.paid)r.due+=a.tot;});return r;}
function vSales(){slInit();var L=S.sales,ed=SL.edit?L.filter(function(x){return x.id===SL.edit;})[0]:null,e=ed||{date:today(),cust:'',item:'',qty:1,price:'',cost:'',vat:true,paid:false,ord:'',buyer:''};
  var h='<div class="card"><h2>매출 전표 입력 <span class="sub">'+(ed?'전표 '+esc(ed.no)+' 수정 중':'거래처를 클릭해서 고르고 한 줄씩 입력합니다')+'</span></h2>'
   +'<div style="margin:4px 0 8px"><div class="sub" style="margin-bottom:4px">거래처 (클릭해서 선택)</div>'+S.salesCust.map(function(c){var on=SL.cust===c;return '<button type="button" data-slcu="'+esc(c)+'" style="margin:2px;padding:6px 12px;border-radius:16px;border:1px solid '+(on?'var(--pri)':'var(--line)')+';background:'+(on?'var(--pri)':'var(--soft)')+';color:'+(on?'#fff':'var(--ink)')+';cursor:pointer">'+esc(c)+(SL_TAG[c]?' <span style="font-size:10px;opacity:.8">· '+esc(SL_TAG[c])+'</span>':'')+'</button>';}).join('')
   +' <span class="sub" id="slCuSel">'+(SL.cust?'선택: <b>'+esc(SL.cust)+'</b>':'')+'</span>'
   +'<div class="row" style="gap:6px;margin-top:4px;flex-wrap:wrap"><input id="slNewC" placeholder="새 거래처 이름" style="width:150px"><button type="button" class="ghost" id="slAddC">거래처 추가</button><select id="slDelC"><option value="">삭제할 거래처</option>'+S.salesCust.map(function(c){return '<option>'+esc(c)+'</option>';}).join('')+'</select><button type="button" class="ghost" id="slDelCb">삭제</button></div></div>'
   +'<div class="row" style="gap:6px;flex-wrap:wrap;align-items:end">'
   +'<label class="fld"><span>일자</span><input type="date" id="slD" value="'+esc(e.date)+'"></label>'
   +'<label class="fld"><span>품목 선택(코드)</span><select id="slIt" style="max-width:200px"><option value="">(직접 입력)</option>'+S.salesItems.map(function(i){return '<option value="'+esc(i.code)+'"'+(e.code===i.code?' selected':'')+'>'+esc(i.code)+' · '+esc(i.name)+'</option>';}).join('')+'</select></label>'
   +'<label class="fld"><span>품목명</span><input id="slI" value="'+esc(e.item)+'" style="width:150px"></label>'
   +'<label class="fld"><span>수량</span><input id="slQ" inputmode="decimal" value="'+esc(e.qty)+'" style="width:70px"></label>'
   +'<label class="fld"><span>판매단가(부가세 포함)</span><input id="slP" inputmode="decimal" value="'+esc(e.price)+'" style="width:100px"></label>'
   +'<label class="fld"><span>개당 원가</span><input id="slK" inputmode="decimal" value="'+esc(e.cost||'')+'" style="width:100px" placeholder="원가"></label>'
   +'<label class="fld"><span>부가세</span><select id="slV"><option value="1"'+(e.vat!==false?' selected':'')+'>과세(10%)</option><option value="0"'+(e.vat===false?' selected':'')+'>면세</option></select></label>'
   +'<label class="fld"><span>주문번호</span><input id="slO" value="'+esc(e.ord||e.memo||'')+'" style="width:170px"></label>'
   +'<label class="fld"><span>주문자</span><input id="slB" value="'+esc(e.buyer||'')+'" style="width:110px" placeholder="이름"></label>'
   +'<label class="fld"><span>&nbsp;</span><label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="slPd"'+(e.paid?' checked':'')+'> 입금 완료</label></label>'
   +'<button type="button" id="slSave">'+(ed?'수정 저장':'저장')+'</button>'+(ed?'<button type="button" class="ghost" id="slCancel">취소</button>':'')+'</div>'
   +'<p class="note err" id="slErr"></p></div>';
  var mon=L.filter(function(x){return String(x.date).slice(0,7)===SL.ym;}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:a.id-b.id;}),ms=slSum(mon);
  h+='<div class="card"><h2>일별 매출 <span class="sub"><input type="month" id="slYm" value="'+esc(SL.ym)+'"></span></h2>'
   +'<p class="note"><b>'+esc(SL.ym)+'</b> · 건수 '+ms.n+' · 매출(부가세 포함) <b>'+slFmt(ms.tot)+'</b> · 원가 '+slFmt(ms.cst)+' · <b>이익 '+slFmt(ms.tot-ms.cst)+'</b> · 미수금 <b>'+slFmt(ms.due)+'</b></p>';
  var days={};mon.forEach(function(x){(days[x.date]=days[x.date]||[]).push(x);});var dk=Object.keys(days).sort(),mx=0;dk.forEach(function(d){mx=Math.max(mx,slSum(days[d]).tot);});
  h+='<div class="scroll"><table><thead><tr><th>일자</th><th>건수</th><th>매출(포함)</th><th></th><th>원가</th><th>이익</th><th>미수금</th></tr></thead><tbody>'
   +(dk.map(function(d){var s=slSum(days[d]);return '<tr><td>'+esc(d)+'</td><td class="num">'+s.n+'</td><td class="num"><b>'+slFmt(s.tot)+'</b></td><td style="width:110px"><div style="height:8px;background:#3b82f6;opacity:.7;width:'+Math.round(mx?s.tot/mx*100:0)+'px"></div></td><td class="num">'+slFmt(s.cst)+'</td><td class="num"><b>'+slFmt(s.tot-s.cst)+'</b></td><td class="num">'+slFmt(s.due)+'</td></tr>';}).join('')||'<tr><td colspan="7" class="sub">이 달 전표가 없습니다</td></tr>')+'</tbody></table></div>';
  h+='<h3 style="margin:12px 0 4px">전표 목록</h3><div class="scroll"><table><thead><tr><th>전표번호</th><th>일자</th><th>거래처</th><th>주문번호</th><th>주문자</th><th>품목</th><th>수량</th><th>단가</th><th>합계</th><th>원가</th><th>이익</th><th>입금</th><th></th></tr></thead><tbody>'
   +(mon.map(function(x){var a=slAmt(x);return '<tr><td>'+esc(x.no||'')+'</td><td>'+esc(x.date)+'</td><td>'+esc(x.cust)+'</td><td>'+esc(x.ord||x.memo||'')+'</td><td>'+esc(x.buyer||'')+'</td><td>'+esc(x.item)+(x.code?' <span class="sub">'+esc(x.code)+'</span>':'')+'</td><td class="num">'+esc(x.qty)+'</td><td class="num">'+slFmt(x.price)+'</td><td class="num">'+slFmt(a.tot)+(x.vat===false?' <span class="sub">면세</span>':'')+'</td><td class="num">'+slFmt(a.cst)+'</td><td class="num">'+slFmt(a.tot-a.cst)+'</td><td><button type="button" class="ghost" data-slpd="'+x.id+'">'+(x.paid?'✅ 입금':'미수')+'</button></td><td><button type="button" class="ghost" data-sled="'+x.id+'">수정</button> <button type="button" class="ghost" data-sldel="'+x.id+'">삭제</button></td></tr>';}).join('')||'<tr><td colspan="13" class="sub">전표가 없습니다</td></tr>')+'</tbody></table></div></div>';
  var b=S.salesBiz||{},st=SL.st||{from:SL.ym+'-01',to:SL.ym+'-31',cust:''};
  h+='<div class="card"><h2>거래명세서 출력 <span class="sub">입력한 매출을 거래처별 명세서로 인쇄하거나 PDF로 저장</span></h2><div class="row" style="gap:6px;flex-wrap:wrap;align-items:end">'
   +'<label class="fld"><span>거래처</span><select id="stC"><option value="">선택</option>'+S.salesCust.map(function(c){return '<option'+(st.cust===c?' selected':'')+'>'+esc(c)+'</option>';}).join('')+'</select></label>'
   +'<label class="fld"><span>시작일</span><input type="date" id="stF" value="'+esc(st.from.slice(0,10))+'"></label>'
   +'<label class="fld"><span>종료일</span><input type="date" id="stT" value="'+esc(st.to.length===10&&st.to.slice(8)==='31'?SL.ym+'-'+String(new Date(+SL.ym.slice(0,4),+SL.ym.slice(5,7),0).getDate()):st.to)+'"></label>'
   +'<button type="button" id="stGo">명세서 열기</button></div><p class="note err" id="stErr"></p>'
   +'<details'+(b.name?'':' open')+'><summary>내 사업자 정보 (명세서의 공급자 칸에 표시, 이 브라우저에만 저장)</summary><div class="row" style="gap:6px;flex-wrap:wrap;align-items:end;margin-top:6px">'
   +[['sbN','상호',b.name,160],['sbR','사업자등록번호',b.reg,140],['sbC','대표자',b.ceo,100],['sbA','주소',b.addr,260],['sbT','연락처',b.tel,130],['sbU','업태/종목',b.biz,150]].map(function(f){return '<label class="fld"><span>'+f[1]+'</span><input id="'+f[0]+'" value="'+esc(f[2]||'')+'" style="width:'+f[3]+'px"></label>';}).join('')
   +'<button type="button" class="ghost" id="sbSave">저장</button></div></details></div>';
  var imSel=S.salesItems.filter(function(i){return i.code===SL.im;})[0]||null;
  h+='<div class="card"><h2>품목 등록·수정 <span class="sub">한 번 등록하면 전표에서 선택만 하면 품목명·원가·단가가 자동으로 들어갑니다</span></h2><div class="row" style="gap:6px;flex-wrap:wrap;align-items:end">'
   +'<label class="fld"><span>불러오기</span><select id="imSel"><option value="">+ 신규 등록</option>'+S.salesItems.map(function(i){return '<option value="'+esc(i.code)+'"'+(imSel&&imSel.code===i.code?' selected':'')+'>'+esc(i.code)+' · '+esc(i.name)+'</option>';}).join('')+'</select></label>'
   +'<label class="fld"><span>품목코드</span><input id="imC" value="'+esc(imSel?imSel.code:'')+'" style="width:110px"></label>'
   +'<label class="fld"><span>품목명</span><input id="imN" value="'+esc(imSel?imSel.name:'')+'" style="width:220px"></label>'
   +'<label class="fld"><span>개당 원가</span><input id="imK" inputmode="decimal" value="'+esc(imSel?imSel.cost:'')+'" style="width:100px"></label>'
   +'<label class="fld"><span>기본 판매단가(포함)</span><input id="imP" inputmode="decimal" value="'+esc(imSel&&imSel.price?imSel.price:'')+'" style="width:100px"></label>'
   +'<label class="fld"><span>부가세</span><select id="imV"><option value="1"'+(!imSel||imSel.vat!==false?' selected':'')+'>과세</option><option value="0"'+(imSel&&imSel.vat===false?' selected':'')+'>면세</option></select></label>'
   +'<button type="button" id="imSave">'+(imSel?'수정 저장':'신규 등록')+'</button>'+(imSel?'<button type="button" class="ghost" id="imDel">삭제</button>':'')+'</div><p class="note err" id="imErr"></p>'
   +'<p class="note">원가를 나중에 바꿔도 <b>이미 입력한 전표의 원가는 그대로</b>입니다(그때 기준 이익 유지). 품목명이나 코드를 바꾸면 그 코드로 입력한 전표의 품목 표시도 함께 바뀝니다.</p>'
   +(S.salesItems.length?'<div class="scroll"><table><thead><tr><th>코드</th><th>품목명</th><th>원가</th><th>단가</th><th>부가세</th></tr></thead><tbody>'+S.salesItems.map(function(i){return '<tr><td>'+esc(i.code)+'</td><td>'+esc(i.name)+'</td><td class="num">'+slFmt(i.cost)+'</td><td class="num">'+(i.price?slFmt(i.price):'—')+'</td><td>'+(i.vat===false?'면세':'과세')+'</td></tr>';}).join('')+'</tbody></table></div>':'')+'</div>';
  var mcName=SL.mc&&S.salesCust.indexOf(SL.mc)>=0?SL.mc:'',mci=S.salesCustInfo[mcName]||{};
  h+='<div class="card"><h2>거래처 등록·수정 <span class="sub">명세서의 공급받는 자 칸에 쓰입니다</span></h2><div class="row" style="gap:6px;flex-wrap:wrap;align-items:end">'
   +'<label class="fld"><span>불러오기</span><select id="mcSel"><option value="">+ 신규 등록</option>'+S.salesCust.map(function(c){return '<option'+(c===mcName?' selected':'')+'>'+esc(c)+'</option>';}).join('')+'</select></label>'
   +[['mcN','상호(거래처명)',mcName,150],['mcR','사업자등록번호',mci.reg,130],['mcC','대표자',mci.ceo,90],['mcA','주소',mci.addr,230],['mcT','연락처',mci.tel,120]].map(function(f){return '<label class="fld"><span>'+f[1]+'</span><input id="'+f[0]+'" value="'+esc(f[2]||'')+'" style="width:'+f[3]+'px"></label>';}).join('')
   +'<button type="button" id="mcSave">'+(mcName?'수정 저장':'신규 등록')+'</button></div><p class="note err" id="mcErr"></p>'
   +'<p class="note">상호를 바꾸면 이미 입력한 전표의 거래처 이름도 함께 바뀝니다.</p></div>';
  var yr=SL.yr,months=[],t={n:0,sup:0,vat:0,tot:0,due:0,cst:0},mxm=0,i;
  for(i=1;i<=12;i++){var key=yr+'-'+(i<10?'0':'')+i,s=slSum(L.filter(function(x){return String(x.date).slice(0,7)===key;}));months.push({k:key,s:s});mxm=Math.max(mxm,s.tot);t.n+=s.n;t.cst+=s.cst;t.sup+=s.sup;t.vat+=s.vat;t.tot+=s.tot;t.due+=s.due;}
  h+='<div class="card"><h2>월별 실적 <span class="sub"><button type="button" class="ghost" id="slYm-">◀</button> '+yr+'년 <button type="button" class="ghost" id="slYm+">▶</button></span></h2><div class="scroll"><table><thead><tr><th>월</th><th>건수</th><th>매출(포함)</th><th></th><th>원가</th><th>이익</th><th>전월 대비</th><th>미수금</th></tr></thead><tbody>'
   +months.map(function(m,j){var pv=j?months[j-1].s.tot:0,cmp=j&&pv>0?((m.s.tot-pv)/pv*100):null;return '<tr><td>'+(j+1)+'월</td><td class="num">'+m.s.n+'</td><td class="num"><b>'+slFmt(m.s.tot)+'</b></td><td style="width:110px"><div style="height:8px;background:#22a65a;opacity:.7;width:'+Math.round(mxm?m.s.tot/mxm*100:0)+'px"></div></td><td class="num">'+slFmt(m.s.cst)+'</td><td class="num"><b>'+slFmt(m.s.tot-m.s.cst)+'</b></td><td class="num">'+(cmp==null?'—':(cmp>=0?'+':'')+cmp.toFixed(1)+'%')+'</td><td class="num">'+slFmt(m.s.due)+'</td></tr>';}).join('')
   +'<tr><td><b>합계</b></td><td class="num"><b>'+t.n+'</b></td><td class="num"><b>'+slFmt(t.tot)+'</b></td><td></td><td class="num"><b>'+slFmt(t.cst)+'</b></td><td class="num"><b>'+slFmt(t.tot-t.cst)+'</b></td><td></td><td class="num"><b>'+slFmt(t.due)+'</b></td></tr></tbody></table></div>'
   +'<div class="row" style="gap:6px;margin-top:8px"><button type="button" class="ghost" id="slCsv">전체 전표 CSV 내보내기</button></div>'
   +'<p class="note"><b>알아 둘 점</b><br>· 이 탭의 자료는 <b>이 브라우저에만</b> 저장됩니다(서버나 GitHub로 보내지 않음). 다른 기기와 공유되지 않고, 브라우저 데이터를 지우면 사라질 수 있으니 가끔 CSV로 내보내 백업하세요.<br>· 주문자는 <b>이름만</b> 기록하세요. 연락처·주소 같은 개인정보는 넣지 않는 걸 권합니다(이 탭에는 잠금이 없습니다).<br>· 세금계산서 발행이나 세무 신고용 장부는 아닙니다. 참고용 매출 집계입니다.</p></div>';
  return h;}
function slStmt(){var st=SL.st||{},err=document.getElementById('stErr'),setE=function(m){if(err)err.textContent=m;};
  if(!st.cust){setE('거래처를 선택하세요');return;}if(!/^\d{4}-\d{2}-\d{2}$/.test(st.from)||!/^\d{4}-\d{2}-\d{2}$/.test(st.to)||st.from>st.to){setE('기간을 확인하세요');return;}
  var L=S.sales.filter(function(x){return x.cust===st.cust&&x.date>=st.from&&x.date<=st.to;}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:a.id-b.id;});
  if(!L.length){setE('이 기간에 '+st.cust+' 전표가 없습니다');return;}setE('');
  var b=S.salesBiz||{},ci=(S.salesCustInfo||{})[st.cust]||{},t=slSum(L),rows=L.map(function(x,i){var a=slAmt(x);return '<tr><td class="c">'+(i+1)+'</td><td class="c">'+esc(x.date.slice(5))+'</td><td>'+esc(x.item||'')+((x.no||x.ord||x.memo||x.buyer)?' <small>'+esc([x.no||'',x.ord||x.memo||'',x.buyer||''].filter(Boolean).join(' · '))+'</small>':'')+'</td><td class="r">'+esc(x.qty)+'</td><td class="r">'+slFmt(a.sup/(+x.qty||1))+'</td><td class="r">'+slFmt(a.sup)+'</td><td class="r">'+(x.vat===false?'면세':slFmt(a.vat))+'</td></tr>';}).join('');
  var party=function(t,l){return '<td class="lb">'+t+'</td><td>'+l+'</td>';};
  var doc='<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>거래명세서 '+esc(st.cust)+' '+esc(st.from)+'~'+esc(st.to)+'</title><style>'
   +'body{font-family:"Malgun Gothic",Arial,sans-serif;margin:24px;color:#111;font-size:13px}h1{text-align:center;letter-spacing:12px;margin:0 0 4px}.p{text-align:center;color:#555;margin-bottom:14px}'
   +'table{border-collapse:collapse;width:100%}td,th{border:1px solid #333;padding:5px 7px}th,.lb{background:#eef1f6;text-align:center;white-space:nowrap}.c{text-align:center}.r{text-align:right}.tot td{font-weight:700;background:#f7f7f7}'
   +'.bar{margin-bottom:12px;text-align:right}button{padding:8px 18px;font-size:14px}@media print{.bar{display:none}body{margin:8mm}}</style></head><body>'
   +'<div class="bar"><button onclick="window.print()">인쇄 / PDF 저장</button></div><h1>거래명세서</h1><div class="p">'+esc(st.from)+' ~ '+esc(st.to)+'</div>'
   +'<table style="margin-bottom:10px"><tr><th colspan="2">공급받는 자</th><th colspan="2">공급자</th></tr>'
   +'<tr>'+party('상호',esc(st.cust))+party('상호',esc(b.name||''))+'</tr>'
   +'<tr>'+party('사업자번호',esc(ci.reg||''))+party('사업자번호',esc(b.reg||''))+'</tr>'
   +'<tr>'+party('대표자',esc(ci.ceo||''))+party('대표자',esc(b.ceo||''))+'</tr>'
   +'<tr>'+party('주소',esc(ci.addr||''))+party('주소',esc(b.addr||''))+'</tr>'
   +'<tr>'+party('연락처',esc(ci.tel||''))+party('연락처',esc(b.tel||''))+'</tr>'
   +'<tr>'+party('&nbsp;','&nbsp;')+party('업태/종목',esc(b.biz||''))+'</tr></table>'
   +'<table style="margin-bottom:10px"><tr><th style="width:120px">합계금액</th><td style="font-size:16px;font-weight:700">₩ '+slFmt(t.tot)+' 원 <small>(공급가액 '+slFmt(t.sup)+' + 세액 '+slFmt(t.vat)+')</small></td></tr></table>'
   +'<table><thead><tr><th style="width:36px">No</th><th style="width:56px">일자</th><th>품목</th><th style="width:56px">수량</th><th style="width:90px">단가</th><th style="width:100px">공급가액</th><th style="width:90px">세액</th></tr></thead><tbody>'+rows
   +'<tr class="tot"><td colspan="5" class="c">합 계</td><td class="r">'+slFmt(t.sup)+'</td><td class="r">'+slFmt(t.vat)+'</td></tr></tbody></table>'
   +'<p style="margin-top:14px">위와 같이 거래하였음을 확인합니다.</p><table style="margin-top:10px"><tr><th style="width:120px">인수자</th><td style="height:36px"></td><th style="width:120px">인도자</th><td></td></tr></table></body></html>';
  try{var u=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'})),w=window.open(u,'_blank');if(!w)setE('팝업이 차단됐습니다. 주소창의 팝업 허용을 눌러 주세요.');setTimeout(function(){URL.revokeObjectURL(u);},60000);}catch(e){setE('명세서를 열지 못했습니다');}}
function bindSales(){slInit();var $g=function(i){return document.getElementById(i);},on=function(id,f){var el=$g(id);if(el)el.onclick=f;},find=function(id){return S.sales.filter(function(x){return x.id===+id;})[0];};
  on('slSave',function(){var d=$g('slD').value,c=SL.cust,q=parseFloat(String($g('slQ').value).replace(/,/g,'')),p=parseFloat(String($g('slP').value).replace(/,/g,'')),err=$g('slErr');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(d)){err.textContent='일자를 확인하세요';return;}if(!c){err.textContent='거래처를 클릭해서 선택하세요';return;}if(!(q>0)){err.textContent='수량을 확인하세요';return;}if(!(p>=0)){err.textContent='단가를 확인하세요';return;}
    var itv=$g('slIt')?$g('slIt').value:'',nm0=$g('slI').value.trim(),mi=S.salesItems.filter(function(i){return i.code===itv;})[0]||S.salesItems.filter(function(i){return i.name===nm0;})[0],rec={code:mi?mi.code:'',date:d,cust:c,item:$g('slI').value.trim(),qty:q,price:p,vat:$g('slV').value!=='0',paid:$g('slPd').checked,cost:(String($g('slK').value).trim()===''&&mi?(+mi.cost||0):Math.max(0,parseFloat(String($g('slK').value).replace(/,/g,''))||0)),ord:$g('slO').value.trim(),buyer:$g('slB').value.trim(),memo:''};
    if(SL.edit){var o=find(SL.edit);if(o){if(o.date!==d)rec.no=slNext(d);Object.assign(o,rec);}SL.edit=0;}else{rec.id=S.salesNext++;rec.no=slNext(d);S.sales.push(rec);}
    SL.ym=d.slice(0,7);SL.yr=+d.slice(0,4);save();render();});
  on('slCancel',function(){SL.edit=0;render();});
  var its=$g('slIt');if(its)its.onchange=function(){var it=S.salesItems.filter(function(i){return i.code===its.value;})[0];if(!it)return;$g('slI').value=it.name;$g('slK').value=it.cost;if(it.price)$g('slP').value=it.price;$g('slV').value=it.vat===false?'0':'1';};
  var ims=$g('imSel');if(ims)ims.onchange=function(){SL.im=ims.value;render();};
  on('imSave',function(){var err=$g('imErr'),old=SL.im&&S.salesItems.filter(function(i){return i.code===SL.im;})[0]||null,code=$g('imC').value.trim(),nm=$g('imN').value.trim(),k=parseFloat(String($g('imK').value).replace(/,/g,'')),p=parseFloat(String($g('imP').value).replace(/,/g,''));
    if(!code){err.textContent='품목코드를 입력하세요';return;}if(!nm){err.textContent='품목명을 입력하세요';return;}if(!(k>=0)){err.textContent='원가를 입력하세요 (없으면 0)';return;}
    if((!old||old.code!==code)&&S.salesItems.some(function(i){return i.code===code;})){err.textContent='이미 있는 품목코드입니다';return;}
    var rec={code:code,name:nm,cost:k,price:p>0?p:0,vat:$g('imV').value!=='0'};
    if(old){S.sales.forEach(function(x){if(x.code===old.code){x.code=code;x.item=nm;}});Object.assign(old,rec);}else S.salesItems.push(rec);
    SL.im=code;save();render();});
  on('imDel',function(){var old=S.salesItems.filter(function(i){return i.code===SL.im;})[0];if(old&&confirm('품목 "'+old.name+'"을(를) 목록에서 지울까요? (이미 입력한 전표는 그대로 남습니다)')){S.salesItems.splice(S.salesItems.indexOf(old),1);SL.im='';save();render();}});
  var mcs=$g('mcSel');if(mcs)mcs.onchange=function(){SL.mc=mcs.value;render();};
  on('mcSave',function(){var err=$g('mcErr'),old=S.salesCust.indexOf(SL.mc)>=0?SL.mc:'',n=$g('mcN').value.trim();
    if(!n){err.textContent='상호를 입력하세요';return;}if(n!==old&&S.salesCust.indexOf(n)>=0){err.textContent='이미 있는 거래처입니다';return;}
    var info={reg:$g('mcR').value.trim(),ceo:$g('mcC').value.trim(),addr:$g('mcA').value.trim(),tel:$g('mcT').value.trim()};
    if(old&&n!==old){S.salesCust[S.salesCust.indexOf(old)]=n;S.sales.forEach(function(x){if(x.cust===old)x.cust=n;});delete S.salesCustInfo[old];if(SL.cust===old)SL.cust=n;if(SL.st&&SL.st.cust===old)SL.st.cust=n;}
    else if(!old)S.salesCust.push(n);
    S.salesCustInfo[n]=info;SL.mc=n;save();render();});
  Array.prototype.forEach.call(document.querySelectorAll('[data-slcu]'),function(b){b.onclick=function(){SL.cust=b.getAttribute('data-slcu');Array.prototype.forEach.call(document.querySelectorAll('[data-slcu]'),function(o){var on=o===b;o.style.background=on?'var(--pri)':'var(--soft)';o.style.color=on?'#fff':'var(--ink)';o.style.borderColor=on?'var(--pri)':'var(--line)';});var l=$g('slCuSel');if(l)l.innerHTML='선택: <b>'+esc(SL.cust)+'</b>';};});
  on('slAddC',function(){var n=$g('slNewC').value.trim();if(n&&S.salesCust.indexOf(n)<0){S.salesCust.push(n);save();render();}});
  on('slDelCb',function(){var n=$g('slDelC').value;if(n&&confirm('거래처 "'+n+'"을(를) 목록에서 지울까요? (이미 입력한 전표는 그대로 남습니다)')){S.salesCust.splice(S.salesCust.indexOf(n),1);if(SL.cust===n)SL.cust='';save();render();}});
  on('sbSave',function(){S.salesBiz={name:$g('sbN').value.trim(),reg:$g('sbR').value.trim(),ceo:$g('sbC').value.trim(),addr:$g('sbA').value.trim(),tel:$g('sbT').value.trim(),biz:$g('sbU').value.trim()};save();render();});
  on('stGo',function(){SL.st={cust:$g('stC').value,from:$g('stF').value,to:$g('stT').value};slStmt();});
  var ym=$g('slYm');if(ym)ym.onchange=function(){if(/^\d{4}-\d{2}$/.test(ym.value)){SL.ym=ym.value;SL.yr=+ym.value.slice(0,4);render();}};
  on('slYm-',function(){SL.yr--;render();});on('slYm+',function(){SL.yr++;render();});
  Array.prototype.forEach.call(document.querySelectorAll('[data-slpd]'),function(b){b.onclick=function(){var x=find(b.getAttribute('data-slpd'));if(x){x.paid=!x.paid;save();render();}};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-sled]'),function(b){b.onclick=function(){SL.edit=+b.getAttribute('data-sled');var x=find(SL.edit);if(x)SL.cust=x.cust;render();};});
  Array.prototype.forEach.call(document.querySelectorAll('[data-sldel]'),function(b){b.onclick=function(){var x=find(b.getAttribute('data-sldel'));if(x&&confirm('이 전표를 삭제할까요?')){S.sales.splice(S.sales.indexOf(x),1);save();render();}};});
  on('slCsv',function(){var rows=[['전표번호','일자','거래처','주문번호','주문자','품목코드','품목','수량','단가','개당원가','공급가액','부가세','합계','원가합계','이익','입금']].concat(S.sales.slice().sort(function(a,b){return a.date<b.date?-1:1;}).map(function(x){var a=slAmt(x);return [x.no||'',x.date,x.cust,x.ord||x.memo||'',x.buyer||'',x.code||'',x.item,x.qty,x.price,x.cost||0,a.sup,a.vat,a.tot,a.cst,a.tot-a.cst,x.paid?'입금':'미수'];}));
    var csv='﻿'+rows.map(function(r){return r.map(function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"';}).join(',');}).join('\r\n');
    try{var u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='매출전표_'+today()+'.csv';document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(function(){URL.revokeObjectURL(u);},1000);}catch(e){alert('내보내기에 실패했습니다');}});}
/* ===== 쿠팡 광고보고서 · 품목 대조 · 이익 ===== */
var AD={msg:'',keys:[]};
function adInit(){if(!S)return;slInit();if(!S.adMap)S.adMap={};if(!S.adCfg)S.adCfg={win:'1',vat:'1',cp:true,from:'',to:''};if(!S.adCfg.v2){S.adCfg.v2=1;S.adCfg.vat='1';}}
function adNum(v){var n=parseFloat(String(v==null?'':v).replace(/,/g,''));return isFinite(n)?n:0;}
function adNorm(s){return String(s||'').toLowerCase().replace(/[\s,·\/()\[\]\-_.]+/g,'');}
function adShort(n){var p=String(n).split(','),t=p[0].trim(),l=p.length>1?p[p.length-1].trim():'';t=t.length>24?t.slice(0,24)+'…':t;return l&&l!==p[0].trim()?t+' · '+l:t;}
function adParse(rows,fn){var hi=-1,i;for(i=0;i<Math.min(rows.length,10);i++){if(rows[i]&&rows[i].indexOf('광고비')>=0&&rows[i].indexOf('광고집행 상품명')>=0){hi=i;break;}}
  if(hi<0)throw new Error('쿠팡 광고보고서 형식이 아닙니다 (광고비, 광고집행 상품명 열이 필요합니다)');
  var H=rows[hi],c=function(n){var k=H.indexOf(n);if(k<0)throw new Error('열을 찾지 못했습니다: '+n);return k;};
  var kN=c('광고집행 상품명'),kV=c('광고전환매출발생 상품명'),kI=c('노출수'),kC=c('클릭수'),kD=c('광고비'),
    kk=['총 주문수(1일)','총 판매수량(1일)','총 전환매출액(1일)','총 주문수(14일)','총 판매수량(14일)','총 전환매출액(14일)'].map(c),m={},n=0;
  var it=function(nm){return m[nm]||(m[nm]={name:nm,imp:0,clk:0,cost:0,o1:0,q1:0,r1:0,o14:0,q14:0,r14:0});};
  for(i=hi+1;i<rows.length;i++){var r=rows[i];if(!r||!r[kN])continue;n++;var a=it(String(r[kN]));a.imp+=adNum(r[kI]);a.clk+=adNum(r[kC]);a.cost+=adNum(r[kD]);
    var b=it(String(r[kV]||r[kN]));b.o1+=adNum(r[kk[0]]);b.q1+=adNum(r[kk[1]]);b.r1+=adNum(r[kk[2]]);b.o14+=adNum(r[kk[3]]);b.q14+=adNum(r[kk[4]]);b.r14+=adNum(r[kk[5]]);}
  if(!n)throw new Error('광고 데이터 행이 없습니다');
  var fm=/(\d{4})(\d{2})(\d{2})_(\d{4})(\d{2})(\d{2})/.exec(fn||'');
  return {fn:fn,at:Date.now(),rowsN:n,from:fm?fm[1]+'-'+fm[2]+'-'+fm[3]:'',to:fm?fm[4]+'-'+fm[5]+'-'+fm[6]:'',items:Object.keys(m).map(function(k){return m[k];})};}
function adCp(x){return String(x.cust||'').normalize('NFC').replace(/\s+/g,'')==='쿠팡';}
function adRange(c){var rep=S.adRep||{};return [c.from||rep.from||'',c.to||rep.to||'9999-12-31'];}
function adSales(c){var r=adRange(c);return S.sales.filter(function(x){return x.date>=r[0]&&x.date<=r[1]&&(!c.cp||adCp(x));});}
function adExcl(c){var r=adRange(c);return S.sales.filter(function(x){return !(x.date>=r[0]&&x.date<=r[1]&&(!c.cp||adCp(x)));}).slice(0,12).map(function(x){var a=slAmt(x);return (x.no||'')+' · '+x.date+' · 거래처 "'+x.cust+'" · '+slFmt(a.tot)+'원 → '+(x.date<r[0]||x.date>r[1]?'기간 밖':'거래처가 쿠팡이 아님');});}
function adCalc(){adInit();var rep=S.adRep,c=S.adCfg;if(!rep)return null;var vatm=c.vat==='1'?1.1:1,w=c.win==='14'?'14':'1',sales=adSales(c),soldSum={},soldCst={},tot={sup:0,cst:0};
  sales.forEach(function(x){var a=slAmt(x),k=x.item||'(품목 없음)';soldSum[k]=(soldSum[k]||0)+a.tot;soldCst[k]=(soldCst[k]||0)+a.cst;tot.sup+=a.tot;tot.cst+=a.cst;});
  var sold=Object.keys(soldSum),items=rep.items.filter(function(i){return i.cost>0||i['r'+w]>0||i['o'+w]>0;}).sort(function(a,b){return b.cost-a.cost||b['r'+w]-a['r'+w];});
  var auto={};sold.forEach(function(s){var ns=adNorm(s);if(!ns||s==='(품목 없음)')return;var ms=items.filter(function(i){return adNorm(i.name).indexOf(ns)>=0;});if(ms.length===1)auto[s]=ms[0].name;});
  var rows=items.map(function(i){var link=S.adMap[i.name],isAuto=false;if(link===undefined){link='';for(var s in auto){if(auto[s]===i.name){link=s;isAuto=true;break;}}}
    var cost=i.cost*vatm,rev=link&&soldSum[link]!=null?soldSum[link]:0;return {i:i,cost:cost,rev:rev,cogs:link&&soldCst[link]!=null?soldCst[link]:0,link:link,auto:isAuto,conv:i['r'+w],ord:i['o'+w],qty:i['q'+w]};});
  var cost=0,conv=0,imp=0,clk=0;rows.forEach(function(r){cost+=r.cost;conv+=r.conv;imp+=r.i.imp;clk+=r.i.clk;});
  return {rows:rows,sold:sold,soldSum:soldSum,cost:cost,conv:conv,imp:imp,clk:clk,sales:tot.sup,cogs:tot.cst,n:sales.length,profit:tot.sup-tot.cst-cost};}
function vAd(){adInit();var c=S.adCfg,rep=S.adRep,h='';
  h+='<div class="card"><h2>쿠팡 광고보고서 <span class="sub">광고비를 내가 입력한 매출과 대조해 이익을 계산합니다</span></h2>'
   +'<div class="row" style="gap:8px;flex-wrap:wrap;align-items:end"><label class="fld"><span>광고보고서 파일 (.xlsx)</span><input type="file" id="adFile" accept=".xlsx,.csv"></label>'
   +'<label class="fld"><span>시작일</span><input type="date" id="adF" value="'+esc(c.from||(rep&&rep.from)||'')+'"></label>'
   +'<label class="fld"><span>종료일</span><input type="date" id="adT" value="'+esc(c.to||(rep&&rep.to)||'')+'"></label>'
   +'<label class="fld"><span>전환매출 기준</span><select id="adW"><option value="1"'+(c.win==='1'?' selected':'')+'>1일</option><option value="14"'+(c.win==='14'?' selected':'')+'>14일</option></select></label>'
   +'<label class="fld"><span>광고비 부가세</span><select id="adV"><option value="1"'+(c.vat==='1'?' selected':'')+'>10% 더해서 포함가로 (기본)</option><option value="0"'+(c.vat==='0'?' selected':'')+'>보고서 금액 그대로</option></select></label>'
   +'<label class="fld"><span>&nbsp;</span><label style="display:flex;gap:4px;align-items:center"><input type="checkbox" id="adC"'+(c.cp?' checked':'')+'> 거래처 쿠팡 전표만</label></label></div>'
   +(AD.msg?'<p class="note err">'+esc(AD.msg)+'</p>':'')
   +(rep?'<p class="note">불러온 파일: <b>'+esc(rep.fn||'')+'</b> · 광고 행 '+rep.rowsN+'개 · 기간 '+esc(rep.from||'?')+' ~ '+esc(rep.to||'?')+' <button type="button" class="ghost" id="adClr">지우기</button></p>':'<p class="note">쿠팡 광고센터에서 받은 <b>캠페인 보고서(.xlsx)</b>를 올리면, 파일 이름의 날짜(예: 20261201_20261216)를 기간으로 잡습니다. 파일은 이 브라우저 안에서만 읽습니다.</p>')+'</div>';
  var R=adCalc();
  if(R){var ratio=R.sales>0?R.cost/R.sales*100:null;
    h+='<div class="card"><h2>기간 요약 <span class="sub">'+esc(c.from||rep.from||'')+' ~ '+esc(c.to||rep.to||'')+(c.cp?' · 쿠팡 전표':' · 전체 전표')+' '+R.n+'건</span></h2>'
     +'<div class="row" style="gap:18px;flex-wrap:wrap">'
     +'<div><div class="sub">입력한 매출 (부가세 포함)</div><div style="font-size:20px;font-weight:700">'+slFmt(R.sales)+'</div></div>'
     +'<div><div class="sub">원가</div><div style="font-size:20px;font-weight:700">− '+slFmt(R.cogs)+'</div></div><div><div class="sub">광고비</div><div style="font-size:20px;font-weight:700">− '+slFmt(R.cost)+'</div></div>'
     +'<div><div class="sub">이익 (매출 − 원가 − 광고비)</div><div style="font-size:20px;font-weight:700;color:'+(R.profit>=0?'var(--ok)':'var(--bad)')+'">'+(R.profit>=0?'':'−')+slFmt(Math.abs(R.profit))+'</div></div>'
     +'<div><div class="sub">매출 대비 광고비</div><div style="font-size:20px;font-weight:700">'+(ratio==null?'—':ratio.toFixed(1)+'%')+'</div></div>'
     +'<div><div class="sub">실제 광고수익률 (입력매출÷광고비)</div><div style="font-size:20px;font-weight:700">'+(R.cost>0?(R.sales/R.cost*100).toFixed(0)+'%':'—')+'</div></div>'
     +'<div><div class="sub">쿠팡 표시 전환매출 · 광고수익률</div><div style="font-size:20px;font-weight:700">'+slFmt(R.conv)+' · '+(R.cost>0?(R.conv/R.cost*100).toFixed(0)+'%':'—')+'</div></div></div>'
     +(adExcl(c).length?'<p class="note err"><b>계산에서 빠진 전표 '+adExcl(c).length+'건 이상</b><br>'+adExcl(c).map(esc).join('<br>')+'<br>거래처 쿠팡 체크를 끄면 모든 거래처가 포함됩니다.</p>':'')
     +(R.n?(R.cogs>0?'':'<p class="note err">전표에 개당 원가가 입력되어 있지 않아 이익이 실제보다 크게 나옵니다. 매출 전표에 원가를 넣어 주세요.</p>'):'<p class="note err">이 기간에 입력한 매출 전표가 없습니다. 매출 전표 탭에서 먼저 입력하세요.</p>')+'</div>';
    AD.keys=R.rows.map(function(r){return r.i.name;});
    h+='<div class="card"><h2>품목별 광고비 대조 <span class="sub">광고 품목에 내 전표의 품목을 연결하면 품목별 이익이 나옵니다</span></h2><div class="scroll"><table><thead><tr><th>광고 품목</th><th>노출</th><th>클릭</th><th>광고비</th><th>쿠팡 전환매출</th><th>연결한 전표 품목</th><th>입력 매출</th><th>원가</th><th>이익</th><th>광고비율</th></tr></thead><tbody>'
     +(R.rows.map(function(r,k){var opts='<option value="">(연결 안 함)</option>'+R.sold.map(function(s){return '<option value="'+esc(s)+'"'+(r.link===s?' selected':'')+'>'+esc(s)+'</option>';}).join('');var pr=r.rev-r.cogs-r.cost;
       return '<tr><td title="'+esc(r.i.name)+'">'+esc(adShort(r.i.name))+'</td><td class="num">'+slFmt(r.i.imp)+'</td><td class="num">'+slFmt(r.i.clk)+'</td><td class="num">'+slFmt(r.cost)+'</td><td class="num">'+slFmt(r.conv)+'</td>'
        +'<td><select data-admap="'+k+'" style="max-width:170px">'+opts+'</select>'+(r.auto?' <span class="sub">자동</span>':'')+'</td><td class="num">'+slFmt(r.rev)+'</td><td class="num">'+slFmt(r.cogs)+'</td><td class="num" style="color:'+(pr>=0?'var(--ok)':'var(--bad)')+'">'+(r.link?(pr<0?'−':'')+slFmt(Math.abs(pr)):'—')+'</td><td class="num">'+(r.link&&r.rev>0?(r.cost/r.rev*100).toFixed(1)+'%':'—')+'</td></tr>';}).join('')||'<tr><td colspan="10" class="sub">표시할 광고 품목이 없습니다</td></tr>')
     +'<tr style="font-weight:700"><td>합계</td><td class="num">'+slFmt(R.imp)+'</td><td class="num">'+slFmt(R.clk)+'</td><td class="num">'+slFmt(R.cost)+'</td><td class="num">'+slFmt(R.conv)+'</td><td></td><td class="num">'+slFmt(R.sales)+'</td><td class="num">'+slFmt(R.cogs)+'</td><td class="num">'+(R.profit<0?'−':'')+slFmt(Math.abs(R.profit))+'</td><td class="num">'+(R.sales>0?(R.cost/R.sales*100).toFixed(1)+'%':'—')+'</td></tr></tbody></table></div>'
     +'<p class="note">합계 행의 입력 매출은 광고와 연결하지 않은 전표까지 포함한 <b>기간 전체 매출</b>입니다. 행별 입력 매출은 연결한 품목만 더한 값이라 합과 다를 수 있습니다.</p></div>';}
  h+='<div class="card"><p class="note"><b>계산 기준</b><br>· 이익 = 매출 전표의 매출(<b>부가세 포함</b>) − 원가(개당 원가×수량) − 광고비 입니다. <b>쿠팡 판매 수수료, 배송비, 포장비는 빼지 않았습니다.</b> 필요하면 원가에 포함해서 입력하세요.<br>· 쿠팡 광고비는 부가세 별도라서, 보고서 금액에 <b>10%를 자동으로 더해 포함가</b>로 계산합니다(위 설정에서 바꿀 수 있습니다).<br>· 광고 품목과 전표 품목의 이름이 달라서 자동으로 못 맞춘 곳은 품목 칸에서 직접 선택하세요. 선택은 저장됩니다.<br>· 1일 전환매출은 광고 클릭 후 1일 안에 생긴 매출이고, 쿠팡이 알려 주는 값이라 내가 입력한 매출과 다를 수 있습니다.</p></div>';
  return h;}
function bindAd(){adInit();var $g=function(i){return document.getElementById(i);},c=S.adCfg;
  var f=$g('adFile');if(f)f.onchange=function(){var file=f.files&&f.files[0];if(!file)return;AD.msg='읽는 중…';ohReadFile(file).then(function(rows){S.adRep=adParse(rows,file.name);c.from='';c.to='';AD.msg='';save();render();}).catch(function(e){AD.msg='파일을 읽지 못했습니다: '+(e&&e.message||e);render();});};
  var set=function(id,k,fn){var e=$g(id);if(e)e.onchange=function(){c[k]=fn?fn(e):e.value;save();render();};};
  set('adF','from');set('adT','to');set('adW','win');set('adV','vat');set('adC','cp',function(e){return e.checked;});
  var clr=$g('adClr');if(clr)clr.onclick=function(){if(confirm('불러온 광고보고서를 지울까요? (연결 설정은 남습니다)')){S.adRep=null;save();render();}};
  Array.prototype.forEach.call(document.querySelectorAll('[data-admap]'),function(s){s.onchange=function(){S.adMap[AD.keys[+s.getAttribute('data-admap')]]=s.value;save();render();};});}
/* ===== 단타 규칙 백테스트 (일봉 기반) ===== */
var BT={busy:false,msg:'',res:null,data:{},cfg:{sym:'TQQQ',range:'2y',cost:0.25,ma1:5,ma2:20,stop:5,take:0,hold:5,k:0.5}};
/* 종목명 → 코드 변환 (내장 목록 + 야후 검색) */
var BT_DICT=[
['삼성전자','005930.KS'],['삼성전자우','005935.KS'],['SK하이닉스','000660.KS'],['LG에너지솔루션','373220.KS'],['삼성바이오로직스','207940.KS'],['현대차','005380.KS'],['현대자동차','005380.KS'],['기아','000270.KS'],['셀트리온','068270.KS'],['네이버','035420.KS'],['NAVER','035420.KS'],['카카오','035720.KS'],['POSCO홀딩스','005490.KS'],['포스코홀딩스','005490.KS'],['KB금융','105560.KS'],['신한지주','055550.KS'],['삼성SDI','006400.KS'],['LG화학','051910.KS'],['삼성물산','028260.KS'],['현대모비스','012330.KS'],['하나금융지주','086790.KS'],['우리금융지주','316140.KS'],['메리츠금융지주','138040.KS'],['기업은행','024110.KS'],['삼성생명','032830.KS'],['삼성화재','000810.KS'],['삼성전기','009150.KS'],['삼성중공업','010140.KS'],['한화에어로스페이스','012450.KS'],['한화오션','042660.KS'],['HD현대중공업','329180.KS'],['HD한국조선해양','009540.KS'],['두산에너빌리티','034020.KS'],['두산로보틱스','454910.KS'],['크래프톤','259960.KS'],['포스코퓨처엠','003670.KS'],['카카오뱅크','323410.KS'],['LG전자','066570.KS'],['SK이노베이션','096770.KS'],['SK텔레콤','017670.KS'],['KT','030200.KS'],['한국전력','015760.KS'],['한미반도체','042700.KS'],['하이브','352820.KS'],['엔씨소프트','036570.KS'],['넷마블','251270.KS'],['현대건설','000720.KS'],['대한항공','003490.KS'],['현대글로비스','086280.KS'],['이마트','139480.KS'],['아모레퍼시픽','090430.KS'],['LG생활건강','051900.KS'],['고려아연','010130.KS'],['금양','001570.KS'],['코스모신소재','005070.KS'],
['에코프로','086520.KQ'],['에코프로비엠','247540.KQ'],['알테오젠','196170.KQ'],['HLB','028300.KQ'],['엘앤에프','066970.KQ'],['에이피알','278470.KQ'],['리노공업','058470.KQ'],['펄어비스','263750.KQ'],['에스엠','041510.KQ'],['JYP엔터','035900.KQ'],['와이지엔터','122870.KQ'],['삼천당제약','000250.KQ'],['레인보우로보틱스','277810.KQ'],['클래시스','214150.KQ'],['휴젤','145020.KQ'],['파마리서치','214450.KQ'],['솔브레인','357780.KQ'],['이오테크닉스','039030.KQ'],['동진쎄미켐','005290.KQ'],['원익IPS','240810.KQ'],['주성엔지니어링','036930.KQ'],['티씨케이','064760.KQ'],['피에스케이','319660.KQ'],
['KODEX200','069500.KS'],['KODEX레버리지','122630.KS'],['KODEX인버스','114800.KS'],['KODEX200선물인버스2X','252670.KS'],['KODEX코스닥150레버리지','233740.KS'],['TIGER나스닥100','133690.KS'],['TIGER미국S&P500','360750.KS'],['KODEX미국나스닥100TR','379810.KS'],
['테슬라','TSLA'],['엔비디아','NVDA'],['애플','AAPL'],['마이크로소프트','MSFT'],['구글','GOOGL'],['알파벳','GOOGL'],['아마존','AMZN'],['메타','META'],['넷플릭스','NFLX'],['AMD','AMD'],['팔란티어','PLTR'],['브로드컴','AVGO'],['인텔','INTC'],['마이크론','MU'],['코인베이스','COIN'],['마이크로스트래티지','MSTR'],['로빈후드','HOOD'],['아이온큐','IONQ'],['리게티','RGTI'],['슈퍼마이크로','SMCI'],['퀄컴','QCOM'],['어도비','ADBE'],['세일즈포스','CRM'],['TSMC','TSM'],['비자','V'],['마스터카드','MA'],['월마트','WMT'],['코카콜라','KO'],['디즈니','DIS'],['보잉','BA'],['엑슨모빌','XOM'],['일라이릴리','LLY'],['노보노디스크','NVO'],['우버','UBER'],['에어비앤비','ABNB'],['스노우플레이크','SNOW'],['크라우드스트라이크','CRWD'],['로켓랩','RKLB'],['리비안','RIVN'],['니오','NIO'],['ARM','ARM'],
['TQQQ','TQQQ'],['SQQQ','SQQQ'],['SOXL','SOXL'],['SOXS','SOXS'],['QQQ','QQQ'],['SPY','SPY']];
function btNorm(s){return String(s).toLowerCase().replace(/[\s.\-_·&]/g,'');}
function btResolve(q){q=String(q||'').trim();if(!q)return {none:true};
  if(/^\d{6}$/.test(q))return {sym:q+'.KS',alt:q+'.KQ'};
  var n=btNorm(q),ex=BT_DICT.filter(function(d){return btNorm(d[0])===n||btNorm(d[1])===n;});
  if(ex.length)return {sym:ex[0][1],name:ex[0][0]};
  if(/^[A-Za-z0-9.\-=^]{1,15}$/.test(q)&&/[A-Za-z]/.test(q)&&!/^[a-z]{4,}$/.test(q))return {sym:q.toUpperCase()};
  var pa=[],seen={};BT_DICT.forEach(function(d){if(btNorm(d[0]).indexOf(n)>=0&&!seen[d[1]]){seen[d[1]]=1;pa.push(d);}});
  if(pa.length===1)return {sym:pa[0][1],name:pa[0][0]};
  if(pa.length>1)return {cands:pa.slice(0,10)};
  return {};}
function btNameOf(sym){var f=BT_DICT.filter(function(d){return d[1]===sym;});return f.length?f[0][0]:(BT.names&&BT.names[sym])||'';}
async function btSearch(q){var u='https://query1.finance.yahoo.com/v1/finance/search?q='+encodeURIComponent(q)+'&quotesCount=8&newsCount=0&lang=ko-KR&region=KR';
  var tries=(window.SERVER_MODE?['/api/search?q='+encodeURIComponent(q)]:[]).concat([u,'https://api.allorigins.win/raw?url='+encodeURIComponent(u),'https://corsproxy.io/?'+encodeURIComponent(u)]);
  for(var i=0;i<tries.length;i++){try{var ac=new AbortController(),tm=setTimeout(function(){ac.abort();},8000);var r=await fetch(tries[i],{cache:'no-store',signal:ac.signal});clearTimeout(tm);if(!r.ok)continue;var j=await r.json();
      var qs=(j&&j.quotes||[]).filter(function(x){return x.symbol&&(x.quoteType==='EQUITY'||x.quoteType==='ETF');});
      if(qs.length){BT.names=BT.names||{};return qs.slice(0,8).map(function(x){var nm=x.shortname||x.longname||x.symbol;BT.names[x.symbol]=nm;return [nm,x.symbol];});}}catch(e){}}
  return [];}
async function btGo(){var c=BT.cfg;BT.cands=null;BT.msg='';BT.busy=true;render();
  var rs=btResolve(c.sym);
  if(rs.none){BT.busy=false;BT.msg='종목명이나 코드를 입력하세요';render();return;}
  if(rs.cands){BT.busy=false;BT.cands=rs.cands;BT.msg='여러 종목이 있습니다. 아래에서 고르세요.';render();return;}
  if(!rs.sym){var fd=await btSearch(c.sym);
    if(!fd.length){BT.busy=false;BT.msg='"'+c.sym+'" 종목을 찾지 못했습니다. 종목명을 다르게 쓰거나 6자리 코드(예: 005930) 또는 미국 티커(예: TSLA)를 입력하세요.';BT.res=null;render();return;}
    if(fd.length>1){BT.busy=false;BT.cands=fd;BT.msg='검색 결과입니다. 아래에서 고르세요.';render();return;}
    rs={sym:fd[0][1],name:fd[0][0]};}
  var D=await btFetch(rs.sym,c.range);if(!D&&rs.alt){rs.sym=rs.alt;D=await btFetch(rs.sym,c.range);}
  BT.busy=false;
  if(!D){BT.msg='시세 데이터를 불러오지 못했습니다. 종목을 확인하거나 잠시 후 다시 시도하세요.';BT.res=null;render();return;}
  var P={cost:+c.cost||0,ma1:Math.max(2,Math.round(c.ma1)||5),ma2:Math.max(3,Math.round(c.ma2)||20),stop:+c.stop||0,take:+c.take||0,hold:Math.round(c.hold)||0,k:+c.k||0.5};if(P.ma1>=P.ma2){BT.msg='단기 이평은 장기 이평보다 작아야 합니다';render();return;}
  var N=D.c.length,tr=btRun(D,P),mid=Math.floor((60+N)/2),bhMdd=0,peak=0;for(var i=60;i<N;i++){if(D.c[i]>peak)peak=D.c[i];var dd=D.c[i]/peak-1;if(dd<bhMdd)bhMdd=dd;}
  BT.res={sym:rs.sym,name:rs.name||btNameOf(rs.sym),N:N,from:D.t[60],to:D.t[N-1],t:D.t,st:{ma:btStat(tr.ma,D,mid),pb:btStat(tr.pb,D,mid),vb:btStat(tr.vb,D,mid)},bh:D.c[N-1]/D.o[60]-1,bhMdd:bhMdd};render();}
function btInit(){if(!S)return;if(S.btCfg&&!BT.loaded){Object.assign(BT.cfg,S.btCfg);}BT.loaded=true;}
async function btFetch(sym,range){var key=sym+'|'+range;if(BT.data[key])return BT.data[key];var tries=liveUrls(sym,range,'1d');
  for(var i=0;i<tries.length;i++){try{var ac=new AbortController(),tm=setTimeout(function(){ac.abort();},12000);var r=await fetch(tries[i],{cache:'no-store',signal:ac.signal});clearTimeout(tm);if(!r.ok)continue;var j=await r.json();var res=j&&j.chart&&j.chart.result&&j.chart.result[0];if(!res||!res.timestamp)continue;var q=res.indicators&&res.indicators.quote&&res.indicators.quote[0];if(!q)continue;
      var d={t:[],o:[],h:[],l:[],c:[]};for(var k=0;k<res.timestamp.length;k++){if(q.open[k]>0&&q.high[k]>0&&q.low[k]>0&&q.close[k]>0){d.t.push(new Date(res.timestamp[k]*1000).toISOString().slice(0,10));d.o.push(q.open[k]);d.h.push(q.high[k]);d.l.push(q.low[k]);d.c.push(q.close[k]);}}
      if(d.c.length>=60){BT.data[key]=d;return d;}}catch(e){}}
  return null;}
function btSma(a,n){var out=[],s=0;for(var i=0;i<a.length;i++){s+=a[i];if(i>=n)s-=a[i-n];out.push(i>=n-1?s/n:null);}return out;}
function btWalk(D,j0,entry,P,exitSig){var N=D.c.length,sl=P.stop>0?entry*(1-P.stop/100):0,tp=P.take>0?entry*(1+P.take/100):0;
  for(var j=j0;j<N;j++){
    if(sl&&D.l[j]<=sl){return {d:j,px:(j>j0&&D.o[j]<sl)?D.o[j]:sl};}
    if(tp&&D.h[j]>=tp){return {d:j,px:(j>j0&&D.o[j]>tp)?D.o[j]:tp};}
    if(P.hold>0&&j-j0+1>=P.hold)return {d:j,px:D.c[j]};
    if(exitSig&&exitSig(j)){return j+1<N?{d:j+1,px:D.o[j+1]}:{d:j,px:D.c[j]};}}
  return {d:N-1,px:D.c[N-1]};}
function btRun(D,P){var N=D.c.length,s1=btSma(D.c,P.ma1),s2=btSma(D.c,P.ma2),s20=btSma(D.c,20),s60=btSma(D.c,60),out={ma:[],pb:[],vb:[]},i0=60;
  var push=function(arr,d0,e,x){arr.push({d0:d0,d1:x.d,e:e,x:x.px,r:x.px/e-1-P.cost/100});};
  // 1) 이동평균 추세
  for(var i=i0,pos=-1;i<N-1;i++){if(i<=pos)continue;
    if(s1[i]>s2[i]&&s1[i-1]<=s2[i-1]){var e=D.o[i+1],x=btWalk(D,i+1,e,P,function(j){return s1[j]<s2[j];});push(out.ma,i+1,e,x);pos=x.d;}}
  // 2) 눌림목 반등
  for(var i2=i0,pos2=-1;i2<N-1;i2++){if(i2<=pos2)continue;
    if(s20[i2]>s60[i2]&&D.c[i2]<D.c[i2-1]&&D.c[i2-1]<D.c[i2-2]){var e2=D.o[i2+1],x2=btWalk(D,i2+1,e2,P,function(j){return D.c[j]>D.h[j-1];});push(out.pb,i2+1,e2,x2);pos2=x2.d;}}
  // 3) 변동성 돌파 (당일 진입, 당일 종가 청산)
  for(var i3=Math.max(1,i0);i3<N;i3++){var rg=D.h[i3-1]-D.l[i3-1],tr=D.o[i3]+P.k*rg;
    if(rg>0&&D.h[i3]>=tr){out.vb.push({d0:i3,d1:i3,e:tr,x:D.c[i3],r:D.c[i3]/tr-1-P.cost/100});}}
  return out;}
function btStat(tr,D,mid){var n=tr.length,w=tr.filter(function(t){return t.r>0;}),l=tr.filter(function(t){return t.r<=0;}),eq=1,pk=1,mdd=0,eqs=[1],h1=1,h2=1,hold=0;
  tr.forEach(function(t){eq*=1+t.r;eqs.push(eq);if(eq>pk)pk=eq;var dd=eq/pk-1;if(dd<mdd)mdd=dd;if(t.d0<mid)h1*=1+t.r;else h2*=1+t.r;hold+=t.d1-t.d0+1;});
  var aw=w.length?w.reduce(function(a,t){return a+t.r;},0)/w.length:0,al=l.length?l.reduce(function(a,t){return a+t.r;},0)/l.length:0;
  return {n:n,win:n?w.length/n:0,aw:aw,al:al,pf:al<0?aw/Math.abs(al):null,tot:eq-1,mdd:mdd,h1:h1-1,h2:h2-1,hold:n?hold/n:0,eqs:eqs,tr:tr};}
function btEq(eqs){if(eqs.length<2)return '';var w=220,h=50,mn=Math.min.apply(null,eqs),mx=Math.max.apply(null,eqs),rg=(mx-mn)||1,pts=eqs.map(function(v,i){return (i/(eqs.length-1)*w).toFixed(1)+','+(h-3-(v-mn)/rg*(h-6)).toFixed(1);});
  return '<svg viewBox="0 0 '+w+' '+h+'" width="220" height="'+h+'"><polyline fill="none" stroke="'+(eqs[eqs.length-1]>=1?'var(--pos)':'var(--neg)')+'" stroke-width="1.6" points="'+pts.join(' ')+'"/></svg>';}
var BT_NAMES={ma:'이동평균 추세',pb:'눌림목 반등',vb:'변동성 돌파'};
function btPct(v,d){return v==null?'—':(v>=0?'+':'')+(v*100).toFixed(d==null?1:d)+'%';}
function vBt(){btInit();var c=BT.cfg,h='';
  var inp=function(k,w,lab){return '<label class="fld"><span>'+lab+'</span><input data-btc="'+k+'" value="'+esc(c[k])+'" style="width:'+w+'px"></label>';};
  h+='<div class="card"><h2>단타 규칙 백테스트 <span class="sub">후보 규칙 3가지를 과거 일봉 데이터로 돌려 비교합니다</span></h2><div class="row" style="gap:8px;flex-wrap:wrap;align-items:end">'
   +'<label class="fld"><span>종목명 또는 코드</span><input data-btc="sym" list="btNames" value="'+esc(c.sym)+'" placeholder="예: 삼성전자, 테슬라, 005930" style="width:170px"></label><datalist id="btNames">'+BT_DICT.map(function(d){return '<option value="'+esc(d[0])+'">';}).join('')+'</datalist>'+'<label class="fld"><span>기간</span><select data-btc="range">'+[['1y','1년'],['2y','2년'],['5y','5년']].map(function(o){return '<option value="'+o[0]+'"'+(c.range===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>'
   +inp('cost',70,'왕복 비용(%)')+inp('stop',60,'손절(%)')+inp('take',60,'익절(%, 0=없음)')+inp('hold',60,'최대 보유일')+inp('ma1',50,'단기 이평')+inp('ma2',50,'장기 이평')+inp('k',50,'돌파 계수 k')
   +'<button type="button" id="btRun"'+(BT.busy?' disabled':'')+'>'+(BT.busy?'계산 중…':'백테스트 실행')+'</button></div>'
   +'<p class="note">종목명(삼성전자, 테슬라), 6자리 국내 코드(005930), 미국 티커(TQQQ) 모두 입력할 수 있습니다. 목록에 없는 이름은 검색해서 후보를 보여 줍니다. 왕복 비용은 수수료·세금·슬리피지를 합친 값으로, 미국 ETF는 0.2~0.3%, 국내 주식은 매도세 때문에 0.3% 안팎부터 시작해 보세요.</p>'
   +(BT.msg?'<p class="note err">'+esc(BT.msg)+'</p>':'')+(BT.cands?'<div class="row" style="gap:6px;flex-wrap:wrap">'+BT.cands.map(function(d,i){return '<button type="button" data-btpick="'+i+'">'+esc(d[0])+' ('+esc(d[1])+')</button>';}).join('')+'</div>':'')+'</div>';
  var R=BT.res;
  if(R){h+='<div class="card"><h2>결과 <span class="sub">'+esc(R.name?R.name+' ':'')+esc(R.sym)+' · '+esc(R.from)+' ~ '+esc(R.to)+' ('+R.N+'거래일)</span></h2><div class="scroll"><table><thead><tr><th>규칙</th><th>거래 수</th><th>승률</th><th>평균 이익</th><th>평균 손실</th><th>손익비</th><th>누적 수익률</th><th>전반 / 후반</th><th>최대 낙폭</th><th>평균 보유일</th><th>자산 곡선</th></tr></thead><tbody>'
     +['ma','pb','vb'].map(function(k){var s=R.st[k];return '<tr><td><b>'+BT_NAMES[k]+'</b></td><td class="num">'+s.n+'</td><td class="num">'+(s.n?(s.win*100).toFixed(0)+'%':'—')+'</td><td class="num">'+btPct(s.aw,2)+'</td><td class="num">'+btPct(s.al,2)+'</td><td class="num">'+(s.pf==null?'—':s.pf.toFixed(2))+'</td><td class="num"><b>'+btPct(s.tot)+'</b></td><td class="num">'+btPct(s.h1,0)+' / '+btPct(s.h2,0)+'</td><td class="num">'+btPct(s.mdd)+'</td><td class="num">'+(s.n?s.hold.toFixed(1):'—')+'</td><td>'+btEq(s.eqs)+'</td></tr>';}).join('')
     +'<tr><td><b>그냥 보유</b></td><td colspan="5" class="sub">비교 기준 (사서 계속 들고 있을 때)</td><td class="num"><b>'+btPct(R.bh)+'</b></td><td></td><td class="num">'+btPct(R.bhMdd)+'</td><td></td><td></td></tr></tbody></table></div>'
     +'<p class="note">'+['ma','pb','vb'].map(function(k){var s=R.st[k];return s.n<20?BT_NAMES[k]+'은(는) 거래가 '+s.n+'건뿐이라 결과를 믿기 어렵습니다.':'';}).filter(Boolean).join(' ')+'</p></div>';
    h+='<div class="card"><h2>최근 거래 내역</h2>'+['ma','pb','vb'].map(function(k){var tr=R.st[k].tr.slice(-8).reverse();return '<details><summary>'+BT_NAMES[k]+' (최근 '+tr.length+'건)</summary><div class="scroll"><table><thead><tr><th>진입일</th><th>청산일</th><th>진입가</th><th>청산가</th><th>수익률(비용 반영)</th></tr></thead><tbody>'
      +tr.map(function(t){return '<tr><td>'+esc(R.t[t.d0])+'</td><td>'+esc(R.t[t.d1])+'</td><td class="num">'+t.e.toFixed(2)+'</td><td class="num">'+t.x.toFixed(2)+'</td><td class="num '+(t.r>=0?'pos':'neg')+'">'+btPct(t.r,2)+'</td></tr>';}).join('')+'</tbody></table></div></details>';}).join('')+'</div>';}
  h+='<div class="card"><p class="note"><b>이 결과를 읽을 때 꼭 알아 둘 점</b><br>· <b>일봉 기준</b>입니다. 분봉으로 하루에 여러 번 사고파는 단타와는 다릅니다. 이 표는 "이 규칙의 방향이 과거에 돈이 됐는가"를 거르는 1차 체로만 쓰세요. 분 단위 검증은 증권사 시세를 받아 따로 해야 합니다.<br>· 체결 가정: 이동평균·눌림목은 신호 다음 날 시가, 손절·익절은 가격에 닿으면 그 가격(갭이면 시가), 변동성 돌파는 돌파가에 체결되고 그날 종가에 청산합니다. 실제로는 이보다 불리하게 체결될 수 있습니다.<br>· <b>전반/후반</b> 수익률은 기간을 반으로 나눈 결과입니다. 한쪽만 좋으면 우연이거나 시장 상황에 기댄 규칙일 가능성이 큽니다. 두 구간 모두 좋은 규칙만 후보로 보세요.<br>· 숫자를 바꿔 가며 가장 좋은 값을 찾으면 과거에만 맞는 규칙(과최적화)이 되기 쉽습니다. 과거 성과는 미래를 보장하지 않습니다.<br>· 이 도구는 투자 권유가 아니라 규칙을 검증하는 용도입니다.</p></div>';
  return h;}
function bindBt(){btInit();var $g=function(i){return document.getElementById(i);};
  Array.prototype.forEach.call(document.querySelectorAll('[data-btc]'),function(e){e.onchange=function(){var k=e.getAttribute('data-btc'),v=e.value;if(k==='sym')v=String(v).trim();else if(k==='range'){}else{v=parseFloat(v);if(!(v>=0))v=BT.cfg[k];}BT.cfg[k]=v;S.btCfg=Object.assign({},BT.cfg);save();};});
  var b=$g('btRun');if(b)b.onclick=function(){btGo();};
  Array.prototype.forEach.call(document.querySelectorAll('[data-btpick]'),function(e){e.onclick=function(){var d=BT.cands[+e.getAttribute('data-btpick')];BT.cfg.sym=d[1];BT.names=BT.names||{};BT.names[d[1]]=d[0];S.btCfg=Object.assign({},BT.cfg);save();btGo();};});
  var inp=document.querySelector('[data-btc="sym"]');if(inp)inp.onkeydown=function(ev){if(ev.key==='Enter'){BT.cfg.sym=inp.value.trim();btGo();}};}
var LIVE={busy:false,t:0,ok:0,fail:[],fails:0,fx:0,total:0};
function liveSyms(){var m={};(S.watch||[]).forEach(function(w){if(/^[A-Z][A-Z.\-]{0,5}$/.test(w))m[w]=w;});S.trades.forEach(function(t){var tk=String(t.tk).toUpperCase();if(t.mkt==='US'&&/^[A-Z][A-Z.\-]{0,5}$/.test(tk))m[tk]=tk;else if(t.mkt==='CR'&&/^[A-Z]{2,6}$/.test(tk))m[tk]=tk+'-KRW';});return m;}
async function liveOne(sym){
  var tries=liveUrls(sym,'5d','1d');
  for(var i=0;i<tries.length;i++){try{var r=await fetch(tries[i],{cache:'no-store'});if(!r.ok)continue;var j=await r.json();var m=j&&j.chart&&j.chart.result&&j.chart.result[0]&&j.chart.result[0].meta;if(m&&m.regularMarketPrice>0)return m.regularMarketPrice;}catch(e){}}
  return 0;}
var MKT={};
var MK=[
 {n:'삼성전자',s:'005930.KS',c:'005930',big:1,u:'원',hl:['SMSN','SAMSUNG'],krw:1},
 {n:'SK하이닉스',s:'000660.KS',c:'000660',big:1,u:'원',hl:['SKHX','SKHYNIX'],krw:1},
 {n:'현대차',s:'005380.KS',c:'005380',big:1,u:'원',hl:['HYUNDAI','HYUNDAIMOTOR'],krw:1},
 {n:'나스닥100 선물',s:'NQ=F',c:'선물',big:1,u:'',hl:['XYZ100']},
 {n:'비트코인',s:'BTC-KRW',c:'BTC',big:1,u:'원',int:1,coin:'BTC'},
 {n:'코스피200 (선물)',s:'KR200',u:'',hl:['KR200']},{n:'원/달러',s:'KRW=X',u:'원',fxItem:1},{n:'S&P500',s:'^GSPC',u:'',hl:['SP500']}];
async function hlPost(body){try{var ac=new AbortController(),tm=setTimeout(function(){ac.abort();},8000);var r=await fetch('https://api.hyperliquid.xyz/info',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ac.signal});clearTimeout(tm);return r.ok?await r.json():null;}catch(e){return null;}}
async function hlItem(coin,mid,mul){
  var now=Date.now(),cs=await hlPost({type:'candleSnapshot',req:{coin:coin,interval:'15m',startTime:now-86400000,endTime:now}});
  var arr=(cs&&cs.length)?cs:[],c=arr.map(function(x){return parseFloat(x.c);}).filter(function(x){return x>0;}),p=parseFloat(mid)>0?parseFloat(mid):(c.length?c[c.length-1]:0);
  if(!(p>0))return null;var o=arr.length?parseFloat(arr[0].o):0;
  return {p:p*mul,usd:p,prev:(o>0?o:p)*mul,c:c.map(function(x){return x*mul;}),t:now,src:'HL'};}
async function jget(u,ms){try{var ac=new AbortController(),tm=setTimeout(function(){ac.abort();},ms||6000);var r=await fetch(u,{cache:'no-store',signal:ac.signal});clearTimeout(tm);return r.ok?await r.json():null;}catch(e){return null;}}
var CG={BTC:'bitcoin',ETH:'ethereum',XRP:'ripple',SOL:'solana',DOGE:'dogecoin',ADA:'cardano'};
async function coinFetch(tk){
  var j=await jget('https://api.upbit.com/v1/ticker?markets=KRW-'+tk);
  if(j&&j[0]&&j[0].trade_price>0){var t=j[0],cs=await jget('https://api.upbit.com/v1/candles/minutes/15?market=KRW-'+tk+'&count=96');
    var c=(cs||[]).map(function(x){return x.trade_price;}).reverse();return {p:t.trade_price,prev:t.prev_closing_price>0?t.prev_closing_price:t.trade_price,c:c,t:Date.now(),src:'업비트'};}
  j=await jget('https://api.bithumb.com/public/ticker/'+tk+'_KRW');
  if(j&&j.data&&+j.data.closing_price>0){return {p:+j.data.closing_price,prev:+j.data.prev_closing_price>0?+j.data.prev_closing_price:+j.data.closing_price,c:[],t:Date.now(),src:'빗썸'};}
  if(CG[tk]){j=await jget('https://api.coingecko.com/api/v3/simple/price?ids='+CG[tk]+'&vs_currencies=krw&include_24hr_change=true');var o=j&&j[CG[tk]];
    if(o&&o.krw>0){var ch=(o.krw_24h_change||0)/100;return {p:o.krw,prev:o.krw/(1+ch),c:[],t:Date.now(),src:'코인게코'};}}
  var mids=await hlPost({type:'allMids'});
  if(mids&&parseFloat(mids[tk])>0){var d=await hlItem(tk,mids[tk],num(S.set.fx)||1350);if(d){d.src='HL';return d;}}
  return null;}
async function fxFetch(){
  var urls=['https://open.er-api.com/v6/latest/USD','https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'];
  for(var i=0;i<urls.length;i++){try{var r=await fetch(urls[i],{cache:'no-store'});if(!r.ok)continue;var j=await r.json();var v=j&&((j.rates&&j.rates.KRW)||(j.usd&&j.usd.krw));if(v>500&&v<3000)return +v;}catch(e){}}return 0;}
function liveUrls(sym,range,interval){
  var u='https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(sym)+'?interval='+interval+'&range='+range,out=[];
  var b=S.set.api?String(S.set.api).replace(/\/+$/,''):((typeof location!=='undefined'&&(window.SERVER_MODE||/pages\.dev$/.test(location.hostname||'')))?'':null);
  if(b!==null)out.push(b+'/api/chart?s='+encodeURIComponent(sym)+'&range='+range+'&interval='+interval);
  out.push(u,'https://api.allorigins.win/raw?url='+encodeURIComponent(u),'https://corsproxy.io/?'+encodeURIComponent(u));return out;}
async function liveFull(sym){
  var tries=liveUrls(sym,'1d','5m');
  for(var i=0;i<tries.length;i++){try{var ac=new AbortController(),tm=setTimeout(function(){ac.abort();},4000);var r=await fetch(tries[i],{cache:'no-store',signal:ac.signal});clearTimeout(tm);if(!r.ok)continue;var j=await r.json();var res=j&&j.chart&&j.chart.result&&j.chart.result[0];if(!res||!res.meta)continue;var m=res.meta,p=m.regularMarketPrice;if(!(p>0))continue;
    var cl2=((res.indicators&&res.indicators.quote&&res.indicators.quote[0]&&res.indicators.quote[0].close)||[]).filter(function(x){return x>0;});
    var prev=m.chartPreviousClose>0?m.chartPreviousClose:(m.previousClose>0?m.previousClose:0);
    return {p:p,prev:prev,c:cl2,t:Date.now()};}catch(e){}}
  return null;}
function spark(c,up,w,h){if(!c||c.length<2)return '<svg viewBox="0 0 '+w+' '+h+'" width="100%" height="'+h+'"></svg>';
  var mn=Math.min.apply(null,c),mx=Math.max.apply(null,c),rg=(mx-mn)||1,st=c.length>120?Math.ceil(c.length/120):1,pts=[];
  for(var i=0;i<c.length;i+=st)pts.push((i/(c.length-1)*w).toFixed(1)+','+(h-3-(c[i]-mn)/rg*(h-6)).toFixed(1));
  pts.push(w+','+(h-3-(c[c.length-1]-mn)/rg*(h-6)).toFixed(1));
  return '<svg viewBox="0 0 '+w+' '+h+'" width="100%" height="'+h+'" preserveAspectRatio="none"><polyline fill="none" stroke="'+(up?'var(--pos)':'var(--neg)')+'" stroke-width="1.8" stroke-linejoin="round" points="'+pts.join(' ')+'"/></svg>';}
function mkTile(name,code,d,fmt,big,sub){
  if(!d)return '<div class="mt'+(big?' big':'')+'" data-mkn="'+esc(name)+'" style="cursor:pointer"><div class="mn">'+esc(name)+(code?' <span class="mc">'+esc(code)+'</span>':'')+'</div><div class="mp num">—</div><div class="mch num">연결 대기</div></div>';
  var ch=d.prev>0?d.p/d.prev-1:0,up=ch>=0;
  return '<div class="mt'+(big?' big':'')+'" data-mkn="'+esc(name)+'" style="cursor:pointer"><div class="mn">'+esc(name)+(code?' <span class="mc">'+esc(code)+'</span>':'')+'</div><div class="mp num">'+fmt(d.p)+'</div><div class="mch num '+cl(ch)+'">'+(d.prev>0?(up?'▲ ':'▼ ')+Math.abs(ch*100).toFixed(2)+'%':'—')+(sub?' <span class="mc">'+sub+'</span>':'')+'</div><div class="msp">'+spark(d.c,up,200,big?64:44)+'</div></div>';}
function vMktTiles(){
  var fw=function(x){return Math.round(x).toLocaleString('ko-KR')+'원';},fi=function(x){return x.toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2});},fu=function(x){return '$'+x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});};
  var h='<div class="card"><h2>시장 현황 <span class="sub">'+(LIVE.t?new Date(LIVE.t).toLocaleTimeString('ko-KR')+' 기준 · 1분마다 갱신'+diagTxt():'연결 대기')+'</span></h2><div class="mk big">';
  MK.filter(function(x){return x.big;}).forEach(function(x){h+=mkTile(x.n,x.c,MKT[x.s],x.u==='원'?fw:fi,true,MKT[x.s]&&MKT[x.s].src==='HL'?(x.krw?'$'+fi(MKT[x.s].usd)+' · ':'')+'24h 선물':(x.coin&&MKT[x.s]?(MKT[x.s].src||''):''));});
  if(LIVE.t&&MK.filter(function(x){return !x.fxItem&&MKT[x.s]&&MKT[x.s].prev>0;}).length<MK.length-1)h+='<p class="note" style="margin:8px 0"><b>일부 시세는 야후 연결이 필요한데 막혀 있습니다.</b> 설정 탭의 시세 서버 주소에 Cloudflare Pages 주소를 넣으면 해결됩니다. 방법은 저장소의 README를 보세요.</p>';
  h+='</div><div class="mk">';
  MK.filter(function(x){return !x.big;}).forEach(function(x){h+=mkTile(x.n,'',MKT[x.s],x.int?fw:(x.u==='원'?function(v){return fi(v)+'원';}:fi),false,MKT[x.s]?(MKT[x.s].src==='HL'?'24h 선물':(MKT[x.s].src||'')):'');});
  h+='</div>';
  var mine=Object.keys(liveSyms()).filter(function(k){return MKT[k]&&/^[A-Z.\-]+$/.test(k)&&!/-KRW$/.test(k);});
  S.trades.forEach(function(t){});
  var held={};try{var a=S.acct;S.acct='전체';calc().H.forEach(function(x){if(x.mkt==='US')held[x.tk]=1;});S.acct=a;}catch(e){}
  mine=mine.filter(function(k){return held[k];});
  if(mine.length){h+='<h2 style="margin:14px 0 8px">내 종목</h2><div class="mk">';mine.forEach(function(k){h+=mkTile(k,'미국',MKT[k],fu,false);});h+='</div>';}
  var W=S.watch||[];if(W.length){h+='<h2 style="margin:14px 0 8px">관심 종목</h2><div class="mk">';W.forEach(function(k){h+=mkTile(k,/^\d{6}$/.test(k)?'국내':'미국',MKT[k],/^\d{6}$/.test(k)?fw:fu,false);});h+='</div>';}
  return h+'<p class="note">야후 파이낸스 기준이며 정규장 마지막 가격입니다. 지수와 선물은 지연될 수 있습니다. 빨간색은 상승, 파란색은 하락입니다.</p></div>';}

function vMkt(){
  var tb=S.set.mkView==='table';
  var h='<div class="row" style="gap:6px;margin:0 0 8px;justify-content:flex-end"><button type="button" class="'+(tb?'ghost':'')+'" data-mkv="tile">카드로 보기</button><button type="button" class="'+(tb?'':'ghost')+'" data-mkv="table">표로 보기</button></div><div class="row" style="gap:6px;margin:0 0 8px;flex-wrap:wrap"><input id="wAdd" placeholder="종목코드 추가 (예: TSLA, 005930)" style="width:230px" aria-label="종목코드"><button type="button" id="wBtn">추가</button>'+(S.watch||[]).map(function(k){return '<span class="pill">'+esc(k)+' <a href="#" data-wdel="'+esc(k)+'" style="text-decoration:none">×</a></span>';}).join('')+'</div>';
  return h+(tb?vMktTable():vMktTiles());}
function vMktTable(){
  var fw=function(x){return Math.round(x).toLocaleString('ko-KR');},fi=function(x){return x.toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2});};
  var row=function(n,sub,d,f,pre){if(!d)return '<tr data-mkn="'+esc(n)+'" style="cursor:pointer"><td class="l">'+esc(n)+'</td><td class="num">—</td><td class="num">연결 대기</td><td class="l sub"></td></tr>';
    var ch=d.prev>0?d.p/d.prev-1:null;
    return '<tr data-mkn="'+esc(n)+'" style="cursor:pointer"><td class="l">'+esc(n)+(sub?' <span class="sub">'+esc(sub)+'</span>':'')+'</td><td class="num">'+(pre||'')+f(d.p)+'</td><td class="num '+cl(ch)+'">'+(ch===null?'—':spc(ch))+'</td><td class="l sub">'+(d.src==='HL'?'24h 선물':(d.src||''))+'</td></tr>';};
  var h='<div class="card"><h2>시장 현황 <span class="sub">'+(LIVE.t?new Date(LIVE.t).toLocaleTimeString('ko-KR')+' 기준 · 1분마다 갱신'+diagTxt():'연결 대기')+'</span></h2><div class="scroll"><table><thead><tr><th>지표</th><th>현재가</th><th>일간%</th><th class="l">출처</th></tr></thead><tbody>';
  MK.forEach(function(x){var d=MKT[x.s];h+=row(x.n,x.c&&x.c!=='선물'?x.c:'',d,x.u==='원'?(x.krw||x.int||x.fxItem?fw:fi):fi,x.u==='원'?'₩ ':'');});
  var held={};try{var a=S.acct;S.acct='전체';calc().H.forEach(function(x){if(x.mkt==='US'&&x.qty>=0.01)held[x.tk]=1;});S.acct=a;}catch(e){}
  var mine=Object.keys(held).filter(function(k){return MKT[k];});
  if(mine.length){h+='<tr><td class="l" colspan="4"><b>내 보유 종목</b></td></tr>';mine.forEach(function(k){h+=row(k,'미국',MKT[k],fi,'$ ');});}
  var W=S.watch||[];if(W.length){h+='<tr><td class="l" colspan="4"><b>관심 종목</b></td></tr>';W.forEach(function(k){h+=row(k,'관심',MKT[k],fi,/^\d{6}$/.test(k)?'₩ ':'$ ');});}
  return h+'</tbody></table></div><p class="note">거래량은 연결된 시세 출처에서 제공하지 않아 표시하지 않습니다. 선물 표시는 24시간 선물가입니다.</p></div>';}

/* ---------- 종목 상세(차트) ---------- */
var TVMAP={'005930.KS':'KRX:005930','000660.KS':'KRX:000660','005380.KS':'KRX:005380','NQ=F':'CME_MINI:NQ1!','KR200':'KRX:KOSPI200','KRW=X':'FX_IDC:USDKRW','^GSPC':'SP:SPX','BTC-KRW':'UPBIT:BTCKRW'};
function mkResolve(name){var x=MK.filter(function(m){return m.n===name;})[0];
  if(x)return {name:name,key:x.s,tv:TVMAP[x.s]||x.s,krw:x.u==='원'};
  if(/^\d{6}$/.test(name))return {name:name,key:name,tv:'KRX:'+name,krw:true};
  return {name:name,key:name,tv:name,krw:false};}
function openMk(name){
  var r=mkResolve(name);if(!document.body)return;
  var old=document.getElementById('mkPanel');if(old&&old.parentNode)old.parentNode.removeChild(old);
  var p=document.createElement('div');p.id='mkPanel';
  p.setAttribute('style','position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:50;display:flex;align-items:center;justify-content:center;padding:10px');
  var url='https://s.tradingview.com/widgetembed/?symbol='+encodeURIComponent(r.tv)+'&interval=D&theme=dark&style=1&locale=kr&timezone=Asia%2FSeoul&hidesidetoolbar=1&withdateranges=1';
  p.innerHTML='<div style="background:var(--surface);color:var(--ink);border-radius:10px;max-width:760px;width:100%;max-height:94vh;overflow:auto;padding:14px 16px"><div style="display:flex;justify-content:space-between;align-items:flex-start"><div><b style="font-size:18px">'+esc(r.name)+'</b> <span class="sub">'+esc(r.tv)+'</span><div id="mkPx" class="num" style="font-size:28px;font-weight:700;margin-top:4px"></div><div id="mkCh" class="num"></div></div><button type="button" id="mkClose" class="ghost">닫기</button></div><iframe src="'+url+'" style="width:100%;height:420px;border:0;margin-top:10px" title="차트"></iframe><p class="note">차트는 TradingView 제공이며 지연될 수 있습니다. 위 현재가는 이 장부의 시세 연동 값입니다.</p></div>';
  document.body.appendChild(p);
  var close=function(){if(p.parentNode)p.parentNode.removeChild(p);};
  document.getElementById('mkClose').onclick=close;p.onclick=function(e){if(e.target===p)close();};
  p.setAttribute('data-key',r.key);p.setAttribute('data-krw',r.krw?'1':'');mkPanelUpd();}
function mkPanelUpd(){var p=document.getElementById('mkPanel');if(!p||!p.getAttribute)return;var d=MKT[p.getAttribute('data-key')],a=document.getElementById('mkPx'),b=document.getElementById('mkCh');if(!a||!b)return;
  if(!d){a.textContent='시세 연결 대기';b.textContent='';return;}
  var krw=p.getAttribute('data-krw'),ch=d.prev>0?d.p/d.prev-1:null;
  a.textContent=(krw?'₩ ':'')+d.p.toLocaleString('ko-KR',{maximumFractionDigits:krw?0:2,minimumFractionDigits:krw?0:2});b.className='num '+cl(ch);b.textContent=ch===null?'':spc(ch);}
function liveNote(){var an=document.getElementById('autoNote');if(!an)return;
  if(S.set.live===false){an.innerHTML='실시간 시세 꺼짐 · 현재가는 직접 입력한 값입니다 <button id="liveBtn" type="button" class="ghost">시세 새로고침</button>';}
  else if(LIVE.busy){an.textContent='시세 불러오는 중…';return;}
  else if(LIVE.t&&LIVE.ok>0){an.innerHTML='시세 '+new Date(LIVE.t).toLocaleTimeString('ko-KR')+' 기준 ('+LIVE.ok+'/'+LIVE.total+'개'+(LIVE.fail.length?' · 실패 '+LIVE.fail.join(', '):'')+(LIVE.fx?' · 환율 '+Math.round(LIVE.fx)+'원':'')+')'+diagTxt()+' <button id="liveBtn" type="button" class="ghost">새로고침</button>';}
  else if(LIVE.t){an.innerHTML='시세 일부 연결 실패 · 직접 입력한 현재가를 씁니다'+diagTxt()+' <button id="liveBtn" type="button" class="ghost">다시 시도</button>';}
  else{an.innerHTML='현재가는 직접 입력한 값입니다 <button id="liveBtn" type="button" class="ghost">시세 새로고침</button>';}
  var b=document.getElementById('liveBtn');if(b)b.onclick=function(){liveRefresh();};}
function diagTxt(){var d=LIVE.d;if(!d)return '';return ' · 하이퍼리퀴드 '+(d.hl?'✓':'✗')+' · 환율 '+(d.fx?'✓':'✗')+' · 야후 '+(d.y?'✓':'✗');}
async function liveRefresh(){
  if(LIVE.busy)return;LIVE.busy=true;liveNote();
  var syms=liveSyms(),ks=Object.keys(syms),ok=0,fail=[],fx=0;
  var paint=function(){LIVE.t=Date.now();save();var a=document.activeElement,typing=a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);if(!typing)render();else liveNote();};
  try{
    var r1=await Promise.all([fxFetch(),hlPost({type:'allMids',dex:'xyz'})]);
    fx=r1[0];var HLM=r1[1];LIVE.d={fx:fx>0,hl:!!HLM,y:false};
    if(fx>500&&fx<3000)S.set.fx=Math.round(fx*100)/100;
    var fxu=num(S.set.fx)||1350;
    var pick=function(c){if(!HLM)return null;for(var i=0;i<c.length;i++){if(HLM['xyz:'+c[i]]!==undefined)return 'xyz:'+c[i];}return null;};
    var rest=[],hj=[];
    MK.forEach(function(x){
      if(x.fxItem){MKT[x.s]={p:fxu,prev:0,c:[],t:Date.now()};rest.push(x);return;}
      if(x.coin){hj.push(coinFetch(x.coin).then(function(d){if(d){MKT[x.s]=d;if(S.prices[x.coin]!==undefined||liveSyms()[x.coin])S.prices[x.coin]=d.p;}}));return;}
      var coin=x.hl?pick(x.hl):null;
      if(!coin){rest.push(x);return;}
      hj.push(hlItem(coin,HLM[coin],x.krw?fxu:1).then(function(d){if(d)MKT[x.s]=d;else rest.push(x);}));});
    var held={};
    ks.forEach(function(k){var sy=syms[k],coin=(HLM&&sy===k)?pick([k]):null;if(coin)held[k]=coin;});
    await Promise.all(hj);
    LIVE.ok=0;LIVE.fail=[];LIVE.total=ks.length;LIVE.fx=fx>0?fx:0;
    paint();
    var yoff=LIVE.yb&&(Date.now()-LIVE.yb)<600000,yon=false;
    if(!yoff){var pr=await liveFull('KRW=X');if(pr){yon=true;LIVE.d.y=true;MKT['KRW=X']=pr;if(pr.p>500&&pr.p<3000){fxu=pr.p;S.set.fx=Math.round(pr.p*100)/100;fx=pr.p;LIVE.fx=fx;}}else LIVE.yb=Date.now();}
    var jobs=[];
    if(yon)rest.forEach(function(x){if(x.fxItem||x.coin)return;jobs.push(liveFull(x.s).then(function(y){if(y)MKT[x.s]=y;}));});
    ks.forEach(function(k){var sy=syms[k];
      var tryHl=function(){return held[k]?hlItem(held[k],HLM[held[k]],1):Promise.resolve(null);};
      var isC=/-KRW$/.test(sy);
      var p=isC?coinFetch(k):(yon?liveFull(sy).then(function(d){return d||tryHl();}):tryHl());
      jobs.push(p.then(function(d){if(d){MKT[sy]=d;S.prices[k]=d.p;ok++;}else fail.push(k);}));});
    await Promise.all(jobs);
    LIVE.ok=ok;LIVE.fail=fail;
    var mkOk=MK.filter(function(x){return !x.fxItem&&MKT[x.s]&&MKT[x.s].prev>0;}).length;
    LIVE.fails=(ok+mkOk)>0?0:LIVE.fails+1;
  }catch(e){LIVE.fails++;}
  LIVE.busy=false;paint();alertCheck();}
function liveLoop(){setInterval(function(){if(S.set.live===false||LIVE.fails>=3||(document.visibilityState==='hidden'&&!alertsOn()))return;var a=document.activeElement;if(a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;liveRefresh();},60000);}
function setStatus(t,e){var s=document.getElementById('status');s.textContent=t;s.className='sub'+(e?' err':'');}
function save(){try{localStorage.setItem('stk_v1',JSON.stringify(S));}catch(e){}clearTimeout(timer);setStatus('저장 중');timer=setTimeout(persist,700);}
async function persist(){if(!remote){setStatus('이 브라우저에만 저장됨');return;}
  try{await remote.set({json:JSON.stringify(S)});setStatus('저장됨 '+new Date().toLocaleTimeString('ko-KR'));}catch(e){setStatus('서버 저장 실패. 이 브라우저에는 저장됨',true);}}
async function load(){
  var local=null;try{local=norm(JSON.parse(localStorage.getItem('stk_v1')));}catch(e){}
  var got=null;
  try{var db=await claude.use('db'),user=await claude.use('user');
    if(db&&user){var id=await user.id();remote=db.collection('data/users/'+id).doc('stock_ledger');
      try{var pr=db.doc('market/prices');var apply=function(sn){var ex2=sn&&(typeof sn.exists==='function'?sn.exists():sn.exists);var d2=sn&&(typeof sn.data==='function'?sn.data():sn);if(ex2!==false&&d2&&d2.prices){AUTO=d2;if(S&&S.set.auto===true&&num(d2.fx)>0)S.set.fx=num(d2.fx);if(S)render();}};apply(await pr.get());if(typeof pr.onSnapshot==='function')pr.onSnapshot(apply);}catch(e2){}
      var snap=await remote.get();var ex=snap&&(typeof snap.exists==='function'?snap.exists():snap.exists);
      var d=snap&&(typeof snap.data==='function'?snap.data():snap);
      if(ex!==false&&d&&d.json)got=norm(JSON.parse(d.json));}}catch(e){remote=null;}
  if(got||local){S=got||local;}
  if(AUTO&&S.set.auto===true&&num(AUTO.fx)>0)S.set.fx=num(AUTO.fx);
  render();
  setStatus(remote?(got?'저장된 데이터를 불러옴':'토스 화면 기준 값 표시 중. 수정하면 저장됩니다'):'이 브라우저에만 저장됨');
}

var PAPER={d:null,h:null,snap:null,q:null,tr:[],err:'',at:0,sel:'',rank:'up',n:60,timer:null};
var PAPER_URL='https://raw.githubusercontent.com/kidesh10-droid/stock-status/main/';
var PAPER_Q='https://raw.githubusercontent.com/kidesh10-droid/stock/main/bot/queue/us_orders.json';
function pFmt(x){x=+x;return x>=1000?x.toLocaleString('en-US',{maximumFractionDigits:0}):x>=100?x.toFixed(2):x.toFixed(x<10?3:2).replace(/0$/,'');}
function pVol(v){v=+v;return v>=1e6?(v/1e6).toFixed(2)+'M':v>=1e3?(v/1e3).toFixed(0)+'K':String(v);}
function pCls(x){return x>0?'hu':x<0?'hd':'';}
function pPct(x){return (x>0?'+':'')+(+x).toFixed(2)+'%';}
function pChart(s,n){
  var B=(s.bars||[]).slice(-Math.max(n+20,n)),all=B,bars=B.slice(-n);
  if(bars.length<3)return '<div class="hmute" style="padding:40px 0;text-align:center">일봉 데이터가 아직 없습니다. 서버에서 python us_scan.py 를 실행하면 차트가 나옵니다.</div>';
  var W=860,PH=300,VH=70,G=14,H=PH+G+VH+22,hi=-1e18,lo=1e18,vm=0,i;
  bars.forEach(function(b){hi=Math.max(hi,b[2]);lo=Math.min(lo,b[3]);vm=Math.max(vm,b[5]);});
  var pad=(hi-lo)*0.06||1;hi+=pad;lo-=pad;
  var st=W/bars.length,cw=Math.max(2,st*0.62),X=function(k){return k*st+st/2;},Y=function(p){return 8+(hi-p)/(hi-lo)*(PH-16);};
  var g='';
  for(i=0;i<=4;i++){var pv=lo+(hi-lo)*i/4,yy=Y(pv);g+='<line x1="0" x2="'+W+'" y1="'+yy.toFixed(1)+'" y2="'+yy.toFixed(1)+'" style="stroke:var(--line)" stroke-width="1"/><text x="'+(W-4)+'" y="'+(yy-3).toFixed(1)+'" text-anchor="end" style="fill:var(--muted)" font-size="11">'+pFmt(pv)+'</text>';}
  bars.forEach(function(b,k){
    var up=b[4]>=b[1],c=up?'#f04452':'#3182f6',x=X(k),yo=Y(b[1]),yc=Y(b[4]),yh=Y(b[2]),yl=Y(b[3]);
    g+='<line x1="'+x.toFixed(1)+'" x2="'+x.toFixed(1)+'" y1="'+yh.toFixed(1)+'" y2="'+yl.toFixed(1)+'" stroke="'+c+'"/>';
    g+='<rect x="'+(x-cw/2).toFixed(1)+'" y="'+Math.min(yo,yc).toFixed(1)+'" width="'+cw.toFixed(1)+'" height="'+Math.max(1,Math.abs(yo-yc)).toFixed(1)+'" fill="'+c+'"/>';
    var vh=vm?b[5]/vm*VH:0;
    g+='<rect x="'+(x-cw/2).toFixed(1)+'" y="'+(PH+G+VH-vh).toFixed(1)+'" width="'+cw.toFixed(1)+'" height="'+vh.toFixed(1)+'" fill="'+c+'" opacity=".55"/>';
  });
  [[5,'#f5c451'],[20,'#c58bff']].forEach(function(m){
    var pts=[],off=all.length-bars.length;
    bars.forEach(function(b,k){var e=off+k;if(e>=m[0]-1){var t=0,q;for(q=e-m[0]+1;q<=e;q++)t+=all[q][4];pts.push(X(k).toFixed(1)+','+Y(t/m[0]).toFixed(1));}});
    if(pts.length>1)g+='<polyline fill="none" stroke="'+m[1]+'" stroke-width="1.4" points="'+pts.join(' ')+'"/>';
  });
  var d0=bars[0][0]||'',d1=bars[bars.length-1][0]||'';
  g+='<text x="2" y="'+(H-4)+'" style="fill:var(--muted)" font-size="11">'+d0+'</text><text x="'+(W-2)+'" y="'+(H-4)+'" text-anchor="end" style="fill:var(--muted)" font-size="11">'+d1+'</text>';
  return '<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;height:auto;display:block">'+g+'</svg>';
}
function vPaper(){
  var d=PAPER.d,sn=PAPER.snap,stocks=(sn&&sn.stocks||[]).filter(function(s){return s.last>0&&(s.atr10>0);});
  var h='<div class="hts">';
  h+='<div class="hbar"><div><b style="font-size:16px">모의 거래</b> <span class="hmute">가상 자금 · 실제 투자 아님 · 약 1~5분 간격 갱신</span></div><div><span class="hmute" id="pStamp">'+(d?'계좌 '+esc(d.updated):'')+(sn?' · 시세 '+esc(sn.updated):'')+'</span> <button type="button" id="paperRef" class="hbtn">새로고침</button></div></div>';
  if(PAPER.err&&!d&&!sn)return h+'<div class="hp">불러오지 못했습니다: '+esc(PAPER.err)+'</div></div>';
  if(!d&&!sn)return h+'<div class="hp">불러오는 중…</div></div>';
  if(d){
    var usv=(d.us||[]).reduce(function(t,x){return t+x.price*x.qty;},0),usp=(d.us||[]).reduce(function(t,x){return t+x.pnl;},0);
    h+='<div class="hsum"><div><span>국내 총평가</span><b class="num">'+won(d.total)+'원</b></div><div><span>국내 예수금</span><b class="num">'+won(d.cash)+'원</b></div><div><span>국내 평가손익</span><b class="num '+pCls(d.pnl)+'">'+(d.pnl>0?'+':'')+won(d.pnl)+'원</b></div><div><span>미국 보유평가</span><b class="num">$'+usv.toFixed(2)+'</b></div><div><span>미국 평가손익</span><b class="num '+pCls(usp)+'">'+(usp>0?'+':usp<0?'-':'')+'$'+Math.abs(usp).toFixed(2)+'</b></div></div>';
  }
  if(!PAPER.sel&&stocks.length){var t=stocks.slice().sort(function(a,b){return b.atr10-a.atr10;})[0];PAPER.sel=t.sym;}
  var sel=stocks.filter(function(s){return s.sym===PAPER.sel;})[0];
  var rk={up:['상승률',function(a,b){return b.d1-a.d1;}],dn:['하락률',function(a,b){return a.d1-b.d1;}],vol:['거래대금',function(a,b){var f=function(x){return x.bars&&x.bars.length?x.bars[x.bars.length-1][5]*x.last:0;};return f(b)-f(a);}],atr:['변동성',function(a,b){return b.atr10-a.atr10;}]};
  var list=stocks.sort(rk[PAPER.rank][1]).slice(0,14);
  h+='<div class="hgrid">';
  h+='<div class="hp"><div class="htabs">'+Object.keys(rk).map(function(k){return '<button type="button" data-rank="'+k+'" class="'+(PAPER.rank===k?'on':'')+'">'+rk[k][0]+'</button>';}).join('')+'</div>';
  h+='<div class="hlist">'+(list.length?list.map(function(s){var lv=s.bars&&s.bars.length?s.bars[s.bars.length-1]:null;var r2=PAPER.rank==='atr'?'변동 '+s.atr10.toFixed(1)+'%':(lv?(PAPER.rank==='vol'?'$'+pVol(lv[5]*s.last):pVol(lv[5])):'—');return '<div class="hrow'+(s.sym===PAPER.sel?' on':'')+'" data-sel="'+esc(s.sym)+'"><b>'+esc(s.sym)+'</b><span class="num">'+pFmt(s.last)+'</span><span class="num '+pCls(s.d1)+'">'+pPct(s.d1)+'</span><span class="hmute num">'+r2+'</span></div>';}).join(''):'<div class="hmute">스캔 데이터 대기 중</div>')+'</div></div>';
  h+='<div class="hp">';
  if(sel){
    var n=PAPER.n;
    h+='<div class="hhead"><div><b style="font-size:20px">'+esc(sel.sym)+'</b> <span class="hmute">'+esc(sel.ex)+'</span></div><div class="num" style="font-size:22px;font-weight:650">$'+pFmt(sel.last)+' <span class="'+pCls(sel.d1)+'" style="font-size:14px">'+pPct(sel.d1)+'</span></div></div>';
    h+='<div class="hstat"><span>5일 <b class="'+pCls(sel.d5)+'">'+pPct(sel.d5)+'</b></span><span>20일 <b class="'+pCls(sel.d20)+'">'+pPct(sel.d20)+'</b></span><span>변동성 <b>'+sel.atr10.toFixed(1)+'%</b></span><span>20일 고가 <b>'+pFmt(sel.hi20)+'</b></span><span>20일 저가 <b>'+pFmt(sel.lo20)+'</b></span></div>';
    h+='<div class="htabs sm">'+[20,40,60].map(function(k){return '<button type="button" data-n="'+k+'" class="'+(n===k?'on':'')+'">'+k+'일</button>';}).join('')+'<span class="hmute" style="margin-left:auto;font-size:11.5px"><i style="color:#f5c451">━</i> 5일선 <i style="color:#c58bff">━</i> 20일선</span></div>';
    h+=pChart(sel,n);
  }else h+='<div class="hmute" style="padding:60px 0;text-align:center">서버 스캔 데이터를 기다리는 중입니다.</div>';
  h+='</div>';
  var q=PAPER.q,ord=(q&&q.orders)||[];
  h+='<div class="hp"><div class="hsec">보유 종목</div>';
  var hold=(d&&d.us||[]),kh=(d&&d.holdings||[]);
  if(!hold.length&&!kh.length)h+='<div class="hmute" style="margin-bottom:10px">보유 종목 없음</div>';
  hold.forEach(function(x){h+='<div class="hrow" data-sel="'+esc(x.sym)+'"><b>'+esc(x.sym)+'</b><span class="num">'+x.qty+'주</span><span class="num">$'+pFmt(x.price)+'</span><span class="num '+pCls(x.pct)+'">'+pPct(x.pct)+'</span></div>';});
  kh.forEach(function(x){h+='<div class="hrow"><b>'+esc(x.name)+'</b><span class="num">'+x.qty+'주</span><span class="num">'+won(x.price)+'</span><span class="num '+pCls(x.pct)+'">'+pPct(x.pct)+'</span></div>';});
  h+='<div class="hsec" style="margin-top:14px">AI 판단 기록'+(q&&q.id?' <span class="hmute">'+esc(q.id)+'</span>':'')+'</div>';
  h+=ord.length?ord.map(function(o){return '<div class="hord" data-sel="'+esc(o.sym)+'"><div><b class="'+(o.side==='buy'?'hu':'hd')+'">'+(o.side==='buy'?'매수':'매도')+'</b> <b>'+esc(o.sym)+'</b> <span class="num">'+esc(o.qty)+'주 @ $'+esc(o.limit)+'</span></div><div class="hmute">'+esc(o.reason||'')+'</div></div>';}).join(''):'<div class="hmute">아직 판단 기록이 없습니다.</div>';
  h+='</div></div>';

  var TR=PAPER.tr||[];
  var CUR=PAPER.cur||(PAPER.cur=(function(){try{return localStorage.getItem('plcur')||'both';}catch(e){return 'both';}})());
  function plMoney(v,krx,ns){var fx=num(S.set.fx)||1350,sg=ns?'':v>0?'+':v<0?'-':'',u=sg+'$'+Math.abs(v).toFixed(2),k=sg+won(Math.abs(krx?v:v*fx))+'원';if(krx)return k;return CUR==='usd'?u:CUR==='krw'?k:u+' <span class="hmute">('+k+')</span>';}
  function plCell(t){if(t.side!=='sell'||t._pl==null)return '<span class="hmute">—</span>';var v=t._pl,lb=v>0?'익절':v<0?'손절':'본전';return '<b class="'+pCls(v)+'">'+lb+' '+plMoney(v,t.ex==='KRX')+'</b><br><span class="'+pCls(v)+'">'+pPct(t._pc||0)+'</span> <span class="hmute">비용 '+(t.ex==='KRX'?'':'-$'+(t._cost||0).toFixed(2))+'</span>';}
  h+='<div class="hp"><div class="hsec">매매 기록 <span class="hmute">모의 주문 · 최근 순</span></div>';
  if(!TR.length)h+='<div class="hmute">아직 주문 기록이 없습니다. 주문이 들어가면 여기에 쌓입니다.</div>';
  else{
    var lsg=function(k,d){try{var v=localStorage.getItem(k);return v==null||v===''?d:+v;}catch(x){return d;}};
    var FEE=lsg('plfee',0.25),FXC=lsg('plfx',0.10),RT=(FEE+FXC)/100;
    var sessOf=function(ts){var d=new Date(String(ts||'').replace(' ','T')+'+09:00');return isNaN(d)?'':new Date(d.getTime()-7*36e5).toISOString().slice(0,10);};
    var last='';TR.forEach(function(t){var x=sessOf(t.ts);if(x>last)last=x;});
    var pos={},real=0,gross=0,cost=0,B=0,Sd=0,mb=0,nOk=0,nFail=0,nAll=0;
    TR.forEach(function(t){
      var q=t.fill_qty!=null?t.fill_qty:0,px=t.fill_price||0,cur=sessOf(t.ts)===last;
      if(cur){nAll++;if(t.status==='실패')nFail++;else nOk++;}
      if(q>0&&px>0){var p=pos[t.sym]||(pos[t.sym]={q:0,c:0});
        if(cur){if(t.side==='buy')B+=px*q;else Sd+=px*q;}
        if(t.side==='buy'){p.c=(p.c*p.q+px*q)/(p.q+q);p.q+=q;}
        else{var m=Math.min(q,p.q),g=(px-p.c)*m,c=(p.c*m+px*m)*RT;t._g=g;t._cost=c;t._pl=g-c;t._pc=m>0?(g-c)/(p.c*m)*100:0;t._pm=m;p.q-=m;
          if(cur){real+=g-c;gross+=g;cost+=c;mb+=p.c*m;}}}
    });
    var kx=num(S.set.fx)||1350;
    h+='<div class="hstat" style="margin:0 0 6px"><span>최근 거래일 주문 <b>'+nAll+'건</b></span><span>접수·체결 <b>'+nOk+'</b></span><span>실패 <b>'+nFail+'</b></span><span class="hseg">'+[['both','달러+원'],['usd','달러'],['krw','원']].map(function(c){return '<button class="hsb'+(CUR===c[0]?' on':'')+'" data-cur="'+c[0]+'">'+c[1]+'</button>';}).join('')+'</span></div>';
    h+='<div class="hstat" style="margin:0 0 6px"><span>총 매수 <b>'+plMoney(B,false,1)+'</b></span><span>총 매도 <b>'+plMoney(Sd,false,1)+'</b></span><span>거래 합산 <b>'+plMoney(B+Sd,false,1)+'</b></span></div>';
    h+='<div class="hstat" style="margin:0 0 6px"><span>손익(비용 전) <b class="'+pCls(gross)+'">'+plMoney(gross,false)+'</b></span><span>수수료·환전비용(추정) <b>-$'+cost.toFixed(2)+'</b></span><span>확인된 실현손익(비용 반영) <b class="'+pCls(real)+'">'+plMoney(real,false)+'</b></span><span>수익률 <b class="'+pCls(real)+'">'+(mb>0?pPct(real/mb*100):'—')+'</b></span></div>';
    h+='<div class="hmute" style="margin:0 0 10px;font-size:12px">비용 가정: 수수료 <input type="number" step="0.01" min="0" value="'+FEE+'" data-fee="plfee" style="width:60px"> % + 환전비용 <input type="number" step="0.01" min="0" value="'+FXC+'" data-fee="plfx" style="width:60px"> % (매수·매도 각각). 실제 증권사 조건에 맞게 바꾸세요. 환율 '+won(kx)+'원</div>';
    h+='<div style="overflow-x:auto"><table style="min-width:760px"><thead><tr><th class="l">시각</th><th class="l">종목</th><th class="l">구분</th><th>수량</th><th>지정가</th><th>체결가</th><th>손익</th><th class="l">상태</th><th class="l">판단 이유</th></tr></thead><tbody>'+TR.slice(-60).reverse().map(function(t){
      var st=t.status||'';var sc=st==='체결'?'hu':st==='실패'?'hd':'';
      return '<tr><td class="l num">'+esc((t.ts||'').slice(5,16))+'</td><td class="l"><b>'+esc(t.sym)+'</b></td><td class="l"><b class="'+(t.side==='buy'?'hu':'hd')+'">'+(t.side==='buy'?'매수':'매도')+'</b></td><td class="num">'+esc(t.qty)+'</td><td class="num">'+(t.ex==='KRX'?'시장가':'$'+pFmt(t.limit))+'</td><td class="num">'+(t.fill_price?(t.ex==='KRX'?won(t.fill_price)+'원':'$'+pFmt(t.fill_price))+(t.fill_qty!=null&&t.fill_qty<t.qty?' ('+t.fill_qty+'주)':''):'—')+'</td><td class="num">'+plCell(t)+'</td><td class="l '+sc+'">'+esc(st)+(t.err?' <span class="hmute">'+esc(t.err)+'</span>':'')+'</td><td class="l hmute" style="white-space:normal;min-width:180px">'+esc(t.reason||'')+'</td></tr>';
    }).join('')+'</tbody></table></div>';
  }
  h+='</div>';
  if(stocks.length){
    var hm=stocks.slice().sort(function(a,b){return b.d1-a.d1;});
    h+='<div class="hp"><div class="hsec">등락 히트맵 <span class="hmute">전일 대비 · 기준 '+(function(){var u=((PAPER.snap&&PAPER.snap.updated)||''),hh=+u.slice(11,13);return (hh>=6&&hh<23)?'정규장 종가 기준 · '+esc(u.slice(5,16))+' 스캔':'장중 '+esc(u.slice(5,16))+' 스캔 시점';})()+' · 클릭하면 차트</span></div><div class="hmap">'+hm.map(function(s){var a=Math.min(1,Math.abs(s.d1)/6),c=s.d1>=0?'240,68,82':'49,130,246';return '<div class="ht" data-sel="'+esc(s.sym)+'" style="background:rgba('+c+','+(0.10+a*0.62).toFixed(2)+')"><b>'+esc(s.sym)+'</b><span class="num">'+pPct(s.d1)+'</span></div>';}).join('')+'</div></div>';
  }
  var lg=((d&&d.us_log)||[]).concat((d&&d.log)||[]);
  h+='<div class="hp"><div class="hsec">실행 로그</div><pre class="hlog">'+esc(lg.slice(-40).join('\n')||'(로그 없음)')+'</pre></div>';
  return h+'</div>';
}
function paperLoad(){
  PAPER.err='';PAPER.at=Date.now();
  var t='?t='+Date.now(),J=function(u,dflt){return fetch(u).then(function(r){if(!r.ok)throw new Error(r.status);return r.json();}).catch(function(){return dflt;});};
  Promise.all([J(PAPER_URL+'status.json'+t,null),J(PAPER_URL+'history.json'+t,[]),J(PAPER_URL+'us_snapshot.json'+t,null),J(PAPER_Q+t,null),J(PAPER_URL+'trades.json'+t,[])])
  .then(function(a){PAPER.d=a[0];PAPER.h=a[1];PAPER.snap=a[2];PAPER.q=a[3];PAPER.tr=Array.isArray(a[4])?a[4]:[];if(!a[0]&&!a[2])PAPER.err='데이터 없음';if(tab==='paper')render();})
  .catch(function(e){PAPER.err=String(e.message||e);if(tab==='paper')render();});
}
function bindPaper(){
  var root=document.querySelector('.hts');
  if(root)root.onchange=function(e){var t=e.target;if(t&&t.dataset&&t.dataset.fee){try{localStorage.setItem(t.dataset.fee,t.value);}catch(x){}render();}};
  if(root)root.onclick=function(e){var t=e.target.closest('[data-sel],[data-rank],[data-n],[data-cur],#paperRef');if(!t)return;
    if(t.id==='paperRef'){paperLoad();return;}
    if(t.dataset.cur){PAPER.cur=t.dataset.cur;try{localStorage.setItem('plcur',t.dataset.cur);}catch(x){}render();return;}
    if(t.dataset.sel)PAPER.sel=t.dataset.sel;if(t.dataset.rank)PAPER.rank=t.dataset.rank;if(t.dataset.n)PAPER.n=+t.dataset.n;render();};
  if(!PAPER.d&&!PAPER.snap&&!PAPER.err||Date.now()-PAPER.at>60000)paperLoad();
  if(!PAPER.timer)PAPER.timer=setInterval(function(){if(tab==='paper'&&Date.now()-PAPER.at>60000)paperLoad();},30000);
}

var MAN={q:'',res:[],sel:null,quote:null,bars:null,side:'buy',qty:'1',limit:'',live:null,msg:'',err:'',confirm:false,busy:false,tried:false,t:0,tm:null,recent:[]};
try{MAN.recent=JSON.parse(localStorage.getItem('manRecent')||'[]');}catch(e){}
function mApi(path,opt){opt=opt||{};opt.headers=Object.assign({'X-Paper':'1'},opt.headers||{});return fetch(path,opt).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||('오류 '+r.status));return j;});});}
function mUsd(m){return m==='KR'?'원':'$';}
function mFmt(m,x){return m==='KR'?won(x)+'원':'$'+pFmt(x);}
function vMan(){
  var h='<div class="hts"><div class="hbar"><div><b style="font-size:16px">수동 거래</b> <span class="hmute">모의투자 가상 계좌 · 직접 주문</span></div></div>';
  if(!window.SERVER_MODE){
    return h+'<div class="hp"><div class="hsec">이 화면은 서버 대시보드에서만 주문할 수 있습니다</div><div class="hmute" style="line-height:1.7">GitHub 주소(github.io)에서는 안전을 위해 주문 기능을 막아 두었습니다. 증권사 키는 서버에만 있습니다.<br>주문하려면 PC에서 아래 두 단계를 하세요.<br>1) 터미널에서 <code>ssh -L 8080:127.0.0.1:8080 root@서버주소</code> 를 켜 둡니다.<br>2) 브라우저에서 <code>http://localhost:8080</code> 으로 접속한 뒤 "수동 거래" 탭을 엽니다.</div></div></div>';
  }
  var d=MAN.live&&MAN.live.d,T=MAN.live&&MAN.live.trades||[];
  h+='<div class="hgrid"><div class="hp"><div class="hsec">종목 검색</div><input id="manQ" placeholder="이름, 티커, 6자리 종목코드" value="'+esc(MAN.q)+'" style="width:100%" autocomplete="off"><div id="manRes" class="hlist" style="margin-top:8px">'+manResHtml()+'</div>';
  if(MAN.recent.length)h+='<div class="hsec" style="margin-top:14px">최근 본 종목</div><div class="hlist">'+MAN.recent.map(function(x){return '<div class="hrow" style="grid-template-columns:1fr auto" data-mpick=\''+esc(JSON.stringify(x))+'\'><b>'+esc(x.sym)+' <span class="hmute">'+esc(x.name||'')+'</span></b><span class="hmute">'+(x.market==='KR'?'국내':x.ex)+'</span></div>';}).join('')+'</div>';
  h+='</div>';
  h+='<div class="hp">';
  var Q=MAN.quote,S0=MAN.sel;
  if(!S0)h+='<div class="hmute" style="padding:80px 0;text-align:center">왼쪽에서 종목을 검색해 선택하세요.</div>';
  else{
    h+='<div class="hhead"><div><b style="font-size:20px">'+esc(S0.sym)+'</b> <span class="hmute">'+esc(S0.name||'')+' · '+(S0.market==='KR'?'국내':esc(Q?Q.ex:S0.ex))+'</span></div>'+(Q?'<div class="num" style="font-size:22px;font-weight:700">'+mFmt(S0.market,Q.last)+(Q.prev?' <span class="'+pCls(Q.last-Q.prev)+'" style="font-size:14px">'+pPct((Q.last/Q.prev-1)*100)+'</span>':'')+'</div>':'<div class="hmute">시세 불러오는 중…</div>')+'</div>';
    h+=MAN.bars?pChart({bars:MAN.bars},60):'<div class="hmute" style="padding:50px 0;text-align:center">차트 불러오는 중…</div>';
  }
  h+='</div>';
  h+='<div class="hp"><div class="hsec">주문</div>';
  if(!S0||!Q)h+='<div class="hmute">종목을 선택하면 주문창이 열립니다.</div>';
  else{
    var kr=S0.market==='KR';
    h+='<div class="htabs"><button type="button" data-mside="buy" class="'+(MAN.side==='buy'?'on':'')+'">매수</button><button type="button" data-mside="sell" class="'+(MAN.side==='sell'?'on':'')+'">매도</button></div>';
    h+='<label class="f">수량 (주)<input id="manQty" class="n" type="number" min="1" step="1" value="'+esc(MAN.qty)+'"></label>';
    h+='<div class="row" style="gap:6px;margin:6px 0">'+[1,5,10,50].map(function(n){return '<button type="button" class="hbtn" data-mqty="'+n+'">'+n+'</button>';}).join('')+'</div>';
    h+=kr?'<div class="hmute" style="margin:8px 0">국내 모의주문은 <b>시장가</b>로 나갑니다 (평일 09:00~15:20).</div>':'<label class="f">지정가 ($) <span class="hmute">모의투자는 지정가만 가능</span><input id="manLim" class="n" type="number" step="0.01" value="'+esc(MAN.limit||Q.last)+'"></label><div class="row" style="gap:6px;margin:6px 0"><button type="button" class="hbtn" data-mlim="-1">-1%</button><button type="button" class="hbtn" data-mlim="0">현재가</button><button type="button" class="hbtn" data-mlim="1">+1%</button></div>';
    h+='<div class="hmute" style="margin:8px 0" id="manEst"></div>';
    if(!MAN.confirm)h+='<button type="button" class="pri" id="manGo" style="width:100%;padding:11px;'+(MAN.side==='sell'?'background:var(--neg)':'background:var(--pos)')+'">모의 '+(MAN.side==='buy'?'매수':'매도')+' 주문</button>';
    else h+='<div class="banner" style="margin:6px 0">'+esc(S0.sym)+' '+esc(MAN.qty)+'주를 '+(kr?'시장가':'$'+esc(MAN.limit||Q.last)+' 지정가')+'로 모의 '+(MAN.side==='buy'?'매수':'매도')+'합니다. 맞습니까?</div><div class="row" style="gap:8px"><button type="button" class="pri" id="manOk" style="flex:1;padding:11px">'+(MAN.busy?'전송 중…':'확인하고 주문')+'</button><button type="button" id="manNo" style="padding:11px">취소</button></div>';
  }
  if(MAN.msg)h+='<div class="hmute hu" style="margin-top:10px">'+esc(MAN.msg)+'</div>';
  if(MAN.err)h+='<div class="hmute hd" style="margin-top:10px">'+esc(MAN.err)+'</div>';
  h+='</div></div>';
  h+='<div class="hgrid" style="grid-template-columns:1fr 1fr"><div class="hp"><div class="hsec">보유 종목 <span class="hmute">누르면 매도 주문으로 연결</span></div>';
  var rows=[];(d&&d.us||[]).forEach(function(x){rows.push({sym:x.sym,name:x.name,market:'US',ex:'AUTO',qty:x.qty,price:x.price,pct:x.pct});});(d&&d.holdings||[]).forEach(function(x){rows.push({sym:x.code,name:x.name,market:'KR',ex:'KRX',qty:x.qty,price:x.price,pct:x.pct});});
  h+=rows.length?rows.map(function(x){return '<div class="hrow" data-mhold=\''+esc(JSON.stringify({sym:x.sym,name:x.name,market:x.market,ex:x.ex,qty:x.qty}))+'\'><b>'+esc(x.sym)+'</b><span class="num">'+x.qty+'주</span><span class="num">'+mFmt(x.market,x.price)+'</span><span class="num '+pCls(x.pct)+'">'+pPct(x.pct)+'</span></div>';}).join(''):'<div class="hmute">보유 종목 없음</div>';
  if(d)h+='<div class="hmute" style="margin-top:10px">국내 예수금 '+won(d.cash)+'원 · 총평가 '+won(d.total)+'원</div>';
  h+='</div><div class="hp"><div class="hsec">내 주문 기록 <button type="button" class="ghost" id="manRef">새로고침</button></div>';
  h+=T.length?'<div style="overflow-x:auto"><table style="min-width:420px"><thead><tr><th class="l">시각</th><th class="l">종목</th><th class="l">구분</th><th>수량</th><th class="l">상태</th></tr></thead><tbody>'+T.slice(-12).reverse().map(function(t){return '<tr><td class="l num">'+esc((t.ts||'').slice(5,16))+'</td><td class="l"><b>'+esc(t.sym)+'</b></td><td class="l"><b class="'+(t.side==='buy'?'hu':'hd')+'">'+(t.side==='buy'?'매수':'매도')+'</b></td><td class="num">'+esc(t.qty)+'</td><td class="l '+(t.status==='실패'?'hd':'')+'">'+esc(t.status)+(t.reason==='수동 주문'?' <span class="hmute">수동</span>':'')+'</td></tr>';}).join('')+'</tbody></table></div>':'<div class="hmute">기록 없음</div>';
  h+='</div></div></div>';
  return h;
}
function manResHtml(){
  if(!MAN.q)return '<div class="hmute">검색어를 입력하세요. 예: 삼성전자, NVDA, 005930, 테슬라</div>';
  if(!MAN.res.length)return '<div class="hmute">검색 결과가 없습니다. 티커나 6자리 코드로도 찾아 보세요.</div>';
  return MAN.res.map(function(x){return '<div class="hrow" style="grid-template-columns:1fr auto" data-mpick=\''+esc(JSON.stringify(x))+'\'><b>'+esc(x.sym)+' <span class="hmute">'+esc(x.name||'')+'</span></b><span class="hmute">'+(x.market==='KR'?'국내':x.ex)+'</span></div>';}).join('');
}


var SRV_DEFAULT='https://kidesh-331851.tail5b97a2.ts.net';
function srvBase(){try{return (localStorage.getItem('srvUrl')||SRV_DEFAULT).replace(/\/+$/,'');}catch(e){return SRV_DEFAULT;}}
function vLaunch(){var u=srvBase();
  return '<div class="hbar"><b style="font-size:16px">영상 만들기</b></div><div class="hp"><div class="hsec">내 서버의 영상 만들기 페이지로 이동</div><div class="hmute" style="line-height:1.7">AI 키와 영상 제작은 내 서버에서 돌아가서, 서버 주소를 한 번만 저장해 두면 폰·PC 어디서든 열립니다. 로그인 창이 뜨면 대시보드 아이디와 비밀번호를 입력하세요.</div>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><input id="srvUrl" value="'+esc(u)+'" placeholder="https://서버이름.xxxx.ts.net" style="flex:1;min-width:240px"><button class="hsb on" id="srvGo" style="padding:9px 18px">저장하고 열기</button></div>'
   +'<div class="hmute" style="margin-top:10px">서버 주소는 이 브라우저에만 저장됩니다(비밀번호는 저장하지 않습니다). 주소를 아직 만들지 않았다면 채팅의 Tailscale 설정 안내를 따라 주세요. PC에서 SSH 터널로 열 때는 <code>http://localhost:8080/video.html</code> 입니다.</div></div>';}
/* ===== 영상 만들기 (서버 대시보드 전용) ===== */
var VID={sub:'make',st:null,err:'',proj:null,step:1,busy:false,msg:'',tr:{cat:'stock',days:'1',prov:'',res:null,err:''},
  f:{person:'',topic:'',format:'short',length_sec:'60',audience:'30~40대',tone:'storyteller',refs:'',must:'',avoid:'',provider:''},loaded:false,vsel:'',vspeed:1.25};
function vKo(n){n=+n||0;return n>=1e8?(n/1e8).toFixed(1)+'억':n>=1e4?(n/1e4).toFixed(1)+'만':String(n);}
function vSet(m){VID.msg=m||'';var e=document.getElementById('vidMsg');if(e)e.textContent=VID.msg;}
function vJob(jid,done,fail){(function t(){mApi('/api/video/job?id='+jid).then(function(j){
  if(j.status==='run'){vSet((j.msgs||[]).slice(-1)[0]||'처리 중…');setTimeout(t,1500);}
  else if(j.status==='done'){done(j.result);}else{fail(j.error||'실패');}}).catch(function(e){fail(String(e.message||e));});})();}
function vFail(e){VID.busy=false;VID.err=String(e);VID.msg='';render();}
function vLoadStatus(){mApi('/api/video/status').then(function(j){VID.st=j;VID.loaded=true;if(!VID.f.provider)VID.f.provider='';
  var pid=null;try{pid=localStorage.getItem('vidPid');}catch(e){}
  if(pid&&!VID.proj&&(j.projects||[]).some(function(x){return x.id===pid;}))vOpen(pid);else if(tab==='vid')render();}).catch(function(e){VID.loaded=true;VID.err=String(e.message||e);if(tab==='vid')render();});}
function vOpen(pid){mApi('/api/video/project/'+pid).then(function(p){VID.proj=p;VID.vspeed=p.voice.speed;try{localStorage.setItem('vidPid',pid);}catch(e){}
  VID.step=!p.script?1:Object.keys(p.audio||{}).length?(p.outputs&&p.outputs.zip?5:4):2;VID.sub='make';if(tab==='vid')render();}).catch(vFail);}
function vScenes(){var o=[];((VID.proj&&VID.proj.script&&VID.proj.script.sections)||[]).forEach(function(s){s.scenes.forEach(function(c){o.push({sec:s.title,sc:c});});});return o;}
function vVoiceOpts(sel){return ((VID.st&&VID.st.voices)||[]).map(function(v){return '<option value="'+esc(v.id)+'"'+(v.id===sel?' selected':'')+'>'+esc(v.name)+'</option>';}).join('');}
function vProvOpts(sel){return '<option value="">자동 선택</option>'+((VID.st&&VID.st.providers)||[]).map(function(p){return '<option value="'+p.id+'"'+(p.id===sel?' selected':'')+'>'+esc(p.name)+'</option>';}).join('');}
function vTop(){var s=VID.st,h='<div class="hbar"><div><b style="font-size:16px">영상 만들기</b> <span class="hmute">주제 찾기 → 대본 → 음성 → 영상 초안·캡컷용 ZIP</span></div><div class="hseg"><button class="hsb'+(VID.sub==='trend'?' on':'')+'" data-vsub="trend">화제 주제 찾기</button><button class="hsb'+(VID.sub==='make'?' on':'')+'" data-vsub="make">영상 제작</button></div></div>';
  if(s){var w=[];if(!(s.providers||[]).length)w.push('AI 키가 없습니다. 서버에서 <code>python key_setup.py</code> 로 넣어 주세요.');
    if(!s.tools.ffmpeg)w.push('ffmpeg 가 없습니다.');if(!s.tools.font)w.push('한글 폰트가 없습니다 (apt install fonts-noto-cjk).');if(!s.tools.edge_tts)w.push('edge-tts 가 없습니다 (pip install edge-tts).');
    h+='<div class="hstat" style="margin:0"><span>AI <b>'+(((s.providers||[]).map(function(p){return esc(p.name);}).join(', '))||'없음')+'</b></span><span>유튜브 통계 <b>'+(s.youtube?'연결됨':'미연결')+'</b></span><span>음성 <b>'+(s.tools.edge_tts?'edge-tts':'없음')+'</b></span></div>';
    if(w.length)h+='<div class="hp" style="border:1px solid var(--warn)"><div class="hmute" style="color:var(--warn)">'+w.join('<br>')+'</div></div>';}
  if(VID.err)h+='<div class="hp" style="border:1px solid var(--pos)"><div style="color:var(--pos)">'+esc(VID.err)+' <button class="hsb" data-vclr="1">닫기</button></div></div>';
  h+='<div class="hmute" id="vidMsg" style="min-height:18px">'+esc(VID.msg)+'</div>';return h;}
function vVid(){
  var h='<div class="hts">';
  if(!window.SERVER_MODE){if(PAGE==='video'&&location.hash!=='#set'&&srvBase()){location.replace(srvBase()+'/video.html');return h+'<div class="hmute" style="padding:20px">내 서버로 이동 중…</div></div>';}return h+vLaunch()+'</div>';}
  if(!VID.loaded){VID.loaded='wait';vLoadStatus();}
  h+=vTop();
  h+=VID.sub==='trend'?vTrend():vMake();
  return h+'</div>';}
function vTrend(){var T=VID.tr,cats=(VID.st&&VID.st.cats)||{};
  var h='<div class="hp"><div class="hsec">어떤 화제를 찾을까요?</div><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:end"><label class="f">분야<select id="trCat">'+Object.keys(cats).map(function(k){return '<option value="'+k+'"'+(k===T.cat?' selected':'')+'>'+esc(cats[k])+'</option>';}).join('')+'</select></label>'
   +'<div><div class="hmute">기간</div><div class="hseg" style="margin:4px 0 0">'+[['1','1일'],['7','7일'],['15','15일'],['30','한 달']].map(function(d){return '<button class="hsb'+(T.days===d[0]?' on':'')+'" data-vdays="'+d[0]+'">'+d[1]+'</button>';}).join('')+'</div></div>'
   +'<label class="f">AI<select id="trProv">'+vProvOpts(T.prov)+'</select></label><button class="hsb on" id="trGo" style="padding:9px 18px"'+(VID.busy?' disabled':'')+'>'+(VID.busy?'찾는 중…':'화제 찾기')+'</button></div>'
   +'<div class="hmute" style="margin-top:8px">AI가 검색해서 후보를 고르고'+((VID.st&&VID.st.youtube)?', 유튜브 통계(조회수·구독자 대비·상승 속도)를 붙입니다.':'. 유튜브 키가 없어 통계는 빠집니다.')+' 같은 조건은 6시간 동안 저장된 결과를 씁니다.</div></div>';
  if(T.err)h+='<div class="hp"><div style="color:var(--pos)">'+esc(T.err)+'</div></div>';
  var R=T.res;if(R){h+='<div class="hmute">'+esc(R.at)+' · '+esc(R.ai)+' · 후보 '+R.items.length+'개</div>';
    R.items.forEach(function(it,i){var s=it.stats;
      h+='<div class="hp"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b style="font-size:16px">'+(i+1)+'. '+esc(it.name)+'</b> <span class="hmute">'+esc(it.sub)+'</span></div><button class="hsb on" data-vmk="'+i+'">이 주제로 영상 만들기</button></div>';
      if(s)h+='<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin:10px 0">'+[['총 조회수',vKo(s.total_views)],['최고 조회수',vKo(s.max_views)],['구독자 대비 최대',s.ratio_best+'배'],['상승 속도',vKo(s.speed)+'/일'],['참여율',s.engage+'%']].map(function(x){return '<div style="background:var(--bg);border-radius:10px;padding:8px 10px"><b>'+x[1]+'</b><div class="hmute">'+x[0]+'</div></div>';}).join('')+'</div>';
      h+='<div style="margin:6px 0"><b>왜 지금?</b> '+esc(it.why_now)+'</div>';
      if(it.caution)h+='<div class="hmute" style="color:var(--warn);margin:4px 0">⚠ '+esc(it.caution)+'</div>';
      h+='<div class="hgrid"><div><div class="hsec">쇼츠 아이디어</div>'+it.shorts.map(function(x,j){return '<div class="vrow"><span>'+(j+1)+'. '+esc(x)+'</span><button class="hsb" data-vmk="'+i+'" data-videa="'+j+'">영상 만들기</button></div>';}).join('')+'<div class="hsec" style="margin-top:10px">키워드</div><div>'+it.keywords.map(function(k){return '<span class="hsb" style="display:inline-block;margin:2px">'+esc(k)+'</span>';}).join('')+'</div></div>';
      if(s&&s.videos&&s.videos.length)h+='<div><div class="hsec">기간 내 상위 영상</div>'+s.videos.slice(0,6).map(function(v){return '<div class="vrow1"><a href="https://www.youtube.com/watch?v='+esc(v.id)+'" target="_blank" rel="noopener" style="color:var(--ink)">'+esc(v.title)+'</a><br><span class="hmute">'+esc(v.channel)+' · 조회 '+vKo(v.views)+(v.ratio?' · 구독자 대비 '+v.ratio+'배':'')+' · '+esc(v.date)+'</span></div>';}).join('')+'</div>';
      h+='</div></div>';});
    if(R.yt_error)h+='<div class="hmute" style="color:var(--warn)">일부 통계를 못 가져왔습니다: '+esc(R.yt_error)+'</div>';
    if((R.sources||[]).length)h+='<div class="hp"><div class="hsec">검색 출처</div>'+R.sources.map(function(s){return '<div class="hmute"><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title||s.url)+'</a></div>';}).join('')+'</div>';}
  return h;}
function vStepBar(){var n=['입력','리서치·대본','음성(TTS)','소재·컷 배치','내보내기'],p=VID.proj;
  return '<div class="hseg" style="margin:0;flex-wrap:wrap">'+n.map(function(x,i){var ok=i===0||(p&&p.script&&(i<3||Object.keys(p.audio||{}).length));return '<button class="hsb'+(VID.step===i+1?' on':'')+'" data-vstep="'+(i+1)+'"'+(ok?'':' disabled')+'>'+(i+1)+' '+x+'</button>';}).join('')+'</div>';}
function vMake(){var p=VID.proj,h='<div class="hp">'+vStepBar()+'</div>';
  if(VID.step===1||!p)return h+vStep1();if(VID.step===2)return h+vStep2();if(VID.step===3)return h+vStep3();if(VID.step===4)return h+vStep4();return h+vStep5();}
function vStep1(){var F=VID.f,L=[30,60,90,180,300,600],ps=(VID.st&&VID.st.projects)||[],tones=(VID.st&&VID.st.tones)||{};
  var h='<div class="hp"><div class="hsec">무엇을 만들까요?</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px">'
   +'<label class="f">인물/대상 (선택)<input id="vf_person" value="'+esc(F.person)+'" placeholder="예: 테슬라, 쿠팡, 워런 버핏"></label><label class="f">주제 (필수)<input id="vf_topic" value="'+esc(F.topic)+'" placeholder="예: 모의투자 첫날 결과와 수수료의 함정"></label>'
   +'<div><div class="hmute">형식</div><div class="hseg" style="margin:4px 0 0"><button class="hsb'+(F.format==='short'?' on':'')+'" data-vfmt="short">숏폼 (세로 9:16)</button><button class="hsb'+(F.format==='long'?' on':'')+'" data-vfmt="long">롱폼 (가로 16:9)</button></div></div>'
   +'<label class="f">목표 길이<select id="vf_len">'+L.map(function(x){return '<option value="'+x+'"'+(String(x)===F.length_sec?' selected':'')+'>'+(x>=60?(x/60)+'분':x+'초')+'</option>';}).join('')+'</select></label>'
   +'<label class="f">시청자<input id="vf_aud" value="'+esc(F.audience)+'"></label><label class="f">톤<select id="vf_tone">'+Object.keys(tones).map(function(k){return '<option value="'+k+'"'+(k===F.tone?' selected':'')+'>'+esc(tones[k])+'</option>';}).join('')+'</select></label>'
   +'<label class="f">AI<select id="vf_prov">'+vProvOpts(F.provider)+'</select></label></div>'
   +'<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-top:12px"><label class="f">참고 자료·메모 (URL 또는 꼭 들어갈 사실)<textarea id="vf_refs" rows="4">'+esc(F.refs)+'</textarea></label><label class="f">꼭 포함<textarea id="vf_must" rows="4">'+esc(F.must)+'</textarea></label><label class="f">제외<textarea id="vf_avoid" rows="4">'+esc(F.avoid)+'</textarea></label></div>'
   +'<div class="hmute" style="margin:10px 0">오늘 날짜 기준으로 AI가 검색해 최신 사실을 확인하고, 확인되지 않은 소문·사생활은 쓰지 않도록 지시합니다. 그래도 공개 전에 사실 확인은 꼭 하세요.</div><button class="hsb on" id="vGo" style="padding:10px 22px"'+(VID.busy?' disabled':'')+'>'+(VID.busy?'만드는 중…':'리서치·대본 만들기')+'</button></div>';
  if(ps.length)h+='<div class="hp"><div class="hsec">이전 프로젝트</div>'+ps.map(function(x){return '<div class="vrow" data-vopen="'+x.id+'"><b>'+esc(x.title||'(제목 없음)')+'</b><span class="hmute">'+esc(x.created)+'</span></div>';}).join('')+'</div>';
  return h;}
function vStep2(){var p=VID.proj,s=p.script,h='<div class="hp"><div class="hsec">영상 제목</div><input id="vs_title" value="'+esc(s.title)+'" style="width:100%;font-weight:700"><div class="hmute" style="margin-top:6px">AI: '+esc(p.ai)+' · 장면 '+vScenes().length+'개 · 예상 길이 약 '+Math.round(vEst())+'초 (목표 '+p.inputs.length_sec+'초)</div></div>';
  if((s.facts||[]).length)h+='<div class="hp"><div class="hsec">최신 확인 사항 <span class="hmute">대본 작성일 '+esc(p.created.slice(0,10))+' 기준</span></div>'+s.facts.map(function(f){return '<div class="vrow1"><span>'+esc(f.text)+(f.date?' <span class="hmute">['+esc(f.date)+']</span>':'')+'</span><span class="hmute">'+esc(f.source)+'</span></div>';}).join('')+'</div>';
  s.sections.forEach(function(sec,si){h+='<div class="hp"><div class="hsec">'+(si+1)+' '+esc(sec.title)+'</div>'+sec.scenes.map(function(c,ci){return '<div style="border-top:1px solid var(--bg);padding:10px 0"><div class="hmute">장면 '+c.id.slice(1)+' · <span id="vcnt_'+c.id+'">'+c.narration.length+'자</span><button class="hsb" style="float:right;margin-left:6px" data-vdel="'+si+','+ci+'">삭제</button></div>'
      +'<textarea data-vn="'+si+','+ci+'" rows="3" style="width:100%">'+esc(c.narration)+'</textarea><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px"><input data-vv="'+si+','+ci+'" value="'+esc(c.visual)+'" placeholder="화면 지시"><input data-vo="'+si+','+ci+'" value="'+esc(c.on_screen)+'" placeholder="화면에 크게 보일 문구"></div>'
      +'<div class="hmute" style="margin-top:4px">근거: '+(esc(c.source)||'-')+'</div><div style="display:flex;gap:6px;margin-top:6px"><input id="vrw_'+c.id+'" placeholder="수정 요청 (예: 더 짧게, 숫자 빼기)" style="flex:1"><button class="hsb" data-vrw="'+c.id+'">다시 쓰기</button></div></div>';}).join('')+'<button class="hsb" data-vadd="'+si+'">+ 장면 추가</button></div>';});
  if((p.sources||[]).length)h+='<div class="hp"><div class="hsec">검색 출처</div>'+p.sources.map(function(x){return '<div class="hmute"><a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title||x.url)+'</a></div>';}).join('')+'</div>';
  return h+'<div class="hp" style="display:flex;gap:8px;flex-wrap:wrap"><button class="hsb on" id="vSave" style="padding:10px 20px">저장하고 음성 단계로</button><button class="hsb" id="vRegen">전체 다시 생성</button><button class="hsb" data-vtxt="1">대본 내려받기(.txt)</button></div>';}
function vEst(){var sp=+VID.vspeed||1.25;return vScenes().reduce(function(a,x){return a+x.sc.narration.length;},0)/(4.6*sp);}
function vStep3(){var p=VID.proj,A=p.audio||{},sc=vScenes(),n=sc.filter(function(x){return A[x.sc.id];}).length,tot=sc.reduce(function(a,x){return a+(A[x.sc.id]?A[x.sc.id].dur:0);},0);
  var h='<div class="hp"><div class="hsec">장면별 음성 (TTS)</div><div class="hmute">'+n+'/'+sc.length+' 장면 생성됨 · 총 '+Math.round(tot)+'초. 속도를 바꾸면 전체를 다시 만듭니다.</div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin:10px 0"><label class="f">음성<select id="vv_voice">'+vVoiceOpts(p.voice.name)+'</select></label>'
   +'<label class="f">재생 배속 <b id="vv_sp_l">'+(+VID.vspeed).toFixed(2)+'x</b><input type="range" id="vv_sp" min="1" max="2" step="0.05" value="'+VID.vspeed+'"></label></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="hsb" id="vTtsMiss"'+(VID.busy?' disabled':'')+'>빈 장면만 생성 ('+(sc.length-n)+')</button><button class="hsb on" id="vTtsAll"'+(VID.busy?' disabled':'')+'>전체 생성 (덮어쓰기)</button></div></div>';
  sc.forEach(function(x){var a=A[x.sc.id];h+='<div class="hp"><div class="hmute">장면 '+x.sc.id.slice(1)+' · '+esc(x.sec)+(a?' · '+a.dur+'초':' · 아직 없음')+'</div><div style="margin:4px 0">'+esc(x.sc.narration)+'</div>'+(a?'<audio controls preload="none" src="/api/video/audio?pid='+p.id+'&sid='+x.sc.id+'&t='+a.dur+'" style="width:100%"></audio>':'')+'<button class="hsb" data-vtts1="'+x.sc.id+'"'+(VID.busy?' disabled':'')+'>'+(a?'다시 생성':'생성')+'</button></div>';});
  return h+'<div class="hp"><button class="hsb on" id="vTo4" style="padding:10px 20px"'+(n<sc.length?' disabled':'')+'>소재·컷 단계로</button>'+(n<sc.length?' <span class="hmute">모든 장면의 음성이 있어야 넘어갈 수 있습니다</span>':'')+'</div>';}
function vStep4(){var p=VID.proj,TH={navy:'#284682',wine:'#782440',forest:'#1e6446',sun:'#aa641e',violet:'#5a3296',slate:'#3c4656'},h='<div class="hp"><div class="hsec">장면별 배경</div><div class="hmute">배경 색을 고르거나 직접 가진 이미지를 올리세요. 이미지는 어둡게 깔리고 위에 자막이 올라갑니다. 저작권이 없는 이미지(직접 찍은 것, 무료 라이선스)만 쓰세요.</div></div>';
  vScenes().forEach(function(x,i){var id=x.sc.id,cur=(p.bg[id]||{}).theme||Object.keys(TH)[i%6];
    h+='<div class="hp"><div class="hmute">장면 '+id.slice(1)+' · '+esc(x.sec)+'</div><div style="margin:4px 0">'+esc(x.sc.narration)+'</div><div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">'
     +Object.keys(TH).map(function(k){return '<button data-vth="'+id+','+k+'" title="'+k+'" style="width:28px;height:28px;border-radius:50%;background:'+TH[k]+';border:'+(cur===k?'3px solid var(--ink)':'1px solid var(--bg)')+';cursor:pointer"></button>';}).join('')
     +'<label class="hsb" style="cursor:pointer">이미지 올리기<input type="file" accept="image/*" data-vup="'+id+'" style="display:none"></label><button class="hsb" data-vimgdel="'+id+'">이미지 제거</button><img src="/api/video/asset?pid='+p.id+'&sid='+id+'&t='+(VID['up_'+id]||0)+'" style="height:44px;border-radius:6px" onerror="this.style.display=\'none\'"></div></div>';});
  return h+'<div class="hp"><button class="hsb on" id="vTo5" style="padding:10px 20px">내보내기 단계로</button></div>';}
function vStep5(){var p=VID.proj,o=p.outputs||{},id=p.id,dl=function(k,t){return '<a class="hsb on" style="text-decoration:none;display:inline-block" href="/api/video/download?pid='+id+'&kind='+k+'">'+t+'</a>';};
  var h='<div class="hp"><div class="hsec">영상 초안과 캡컷용 패키지</div><div class="hmute">영상 초안은 배경 + 큰 자막 + 음성으로 만든 기본형입니다. 캡컷용 ZIP에는 장면별 음성(WAV), 자막(SRT), 대본, 올린 이미지가 들어 있어 편집 프로그램에서 다듬을 수 있습니다. 길이에 따라 1~5분 걸립니다.</div>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="hsb on" id="vRender"'+(VID.busy?' disabled':'')+' style="padding:10px 20px">'+(VID.busy?'만드는 중…':'영상 초안 + ZIP 만들기')+'</button><button class="hsb" id="vRenderZip"'+(VID.busy?' disabled':'')+'>ZIP만 (빠름)</button></div></div>';
  if(o.zip)h+='<div class="hp"><div class="hsec">완성 파일 <span class="hmute">'+esc(o.at||'')+'</span></div>'+(o.mp4?'<video controls style="display:block;margin:0 auto;max-width:100%;max-height:520px;border-radius:12px;background:#000" src="/api/video/download?pid='+id+'&kind=mp4&inline=1"></video>':'')+'<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">'+(o.mp4?dl('mp4','영상(mp4) 받기'):'')+dl('zip','캡컷용 ZIP 받기')+dl('srt','자막(SRT)')+dl('txt','대본(txt)')+'</div></div>';
  return h;}
function vReadForm(){var g=function(i){var e=document.getElementById(i);return e?e.value:'';},F=VID.f;
  F.person=g('vf_person');F.topic=g('vf_topic');F.audience=g('vf_aud');F.length_sec=g('vf_len')||F.length_sec;F.tone=g('vf_tone')||F.tone;F.provider=g('vf_prov');F.refs=g('vf_refs');F.must=g('vf_must');F.avoid=g('vf_avoid');}
function vReadScript(){var s=VID.proj.script,r=document.getElementById('vs_title');if(r)s.title=r.value;
  document.querySelectorAll('[data-vn]').forEach(function(e){var k=e.dataset.vn.split(',');s.sections[k[0]].scenes[k[1]].narration=e.value;});
  document.querySelectorAll('[data-vv]').forEach(function(e){var k=e.dataset.vv.split(',');s.sections[k[0]].scenes[k[1]].visual=e.value;});
  document.querySelectorAll('[data-vo]').forEach(function(e){var k=e.dataset.vo.split(',');s.sections[k[0]].scenes[k[1]].on_screen=e.value;});}
function vSaveScript(then){vReadScript();mApi('/api/video/script/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({pid:VID.proj.id,script:VID.proj.script})}).then(function(){return mApi('/api/video/project/'+VID.proj.id);}).then(function(p){VID.proj=p;then&&then();}).catch(vFail);}
function vRefresh(){return mApi('/api/video/project/'+VID.proj.id).then(function(p){VID.proj=p;});}
function vPost(path,body){return mApi(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});}
function vRun(path,body,done){VID.busy=true;VID.err='';render();vPost(path,body).then(function(j){vJob(j.job,function(r){VID.busy=false;vSet('');done&&done(r);},vFail);}).catch(vFail);}
function bindVid(){
  var go=document.getElementById('srvGo');if(go)go.onclick=function(){var v=(document.getElementById('srvUrl').value||'').trim().replace(/\/+$/,'');if(!/^https:\/\/[A-Za-z0-9.\-]+(:\d+)?$/.test(v)&&!/^http:\/\/localhost(:\d+)?$/.test(v)){alert('https:// 로 시작하는 서버 주소만 입력할 수 있습니다');return;}try{localStorage.setItem('srvUrl',v);}catch(e){}location.href=v+'/video.html';};
  if(!window.SERVER_MODE)return;var root=document.querySelector('.hts');if(!root)return;
  document.querySelectorAll('[data-vn]').forEach(function(e){e.oninput=function(){var c=document.getElementById('vcnt_'+VID.proj.script.sections[e.dataset.vn.split(',')[0]].scenes[e.dataset.vn.split(',')[1]].id);if(c)c.textContent=e.value.length+'자';};});
  var sp=document.getElementById('vv_sp');if(sp)sp.oninput=function(){VID.vspeed=+sp.value;var l=document.getElementById('vv_sp_l');if(l)l.textContent=(+sp.value).toFixed(2)+'x';};
  document.querySelectorAll('[data-vup]').forEach(function(e){e.onchange=function(){var f=e.files&&e.files[0];if(!f)return;if(f.size>8*1024*1024){VID.err='이미지는 8MB 이하만 올릴 수 있습니다';render();return;}
    fetch('/api/video/upload?pid='+VID.proj.id+'&sid='+e.dataset.vup,{method:'POST',headers:{'X-Paper':'1'},body:f}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'올리기 실패');});}).then(function(){VID['up_'+e.dataset.vup]=Date.now();render();}).catch(function(x){vFail(x.message);});};});
  var tc=document.getElementById('trCat');if(tc)tc.onchange=function(){VID.tr.cat=tc.value;};var tp=document.getElementById('trProv');if(tp)tp.onchange=function(){VID.tr.prov=tp.value;};
  root.onclick=function(e){var t=e.target.closest('button,[data-vopen],a');if(!t||t.tagName==='A'||t.disabled)return;var d=t.dataset,id=t.id;
    if(d.vclr){VID.err='';render();return;}
    if(d.vsub){VID.sub=d.vsub;render();return;}
    if(d.vdays){VID.tr.days=d.vdays;render();return;}
    if(id==='trGo'){VID.tr.err='';VID.tr.res=null;VID.busy=true;render();vPost('/api/video/trending',{cat:VID.tr.cat,days:VID.tr.days,provider:VID.tr.prov}).then(function(j){vJob(j.job,function(r){VID.busy=false;VID.tr.res=r;vSet('');render();},function(er){VID.busy=false;VID.tr.err=er;VID.msg='';render();});}).catch(function(er){VID.busy=false;VID.tr.err=String(er.message||er);render();});return;}
    if(d.vmk!==undefined){var it=VID.tr.res.items[+d.vmk];VID.f.person=it.name;VID.f.topic=d.videa!==undefined?it.shorts[+d.videa]:(it.shorts[0]||it.name);VID.f.refs=it.why_now;VID.f.avoid=it.caution||'';VID.sub='make';VID.step=1;VID.proj=null;render();return;}
    if(d.vfmt){vReadForm();VID.f.format=d.vfmt;render();return;}
    if(d.vopen||t.dataset.vopen){vOpen(t.dataset.vopen);return;}
    if(d.vstep){if(VID.step===2&&VID.proj&&VID.proj.script)vReadScript();VID.step=+d.vstep;render();return;}
    if(id==='vGo'){vReadForm();if(!VID.f.topic.trim()){VID.err='주제를 입력해 주세요';render();return;}VID.busy=true;VID.err='';render();
      vPost('/api/video/project',VID.f).then(function(p){VID.proj=p;try{localStorage.setItem('vidPid',p.id);}catch(x){}return vPost('/api/video/script',{pid:p.id});}).then(function(j){vJob(j.job,function(){vRefresh().then(function(){VID.busy=false;VID.step=2;VID.vspeed=VID.proj.voice.speed;vSet('');vLoadStatusQuiet();render();});},vFail);}).catch(vFail);return;}
    if(id==='vRegen'){vRun('/api/video/script',{pid:VID.proj.id},function(){vRefresh().then(function(){render();});});return;}
    if(id==='vSave'){vSaveScript(function(){VID.step=3;render();});return;}
    if(d.vtxt){vSaveScript(function(){location.href='/api/video/download?pid='+VID.proj.id+'&kind=txt';});return;}
    if(d.vdel){vReadScript();var k=d.vdel.split(',');VID.proj.script.sections[k[0]].scenes.splice(+k[1],1);if(!VID.proj.script.sections[k[0]].scenes.length)VID.proj.script.sections.splice(+k[0],1);render();return;}
    if(d.vadd!==undefined){vReadScript();VID.proj.script.sections[+d.vadd].scenes.push({id:'s99',narration:'새 장면의 내레이션을 입력하세요.',visual:'',on_screen:'',source:''});render();return;}
    if(d.vrw){vReadScript();var ins=(document.getElementById('vrw_'+d.vrw)||{}).value||'';VID.busy=true;render();vSaveScript(function(){vPost('/api/video/scene/rewrite',{pid:VID.proj.id,sid:d.vrw,instruction:ins}).then(function(j){vJob(j.job,function(r){VID.busy=false;var s=VID.proj.script;s.sections.forEach(function(sec){sec.scenes.forEach(function(c){if(c.id===d.vrw){c.narration=r.narration;if(r.visual)c.visual=r.visual;c.on_screen=r.on_screen;c.source=r.source;}});});render();},vFail);}).catch(vFail);});return;}
    if(id==='vTtsAll'||id==='vTtsMiss'||d.vtts1){var v=(document.getElementById('vv_voice')||{}).value;vRun('/api/video/tts',{pid:VID.proj.id,voice:v,speed:VID.vspeed,missing:id==='vTtsMiss',sid:d.vtts1||undefined},function(){vRefresh().then(function(){render();});});return;}
    if(id==='vTo4'){VID.step=4;render();return;}if(id==='vTo5'){VID.step=5;render();return;}
    if(d.vth){var q=d.vth.split(',');vPost('/api/video/bg',{pid:VID.proj.id,sid:q[0],theme:q[1]}).then(vRefresh).then(function(){render();}).catch(vFail);return;}
    if(d.vimgdel){vPost('/api/video/bg',{pid:VID.proj.id,sid:d.vimgdel,clear_image:true}).then(function(){VID['up_'+d.vimgdel]=Date.now();render();}).catch(vFail);return;}
    if(id==='vRender'||id==='vRenderZip'){vRun('/api/video/render',{pid:VID.proj.id,video:id==='vRender'},function(){vRefresh().then(function(){render();});});return;}
  };
  var tab1=document.querySelectorAll('[data-vopen]');tab1.forEach(function(e){e.onclick=function(){vOpen(e.dataset.vopen);};});
}
function vLoadStatusQuiet(){mApi('/api/video/status').then(function(j){VID.st=j;}).catch(function(){});}

function manLiveLoad(){mApi('/api/paper/live').then(function(j){MAN.live=j;if(tab==='man'&&!MAN.confirm)render();}).catch(function(e){MAN.err=String(e.message||e);if(tab==='man')render();});}
function manPick(x){
  MAN.sel=x;MAN.quote=null;MAN.bars=null;MAN.err='';MAN.msg='';MAN.confirm=false;MAN.limit='';
  MAN.recent=[x].concat(MAN.recent.filter(function(r){return !(r.sym===x.sym&&r.market===x.market);})).slice(0,6);try{localStorage.setItem('manRecent',JSON.stringify(MAN.recent));}catch(e){}
  render();
  mApi('/api/paper/quote?sym='+encodeURIComponent(x.sym)+'&market='+x.market+'&ex='+encodeURIComponent(x.ex||'AUTO')).then(function(j){MAN.quote=j;MAN.sel.ex=j.ex;MAN.limit=String(j.last);render();})
   .catch(function(e){MAN.err=String(e.message||e);render();});
  var ys=x.market==='KR'?x.sym:x.sym;
  mApi('/api/chart?s='+encodeURIComponent(ys)+'&range=6mo&interval=1d').then(function(j){
    var r=j.chart&&j.chart.result&&j.chart.result[0];if(!r)return;var q=r.indicators.quote[0],ts=r.timestamp||[],b=[];
    ts.forEach(function(t,i){if(q.close[i]==null||q.open[i]==null)return;var d=new Date(t*1000+9*36e5).toISOString().slice(0,10).replace(/-/g,'');b.push([d,q.open[i],q.high[i],q.low[i],q.close[i],q.volume[i]||0]);});
    MAN.bars=b;render();}).catch(function(){});
}
function manEst(){var e=document.getElementById('manEst');if(!e||!MAN.sel||!MAN.quote)return;var q=+MAN.qty||0,p=MAN.sel.market==='KR'?MAN.quote.last:(+MAN.limit||MAN.quote.last);e.textContent='예상 금액 '+mFmt(MAN.sel.market,q*p);}
function bindMan(){
  if(!window.SERVER_MODE)return;
  var root=document.querySelector('.hts');if(!root)return;
  var qi=document.getElementById('manQ');
  if(qi){qi.oninput=function(){MAN.q=qi.value.trim();clearTimeout(MAN.tm);var my=++MAN.t;MAN.tm=setTimeout(function(){
      if(!MAN.q){MAN.res=[];var r0=document.getElementById('manRes');if(r0)r0.innerHTML=manResHtml();return;}
      mApi('/api/paper/search?q='+encodeURIComponent(MAN.q)).then(function(j){if(my!==MAN.t)return;MAN.res=j.items||[];var r=document.getElementById('manRes');if(r)r.innerHTML=manResHtml();}).catch(function(){});},300);};}
  var qy=document.getElementById('manQty');if(qy)qy.oninput=function(){MAN.qty=qy.value;manEst();};
  var lm=document.getElementById('manLim');if(lm)lm.oninput=function(){MAN.limit=lm.value;manEst();};
  manEst();
  root.onclick=function(e){
    var t=e.target.closest('[data-mpick],[data-mhold],[data-mside],[data-mqty],[data-mlim],#manGo,#manOk,#manNo,#manRef');if(!t)return;
    if(t.dataset.mpick){manPick(JSON.parse(t.dataset.mpick));return;}
    if(t.dataset.mhold){var x=JSON.parse(t.dataset.mhold);manPick({sym:x.sym,name:x.name,market:x.market,ex:x.ex});MAN.side='sell';MAN.qty=String(x.qty);return;}
    if(t.dataset.mside){MAN.side=t.dataset.mside;MAN.confirm=false;MAN.msg='';MAN.err='';render();return;}
    if(t.dataset.mqty){MAN.qty=t.dataset.mqty;render();return;}
    if(t.dataset.mlim!==undefined&&MAN.quote){var p=MAN.quote.last*(1+(+t.dataset.mlim)/100);MAN.limit=p.toFixed(2);render();return;}
    if(t.id==='manRef'){manLiveLoad();return;}
    if(t.id==='manNo'){MAN.confirm=false;render();return;}
    if(t.id==='manGo'){var q=Math.floor(+MAN.qty);if(!(q>=1)){MAN.err='수량을 1 이상으로 입력해 주세요';render();return;}MAN.qty=String(q);MAN.err='';MAN.msg='';MAN.confirm=true;render();return;}
    if(t.id==='manOk'&&!MAN.busy){
      MAN.busy=true;render();
      mApi('/api/paper/order',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sym:MAN.sel.sym,market:MAN.sel.market,ex:MAN.sel.ex,side:MAN.side,qty:+MAN.qty,limit:+MAN.limit||0})})
       .then(function(j){MAN.busy=false;MAN.confirm=false;MAN.msg='주문이 접수되었습니다 (주문번호 '+j.odno+')';render();setTimeout(manLiveLoad,1500);})
       .catch(function(e){MAN.busy=false;MAN.confirm=false;MAN.err='주문 실패: '+String(e.message||e);render();setTimeout(manLiveLoad,800);});}
  };
  if(!MAN.live&&!MAN.busy&&!MAN.tried){MAN.tried=true;manLiveLoad();}
}

function route(){var h=location.hash.replace('#','');if(PAGE==='orders'){tab='oh';if(S)render();return;}if(PAGE==='video'){tab='vid';if(S)render();return;}if(h==='oh'){location.replace('orders.html');return;}tab=TABS.some(function(x){return x[0]===h;})?h:'dash';if(S)render();}
window.addEventListener('hashchange',route);
S=seed();route();render();load();
;try{if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)&&location.hostname!=='')navigator.serviceWorker.register('sw.js').catch(function(){});}catch(e){}

setTimeout(function(){liveRefresh();liveLoop();newsLoop();},1800);
})();
