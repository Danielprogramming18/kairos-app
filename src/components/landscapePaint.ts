import { alpineFlight, northernLights } from './alpineSky';
import { shoreBreak } from './shoreBreak';
import type { Landscape } from '../utils/sceneMotion';

type Brush = CanvasRenderingContext2D;
const {sin, cos, PI, exp} = Math;
const tau = 2 * PI;

// Draw each soft light once. Reuse the tiny textures instead of per-frame blur.
function glow(rgb:string) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const c = tile.getContext('2d');
  if (c) {
    const g = c.createRadialGradient(32,32,0,32,32,32);
    for (const [stop, alpha] of [[0,1],[.22,.62],[.55,.19],[1,0]]) {
      g.addColorStop(stop,'rgba('+rgb+','+alpha+')');
    }
    c.fillStyle = g;
    c.fillRect(0,0,64,64);
  }
  return tile;
}

export function landscapePaint(c:Brush, scene:Landscape, night:boolean) {
  const mountain = scene === 'mountain';
  const aurora = mountain && night ? northernLights() : undefined;
  const gold = mountain && !night ? glow('255,218,122') : undefined;
  const white = glow('247,252,255');
  const tint = glow(scene === 'forest' ? '236,255,140' : '41,207,255');
  // Stable coordinates avoid flickers on pause, crop changes and quality changes.
  let seed = 907;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const points = Array.from({length:110},()=>({u:rand(), v:rand(), phase:rand()*tau, size:rand()}));
  function light(tile:HTMLCanvasElement,x:number,y:number,rx:number,ry:number,alpha:number) {
    c.globalAlpha = Math.min(1,Math.max(0,alpha));
    c.drawImage(tile,x-rx,y-ry,rx*2,ry*2);
  }

  // Positions in the photograph, in a 1000-unit-wide coordinate system.
  return (time:number, height:number, detail:number) => {
    const sky = scene === 'moon' || night;
    aurora?.(c,time,height,detail);
    if (sky) {
      const limit = scene==='forest' ? .19 : scene==='ocean' ? .30 : scene==='moon' && night ? .29 : .49;
      for(let i=0;i<76*detail;i++){
        const {u,v,phase,size} = points[i];
        const twinkle = .5+.5*sin(time*(.8+size)+phase);
        const r = 1.65+size*3.35;
        light(white,u*1000,v*height*limit,r,r,.13+.87*twinkle*twinkle);
      }
    }
    if(scene==='ocean'){
      shoreBreak(c,time,detail,night,light,white,tint);
      for(let i=0;i<105*detail;i++){
        const {u,v,phase,size}=points[i];
        const glint=(.5+.5*sin(2.6*time+phase))**5;
        const y=.445+.34*v;
        const x=i%3===0 ? (night?810:825)+(u-.5)*(45+v*75) : u*690;
        if(x<700 && y>.50+.32*(1-x/700)) continue;
        light(i%3===0||!night?white:tint,x+4*sin(phase+time),y*height,4+size*16,1.3+2*size,glint*.93);
      }
    } else {
      const forest=scene==='forest';
      const lake=scene==='moon' && night;
      // Wind carries banks of mist past the treeline, slower along distant ridges.
      for(let i=0;i<36*detail;i++){
        const {u,v,phase,size}=points[i];
        const x=(u*1420+time*(13+size*19))%1420-210;
        const base=forest ? (night ? .48 : .62) : lake ? .17 : i%2 ? .40 : .79;
        const y=height*(base+.13*(v-.5)+.028*sin(phase+time*.22)-(forest ? .29*(x/1000-.5) : 0));
        const alpha=forest ? (night ? .17 : .25) : sky ? .068 : .19;
        light(white,x,y,100+size*125,(.042+.051*size)*height,alpha*(.8+.2*sin(time*.45+phase)));
      }
      if(mountain){
        // The glint sits on the snow cap in both exposures. Spindrift rises
        // off the peak in gusts and disperses on the lee side.
        const summit=height*.546;
        const gust=.5+.5*sin(1.17*time);
        const pulse=(.5+.5*cos(.94*time-1.6))**4;
        const hue=gold??tint;
        if(gold){
          // Sunlight fans out above the summit as the thin cloud clears.
          c.save();
          c.translate(493,summit);
          c.rotate(-.43+.16*sin(.7*time));
          for(let ray=0;ray<5;ray++){
            const length=65+37*cos(ray*4.15);
            light(gold,0,-length*.85,8+ray,length,.24*pulse);
            c.rotate(.24);
          }
          c.restore();
        }
        light(hue,493,summit-2,66+50*pulse,54+32*pulse,.15+.36*pulse);
        light(white,493,summit-1,15+64*pulse,2+3*pulse,.35+.6*pulse);
        light(white,493,summit-2,7+7*pulse,6+6*pulse,.9);
        for(let i=0;i<46*detail;i++){
          const {u,v,phase,size}=points[i];
          const age=(u+time*(.21+size*.16))%1;
          const x=493+age*(105+size*92);
          const y=summit-5-age*(v*47+gust*23)+age*age*27+age*7*sin(phase+time*2);
          const a=sin(PI*age)*(.35+.65*gust);
          if(i%3===0)light(white,x,y,26+age*24,7+age*14,a*(night ? .075 : .22));
          light(white,x,y,2.4+size*3,1.5+size*2,a*.84);
        }
        if(!night)alpineFlight(c,time,height);
      }
      if(forest){
        for(let i=0;i<(night?30:24)*detail;i++){
          const {u,v,phase,size}=points[i];
          const x=u*1000+24*sin(time*.79+phase);
          const y=(.46+.44*v)*height+15*cos(time*.89+phase);
          const pulse=(.5+.5*sin(phase+time*(.8+size)))**2;
          const r=10+size*13;
          light(tint,x,y,r,r,(night ? .72 : .34)*pulse);
          light(white,x,y,3+size*3,3+size*3,pulse);
        }
      }
      if(lake){
        for(let i=0;i<74*detail;i++){
          const {u,v,phase,size}=points[i];
          const x=674+(u-.5)*(60+v*145)+10*sin(time*1.6+phase);
          const y=(.66+.29*v)*height+3*cos(time*1.6+phase);
          const pulse=(.5+.5*sin(time*2.2+phase))**3;
          light(white,x,y,10+size*36,1.8+size*2,pulse*exp(-Math.abs(x-674)/74));
        }
      }
      if(sky && !forest && detail>.45){
        const pass=(time+20)%25;
        if(pass<1.6){
          const p=pass/1.6;
          const x=652-p*231, y=height*(.055+.18*p);
          for(let i=0;i<17;i++)light(white,x+3*i,y-i*height*.00234,4,2.2,(1-i/17)*sin(PI*p)*.94);
        }
      }
    }
    c.globalAlpha=1;
  };
}
