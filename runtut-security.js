// Session UI protection is additional to database authorization, not a replacement.
export const idleMilliseconds=30*60*1000;
export function createIdleGuard({now=()=>Date.now(),active=()=>false,busy=()=>false,expire,timeout=idleMilliseconds}){
 let last=now(),closing=false;
 return {touch(){if(!closing)last=now();},reset(){last=now();closing=false;},async check(){if(closing||!active()||busy()||now()-last<timeout)return false;closing=true;await expire();return true;}};
}
export function mfaRequired(status){return status?.nextLevel==='aal2'&&status?.currentLevel!=='aal2';}
export function validMfaCode(code){return /^\d{6}$/.test(String(code||'').trim());}
export function safeQrSource(value){return /^data:image\/svg\+xml[;,]/.test(String(value||''))?value:'';}
export function installIdleGuard(guard,{document:doc=document,window:win=window,setInterval:interval=setInterval}={}){
 const touch=event=>{if(event.isTrusted)guard.touch();};
 for(const event of ['pointerdown','keydown','input','touchstart'])doc.addEventListener(event,touch,{passive:true,capture:true});
 doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)void guard.check();});
 win.addEventListener('focus',()=>{void guard.check();});
 return interval(()=>{void guard.check();},15000);
}
