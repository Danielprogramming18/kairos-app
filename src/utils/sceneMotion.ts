import type { Appearance } from './appearance';

export type Landscape = Exclude<Appearance['scene'], 'plain'>;
export type Surface = 'home' | 'focus' | 'preview';
export type Quality = 'full' | 'lite' | 'still';

// Budgets apply only to the transparent effects layer, never to the photo or UI.
export function motionBudget(surface: Surface, quality: Quality, mode: Appearance['motion'] = 'auto') {
  const full = quality === 'full';
  const home = surface === 'home';
  return {
    fps: quality === 'still' ? 0 : home ? (full ? (mode==='dynamic' ? 30 : 24) : 15) : (full ? 18 : 12),
    pixels: surface === 'preview' ? 56000 : full ? 320000 : 116000,
    scale: full ? 1.65 : 1,
    detail: (full ? (mode==='dynamic' ? 1 : .69) : .50) * (home ? 1 : surface === 'focus' ? .88 : .65),
  };
}

// A slow frame while opening a page shouldn't downgrade every subsequent scene.
export class ScenePerformance {
  private duration = 0;
  private frames = 0;
  private expensive = 0;
  private slowWindows = 0;
  sample(interval: number, drawMs: number, targetFps: number): boolean {
    this.duration += interval;
    this.frames++;
    if (drawMs > 8) this.expensive++;
    if (this.duration < 1600) return false;
    const slow = this.frames * 1000 / this.duration < targetFps * .7 || this.expensive > this.frames / 3;
    this.slowWindows = slow ? this.slowWindows + 1 : 0;
    this.duration = this.frames = this.expensive = 0;
    return this.slowWindows >= 2;
  }
}

// Match CSS background-size:cover with each photo's real aspect and focal point.
export function photoRect(width:number, height:number, scene:Landscape, night:boolean, x:number, y:number) {
  const ratio = scene === 'mountain' ? 1.5
    : scene === 'forest' && !night ? 1100 / 389 : 16 / 9;
  const w = Math.max(width, height * ratio);
  const h = w / ratio;
  return {x:(width-w)*x, y:(height-h)*y, w, h};
}

// Keep the redraw cadence smooth. In automatic mode motion eases into a lull
// and picks up again, with less activity around the focus clock.
export function sceneTime(elapsed:number,surface:Surface,dynamic:boolean) {
  if(dynamic)return elapsed*(surface==='focus' ? .9 : 1);
  const rate=surface==='focus' ? .52 : .68;
  return rate*(elapsed-.75*Math.sin(elapsed*.55));
}

export function surfRate(surface:Surface,dynamic:boolean) {
  if(dynamic)return surface==='focus' ? .9 : 1;
  return surface==='focus' ? .61 : .72;
}
