import {useLayoutEffect} from 'react';

// Keyboard overlays can shrink and pan the visible area without resizing
// the layout viewport. Only reposition the sheets, never scale the page.
export function useKeyboardViewport() {
  useLayoutEffect(()=>{
    const view=window.visualViewport;
    if(!view)return;
    const root=document.documentElement;
    let frame=0;
    const update=()=>{
      frame=0;
      if(Math.abs(view.scale-1)>.01 || view.height<=0)return;
      const top=Math.max(0,Math.round(view.offsetTop));
      const height=Math.min(Math.round(view.height),window.innerHeight-top);
      if(height<=0)return;
      const bottom=window.innerHeight-top-height;
      root.style.setProperty('--vr-visible-height',height+'px');
      root.style.setProperty('--vr-visible-top',top+'px');
      root.style.setProperty('--vr-visible-bottom',bottom+'px');

      // Keep later fields above Save when the keyboard opens. Do not scroll
      // the document or move the underlying task list.
      const field=document.activeElement;
      if(!(field instanceof HTMLElement) || !field.matches('input,textarea,select'))return;
      const pane=field.closest<HTMLElement>('.kte-scroll,.vr-picker>div,.vr-habit-panel>form');
      if(!pane || pane.scrollHeight<=pane.clientHeight)return;
      const bounds=pane.getBoundingClientRect();
      const header=pane.querySelector<HTMLElement>(':scope > header');
      const start=bounds.top+(header?.offsetHeight??0)+6;
      const end=bounds.bottom-6;
      const box=field.getBoundingClientRect();
      if(box.top<start)pane.scrollTop+=box.top-start;
      else if(box.bottom>end && box.height<=end-start)pane.scrollTop+=box.bottom-end;
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(update);};
    update();
    view.addEventListener('resize',schedule);
    view.addEventListener('scroll',schedule);
    window.addEventListener('resize',schedule);
    document.addEventListener('focusin',schedule);
    return ()=>{
      cancelAnimationFrame(frame);
      view.removeEventListener('resize',schedule);
      view.removeEventListener('scroll',schedule);
      window.removeEventListener('resize',schedule);
      document.removeEventListener('focusin',schedule);
      for(const prop of ['height','top','bottom'])root.style.removeProperty('--vr-visible-'+prop);
    };
  },[]);
}
