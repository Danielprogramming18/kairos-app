// Coordinate system of the day/night pair, normalized to 1000 by 562.5.
// The break runs from the lower left to the headland at x=710.
export function surfPoint(u:number, time:number, row:number) {
  const depth=1-u;
  const phase=(time/6.6+row*.5+.12+.13*u+.022*Math.sin(u*19+time*.9))%1;
  // A crest rushes up the sand, stalls briefly, then drains more slowly.
  const advance=phase<.41;
  const p=advance ? phase/.41 : (1-phase)/.59;
  const run=p*p*(3-2*p);
  const energy=Math.sin(Math.PI*phase);
  const perspective=.13+.87*depth;
  const ripple=7*Math.sin(36*u-time*2)+4*Math.sin(72*u+time*2.7)+2.4*Math.cos(181*u-time*3);
  const front=276+136*depth**1.65+perspective*(184*run+ripple-14);
  return {x:u*710, y:front, depth:perspective, power:energy*(advance?1:run), run};
}
