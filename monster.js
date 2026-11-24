// ---------- monster AI (host only) ----------
const cell=(x,z)=>(z/C|0)*W+(x/C|0);
const pass=(x,y)=>{const k=MAP[y]&&MAP[y][x];return!!k&&k!='#'&&k!='%'&&k!='T'&&!(k=='D'&&!DOPEN)&&!(k=='L'&&isLocked(CFL,x,y))&&!((k=='d'||k=='e')&&isShut(CFL,x,y))};
const solid=(x,z)=>{const c=x/C|0,r=z/C|0;return r<0||c<0||r>=H||c>=W||!pass(c,r)};
function segX(ax,az,bx,bz,s){const o=(px,pz,qx,qz,rx,rz)=>(qx-px)*(rz-pz)-(qz-pz)*(rx-px);return o(ax,az,bx,bz,s[0],s[1])*o(ax,az,bx,bz,s[2],s[3])<0&&o(s[0],s[1],s[2],s[3],ax,az)*o(s[0],s[1],s[2],s[3],bx,bz)<0}
function dseg(px,pz,s){const vx=s[2]-s[0],vz=s[3]-s[1],t=Math.max(0,Math.min(1,((px-s[0])*vx+(pz-s[1])*vz)/(vx*vx+vz*vz)));return Math.hypot(px-(s[0]+vx*t),pz-(s[1]+vz*t))}
function los(ax,az,bx,bz){const d=Math.hypot(bx-ax,bz-az),n=d/.5|0;for(let i=1;i<n;i++)if(solid(ax+(bx-ax)*i/n,az+(bz-az)*i/n))return false;
 for(const dd of DOORS)if(dd.open&&!dd.broken&&dd.f==CFL&&segX(ax,az,bx,bz,dd.sg))return false;   // an open door leaf can hide you
 return true}
const passF=(f,x,y)=>{const k=MAPS[f]&&MAPS[f][y]&&MAPS[f][y][x];return!!k&&k!='#'&&k!='%'&&k!='T'&&!(k=='D'&&!DOPEN)};   // the monster can path through locked doors - it breaks them open
const inLockedRoom=(f,c,r)=>LOCKROOM&&LOCKS.some(l=>!l.open)&&f==LOCKROOM.f&&c>=LOCKROOM.c0&&c<=LOCKROOM.c1&&r>=LOCKROOM.r0&&r<=LOCKROOM.r1;
function rtOf(f,x,z){const c=x/C|0,r=z/C|0,mp=MAPS[f];if(mp&&mp[r]&&mp[r][c]==',')return'yard';for(const o of RS[f]||[])if(c>=o.c0&&c<=o.c1&&r>=o.r0&&r<=o.r1)return o.t;return'hall'}
function nextPt(x,z,f,tx,tz,tf){const N=W*H,sc_=cell(x,z),tc=cell(tx,tz),key=(ff,c)=>ff*N+c,start=key(f,sc_),goal=key(tf,tc);if(start==goal||!(tc>=0&&tc<N&&sc_>=0&&sc_<N)||!MAPS[tf]||!MAPS[f])return[tx,tz];   // never path outside the map
 const lockOK=inLockedRoom(tf,tc%W,tc/W|0);   // only goes through a locked door when its target is inside that room
 const prev=new Map([[goal,-1]]),q=[goal];
 for(let i=0;i<q.length&&!prev.has(start);i++){const k=q[i],ff=k/N|0,c=k%N,cx=c%W,cy=c/W|0,nb=[];
  for(const[dx,dy]of D)if(passF(ff,cx+dx,cy+dy)&&(lockOK||!(MAPS[ff][cy+dy][cx+dx]=='L'&&isLocked(ff,cx+dx,cy+dy))))nb.push(key(ff,(cy+dy)*W+cx+dx));
  if(MAPS[ff][cy][cx]=='R')for(const o of[ff-1,ff+1])if(MAPS[o]&&MAPS[o][cy][cx]=='R')nb.push(key(o,c));
  for(const n of nb)if(!prev.has(n)){prev.set(n,k);q.push(n)}}
 let n=prev.get(start);if(n==null||n<0)return[tx,tz];
 for(let g=0;g<3&&n%N==sc_;g++){const nx=prev.get(n);if(nx==null||nx<0)return[tx,tz];n=nx}   // skip floor-switch edges (same cell, other floor)
 const c=n%N;return ctr(c%W,c/W|0)}
