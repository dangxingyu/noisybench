/* NoisyBench · purpose-drawn SVG studies. Every scene is schematic.
   Generic letters, counts and trajectories are independent of the answer keys. */
(() => {
'use strict';
const draw={}, u='#fff', dark='var(--ink)', bg='var(--tint)', tau=Math.PI*2;
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const layer=(s,o=1,tx='',cls='')=>`<g opacity="${o}" transform="${tx}" class="${cls}">${s}</g>`;
const move=(x,y,s,scale=1,deg=0)=>layer(s,1,`translate(${x} ${y}) rotate(${deg}) scale(${scale})`);
const l=(d,w=2,o=1,dash='',c=u)=>`<path d="${d}" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" fill="none" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
const fill=(d,o=1,c=u)=>`<path d="${d}" fill="${c}" fill-opacity="${o}" fill-rule="evenodd"/>`;
const r=(x,y,w,h,o=1,rx=2,c=u)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}" opacity="${o}"/>`;
const dot=(x,y,a=4,o=1,c=u)=>`<circle cx="${x}" cy="${y}" r="${a}" opacity="${o}" fill="${c}"/>`;
const e=(x,y,a,b,w=2,o=1,dash='',c=u)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="none" stroke="${c}" stroke-width="${w}" stroke-opacity="${o}" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
const ring=(x,y,a=5,w=2,o=1,ds='',c=u)=>e(x,y,a,a,w,o,ds,c);
const word=(x,y,t,size=20,o=1,wt=740,c=u)=>`<text x="${x}" y="${y}" text-anchor="middle" font-weight="${wt}" font-size="${size}" fill="${c}" opacity="${o}">${t}</text>`;
const line=(x,y,X,Y,w=2,o=1,ds='',c=u)=>l(`M${x} ${y}L${X} ${Y}`,w,o,ds,c);
const tip=(x,y,angle,s=1,o=1)=>layer(move(x,y,l('M-8 -6L0 0L-8 6',3.5),s,angle),o);
const arrow=(x,y,X,Y,w=3,o=1,ds='')=>line(x,y,X,Y,w,o,ds)+tip(X,Y,Math.atan2(Y-y,X-x)*360/tau,w/3,o);
const cross=(x,y,a=6,w=2,o=1)=>line(x-a,y,x+a,y,w,o)+line(x,y-a,x,y+a,w,o);
const marks=(x,y,w,h,z=8,s=3,o=1)=>l(`M${x+z},${y}h-${z}v${z} M${x+w-z},${y}h${z}v${z} M${x+w-z},${y+h}h${z}v-${z} M${x+z},${y+h}h-${z}v-${z}`,s,o);
const frame=(x,y,w,h,o=.5,s=1.5,d='')=>l(`M${x} ${y}h${w}v${h}h-${w}Z`,s,o,d);
function rng(seed){let s=seed;return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296)}
function grains(n,seed=1234,op=.4,a=2.25){let g=rng(seed);return rep(n,()=>dot(g()*160,g()*100,a*(.4+.9*g()),op*(.2+.8*g())))}
const spin=(x,y,s,cls='spin')=>move(x,y,layer(s,1,'',cls));
const arc=(x,y,a,b=0,end=295,w=3,o=1)=>{
  const pos=k=>[x+a*Math.cos(k*tau/360),y+a*Math.sin(k*tau/360)];
  return l(`M${pos(b)}A${a},${a} 0 ${+(Math.abs(end-b)>180)} ${+(end>b)} ${pos(end)}`,w,o)+tip(...pos(end),end+(end>b?90:-90),w/3,o)
};
function iso(x,y,w=32,h=27,depth=14,o=.8){
 const d=depth,b=depth*.55;
 return move(x,y,layer(fill(`M0 0l${w} ${w*.31}v${h}L0 ${h}Z`,.55)+fill(`M0 0l${d} -${b}l${w} ${w*.31}l-${d} ${b}Z`)+fill(`M${w} ${w*.31}l${d} -${b}v${h}l-${d} ${b}Z`,.29)+l(`M0 0l${w} ${w*.31}l${d} -${b} M${w} ${w*.31}v${h}`,1.5,.85),o))
}
function axes(x,y,s=1){
 return move(x,y,arrow(0,0,45,15,2.3,.9)+arrow(0,0,-31,27,2.3,.9)+arrow(0,0,0,-45,2.3,.9)+dot(0,0,3)+word(54,20,'x',12)+word(-37,35,'y',12)+word(0,-50,'z',12),s)
}
function disc(x,y,a,o=1,angle=0){
 return move(x,y,layer(fill('M-7 -30A31 31 0 1 0 7 -30L0 -17Z',.58)+l('M-7 -30A31 31 0 1 0 7 -30L0 -17Z',2.8)+dot(0,0,6,1,bg)+dot(0,0,2.1),o),a/31,angle);
}
function dotsGrid(x,y,n,m,s=9,z=2.2,fn=()=>.32){
 return rep(m,j=>rep(n,i=>dot(x+i*s,y+j*s,z,fn(i,j))))
}
function mesh(x,y,s=1,rot=0,alpha=1){
 const pts=[[-35,-20],[4,-33],[37,-13],[-1,1],[-35,16],[4,4],[37,22],[-1,36]];
 let edges=[[0,1],[1,2],[2,3],[3,0],[4,7],[6,7],[2,6],[0,4],[3,7],[1,5],[4,5],[5,6]];
 const dr=rep(edges.length,i=>line(...pts[edges[i][0]],...pts[edges[i][1]],i<9?2.6:1.4,i<9?.91:.56,i<9?'':'4 5'));
 return move(x,y,layer(fill('M-35 -20L4 -33L37 -13L-1 1Z',.26)+fill('M-35 -20L-1 1V36L-35 16Z',.17)+dr+rep(8,i=>dot(...pts[i],i==3?5:3,i==5?.5:1)),alpha),s,rot)
}
function stick(x,y,sc=1,a=0,op=1,arm=false){
  const v=Math.sin(a),k=Math.cos(a);
  return move(x,y,layer(l(`M0 -22L0 4L${10*v} 19L${8*v-6} 31 M0 4L${-10*v} 18L${-13*v-3} 31 M0 -15L${-13*v} -4L${-13*v+6} ${1+8*k} M0 -15L${arm?14:10*v} ${arm?-26:-5}L${arm?12:8*v+4} ${arm?-43:5}`,4.2)+dot(0,-29,6.4)+dot(0,-14,3.7)+dot(0,4,3.7),op),sc);
}
function wheel(x,y,s=1,n=9){
 return move(x,y,ring(0,0,30,1.6,.45)+ring(0,0,34,1,.65,'2 4')+spin(0,0,rep(n,i=>layer(fill('M3 -6L-3 -30L6 -35L6 -13Z',i===1?1:.46)+line(0,0,2,-23,1.6,.8),1,`rotate(${i*360/n})`)))+dot(0,0,5)+dot(0,0,2.1,.95,bg),s)
}
function surface(t=0){
 return rep(10,i=>l(`M-12 ${105-8*i}Q30 ${91-9*i} 69 ${93-5*i}T170 ${65-8*i}`,1,.32))+
 rep(9,i=>l(`M${22*i-18} 108L${12*i+35} 4`,1,.32))
}
draw.holes=()=>move(82,57,fill('M-52 -22 H-16 L-8 -12 H5 L11 -22 H49 V22 H-52Z M-38 -9h18v18h-18Z M-8 3a7 7 0 1 0 14 0a7 7 0 1 0-14 0 M18 0a9 9 0 1 0 18 0a9 9 0 1 0-18 0',.84)+ring(27,0,15,1.3,.9,'2 3')+marks(-58,-28,114,56,8,2,.7),1.22,-8);
draw.plates=()=>layer(iso(21,40,34,41,5)+iso(88,34,34,41,23,1)+l('M21 32l5 -3 M88 26l23 -13 M14 41L8 34M29 31l-5 -7M81 30l-4 -6 M115 15l-4 -7',2,.82)+rep(4,i=>line(127+i*4.4,41-i*2.5,127+i*4.4,80-i*2.5,1.3,.56)),1,'translate(0 -3)');
draw.mirror=()=>{
 const glyph=fill('M-18 -29H21V-17H-5V-5H13V7H-5V30H-18Z');
 return line(80,3,80,96,1.8,.72,'4 5')+rep(4,i=>move(41+i*2,47+i,glyph,1.1,0).replace('opacity="1"','opacity="'+(.18+.2*i)+'"'))+layer(move(40,49,glyph,1.1),.68,'translate(160 0) scale(-1 1)')+l('M67 50H92 M85 43L92 50L85 57 M74 43L67 50L74 57',2.4,.9);
};
draw.axis=()=>e(76,50,52,18,2,.55,'4 3')+e(76,50,29,37,1.8,.42)+axes(76,56,.93)+arrow(76,56,122,37,4.1)+ring(76,56,5,3)+dot(120,38,5);
draw.stack=()=>iso(10,40,26,28,22,.58)+iso(54,59,26,26,21,.8)+iso(99,35,26,28,25,1)+iso(47,12,24,23,21,.72)+l('M5 81L54 99M104 84L157 58',1.4,.5,'3 3');
draw.turn=()=>ring(79,53,45,1.4,.55,'3 5')+arc(79,53,39,183,355,3.4)+arc(79,53,39,9,143,3,.6)+spin(79,53,disc(0,0,28,1,28),'rock');
draw.planar=()=>dotsGrid(8,6,11,7,14.4,2,(i,j)=>i==5||j==3?.74:.28)+l('M37 65V34H52 M109 66H135V43',9,.85)+l('M48 24Q93 -3 120 48',2.7,.94,'4 5')+tip(120,48,60)+dot(80,49,3.2);
draw.rigid=()=>mesh(40,57,.78,0,.53)+mesh(120,42,.89,-18)+l('M27 23Q81 -3 99 14',2.9,1,'4 4')+tip(99,14,32);
draw.shift=()=>rep(10,i=>line(7+i*16,0,7+i*16,100,1,.24))+rep(7,j=>line(0,4+j*16,160,4+j*16,1,.25))+rep(4,i=>layer(fill('M0 0H30V12H13V30H0Z'),.25+i*.23,`translate(${22+28*i} ${57-15*i})`))+arrow(68,87,138,49,2.7)+dot(67,87,3);
draw.moveDisc=()=>disc(35,50,25,.52,-30)+disc(121,50,25,.96,44)+arrow(66,50,88,50,2.6)+arc(121,50,33,211,352,2.3);
draw.rot3d=()=>axes(36,61,.75)+iso(78,51,45,18,27)+iso(78,26,23,25,27)+arc(109,53,43,195,332,2.2,.9);
draw.flow=()=>grains(96,7,.58,2.85)+layer(rep(5,j=>rep(3,i=>move(21+i*43+((j*13)%28),15+j*17,line(-13,4,1,0,3,.5)+dot(2,0,3.7,.95)))),1,'','drift');
draw.reverse=()=>l('M-4 35H72L52 20M72 35L52 50M164 68H90L110 53M90 68L110 83',4,.97)+rep(4,i=>dot(92+16*i,35,6-i,.79-i*.13)+dot(68-16*i,68,6-i,.79-i*.13));
draw.slip=()=>disc(80,51,37,.98,17)+ring(80,51,26,1.8,.82,'3 4')+spin(80,51,rep(3,i=>move(0,0,dot(0,-22,5.3),1,i*120)),'backspin')+arc(80,51,45,-57,96,2.6,.93);
draw.parallax=()=>rep(2,i=>l(`M0 ${82+i*9}L160 ${46+i*7}`,1.5,.6))+rep(3,i=>iso(19+47*i,26+4*i,13-i*3,54-i*8,10-i*2,.42+.23*i))+arrow(95,88,151,76,2.8)+arrow(55,15,15,15,2.8);
// Reading and localization
const letters={
 A:['01110','10001','10001','11111','10001','10001','10001'],
 G:['01110','10001','10000','10111','10001','10001','01110'],
 O:['01110','10001','10001','10001','10001','10001','01110'],
 N:['10001','11001','11001','10101','10011','10011','10001'],
 X:['10001','10001','01010','00100','01010','10001','10001'],
 7:['11111','00001','00010','00100','01000','01000','01000'],
 3:['11110','00001','00001','01110','00001','00001','11110'],
 E:['11111','10000','10000','11110','10000','10000','11111'],
 T:['11111','00100','00100','00100','00100','00100','00100'],
 Y:['10001','10001','01010','00100','00100','00100','00100'],
 Z:['11111','00001','00010','00100','01000','10000','11111']};
function matrixLabel(x,y,t,d=9,square=false){
 return move(x,y,rep(t.length,k=>rep(7,j=>rep(5,i=>{
   const xx=(i+k*6)*d,yy=j*d,o=letters[t[k]][j][i]==='1'?1:.2;
   return square?r(xx,yy,d-1.7,d-1.7,o,1.5):dot(xx,yy,d*.405,o)
 }))));
}
draw.matrix=()=>matrixLabel(27,17,'GO',9.8,true)+l('M5 10h151M5 91h151',1.7,.6);
draw.glyph=()=>layer(rep(9,i=>word(86-i*1.48,68-i*.63,'SEE',52,i===8?1:.18+i*.068,820)),1,'translate(0 6) skewY(-7)')+arc(80,50,43,32,149,2.4)+arc(80,50,43,213,322,2.4,.65);
draw.slit=()=>layer(matrixLabel(-35,25,'NEXT',8.4),.49)+r(-5,-2,66,105,.56,0,bg)+r(103,-2,61,105,.52,0,bg)+r(61,-3,42,108,.12,0)+l('M61 -4V104M103 -4V104',2.5)+matrixLabel(66,25,'X',8.2)+arrow(11,50,46,50,3.5)+arrow(119,50,150,50,3,.68);
draw.sign=()=>line(87,0,87,107,7,.42)+fill('M10 29L32 10H133V48H32Z',.91)+fill('M24 55H129L149 73L129 91H24Z',.49)+word(85,37,'EXIT',22,1,790,bg)+word(73,81,'PARK',20,.94,730,bg)+line(30,29,45,29,3,.8,'',bg)+line(119,73,133,73,3,.86,'',bg);
draw.codes=()=>rep(2,i=>layer(frame(0,0,66,50,.98,2.1)+r(1,1,64,48,.11)+word(33,36,['12','34'][i],32),.62+.38*i,`translate(${i*78+8} ${10+i*29})`))+arrow(96,19,146,19,2.7,.85)+l('M8 81H60',2.3,.6,'4 4');
draw.container=()=>l('M37 -2L13 29H147L121 -2 M18 29V86H142V29',3,.8)+r(19,34,122,48,.16)+rep(12,i=>line(25+i*10,35,25+i*10,80,4,.35))+r(45,42,69,33,1,4,bg)+word(79,66,'B 4',26)+marks(40,38,79,41,8,2.8)+rep(4,i=>r(8+i*42,87,19,7,.57,2));
draw.scoreboard=()=>r(5,18,150,65,.13,7)+frame(8,21,144,59,.82,2.3)+matrixLabel(21,31,'3',6.4)+matrixLabel(113,31,'7',6.4)+dot(79,44,3.2)+dot(79,58,3.2)+rep(4,i=>line(22+i*37,10,28+i*37,10,4,.57));
draw.weight=()=>l('M25 -1H137M25 101H137',2,.3)+rep(14,i=>line(15+i*10,8,15+i*10,14+(i%3===0?6:0),2,.38))+r(13,26,134,53,.16,4)+frame(13,26,134,53,.85,2)+word(57,65,'08',40,1,790)+word(108,62,'KG',21,.78,740)+rep(3,i=>line(30+i*51,90,37+i*51,90,2.4,.53));
draw.apex=()=>rep(16,i=>line(10+i*10,90,10+i*10,i%3?85:79,1.8,.6))+line(0,90,160,90,1.5,.44)+line(84,10,84,92,2.3,.9,'3 4')+l('M3 72Q84 -38 164 72',2.4,.7)+rep(11,i=>dot(4+i*16,72-22*i+2.2*i*i,i===5?7.3:4.4,i===5?1:.52))+layer(ring(84,17,12,2),1,'','pulse');
draw.contact=()=>rep(7,i=>r(17+i*20,76,10,12,.4,2))+line(10,73,154,73,3,.8)+r(56,46,48,15,1,2)+rep(6,i=>line(60+8*i,61,60+8*i,66,3,.97))+r(73,-5,14,32,.46)+fill('M60 17H100V24L89 38H71L60 24Z',.8)+l('M32 35V63M22 55L32 65L42 55',3)+marks(50,42,60,26,7,2.4,.72)+line(109,66,149,66,1.8,.75,'4 4');
draw.launch=()=>rep(2,i=>l(`M-10 ${73+i*13}q20 11 40 0t40 0t40 0t40 0t40 0`,3,i?.42:.8))+move(79,48,r(-3,-50,6,62,.8)+r(-10,8,20,39,1,8),1,31)+arrow(110,33,110,66,2.5);
draw.crane=()=>rep(2,i=>line(49+i*62,-7,49+i*62,35,2.8,.9))+l('M38 31H122V64H38Z',3)+r(39,32,82,31,.22)+rep(7,i=>line(48+11*i,36,48+11*i,59,4.5,.6))+line(23,80,136,80,2,.72,'4 5')+arrow(137,65,137,34,3)+rep(5,i=>dot(36+i*22,92,5,.52));
// Point paths, identity and tracked extents
function ball(x,y,rad=9,o=1){
 return move(x,y,layer(dot(0,0,12)+l('M-10 -6Q0 -1 10 -6 M-10 6Q0 1 10 6 M-12 0H12 M0 -12V12',1.15,.9,'',bg),o),rad/12,-25)
}
draw.hop=()=>{
 const ballAt=(t,r,o)=>ball(39+122*t+9*t*t,88-266*t+251*t*t,r,o);
 return l('M-22 62Q8 7 39 88 Q100 -45 170 73',2.4,.77,'5 5')+
   rep(4,i=>ballAt(i*.127,6+i*.7,.24+i*.135))+
   ballAt(.525,10,.98)+rep(3,i=>ballAt(.65+i*.118,8,.68-i*.17))+
   marks(90,3,31,29,8,2.6,.96)+l('M17 93H66 M126 80H163',3.2,.37)
};
draw.occlude=()=>l('M-5 69Q79 -2 165 66',2.8,.85,'4 5')+rep(9,i=>dot(8+18*i,60-12*i+1.5*i*i,5,.66))+r(61,2,40,99,.93,0,bg)+r(61,2,40,99,.39,0)+rep(6,i=>line(64+6*i,-1,64+6*i,101,1,.4))+disc(26,50,15,.68,-40)+disc(132,53,16,1,44)+marks(111,32,42,42,9,3);
draw.walkers=()=>rep(3,i=>stick(27+i*26,55,.97,1.6-i*1.25,.22+i*.34,i===2))+stick(130,55,.97,-1.2,.79,false)+l('M10 93H150',2.2,.55)+arrow(22,12,56,12,2.2,.74)+arrow(145,12,110,12,2.2,.74);
draw.trace=()=>grains(48,79,.26,1.6)+l('M-8 87C25 82 44 36 68 41S117 93 171 14',2.8,.82)+rep(12,i=>{
  const t=((i%6)+.52)/6,s=1-t;
  const cubic=(p,q,r,u)=>s*s*s*p+3*s*s*t*q+3*s*t*t*r+t*t*t*u;
  const x=i<6?cubic(-8,25,44,68):cubic(68,92,117,171);
  const y=i<6?cubic(87,82,36,41):cubic(41,46,93,14);
  return dot(x,y,3.5,.34+i*.06)
})+ring(68,41,9,2.5)+cross(68,41,15,1.5,.89);
function cabin(x,y,z=1,o=1){
 return move(x,y,layer(l('M-8 -26H8 M0 -26V-15 M-17 -13H17L24 9L16 18H-16L-24 9Z',3)+r(-21,5,42,8,.69,2)+fill('M-14 -8H-3V1H-17Z M3 -8H14L17 1H3Z',.87),o),z)
}
draw.cable=()=>line(-12,46,172,1,2.8,.79)+line(-12,56,172,11,1.2,.58)+cabin(38,60,.95,.54)+cabin(116,41,1,1)+marks(86,8,60,58,12,2.8)+l('M-4 93L33 72L56 95L85 69L113 83L148 63L173 78',2,.4);
draw.rotor=()=>l('M67 100L78 52L92 100M71 83H87M70 95L86 82',2.7,.65)+wheel(79,47,1.13,11)+layer(marks(-11,-47,23,32,6,2.4),1,'translate(79 47) rotate(32)');
draw.lift=()=>rep(3,i=>layer(line(17,0,143,0,4)+rep(2,j=>move(28+j*104,0,r(-5,-15,10,30,1,3)+r(-12,-10,5,20,.69,1))),.27+i*.32,`translate(0 ${81-29*i})`))+arrow(80,70,80,29,3)+marks(7,4,146,38,11,2.7);
draw.lockon=()=>rep(4,i=>l(`M${i*42-4} 0V100`,1,.24))+l('M75 92C32 64 30 36 17 24 M75 92L116 45L146 26',2.5,.58)+rep(3,i=>dot(24+i*23,39+i*21,5,.52))+dot(116,45,9)+ring(116,45,16,2,.76)+marks(89,18,54,54,11,3.2);
// Everyday geometry
function pawn(x,y,s=1,opacity=1){
 return move(x,y,layer(dot(0,-16,9)+r(-10,-7,20,4,1,2)+fill('M-6 -4H6Q5 9 14 13H-14Q-4 6 -6 -4')+r(-16,15,32,6,1,2),opacity),s)
}
draw.chess=()=>layer(rep(6,j=>rep(9,i=>r(15*i,15*j,14.8,14.8,(i+j)%2?.09:.33,0))),1,'matrix(1 0 -.58 .61 42 36)')+pawn(42,61,.91,.56)+pawn(115,37,.93)+l('M44 84L76 64L100 64L109 56',2.4,.98,'4 4')+tip(109,56,-47,.81);
draw.grip=()=>l('M13 88H62M37 86V52L72 22L117 39',14,.57)+l('M37 86V52L72 22L117 39',2.2,.94)+rep(3,i=>{const [x,y]=[[37,52],[72,22],[117,39]][i];return ring(x,y,10,3)+dot(x,y,4.5)})+l('M117 49V54M97 70V55H137V70',4)+iso(105,67,18,15,8,.98)+line(83,91,151,91,2.4,.79,'5 4');
draw.lock=()=>rep(2,i=>r(i*134,0,26,104,.27,0)+r(19+116*i,48,8,55,.34,1))+line(26,48,134,48,2,.64,'4 5')+l('M26 48L54 10 M134 48L106 10',7)+l('M60 94V64L80 41L100 64V94Z',2.7,.88)+fill('M67 87V68L80 52L93 68V87Z',.45)+arrow(80,34,80,8,2.7)+dot(26,48,6)+dot(134,48,6);
draw.fork=()=>l('M3 98L39 77H70 M159 97L124 75L88 77M80 100V13',4,.75)+fill('M68 9H126L144 22L126 35H68Z',.94)+fill('M93 42H36L18 54L36 66H93Z',.61)+l('M82 22H121M38 54H73',3.3,.8,'',bg)+rep(3,i=>fill('M-12 0L0 -22L12 0Z',.45).replace(' d=',` transform="translate(${9+i*19},${40-5*i})" d=`));
draw.shell=()=>rep(2,i=>layer(fill('M0 0Q-70 -53 -37 -50Q-20 -63 -7 -57Q7 -67 22 -53Q45 -56 43 -38Q54 -31 0 0',i?.58:.26)+rep(7,j=>move(0,0,l('M0 -3L0 -50',2.7,.68),1,-48+j*16)),1,i?'translate(80 66) rotate(178) scale(1.19 .47)':'translate(85 60) rotate(-21) scale(.92 .83)'))+dot(101,54,12)+ring(101,54,17,1.8,.8,'3 5')+line(20,92,142,92,2.3,.6);
draw.piano=()=>l('M27 93V51H143V93 M29 51L135 14M116 50L116 22',4,.92)+fill('M27 50L135 14V51Z',.2)+r(21,53,128,15,.5,3)+rep(14,i=>r(27+8*i,56,6,7,.86,1))+arc(27,51,57,-34,-1,2,.74)+line(132,12,132,50,1.9,.65,'3 4');
draw.bridge=()=>rep(2,j=>layer(line(-4,22,172,3,2.3,.96)+cabin(j===0?52:104,j?35:41,1.04,.94),j?.48:1,`translate(0 ${j*23})`))+l('M15 87H80 M122 87H151',2,.72,'5 4')+tip(81,87,0,.75)+tip(120,87,180,.75);
draw.washer=()=>r(47,5,80,90,.2,5)+frame(47,5,80,90,.81,2.6)+r(56,12,28,7,.8)+dot(117,15,4)+line(47,25,127,25,1.9,.7)+ring(88,59,26,4.2)+ring(88,59,20,2,.62)+e(44,59,16,26,5,.88)+e(44,59,11,20,1.8,.6)+l('M32 24Q27 31 22 42 M17 34L22 42L31 37',2.5,.95);
function diverge(x,y=50){
 return move(x,y,l('M-24 0H-12C-1 0 -4 -21 9 -21H22 M-12 0C-1 0 -4 21 9 21H22',3.2,.82)+tip(22,-21,0,.83)+tip(22,21,0,.83)+dot(-23,0,4.7))
}
draw.fan=()=>wheel(40,46,.88,7)+wheel(121,46,.87,7)+l('M80 12V88',1.6,.65,'3 4')+arc(40,46,34,112,176,2.6)+arc(121,46,34,7,81,2.6)+rep(2,i=>line(16+i*81,91,64+i*81,91,2,.7));
draw.laps=()=>l('M-4 50H164',1,.35)+rep(2,j=>layer(r(0,0,67,58,.13,4)+rep(3,i=>dot(11+i*20,12+(j===1?2-i:i)*15,4.6,.38+i*.3))+l(j?'M9 44L54 9':'M9 10L54 44',2.8,.87)+tip(54,j?9:44,j?-39:39,1.08),1,`translate(${7+79*j} 22)`))+line(80,4,80,96,1.7,.72,'3 5');
draw.diverge=()=>diverge(47)+r(84,8,64,35,.32)+r(84,58,64,35,.23)+rep(2,j=>check(115,26+j*50,!!j));
function check(x,y,yes=true){return move(x,y,yes?l('M-11 0L-2 8L12 -8',4):l('M-7 -7L7 7M7 -7L-7 7',3.6))}
draw.paths=()=>line(-6,50,168,50,1.5,.76,'4 4')+rep(6,i=>line(15+24*i,6,15+24*i,93,1,.22))+
  l('M0 81C27 81 40 66 55 52Q92 13 164 20',4)+l('M-4 83C42 77 62 34 105 62T168 51',4,.52)+dot(127,20,6)+dot(128,69,6,.9);
draw.gate=()=>line(80,8,80,91,1.4,.6,'4 4')+rep(2,j=>move(40+j*80,63,line(-25,0,26,0,3,.64)+line(-25,0,j?-31:15,j?-47:-30,6)+dot(-25,0,6.4)+l(j?'M8 0A33 33 0 0 0 -29 -32':'M8 0A33 33 0 0 0 2 -20',2.6,.94,'2 5')+r(-26,13,j?53:31,4,.77,2)));
draw.crates=()=>l('M13 81L65 97 M90 81L142 97M80 9V90',1.7,.75,'3 4')+rep(2,j=>layer(iso(19,42-j*24,25,21,21,.92)+iso(19,62,25,21,21,.4)+arrow(62,70,62,45-j*23,2.9),1,`translate(${78*j} 0)`));
draw.taxi=()=>l('M5 96V61Q5 14 53 14H151 M31 103V73Q31 38 66 38H158',2.1,.75)+l('M18 100V63Q18 26 58 26H165',2.7,.7,'6 6')+rep(3,i=>move([18,37,101][i],[78,34,26][i],r(-9,-15,18,30,.99,5)+r(-6,-7,12,5,.83,2,bg)+r(-6,6,12,3,.7,2,bg),1,[0,55,90][i]).replace('<g opacity="1"',`<g opacity="${.34+.33*i}"`))+arrow(93,70,137,70,3);
draw.fall=()=>rep(2,j=>move(37+85*j,50,r(-26,29,52,6,.61,3)+rep(4,i=>dot(-12,-28+i*16,9,j?.88-.2*i:.24+.2*i))+arrow(12,j?17:-30,12,j?-30:17,3.3)))+l('M80 4V96',2,.5,'3 4');
draw.seesaw=()=>rep(2,i=>layer(l('M-5 63Q33 0 76 50T166 35',3.8,i?1:.57)+rep(9,j=>line(8+j*18,78,8+j*18,87,2,.41)),1,i?'translate(160 96) scale(-1 -1)':''))+line(80,5,80,95,2.2,.83,'3 4')+dot(80,52,5.7);
// Perspective, calibrated rigs and trajectories
function sensor(x,y,s=1,deg=0,o=1){
 const fan=fill('M-20 -29L20 -29L0 0Z',.21)+l('M-20 -29L0 0L20 -29Z',1.7,.76);
 return move(x,y,layer(fan+r(-12,0,24,16,1,3)+fill('M-7 0L-10 -8H10L7 0Z',.95)+dot(-6,7,2,1,bg)+dot(5,7,2,.58,bg),o),s,deg)
}
draw.stereo=()=>line(32,80,129,80,2.4,.87,'4 4')+mesh(80,25,.59,6)+l('M63 32L32 72L97 25L129 72L63 32M32 72L80 46L129 72',1.7,.52)+sensor(32,72,.98,33,1)+sensor(129,72,.98,-33,.75);
draw.orbit=()=>e(80,59,66,24,2.3,.86,'4 4')+rep(8,i=>{
 let a=tau*i/8; return dot(80+66*Math.cos(a),59+24*Math.sin(a),3.2,.69)
})+mesh(80,43,.78)+sensor(28,73,.91,57)+sensor(128,76,.92,-48,.8)+tip(86,83,178,.9);
draw.pose=()=>axes(56,62,.8)+layer(axes(105,51,.78),.59,'rotate(29 105 51)')+arrow(56,62,102,51,3.2,.98,'3 5')+arc(79,64,50,192,258,2.5);
draw.frustum=()=>layer(fill('M18 51L119 16L145 34L145 85L119 67Z',.19)+l('M18 51L119 16L145 34V85L119 67V16M18 51L145 34M18 51L145 85M18 51L119 67',2.3,.88)+l('M36 49H154',2,.64,'5 4')+fill('M75 15L93 30V86L75 71Z',.58)+l('M75 15L93 30V86L75 71Z',2,.94)+dot(18,51,6.5)+dot(86,42,5)+dot(86,65,5)+cross(134,51,9,2,.86));
draw.horizon=()=>fill('M-5 107L80 27L168 107Z',.17)+rep(9,i=>line(80,27,40*i-78,106,1.45,.73))+rep(7,i=>line(-3,28+i*i*2.0,165,28+i*i*2,1.3,.6))+line(0,27,160,27,2.5,.82,'4 5')+dot(80,27,4.2)+ring(80,27,10,1.8)+arrow(71,93,76,58,3.3);
draw.pan=()=>surface()+rep(3,i=>sensor(28+i*50,[57,76,55][i],.9,[36,0,-36][i],.32+.34*i))+l('M15 77Q78 115 145 75',2.7,.87,'4 6')+tip(145,75,-28,.96);
draw.sphere=()=>ring(80,48,42,2.25,.72)+rep(4,j=>e(80,48,8+j*8,42,1.3,.58))+e(80,48,42,10,1.6,.8)+layer(e(80,48,65,18,2.5,.95),1,'rotate(-28 80 48)')+dot(31,78,6)+dot(121,13,5)+line(80,48,31,78,2.3,.82,'3 4')+dot(80,48,4.5);
draw.path3=()=>rep(8,i=>line(i*21,0,i*21,100,1,.27))+l('M6 76C16 25 74 94 77 48S143 14 153 32',3.2,.95)+rep(6,i=>{
 let x=[9,33,62,78,106,148][i],y=[66,56,66,40,14,26][i];return ring(x,y,5,2.7)+dot(x,y,2.7)
})+sensor(125,71,.86,-27);
draw.sparse=()=>grains(80,7123,.46,1.9)+frame(12,20,54,59,.45)+frame(94,20,54,59,.64)+rep(4,i=>{let x=20+[3,9,31,18][i],y=30+12*i,Y=32+9*i;return line(x,y,x+80,Y,1.65,.55,'3 4')+dot(x,y,3.8,.8)+dot(x+80,Y,3.8)+ring(x+80,Y,6.5,1.3,.86)});
draw.sweep=()=>l('M4 81Q32 -5 121 22L80 91Z',1.7,.68,'4 4')+rep(7,i=>line(80,91,80+78*Math.sin((i-3)*.28),91-78*Math.cos((i-3)*.28),2,.55))+sensor(80,79,1.12,17)+arc(80,89,64,205,317,2.8);
// Illustrative values are independent of the assessed objects.
draw.distance=()=>line(88,14,88,100,6,.58)+fill('M12 29L33 10H146V48H33Z',.97)+fill('M23 56H128L148 73L128 90H23Z',.53)+word(94,36,'200 m',21,1,760,bg)+word(76,79,'450 m',18,1,720,bg)+l('M40 22L33 29L40 36',3,1,'',bg);
draw.platform=()=>line(55,36,55,105,7,.77)+r(21,11,68,46,1,8)+word(55,44,'A9',29,1,800,bg)+l('M67 89H78M82 87V56Q82 51 89 51H155V87H145M111 87H126',3,.83)+r(87,56,28,15,.54,2)+r(120,56,31,15,.38,2)+[100,136].map(x=>ring(x,86,8,4)).join('');
draw.machine=()=>r(36,4,87,91,.26,5)+frame(36,4,87,91,.86,2.6)+r(42,11,50,22,1,3)+word(67,28,'W12',16,1,800,bg)+ring(108,22,7,3)+line(36,39,123,39,2,.8)+ring(80,65,21,4)+ring(80,65,15,1.8,.7)+l('M67 68Q74 62 80 68T93 68',3,.85);
draw.spoolId=()=>r(19,85,123,6,.65,1)+r(26,91,12,6,.63)+r(120,91,12,6,.63)+rep(9,i=>e(52+i*6,45,13,30,2,.43))+e(46,45,18,37,3)+e(46,45,6,12,3,.8)+e(113,45,18,37,3)+r(73,40,58,32,1,3)+word(102,64,'36',23,1,800,bg);
draw.triangulate=()=>line(24,80,137,80,1.8,.46,'4 4')+l('M24 75L45 45L137 75M24 75L118 22L137 75',1.6,.43,'4 4')+l('M24 75L83 33L137 75',2.4,.93)+sensor(24,76,.88,34,1)+sensor(137,76,.88,-34,.88)+l('M18 50L144 13',2.1,.78)+rep(6,i=>dot(20+i*24,49-i*7,3.2,.42+i*.09))+move(83,33,ring(0,0,6,2.5)+dot(0,0,3)+l('M0 7V13',3)+r(-14,13,28,21,.94,5)+r(-10,16,8,8,1,2,bg)+r(2,16,8,8,1,2,bg));
draw.stepPath=()=>l('M7 93H43V75H76V57H109V39H142V21H162',3,.64)+l('M12 82Q19 59 39 63T72 44T106 26T143 8',2.6,1,'3 4')+rep(4,j=>move(23+33*j,82-18*j,fill('M-10 2V-7L-2 -8Q3 -5 11 -4Q16 -4 17 2Z',.35+.21*j)+dot(-9,-7,3.6)));
draw.depthTrack=()=>rep(4,i=>l('M-5 '+(22+20*i)+'Q48 '+(5+20*i)+' 88 '+(22+20*i)+'T168 '+(19+20*i),1.6,.3))+l('M8 72Q52 96 85 54T154 19',2.4,.88,'4 4')+rep(3,j=>move(22+j*43,[77,69,36][j],layer(r(-15,-10,33,19,1,7)+fill('M-13 3L-23 9V-10L-13 -4Z')+dot(9,-2,4,1,bg),.4+.3*j),'1',-17))+ring(117,31,8,2.7)+dot(117,31,2.7);

/* Motion map. Coordinate system 160 × 100. The long studies use 320 × 100. */
const ribbon=(pts,w=3,o=.75,dash='')=>l('M'+pts.map(p=>p.join(' ')).join('L'),w,o,dash)
const trail=(n,fun,rad=3.2)=>rep(n,i=>dot(...fun(i/(n-1),i),rad*(.7+i*.45/(n-1)),.19+.78*i/(n-1)))
draw.kick=()=>rep(12,i=>line(13*i+9,0,13*i+9,100,1,.18))+
 rep(3,j=>{
   const k=[6,5,2][j],y=24+27*j
   return line(-2,y,162,y,1.5,.36)+rep(13,i=>r(6+i*12,y-5,9,10,i<k?.2:i===k?.97:.43,3))+
    ring(11+12*k,y,8,1.5,.91)
 })+l('M84 5V94',2.2,1,'3 4')
draw.toastPair=()=>{
 const toast=(x,y,o)=>move(x,y,layer(fill('M-17 16V-6Q-27 -24 0 -24Q27 -24 17 -6V16Z',.47)+l('M-17 16V-6Q-27 -24 0 -24Q27 -24 17 -6V16Z',3),o))
 return toast(48,50,.39)+toast(112,35,1)+l('M95 8L90 2 M112 7V-3 M128 8L134 1',2.7,.9)+
 r(12,56,136,34,1,7,bg)+r(12,56,136,34,.38,7)+frame(12,56,136,34,.95,3)+r(28,67,37,4,1,2)+r(76,67,30,4,.66,2)+ring(129,73,6,2.6)+l('M26 91V95M134 91V95',4,.8)}
draw.metronome=()=>rep(4,j=>{
 const a=j%3?-18:19,x=23+j*38
 return line(x,6,x,87,1,.31,'3 4')+move(x,6,line(0,0,0,56,2.3,.88)+dot(0,56,8,j%3?.96:.42),1,a)+dot(x,6,3,.9)
})+line(0,5,160,5,3.2,.56)+l('M38 76Q75 91 121 66',2,.65,'3 5')+tip(121,66,-25,.75)
draw.way=()=>rep(7,i=>line(5+i*23,3,5+i*23,97,1.5,.25))+rep(5,i=>line(0,5+i*23,160,5+i*23,1.5,.25))+
 trail(7,t=>[20+117*t,74-44*t],6)+l('M19 38V18H47 M108 84H136V61',2.8,.8)+arrow(18,74,138,29,3.6,.92)
draw.fish=()=>{
 const fish=(x,y,s,o)=>move(x,y,layer(fill('M-18 0C-3 -17 14 -12 24 0C14 12 -3 17 -18 0L-28 10V-10Z')+dot(14,-2,2,1,bg),o),s)
 return rep(3,j=>l(`M-4 ${16+j*32}Q32 ${4+32*j} 66 ${16+j*32}T165 ${16+j*32}`,1.8,.27))+
 l('M-10 67Q55 -2 172 59',2,.58,'3 4')+fish(24,45,.89,.61)+fish(72,34,.93,.36)+fish(129,44,.92,1)+
 fill('M40 105L56 27L72 10L91 18L108 105Z',1,bg)+fill('M40 105L56 27L72 10L91 18L108 105Z',.52)+fill('M40 105L56 27L76 35L83 105Z',.28)+marks(101,24,54,39,7,2.2)}
draw.coherence=()=>grains(91,461,.47,2.5)+rep(4,j=>rep(4,i=>move(17+39*i+(j%2)*9,17+22*j,
 layer(line(-14,4,0,0,3.1,.68)+dot(0,0,4.2),1,'','drift'),.95,j===2&&i===1?112:0)))
draw.monowalk=()=>rep(3,j=>{
 const k=j===1?-1:1
 return move(32+j*49,53,layer(rep(10,i=>{const pt=[[0,-37],[-7,-24],[7,-24],[-10*k,-7],[14*k,-5],[0,0],[-11*k,18],[8*k,17],[-21*k,34],[16*k,36]][i];return dot(...pt,[5.6,3.6,3.6,4,4,3.8,3.7,3.7,4.6,4.6][i])}),.45+j*.26))
})+line(0,94,160,94,1.8,.46)
draw.ballet=()=>{
 const pose=(x,y,s,o)=>move(x,y,layer(dot(0,-30,5.9)+l('M0 -20V5L-3 32 M1 5L18 14L4 19 M0 -18L-14 -13L-20 -26 M0 -18L15 -16L19 -25',4.7)+fill('M-5 -2Q-8 5 -23 7Q0 14 23 7Q8 5 5 -2Z',.96)+dot(-3,33,3.6),o),s)
 return pose(33,50,.89,.35)+pose(124,50,.89,.35)+pose(80,49,1.13,1)+l('M106 14C161 14 157 54 112 56',2,.6,'4 3')+l('M12 70C-19 97 136 104 149 78',2.4,.9)+tip(145,83,-38,.8)}
draw.skiff=()=>rep(5,i=>l(`M0 ${75+i*7}q20 -8 40 0t40 0t40 0t40 0`,1.7,.48))+rep(2,i=>move(35+i*86,64,
 layer(fill('M-33 -8H30L20 4H-18Z')+fill('M-8 -12V-48L18 -12Z',.65)+line(-9,-54,-9,-8,2.5),i?.99:.66)))+
 l('M49 19H109M49 12V26M109 12V26',2.3,.91)+tip(49,19,180,.74)+tip(109,19,0,.74)
draw.rim=()=>ring(79,52,33,5,.8)+ring(79,52,40,1.6,.44,'3 4')+dot(79,52,6)+spin(79,52,l('M0 -33V33M-33 0H33',2,.68)+dot(0,-33,7))+
 line(2,92,158,92,2,.42)+l('M2 91C75 91 31 11 79 16C121 16 89 92 160 92',2.2,.99,'4 4')+arrow(78,52,143,52,3)
draw.seat=()=>line(-6,85,161,85,3,.67)+line(-6,92,161,92,2,.38)+r(16,54,30,28,.36,2)+ring(22,79,5,2.4)+ring(43,79,5,2.4)+
 rep(2,i=>move(69+i*40,68,layer(r(-15,-4,30,8,1,3)+l(i?'M-17 0L-39 -19L-12 -41L4 -25L-5 -1L-25 -20L-46 9':'M-27 -6L-18 -31L-10 -41L-12 -16L-5 -1L-22 -18L-34 9',4)+dot((i?7:-12),-48,6.5)+line(-32,-22,-51,-18,2),i?.95:.44)))+
 arrow(57,11,127,11,2.6,.93)+line(114,17,114,93,1.8,.76,'4 5')
draw.wind=()=>ring(80,50,42,2,.6,'3 5')+spin(80,50,rep(4,i=>move(0,0,fill('M-4 -9L-2 -43H17L3 -5Z',i===0?1:.74)+l('M1 -9L-2 -43H18Z',1.4,.51),1,90*i)))+dot(80,50,6)+arc(80,50,52,132,224,3)+arc(80,50,52,312,405,3,.65)
draw.edgeWalk=()=>'<g fill="none" stroke="white" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"><path d="M12 61L29 25L64 40L93 12" opacity=".82"/><path d="M34 86L64 40L107 66L146 35" opacity=".65"/><path d="M29 25L78 83L107 66L132 89" opacity=".45"/></g><g fill="white"><circle cx="93" cy="12" r="6"/><circle cx="146" cy="35" r="6"/><circle cx="132" cy="89" r="6"/></g>'
draw.pyramid=()=>{
 let pts=[[2,-36],[-37,13],[6,35],[43,14],[-4,-2]]
 return rep(3,j=>move(42+39*j,51,layer(l('M-37 13L2 -36L43 14L6 35ZM6 35L2 -36',2.1,.97)+
 fill('M-37 13L6 35L2 -36Z',.24)+l('M-37 13L-4 -2L43 14M-4 -2L2 -36',1.9,.8,'4 4')+rep(5,i=>dot(...pts[i],4.7)),[.18,.46,1][j]),.85,-31+15*j))}
draw.driftbox=()=>rep(4,j=>move(28+33*j,52,layer(l('M-14 -16H14V17H-14Z',2.2)+r(-13,-15,26,31,.21,0)+dot(14,-16,4.8),.18+.255*j),1,-12-21*j))+
 arrow(17,89,137,89,2.3,.9,'5 4')+arc(84,50,44,213,286,2.3,.78)
draw.longPose=()=>rep(5,j=>line(j*80,0,j*80,100,1.3,.2))+
 rep(4,j=>move(41+j*79,53,layer(mesh(0,0,.94,5+25*j),.27+.245*j)))+rep(3,j=>arrow(71+j*79,13,94+j*79,13,2.5,.7))
draw.ribbonTrack=()=>rep(5,j=>l(`M-4 ${78+6*j}Q38 ${86+4*j} 76 ${49+6*j}T160 ${45+6*j}T240 ${46+6*j}T324 ${4+6*j}`,1.4,.2+j*.05))+
 l('M-3 86C47 88 61 25 99 31S146 76 191 63S260 8 325 15',3.7,.95)+rep(3,j=>{
 const x=[94,188,279][j],y=[30,64,19][j]
 return line(x,y,x,104,1.5,.65,'4 3')+dot(x,y,4.7)+ring(x,y,9,2.5,.86)+marks(x-17,y-16,34,32,7,2.2,.98)
})+rep(13,i=>line(9+i*25,100,9+i*25,93,1.5,.43))
draw.train=()=>rep(9,i=>l(`M${i*41-10} 99L${95+i*12} 18`,1.2,.27))+rep(7,i=>line(0,40+1.43*i*i,320,40+1.43*i*i,1.2,.25))+l('M-2 87L153 19L322 76M-10 53L150 20L321 41',2.6,.66)+
 rep(3,j=>move([49,154,267][j],[52,33,46][j],layer(l('M-7 -22H7 M0 -22V-12M-26 -12H26L40 14H-40Z M-39 15H39L27 24H-28Z',3)+
 rep(5,i=>r(-24+10*i,-6,8,14,.68,1)),[.45,.7,1][j]),[.93,.61,1.24][j]))+
 sensor(117,81,.83,39,1)+sensor(202,81,.83,-39,1)
draw.skyline=()=>rep(9,i=>l(`M${i*25-20} 106L${41+i*10} 20`,1.3,.35))+rep(6,i=>line(-3,35+2.6*i*i,173,35+2.6*i*i,1.6,.31))+
 rep(4,i=>move(10+34*i,31+(i%2)*21,iso(0,0,24,[54,24,46,19][i],19,.89)+rep(3,j=>rep([5,2,4,1][i],k=>r(4+j*6,7+2*j+k*9,3,6,.76,0,bg)))))+line(4,92,147,92,2.1,.8)

draw.toss=()=>{
 const bounds=[-7,114,230,340], high=[62,57,38], low=[35,29,24]
 return line(0,86,320,86,2,.55)+rep(32,i=>line(5+10*i,86,5+10*i,i%5?92:97,1.25,.38))+
 rep(3,j=>{
  const a=bounds[j],b=bounds[j+1],ball=(h,o,dashed)=>{
   const pos=t=>[a+(b-a)*t,80-h*4*t*(1-t)]
   return l('M'+a+' 80 Q'+(a+b)/2+' '+(80-2*h)+' '+b+' 80',dashed?2:2.6,o,dashed?'5 5':'')+
   rep(10,i=>dot(...pos(i/10),2.4+i*.17,(.32+i*.065)*o))+
   (j===1?layer(dot(...pos(.55),7.8,o)+ring(...pos(.55),11.5,1.45,.82),1,'','pulse'):'')
  }
  return ball(high[j],1,false)+ball(low[j],.67,true)+ring(b,80,8,2,.8)+line(b,7,b,82,1.7,.74,'3 5')
 })
}
draw.relay=()=>rep(2,j=>{const y=32+j*38,b=80+j*45
 return line(1,y,158,y,1.7,.41,'5 6')+trail(6,t=>[9+t*(b-9),y],7.6)+line(b-30,y,b,y,4.2,.74)+
 dot(b,y,9)+tip(b+22,y,0,1.15,.93)
})+line(117,3,117,96,2,.47,'4 6')
draw.lanes=()=>rep(2,j=>{const y=29+42*j,b=61+58*j
 return line(-1,y,165,y,1.7,.36,'6 5')+line(b-48,y,b,y,12,.18)+trail(6,t=>[b-52+t*33,y],4.4)+
 move(b,y,r(-19,-11,38,22,.96,6)+r(-8,-9,17,18,.84,3,bg)+r(-5,-8,9,16,.89,1)+rep(2,i=>r(12,-7+10*i,4,5,.47,2,bg)))
})+rep(10,j=>rep(2,i=>r(145+i*7,9*j+5,7,9,(i+j)%2?.79:.15,0)))
draw.rail=()=>r(4,47,152,12,.3,2)+line(2,47,158,47,3,.84)+
 rep(2,i=>move(38+76*i,37,layer(r(-21,-13,42,12,1,4)+line(-15,0,15,0,3)+ring(-12,4,4.4,2)+ring(12,4,4.4,2),i?.99:.42)))+
 line(38,10,38,90,1.8,.77,'4 4')+line(114,10,114,90,1.8,.77,'4 4')+l('M38 77H114',2.8,.99)+tip(38,77,180,.95)+tip(114,77,0,.95)+
 rep(7,i=>line(50+i*9,72,50+i*9,82,1.7,.6))
draw.duet=()=>{
 const box=fill('M38 23L88 32L121 18V44L87 58L38 48Z',.24)+l('M38 23L88 32L121 18V44L87 58L38 48ZM87 32V58M39 36L87 46L121 32 M43 47V61M85 56V69M119 44V56',2,.97)
 const keys=rep(12,i=>line(40+i*4,38+i*.76,40+i*4,46+i*.76,2,.92))
 return line(21,84,141,84,1.7,.6,'3 5')+l('M25 80L39 24L87 57L134 80L87 32L25 80',1.8,.64,'4 4')+
  fill('M38 23L88 32L114 11L64 5Z',.26)+l('M38 23L88 32L114 11L64 5ZM111 12V23M86 31L63 5M38 23L114 11',1.85,.91)+
  box+keys+sensor(23,75,.86,35,1)+sensor(137,75,.86,-33,.8)
}
draw.assembly=()=>l('M2 70L128 51L165 63L36 87Z M2 70V79L36 97L165 74V63 M36 87V97',2.1,.85)+
 rep(10,j=>line(9+j*12,69-j*1.79,44+j*12,84-j*2.15,2,.44))+
 rep(2,i=>iso(53+i*54,51-i*10,24,20,17,i?.6:.98)+line(65+i*54,55-i*10,81+i*54,46-i*10,1.8,.74))+
 l('M8 60L18 34L48 5L74 27V36 M21 58L28 36L48 16L65 31V36 M8 60L28 36L18 34L48 16V5L65 31L74 27',2.6,.91)+
 rep(3,i=>{const xy=[[22,35],[48,11],[69,29]][i];return ring(...xy,6,2.4)+dot(...xy,3.5)})+
 l('M53 46V37H85V46',3.1)+mesh(70,60,.4,0,.76)+arrow(90,32,121,27,2.6,.87,'4 4')

draw.surfaceTurn=()=>{
 const outline='M-28 -31L-12 -18L0 -24L13 -18L28 -31 M-12 -18L-5 -1L-27 10L-1 14L27 9L5 -1L13 -18ZM-5 -1H5L-12 -18 M-5 -1L-1 14L5 -1 M-27 10L5 -1L27 9L-5 -1 M-4 14L-1 39L3 14L19 21L4 28L12 21L9 14'
 const person=fill('M-12 -18L0 -24L13 -18L5 -1L27 9L-1 14L-27 10L-5 -1Z',.3)+l(outline,2.35,.93)+
  dot(0,-33,6.7,.82)+l('M-6 -34L0 -27L6 -35L-2 -40Z M-1 -27V-21',1.6,.95)+
  [[-28,-31],[28,-31],[-12,-18],[13,-18],[-5,-1],[5,-1],[-1,14],[-27,10],[27,9],[19,21],[-1,39]].map(p=>dot(...p,2.7)).join('')
 return e(80,84,68,12,1.8,.54,'3 4')+
   rep(5,i=>line(9+i*36,98,56+i*12,57,1.32,.28))+
   move(36,52,layer(person,.37),.89,-10)+move(124,52,layer(person,.32),.89,11)+move(80,50,person,1.03)+
   l('M55 11C17 11 4 21 6 35M104 11C141 11 155 19 154 34',1.9,.86,'4 4')+tip(153,34,98,.78,.9)
}

/* One new illustration per motion task. Paired marks are schematic, not answer labels. */
draw.bounces=()=>line(6,89,155,89,2,.35)+l('M10 17Q24 18 43 81Q77 -54 115 80Q137 15 150 13',2.7,.9,'4 5')+rep(7,i=>{const [x,y]=[[11,17],[29,39],[43,80],[79,14],[100,37],[115,80],[143,20]][i];return layer(dot(x,y,8.6)+move(x,y,l('M0 -8V8M-8 0H8M-6 -5Q1 0 -6 5',1.4,.82,'',bg),1,i*34),i===0||i===3||i===5?1:.55)})
draw.gearPress=()=>{const gear=(x,y,s)=>move(x,y,rep(12,i=>move(0,0,r(-3.9,-32,7.8,9,.68,1),1,i*30))+ring(0,0,23,7,.8)+rep(6,i=>move(0,0,line(0,0,0,22,4,.73),1,i*60))+dot(0,0,5),s);return gear(61,35,.91)+gear(103,35,.54)+r(29,88,68,5,.6)+r(40,72,43,9,1)+l('M61 74L45 45',6)+dot(45,45,7)+dot(45,45,3,1,dark)+arrow(117,51,117,84,3,.75)+arrow(136,83,136,51,3,.5)}
draw.popCup=()=>r(13,56,80,30,.84,5)+r(22,62,46,6,.6,3,bg)+dot(82,70,4,1,bg)+rep(2,i=>move(35+34*i,17+i*18,fill('M-12 17V6C-20 -5 -7 -11 0 -10C11 -11 20 -4 12 6V17Z',1)+l('M-9 14V6Q-16 -7 0 -7Q15 -7 9 6V14',1.5,.8,'',bg),.95,i?-6:7))+line(35,41,35,51,2,1,'3 4')+l('M104 36H137V53Q137 67 121 67Q104 67 104 53ZM138 41C157 35 153 56 138 55',4)+arrow(120,28,120,10,2.6)+line(9,89,151,89,2,.53)+l('M108 76H137',2,.5,'2 4')
draw.school=()=>{const fish=(x,y,s,op)=>layer(move(x,y,fill('M-18 0Q-6 -17 12 -3L21 -10L20 10L12 3Q-6 17 -18 0Z')+dot(-9,-1,1.75,1,bg)+l('M0 -6Q-5 -3 0 6',2,1,'',bg),s,-12),op);return fish(29,37,1,1)+l('M16 56Q36 98 54 42T90 38',2.8,.9,'3 5')+rep(4,i=>fish(81+i%2*40,14+i*23,.78,i===1?.58:1))+rep(5,i=>ring(140+4*Math.sin(i*1.5),13+18*i,2+(i%3),1.3,.4))}
draw.chase=()=>rep(3,i=>move(10+67*i,3,fill('M0 90L4 60L0 2H17L16 52 20 90Z',.3)+l('M10 55L25 24M7 26L-1 15',5,.35)))+l('M2 77C43 90 62 46 93 65S130 83 159 58',2,.72,'4 5')+move(35,59,fill('M-23 3L-40 -6Q-34 12 -14 12L6 9L14 -2L25 -5L18 -10L10 -19L7 -7L-13 -8Z')+dot(15,-8,1.4,1,bg)+l('M-14 8L-26 16M2 5L18 12',4)) +move(105,47,dot(0,0,11)+dot(13,-6,9)+dot(-12,-3,5)+l('M9 -10L-2 -24M15 -12L11 -27M3 7L18 11M-2 7L-17 14',5)+dot(16,-7,1.6,1,bg))
draw.split=()=>line(9,91,150,91,2,.4)+line(26,16,134,16,4)+rep(2,i=>move(i?135:25,16,r(-5,-12,10,24,.85)+r(7,-9,4,18,.5)+r(-11,-9,4,18,.5)))+dot(80,30,9)+l('M54 17L68 42H92L106 17M80 42V61L54 69L49 87M80 61L108 74L119 87',6)+l('M80 62L73 87M80 62L89 87',4,.37,'3 6')+l('M43 88H52M117 88H127',5)
draw.cart=()=>rep(5,i=>r(5+32*i,14,26,14,.29,4))+arrow(110,7,45,7,2.4,.73)+move(79,57,l('M-55 -23H-45L-31 15H39L48 -13H-39M-32 15L-34 20H40',3)+rep(5,i=>dot(-28+14*i,-20,6.8,.92))+rep(4,i=>line(-22+i*17,-10,-20+i*17,12,2.2,.55))+dot(-22,28,6)+dot(27,28,6))+line(9,94,151,94,2,.5,'9 6')+arrow(49,42,7,42,2.4,.73)
draw.flip=()=>l('M7 74Q32 104 65 74ZM63 75L92 64',4)+r(101,83,48,6,.7,3)+e(125,77,22,4,3)+l('M32 69Q63 -37 125 67',2,.64,'3 5')+rep(4,i=>{const [x,y]=[[35,60],[53,28],[85,20],[112,43]][i];return layer(move(x,y,e(0,0,14,3.6,3)+dot(-5,-1,1.7),1,4+i*65),.45+i*.18)})
draw.fanGrid=()=>move(80,50,ring(0,0,43,3,.7)+rep(4,i=>move(0,0,fill('M-2 -4Q-17 -26 0 -36Q16 -42 18 -31L4 -3Z',.93),1,i*90+23))+rep(4,i=>ring(0,0,11+i*9,1.1,.5))+rep(8,i=>move(0,0,line(0,0,0,42,1.4,.48),1,i*45))+dot(0,0,7)+l('M-49 8A49 49 0 0 1 -36 -32',2)+tip(-36,-32,-50,.9))
draw.liftID=()=>r(14,47,70,26,.75,4)+l('M18 49L25 13H71L85 52M92 20V76H147',4)+dot(33,79,10)+dot(73,79,10)+r(33,48,36,22,1,3,dark)+rep(2,i=>move(41+i*24,51+i*16,l('M0 0H9V8H0V16H9',2.8),.97,i*180))+ring(122,55,15,8,.9)+ring(122,55,6,2,.5)+arrow(147,58,147,23,2.3)+line(9,91,153,91,2,.48)

const cover=(s,key)=>`<svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" class="study study-${key}"><g stroke-linecap="round" stroke-linejoin="round">${s}</g></svg>`;
window.NBArt={fig:k=>{if(!draw[k])throw Error('Unknown diagram '+k);return cover(draw[k](),k)},keys:Object.keys(draw)};
})();

