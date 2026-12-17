/* ONE.A Workflow games: Chess (vs bot), UNO (vs bots), Shan Koe Mee (vs bots).
   Pure logic is exported for node tests; UI renders into a container element. */
(function () {
"use strict";
const t=(k,v)=>window.t?window.t(k,v):k;
const shuffle = a => { for (let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; };
/* Bot difficulty: Normal / Hard only, default Hard (bots must not be easy).
   A stored legacy "easy" value migrates to Normal. */
const DIFFICULTIES=["normal","hard"];
function getDifficulty(){
  try{const d=localStorage.getItem("wf_game_difficulty");
    if(d==="easy"){localStorage.setItem("wf_game_difficulty","normal");return "normal";}
    return DIFFICULTIES.includes(d)?d:"hard";}catch(e){return "hard";}
}
function setDifficulty(d){
  if(!DIFFICULTIES.includes(d))return getDifficulty();
  try{localStorage.setItem("wf_game_difficulty",d);}catch(e){}
  return d;
}


/* ===== around-the-table presentation helpers (logic above/below unchanged) ===== */
function fanBacks(n,cls){
  const shown=Math.min(n,8);
  let s='<span class="fan-backs '+(cls||"")+'" aria-hidden="true">';
  for(let i=0;i<shown;i++)s+='<span class="card-back" style="--i:'+i+';--n:'+shown+'"></span>';
  return s+"</span>";
}
function seatHtml(o){
  return '<div class="seat seat-'+o.pos+(o.active?" seat-active":"")+(o.winner?" seat-winner":"")+'">'
    +(o.cards||"")
    +'<div class="seat-plate"><span class="seat-avatar">'+o.initial+'</span>'
    +'<span class="seat-meta"><b>'+o.name+'</b><small>'+o.meta+'</small></span>'
    +(o.badge?'<span class="seat-badge">'+o.badge+'</span>':"")
    +"</div></div>";
}
function confettiHtml(){
  let s='<span class="confetti" aria-hidden="true">';
  for(let i=0;i<36;i++)s+='<i style="--x:'+(Math.random()*100).toFixed(1)+'%;animation-delay:'+(Math.random()*0.9).toFixed(2)+'s;--r:'+Math.floor(Math.random()*540-270)+'deg;--c:'+["#EF4303","#ffb300","#43a047","#1e88e5","#fdd835","#fff"][i%6]+'"></i>';
  return s+"</span>";
}
function winOverlayHtml(title,sub){
  return '<div class="win-overlay">'+confettiHtml()
    +'<div class="win-plate"><span class="win-star" aria-hidden="true">★</span><strong>'+title+"</strong>"
    +(sub?"<small>"+sub+"</small>":"")+"</div></div>";
}
function chipStackHtml(){
  return '<span class="chip-stack" aria-hidden="true"><i class="chip chip-orange"></i><i class="chip chip-black"></i><i class="chip chip-white"></i></span>';
}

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
/* Piece-square tables (white perspective, a8..h1) for positional play. */
const PST={
p:[0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
n:[-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
b:[-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
r:[0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
q:[-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
k:[-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]};
function evaluatePos(bd){
  let s=0;
  for(let i=0;i<64;i++){const p=bd[i];if(!p)continue;
    const pst=p.c==="w"?PST[p.t][i]:PST[p.t][(7-Math.floor(i/8))*8+(i%8)];
    s+=(p.c==="w"?1:-1)*(VAL[p.t]+pst);}
  return s;
}
function orderMoves(st,moves){
  return moves.map(m=>{
    const victim=st.bd[m.to],attacker=st.bd[m.from];
    let score=0;
    if(victim)score=10*VAL[victim.t]-VAL[attacker.t]/10; // MVV-LVA
    if(m.promo)score+=900;
    if(m.castle)score+=60;
    return {m,score};
  }).sort((a,b)=>b.score-a.score).map(x=>x.m);
}
const MATE=100000;
function alphaBeta(st,depth,alpha,beta,ply,deadline){
  const color=st.turn,moves=legalMoves(st,color);
  if(!moves.length){
    const k=st.bd.findIndex(q=>q&&q.t==="k"&&q.c===color);
    if(attacked(st.bd,k,color==="w"?"b":"w"))
      return color==="w"?-(MATE-ply):(MATE-ply); // checkmated side loses
    return 0; // stalemate
  }
  if(depth===0||Date.now()>deadline)return evaluatePos(st.bd);
  if(color==="w"){ // maximising
    let best=-Infinity;
    for(const m of orderMoves(st,moves)){
      best=Math.max(best,alphaBeta(applyMove(st,m),depth-1,alpha,beta,ply+1,deadline));
      alpha=Math.max(alpha,best);
      if(alpha>=beta)break;
    }
    return best;
  }
  let best=Infinity; // black minimising
  for(const m of orderMoves(st,moves)){
    best=Math.min(best,alphaBeta(applyMove(st,m),depth-1,alpha,beta,ply+1,deadline));
    beta=Math.min(beta,best);
    if(alpha>=beta)break;
  }
  return best;
}
function chessSearch(st,depth,deadline){
  const moves=orderMoves(st,legalMoves(st,"b"));
  let best=null,bestScore=Infinity,alpha=-Infinity,beta=Infinity;
  for(const m of moves){
    const score=alphaBeta(applyMove(st,m),depth-1,alpha,beta,1,deadline);
    if(score<bestScore){bestScore=score;best=m;}
    beta=Math.min(beta,bestScore);
  }
  return {move:best,score:bestScore};
}
function chessBotMove(st,difficulty){
  const diff=difficulty||getDifficulty();
  const moves=legalMoves(st,"b"); if(!moves.length)return null;
  if(diff!=="hard")return chessSearch(st,2,Date.now()+400).move; // Normal: depth 2
  /* Hard: iterative deepening to depth 4, ~800ms cap so phones stay responsive. */
  const deadline=Date.now()+800;
  let result=chessSearch(st,3,deadline);
  if(Date.now()<deadline-120){
    const deeper=chessSearch(st,4,deadline);
    if(deeper.move&&Date.now()<=deadline+60)result=deeper;
  }
  return result.move;
}
function renderChess(el,onScore){
  let st=chessInit(),sel=-1,over=false,lastMove=null,result="",youWon=false;
  function capturedBy(color){
    const start={p:8,n:2,b:2,r:2,q:1},now={p:0,n:0,b:0,r:0,q:0};
    const foe=color==="w"?"b":"w";
    for(const p of st.bd)if(p&&p.c===foe&&now[p.t]!==undefined)now[p.t]++;
    let s="";
    for(const tp of["q","r","b","n","p"])
      for(let i=0;i<Math.max(0,start[tp]-now[tp]);i++)
        s+='<span class="captured-piece '+foe+'">'+GLYPH[foe][tp]+"</span>";
    return s||'<span class="captured-none">—</span>';
  }
  function status(){
    const moves=legalMoves(st,st.turn);
    const k=st.bd.findIndex(q=>q&&q.t==="k"&&q.c===st.turn);
    const check=attacked(st.bd,k,st.turn==="w"?"b":"w");
    if(!moves.length){over=true;
      if(check){youWon=st.turn==="b";result=youWon?t("chess_mate_win"):t("chess_mate_lose");
        onScore&&onScore("chess",youWon?"win":"lose",youWon?100:0);}
      else result=t("chess_stalemate");
      return result;}
    return (st.turn==="w"?t("chess_your_turn"):t("chess_bot"))+(check?" — "+t("chess_check"):"");
  }
  function draw(){
    const msg=status();
    const hints=sel>=0?legalMoves(st,"w").filter(m=>m.from===sel).map(m=>m.to):[];
    const squares=st.bd.map((p,i)=>{
      const[x,y]=xy(i);
      const lm=lastMove&&(i===lastMove.from||i===lastMove.to);
      return '<div class="sq '+((x+y)%2?"dark":"light")+(i===sel?" sel":"")+(hints.includes(i)?" hint":"")+(lm?" last-move":"")+'" data-i="'+i+'">'
        +(p?'<span class="piece '+p.c+'">'+GLYPH[p.c][p.t]+"</span>":"")+"</div>";
    }).join("");
    el.innerHTML='<div class="game-scene chess-scene">'
      +'<div class="scene-head"><div><h3>'+t("chess_title")+'</h3><p>'+t("chess_hint")+"</p></div>"
      +'<span class="scene-status'+(over?" done":"")+'">'+msg+"</span></div>"
      +'<div class="table-wrap chess-table-wrap"><div class="wood-table">'
      +seatHtml({pos:"chess-top",name:t("bot_name",{n:1}),initial:"B",meta:t("chess_black"),
          active:!over&&st.turn==="b",winner:over&&!youWon&&result===t("chess_mate_lose"),
          cards:'<span class="captured-row"><small>'+t("captured")+"</small>"+capturedBy("b")+"</span>"})
      +'<div class="chess-frame"><div class="rank-labels">'+[8,7,6,5,4,3,2,1].map(n=>"<span>"+n+"</span>").join("")+"</div>"
      +'<div class="chess" id="chessBoard">'+squares+"</div>"
      +'<div class="coord-corner"></div><div class="file-labels">'+["a","b","c","d","e","f","g","h"].map(c=>"<span>"+c+"</span>").join("")+"</div></div>"
      +seatHtml({pos:"chess-bottom",name:t("you"),initial:"Y",meta:t("chess_white"),
          active:!over&&st.turn==="w",winner:over&&youWon,
          cards:'<span class="captured-row"><small>'+t("captured")+"</small>"+capturedBy("w")+"</span>"})
      +(over&&youWon?winOverlayHtml(result,t("table_win_sub")):"")
      +"</div></div>"
      +'<div class="scene-controls"><button class="btn table-btn primary" id="chessReset">'+t("new_game")+"</button></div>"
      +"</div>";
    el.querySelectorAll(".sq").forEach(sq=>sq.onclick=()=>{
      if(over||st.turn!=="w")return; const i=+sq.dataset.i;
      if(sel>=0){const m=legalMoves(st,"w").find(m=>m.from===sel&&m.to===i);
        if(m){st=applyMove(st,m);lastMove=m;sel=-1;draw();
          if(!over)setTimeout(()=>{const bm=chessBotMove(st);
            if(bm){st=applyMove(st,bm);lastMove=bm;}draw();},450);
          return;}}
      sel=(st.bd[i]&&st.bd[i].c==="w")?i:-1; draw();
    });
    el.querySelector("#chessReset").onclick=()=>{st=chessInit();sel=-1;over=false;lastMove=null;result="";youWon=false;draw();};
  }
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
function unoWildColour(hand){
  let best="red",bestN=-1;
  for(const c of UNO_COLORS){
    const n=hand.filter(x=>x.c===c).length;
    if(n>bestN){bestN=n;best=c;}
  }
  return best;
}
const unoCardPoints=c=>c.c==="wild"?50:["skip","reverse","+2"].includes(c.v)?20:+c.v;
/* ctx: {nextCount, minOpponentCount, difficulty}. Returns {index, colour} or null to draw. */
function unoBotChoose(hand,top,color,ctx){
  ctx=ctx||{};
  const diff=ctx.difficulty||getDifficulty();
  const playable=hand.map((c,i)=>({c,i})).filter(x=>unoPlayable(x.c,top,color));
  if(!playable.length)return null;
  const nextCount=ctx.nextCount==null?7:ctx.nextCount;
  const danger=nextCount<=2;               // next player about to win
  const scored=playable.map(({c,i})=>{
    let s=unoCardPoints(c);                // dump high-value cards
    const colourAfter=c.c==="wild"?unoWildColour(hand):c.c;
    s+=hand.filter(x=>x.c===colourAfter).length*4; // stay in own majority colour
    if(c.v==="+4")s+=danger?200:(hand.length<=2?60:-75);   // hold +4 until needed
    if(c.v==="wild")s+=danger?40:-55;                       // hold wild too
    if(c.v==="+2")s+=danger?150:25;
    if(c.v==="skip")s+=danger?130:20;
    if(c.v==="reverse")s+=danger?110:15;   // reverse away from a near-winner
    if(hand.length===1)s+=500;             // go out now
    if(diff==="normal")s+=Math.random()*35; // normal bots still slip up
    return {index:i,colour:colourAfter,score:s};
  }).sort((a,b)=>b.score-a.score);
  return {index:scored[0].index,colour:scored[0].colour};
}
function renderUno(el,onScore){
  let deck,hands,discard,color,turn,dir,over,choosingColor=null;
  let winner=-1,dealAnim=false,lastDiscard=0;
  function start(){
    deck=unoDeck();hands=[[],[],[],[]];
    for(let r=0;r<7;r++)for(let p=0;p<4;p++)hands[p].push(deck.pop());
    do{discard=[deck.pop()];}while(discard[0].c==="wild");
    color=discard[0].c;turn=0;dir=1;over=false;choosingColor=null;
    winner=-1;dealAnim=true;lastDiscard=discard.length;draw();
  }
  const top=()=>discard[discard.length-1];
  const label=c=>c.v==="skip"?"⊘":c.v==="reverse"?"⇄":c.v;
  function drawCard(p,n){for(let i=0;i<n;i++){if(!deck.length){const t=discard.pop();deck=shuffle(discard);discard=[t];}hands[p].push(deck.pop());}}
  function advance(steps){turn=((turn+dir*(steps||1))%4+4)%4;}
  function play(p,cardIdx,chosenColor){
    const card=hands[p].splice(cardIdx,1)[0]; discard.push(card);
    color=card.c==="wild"?(chosenColor||UNO_COLORS[Math.floor(Math.random()*4)]):card.c;
    if(!hands[p].length){over=true;winner=p;draw();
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
      const next=((p+dir)%4+4)%4;
      const ctx={nextCount:hands[next].length,
        minOpponentCount:Math.min(...hands.filter((_,x)=>x!==p).map(h=>h.length))};
      let choice=unoBotChoose(hand,top(),color,ctx);
      if(!choice){drawCard(p,1);
        choice=unoBotChoose(hand,top(),color,ctx);
        if(!choice){advance(1);draw();botTurn();return;}}
      play(p,choice.index,choice.colour);
    },650);
  }
  function doDraw(){
    drawCard(0,1);const c=hands[0][hands[0].length-1];
    if(unoPlayable(c,top(),color)){draw();}else{advance(1);draw();botTurn();}
  }
  function botSeat(p,pos){
    return seatHtml({pos,name:t("bot_name",{n:p}),initial:"B"+p,
      meta:t("uno_cards",{n:hands[p].length}),
      active:!over&&turn===p,winner:over&&winner===p,
      cards:fanBacks(hands[p].length,"uno-backs")});
  }
  function draw(){
    const msg=over?(winner===0?t("uno_win"):t("uno_lose",{n:winner}))
      :turn===0?t("uno_your_turn"):t("uno_bot_turn",{n:turn});
    const played=discard.length>lastDiscard; lastDiscard=discard.length;
    const hand=hands[0].map((c,i)=>{
      const playable=turn===0&&!over&&unoPlayable(c,top(),color);
      const mid=(hands[0].length-1)/2;
      return '<button class="pcard uno uno-'+c.c+(playable?" playable":"")+(dealAnim?" deal-in":"")
        +'" data-i="'+i+'" data-label="'+label(c)+'" style="--rot:'+((i-mid)*3.2).toFixed(1)+'deg;--lift:'
        +(Math.abs(i-mid)*2.2).toFixed(1)+'px;animation-delay:'+(i*45)+'ms" '
        +(playable?"":"disabled")+">"+'<span class="uno-oval"><span>'+label(c)+"</span></span></button>";
    }).join("");
    el.innerHTML='<div class="game-scene uno-scene">'
      +'<div class="scene-head"><div><h3>'+t("uno_title")+"</h3><p>"+t("uno_hint")+"</p></div>"
      +'<span class="scene-status'+(over?" done":"")+'">'+msg+"</span></div>"
      +'<div class="table-wrap"><div class="felt-table uno-table">'
      +botSeat(2,"top")+botSeat(3,"left")+botSeat(1,"right")
      +'<div class="table-centre uno-centre">'
      +'<span class="direction-arrow '+(dir===1?"cw":"ccw")+'" title="'+t("uno_direction")+'" aria-label="'+t("uno_direction")+'">'+(dir===1?"↻":"↺")+"</span>"
      +'<div class="pile-group"><button class="draw-pile" id="unoPile" '+(turn!==0||over?"disabled":"")
      +' aria-label="'+t("uno_draw")+'"><span class="card-back big"></span></button>'
      +"<small>"+t("draw_pile")+" · "+deck.length+"</small></div>"
      +'<div class="pile-group"><span class="pcard uno uno-'+color+" top-card"+(played?" played-in":"")
      +'" data-label="'+label(top())+'"><span class="uno-oval"><span>'+label(top())+"</span></span></span>"
      +"<small>"+t("uno_top")+"</small></div>"
      +'<span class="colour-chip"><i class="colour-dot uno-'+color+'"></i>'+t("uno_colour")+": <b>"+color+"</b></span>"
      +"</div>"
      +seatHtml({pos:"bottom",name:t("you"),initial:"Y",
          meta:t("uno_cards",{n:hands[0].length}),
          active:!over&&turn===0,winner:over&&winner===0,
          cards:'<div class="hand fan-hand uno-hand">'+hand+"</div>"})
      +(choosingColor!==null?'<div class="colour-chooser"><b>'+t("uno_choose_colour")+"</b><div>"
          +UNO_COLORS.map(c=>'<button class="colour-pick uno-'+c+'" data-color="'+c+'">'+c+"</button>").join("")
          +"</div></div>":"")
      +(over&&winner===0?winOverlayHtml(t("uno_win"),t("table_win_sub")):"")
      +"</div></div>"
      +'<div class="scene-controls"><button class="btn table-btn primary" id="unoDraw" '
      +(turn!==0||over?"disabled":"")+">"+t("uno_draw")+"</button>"
      +'<button class="btn table-btn" id="unoReset">'+t("new_game")+"</button>"
      +'<span class="score-corner">'+[1,2,3].map(p=>t("bot_name",{n:p})+": "+hands[p].length).join(" · ")+"</span></div>"
      +"</div>";
    dealAnim=false;
    el.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{
      const i=+b.dataset.i;
      if(hands[0][i].c==="wild"){choosingColor=i;draw();}
      else play(0,i);
    });
    el.querySelectorAll("[data-color]").forEach(b=>b.onclick=()=>{
      const i=choosingColor;choosingColor=null;play(0,i,b.dataset.color);});
    const db=el.querySelector("#unoDraw"); if(db)db.onclick=doDraw;
    const pile=el.querySelector("#unoPile"); if(pile)pile.onclick=doDraw;
    el.querySelector("#unoReset").onclick=start;
  }
  start();
}

/* ================= SHAN KOE MEE ================= */
const SUITS=["♠","♥","♦","♣"],RANKS=["A","2","3","4","5","6","7","8","9","10","J","Q","K"];
function shanDeck(){const d=[];for(const s of SUITS)for(const r of RANKS)d.push({s,r});return shuffle(d);}
const cardVal=c=>c.r==="A"?1:["10","J","Q","K"].includes(c.r)?0:+c.r;
const handVal=h=>h.reduce((a,c)=>a+cardVal(c),0)%10;
/* Optimal-ish draw/stand: natural 8/9 and 6-7 stand, 0-5 draw (third card
   can only help win-rate there). No betting round exists in this build —
   stakes are fixed 10 pts per bot — so strength play is draw/stand only. */
function shanBotDraw(hand,difficulty){
  if(hand.length>=3)return false;
  const v=handVal(hand),diff=difficulty||getDifficulty();
  if(v>=8)return false;                    // natural — never draw
  if(diff==="normal")return v<=4||(v===5&&Math.random()<0.7);
  return v<=5;                             // hard: textbook threshold
}
function renderShan(el,onScore){
  let points=100,deck,player,bots,phase="idle",result="",round=0,lastDelta=null,dealAnim=false;
  const cardHtml=(c,i)=>'<span class="pcard playing-card '+("♥♦".includes(c.s)?"red":"black")
    +(dealAnim?" deal-in":"")+'" style="animation-delay:'+((i||0)*90)+'ms">'
    +'<span class="card-corner">'+c.r+"<br>"+c.s+'</span><span class="card-pip">'+c.s+"</span>"
    +'<span class="card-corner flip">'+c.r+"<br>"+c.s+"</span></span>";
  const miniCards=h=>'<span class="mini-cards">'+h.map(c=>
    '<span class="mini-card '+("♥♦".includes(c.s)?"red":"black")+'">'+c.r+c.s+"</span>").join("")+"</span>";
  function deal(){
    if(points<=0)points=100;
    round++;lastDelta=null;dealAnim=true;
    deck=shanDeck();player=[deck.pop(),deck.pop()];
    bots=[0,1,2].map(()=>[deck.pop(),deck.pop()]);
    phase="play";result="";
    if(handVal(player)>=8){finish();return;} // natural 8/9
    draw();
  }
  function finish(){
    phase="done";
    bots=bots.map(h=>{while(shanBotDraw(h))h.push(deck.pop());return h;});
    const pv=handVal(player);let delta=0;
    const lines=bots.map((h,i)=>{const bv=handVal(h);
      if(pv>bv){delta+=10;return t("shan_bot_win",{n:i+1,v:bv});}
      if(pv<bv){delta-=10;return t("shan_bot_lose",{n:i+1,v:bv});}
      return t("shan_bot_draw",{n:i+1,v:bv});});
    points+=delta;lastDelta=delta;
    result=t("shan_you",{v:pv})+" · "+lines.join(" · ")+" → "+t("shan_points",{p:points});
    onScore&&onScore("shan",delta>0?"win":delta<0?"lose":"draw",delta);
    draw();
  }
  function botSeat(i,pos){
    const h=bots?bots[i]:null;
    let cards="",meta=t("waiting_deal"),badge="";
    if(h&&phase==="play"){cards=fanBacks(h.length,"shan-backs");meta=t("uno_cards",{n:h.length});}
    if(h&&phase==="done"){cards=miniCards(h);meta=t("points_value",{v:handVal(h)});
      if(player&&handVal(h)>handVal(player))badge="★";}
    return seatHtml({pos,name:t("bot_name",{n:i+1}),initial:"B"+(i+1),meta,badge,
      active:false,cards});
  }
  function draw(){
    const status=phase==="idle"?t("shan_ready")
      :phase==="play"?t("shan_your_cards",{v:handVal(player)})
      :lastDelta>0?t("shan_round_win"):lastDelta<0?t("shan_round_lose"):t("shan_round_draw");
    el.innerHTML='<div class="game-scene shan-scene">'
      +'<div class="scene-head"><div><h3>'+t("shan_title")+"</h3><p>"+t("shan_hint")+"</p></div>"
      +'<span class="scene-status'+(phase==="done"?" done":"")+'">'+status+"</span></div>"
      +'<div class="table-wrap"><div class="felt-table shan-table">'
      +botSeat(1,"top")+botSeat(0,"left")+botSeat(2,"right")
      +'<div class="table-centre shan-centre">'+chipStackHtml()
      +'<span class="pot-label">'+t("pot")+" · 30 "+t("pts")+"</span>"
      +'<small>'+(round?t("round_value",{n:round}):t("shan_ready"))+"</small></div>"
      +seatHtml({pos:"bottom",name:t("you"),initial:"Y",
          meta:player?t("points_value",{v:handVal(player)}):t("waiting_deal"),
          badge:phase==="done"&&lastDelta>0?"★":"",
          active:phase==="play",winner:phase==="done"&&lastDelta>0,
          cards:player?'<div class="hand fan-hand shan-hand">'
            +player.map((c,i)=>cardHtml(c,i)).join("")
            +'<span class="points-badge">'+handVal(player)+"</span></div>":""})
      +(phase==="done"&&lastDelta>0?winOverlayHtml(t("shan_round_win"),t("table_win_sub")):"")
      +"</div></div>"
      +(phase==="done"?'<p class="scene-result"><b>'+result+"</b></p>":"")
      +'<div class="scene-controls">'
      +(phase==="idle"?'<button class="btn table-btn primary" id="shanDeal">'+t("shan_deal")+"</button>":"")
      +(phase==="play"?'<button class="btn table-btn primary" id="shanDraw">'+t("shan_draw")+"</button>"
          +'<button class="btn table-btn" id="shanStand">'+t("shan_stand")+"</button>":"")
      +(phase==="done"?'<button class="btn table-btn primary" id="shanDeal">'+t("shan_next")+"</button>":"")
      +'<span class="score-corner">'+t("shan_points",{p:points})
      +(round?" · "+t("round_value",{n:round}):"")+"</span></div>"
      +"</div>";
    dealAnim=false;
    const d=el.querySelector("#shanDeal"); if(d)d.onclick=deal;
    const dr=el.querySelector("#shanDraw"); if(dr)dr.onclick=()=>{player.push(deck.pop());finish();};
    const st=el.querySelector("#shanStand"); if(st)st.onclick=finish;
  }
  draw();
}

const Games={renderChess,renderUno,renderShan,getDifficulty,setDifficulty,
  _chess:{chessInit,legalMoves,applyMove,chessBotMove,attacked,evaluatePos},
  _uno:{unoDeck,unoPlayable,unoBotChoose,unoWildColour},
  _shan:{shanDeck,handVal,shanBotDraw}};
if(typeof window!=="undefined")window.Games=Games;
if(typeof module!=="undefined"&&module.exports)module.exports=Games;
})();