function randCell(near){for(let k=0;k<50;k++){const c=near?Math.max(1,Math.min(W-2,(near[0]/C|0)+(rnd()*7-3|0))):1+rnd()*(W-2)|0,r=near?Math.max(1,Math.min(H-2,(near[1]/C|0)+(rnd()*7-3|0))):1+rnd()*(H-2)|0;if(pass(c,r)&&MAP[r][c]!=','&&!inLockedRoom(CFL,c,r))return ctr(c,r)}return spawn}
function facing(p,x,z){const dx=x-p.x,dz=z-p.z;return(-Math.sin(p.ry)*dx-Math.cos(p.ry)*dz)/(Math.hypot(dx,dz)||1)}
// players bracing a shut door (host stamps p.hdi/p.hdt while they hold SPACE); a break-through throws them back
const holdersOf=di=>Object.values(P).filter(p=>!p.down&&p.hdi===di&&p.hdt!=null&&(M.age||0)-p.hdt<.35);
function ragdoll(p,fx,fz){const d=Math.hypot(fx,fz)||1;p.rgn=(p.rgn||0)+1;p.rgx=fx/d;p.rgz=fz/d;p.hdi=null}
function nab(p,v){p.down=1;p.jv=v;p.rp=0;p.hid=0;p.cg=(p.cg||0)+1}
function pickVent(ex){const up=Object.values(P).filter(p=>!p.down);
 if(up.length&&rnd()<.3){const q=up[rnd()*up.length|0],vf=vents.filter(v=>v!==ex&&v[2]==q.f);if(vf.length)return vf.reduce((a,b)=>Math.hypot(a[0]-q.x,a[1]-q.z)<Math.hypot(b[0]-q.x,b[1]-q.z)?a:b)}let c=vents.filter(v=>v!==ex&&up.every(p=>p.f!=v[2]||Math.hypot(p.x-v[0],p.z-v[1])>10));if(!c.length)c=vents.filter(v=>v!==ex);return c[rnd()*c.length|0]}
// pick a spot AHEAD of a player who hasn't noticed the monster: out of their sight, reachable before them, ideally by a corner
// walking distance (metres) over the real floor plan from a point to every cell; -1 = unreachable. Doors count as passable (it opens them)
function bfsD(x,z){const n=W*H,d=new Int16Array(n).fill(-1),s=cell(x,z);if(s<0||s>=n)return d;d[s]=0;const q=[s];
 for(let i=0;i<q.length;i++){const k=q[i],cx=k%W,cy=k/W|0;for(const[a,b]of D){const nx=cx+a,ny=cy+b;if(nx<0||ny<0||nx>=W||ny>=H)continue;const nk=ny*W+nx;if(d[nk]<0&&passF(M.f,nx,ny)){d[nk]=d[k]+1;q.push(nk)}}}
 return d}
function planAmbush(p){const fx=-Math.sin(p.ry),fz=-Math.cos(p.ry),pc=p.x/C|0,pr=p.z/C|0,AS=HS.wSpeed*1.5;let best=null,bs=-1e9;
 const d0=bfsD(M.x,M.z),mv=vents.filter(v=>(v[2]||0)==M.f),v1=mv.length?mv.reduce((a,b)=>Math.hypot(a[0]-M.x,a[1]-M.z)<Math.hypot(b[0]-M.x,b[1]-M.z)?a:b):null,e1=v1?d0[cell(v1[0],v1[1])]*C:-1,dv=new Map();
 for(let dc=-7;dc<=7;dc++)for(let dr=-7;dr<=7;dr++){const c=pc+dc,r=pr+dr;if(c<1||r<1||c>=W-1||r>=H-1||!MAP[r]||MAP[r][c]!='.'||inLockedRoom(CFL,c,r))continue;
  const q=ctr(c,r),ex=q[0]-p.x,ez=q[1]-p.z,dp=Math.hypot(ex,ez);if(dp<6||dp>26)continue;
  const ah=(ex*fx+ez*fz)/dp;if(ah<.25)continue;
  if(los(p.x,p.z,q[0],q[1]))continue;
  const dw=d0[r*W+c];let tt=dw<0||dp>18?1e9:dw*C/AS,uv=null,bonus=0;   // far spots (18-26 m) are only worth it if it can vent there
  if(v1&&e1>=0){let b2=1e9,v2=null;   // it can also cut through the vents: walk to one, vanish, and climb out near the spot
   for(const v of mv){if(v===v1)continue;const d=Math.hypot(v[0]-q[0],v[1]-q[1]);if(d<b2&&Math.hypot(v[0]-p.x,v[1]-p.z)>7){b2=d;v2=v}}
   if(v2){const k2=v2[0]+','+v2[1];let dd=dv.get(k2);if(!dd){dd=bfsD(v2[0],v2[1]);dv.set(k2,dd)}const w2=dd[r*W+c];
    if(w2>=0){const tv=(e1+w2*C)/AS+4;if(tv<tt-1.5){tt=tv;uv=[v1,v2];bonus=1.5+(w2*C<8?.8:0)}}}}
  if(tt>=1e8||(uv?tt-3:tt)+1.2>dp/3.4)continue;   // via a vent it may arrive a little late: the ambush simply waits for the player to come to it
  let w=0;for(const[a,b]of D)if(!pass(c+a,r+b))w++;
  const sc=ah*4+w*1.2+bonus-tt*.25-Math.abs(dp-11)*.15;if(sc>bs){bs=sc;best={q,uv}}}
 if(!best){M.ac=5;return false}
 M.ac=45+rnd()*30;M.st='ambush';M.amb={x:best.q[0],z:best.q[1],ph:0,t:0,lx:p.x,lz:p.z,v:best.uv?1:0};M.tx=best.q[0];M.tz=best.q[1];M.tf=0;M.xf=null;M.t=0;
 if(best.uv){M.vs='walk';M.vc=best.uv[0];M.vn=best.uv[1]}
 return true}
