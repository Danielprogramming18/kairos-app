import { useEffect, useRef } from 'react';
import day from '../assets/surf-day.mp4';
import dusk from '../assets/surf-night.mp4';
import { pauseWhileEditing } from './pauseWhileEditing';
import { SurfPerformance, surfRate, type Surface } from '../utils/sceneMotion';

// Replace the entire photographed breaker while playing. A translucent layer
// would leave the original wave visible through the retreating water.
export function OceanMotion({night,surface,dynamic,quality,downgrade}:{
  night:boolean; surface:Surface; dynamic:boolean;
  quality:'full'|'lite'; downgrade:()=>void;
}) {
  const ref=useRef<HTMLVideoElement>(null);
  const onPressure=useRef(downgrade);
  useEffect(()=>{
    onPressure.current=downgrade;
    const video=ref.current;
    if(!video)return;
    const rate=surfRate(dynamic,quality==='lite');
    video.defaultPlaybackRate=rate;
    video.playbackRate=rate;
  },[quality,dynamic,downgrade]);
  useEffect(()=>{
    const video=ref.current;
    if(!video)return;
    const url=night?dusk:day;
    let watch=0;
    const stopWatch=()=>{clearInterval(watch);watch=0;};
    const monitor=()=>{
      stopWatch();
      if(typeof video.getVideoPlaybackQuality!=='function')return;
      const pressure=new SurfPerformance();
      let previous=video.getVideoPlaybackQuality(), last=performance.now();
      watch=window.setInterval(()=>{
        if(!wanted()||video.paused){stopWatch();return;}
        const current=video.getVideoPlaybackQuality(), now=performance.now();
        if(pressure.sample(current.totalVideoFrames-previous.totalVideoFrames,
          current.droppedVideoFrames-previous.droppedVideoFrames,now-last,24*video.playbackRate)){
          onPressure.current();
          monitor();
        }
        previous=current;
        last=now;
      },1600);
    };
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const abort=new AbortController();
    let visible=!('IntersectionObserver' in window);
    let editing=false, scrolling=false, requested=false, resume=0;
    let local:string|undefined;
    let attempt=0;
    const wanted=()=>visible&&!editing&&!document.hidden&&!scrolling&&!reduced.matches&&!abort.signal.aborted;
    const still=()=>{stopWatch();video.dataset.state='still';};
    const start=()=>{
      if(!wanted()||!video.paused)return;
      const id=++attempt;
      video.muted=true;
      video.playbackRate=video.defaultPlaybackRate;
      video.play().then(()=>{
        if(id===attempt&&wanted()){video.dataset.state='playing';monitor();}
      }).catch(()=>{
        // Low Power Mode can block muted playback. Keep the still beach.
        if(id===attempt)still();
      });
    };
    const load=async()=>{
      requested=true;
      // Use whole cached responses for offline playback. WebKit otherwise
      // asks the service worker for partial byte ranges on each loop.
      if(location.protocol==='https:'||location.protocol==='http:'){
        try{
          const response=await fetch(url,{signal:abort.signal});
          if(!response.ok)throw new Error('Unavailable surf');
          const file=await response.blob();
          if(abort.signal.aborted)return;
          local=URL.createObjectURL(file);
        }catch{
          if(abort.signal.aborted)return;
        }
      }
      video.src=local??url;
      start();
    };
    const sync=()=>{
      if(!wanted()){
        attempt++;
        stopWatch();
        video.pause();
        if(reduced.matches)still();
        else if(video.dataset.state==='playing')video.dataset.state='paused';
      }else if(!requested)void load();
      else if(video.hasAttribute('src'))start();
    };
    const stopWatching=pauseWhileEditing(value=>{editing=value;sync();});
    const scroll=()=>{
      if(!scrolling){scrolling=true;sync();}
      clearTimeout(resume);
      resume=window.setTimeout(()=>{scrolling=false;sync();},180);
    };
    const observer=visible?null:new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].isIntersecting;
      sync();
    });
    observer?.observe(video);
    video.addEventListener('error',still);
    reduced.addEventListener?.('change',sync);
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('scroll',scroll,{passive:true});
    sync();
    return ()=>{
      abort.abort();
      attempt++;
      clearTimeout(resume);
      stopWatching();
      observer?.disconnect();
      reduced.removeEventListener?.('change',sync);
      document.removeEventListener('visibilitychange',sync);
      window.removeEventListener('scroll',scroll);
      video.removeEventListener('error',still);
      still();
      video.pause();
      video.removeAttribute('src');
      video.load();
      if(local)URL.revokeObjectURL(local);
    };
  },[night,surface]);

  return <video ref={ref} className="vr-scene-motion" muted loop playsInline
    aria-hidden="true" tabIndex={-1} disablePictureInPicture preload="none"
    data-quality={quality} data-period={night?'night':'day'} data-surface={surface}/>;
}
