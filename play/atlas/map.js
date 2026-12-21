/* Nested rectangular map. Each group's nominal area is its number of items.
   The miniature studies are links to a selection, not a second count scale. */
(() => {
 const colors={
   shape:['#4485ee','#214b9b'],rigid:['#166df1','#184cac'],motion:['#225acc','#19429f'],
   read:['#178b50','#07633a'],time:['#008574','#005c53'],
   track:['#e68006','#a34500'],scene:['#8d42e9','#5a20a4'],pair:['#6f41d9','#492794'],
   camera:['#df3927','#a72013']
 };
 // Triple: diagram, a Phase 1 generator or Phase 2 scene, and the exact slot.
 const p={
   shape:['stack P02','plates P01','mirror P04','holes D01','axis P06'],
   rigid:['planar P08','turn P05','rigid P10','shift P07','rot3d P09','moveDisc D03'],
   motion:['flow HV-flow','reverse D04','slip P14','parallax P13'],
   read:['matrix D02','glyph P03','slit V01','sign V02','codes V03'],
   track:['occlude P12','walkers HV-cross','trace P11','lockon P11 1']
 };
 const complex={
   read:['scoreboard HF03 decision','distance U01 read','weight HF04 decision','platform U02 read','spoolId HF01 decision','machine I05 read'],
   time:['apex HF03 event','contact R04 event','launch N02 event','crane HF01 event'],
   track:['hop HF03 track','cable N03 track','rotor N06 track','lift HF04 track','lockon H07 track','grip HF01 track','washer I05 track','taxi U02 track','triangulate N03 path','path3 H03 path','stepPath H01 path','depthTrack R08 path'],
   scene:['bridge N03 decision','chess R06 decision','lock U06 decision','fork HF06 decision','shell HF07 decision','piano I07 decision'],
   pair:['paths H03 pair','fan HF02 pair','fall HF03 pair','crates U05 pair','taxi U02 pair','gate U06 pair','laps H07 pair','seesaw H08 pair'],
   camera:['sparse U01 pose','stereo N03 pose','frustum R08 pose','orbit I07 pose','pose HF04 pose','horizon U03 pose','sphere U02 pose','pan H01 pose']
 };
 const catalog=window.NoisyData.items;
 const g=(name,tags,c=2,wides=[])=>{
   const list=tags.map((token,i)=>{
     const [art,scene,index='0']=token.split(' ');
     const trials=catalog.filter(x=>x.group===name&&x.scene===scene);
     const q=/^\d+$/.test(index)?trials[+index]:trials.find(x=>x.id===bySlot[scene+'/'+index]);
     if(!q)throw Error('No example for '+token);
     return {art,q,span:wides.includes(i)?2:1}
   });
   const n=list.reduce((sum,x)=>sum+x.span,0);
   if(n%c)throw Error(name+' has a gap');
   return {name,list,cols:c,rows:n/c};
 };
 const bySlot={};
 catalog.filter(x=>x.phase===2).forEach(x=>{
   let slot=({scene_ocr:'read',event_time:'event',surface_path:'path',camera_SE3:'pose',visible_trajectory:'track',paired_motion:'pair',paired_reversal:'pair'})[x.skill]||'decision';
   bySlot[x.scene+'/'+slot]=x.id;
 });
 function arrange(phase){
   if(phase===1)return [
    [g('shape',p.shape,2,[2])],[g('rigid',p.rigid)],[g('motion',p.motion)],[g('read',p.read,2,[2])],[g('track',p.track)]
   ];
   const camera=g('camera',complex.camera,2,[1,3]);
   const context=[g('scene',complex.scene,3),g('pair',complex.pair,3,[4])];
   if(phase===2)return [
     [g('read',complex.read.slice(0,6),2),g('time',complex.time)],
     [g('track',[complex.track[8],...complex.track.slice(0,3),complex.track[9],...complex.track.slice(3,6),complex.track[10],...complex.track.slice(6,8),complex.track[11]],2,[0,4])],context,[camera]
   ];
   const reading=[p.read[0],p.read[1],p.read[2],p.read[3],complex.read[0],complex.read[1],p.read[4]];
   const tracking=[p.track[1],complex.track[2],complex.track[8],p.track[0],complex.track[1],complex.track[0],p.track[2],complex.track[4],complex.track[9],complex.track[10]];
   return [
    [g('shape',p.shape.slice(0,4)),g('rigid',p.rigid.slice(0,4)),g('motion',p.motion)],
    [g('read',reading,2,[2]),g('time',complex.time.slice(0,3),2,[0])],
    [g('track',tracking,2,[2,5])],context,[camera]
   ];
 }
 function map(phase,{T,esc,desc}){
    const columns=arrange(phase);
    const trials=catalog.filter(x=>!phase||x.phase===phase);
    const count=name=>trials.filter(x=>x.group===name).length;
    const size=col=>col.reduce((sum,x)=>sum+count(x.name),0);
    const gfx=window.NBArt.fig;
    const paint=({name,list,cols,rows})=>{
      const title=T(NoisyData.groups[name].name),n=count(name),[color,ink]=colors[name];
      const tile=({art,q,span},i)=>{
        const d=desc(q),label=esc(d+' · '+T(q.questions));
        return `<button type="button" class="cell ${span>1?'wide':''}" style="--span:${span};--delay:-${(i*7+q.no)%23/6}s" data-item="${q.id}" data-art="${art}" data-tip="${esc(d)}" aria-label="${label}">${gfx(art)}</button>`
      };
      return `<section class="cluster ${name}" aria-label="${title} · ${n}" style="--tint:${color};--ink:${ink};--cols:${cols};--rows:${rows}">
          <button type="button" class="category" data-group="${name}" data-tip="${esc(T(NoisyData.groups[name].description))}"><span>${title}</span> <b>${n}</b></button>
          ${list.map(tile).join('')}
       </section>`;
    };
    const tracks=columns.map(x=>size(x)+'fr').join(' ');
    return `<div class="atlas-map p${phase}" style="--columns:${tracks}">${columns.map(col=>`<div class="col" style="--divisions:${col.map(x=>count(x.name)+'fr').join(' ')}">${col.map(paint).join('')}</div>`).join('')}</div>`
 }
 window.NBMap={map,colors,arrange};
})();