// the hiding spot (closet/bed/tub/curtain) nearest to where it last saw someone, skipping ones already checked
function pickHide(){const hs=[...closets,...BEDS.map(b=>[b[0],b[1],b[2]])],ck=M.ck||[],k=M.lk;if(!k)return null;let best=null,bd=1e9;
 for(const h of hs){if((h[2]||0)!=M.f||ck.some(c=>c[0]==h[0]&&c[1]==h[1]))continue;const d=Math.hypot(h[0]-k[0],h[1]-k[1]);if(d<16&&d<bd){bd=d;best=h}}
 return best}
// the finale escalates: a little faster and sharper-eared with each fuse, and more once the generator is running
const esc=()=>HS.finale===0?1:1+F.slice(0,HS.fuses).filter(x=>x).length/Math.max(1,HS.fuses)*.06+((HS.obj?GEN:F.slice(0,HS.fuses).every(x=>x))?.1:0);
// scripted scares: every minute or two, while it is calm, the house itself unsettles one player (window figure, a door slamming behind them, a crash elsewhere)
function scare(k,p){const m=M,pf=Math.round((p.y||0)/FH);if(pf!=m.f)return false;
 if(k==0){const c=WIN.map((w,i)=>[w,i]).filter(([w])=>w[2]==GF&&pf==GF&&Math.hypot(w[0]-p.x,w[1]-p.z)<8&&Math.hypot(w[0]-p.x,w[1]-p.z)>2.5&&facing(p,w[0],w[1])>.35&&los(p.x,p.z,w[0]-w[3]*1.2,w[1]-w[4]*1.2));
  if(!c.length)return false;const[w,i]=c[rnd()*c.length|0];m.ev={n:(m.ev?m.ev.n:0)+1,x:w[0],z:w[1],k:17,i};return true}
 if(k==1){const c=DOORS.filter(d=>d.f==m.f&&d.open&&!d.broken&&Math.hypot(d.x-p.x,d.z-p.z)>3&&Math.hypot(d.x-p.x,d.z-p.z)<7&&facing(p,d.x,d.z)<-.25);
  if(!c.length)return false;const d=c[rnd()*c.length|0];d.open=0;m.ev={n:(m.ev?m.ev.n:0)+1,x:d.x,z:d.z,k:18};
  if((m.st=='patrol'||m.st=='search')&&Math.hypot(d.x-m.x,d.z-m.z)<14){m.st='invest';m.tx=d.x;m.tz=d.z;m.t=0;m.tf=0;m.xf=null}return true}   // the bang is loud: a close monster comes to look
 if(k==3){const c=DOORS.filter(d=>{if(d.f!=m.f||d.open||d.broken)return false;const dd=Math.hypot(d.x-p.x,d.z-p.z);if(dd<3.5||dd>9||facing(p,d.x,d.z)<.5)return false;return los(p.x,p.z,d.x+(p.x-d.x)/dd*2.3,d.z+(p.z-d.z)/dd*2.3)});   // a closed door ahead of you swings open by itself
  if(!c.length)return false;const d=c[rnd()*c.length|0];d.open=1;m.ev={n:(m.ev?m.ev.n:0)+1,x:d.x,z:d.z,k:7};return true}
 for(let t=0;t<8;t++){const q=randCell([p.x,p.z]),d=Math.hypot(q[0]-p.x,q[1]-p.z);if(d>6){m.ev={n:(m.ev?m.ev.n:0)+1,x:q[0],z:q[1],k:19};return true}}return false}
function director(dt,ps){const m=M;if(HS.scares===0)return;m.sct=(m.sct==null?40+rnd()*30:m.sct)-dt;if(m.sct>0)return;
 if(m.vs||['chase','wind','lunge','recover','rise','stare','loom','closet','check','ambush'].includes(m.st)){m.sct=8;return}
 const up=ps.filter(p=>!p.down&&!p.hid);if(!up.length){m.sct=10;return}
 const p=up[rnd()*up.length|0];
 for(const k of[0,1,2,3].sort(()=>rnd()-.5))if(scare(k,p)){m.sct=(65+rnd()*55)*(HS.finale!==0&&GEN?.6:1);m.rmc=Math.max(m.rmc||0,20);return}
 m.sct=12}
// room moments: a one-off scripted event the first time a player walks into a particular kind of room (never while the monster is busy, never two at once)
const roomOf=(f,x,z)=>{const c=x/C|0,r=z/C|0;for(const o of RS[f]||[])if(c>=o.c0&&c<=o.c1&&r>=o.r0&&r<=o.r1)return o;return null};
const RMOM={nursery:{p:.7,s:'lull',fl:1},bath:{p:.55,s:'tap',fl:1},kitchen:{p:.55,s:'pans',loud:1,far:1},library:{p:.55,s:'books',loud:1,far:1},chapel:{p:.7,s:'bell',loud:1,off:6},
 bedroom:{p:.4,s:'clock'},living:{p:.5,s:'radio',fl:1},storage:{p:.5,s:'crate',loud:1,far:1},cellar:{p:.5,s:'crate',loud:1,far:1},boiler:{p:.6,s:'knock'},ritual:{p:.8,s:'chant',off:7}};
