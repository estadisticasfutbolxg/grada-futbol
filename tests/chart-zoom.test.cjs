'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),Z=require('../dist/chart-zoom');
function host(onChange=()=>{}){
 const handlers=new Map(),captures=new Set(),selected=[],changes=[];let svg,buttons;
 function scene(){
  svg={closest(selector){return selector==='svg.distribution-scatter'?this:null;},getBoundingClientRect:()=>({left:100,top:50,width:700,height:460}),focus(){this.focused=true;}};
  buttons=['in','out','reset'].map(action=>({dataset:{chartZoom:action},closest(selector){return selector==='[data-chart-zoom]'?this:null;},focus(){this.focused=true;}}));
 }
 scene();
 const point={dataset:{analysisPlayer:'verified:42'},closest(selector){return selector==='[data-analysis-player]'?this:selector==='svg.distribution-scatter'?svg:null;},focus(){this.focused=true;}};
 const container={addEventListener(name,fn,options){handlers.set(name,{fn,options});},removeEventListener(name,fn){if(handlers.get(name)?.fn===fn)handlers.delete(name);},querySelector:()=>svg,querySelectorAll:selector=>selector==='[data-chart-zoom]'?buttons:selector==='[data-analysis-player]'?[point]:[],setPointerCapture:id=>captures.add(id),releasePointerCapture:id=>captures.delete(id)};
 const controller=Z.bind(container,{onChange:view=>{changes.push(view);scene();onChange(view);},onSelect:id=>selected.push(id)});
 function fire(name,target=svg,extra={}){const event={target,button:0,pointerId:1,detail:1,clientX:455,clientY:270,preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;},...extra};handlers.get(name)?.fn(event);return event;}
 return {container,handlers,captures,selected,changes,controller,point,fire,get svg(){return svg;},get buttons(){return buttons;}};
}
test('zoom preserves its data anchor and clamps pan and extreme zoom to the published percentile range',()=>{
 assert.deepEqual(Z.viewport(null),{x0:0,x1:100,y0:0,y1:100});
 const right=Z.zoom(Z.viewport(),2,{x:1,y:0});assert.deepEqual(right,{x0:50,x1:100,y0:0,y1:50});
 const centre=Z.zoom(Z.viewport(),2);assert.deepEqual(centre,{x0:25,x1:75,y0:25,y1:75});assert.deepEqual(Z.pan(centre,999,-999),{x0:50,x1:100,y0:0,y1:50});
 const extreme=Z.zoom(centre,1e9);assert.equal(extreme.x1-extreme.x0,5);assert.equal(extreme.y1-extreme.y0,5);assert.deepEqual(Z.zoom(centre,1e-9),Z.viewport());assert.deepEqual(Z.zoom(centre,NaN),centre);
 const value=Z.viewport({x0:-20,x1:30,y0:80,y1:130});assert(value.x0>=0&&value.x1<=100&&value.y0>=0&&value.y1<=100);
});
test('buttons and keyboard change only the viewport and restore focus after the SVG is re-rendered',()=>{
 const h=host();h.fire('click',h.buttons[0]);for(const key of ['x0','x1','y0','y1'])assert(Math.abs(h.controller.getView()[key]-Z.zoom(Z.viewport(),1.5)[key])<1e-10);assert(h.buttons[0].focused);
 const prevented=h.fire('keydown',h.svg,{key:'+'});assert(prevented.prevented);assert(h.svg.focused);const before=h.controller.getView();h.fire('keydown',h.svg,{key:'ArrowRight'});assert(h.controller.getView().x0>before.x0);h.fire('keydown',h.svg,{key:'0'});assert.deepEqual(h.controller.getView(),Z.viewport());
 h.fire('keydown',h.point,{key:'Enter'});assert.deepEqual(h.selected,['verified:42']);assert.equal(h.changes.length,4);
});
test('ordinary wheel scrolling is left intact while Ctrl or Meta wheel zooms around the cursor',()=>{
 const h=host(),ordinary=h.fire('wheel',h.svg,{deltaY:-100});assert(!ordinary.prevented);assert.deepEqual(h.controller.getView(),Z.viewport());assert.equal(h.handlers.get('wheel').options.passive,false);
 const gesture=h.fire('wheel',h.svg,{deltaY:-100,ctrlKey:true,clientX:755,clientY:440});assert(gesture.prevented);assert.equal(h.controller.getView().x1,100);assert.equal(h.controller.getView().y0,0);
 const before=h.controller.getView().x1-h.controller.getView().x0;h.fire('wheel',h.svg,{deltaY:-50,metaKey:true});assert(h.controller.getView().x1-h.controller.getView().x0<before);
 const outside=h.fire('wheel',h.svg,{deltaY:-50,ctrlKey:true,clientX:110,clientY:55});assert(!outside.prevented);
});
test('the labeled explorer container accepts zoom and pan keys and moves focus to the refreshed SVG',()=>{
 const h=host(),zoom=h.fire('keydown',h.container,{key:'+'});assert(zoom.prevented);assert(h.controller.getView().x0>0);assert(h.svg.focused);
 const before=h.controller.getView();h.fire('keydown',h.container,{key:'ArrowRight'});assert(h.controller.getView().x0>before.x0);h.fire('keydown',h.container,{key:'Home'});assert.deepEqual(h.controller.getView(),Z.viewport());assert.equal(h.selected.length,0);
});
test('drag keeps capture on the stable container across redraws and never opens a player',()=>{
 const h=host();h.controller.setView({x0:25,x1:75,y0:25,y1:75});h.fire('pointerdown',h.point);assert(h.captures.has(1));
 h.fire('pointermove',h.container,{clientX:515,clientY:304});assert.deepEqual(h.controller.getView(),{x0:20,x1:70,y0:30,y1:80});
 h.fire('pointermove',h.container,{clientX:575,clientY:338});assert.deepEqual(h.controller.getView(),{x0:15,x1:65,y0:35,y1:85});
 h.fire('pointerup',h.container);assert(!h.captures.size);const click=h.fire('click',h.point);assert(click.prevented);assert.deepEqual(h.selected,[]);
 // A following genuine tap still selects exactly once; its browser click is suppressed.
 h.fire('pointerdown',h.point);h.fire('pointerup',h.container);h.fire('click',h.point);assert.deepEqual(h.selected,['verified:42']);
});
test('two pointer pinch zooms without selecting and permits the remaining finger to pan',()=>{
 const h=host();h.fire('pointerdown',h.point,{pointerId:1,clientX:355});h.fire('pointerdown',h.point,{pointerId:2,clientX:555});
 h.fire('pointermove',h.container,{pointerId:1,clientX:255});h.fire('pointermove',h.container,{pointerId:2,clientX:655});assert.deepEqual(h.controller.getView(),{x0:25,x1:75,y0:25,y1:75});
 h.fire('pointerup',h.container,{pointerId:1});const before=h.controller.getView();h.fire('pointermove',h.container,{pointerId:2,clientX:685});assert(h.controller.getView().x0<before.x0);h.fire('pointerup',h.container,{pointerId:2});assert.deepEqual(h.selected,[]);assert(!h.captures.size);
});
test('a fresh HTML list click and a keyboard activation work immediately after dragging without reopening the SVG point',()=>{
 const h=host(),button={dataset:{analysisPlayer:'list:7'},closest(selector){return selector==='[data-analysis-player]'?this:null;}};
 h.controller.zoom(2);h.fire('pointerdown',h.point);h.fire('pointermove',h.container,{clientX:515});h.fire('pointerup',h.container);
 const stale=h.fire('click',h.point);assert(stale.prevented);assert.equal(h.selected.length,0);
 h.fire('pointerdown',button);h.fire('pointerup',button);h.fire('click',button);assert.deepEqual(h.selected,['list:7']);
 h.fire('pointerdown',h.point);h.fire('pointermove',h.container,{clientX:515});h.fire('pointerup',h.container);
 h.fire('keydown',button,{key:'Enter'});const keyboardClick=h.fire('click',button,{detail:0});assert(!keyboardClick.prevented);assert.deepEqual(h.selected,['list:7','list:7']);
});
test('rebinding disposes old listeners and capture, and returned views cannot mutate controller state',()=>{
 const h=host();h.fire('pointerdown',h.point);const snapshot=h.controller.getView();snapshot.x0=90;assert.equal(h.controller.getView().x0,0);
 const second=Z.bind(h.container);assert(!h.captures.size);assert.equal(h.handlers.size,8);h.controller.destroy();assert.equal(h.handlers.size,8);second.destroy();assert.equal(h.handlers.size,0);
});

test('background taps and pointer gestures outside the plotting rectangle leave the viewport untouched',()=>{
 const h=host();h.fire('pointerdown',h.svg,{clientX:110,clientY:55});assert(!h.captures.size);h.fire('pointermove',h.container,{clientX:450,clientY:270});h.fire('pointerup',h.container);assert.deepEqual(h.controller.getView(),Z.viewport());assert.deepEqual(h.selected,[]);assert.equal(h.changes.length,0);
 h.fire('pointerdown',h.svg);h.fire('pointerup',h.container);assert.equal(h.changes.length,0);assert.deepEqual(h.selected,[]);
 h.fire('pointerdown',h.point);h.fire('pointercancel',h.container);assert.deepEqual(h.selected,[]);assert(!h.captures.size);
});
