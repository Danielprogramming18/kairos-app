import {useLayoutEffect, useRef, useState} from 'react';

// The SVG stroke advances by arc length. Indexing the original curve by x
// instead would make the boots drift away from the lit tip on steep slopes.
// The boot line starts just inside the 400 × 225 terrain, at its lower
// left edge. Each row is x, elevation on the SVG and local slope (dy/dx).
const route = [
  [16, 219, -.14], [62, 202, -.7], [113, 174, -.33],
  [165, 144, -.84], [206, 117, -.27], [257, 94, -.7],
  [291, 71, -.92], [324, 42, -.14],
];
const samples = route.slice(1).flatMap(([x1, y1, m1], i) => {
  const [x0, y0, m0] = route[i];
  const dx = x1 - x0;
  // Cubic Hermite segments share their endpoint tangents.
  return Array.from({length: 20}, (_, j) => {
    const t = j / 20;
    const y = y0 + (y1 - y0) * t * t * (3 - 2 * t)
      + dx * t * (1 - t) * (m0 * (1 - t) - m1 * t);
    return {x: x0 + dx * t, y, distance: 0};
  });
});
const [peakX, peakY, peakSlope] = route[route.length - 1];
samples.push({x: peakX, y: peakY, distance: 0});
for (let i = 1; i < samples.length; i++) {
  const a = samples[i - 1], b = samples[i];
  b.distance = a.distance + Math.hypot(b.x - a.x, b.y - a.y);
}
const length = samples[samples.length - 1].distance;
const points = samples.map(p => p.x + ',' + p.y).join(' ');

function onTrail(distance: number) {
  // Extend the terminal tangents for the boots and poles at either end.
  if (distance > length) return {x: peakX + distance - length, y: peakY + (distance - length) * peakSlope};
  let lo = 0, hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].distance < distance) lo = mid;
    else hi = mid;
  }
  const a = samples[lo], b = samples[hi];
  const t = (distance - a.distance) / (b.distance - a.distance);
  return {x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t};
}

function useClimb(target: number) {
  const current = useRef(0);
  const [pose, setPose] = useState({fraction: 0, stride: 0});
  useLayoutEffect(() => {
    const start = current.current;
    const distance = Math.abs(target - start);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const duration = 280 + 3090 * Math.pow(distance, .9);
    let frame = 0;
    const settle = () => {
      cancelAnimationFrame(frame);
      current.current = target;
      setPose({fraction: target, stride: 0});
    };
    if (reduced.matches || !distance) {
      settle();
      return;
    }
    const began = performance.now();
    function step(now: number) {
      const t = Math.max(0, (now - began) / duration);
      if (t >= 1) return settle();
      // Short acceleration and braking ramps keep the middle of a long
      // climb at a walking pace instead of sprinting on the steep section.
      const ramp = .16;
      const eased = (t < ramp ? t * t / (2 * ramp)
        : t > 1 - ramp ? 1 - ramp - (1 - t) ** 2 / (2 * ramp)
        : t - ramp / 2) / (1 - ramp);
      current.current = start + (target - start) * eased;
      // Ease into a planted stance even for a fractional step.
      const stride = Math.min(1, distance * length / 10, t * 7, (1 - t) * 7);
      setPose({fraction: current.current, stride});
      frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    reduced.addEventListener('change', settle);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener('change', settle);
    };
  }, [target]);
  return pose;
}