function roomMoments(dt,ps){const m=M;if(HS.scares===0)return;m.rmc=Math.max(0,(m.rmc==null?30:m.rmc)-dt);if(!m.rv)m.rv=new Set();
 if(m.rmc>0||m.vs||!(m.st=='patrol'||m.st=='search'||m.st=='invest'))return;
 for(const p of ps){if(p.down||p.hid)continue;const pf=Math.round((p.y||0)/FH),o=roomOf(pf,p.x,p.z);if(!o)continue;const key=pf+':'+o.c0+','+o.r0;if(m.rv.has(key))continue;
  const d=RMOM[o.t];m.rv.add(key);if(!d||rnd()>d.p)continue;
  const cx=(o.c0+o.c1+1)*C/2,cz=(o.r0+o.r1+1)*C/2;let x=cx,z=cz;
  if(d.far){let bd=-1;for(const[a,b]of[[o.c0*C+1,o.r0*C+1],[(o.c1+1)*C-1,o.r0*C+1],[o.c0*C+1,(o.r1+1)*C-1],[(o.c1+1)*C-1,(o.r1+1)*C-1]]){const k=Math.hypot(a-p.x,b-p.z);if(k>bd){bd=k;x=a;z=b}}}
  m.ev={n:(m.ev?m.ev.n:0)+1,x,z,k:21,s:d.s};
  const zi=zoneAt(pf,cx,cz),zn=LZ[zi];m.fx=m.fx||[];
  if(zn&&zn.on&&!HS.dark){if(d.fl)m.fx.push({zi,orig:1,t:0,seq:[[0,.12],[1,.1],[0,.08],[1,.25],[0,.15],[1,0]]});if(d.off)m.fx.push({zi,orig:1,t:0,seq:[[0,d.off],[1,0]]})}
  if(d.loud&&pf==m.f&&Math.hypot(x-m.x,z-m.z)<14){m.st='invest';m.tx=x;m.tz=z;m.t=0;m.tf=0;m.xf=null}   // loud ones can draw a monster that is close by
  m.rmc=30+rnd()*30;m.sct=Math.max(m.sct==null?40:m.sct,20);return}}
