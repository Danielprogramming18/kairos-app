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
    if (sky) {
      const limit = scene==='forest' ? .19 : scene==='ocean' ? .30 : scene==='moon' && night ? .29 : .49;
      for(let i=0;i<48*detail;i++){
        const {u,v,phase,size} = points[i];
        const twinkle = .5+.5*sin(time*(.8+size)+phase);
        const r = 1.3+size*2.7;
        light(white,u*1000,v*height*limit,r,r,.14+.78*twinkle*twinkle);
      }
    }
    if(scene==='ocean'){
      // Successive breakers follow the curved foam line into the distance.
      const period = 5.8;
      for(let row=0;row<2;row++){
        const age=(time/period+row*.5)%1;
        const swell=sin(PI*age)**2;
        const count=Math.ceil(90*detail);
        for(let i=0;i<count;i++){
          const x=i/count;
          const depth=1-x;
          const px=710*x+age*19*depth;
          const py=height*(.49+.39*depth**1.42+.028*cos(x*8)+(.145*age-.068)*depth)
            +depth*(4*sin(48*x-time*2)+2*sin(91*x+time*3));
          const pulse=swell*(.65+.35*sin(x*17+time*1.6));
          const width=1100/count;
          light(night?tint:white,px,py,width*1.6,6+depth*18,pulse*(night ? .74 : .39));
          light(white,px,py,width,1.8+depth*3,pulse*.8);
        }
      }
      for(let i=0;i<105*detail;i++){
        const {u,v,phase,size}=points[i];
        const glint=(.5+.5*sin(2.6*time+phase))**5;
        const y=.445+.34*v;
        const x=i%3===0 ? (night?810:825)+(u-.5)*(45+v*75) : u*690;
        if(x<700 && y>.50+.32*(1-x/700)) continue;
        light(i%3===0||!night?white:tint,x+4*sin(phase+time),y*height,3+size*13,1+2*size,glint*.93);
      }
    } else {
      const forest=scene==='forest';
      const lake=scene==='moon' && night;
      // Wind carries banks of mist past the treeline, slower along distant ridges.
      for(let i=0;i<36*detail;i++){
        const {u,v,phase,size}=points[i];
        const x=(u*1420+time*(6+size*11))%1420-210;
        const base=forest ? .45 : lake ? .2 : i%2 ? .40 : .77;
        const y=height*(base+.13*(v-.5)+.028*sin(phase+time*.22)-(forest ? .12*(x/1000-.5) : 0));
        const alpha=forest ? (night ? .10 : .18) : sky ? .047 : .155;
        light(white,x,y,100+size*125,(.042+.051*size)*height,alpha*(.8+.2*sin(time*.45+phase)));
      }
      if(forest){
        for(let i=0;i<(night?19:12)*detail;i++){
          const {u,v,phase,size}=points[i];
          const x=u*1000+12*sin(time*.47+phase);
          const y=(.51+.43*v)*height+10*cos(time*.7+phase);
          const pulse=(.5+.5*sin(phase+time*(.8+size)))**2;
          const r=6+size*9;
          if(night)light(tint,x,y,r,r,.5*pulse);
          light(white,x,y,2+size*2,2+size*2,pulse*(night?1:.75));
        }
      }
      if(lake){
        for(let i=0;i<74*detail;i++){
          const {u,v,phase,size}=points[i];
          const x=674+(u-.5)*(60+v*145)+5*sin(time+phase);
          const y=(.66+.29*v)*height+1.6*cos(time*1.6+phase);
          const pulse=(.5+.5*sin(time*2.2+phase))**3;
          light(white,x,y,6+size*24,1+size*2,pulse*exp(-Math.abs(x-674)/58));
        }
      }
      if(sky && !forest && detail>.8){
        const pass=(time+39)%53;
        if(pass<1.6){
          const p=pass/1.6;
          const x=545-p*178, y=height*(.02+.18*p);
          for(let i=0;i<17;i++)light(white,x+2*i,y-i*height*.002,3,2,(1-i/17)*sin(PI*p)*.78);
        }
      }
    }
    c.globalAlpha=1;
  };
}