function Climber({distance, stride, summit}: {distance: number; stride: number; summit: boolean}) {
  const origin = onTrail(distance);
  const strideLength = 42;
  const cycle = distance / strideLength;
  const phase = cycle * 2 * Math.PI;
  function gait(side: 1 | -1) {
    const step = (cycle + (side < 0 ? .5 : 0)) % 1;
    // Keep each boot and its opposite pole planted for half the cycle.
    const offset = step < .5 ? .25 - step : .25 * Math.cos(step * 2 * Math.PI);
    return {offset: offset * strideLength, lift: Math.max(0, -side * Math.sin(phase)) * stride};
  }
  const slope = (onTrail(distance - 9).y - onTrail(distance + 9).y) / 18;
  const lean = summit ? 4 : 9 + slope * 13 + 1.6 * Math.sin(2 * phase) * stride;

  function boot(side: 1 | -1) {
    const {offset, lift} = gait(side);
    const at = distance + side * 8 * (1 - stride) + offset * stride;
    const foot = onTrail(at);
    const pushOff = Math.max(0, -offset - 5) * stride * .42;
    const ahead = onTrail(at + 4), behind = onTrail(at - 3);
    const angle = Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180 / Math.PI;
    return {x: foot.x - origin.x, y: foot.y - origin.y - 2.2 - 5 * lift - pushOff, angle: angle * (1 - lift) + 10 * lift + 9 * pushOff};
  }
  const front = boot(1), back = boot(-1);
  // Limit hip height by leg reach, particularly for the downhill boot.
  const reach = (foot: typeof front) => foot.y - Math.sqrt(27 ** 2 - foot.x ** 2);
  const hip = Math.max(reach(front), reach(back), -25 - .8 * stride * Math.sin(phase) ** 2);

  function leg(foot: typeof front, near: boolean) {
    const {x, y, angle} = foot;
    const dy = y - hip, span = Math.hypot(x, dy);
    const bend = Math.sqrt(Math.max(0, 13.5 ** 2 - span ** 2 / 4));
    const kx = x / 2 + bend * dy / span, ky = hip + dy / 2 - bend * x / span;
    const pants = near ? '#31465c' : '#172638';
    return <g>
      <path d={`M0 ${hip}L${kx} ${ky}L${x} ${y}`} stroke="#101c2c" strokeWidth="5.6" fill="none"/>
      <path d={`M0 ${hip}L${kx} ${ky}L${x} ${y}`} stroke={pants} strokeWidth="4.3" fill="none"/>
      <path d={`M0 ${hip}L${kx} ${ky}`} stroke={pants} strokeWidth="5.7"/>
      <path d={`M1 ${hip-1}L${kx+1.6} ${ky-1}L${x+1.6} ${y-3}`} stroke={near ? '#8096ac' : '#52637a'} strokeWidth=".95" fill="none"/>
      <g transform={`translate(${x} ${y}) rotate(${angle})`}>
        <path d="M-2.8-3.8L2-3L2.6-.9 6 .2 6 1.9H-3Z" fill="#101c2c"/>
        <path d="M-2.6 1.8H5.9" stroke="#dc9853" strokeWidth="1.1"/>
      </g>
    </g>;
  }

  function arm(near: boolean) {
    const {offset, lift} = gait(near ? -1 : 1);
    const rest = near ? 1 : -1;
    const forward = rest * (1 - stride) + offset * 4 / strideLength * stride;
    const grab = near && summit;
    const sx = lean * .29, sy = hip - 15.5;
    const hx = grab ? 16 : 6 + 10 * forward;
    const hy = hip + (grab ? -22 : -7.5 - 4.5 * forward);
    const elbowX = (sx + hx) / 2 - 2.2, elbowY = (sy + hy) / 2 + 5.5;
    const plant = (near ? 21 : -19) * (1 - stride) + (offset - 3) * stride;
    const pole = onTrail(Math.min(length + 14, Math.max(-12, distance + plant)));
    const d = `M${sx} ${sy}L${elbowX} ${elbowY}L${hx} ${hy}`;
    return <g>
      {!grab && <g>
        <line x1={hx} y1={hy-2} x2={pole.x-origin.x} y2={pole.y-origin.y-5*lift} className="vr-trekking-pole" strokeWidth="1.55"/>
        <path d={`M${hx} ${hy-3}v6`} stroke="#182738" strokeWidth="2.6"/>
      </g>}
      <path d={d} stroke="#772d1e" strokeWidth="5.4" fill="none"/>
      <path d={d} stroke={near ? '#ff773c' : '#ad3821'} strokeWidth="4.3" fill="none"/>
      {near && <path d={`M${sx+1} ${sy-1}L${elbowX+1} ${elbowY-1}L${hx-1} ${hy-1}`} stroke="#ffba72" strokeWidth="1.1" fill="none"/>}
      <path d={`M${hx} ${hy}l${(elbowX-hx)*.2} ${(elbowY-hy)*.2}`} stroke="#152336" strokeWidth="4.8"/>
    </g>;
  }

  return <g className="vr-climber" transform={`translate(${origin.x} ${origin.y})`}
    strokeLinecap="round" strokeLinejoin="round">
    {arm(false)}
    {leg(back, false)}
    {leg(front, true)}
    <g transform={`translate(0 ${hip}) rotate(${lean})`}>
      {/* Shell jacket with shaded side panels and a raised collar. */}
      <path d="M-5 1L-5-13Q-5-18 0-19L4-20 6-14 5-6 6 0 0 2Z" fill="#da4726"/>
      <path d="M-3-15L1-19 4-19 6-14 5-7 6-1 1-2Z" fill="#ff8042"/>
      <path d="M4-18L5-13 4-8 5-2" stroke="#ffcf96" strokeWidth="1.2" fill="none"/>
      {/* Fitted hood, wraparound glacier glasses and a neck gaiter. */}
      <path d="M-1-21L.5-26 6-26 7-23 8-21 6.7-21 6.4-18.7 2-18Z" fill="#d59a70"/>
      <path d="M-4-18L-2-22Q-3-29 3-29Q7-29 7.3-25L3-24 1-21 1-18Z" fill="#16293a"/>
      <path d="M-2-25Q-1-30 4-28.6L6.5-27" stroke="#61798c" strokeWidth="1" fill="none"/>
      <path d="M1-25H8L7-22 4-22 3-23 1-23Z" fill="#0c1e30"/>
      <path d="M4-24.5H7.7" stroke="#abedf4" strokeWidth="1.3"/>
      <path d="M-3-20L2-21 6-19 4-15-2-17Z" fill="#26394c"/>
      <path d="M-5-16L-6-21 0-19 4-16 0-15Z" fill="#ff8247"/>
      {/* A single tapered expedition pack with lid, hip belt and lash straps. */}
      <path d="M-6-2L-12-4-14-17-12-21-5-22-3-17-3-6Z" fill="#122536" stroke="#0f1d2b" strokeWidth="1"/>
      <path d="M-12-5L-13-16-9-17-7-10-8-4Z" fill="#2c5e70"/>
      <path d="M-14-16L-14-20-10-22-5-22-4-18Z" fill="#417789"/>
      <path d="M-13-20L-9-21-6-21M-12-7L-10-7" stroke="#97d7db" strokeWidth="1.1"/>
      <path d="M-14-14L-5-15M-13-9L-6-10M-5-18Q1-19 2-15L-3-8M-5-3L5-2" fill="none" stroke="#142231" strokeWidth="1.8"/>
    </g>
    {arm(true)}
  </g>;
}

export function MountainTrail({fraction}: {fraction: number}) {
  const pose = useClimb(fraction);
  const summit = pose.fraction === 1;
  return <g className={summit ? 'vr-summit' : undefined}>
    <path d="M340 40V-11" className="vr-flag"/>
    <path d="M341-11Q348-14 355-10T367-8L361-1L367 6Q360 8 353 4T341 5Z" className="vr-flag-cloth"/>
    <polyline points={points} stroke="var(--text-secondary)" strokeOpacity=".4" strokeWidth="2" fill="none"/>
    <polyline points={points} pathLength="1" className="vr-lit" strokeWidth="4" fill="none"
      strokeLinecap="butt" strokeDasharray="1" strokeDashoffset={1-pose.fraction}
      opacity={pose.fraction ? 1 : 0}/>
    <Climber distance={pose.fraction * length} stride={pose.stride} summit={summit}/>
  </g>;
}
