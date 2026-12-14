import {useLayoutEffect, useRef, useState} from 'react';

// The SVG stroke advances by arc length. Indexing the original curve by x
// instead would make the boots drift away from the lit tip on steep slopes.
const samples = Array.from({length: 101}, (_, i) => {
  const t = i / 100;
  const x = 60 + 278 * t;
  const y = 190 - 157 * t + 10 * Math.sin(t * Math.PI) + 4 * Math.sin(6 * Math.PI * t) + 7 * t ** 6;
  return {x, y, distance: 0};
});
for (let i = 1; i < samples.length; i++) {
  const a = samples[i - 1], b = samples[i];
  b.distance = a.distance + Math.hypot(b.x - a.x, b.y - a.y);
}
const length = samples[samples.length - 1].distance;
const points = samples.map(p => p.x + ',' + p.y).join(' ');

function onTrail(distance: number) {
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
    const duration = 280 + 2200 * Math.pow(distance, .82);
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
      const eased = t * t * (3 - 2 * t);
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
  const cycle = distance / 32;
  const phase = cycle * 2 * Math.PI;
  const swing = Math.cos(phase) * stride;
  const bounce = -1.6 * Math.sin(phase) ** 2 * stride;
  const ink = '#202844';

  // Two articulated legs bend toward the ascent. Each boot samples the
  // surface separately, with only the swinging foot lifted off the slope.
  function leg(side: 1 | -1) {
    const step = (cycle + (side < 0 ? .5 : 0)) % 1;
    // During stance the offset cancels travel, keeping this boot planted.
    const offset = step < .5 ? 8 - 32 * step : 8 * Math.cos(step * 2 * Math.PI);
    const foot = onTrail(distance + side * 4 * (1 - stride) + offset * stride);
    const lift = Math.max(0, -side * Math.sin(phase)) * stride;
    const x = foot.x - origin.x, y = foot.y - origin.y - 1.8 - 4.5 * lift;
    const hip = bounce - 14;
    const bend = Math.sqrt(Math.max(0, 9.5 ** 2 - (x * x + (y - hip) ** 2) / 4));
    return <g>
      <polyline points={'-1,' + hip + ' ' + (x / 2 + bend * .78) + ',' + ((hip + y) / 2 - x * .26) + ' ' + x + ',' + y}
        stroke={side === 1 ? '#364365' : ink} strokeWidth="5.2" fill="none" />
      <g transform={'translate(' + x + ' ' + y + ') rotate(-15)'}>
        <path d="M-2.7-3H2L3-1Q6-1 6 1.4H-3Z" fill={ink} />
        <path d="M-2.5 1.3H5.5" stroke="#da924c" strokeWidth="1.3"/>
      </g>
    </g>;
  }
  const hand = 13 - swing * 3;
  const pole = onTrail(distance + 14 - 5 * swing);
  const arm = summit ? '3,-23 10,-20 15,-29' : '3,-23 7,-18 ' + hand + ',-22';
  return <g className="vr-climber" transform={'translate(' + origin.x + ' ' + origin.y + ')'}
    strokeLinecap="round" strokeLinejoin="round">
    {leg(-1)}
    {leg(1)}
    <g transform={'translate(0 ' + bounce + ')'}>
      {/* Padded jacket, scarf and a rolled sleeping mat on the pack. */}
      <path d="M-6-13L-4-25Q-2-30 5-28Q9-26 8-20L6-12Z" fill="#ff803d" stroke={ink} strokeWidth="1.7"/>
      <path d="M-3-15L6-14" stroke="#ffba52" strokeWidth="2"/>
      <path d="M-3-27Q-7-26-8-30L-14-28L-9-24Z" fill="#ef5140" stroke={ink} strokeWidth="1"/>
      <g transform="rotate(12 -8 -21)" stroke={ink} strokeWidth="1.6">
        <rect x="-15" y="-28" width="12" height="16" rx="3.8" fill="#16847f"/>
        <rect x="-16.5" y="-23" width="7" height="9.5" rx="2.3" fill="#30c4b5"/>
        <path d="M-15-20H-11" stroke="#e9fff0" strokeWidth="1.4"/>
        <rect x="-16" y="-31" width="14" height="5.6" rx="2.8" fill="#ffc552"/>
        <path d="M-12-30.5V-26M-6-30.5V-26"/>
      </g>
      <path d="M-4-26Q3-29 3-23L-3-18" fill="none" stroke={ink} strokeWidth="2.5"/>
      {/* Warm cap and profile. */}
      <path d="M-2-34Q-1-40 7-39Q12-38 12-33L14-31L12-30Q12-25 5-26Q-1-27-2-34Z"
        fill="#ffcc96" stroke={ink} strokeWidth="1.7"/>
      <path d="M-2-35L6-36L4-31L2-31L1-27Q-3-28-2-35Z" fill={ink}/>
      <circle cx="3" cy="-31" r="1.65" fill="#ffb881"/>
      <circle cx="9.4" cy="-32.3" r="1.15" fill={ink}/>
      <path d="M-3-35Q-3-44 4-44Q11-44 12-36Z" fill="#ff713b" stroke={ink} strokeWidth="1.65"/>
      <circle cx="2.5" cy="-44" r="2.8" fill="#ffbf52" stroke={ink} strokeWidth="1.25"/>
      <rect x="-4" y="-37.5" width="17.5" height="4.3" rx="2.1" fill="#ffb739" stroke={ink} strokeWidth="1.5"/>
      <path d="M0-27L7-25" stroke={ink} strokeWidth="5"/>
      <path d="M0-27L7-25" stroke="#f2553e" strokeWidth="3"/>
      {/* The front hand grips the pole, then reaches up to the summit flag. */}
      {!summit && <line x1={hand} y1="-25" x2={pole.x-origin.x} y2={pole.y-origin.y-bounce} stroke={ink} strokeWidth="1.8"/>}
      <polyline points={arm}
        fill="none" stroke={ink} strokeWidth="6.8"/>
      <polyline points={arm}
        fill="none" stroke="#ff9044" strokeWidth="4"/>
      <circle cx={summit ? 15 : hand} cy={summit ? -29 : -22} r="2.65" fill={ink}/>
    </g>
  </g>;
}

export function MountainTrail({fraction}: {fraction: number}) {
  const pose = useClimb(fraction);
  const summit = pose.fraction === 1;
  return <g className={summit ? 'vr-summit' : undefined}>
    <path d="M353 51V-11" className="vr-flag"/>
    <path d="M354-11Q361-14 368-10T380-8L374-1L380 6Q373 8 366 4T354 5Z" className="vr-flag-cloth"/>
    <polyline points={points} stroke="var(--text-secondary)" strokeOpacity=".4" strokeWidth="2" fill="none"/>
    <polyline points={points} pathLength="1" className="vr-lit" strokeWidth="4" fill="none"
      strokeLinecap="butt" strokeDasharray="1" strokeDashoffset={1-pose.fraction}
      opacity={pose.fraction ? 1 : 0}/>
    <Climber distance={pose.fraction * length} stride={pose.stride} summit={summit}/>
  </g>;
}
