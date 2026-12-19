import { SceneMotion } from './SceneMotion';
import {SCENES,type Appearance} from '../utils/appearance';
import { ValorostBrand } from './ValorostBrand';
import { useLayoutEffect } from 'react';

// Only browsers with theme-color support use this hint. The app header itself
// is transparent. Follow the landscape, never buttons crossing the top edge.
export function useBrowserTint(page: string, theme: 'light' | 'dark', appearance:Appearance) {
  useLayoutEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');
    if (!meta) return;
    const base = getComputedStyle(document.documentElement).getPropertyValue('--bg-app').trim().replace(/^#([a-f0-9])([a-f0-9])([a-f0-9])$/i,'#$1$1$2$2$3$3');
    const scene = document.querySelector<HTMLElement>('.valorost-scene');
    if (!scene || !/^#[a-f0-9]{6}$/i.test(base)) {
      meta.content = base;
      return;
    }
    const palette = SCENES.find(s => s.id === appearance.scene);
    const hex = (theme === 'dark' ? palette?.nightSky : palette?.sky) ?? base;
    const sky = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
    const surface = sky.map((_, i) => parseInt(base.slice(i * 2 + 1, i * 2 + 3), 16));
    let frame = 0;
    let height = scene.offsetHeight;
    function paint() {
      frame = 0;
      const t = Math.max(0, Math.min(1, window.scrollY / (height || 1)));
      const mix = t * t * (3 - 2 * t);
      const color = '#' + sky.map((from, i) =>
        Math.round(from + (surface[i] - from) * mix).toString(16).padStart(2, '0')
      ).join('');
      if (meta && meta.content !== color) meta.content = color;
    }
    const scroll = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const resize = () => { height = scene.offsetHeight; scroll(); };
    paint();
    window.addEventListener('scroll', scroll, {passive:true});
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', resize);
    };
  }, [page, theme, appearance]);
}

/** The entire scene scrolls with the header; a single mask blends both photos into the page. */
export function ValorostScene({scene, home, night, mode, themeToggle}: {themeToggle?:React.ReactNode; scene:Appearance['scene']; home:boolean; night:boolean; mode:Appearance['motion']}) {
  if(scene==='plain')return null;
  return <div className="valorost-scene" data-landscape={scene}>
    <div className="valorost-landscape valorost-day" />
    <div className="valorost-landscape valorost-dusk" />
    <SceneMotion scene={scene} night={night} surface={home?'home':'focus'} mode={mode}/>
    {home && <div className="vr-sky-logo">{themeToggle}<ValorostBrand/></div>}
  </div>;
}
