import type { Appearance } from './appearance';

export type Landscape = Exclude<Appearance['scene'], 'plain'>;
export type Surface = 'home' | 'preview';
export type Quality = 'full' | 'lite' | 'still';

// Budgets apply only to the transparent effects layer, never to the photo or UI.
export function motionBudget(surface: Surface, quality: Quality, mode: Appearance['motion'] = 'auto') {
  const full = quality === 'full';
  const home = surface === 'home';
  return {
    fps: quality === 'still' ? 0 : home ? (full ? (mode==='dynamic' ? 30 : 24) : 15) : (full ? 18 : 12),
    pixels: surface === 'preview' ? 56000 : 320000,
    scale: 1.65,
    detail: (full ? (mode==='dynamic' ? 1 : .69) : .28) * (home ? 1 : .65),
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

// Keep the redraw cadence smooth while automatic motion eases into a lull.
export function sceneTime(elapsed:number,dynamic:boolean) {
  return dynamic ? elapsed : .68*(elapsed-.75*Math.sin(elapsed*.55));
}

export function surfRate(dynamic:boolean, lite=false) {
  // Same 24 fps source in every tier. Decode fewer frames per real second.
  return lite ? .55 : dynamic ? 1 : .72;
}

export interface MotionHints {
  cores?: number;
  memory?: number;
  android?: boolean;
  nativeTier?: string | null;
}

// These are coarse startup hints only. Browser values can be rounded or omitted.
// Never assume that all eight-core phones can run the same effects.
export function initialQuality(mode: Appearance['motion'], hints: MotionHints): Quality {
  if (mode !== 'auto') return mode === 'dynamic' ? 'full' : mode;
  const {cores, memory, android, nativeTier} = hints;
  const limited = (value: number | undefined, max: number) =>
    value !== undefined && value > 0 && value <= max;
  if (nativeTier === 'still' || limited(memory, 2) || limited(cores, 2)) return 'still';
  if (nativeTier === 'lite' || limited(memory, 4) || limited(cores, 4)) return 'lite';
  if (nativeTier === 'full') return 'full';
  if (!cores && !memory || android && !memory) return 'lite';
  return 'full';
}

export function deviceQuality(mode: Appearance['motion']): Quality {
  const localHost = location.protocol === 'file:' || location.hostname === 'appassets.androidplatform.net';
  return initialQuality(mode, {
    cores: navigator.hardwareConcurrency,
    memory: (navigator as Navigator & {deviceMemory?: number}).deviceMemory,
    android: localHost || /Android/i.test(navigator.userAgent),
    nativeTier: localHost ? new URLSearchParams(location.search).get('motionTier') : null,
  });
}

export function lowerQuality(level: Quality): Quality {
  return level === 'full' ? 'lite' : 'still';
}

// Ignore one-off decoder startup stalls. Each sample covers ~1.6s of visible playback.
export class SurfPerformance {
  private badWindows = 0;
  sample(total: number, dropped: number, elapsedMs: number, expectedFps: number) {
    if (total < 0 || dropped < 0 || dropped > total || elapsedMs <= 0) {
      this.badWindows = 0;
      return false;
    }
    const slow = dropped > total * .25 || (total - dropped) * 1000 < elapsedMs * expectedFps * .6;
    this.badWindows = slow ? this.badWindows + 1 : 0;
    return this.badWindows >= 2;
  }
}
