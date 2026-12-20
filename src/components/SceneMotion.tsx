import { useCallback, useEffect, useRef, useState } from 'react';
import { pauseWhileEditing } from './pauseWhileEditing';
import { deviceQuality, lowerQuality, sceneTime, motionBudget, photoRect, ScenePerformance, type Landscape, type Quality, type Surface } from '../utils/sceneMotion';
import type { Appearance } from '../utils/appearance';
import { OceanMotion } from './OceanMotion';
import { landscapePaint } from './landscapePaint';

// Cache only for this visit. A demanding night effect must not penalize another
// landscape or the small settings preview.
const levels = new Map<string, Quality>();

interface Props {
  scene: Landscape;
  night: boolean;
  surface: Surface;
  mode: Appearance['motion'];
}

export function SceneMotion({scene,night,surface,mode}:Props) {
  const id=[scene,night,surface,mode].join('/');
  return <AdaptiveScene key={id} id={id} scene={scene} night={night} surface={surface} mode={mode}/>;
}

function AdaptiveScene({id,scene,night,surface,mode}:Props & {id:string}) {
  const [quality,setQuality]=useState<Quality>(()=>levels.get(id)??deviceQuality(mode));
  const downgrade=useCallback(()=>{
    const next=lowerQuality(quality);
    levels.set(id,next);
    setQuality(next);
  },[quality,id]);
  if(quality==='still')return null;
  if(scene==='ocean')return <OceanMotion key={quality} night={night} surface={surface}
    dynamic={mode==='dynamic'} quality={quality} downgrade={downgrade}/>;
  return <CanvasMotion scene={scene} night={night} surface={surface} mode={mode}
    quality={quality} downgrade={downgrade}/>;
}

function CanvasMotion({scene,night,surface,mode,quality,downgrade}:Props & {
  scene:Exclude<Landscape,'ocean'>; quality:Quality; downgrade:()=>void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current;
    const host=canvas?.parentElement;
    if(!canvas||!host) return;
    const photo=surface==='preview' ? host :
      host.querySelector<HTMLElement>(night?'.valorost-dusk':'.valorost-day');
    if(!photo) return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let shown=!('IntersectionObserver' in window);
    let editing=false, scrolling=false, frame=0, resume=0, running=false;
    let last=0, due=0, elapsed=0;
    const budget=motionBudget(surface,quality,mode);
    const monitor=new ScenePerformance();
    let measure=true;
    let draw:ReturnType<typeof landscapePaint>|undefined;
    let context:CanvasRenderingContext2D|null=null;
    let aspect=0;
    const setState=(state:string)=>{
      canvas.dataset.state=state;
      canvas.dataset.quality=quality;
    };
    const stop=()=>{
      cancelAnimationFrame(frame);
      running=false;
      last=due=0;
    };
    const reset=()=>{
      stop();
      canvas.width=canvas.height=0;
      measure=true;
      setState('still');
    };
    const fit=()=>{
      const width=host.clientWidth,height=host.clientHeight;
      if(!width||!height)return false;
      const scale=Math.min(devicePixelRatio||1,budget.scale,Math.sqrt(budget.pixels/(width*height)));
      canvas.width=Math.max(1,Math.floor(width*scale));
      canvas.height=Math.max(1,Math.floor(height*scale));
      context=canvas.getContext('2d');
      if(!context)return false;
      draw??=landscapePaint(context,scene,night);
      const style=getComputedStyle(photo);
      const rect=photoRect(photo.clientWidth,photo.clientHeight,scene,night,
        parseFloat(style.backgroundPositionX)/100,parseFloat(style.backgroundPositionY)/100);
      const sx=canvas.width/width,sy=canvas.height/height;
      const top=photo===host?0:photo.offsetTop;
      context.setTransform(sx*rect.w/1000,0,0,sy*rect.w/1000,sx*rect.x,sy*(rect.y+top));
      aspect=1000*rect.h/rect.w;
      measure=false;
      return true;
    }
    const tick=(now:number)=>{
      if(!running)return;
      if(now+1>=due){
        if((measure&&!fit())||!context||!draw){reset();return;}
        const delta=last?now-last:0;
        elapsed+=Math.min(delta,100)/1000;
        last=now;
        const period=1000/budget.fps;
        due=due && now-due<period ? due+period : now+period;
        const start=performance.now();
        context.save();
        context.setTransform(1,0,0,1,0,0);
        context.clearRect(0,0,canvas.width,canvas.height);
        context.restore();
        draw(sceneTime(elapsed,mode==='dynamic'),aspect,budget.detail);
        if(delta && monitor.sample(delta,performance.now()-start,budget.fps)){
          stop();
          downgrade();
          return;
        }
      }
      frame=requestAnimationFrame(tick);
    }
    const sync=()=>{
      if(quality==='still'||reduced.matches){reset();return;}
      if(!shown||document.hidden||editing||scrolling){
        stop();
        setState('paused');
      }else if(!running){
        running=true;
        setState('playing');
        frame=requestAnimationFrame(tick);
      }
    }
    const stopWatching=pauseWhileEditing(value=>{editing=value;sync();});
    const resize=()=>{measure=true;sync();};
    const scroll=()=>{
      if(!scrolling){scrolling=true;sync();}
      clearTimeout(resume);
      resume=window.setTimeout(()=>{scrolling=false;sync();},180);
    };
    const visibility=shown?null:new IntersectionObserver(entries=>{
      shown=entries[entries.length-1].isIntersecting;
      sync();
    });
    visibility?.observe(host);
    const size=typeof ResizeObserver==='undefined'?null:new ResizeObserver(resize);
    size?.observe(host);
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('resize',resize);
    window.addEventListener('scroll',scroll,{passive:true});
    reduced.addEventListener?.('change',sync);
    sync();
    return ()=>{
      reset();
      clearTimeout(resume);
      stopWatching();
      visibility?.disconnect();
      size?.disconnect();
      reduced.removeEventListener?.('change',sync);
      window.removeEventListener('scroll',scroll);
      window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',sync);
    };
  },[scene,night,surface,mode,quality,downgrade]);

  return <canvas ref={ref} aria-hidden="true" className="vr-scene-motion" data-surface={surface}
    data-period={night?'night':'day'} width="0" height="0"/>;
}