function mountTaskMap(panel,main,zh,esc){
'use strict'
const lang=zh?'zh':'en',slot=zh?1:0,L=(en,cn)=>zh?cn:en,$=(selector,base=panel)=>base.querySelector(selector)
const selected3d=["H04", "H08", "I05", "N03", "N06", "R04", "R08", "U02", "U06"]
const groups=main.filter(q=>q.group===q.id)
const catalog=new Map(groups.map(q=>[q.id,q]))
const tags=groups.map(q=>[q.id,q.cue]),index={tag:Object.fromEntries(tags)}
const nxNames={"B07":["Common direction","同向点群"],
"B08":["Common direction","同向点群"],
"B09":["Common direction","同向点群"],
"B10":["Common direction","同向点群"],
"B11":["Motion pairing","同步配对"],
"B12":["Motion pairing","同步配对"],
"B13":["Motion pairing","同步配对"],
"B14":["Motion pairing","同步配对"],
"B15":["Wheel motion","平移与旋转"],
"B16":["Wheel motion","平移与旋转"],
"B17":["Wheel motion","平移与旋转"],
"B18":["Wheel motion","平移与旋转"],
"B19":["Point-light action","关节点动作"],
"B20":["Point-light action","关节点动作"],
"B21":["Point-light action","关节点动作"],
"B22":["Point-light action","关节点动作"],
"B23":["Crossing walkers","双人交错"],
"B24":["Crossing walkers","双人交错"],
"B25":["Crossing walkers","双人交错"],
"B26":["Crossing walkers","双人交错"],
"B27":["Gait","步态辨别"],
"B28":["Gait","步态辨别"],
"B29":["Gait","步态辨别"],
"B30":["Gait","步态辨别"],
"B31":["Three dots on edges","三点沿棱运动"],
"B32":["Three dots on edges","三点沿棱运动"],
"B33":["Three dots on edges","三点沿棱运动"],
"B34":["Three dots on edges","三点沿棱运动"],
"B35":["Three dots on edges","三点沿棱运动"],
"B36":["Three dots on edges","三点沿棱运动"],
"B37":["Three dots on edges","三点沿棱运动"],
"B38":["Three dots on edges","三点沿棱运动"],
"B39":["Three dots on edges","三点沿棱运动"],
"B40":["Three dots on edges","三点沿棱运动"],
"B41":["Three dots on edges","三点沿棱运动"],
"B42":["Three dots on edges","三点沿棱运动"],
"B43":["Three dots on edges","三点沿棱运动"],
"B44":["Three dots on edges","三点沿棱运动"],
"B45":["Three dots on edges","三点沿棱运动"],
"B46":["Three dots on edges","三点沿棱运动"],
"B47":["Three dots on edges","三点沿棱运动"],
"B48":["Three dots on edges","三点沿棱运动"],
"B49":["Three dots on edges","三点沿棱运动"],
"B50":["Three dots on edges","三点沿棱运动"],
"Q001":["Holes & contours","孔洞与轮廓"],
"Q002":["Holes & contours","孔洞与轮廓"],
"Q003":["Plate thickness","薄板厚度"],
"Q004":["Plate thickness","薄板厚度"],
"Q005":["Handedness","镜像辨别"],
"Q006":["Handedness","镜像辨别"],
"Q007":["Axis of rotation","旋转轴"],
"Q008":["Axis of rotation","旋转轴"],
"Q009":["Object count","物体计数"],
"Q010":["Object count","物体计数"],
"Q011":["Rotation direction","旋转方向"],
"Q012":["Rotation direction","旋转方向"],
"Q013":["Grid translation","格点平移"],
"Q014":["Grid translation","格点平移"],
"Q015":["Extrema & spin","极值与旋向"],
"Q016":["Extrema & spin","极值与旋向"],
"Q017":["Planar motion · SE(2)","平面运动 · SE(2)"],
"Q018":["Planar motion · SE(2)","平面运动 · SE(2)"],
"Q019":["Object pose · SE(3)","物体位姿 · SE(3)"],
"Q020":["Object pose · SE(3)","物体位姿 · SE(3)"],
"Q021":["Relative pose · SE(3)","相对位姿 · SE(3)"],
"Q022":["Relative pose · SE(3)","相对位姿 · SE(3)"],
"Q027":["Direction changes","方向反转"],
"Q028":["Direction changes","方向反转"],
"Q029":["Camera or object?","物动还是镜头动"],
"Q030":["Camera or object?","物动还是镜头动"],
"Q031":["Surface slippage","表面滑移"],
"Q032":["Surface slippage","表面滑移"],
"Q033":["Moving letters","移动字母"],
"Q034":["Moving letters","移动字母"],
"Q035":["Rotating type","立体字旋转"],
"Q036":["Rotating type","立体字旋转"],
"Q037":["Slit reading","狭窗读码"],
"Q038":["Slit reading","狭窗读码"],
"Q039":["Directional signs","方向与标牌"],
"Q040":["Directional signs","方向与标牌"],
"Q041":["Ordered codes","时序读码"],
"Q042":["Ordered codes","时序读码"],
"Q043":["Identity after occlusion","遮挡后身份"],
"Q044":["Identity after occlusion","遮挡后身份"],
"Q045":["Point trajectory","逐帧点轨迹"],
"Q046":["Point trajectory","逐帧点轨迹"],
"M01":["Dribble direction","运球落点"],
"M02":["Dribble direction","运球落点"],
"M03":["Dribble direction","运球落点"],
"M04":["Dribble direction","运球落点"],
"M05":["Crank and piston","曲柄与压杆"],
"M06":["Crank and piston","曲柄与压杆"],
"M07":["Crank and piston","曲柄与压杆"],
"M08":["Crank and piston","曲柄与压杆"],
"M09":["Breakfast timing","早餐的三个事件"],
"M10":["Breakfast timing","早餐的三个事件"],
"M11":["Breakfast timing","早餐的三个事件"],
"M12":["Breakfast timing","早餐的三个事件"],
"M13":["Schooling fish","鱼群的共同运动"],
"M14":["Schooling fish","鱼群的共同运动"],
"M15":["Schooling fish","鱼群的共同运动"],
"M16":["Schooling fish","鱼群的共同运动"],
"M17":["Behind the trunks","林间重现"],
"M18":["Behind the trunks","林间重现"],
"M19":["Behind the trunks","林间重现"],
"M20":["Behind the trunks","林间重现"],
"M21":["Split and recovery","分腿与收步"],
"M22":["Split and recovery","分腿与收步"],
"M23":["Split and recovery","分腿与收步"],
"M24":["Split and recovery","分腿与收步"],
"M25":["Tracking the cart","跟拍中的停车"],
"M26":["Tracking the cart","跟拍中的停车"],
"M27":["Tracking the cart","跟拍中的停车"],
"M28":["Tracking the cart","跟拍中的停车"],
"M29":["Pancake rotation","薄饼的两次翻转"],
"M30":["Pancake rotation","薄饼的两次翻转"],
"M31":["Pancake rotation","薄饼的两次翻转"],
"M32":["Pancake rotation","薄饼的两次翻转"],
"M33":["Fan geometry","风扇结构"],
"M34":["Fan geometry","风扇结构"],
"M35":["Fan geometry","风扇结构"],
"M36":["Fan geometry","风扇结构"],
"M37":["Forklift ID","叉车车号"],
"M38":["Forklift ID","叉车车号"],
"M39":["Forklift ID","叉车车号"],
"M40":["Forklift ID","叉车车号"],
"Q051":["Wayfinding at the Sorbonne · Projected sign width at three instants","索邦广场导览牌 · 三帧之间导览牌水平跨度的变化"],
"Q052":["Wayfinding at the Sorbonne · Read the distance on the rotating sign","索邦广场导览牌 · 读转动路牌上的距离"],
"Q053":["Wayfinding at the Sorbonne · Sign crossing the image midline","索邦广场导览牌 · 导览牌中心是否从画面左半边移到右半边"],
"Q054":["Street sign · Track through occlusion","索邦广场导览牌 · 遮挡前后的跟踪"],
"CAM-055":["Street sign · Match the camera path","索邦广场导览牌 · 匹配相机轨迹"],
"Q056":["Shibuya scramble · Taxi heading and change in projected width","涩谷斜交路口 · 出租车转向与车身水平跨度变化"],
"Q057":["Shibuya scramble · Read the taxi stand number","涩谷斜交路口 · 读途经的站牌编号"],
"Q058":["Shibuya scramble · How the taxi turns on screen","涩谷斜交路口 · 出租车在画面中的朝向变化"],
"Q059":["Taxi turn · Track through occlusion","涩谷斜交路口 · 遮挡前后的跟踪"],
"CAM-060":["Taxi turn · Match the camera path","涩谷斜交路口 · 匹配相机轨迹"],
"Q061":["Platform door reversal","站台车门的反向动作"],
"Q062":["Under the station vault · Train entering the rightmost quarter","拱顶站台接车 · 车头右缘首次进入画面右侧四分之一区域的时刻"],
"Q064":["Train doors · Track through occlusion","拱顶站台接车 · 遮挡前后的跟踪"],
"CAM-065":["Train doors · Match the camera path","拱顶站台接车 · 匹配相机轨迹"],
"Q066":["Quayside lift · Container width reaching 1.5 times its initial value","岸桥吊装 · 箱体水平跨度达到起始值 1.5 倍所需的帧数"],
"Q067":["Quayside lift · 3D point on the container wall","岸桥吊装 · 箱壁上一点的三维轨迹"],
"Q068":["Quayside lift · Change in projected container width","岸桥吊装 · 集装箱在画面中的水平跨度变化"],
"Q069":["Container hoist · Track through occlusion","岸桥吊装 · 遮挡前后的跟踪"],
"CAM-070":["Container hoist · Match the camera path","岸桥吊装 · 匹配相机轨迹"],
"Q071":["Testing the lock gates","船闸试开"],
"Q072":["Canal lock · Bow crossing a target pixel","船闸通行 · 船头首次覆盖指定像素的时刻"],
"Q074":["Canal gates · Track through occlusion","船闸通行 · 遮挡前后的跟踪"],
"CAM-075":["Canal gates · Match the camera path","船闸通行 · 匹配相机轨迹"],
"Q076":["Aircraft pushback · Towbar angle and projected length","客机推出 · 牵引杆投影的倾斜和长短"],
"Q077":["Aircraft pushback · 3D point on the tug step","客机推出 · 牵引车踏板上一点的三维轨迹"],
"Q078":["Aircraft pushback · Time clipped by the left edge","客机推出 · 机身被画面左边界连续截断的时长"],
"Q079":["Aircraft pushback · Track through occlusion","客机推出 · 遮挡前后的跟踪"],
"CAM-080":["Aircraft pushback · Match the camera path","客机推出 · 匹配相机轨迹"],
"Q083":["Mobile shelving · Visible area of the moving rack and robot","货架搬运 · 货架、货物和搬运车的可见面积占比"],
"Q084":["The rack lift · Track through occlusion","货架搬运 · 遮挡前后的跟踪"],
"CAM-085":["The rack lift · Match the camera path","货架搬运 · 匹配相机轨迹"],
"Q086":["Chip placement · Interval of largest chip rotation","芯片贴装 · 芯片相对电路板转角最大的时段"],
"Q087":["Chip placement · Nozzle passing row 80","芯片贴装 · 吸嘴回升时最低点首次越过第 80 行的时刻"],
"Q089":["Chip placement · Track through occlusion","芯片贴装 · 遮挡前后的跟踪"],
"CAM-090":["Chip placement · Match the camera path","芯片贴装 · 匹配相机轨迹"],
"Q096":["Subsea inspection · Change in vehicle height on screen","水下管线巡检 · 巡检器最低边缘在三帧之间的高度变化"],
"Q097":["Subsea inspection · 3D point on the inspection probe","水下管线巡检 · 巡检器前端一点的三维轨迹"],
"Q098":["Subsea inspection · Horizontal displacement of the vehicle","水下管线巡检 · 巡检器的水平净位移"],
"Q099":["Pipe inspection · Track through occlusion","水下管线巡检 · 遮挡前后的跟踪"],
"CAM-100":["Pipe inspection · Match the camera path","水下管线巡检 · 匹配相机轨迹"],
"Q101":["Desk chair · Interval and direction of backrest motion","工位转椅 · 椅背主要位移的时段与方向"],
"Q103":["Desk chair · Horizontal displacement of the backrest","工位转椅 · 椅背中心在首末帧之间的水平距离"],
"Q104":["Swivel chair · Track through occlusion","工位转椅 · 遮挡前后的跟踪"],
"CAM-105":["Swivel chair · Match the camera path","工位转椅 · 匹配相机轨迹"],
"Q107":["Laundromat · Identify the washer that opens","自助洗衣房 · 读正在开门的洗衣机编号"],
"Q108":["Laundromat · Change in projected door width","自助洗衣房 · 圆形机门在画面中的水平跨度变化"],
"Q109":["Washer door · Track through occlusion","自助洗衣房 · 遮挡前后的跟踪"],
"CAM-110":["Washer door · Match the camera path","自助洗衣房 · 匹配相机轨迹"],
"Q111":["A book changes support","还书车上的交接"],
"Q113":["Library book cart · Vertical motion of the loaded top shelf","图书馆还书车 · 上层搁板和书本的竖直位移"],
"Q114":["Library cart · Track through occlusion","图书馆还书车 · 遮挡前后的跟踪"],
"CAM-115":["Library cart · Match the camera path","图书馆还书车 · 匹配相机轨迹"],
"Q116":["Grand piano · Vertical rise of the lid corner","三角钢琴 · 琴盖自由角升高的距离"],
"Q117":["Grand piano · 3D point on the piano lid","三角钢琴 · 琴盖上一点的三维轨迹"],
"Q118":["Grand piano · Change in piano lid width","三角钢琴 · 钢琴活动盖板在画面中的水平跨度变化"],
"Q119":["Grand piano · Track through occlusion","三角钢琴 · 遮挡前后的跟踪"],
"CAM-120":["Grand piano · Match the camera path","三角钢琴 · 匹配相机轨迹"],
"Q122":["River launch · Bow entering the last 40 columns","河湾下水台 · 船头首次进入画面最右侧 40 列的时刻"],
"Q123":["River launch · Horizontal motion of the left edge of the canoe","河湾下水台 · 独木舟船体最左端的水平位移"],
"Q124":["Canoe stroke · Track through occlusion","河湾下水台 · 遮挡前后的跟踪"],
"CAM-125":["Canoe stroke · Match the camera path","河湾下水台 · 匹配相机轨迹"],
"Q126":["Passing gondolas","缆车交会"],
"Q127":["Alpine gondola · 3D point on a passing cabin","雪岭缆车 · 吊厢上一点的三维轨迹"],
"Q128":["Alpine gondola · Final horizontal displacement of the nearer cabin","雪岭缆车 · 最后一秒近侧车厢中心的水平净位移"],
"Q129":["Crossing gondolas · Track through occlusion","雪岭缆车 · 遮挡前后的跟踪"],
"Q133":["Lighthouse point · Horizontal displacement of the lighthouse top","灯塔岬角 · 灯塔顶部在画面中的水平净位移"],
"Q134":["Passing sail · Track through occlusion","灯塔岬角 · 遮挡前后的跟踪"],
"CAM-135":["Passing sail · Match the camera path","灯塔岬角 · 匹配相机轨迹"],
"Q136":["Wind rotor direction and angle","风轮的转向与转角"],
"Q138":["Desert windmill · Does the rotor turn more than half a revolution?","荒漠风泵 · 叶轮转动是否超过半圈"],
"Q139":["Windmill · Track through occlusion","荒漠风泵 · 遮挡前后的跟踪"],
"Q141":["Walking the steps · Net motion of the climber’s upper body","台阶上的行人 · 上身净位移方向"],
"Q144":["Up the steps · Track through occlusion","台阶上的行人 · 遮挡前后的跟踪"],
"CAM-145":["Up the steps · Match the camera path","台阶上的行人 · 匹配相机轨迹"],
"Q149":["Studio turn · Track through occlusion","排练厅里的转身 · 遮挡前后的跟踪"],
"CAM-150":["Studio turn · Match the camera path","排练厅里的转身 · 匹配相机轨迹"],
"Q152":["Flower handoff · Hand leaving the cropped view","花市交接 · 右侧递花的手首次完全离开裁剪区域的时刻"],
"Q153":["Flower handoff · Position of the bouquet at the end","花市交接 · 花束中心在末帧所处的画面半区"],
"Q154":["Passing flowers · Track through occlusion","花市交接 · 遮挡前后的跟踪"],
"CAM-155":["Passing flowers · Match the camera path","花市交接 · 匹配相机轨迹"],
"Q157":["Indoor climbing · 3D point on the reaching hand","室内攀岩 · 上探的手上一点的三维轨迹"],
"Q158":["Indoor climbing · Hand reaching the top third","室内攀岩 · 末帧手掌中心是否进入画面上三分之一区域"],
"Q159":["The next hold · Track through occlusion","室内攀岩 · 遮挡前后的跟踪"],
"Q161":["Rowing stroke timing","划船机上的动作配合"],
"Q162":["Rowing practice · Both hands passing column 144","划船训练 · 双手首次完全越过第 144 列的时刻"],
"Q164":["Rowing stroke · Track through occlusion","划船训练 · 遮挡前后的跟踪"],
"CAM-165":["Rowing stroke · Match the camera path","划船训练 · 匹配相机轨迹"],
"Q166":["Robot transfer · Read the two-character code","机械臂分拣 · 读特写中的两位编号"],
"Q167":["Robot transfer · Carton passing column 160","机械臂分拣 · 纸箱首次完全越过第 160 列的时刻"],
"Q168":["Robot arm and carton","机械臂分拣"],
"Q169":["Robot gripper · Track through occlusion","机械臂分拣 · 遮挡前后的跟踪"],
"CAM-170":["Robot gripper · Match the camera path","机械臂分拣 · 匹配相机轨迹"],
"Q171":["Fan assembly · Count turns separated by pauses","风扇装配 · 数停顿隔开的拧紧动作"],
"Q172":["Fan assembly · Blade completing a quarter turn","风扇装配 · 扇叶首次转过四分之一圈的时刻"],
"Q173":["Fan assembly · Fan transition from rest to rotation","风扇装配 · 风扇是否由静止转为旋转"],
"Q174":["Tightening a screw · Track through occlusion","风扇装配 · 遮挡前后的跟踪"],
"CAM-175":["Tightening a screw · Match the camera path","风扇装配 · 匹配相机轨迹"],
"Q176":["Basketball scoreboard","篮球记分牌"],
"Q177":["Jump shot · Frame of the shot’s apex","运球跳投 · 篮球到达最高点的帧"],
"Q178":["Jump shot · Downward passage through the hoop","运球跳投 · 篮球是否向下穿过篮圈"],
"Q179":["Jump shot · Track through occlusion","运球跳投 · 遮挡前后的跟踪"],
"CAM-180":["Jump shot · Match the camera path","运球跳投 · 匹配相机轨迹"],
"Q181":["Split jerk · Read the mass in kilograms","分腿挺举 · 读出重量数值"],
"Q182":["Split jerk · Weight plates reaching the upper third","分腿挺举 · 左侧杠铃片首次全部进入画面上三分之一区域的时刻"],
"Q183":["Split jerk · Barbell raised and held overhead","分腿挺举 · 杠铃是否举起并保持在头顶上方"],
"Q184":["Split jerk · Track through occlusion","分腿挺举 · 遮挡前后的跟踪"],
"CAM-185":["Split jerk · Match the camera path","分腿挺举 · 匹配相机轨迹"],
"Q186":["Breakfast service · Pancake centre relative to the pan rim","早餐厨房 · 两次抛饼时薄饼中心与锅口中心的水平距离"],
"Q187":["Breakfast service · Frame of the first toss’s apex","早餐厨房 · 首次抛饼到达最高点的帧"],
"Q188":["Pancake toss","薄饼抛接"],
"Q189":["Pancake toss · Track through occlusion","早餐厨房 · 遮挡前后的跟踪"],
"CAM-190":["Pancake toss · Match the camera path","早餐厨房 · 匹配相机轨迹"],
"Q191":["Forest chase · Read two arrow directions","林间追逐 · 读出两块路牌的朝向"],
"Q192":["Forest chase · First full occlusion of the hare","林间追逐 · 野兔首次被完全遮挡的时刻"],
"Q193":["Over the fallen log","越过倒木"],
"CAM-195":["Over the log · Match the camera path","林间追逐 · 匹配相机轨迹"],
"Q196":["Coral reef · Direction and apparent size of the submersible","珊瑚礁 · 潜水器的移动方向和轮廓大小变化"],
"Q197":["Coral reef · Fish covering a target pixel","珊瑚礁 · 鱼首次遮住指定像素的时刻"],
"Q198":["Coral reef · Fish direction across the turtle","珊瑚礁 · 鱼群游过海龟前方的方向"],
"Q199":["Reef crossing · Track through occlusion","珊瑚礁 · 遮挡前后的跟踪"],
"CAM-200":["Reef crossing · Match the camera path","珊瑚礁 · 匹配相机轨迹"],
"MX01B":["Direction faced while running","跑动时的朝向"],
"MX02A":["Read the moving digits","从左到右读两个数字"],
"MX04A":["Which digit passes in front","交叉时前方的数字"],
"MX06A":["Which digit passes in front","交叉时前方的数字"],
"MX08A":["Read the moving digits","从左到右读两个数字"],
"MX09B":["Phase after crossing","换边后的升降节奏"],
"MX10B":["Direction faced while running","跑动时的朝向"],
"MX11B":["Phase after crossing","换边后的升降节奏"],
"H04":["Flower handoff · Dynamic mesh","花市交接 · 动态网格"],
"H08":["Rowing practice · Dynamic mesh","划船训练 · 动态网格"],
"I05":["Laundromat · Dynamic mesh","自助洗衣房 · 动态网格"],
"N03":["Alpine gondola · Dynamic mesh","雪岭缆车 · 动态网格"],
"N06":["Desert windmill · Dynamic mesh","荒漠风泵 · 动态网格"],
"R04":["Chip placement · Dynamic mesh","芯片贴装 · 动态网格"],
"R08":["Subsea inspection · Dynamic mesh","水下管线巡检 · 动态网格"],
"U02":["Shibuya scramble · Dynamic mesh","涩谷斜交路口 · 动态网格"],
"U06":["Canal lock · Dynamic mesh","船闸通行 · 动态网格"]}
const query='?'+(zh?'lang=zh&':'')
function destinations(key){
 if(selected3d.includes(key)){
   const name=nxNames[key][slot]
   return [key==='N03'?'reconstruct/index.html?lang='+lang:query+'mesh='+key+'#map',name,key==='N03'?'':'data-mesh="'+key+'"']
 }
 const q=catalog.get(key)
 if(!q)throw Error('Missing task '+key)
 return [query+'q='+key+'#tasks',q.title,'data-question="'+key+'"']
}
const skills=[
 ['direction','Direction & displacement','方向与位移','Which way did it go?','先往哪里走？最后到了哪里？'],
 ['pace','Speed & repetition','快慢与重复','Which is faster? How many cycles?','谁更快？重复了几次？'],
 ['timing','Timing & synchrony','同步与先后','Do two events coincide?','同时发生，还是有先后？'],
 ['grouping','Motion detection & grouping','发现运动与分组','What moves? Which parts move together?','谁在动？哪些点一起动？'],
 ['track','Tracking & occlusion','追踪与遮挡','After an occlusion, who reappears first?','遮挡后谁先出现？还能认出原来的目标吗？'],
 ['action','Body motion','人体动作','What did the moving joints do?','只看关节的运动，能认出动作吗？'],
 ['relative','Relative motion','相对运动','Did the object move, or the observer?','换一个参照物，谁在动？'],
 ['pose','Rotation & pose','旋转与位姿','Which object pose or camera path fits the motion?','哪种物体姿态或相机轨迹符合画面？'],
 ['structure','Shape from motion','从运动恢复形状','What 3D structure fits these views?','什么形状能产生这样的运动？'],
 ['reading','Reading in motion','运动中读标记','Which markings emerge over time?','把几帧线索拼起来，能读出什么？'],
 ['rebuild','Scene reconstruction','动态场景重建','Can you recreate the motion from another view?','换个相机位置，运动还对得上吗？']
]
const ink={
 timing:['#2778ee','#184eaf'], direction:['#1765dc','#12459c'], pace:['#285aca','#143e9f'],
 track:['#168a4c','#08613a'],grouping:['#18a36f','#09613f'],action:['#008982','#00615f'],relative:['#097d86','#085464'],
 pose:['#e57708','#934204'],structure:['#883be3','#5b1fa9'],reading:['#de382d','#ae241a'],rebuild:['#525c6b','#303846']
}
const mini={
 timing:['Timing','同步与先后'],direction:['Direction','方向与位移'],pace:['Speed','快慢与重复'],
 track:['Tracking','追踪与遮挡'],grouping:['Motion grouping','运动分组'],action:['Body motion','人体动作'],relative:['Relative motion','相对运动'],
 pose:['Pose','旋转与位姿'],structure:['Shape','恢复形状'],reading:['Reading','读标记'],rebuild:['Reconstruction','动态重建']
}
const tiny={pace:['Pace','快慢'],direction:['Direction','方向'],pace:['Speed','快慢'],grouping:['Grouping','分组'],action:['Action','动作'],reading:['Read','读字'],relative:['Relative','相对运动'],structure:['Shape','形状'],rebuild:['Rebuild','重建']}
const group=Object.fromEntries(skills.map(([id,en,zh,why,whyz])=>{
 const n=id==='rebuild'?selected3d.length:tags.filter(x=>x[1]===id).length
 return [id,{id,n,title:L(en,zh),why:L(why,whyz)}]
}))
const studies={
 timing:['popCup:M09 apex:Q177','seat:Q161'],
 direction:['bounces:M01 lock:Q071'],
 pace:['gearPress:M05 relay:Q027'],
 track:['occlude:Q043 walkers:B23','ribbonTrack:Q045','chase:M17 cable:Q129','grip:Q169 hop:Q179','stepPath:Q144 rotor:Q139'],
 grouping:['coherence:B07 school:M13'],
 action:['monowalk:B27 split:M21'],
 relative:['cart:M25 rim:B15','piano:Q118 parallax:Q029','crane:Q068 flip:Q186'],
 pose:['flip:M29 turn:Q011','driftbox:Q017 rot3d:Q019','longPose:Q021','frustum:CAM-055 orbit:CAM-150','wind:Q136 horizon:CAM-065'],
 structure:['edgeWalk:B31 stack:Q009','fanGrid:M33 plates:Q003','mirror:Q005 piano:Q116'],
 reading:['matrix:Q033','slit:Q037','liftID:M37','scoreboard:Q176'],
 rebuild:['train:N03 assembly:R04']
}
const medium={
 timing:['popCup:M09 apex:Q177 seat:Q161'],
 direction:studies.direction,pace:studies.pace,
 grouping:studies.grouping,action:studies.action,
 track:['occlude:Q043 walkers:B23 cable:Q129','ribbonTrack:Q045 chase:M17','grip:Q169 hop:Q179 rotor:Q139'],
 relative:studies.relative,
 pose:['flip:M29 turn:Q011 rot3d:Q019','driftbox:Q017 longPose:Q021','frustum:CAM-055 orbit:CAM-150 horizon:CAM-065'],
 structure:studies.structure, reading:['matrix:Q033 liftID:M37','slit:Q037 scoreboard:Q176'],
 rebuild:['train:N03 assembly:R04']
}
const phone={
 direction:['bounces:M01'],pace:['gearPress:M05'],grouping:['school:M13'],
 timing:['popCup:M09 apex:Q177'],action:['split:M21'],
 track:['walkers:B23 occlude:Q043','ribbonTrack:Q045','cable:Q129 chase:M17'],
 relative:['cart:M25','rim:B15','parallax:Q029'],
 pose:['flip:M29 turn:Q011','longPose:Q021','frustum:CAM-055 orbit:CAM-150'],
 structure:['edgeWalk:B31','fanGrid:M33','plates:Q003'],
 reading:['liftID:M37','slit:Q037'],
 rebuild:['train:N03']
}
const broad=['ribbonTrack','longPose','train','toss']
const examples=(rows,id)=>rows.map(row=>row.split(' ').map(token=>{
 const [art,key]=token.split(':')
 if((index.tag[key]||'rebuild')!==id)throw Error('Map category mismatch '+key)
 const [url,name,attr]=destinations(key)
 const caption=nxNames[key][slot],code=(id==='rebuild'?'3D-':'')+key
 return {art,key,url,name,attr,caption,code,span:broad.includes(art)?2:1}
}))
for(const style of [studies,medium,phone])for(const [id,rows]of Object.entries(style))style[id]=examples(rows,id)
const wideGrid=['timing.direction.pace','track','grouping.action.relative','pose','structure+reading.rebuild']
const tallGrid=['direction.pace.grouping','timing.action','track.relative','pose.structure','reading.rebuild']
const weight=str=>str.split(/[.+]/).reduce((n,id)=>n+group[id].n,0)
const parts=(arr,extent,get,doIt)=>{
 let prev=0,amount=arr.reduce((n,x)=>n+get(x),0)
 for(const part of arr){
   const next=prev+get(part)
   doIt(part,prev*extent/amount,(next-prev)*extent/amount)
   prev=next
 }
}
const rnd=n=>Math.round(n*100)/100
const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
const family='DM,"DM Sans","PingFang SC",system-ui,Arial,sans-serif'
const measure=(s,fs,wt)=>{ctx.font=wt+' '+fs+'px '+family;return ctx.measureText(s).width}
function chart(W,H,print=false){
 const mobile=!print&&W<885
 const style=mobile?(W<530?phone:medium):studies
 const pad=print?3:Math.max(1.8,Math.min(3,W*.0022)),gutter=print?1.1:Math.max(.65,Math.min(1,W*.00083))
 const fonts=print?19.5:Math.min(18,Math.max(mobile?12.8:13.5,W*(mobile?.0215:.0127)))
 const labelEdge=print?9:Math.min(9,Math.max(4,W*.0064))
 const result=[]
 function area(id,x,y,w,h){
    x+=pad;y+=pad;w-=2*pad;h-=2*pad
    const meta=group[id]
    const [color,pen]=ink[id],cells=[]
    let fs=fonts
    if(id==='reading'){
       if(slot===1&&w>128)fs=Math.min(fs,(w-2*labelEdge)/8.97)
       if(slot===0&&w>83)fs=Math.min(fs,(w-2*labelEdge)/6.62)
    }
    const names=[meta.title,mini[id][slot],tiny[id]?.[slot]].filter(Boolean)
    if(id==='pace'&&!mobile&&h<68)names.shift()
    if(slot===0&&!mobile){
       const room=(w-2*labelEdge-.7)/(measure(meta.title,100,630)/100+measure(String(meta.n),100,500)/100+1.57)
       if(room>=Math.max(12.5,fonts*.9))fs=Math.min(fs,room)
    }
    const info=st=>[st,measure(st,fs,630),measure(String(meta.n),fs,500)]
    let text
    while(!text){
       text=names.map(info).find(([,a,b])=>a+b+fs*1.55+labelEdge*2<=w)
       if(!text&&fs>9)fs-=.25
       else if(!text)text=info(names.at(-1))
    }
    const [name,nameW,nW]=text, headH=rnd(fs*1.79),headW=rnd(nameW+nW+fs*1.55)
    const rows=style[id]
    const free=Math.max(0,headH+labelEdge-2)
    const baseH=(h-free)/rows.length
    rows.forEach((row,j)=>{
       const top=j?free+baseH*j:0
       const rowH=baseH+(j?0:free)
       parts(row,w,z=>z.span,(entry,left,width)=>{
          const x=left+(left?gutter:0),y=top+(top?gutter:0)
          const cw=width-(left?gutter:0)-(left+width<w-.1?gutter:0)
          const ch=rowH-(top?gutter:0)-(j===rows.length-1?0:gutter)
          const under=j===0&&left<headW+labelEdge-2
          const head=under?Math.min(ch*.62,headH+labelEdge+1):0
          cells.push({...entry,x:rnd(x),y:rnd(y),w:rnd(cw),h:rnd(ch),head:rnd(head)})
       })
    })
    result.push({...meta,x:rnd(x),y:rnd(y),w:rnd(w),h:rnd(h),color,pen,cells,fs:rnd(fs),labelEdge:rnd(labelEdge),headH,headW,name,nameW:rnd(nameW),nW:rnd(nW)})
 }
 const A=mobile?H:W,B=mobile?W:H
 parts(mobile?tallGrid:wideGrid,A,weight,(section,offset,length)=>{
    parts(section.split('.'),B,weight,(sub,pos,span)=>{
       parts(sub.split('+'),length,weight,(id,start,width)=>{
          if(mobile)area(id,pos,start+offset,span,width)
          else area(id,offset+start,pos,width,span)
       })
    })
 })
 return result
}
function picture(item,cell){
 const raw=cell.art==='edgeWalk'?
   '<g fill="none" stroke="white" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round"><path d="M12 61L29 25L64 40L93 12" opacity=".82"/><path d="M34 86L64 40L107 66L146 35" opacity=".65"/><path d="M29 25L78 83L107 66L132 89" opacity=".45"/></g><g fill="white"><circle cx="93" cy="12" r="6"/><circle cx="146" cy="35" r="6"/><circle cx="132" cy="89" r="6"/></g>':
   NBArt.fig(cell.art).split(/<svg[^>]*>/)[1].split('</svg>')[0]
 const art=raw.replaceAll('var(--tint)',item.color).replaceAll('var(--ink)',item.pen)
 const width=cell.span*160,px=cell.w/width,py=(cell.h-cell.head)/100
 let sx=Math.min(px*1.04,py*1.22),sy=Math.min(py*1.015,px*1.17)
 if(['gearPress','assembly','relay','train'].includes(cell.art)){sx=sy=Math.min(px*1.12,py*1.06)}
 else if(['turn','wind','rotor'].includes(cell.art))sx=sy=Math.min(py*.99,px*1.39)
 else if(['rim','orbit','monowalk','ballet','surfaceTurn','relay','lanes','stack','rot3d'].includes(cell.art))sx=sy=Math.min(py*1.04,px*1.075)
 else if(['kick','ribbonTrack','rail','scoreboard','matrix','slit','coherence','toss','train'].includes(cell.art)){
    sx=Math.min(px*1.018,py*1.37)
    sy=Math.min(py,px*1.14)
 }
 const dx=rnd((cell.w-width*sx)/2),dy=rnd(cell.head+(cell.h-cell.head-sy*100)/2)
 return `<g transform="translate(${dx} ${dy}) scale(${sx.toFixed(5)} ${sy.toFixed(5)})">${art}</g>`
}
const desc=item=>item.title+' · '+item.n+' · '+item.why
const prompt=cell=>cell.code+' · '+cell.caption+' · '+cell.name
const tile=({x,y,w,h})=>`left:${x}px;top:${y}px;width:${w}px;height:${h}px`
function html(m){
 const body=m.cells.map((cell,i)=>{
   const caption=esc(prompt(cell)),key=esc(cell.key)
   return `<a class="nf-example" data-example="${key}" href="${esc(cell.url)}" ${cell.attr} aria-label="${caption}" data-hint="${esc(cell.code+' · '+cell.caption)}" style="${tile(cell)};--wash:${[.035,0,.052,.008,.025][i%5]}">
     <svg aria-hidden="true" focusable="false" viewBox="0 0 ${cell.w} ${cell.h}" preserveAspectRatio="none">${picture(m,cell)}</svg></a>`
 }).join('')
 return `<div class="nf-family" style="${tile(m)};--color:${m.color};--pen:${m.pen};--edge:${m.labelEdge}px;--size:${m.fs}px" data-family="${m.id}">
   <button class="nf-label${m.id==='rebuild'?'':' tile'}" type="button" ${m.id==='rebuild'?'data-mesh="all"':'data-cue="'+m.id+'"'} data-show-cue="${m.id}" data-hint="${esc(m.why)}" aria-label="${esc(desc(m))}"><span>${esc(m.name)}</span><b>${m.n}</b></button>
   ${body}</div>`
}
const linkRoot='https://dangxingyu.github.io/noisybench/'
const title=L('NoisyBench · Motion perception','NoisyBench · 运动感知任务图')
const blurb=L(groups.length+' task groups · '+main.length+' inputs · '+selected3d.length+' separate reconstructions',groups.length+' 组题 · '+main.length+' 次作答 · 另有 '+selected3d.length+' 项重建')
function exportGraphic(){
 const W=1640,H=635,mx=38,my=105,bottom=65
 const list=chart(W,H,true)
 const text=(x,y,s,size,weight,color='#151924',extra='')=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" ${extra}>${esc(s)}</text>`
 const panels=list.map(m=>{
   const content=m.cells.map((c,i)=>{
     const path=esc(new URL(c.url,linkRoot).href)
     return `<a href="${path}" target="_blank"><title>${esc(prompt(c))}</title><svg x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" overflow="hidden"><rect width="100%" height="100%" fill="${m.color}"/><rect width="100%" height="100%" fill="#fff" opacity="${[.035,0,.052,.008,.025][i%5]}"/><rect width="100%" height="100%" fill="url(#screen)"/>${picture(m,c)}</svg></a>`
   }).join('')
   const e=m.labelEdge,pos=m.fs*.58,baseline=m.fs*1.23
   const chip=`<g transform="translate(${e} ${e})"><rect width="${m.headW}" height="${m.headH}" rx="${m.headH/2}" fill="white"/>
    ${text(pos,baseline,m.name,m.fs,650,m.pen,`textLength="${m.nameW}" lengthAdjust="spacingAndGlyphs"`)}
    ${text(m.headW-pos,baseline,String(m.n),m.fs,500,m.pen,'text-anchor="end"')}</g>`
   return `<g id="${m.id}" transform="translate(${m.x} ${m.y})"><title>${esc(desc(m))}</title>
     <clipPath id="shape-${m.id}"><rect width="${m.w}" height="${m.h}" rx="12"/></clipPath><g clip-path="url(#shape-${m.id})">${content}${chip}</g></g>`
 }).join('')
 const width=W+2*mx,height=H+my+bottom
 return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="'DM Sans','PingFang SC','Microsoft YaHei',Arial,sans-serif" role="img">
 <title>${title}</title><desc>${blurb}</desc>
 <defs><pattern id="screen" width="7.7" height="7.7" patternUnits="userSpaceOnUse"><circle cx="3.85" cy="3.85" r=".82" fill="#fff" opacity=".27"/></pattern></defs>
 <rect width="100%" height="100%" fill="white"/>
 ${text(mx+3,68,title,40,650)}
 ${text(mx+W-4,67,blurb,21,500,'#333b48','text-anchor="end"')}
 <g transform="translate(${mx} ${my})">${panels}</g>
 ${text(mx+3,height-24,L('Areas show task counts. Each diagram illustrates one example.','色块面积表示题量，每幅小图对应一道例题。'),19,500,'#495160')}
 <a href="${linkRoot.replaceAll('&','&amp;')}#map" target="_blank">${text(mx+W-4,height-24,'dangxingyu.github.io/noisybench',19,530,'#34435a','text-anchor="end"')}</a></svg>`
}
async function download(kind){
 const out=document.getElementById('nf-status')
 out.textContent=L('Preparing the image…','正在生成图片…')
 const data=exportGraphic(),blob=new Blob([data],{type:'image/svg+xml;charset=utf-8'})
 const src=URL.createObjectURL(blob),link=document.createElement('a')
 let dest=src
 try{
   if(kind==='png'){
     const img=new Image()
     img.src=src
     await img.decode()
     const c=document.createElement('canvas')
     c.width=img.naturalWidth*2;c.height=img.naturalHeight*2
     c.getContext('2d').drawImage(img,0,0,c.width,c.height)
     const png=await new Promise(resolve=>c.toBlob(resolve,'image/png'))
     if(!png)throw Error('Unsupported PNG encoder')
     dest=URL.createObjectURL(png)
   }
   link.href=dest;link.download='NoisyBench-Task-Map-'+lang+'.'+kind
   document.body.append(link);link.click();link.remove()
   out.textContent=''
 }catch(e){
   out.textContent=L('Image export failed. Try the SVG file.','图片导出失败，请改试 SVG。')
 }finally{setTimeout(()=>{URL.revokeObjectURL(src);if(src!==dest)URL.revokeObjectURL(dest)},30000)}
}
 panel.className='nf-figure'
 panel.innerHTML=`<div role="group" aria-label="${esc(title)}" class="nf-stage"></div>
 <div class="nf-key">
  <div><span>${L('Area shows task count. Select a diagram to try a task.','色块面积对应题量，点击小图即可看题。')}</span><span>${L('Gray shows the 9 separate 3D tasks.','灰色为 9 项独立计分的重建。')}</span></div>
  <div class="nf-tools"><button type="button" id="nf-list" aria-expanded="false" aria-controls="nf-directory">${L('Task index','展开题表')}</button>
  <div class="nf-download"><span>${L('Save map','下载图')}</span><button type="button" data-export="png" aria-label="${L('Download the map as a PNG','下载 PNG 图片')}">PNG</button><button type="button" data-export="svg" aria-label="${L('Download the editable SVG','下载可编辑 SVG')}">SVG</button></div></div>
 </div><span id="nf-status" role="status"></span><div class="nf-hint" aria-hidden="true" hidden></div>`

 const stage=$('.nf-stage',panel),hint=$('.nf-hint',panel)
 let old=0
 function scale(){
   const w=stage.clientWidth
   if(w<1)return
   const h=w>=885?Math.round(Math.max(455,.421*w)):w>=530?Math.round(Math.max(720,w*1.04)):Math.round(Math.max(650,1.85*w))
   const key=w+'x'+h
   if(key===old)return
   const target=document.activeElement?.closest('.nf-example,.nf-label')
   old=key
   stage.style.height=h+'px'
   stage.innerHTML=chart(w,h).map(html).join('')
   if(target){
     const k=target.dataset.example
     $(k?'[data-example="'+k+'"]':'[data-show-cue="'+target.dataset.showCue+'"]',stage)?.focus({preventScroll:true})
   }
 }
 // Skip the large SVG map while it is far offscreen. Keep its explicit
 // dimensions, and restore normal paint and overflow before it comes into view.
 new IntersectionObserver(es=>{
   stage.style.contentVisibility=es.at(-1).isIntersecting?'':'auto'
 },{rootMargin:'320px'}).observe(stage)
 const geometry=new ResizeObserver(scale)
 geometry.observe(stage)
 window.addEventListener('resize',scale,{passive:true})
 document.fonts.ready.then(()=>{old=0;scale()})
 const close=()=>{hint.hidden=true}
 function show(e){
   if(e.pointerType==='touch'||!matchMedia('(hover:hover)').matches&&e.type!=='focusin')return close()
   const a=e.target.closest('[data-hint]')
   if(!a||e.type==='focusin'&&!a.matches(':focus-visible'))return close()
   const r=a.getBoundingClientRect(),x=e.clientX??r.left+r.width/2,y=e.clientY??r.bottom
   if(hint.textContent!==a.dataset.hint)hint.textContent=a.dataset.hint
   hint.hidden=false
   hint.style.left=Math.max(9,Math.min(x+14,innerWidth-hint.offsetWidth-9))+'px'
   hint.style.top=(y+23+hint.offsetHeight>innerHeight?Math.max(6,y-hint.offsetHeight-11):y+17)+'px'
 }
 stage.addEventListener('pointermove',show)
 stage.addEventListener('focusin',show)
 for(const k of ['pointerleave','focusout','click','keydown'])stage.addEventListener(k,close)
 window.addEventListener('scroll',close,{passive:true})
 // Group counts are computed from the live questions, not the underlying variants.
 const tiers={basic:L('Basic','基础'),cartoon:L('Cartoon','卡通'),detailed:L('Detailed','完整场景')}
 const indexButton=$('#nf-list')
 const tierCols=Object.keys(tiers)
 const column=items=>tierCols.map(id=>items.filter(q=>q.tier===id))
 const count=items=>'<span>'+items.length+'</span>'
 const labels=Object.values(tiers).map(t=>'<span>'+t+'</span>').join('')
 const qLink=q=>{
   const [url,,attr]=destinations(q.id)
   const n=main.filter(v=>v.group===q.group).length
   return `<a href="${esc(url)}" ${attr}><code>${esc(q.id)}</code><span>${esc(nxNames[q.id][slot])}${n>1?' <small>×'+n+'</small>':''}</span></a>`
 }
 const rows=skills.slice(0,-1).map(([id])=>{
   const items=groups.filter(q=>q.cue===id),parts=column(items)
   return `<details class="nf-row" style="--pigment:${ink[id][0]}"><summary class="nf-grid"><strong>${esc(group[id].title)}</strong>${parts.map(count).join('')}${count(items)}</summary>
    <div class="nf-fold">${parts.map((qs,i)=>qs.length?`<div><h4>${tiers[tierCols[i]]}</h4>${qs.map(qLink).join('')}</div>`:'').join('')}</div></details>`
 }).join('')
 const meshRows=selected3d.map(key=>{
   const [link,name,attr]=destinations(key)
   return `<a href="${esc(link)}" ${attr}><code>3D-${key}</code>${esc(name.split(' · ')[0])}</a>`
 }).join('')
 panel.insertAdjacentHTML('beforeend',`<section id="nf-directory" hidden aria-label="${L('Task index','题表')}">
  <div class="nf-grid nf-total"><strong>${L('Task groups','题组')}</strong>${labels}<span>${L('Total','合计')}</span></div>
  ${rows}
  <div class="nf-grid nf-sum"><strong>${L('All groups','全部题组')}</strong>${column(groups).map(count).join('')}${count(groups)}</div>
  <p>${L('Each group counts once. The ten groups marked ×4 each have four variants, for 285 inputs in total.','每组只计一次。标有 ×4 的 10 组各有四个版本，共 285 次作答。')}</p>
  <details id="nf-world"><summary>${L('3D reconstruction · 9 separate tasks','三维重建 · 另计 9 项')}</summary>
  <nav aria-label="${L('Reconstruction scenes','重建场景')}">${meshRows}</nav>
  <div id="nf-instructions" tabindex="-1"></div></details>
 </section>`)
 const directory=$('#nf-directory'),world=$('#nf-world'),instructions=$('#nf-instructions')
 function revealIndex(open){
   directory.hidden=!open
   indexButton.setAttribute('aria-expanded',String(open))
   indexButton.textContent=open?L('Hide index','收起题表'):L('Task index','展开题表')
 }
 function mesh(id,navigate){
   revealIndex(true);world.open=true
   const key=selected3d.includes(id)?id:'R04'
   const desc=L('Recover a moving 3D mesh from the noise clip and camera calibration. Check it from held-out views.','利用噪声视频和相机标定恢复动态网格，再从留出视角检查重建结果。')
   const ref=main.find(q=>q.scene===key&&q.format==='boxes')||main.find(q=>q.scene===key)
   for(const a of world.querySelectorAll('nav a'))a.setAttribute('aria-current',String(a.dataset.mesh===key))
   instructions.innerHTML=`<h4>3D-${key} · ${esc(nxNames[key][slot])}</h4><p>${desc}</p>
   <pre>python fetch.py reconstruction
python bench.py export 3D-${key} runs/${key.toLowerCase()}</pre>
   <a href="https://github.com/dangxingyu/noisybench/blob/main/docs/reconstruction.md">${L('Inputs and scoring','输入与计分')}</a>
   ${ref?' <a data-question="'+ref.id+'" href="'+esc(query+'q='+ref.id+'#tasks')+'">'+L('Explore this scene in the main set','在主卷查看同场景')+'</a>':''}`
   if(navigate){instructions.focus({preventScroll:true});world.scrollIntoView({block:'center'})}
 }
 indexButton.onclick=()=>{revealIndex(directory.hidden);if(!directory.hidden)indexButton.scrollIntoView({block:'start'})}
 world.addEventListener('toggle',()=>{if(world.open&&!instructions.innerHTML)mesh('R04',false)})
 panel.addEventListener('click',event=>{
   const button=event.target.closest('[data-export],[data-mesh]')
   if(!button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return
   event.preventDefault()
   if(button.dataset.export)download(button.dataset.export)
   if(button.dataset.mesh)mesh(button.dataset.mesh,true)
 })
 const id=new URLSearchParams(location.search).get('mesh')
 if(selected3d.includes(id)&&location.hash==='#map')window.addEventListener('load',()=>requestAnimationFrame(()=>requestAnimationFrame(()=>mesh(id,true))),{once:true})
 scale()
}
