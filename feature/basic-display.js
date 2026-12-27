/* The two viewers use one sampling rule, including for two-pixel cells. */
;(()=>{
if(typeof window==='undefined'){module.exports=require('./soft-display.js');return}
window.NBBasic=Object.freeze({attach:(source,mini=false)=>window.NBSoft.attach(source,{mini,quiet:true})})
})()
