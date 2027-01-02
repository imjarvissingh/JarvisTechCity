// A one-way downgrade per session prevents bouncing between resolutions.
export function frameBudget(coarse,dpr){
  const initial=Math.min(dpr||1,coarse?1.5:1.65);
  let ms=0,slow=0,load=0,reduced=coarse&&initial<=1;
  return {
    get ratio(){return reduced?Math.min(initial,1):initial;},
    get limited(){return reduced;},
    get ms(){return ms;},
    reset(){slow=ms=load=0;},
    sample(delta){
      if(delta<=0) return false;
      ms=ms?ms+(delta-ms)*2/61:delta;
      if(!coarse||reduced) return false;
      // Report raw timing but bound the influence of an isolated shader or OS stall.
      const sample=Math.min(delta,100);
      load=load?load+(sample-load)*2/61:sample;
      slow=load>22?slow+sample:0;
      if(slow<2000) return false;
      reduced=true;
      return true;
    }
  };
}

// Keyboard state stays independent of every captured finger.
export function bindPointers(canvas,buttons,actions,enabled,look,horn,reset){
  const fingers=new Map(),held=new Set();
  function refresh(){
    held.clear();
    for(const finger of fingers.values()){
      if(finger.code) held.add(finger.code);
      if(finger.turn) held.add(finger.turn);
    }
    for(const b of buttons) b.classList.toggle("held",held.has(b.dataset.move));
  }
  function bind(element,code,action){
    element.addEventListener("pointerdown",e=>{
      if(!enabled()||e.button!==0) return;
      element.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,{element,code,x:e.clientX,y:e.clientY});
      refresh();
      if(code==="Space") horn();
      action?.();
    });
    element.addEventListener("pointermove",e=>{
      const f=fingers.get(e.pointerId);
      if(!f) return;
      const dx=e.clientX-f.x;
      if(element===canvas){
        look(dx,e.clientY-f.y);
        f.x=e.clientX;f.y=e.clientY;
      }else if(code==="KeyW"||code==="KeyS"){
        // Slide sideways on the pedal to steer with the same thumb.
        const turn=Math.abs(dx)<16?null:dx<0?"KeyA":"KeyD";
        if(turn!==f.turn){f.turn=turn;refresh();}
      }
    });
    for(const name of ["pointerup","pointercancel","lostpointercapture"]){
      element.addEventListener(name,e=>{if(fingers.delete(e.pointerId)) refresh();});
    }
  }
  bind(canvas);
  for(const b of buttons) bind(b,b.dataset.move);
  for(const [b,action] of actions){
    bind(b,null,action);
    b.addEventListener("click",e=>{if(!e.detail&&enabled()) action();});
  }
  function release(){
    for(const [id,{element}] of fingers){
      if(element.hasPointerCapture(id)) element.releasePointerCapture(id);
    }
    fingers.clear();refresh();reset();
  }
  window.addEventListener("blur",release);
  document.addEventListener("visibilitychange",release);
  const observer=new MutationObserver(records=>{
    if(records.some(r=>r.oldValue===null)) release();
  });
  for(const dialog of document.querySelectorAll("dialog"))
    observer.observe(dialog,{attributes:true,attributeOldValue:true,attributeFilter:["open"]});
  return held;
}
