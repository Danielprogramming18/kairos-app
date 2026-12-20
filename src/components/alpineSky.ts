type Context = CanvasRenderingContext2D;
const {sin,cos,PI}=Math;

// Two drifting curtains, feathered vertically at a fraction of the display
// resolution. The canvas scales the combined light field in a single pass.
export function northernLights() {
  const tile=document.createElement('canvas');
  tile.width=240;
  tile.height=156;
  const sky=tile.getContext('2d');
  if(!sky)return;
  const beam=sky.createLinearGradient(0,0,0,90);
  beam.addColorStop(0,'rgba(96,140,246,0)');
  beam.addColorStop(.42,'rgba(70,159,255,.16)');
  beam.addColorStop(.79,'rgba(44,237,204,.5)');
  beam.addColorStop(.88,'rgba(117,255,209,.68)');
  beam.addColorStop(1,'rgba(69,219,207,0)');
  sky.fillStyle=beam;
  return (ctx:Context,t:number,h:number,detail:number)=>{
    sky.clearRect(0,0,tile.width,tile.height);
    for(let k=0;k<(detail>.6 ? 2 : 1);k++){
      const drift=.54*t+3.1*k;
      for(let i=0;i<tile.width;i++){
        const u=i/tile.width;
        const fold=sin(u*8+drift)+.32*sin(u*19-drift*1.6)+.12*sin(u*34+drift);
        const y=114-27*k+14*fold+8*sin(u*5-t*.36);
        const threads=.8+.14*sin(113*u+fold*5-t)+.06*cos(309*u+t);
        sky.globalAlpha=(k ? .32 : .68)*threads*(.71+.27*sin(u*11-drift))*sin(PI*u);
        sky.setTransform(1,0,0,1,i,y-90);
        sky.fillRect(0,0,1,90);
      }
    }
    sky.setTransform(1,0,0,1,0,0);
    ctx.globalAlpha=1;
    ctx.drawImage(tile,0,0,1000,h*.54);
  };
}

// A small skein glides over the ridge. Each bird alternates wing beats and glides.
export function alpineFlight(c:Context,t:number,h:number) {
  const lead=((t*33+433)%1180)-90;
  c.strokeStyle='#153858';
  c.lineWidth=1.8;
  c.lineCap='round';
  c.globalAlpha=.78;
  c.beginPath();
  for(let i=0;i<5;i++){
    const rank=Math.ceil(i/2);
    const x=lead-rank*34+4*cos(i+t*.9);
    const y=h*(.36+.043*cos(x*.01)+.015*sin(t+i))+(i%2?1:-1)*rank*14;
    const flap=Math.max(0,sin(t*1.35+i*.42));
    const lift=2.8+6*flap*sin(t*9+i);
    const span=11-1.7*rank;
    c.moveTo(x-span,y-lift);
    c.quadraticCurveTo(x-3,y-lift-2,x,y);
    c.quadraticCurveTo(x+2,y-lift-2,x+span,y-lift);
  }
  c.stroke();
}
