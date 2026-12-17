/* ONE.A Workflow games: Chess (vs bot), UNO (vs bots), Shan Koe Mee (vs bots).
   Pure logic is exported for node tests; UI renders into a container element. */
(function () {
"use strict";
const shuffle = a => { for (let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };

/* ================= CHESS ================= */
const VAL = {p:100,n:320,b:330,r:500,q:900,k:20000};
const GLYPH = {w:{k:"♔",q:"♕",r:"♖",b:"♗",n:"♘",p:"♙"},b:{k:"♚",q:"♛",r:"♜",b:"♝",n:"♞",p:"♟"}};
function chessInit(){
  const back=["r","n","b","q","k","b","n","r"], bd=new Array(64).fill(null);
  back.forEach((t,i)=>{bd[i]={t,c:"b"};bd[56+i]={t,c:"w"};bd[8+i]={t:"p",c:"b"};bd[48+i]={t:"p",c:"w"};});
  return {bd,turn:"w",castling:{wK:1,wQ:1,bK:1,bQ:1},ep:-1,half:0};
}
const xy=i=>[i%8,Math.floor(i/8)], idx=(x,y)=>y*8+x, inside=(x,y)=>x>=0&&x<8&&y>=0&&y<8;
function attacked(bd,sq,by){
  const [x,y]=xy(sq);
  const pd = by==="w"?1:-1; // white pawns attack upward (y-1), so attacker sits at y+1
  for(const dx of[-1,1]){const ax=x+dx,ay=y+pd; if(inside(ax,ay)){const p=bd[idx(ax,ay)]; if(p&&p.c===by&&p.t==="p")return true;}}
  for(const [dx,dy] of [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]){
    const ax=x+dx,ay=y+dy; if(inside(ax,ay)){const p=bd[idx(ax,ay)]; if(p&&p.c===by&&p.t==="n")return true;}}
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(!dx&&!dy)continue;
    const ax=x+dx,ay=y+dy; if(inside(ax,ay)){const p=bd[idx(ax,ay)]; if(p&&p.c===by&&p.t==="k")return true;}}
  const rays=[[[1,0],[-1,0],[0,1],[0,-1],"rq"],[[1,1],[1,-1],[-1,1],[-1,-1],"bq"]];
  for(const group of rays){const types=group[4];
    for(let d=0;d<4;d++){let ax=x,ay=y;const[dx,dy]=group[d];
      while(true){ax+=dx;ay+=dy;if(!inside(ax,ay))break;const p=bd[idx(ax,ay)];
        if(p){if(p.c===by&&types.includes(p.t))return true;break;}}}}
  return false;
}
function pseudoMoves(st,i){
  const bd=st.bd,p=bd[i]; if(!p)return[]; const[x,y]=xy(i),mv=[];
  const add=(to,extra)=>mv.push(Object.assign({from:i,to},extra||{}));
  if(p.t==="p"){
    const dir=p.c==="w"?-1:1,start=p.c==="w"?6:1,last=p.c==="w"?0:7;
    const one=idx(x,y+dir);
    if(inside(x,y+dir)&&!bd[one]){add(one,{promo:y+dir===last});
      const two=idx(x,y+2*dir); if(y===start&&!bd[two])add(two,{double:true});}
    for(const dx of[-1,1]){const ax=x+dx,ay=y+dir;if(!inside(ax,ay))continue;const to=idx(ax,ay),q=bd[to];
      if(q&&q.c!==p.c)add(to,{promo:ay===last});
      else if(to===st.ep)add(to,{epCapture:true});}
  } else if(p.t==="n"||p.t==="k"){
    const ds=p.t==="n"?[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]
                      :[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
    for(const[dx,dy]of ds){const ax=x+dx,ay=y+dy;if(!inside(ax,ay))continue;
      const q=bd[idx(ax,ay)]; if(!q||q.c!==p.c)add(idx(ax,ay));}
    if(p.t==="k"){ // castling
      const home=p.c==="w"?60:4, foe=p.c==="w"?"b":"w";
      if(i===home&&!attacked(bd,i,foe)){
        const K=p.c==="w"?st.castling.wK:st.castling.bK, Q=p.c==="w"?st.castling.wQ:st.castling.bQ;
        if(K&&!bd[home+1]&&!bd[home+2]&&bd[home+3]&&bd[home+3].t==="r"
           &&!attacked(bd,home+1,foe)&&!attacked(bd,home+2,foe))add(home+2,{castle:"K"});
        if(Q&&!bd[home-1]&&!bd[home-2]&&!bd[home-3]&&bd[home-4]&&bd[home-4].t==="r"
           &&!attacked(bd,home-1,foe)&&!attacked(bd,home-2,foe))add(home-2,{castle:"Q"});
      }
    }
  } else {
    let ds=[]; if(p.t==="r"||p.t==="q")ds=ds.concat([[1,0],[-1,0],[0,1],[0,-1]]);
    if(p.t==="b"||p.t==="q")ds=ds.concat([[1,1],[1,-1],[-1,1],[-1,-1]]);
    for(const[dx,dy]of ds){let ax=x,ay=y;while(true){ax+=dx;ay+=dy;if(!inside(ax,ay))break;
      const q=bd[idx(ax,ay)]; if(!q)add(idx(ax,ay)); else{if(q.c!==p.c)add(idx(ax,ay));break;}}}
  }
  return mv;
}
function applyMove(st,m){
  const s={bd:st.bd.slice(),turn:st.turn==="w"?"b":"w",
           castling:Object.assign({},st.castling),ep:-1,half:st.half+1};
  const p=s.bd[m.from];
  if(m.epCapture)s.bd[idx(m.to%8,Math.floor(m.from/8))]=null;
  s.bd[m.to]=m.promo?{t:"q",c:p.c}:p; s.bd[m.from]=null;
  if(m.castle==="K"){const h=p.c==="w"?60:4;s.bd[h+1]=s.bd[h+3];s.bd[h+3]=null;}
  if(m.castle==="Q"){const h=p.c==="w"?60:4;s.bd[h-1]=s.bd[h-4];s.bd[h-4]=null;}
  if(m.double)s.ep=(m.from+m.to)/2;
  if(p.t==="k"){if(p.c==="w"){s.castling.wK=0;s.castling.wQ=0;}else{s.castling.bK=0;s.castling.bQ=0;}}
  if(m.from===63||m.to===63)s.castling.wK=0; if(m.from===56||m.to===56)s.castling.wQ=0;
  if(m.from===7||m.to===7)s.castling.bK=0;   if(m.from===0||m.to===0)s.castling.bQ=0;
  return s;
}
function legalMoves(st,color){
  const out=[];
  for(let i=0;i<64;i++){const p=st.bd[i]; if(!p||p.c!==color)continue;
    for(const m of pseudoMoves(st,i)){
      const s2=applyMove(st,m), k=s2.bd.findIndex(q=>q&&q.t==="k"&&q.c===color);
      if(!attacked(s2.bd,k,color==="w"?"b":"w"))out.push(m);
    }}
  return out;
}
function evaluate(bd){let s=0;for(const p of bd)if(p)s+=(p.c==="w"?1:-1)*VAL[p.t];return s;}
function chessBotMove(st){
  const moves=legalMoves(st,"b"); if(!moves.length)return null;
  let best=null,bestScore=Infinity;
  for(const m of shuffle(moves.slice())){
    const s2=applyMove(st,m);
    let score=evaluate(s2.bd);
    if(!legalMoves(s2,"w").length){
      const k=s2.bd.findIndex(q=>q&&q.t==="k"&&q.c==="w");
      score=attacked(s2.bd,k,"b")?-99999:0; // mate or stalemate
    }
    if(score<bestScore){bestScore=score;best=m;}
  }
  return best;
}
function renderChess(el,onScore){
  let st=chessInit(),sel=-1,over=false;
  el.innerHTML=`<h3>♟️ Chess — မင်း အဖြူ (White) vs Bot အမည်း</h3>
    <p class="muted small">အကွက်ကို နှိပ်ပြီး ရွှေ့ပါ။ Promotion = Queen အလိုအလျောက်။</p>
    <div id="chessMsg"></div><div class="chess" id="chessBoard"></div>
    <button class="btn dark" id="chessReset">အသစ်ပြန်စ</button>`;
  const board=el.querySelector("#chessBoard"),msg=el.querySelector("#chessMsg");
  function status(){
    const moves=legalMoves(st,st.turn);
    const k=st.bd.findIndex(q=>q&&q.t==="k"&&q.c===st.turn);
    const check=attacked(st.bd,k,st.turn==="w"?"b":"w");
    if(!moves.length){over=true;
      if(check){const win=st.turn==="b";msg.innerHTML=win?"🏆 Checkmate — မင်းနိုင်ပြီ!":"💀 Checkmate — Bot နိုင်သွားပြီ";
        onScore&&onScore("chess",win?"win":"lose",win?100:0);}
      else msg.textContent="🤝 Stalemate — သရေ";
      return;}
    msg.textContent=(st.turn==="w"?"မင်းအလှည့်":"Bot စဉ်းစားနေတယ်…")+(check?" — Check! ⚠️":"");
  }
  function draw(){
    const hints=sel>=0?legalMoves(st,"w").filter(m=>m.from===sel).map(m=>m.to):[];
    board.innerHTML=st.bd.map((p,i)=>{
      const[x,y]=xy(i);
      return `<div class="sq ${(x+y)%2?"dark":"light"} ${i===sel?"sel":""} ${hints.includes(i)?"hint":""}" data-i="${i}">${p?GLYPH[p.c][p.t]:""}</div>`;
    }).join("");
    board.querySelectorAll(".sq").forEach(sq=>sq.onclick=()=>{
      if(over||st.turn!=="w")return; const i=+sq.dataset.i;
      if(sel>=0){const m=legalMoves(st,"w").find(m=>m.from===sel&&m.to===i);
        if(m){st=applyMove(st,m);sel=-1;draw();status();
          if(!over)setTimeout(()=>{const bm=chessBotMove(st);
            if(bm)st=applyMove(st,bm);draw();status();},450);
          return;}}
      sel=(st.bd[i]&&st.bd[i].c==="w")?i:-1; draw();
    });
    status();
  }
  el.querySelector("#chessReset").onclick=()=>{st=chessInit();sel=-1;over=false;draw();};
  draw();
}

/* ================= UNO ================= */
const UNO_COLORS=["red","blue","green","yellow"];
function unoDeck(){
  const d=[];
  for(const c of UNO_COLORS){d.push({c,v:"0"});
    for(let n=1;n<=9;n++){d.push({c,v:String(n)});d.push({c,v:String(n)});}
    for(const v of["skip","reverse","+2"]){d.push({c,v});d.push({c,v});}}
  for(let i=0;i<4;i++){d.push({c:"wild",v:"wild"});d.push({c:"wild",v:"+4"});}
  return shuffle(d);
}
const unoPlayable=(card,top,color)=>card.c==="wild"||card.c===color||card.v===top.v;
function renderUno(el,onScore){
  let deck,hands,discard,color,turn,dir,over,choosingColor=null;
  function start(){
    deck=unoDeck();hands=[[],[],[],[]];
    for(let r=0;r<7;r++)for(let p=0;p<4;p++)hands[p].push(deck.pop());
    do{discard=[deck.pop()];}while(discard[0].c==="wild");
    color=discard[0].c;turn=0;dir=1;over=false;choosingColor=null;draw();
  }
  const top=()=>discard[discard.length-1];
  const label=c=>c.v==="skip"?"⊘":c.v==="reverse"?"⇄":c.v;
  function drawCard(p,n){for(let i=0;i<n;i++){if(!deck.length){const t=discard.pop();deck=shuffle(discard);discard=[t];}hands[p].push(deck.pop());}}
  function advance(steps){turn=((turn+dir*(steps||1))%4+4)%4;}
  function play(p,cardIdx,chosenColor){
    const card=hands[p].splice(cardIdx,1)[0]; discard.push(card);
    color=card.c==="wild"?(chosenColor||UNO_COLORS[Math.floor(Math.random()*4)]):card.c;
    if(!hands[p].length){over=true;draw();
      el.querySelector("#unoMsg").textContent=p===0?"🏆 UNO — မင်းနိုင်ပြီ!":"💀 Bot "+p+" နိုင်သွားပြီ";
      onScore&&onScore("uno",p===0?"win":"lose",p===0?100:0);return;}
    let skip=1;
    if(card.v==="reverse"){dir*=-1;skip=1;}
    if(card.v==="skip")skip=2;
    if(card.v==="+2"){const n=((turn+dir)%4+4)%4;drawCard(n,2);skip=2;}
    if(card.v==="+4"){const n=((turn+dir)%4+4)%4;drawCard(n,4);skip=2;}
    advance(skip); draw(); botTurn();
  }
  function botTurn(){
    if(over||turn===0)return;
    setTimeout(()=>{if(over)return;const p=turn,hand=hands[p];
      let i=hand.findIndex(c=>unoPlayable(c,top(),color));
      if(i<0){drawCard(p,1);i=hand.length-1;
        if(!unoPlayable(hand[i],top(),color)){advance(1);draw();botTurn();return;}}
      play(p,i);
    },650);
  }
  function draw(){
    el.innerHTML=`<h3>🃏 UNO — မင်း vs Bot ၃ ယောက်</h3>
      <div id="unoMsg">${over?"":turn===0?"မင်းအလှည့် — တူတဲ့ အရောင်/နံပါတ် ချပါ":"Bot "+turn+" အလှည့်…"}</div>
      <p>အပေါ်ဆုံးကတ်: <span class="pcard uno uno-${color}" style="display:inline-flex;vertical-align:middle">${label(top())}</span>
      &nbsp; လက်ရှိ အရောင်: <b>${color}</b></p>
      <p class="muted">${[1,2,3].map(p=>"Bot "+p+": "+hands[p].length+" ကတ်").join(" · ")}</p>
      <div class="hand">${hands[0].map((c,i)=>
        `<button class="pcard uno uno-${c.c}" data-i="${i}" ${turn!==0||over||!unoPlayable(c,top(),color)?"disabled":""}>${label(c)}</button>`).join("")}</div>
      ${choosingColor!==null?`<p>အရောင်ရွေးပါ: ${UNO_COLORS.map(c=>`<button class="btn" data-color="${c}">${c}</button>`).join(" ")}</p>`:""}
      <div class="row gap"><button class="btn dark" id="unoDraw" ${turn!==0||over?"disabled":""}>ကတ်ဆွဲမယ် Draw</button>
      <button class="btn ghost" id="unoReset">အသစ်ပြန်စ</button></div>`;
    el.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{
      const i=+b.dataset.i;
      if(hands[0][i].c==="wild"){choosingColor=i;draw();}
      else play(0,i);
    });
    el.querySelectorAll("[data-color]").forEach(b=>b.onclick=()=>{
      const i=choosingColor;choosingColor=null;play(0,i,b.dataset.color);});
    const db=el.querySelector("#unoDraw");
    if(db)db.onclick=()=>{drawCard(0,1);const c=hands[0][hands[0].length-1];
      if(unoPlayable(c,top(),color)){draw();}else{advance(1);draw();botTurn();}};
    el.querySelector("#unoReset").onclick=start;
  }
  start();
}

/* ================= SHAN KOE MEE ================= */
const SUITS=["♠","♥","♦","♣"],RANKS=["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
function shanDeck(){const d=[];for(const s of SUITS)for(const r of RANKS)d.push({s,r});return shuffle(d);}
const cardVal=c=>c.r==="A"?1:["10","J","Q","K"].includes(c.r)?0:+c.r;
const handVal=h=>h.reduce((a,c)=>a+cardVal(c),0)%10;
function renderShan(el,onScore){
  let points=100,deck,player,bots,phase="idle",result="";
  const cardHtml=c=>`<span class="pcard ${"♥♦".includes(c.s)?"red":"black"}"><span>${c.r}${c.s}</span><span style="align-self:flex-end">${c.r}${c.s}</span></span>`;
  function deal(){
    if(points<=0)points=100;
    deck=shanDeck();player=[deck.pop(),deck.pop()];
    bots=[0,1,2].map(()=>[deck.pop(),deck.pop()]);
    phase="play";result="";
    if(handVal(player)>=8){finish();return;} // natural 8/9
    draw();
  }
  function finish(){
    phase="done";
    bots=bots.map(h=>{while(handVal(h)<=5&&h.length<3)h.push(deck.pop());return h;});
    const pv=handVal(player);let delta=0;
    const lines=bots.map((h,i)=>{const bv=handVal(h);
      if(pv>bv){delta+=10;return `Bot ${i+1}: ${bv} — မင်းနိုင် +10`;}
      if(pv<bv){delta-=10;return `Bot ${i+1}: ${bv} — မင်းရှုံး −10`;}
      return `Bot ${i+1}: ${bv} — သရေ`;});
    points+=delta;
    result=`မင်း ${pv} မှတ် · `+lines.join(" · ")+` → Points: ${points}`;
    onScore&&onScore("shan",delta>0?"win":delta<0?"lose":"draw",delta);
    draw();
  }
  function draw(){
    el.innerHTML=`<h3>🎴 Shan Koe Mee ရှမ်းကိုးမီး — vs Bot ၃ ယောက်</h3>
      <p class="muted small">၂ ကတ် ပေါင်း ၈/၉ = Natural။ ၅ နှင့်အောက်ဆို တတိယကတ် ဆွဲလို့ရတယ်။ J/Q/K/10 = 0၊ A = 1။ Points: <b>${points}</b></p>
      ${phase==="idle"?`<button class="btn primary" id="shanDeal">ကတ်ဝေမယ် Deal</button>`:""}
      ${player?`<p>မင်းကတ် (${handVal(player)} မှတ်)</p><div class="hand">${player.map(cardHtml).join("")}</div>`:""}
      ${phase==="play"?`<div class="row gap">
        <button class="btn primary" id="shanDraw">နောက်တစ်ကတ် ဆွဲမယ်</button>
        <button class="btn dark" id="shanStand">ဒီအတိုင်း Stand</button></div>`:""}
      ${phase==="done"?`<p>${bots.map((h,i)=>"Bot "+(i+1)+": "+h.map(c=>c.r+c.s).join(" ")+" ("+handVal(h)+")").join("<br>")}</p>
        <p><b>${result}</b></p><button class="btn primary" id="shanDeal">နောက်တစ်ပွဲ</button>`:""}`;
    const d=el.querySelector("#shanDeal"); if(d)d.onclick=deal;
    const dr=el.querySelector("#shanDraw"); if(dr)dr.onclick=()=>{player.push(deck.pop());finish();};
    const st=el.querySelector("#shanStand"); if(st)st.onclick=finish;
  }
  draw();
}

const Games={renderChess,renderUno,renderShan,
  _chess:{chessInit,legalMoves,applyMove,chessBotMove,attacked},
  _uno:{unoDeck,unoPlayable},_shan:{shanDeck,handVal}};
if(typeof window!=="undefined")window.Games=Games;
if(typeof module!=="undefined"&&module.exports)module.exports=Games;
})();