function fxTick(dt){const m=M;if(!m.fx||!m.fx.length)return;m.fx=m.fx.filter(f=>{const z=LZ[f.zi];if(!z)return false;f.t-=dt;if(f.t>0)return true;const s=f.seq.shift();if(!s){z.on=f.orig;return false}z.on=s[0];f.t=s[1];return true})}
function sim(dt){if(!started||over)return;const m=M,ps=Object.values(P);m.f=m.f==null?GF:m.f;m.y=m.y||0;useF(m.f);for(const p of ps)p.f=Math.round((p.y||0)/FH);if(m.st!='patrol'&&m.st!='invest')m.xf=null;m.hot=m.st=='chase'?4:Math.max(0,(m.hot||0)-dt);   // 'hot' for a few seconds after a chase: it bashes doors instead of opening them politely
 if((m.age=(m.age||0)+dt)<HS.grace)return;
 if(HS.gate!==0&&exitP&&F.slice(0,HS.fuses).every(x=>x)&&(!HS.obj||GEN)){   // the gate is stuck: players hold E to heave it open, each heave clangs and draws the monster
  const n=ps.filter(p=>!p.down&&p.gh!=null&&m.age-p.gh<.35&&Math.hypot(p.x-exitP[0],p.z-exitP[1])<4).length;
  if(n&&GT<1){GT=Math.min(1,GT+dt/8*(1+.8*(n-1)));m.gb=(m.gb||0)-dt;
   if(m.gb<=0){m.gb=1.1;m.ev={n:(m.ev?m.ev.n:0)+1,x:exitP[0],z:exitP[1],k:13};
    if((m.st=='patrol'||m.st=='search'||m.st=='invest'||m.st=='feign')&&!m.vs){m.st='invest';m.tx=exitP[0];m.tz=exitP[1];m.t=0;m.tf=0;m.xf=m.f==GF?null:GF}}}
  else if(!n&&GT<1)GT=Math.max(0,GT-dt*.12)}
 director(dt,ps);roomMoments(dt,ps);fxTick(dt);
 if(HS.cut&&!HS.dark){m.lt=(m.lt==null?35+rnd()*30:m.lt)-dt;   // the monster sometimes cuts the lights in the zone it is walking through
  if(m.lt<=0){m.lt=45+rnd()*55;if(!m.vs&&m.st!='chase'){const z=LZ[zoneAt(m.f,m.x,m.z)];if(z&&z.on){z.on=0;m.ev={n:(m.ev?m.ev.n:0)+1,x:m.x,z:m.z,k:3}}}}}
 for(const b of MB){b.t-=dt;b.cd=Math.max(0,(b.cd||0)-dt);if(!b.on&&b.t<=0){b.on=1;b.t=22;m.ev={n:(m.ev?m.ev.n:0)+1,x:b.x,z:b.z,k:2};
  // an ambient event only draws the monster if someone is close enough to be near the noise (a hazard, not a free distraction)
  if(ps.some(p=>!p.down&&p.f==b.f&&Math.hypot(p.x-b.x,p.z-b.z)<16)&&(m.st=='patrol'||m.st=='search')&&(!m.vs||m.vs=='walk')){m.vs=null;m.st='invest';m.tx=b.x;m.tz=b.z;m.t=0;m.tf=0;m.xf=b.f==m.f?null:b.f}}else if(b.on&&b.t<=0){b.on=0;b.t=35+rnd()*40;b.cd=30}}
 m.tt=(m.tt==null?HS.tele:m.tt)-dt;m.ac=Math.max(0,(m.ac==null?20:m.ac)-dt);
 for(const p of ps){p.sc=(p.sc||0)+dt;if(p.sc>.25){p.still=Math.hypot(p.x-(p.ox==null?p.x:p.ox),p.z-(p.oz==null?p.z:p.oz))<.15?(p.still||0)+p.sc:0;p.ox=p.x;p.oz=p.z;p.sc=0}}
 if(m.vs=='in'||m.vs=='out'){m.vt-=dt;const k=Math.max(0,m.vt)/1.4;m.py=m.vs=='in'?-2.8*(1-k):-2.8*k;
  if(m.vt<=0){if(m.vs=='in'){m.vs='gone';m.vt=m.vn?1.2:5+rnd()*8;const t=m.vn||pickVent(m.vc);m.vn=null;m.vc=t;m.x=t[0];m.z=t[1];m.f=t[2]||0;m.y=m.f*FH;m.py=-2.8}else{for(const p of ps)if(!p.down&&!p.hid&&p.f==m.f&&Math.hypot(p.x-m.x,p.z-m.z)<2.6)nab(p,3);m.vs=null;m.py=0;if(m.st=='ambush'&&m.amb){m.amb.v=0;m.amb.t=0;m.tx=m.amb.x;m.tz=m.amb.z}else{m.st='search';m.t=0;m.tx=m.x;m.tz=m.z}}}return}
 if(m.vs=='gone'){m.vt-=dt;if(m.vt<=0){m.vs='out';m.vt=1.4;m.ev={n:m.ev.n+1,x:m.x,z:m.z}}return}
 if(!m.vs&&m.tt<=0&&m.st!='chase'){m.tt=HS.tele*(.7+rnd()*.6);const vf=vents.filter(v=>v[2]==m.f);if(vf.length){m.vs='walk';m.vc=vf.reduce((a,b)=>Math.hypot(a[0]-m.x,a[1]-m.z)<Math.hypot(b[0]-m.x,b[1]-m.z)?a:b)}}
 const calm=m.st=='patrol'||m.st=='search'||m.st=='invest',was=m.st;let best=null,bd=1e9;
 if(m.st=='chase'&&m.tp&&m.tp.hid&&!m.tp.down&&Math.hypot(m.tp.x-m.x,m.tp.z-m.z)<16&&los(m.x,m.z,m.tp.x,m.tp.z)){
  m.st='closet';m.cv=rnd()*3|0;m.ct=0;m.pt=0;m.cph=0;m.cw=2+rnd()*2;m.cl=[m.tp.x,m.tp.z];
  [m.tx,m.tz]=[randCell(),randCell(),randCell()].sort((a,b)=>Math.hypot(b[0]-m.x,b[1]-m.z)-Math.hypot(a[0]-m.x,a[1]-m.z))[0]}
 for(const p of ps){if(p.hid)continue;
  if(p.down){const vd=HS.voice!==0&&(p.v||0)>.3?HS.hear*(.3+.7*p.v)*.6:0;   // a downed player's voice draws it once; after it has checked on them it assumes later noise near them is them
   if(calm&&vd&&p.f==m.f&&!(p.chk&&m.age-p.chk<25)&&Math.hypot(p.x-m.x,p.z-m.z)<vd){m.st='invest';m.tx=p.x;m.tz=p.z;m.t=0;m.xf=null}continue}
  const d=Math.hypot(p.x-m.x,p.z-m.z),same=p.f==m.f;
  if(same&&d<HS.sight&&d<bd&&los(m.x,m.z,p.x,p.z)){best=p;bd=d}
  if(calm&&!ps.some(q=>q.down&&q.chk&&m.age-q.chk<25&&q.f==p.f&&Math.hypot(q.x-p.x,q.z-p.z)<5)&&d+(same?0:12)<Math.max(p.spr?HS.hear:HS.hear*.3,HS.voice!==0&&(p.v||0)>.3?HS.hear*(.3+.7*p.v):0)*esc()*({kitchen:1.7,bath:1.3}[rtOf(p.f,p.x,p.z)]||1)*(STAIRS.some(s=>p.x>=s.x0&&p.x<=s.x1&&p.z>=s.z0&&p.z<=s.z1)?1.4:1)){m.st='invest';m.tx=p.x;m.tz=p.z;m.t=0;m.xf=same?null:p.f}}
 if(best){const lk=facing(best,m.x,m.z)>.55;
  if(calm){if(lk||best.spr)m.st='chase';else if(m.tf==1&&bd<10){m.st='stare';m.t=0;m.sd=2.5+rnd()*2.5;m.tp=best}else if(!m.tf){if(!(HS.ambush!==0&&m.ac<=0&&rnd()<.4&&planAmbush(best))){m.st='feign';m.t=0;m.fd=2+rnd()*2.5;m.lx=best.x;m.lz=best.z}}}
  else if(m.st=='feign'){m.lx=best.x;m.lz=best.z;if(lk||best.spr)m.st='chase'}
  else if(m.st=='stare'){m.tp=best;if(best.spr||bd>12)m.st='chase'}
  else if(m.st=='ambush'){if(facing(best,m.x,m.z)>.55&&bd<14){m.st='rise';m.rt=1.4;m.tp=best;m.tx=m.x;m.tz=m.z;m.vs=null;m.vn=null;m.ev={n:(m.ev?m.ev.n:0)+1,x:m.x,z:m.z,k:11}}}
  else if(m.st=='check'){if(lk||best.spr||bd<7)m.st='chase'}
  if(m.st=='chase'){if(was!='chase')m.lm=rnd()<.6;m.tp=best;m.tx=best.x;m.tz=best.z;m.lost=0;m.tf=0}}
 else if(m.st=='chase'&&(m.lost+=dt)>2.2){m.tf=0;m.t=0;m.lk=[m.tx,m.tz];m.ck=[];const q=m.tp;if(q&&q.f!=m.f&&!q.down&&STAIRS.some(s=>Math.hypot((s.x0+s.x1)/2-m.x,(s.z0+s.z1)/2-m.z)<16)){m.st='invest';m.tx=q.x;m.tz=q.z;m.xf=q.f}else m.st='search'}   // follows you up or down the stairs
 m.t+=dt;const arrived=Math.hypot(m.tx-m.x,m.tz-m.z)<1.2&&(m.xf==null||m.f==m.xf);
 if(m.st=='patrol'&&(arrived||!m.tx)){m.xf=null;if(NF>1&&rnd()<.25){let ff=rnd()*NF|0;if(ff==m.f)ff=(ff+1)%NF;useF(ff);[m.tx,m.tz]=randCell();useF(m.f);m.xf=ff}else[m.tx,m.tz]=randCell()}
 if(m.st=='invest'&&arrived){m.st='search';m.t=0;m.tf=0;m.lk=null}
 if(m.st=='feign'&&m.t>m.fd){m.st='invest';m.tx=m.lx;m.tz=m.lz;m.tf=1;m.t=0}
 if(m.st=='stare'&&m.t>m.sd&&m.tp){m.st='chase';m.tx=m.tp.x;m.tz=m.tp.z;m.lost=0;m.tf=0;m.lm=rnd()<.6}
 if(m.st=='chase'&&(m.lc=(m.lc==null?7+rnd()*6:m.lc)-dt)<=0&&best&&bd>4.5&&bd<10){m.st='wind';m.wt=.45;m.tp=best;m.tx=m.x;m.tz=m.z;m.lc=10+rnd()*8;m.ev={n:(m.ev?m.ev.n:0)+1,x:m.x,z:m.z,k:9}}   // lunge: a short telegraphed rear-up, then a committed leap
 if(m.st=='chase'&&m.lm&&m.tp&&!m.tp.down&&!m.tp.hid&&Math.hypot(m.tp.x-m.x,m.tp.z-m.z)<3.8&&facing(m.tp,m.x,m.z)<-.1&&m.tp.still>.8){m.st='loom';m.t=0;m.lm=0}
 if(m.st=='loom'){const q=m.tp;if(!q||q.down||q.hid)m.st='search';else if(facing(q,m.x,m.z)>.4||m.t>6){nab(q,1);m.st='search';m.t=0;m.tf=0}else if(Math.hypot(q.x-m.x,q.z-m.z)>6||(m.t>1&&q.still<.2))m.st='chase'}
 if(m.st=='closet'){const q=m.tp,cx=m.cl[0],cz=m.cl[1],d=Math.hypot(cx-m.x,cz-m.z);m.ct+=dt;
  if(!q||!q.hid||q.down){m.st='search';m.t=0}
  else if(m.cv==2&&m.cph==0){if(m.ct>m.cw+2)m.cph=1}
  else{m.tx=cx;m.tz=cz;if(m.cv==1&&d<1.8){m.pt+=dt;if(m.pt>m.cw){nab(q,2);m.st='search';m.t=0}}}}
 if(m.st=='search'){if(m.t>9){m.lk=null;m.st='patrol';[m.tx,m.tz]=randCell()}else if(arrived){const h=m.lk&&m.t<8?pickHide():null;if(h){m.st='check';m.cc=h;(m.ck=m.ck||[]).push(h);m.cp=0;m.ck0=0;m.tx=h[0];m.tz=h[1]}else[m.tx,m.tz]=randCell(m.lk&&m.t<6?m.lk:[m.x,m.z])}}
 if(m.st=='ambush'){const a=m.amb;a.t+=dt;   // silent: walks to the spot, waits, and springs when someone walks past unaware
  if(a.ph==0){m.tx=a.x;m.tz=a.z;m.xf=null;if(Math.hypot(a.x-m.x,a.z-m.z)<1||a.t>(a.v?22:12)){a.ph=1;a.t=0}}
  else if(a.ph==1){let tg=null,td=1e9;for(const p of ps){if(p.down||p.f!=m.f)continue;const d=Math.hypot(p.x-m.x,p.z-m.z);if(d<td){td=d;tg=p}}
   if(tg){a.lx=tg.x;a.lz=tg.z}
   if(tg&&!tg.hid&&td<5.8&&los(m.x,m.z,tg.x,tg.z)){m.st='wind';m.wt=.55;m.tp=tg;m.tx=m.x;m.tz=m.z;m.ev={n:(m.ev?m.ev.n:0)+1,x:m.x,z:m.z,k:9}}
   else if(a.t>14){m.lk=[a.x,a.z];m.ck=[];m.st='search';m.t=0;m.tx=a.x;m.tz=a.z}}}
 if(m.st=='check'){const h=m.cc,d=Math.hypot(h[0]-m.x,h[1]-m.z);m.ck0=(m.ck0||0)+dt;m.tx=h[0];m.tz=h[1];   // opens a hiding spot and looks; a player holding their breath gets past it
  if(m.ck0>16||(h[2]||0)!=m.f){m.st='search';m.t=0;m.cc=null;[m.tx,m.tz]=randCell([m.x,m.z])}
  else if(d<1.8){if(!m.cp){m.cp=.001;m.cw3=2.3+rnd()*2.2;m.ev={n:(m.ev?m.ev.n:0)+1,x:h[0],z:h[1],k:7}}
   m.cp+=dt;if(m.cp>m.cw3){const q=ps.find(p=>!p.down&&p.hid&&p.f==m.f&&Math.hypot(p.x-h[0],p.z-h[1])<2.2);
    m.st='search';m.cc=null;m.cp=0;[m.tx,m.tz]=randCell([m.x,m.z]);if(q&&!q.br){nab(q,2);m.t=0;m.lk=null}else m.t=Math.min(m.t,5)}}}

 if(m.st=='wind'){const q=m.tp;m.wt-=dt;m.tx=m.x;m.tz=m.z;if(q)m.fry=Math.atan2(q.x-m.x,q.z-m.z);   // rears back: the telegraph
  if(m.wt<=0){const gx=q?q.x:m.x+Math.sin(m.fry||0),gz=q?q.z:m.z+Math.cos(m.fry||0),dd=Math.hypot(gx-m.x,gz-m.z)||1;m.lg={dx:(gx-m.x)/dd,dz:(gz-m.z)/dd,left:Math.min(9,dd+2.4)};m.fry=Math.atan2(m.lg.dx,m.lg.dz);m.st='lunge'}}
 if(m.st=='lunge'){const g=m.lg,stp=Math.min(g.left,Math.max(10,HS.mSpeed*2)*dt),nx2=m.x+g.dx*stp,nz2=m.z+g.dz*stp;m.tx=m.x;m.tz=m.z;   // a straight, committed leap: dodge it and it overshoots
  if(solid(nx2,nz2)){m.st='recover';m.rt=3;m.ev={n:(m.ev?m.ev.n:0)+1,x:m.x,z:m.z,k:m.dslam?16:12};m.dslam=0}
  else{m.x=nx2;m.z=nz2;g.left-=stp;const q=ps.find(p=>!p.down&&!p.hid&&p.f==m.f&&Math.hypot(p.x-m.x,p.z-m.z)<1.3);
   if(q){nab(q,4);m.st='search';m.t=0;m.tf=0;m.lk=[m.x,m.z];m.ck=[];[m.tx,m.tz]=randCell([m.x,m.z])}
   else if(g.left<=.01){m.st='recover';m.rt=2.2;m.dslam=0;m.ev={n:(m.ev?m.ev.n:0)+1,x:m.x,z:m.z,k:12}}}}
 if(m.st=='recover'){m.rt-=dt;m.tx=m.x;m.tz=m.z;   // missed: it is stunned for a moment, then picks the hunt back up
  if(m.rt<=0){if(best){m.st='chase';m.tp=best;m.tx=best.x;m.tz=best.z;m.lost=0;m.lm=0;m.lc=10+rnd()*6}else{m.lk=[m.x,m.z];m.ck=[];m.st='search';m.t=0;[m.tx,m.tz]=randCell([m.x,m.z])}}}
 if(m.st=='rise'){const q=m.tp;m.rt-=dt;m.tx=m.x;m.tz=m.z;if(q)m.fry=Math.atan2(q.x-m.x,q.z-m.z);   // it was spotted: a beat of stillness before it comes for you
  if(m.rt<=0){m.st='chase';m.lm=0;m.lost=0;m.lc=10+rnd()*6;if(q){m.tx=q.x;m.tz=q.z}}}
 if(m.vs=='walk'&&m.st!='patrol'&&!(m.st=='ambush'&&m.amb&&m.amb.v)){m.vs=null;m.vn=null;m.tt=10}
 if(m.vs=='walk'){m.tx=m.vc[0];m.tz=m.vc[1]}
 const sp1=m.st=='stare'||m.st=='loom'||m.st=='wind'||m.st=='lunge'||m.st=='recover'||m.st=='rise'||(m.st=='closet'&&m.cv==1&&Math.hypot(m.cl[0]-m.x,m.cl[1]-m.z)<1.8)?0:m.st=='closet'?(m.cv==1||m.cph==0&&m.cv==2?HS.wSpeed*1.3:HS.mSpeed*1.15):m.st=='ambush'?(m.amb.ph==0?HS.wSpeed*1.5:0):m.st=='check'?(Math.hypot(m.cc[0]-m.x,m.cc[1]-m.z)<1.8?0:HS.wSpeed*1.1):m.st=='chase'?HS.mSpeed:HS.wSpeed*(m.st=='invest'?1.3:m.st=='search'&&m.lk&&m.t<4?1.2:1);
 const sp=sp1*esc();
 const tfl=m.vs=='walk'?m.vc[2]:(m.xf!=null&&(m.st=='patrol'||m.st=='invest')?m.xf:m.f),[nx,nz]=nextPt(m.x,m.z,m.f,m.tx,m.tz,tfl),dx=nx-m.x,dz=nz-m.z,dl=Math.hypot(dx,dz)||1;
 const dc=nx/C|0,dr=nz/C|0,dk=MAP[dr]&&MAP[dr][dc]=='L'&&isLocked(m.f,dc,dr),ds=MAP[dr]&&(MAP[dr][dc]=='d'||MAP[dr][dc]=='e')&&isShut(m.f,dc,dr);
 if(dk&&Math.hypot(nx-m.x,nz-m.z)<2.6){m.dw=m.dw||{t:0,b:0};m.dw.t+=dt;m.dw.b-=dt;   // it stops at a locked door and bangs on it until it gives way
  if(m.dw.b<=0){m.dw.b=.8;m.ev={n:(m.ev?m.ev.n:0)+1,x:nx,z:nz,k:5}}
  if(m.dw.t>=HS.doorT){LOCKS.forEach(l=>{if(l.f==m.f)l.open=1});m.dw=null;m.ev={n:(m.ev?m.ev.n:0)+1,x:nx,z:nz,k:6}}}
 else if(ds&&Math.hypot(nx-m.x,nz-m.z)<2.4){const di=DRI[m.f+':'+dc+','+dr],dd2=DOORS[di],hs=holdersOf(di);if(m.dd!==di||(m.age||0)-(m.dnT||0)>15){m.dd=di;m.dn=0}   // failed lunges are remembered per door for a while
  if(hs.length){m.bt=(m.bt||0)+dt;m.bb=(m.bb||0)-dt;m.dop=0;   // braced shut: it pounds; 2+ holders make it lunge at the door and stun itself, 1 holder only slows it
   if(m.bb<=0){m.bb=.5;m.ev={n:(m.ev?m.ev.n:0)+1,x:nx,z:nz,k:5}}
   if(hs.length>=2&&(m.dn||0)<hs.length){if(m.bt>.9){m.st='wind';m.wt=.5;m.tp=null;m.fry=Math.atan2(nx-m.x,nz-m.z);m.bt=0;m.dslam=1;m.dn=(m.dn||0)+1;m.dnT=m.age;m.tx=m.x;m.tz=m.z}}
   else if(m.bt>(hs.length>=2?.9:1.6)){dd2.open=1;dd2.broken=1;m.ev={n:(m.ev?m.ev.n:0)+1,x:nx,z:nz,k:8};for(const p of hs)ragdoll(p,p.x-m.x,p.z-m.z);m.bt=0;m.dn=0;m.dd=null}}
  else{m.bt=0;m.dop=(m.dop||0)+dt;const bash=m.hot>0;if(m.dop>(bash?.3:.5)){dd2.open=1;if(bash)dd2.broken=1;m.dop=0;m.ev={n:(m.ev?m.ev.n:0)+1,x:nx,z:nz,k:bash?8:7}}}}   // it takes a moment to open a closed door
 else{m.dw=null;m.dop=0;if(sp>0)m.bt=0;m.x+=dx/dl*sp*dt;m.z+=dz/dl*sp*dt}
 m.ry=Math.atan2(dx,dz);m.y=groundY(m.x,m.z,m.f);m.f=Math.round(m.y/FH);if(m.tp&&(m.st=='stare'||m.st=='loom'))m.ry=Math.atan2(m.tp.x-m.x,m.tp.z-m.z);if(m.st=='closet'&&m.cv==1)m.ry=Math.atan2(m.cl[0]-m.x,m.cl[1]-m.z);if(m.fry!=null&&(m.st=='wind'||m.st=='lunge'||m.st=='recover'||m.st=='rise'))m.ry=m.fry;if(m.st=='ambush'&&m.amb.ph>0)m.ry=Math.atan2(m.amb.lx-m.x,m.amb.lz-m.z);if(m.st=='check'&&Math.hypot(m.cc[0]-m.x,m.cc[1]-m.z)<1.8)m.ry=Math.atan2(m.cc[0]-m.x,m.cc[1]-m.z);if(m.vs=='walk'&&m.f==m.vc[2]&&Math.hypot(m.vc[0]-m.x,m.vc[1]-m.z)<.9){m.vs='in';m.vt=1.4;m.ev={n:(m.ev?m.ev.n:0)+1,x:m.x,z:m.z}}
 for(const p of ps){if(p.down||p.f!=m.f||m.st=='recover'||m.st=='lunge')continue;if(Math.hypot(p.x-m.x,p.z-m.z)<(p.hid?1.3:1.1)){nab(p,p.hid?2:0);m.st='search';m.t=0;m.tf=0}
  if(p.down)continue}
 for(const p of ps){if(p.down){p.rp=Math.max(0,p.rp-dt*.5);if(p.f==m.f&&m.st!='chase'&&Math.hypot(p.x-m.x,p.z-m.z)<3)p.chk=m.age}else p.chk=0}
 if(ps.length&&ps.every(p=>p.down))over='lose';
 if(F.slice(0,HS.fuses).every(x=>x)&&(!HS.obj||GEN)&&(HS.gate===0||GT>=1)&&ps.some(p=>!p.down&&Math.hypot(p.x-exitP[0],p.z-exitP[1])<2))over='win'}

