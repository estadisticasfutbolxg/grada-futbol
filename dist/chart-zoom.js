(function(root){
 'use strict';
 const full={x0:0,x1:100,y0:0,y1:100},minimumSpan=5,active=new WeakMap();
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function range(start,end){
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return [0,100];
  const span=clamp(end-start,minimumSpan,100),lower=clamp((start+end-span)/2,0,100-span);
  return [lower,lower+span];
 }
 function viewport(value=full){
  const [x0,x1]=range(value?.x0,value?.x1),[y0,y1]=range(value?.y0,value?.y1);return {x0,x1,y0,y1};
 }
 function zoom(value,factor,anchor={x:0.5,y:0.5}){
  const v=viewport(value);if(!Number.isFinite(factor)||factor<=0)return v;
  const ax=clamp(Number.isFinite(anchor?.x)?anchor.x:0.5,0,1),ay=clamp(Number.isFinite(anchor?.y)?anchor.y:0.5,0,1);
  const width=clamp((v.x1-v.x0)/factor,minimumSpan,100),height=clamp((v.y1-v.y0)/factor,minimumSpan,100);
  const x0=clamp(v.x0+(v.x1-v.x0-width)*ax,0,100-width),y0=clamp(v.y0+(v.y1-v.y0-height)*ay,0,100-height);
  return {x0,x1:x0+width,y0,y1:y0+height};
 }
 function pan(value,dx=0,dy=0){
  const v=viewport(value),width=v.x1-v.x0,height=v.y1-v.y0;
  const x0=clamp(v.x0+(Number.isFinite(dx)?dx:0),0,100-width),y0=clamp(v.y0+(Number.isFinite(dy)?dy:0),0,100-height);
  return {x0,x1:x0+width,y0,y1:y0+height};
 }
 function bind(container,{view=full,onChange=()=>{},onSelect=()=>{},plot={x:55,y:50,width:600,height:340},svgWidth=700,svgHeight=460}={}){
  if(!container?.addEventListener)return null;
  active.get(container)?.destroy();
  let state=viewport(view),gesture=null,suppressClickUntil=0,destroyed=false;
  const pointers=new Map(),listeners=[];
  const currentSVG=()=>container.querySelector?.('svg.distribution-scatter');
  const pointID=target=>target?.closest?.('[data-analysis-player]')?.dataset?.analysisPlayer;
  function change(next){
   next=viewport(next);if(Object.keys(full).every(key=>Math.abs(next[key]-state[key])<1e-9))return;
   state=next;onChange({...state});
  }
  function position(event){
   const svg=event.target?.closest?.('svg.distribution-scatter')||currentSVG();if(!svg)return null;
   if(svg.createSVGPoint&&svg.getScreenCTM){
    const matrix=svg.getScreenCTM();if(matrix)try{const p=svg.createSVGPoint();p.x=event.clientX;p.y=event.clientY;return p.matrixTransform(matrix.inverse());}catch(_){/* Fall back for detached or minimal SVG hosts. */}
   }
   const rect=svg.getBoundingClientRect?.();if(!rect||rect.width<=0||rect.height<=0)return null;
   const scale=Math.min(rect.width/svgWidth,rect.height/svgHeight);
   return {x:(event.clientX-rect.left-(rect.width-svgWidth*scale)/2)/scale,y:(event.clientY-rect.top-(rect.height-svgHeight*scale)/2)/scale};
  }
  const inside=p=>p&&p.x>=plot.x&&p.x<=plot.x+plot.width&&p.y>=plot.y&&p.y<=plot.y+plot.height;
  const anchor=p=>({x:clamp((p.x-plot.x)/plot.width,0,1),y:clamp(1-(p.y-plot.y)/plot.height,0,1)});
  function capture(id){try{container.setPointerCapture?.(id);}catch(_){/* A browser may cancel a pointer before capture. */}}
  function release(id){try{container.releasePointerCapture?.(id);}catch(_){/* Already released/cancelled pointers require no cleanup. */}}
  function midpoint(){const [a,b]=[...pointers.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2};}
  function distance(){const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);}
  function startPinch(){
   for(const p of pointers.values())p.multi=true;
   const middle=midpoint();gesture={kind:'pinch',base:{...state},start:middle,distance:distance(),anchor:anchor(middle),moved:true};
  }
  function pointerDown(event){
   if(destroyed||event.button>0)return;
   // A new gesture is intentional, including a tap on the HTML player list.
   // Only the synthetic click immediately following the previous drag is stale.
   suppressClickUntil=0;
   if(!event.target?.closest?.('svg.distribution-scatter'))return;
   const p=position(event);if(!inside(p))return;
   pointers.set(event.pointerId,{...p,point:pointID(event.target),multi:false});capture(event.pointerId);
   if(pointers.size>=2){startPinch();event.preventDefault();}
   else gesture={kind:'pan',base:{...state},start:p,moved:false};
  }
  function pointerMove(event){
   if(!pointers.has(event.pointerId)||!gesture)return;
   const p=position(event);if(!p)return;Object.assign(pointers.get(event.pointerId),p);
   if(pointers.size>=2){
    if(gesture.kind!=='pinch')startPinch();
    const middle=midpoint(),factor=gesture.distance>0?distance()/gesture.distance:1;
    const next=zoom(gesture.base,factor,gesture.anchor);
    change(pan(next,-(middle.x-gesture.start.x)/plot.width*(next.x1-next.x0),(middle.y-gesture.start.y)/plot.height*(next.y1-next.y0)));event.preventDefault();return;
   }
   const dx=p.x-gesture.start.x,dy=p.y-gesture.start.y;
   if(Math.hypot(dx,dy)>=5)gesture.moved=true;
   if(!gesture.moved)return;
   change(pan(gesture.base,-dx/plot.width*(gesture.base.x1-gesture.base.x0),dy/plot.height*(gesture.base.y1-gesture.base.y0)));event.preventDefault();
  }
  function pointerEnd(event,cancelled=false){
   const pointer=pointers.get(event.pointerId);if(!pointer)return;
   const select=!cancelled&&!gesture?.moved&&!pointer.multi&&pointers.size===1?pointer.point:null;
   pointers.delete(event.pointerId);release(event.pointerId);suppressClickUntil=Date.now()+500;
   if(pointers.size>=2)startPinch();
   else if(pointers.size===1){const p=[...pointers.values()][0];gesture={kind:'pan',base:{...state},start:{x:p.x,y:p.y},moved:true};}
   else gesture=null;
   if(select)onSelect(select);
  }
  function focusPlot(id){
   const point=id?[...(container.querySelectorAll?.('[data-analysis-player]')||[])].find(p=>p.dataset.analysisPlayer===id):null;
   (point||currentSVG())?.focus?.();
  }
  function wheel(event){
   if(!event.ctrlKey&&!event.metaKey)return;
   if(!event.target?.closest?.('svg.distribution-scatter'))return;
   const p=position(event);if(!inside(p))return;
   const multiplier=event.deltaMode===1?16:event.deltaMode===2?svgHeight:1;
   change(zoom(state,Math.exp(clamp(-event.deltaY*multiplier*0.002,-2,2)),anchor(p)));event.preventDefault();
  }
  function click(event){
   const button=event.target?.closest?.('[data-chart-zoom]'),action=button?.dataset?.chartZoom;
   if(['in','out','reset'].includes(action)){
    change(action==='reset'?full:zoom(state,action==='in'?1.5:1/1.5));event.preventDefault();
    [...(container.querySelectorAll?.('[data-chart-zoom]')||[])].find(b=>b.dataset.chartZoom===action)?.focus?.();return;
   }
   if(Date.now()<suppressClickUntil&&event.detail!==0){event.preventDefault();event.stopPropagation?.();return;}
   const id=pointID(event.target);if(id)onSelect(id);
  }
  function keydown(event){
   if(event.target!==container&&!event.target?.closest?.('svg.distribution-scatter'))return;
   const id=pointID(event.target),key=event.key;
   if(id&&(key==='Enter'||key===' ')){event.preventDefault();onSelect(id);return;}
   const width=state.x1-state.x0,height=state.y1-state.y0;
   let next;
   if(['+','='].includes(key))next=zoom(state,1.5);
   else if(key==='-')next=zoom(state,1/1.5);
   else if(['0','Home'].includes(key))next=full;
   else if(key==='ArrowLeft')next=pan(state,-width*0.12,0);
   else if(key==='ArrowRight')next=pan(state,width*0.12,0);
   else if(key==='ArrowUp')next=pan(state,0,height*0.12);
   else if(key==='ArrowDown')next=pan(state,0,-height*0.12);
   if(next){event.preventDefault();change(next);focusPlot(id);}
  }
  const listen=(name,handler,options)=>{container.addEventListener(name,handler,options);listeners.push([name,handler,options]);};
  listen('pointerdown',pointerDown);listen('pointermove',pointerMove);listen('pointerup',pointerEnd);
  listen('pointercancel',event=>pointerEnd(event,true));listen('lostpointercapture',event=>{if(pointers.has(event.pointerId))pointerEnd(event,true);});
  listen('wheel',wheel,{passive:false});listen('click',click);listen('keydown',keydown);
  const controller={getView:()=>({...state}),setView(value,{notify=false}={}){if(notify)change(value);else state=viewport(value);},zoom(factor,at){change(zoom(state,factor,at));},pan(dx,dy){change(pan(state,dx,dy));},reset(){change(full);},destroy(){
   if(destroyed)return;destroyed=true;for(const [name,handler,options]of listeners)container.removeEventListener(name,handler,options);
   const ids=[...pointers.keys()];pointers.clear();for(const id of ids)release(id);gesture=null;if(active.get(container)===controller)active.delete(container);
  }};
  active.set(container,controller);return controller;
 }
 const api={viewport,zoom,pan,bind,minimumSpan};if(typeof module==='object'&&module.exports)module.exports=api;else root.GradaChartZoom=api;
})(typeof window==='object'?window:globalThis);
