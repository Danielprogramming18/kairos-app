import {surfPoint} from '../utils/surf';

type Context=CanvasRenderingContext2D;
type Light=(tile:HTMLCanvasElement,x:number,y:number,rx:number,ry:number,alpha:number)=>void;

// The sea is independent of the still coast. Build contiguous crests, a thin
// lace edge, and small foam eddies carried by the advancing and retreating water.
export function shoreBreak(c:Context,time:number,detail:number,night:boolean,light:Light,white:HTMLCanvasElement,blue:HTMLCanvasElement) {
  const count=Math.ceil(146*detail);
  for(let row=0;row<2;row++){
    const front=Array.from({length:count+1},(_,i)=>surfPoint(i/count,time,row));
    const ribbon=(width:number,alpha:number,color:string)=>{
      c.fillStyle=color;
      c.globalAlpha=alpha;
      c.beginPath();
      for(const q of front)c.lineTo(q.x,q.y);
      for(let i=count;i>=0;i--){
        const q=front[i];
        c.lineTo(q.x,q.y-width*q.depth*q.power*(.86+.14*Math.sin(i*.68+time*2)));
      }
      c.closePath();
      c.fill();
    };
    ribbon(52,.29,night?'#008ec4':'#4cbbba');
    ribbon(20,.36,night?'#00ceff':'#ddfbff');
    ribbon(6,.69,night?'#90faff':'#ffffff');
    for(let i=1;i<count;i++){
      const q=front[i];
      const energy=q.power*(.66+.34*Math.sin(51*i/count-time*2.6));
      const size=q.depth*(.4+q.run);
      if(i%2===0)light(night?blue:white,q.x,q.y-size*5,1700/count,21*size,energy*(night ? .92 : .78));
      const churn=.5+.5*Math.sin(i*53.4+time*3);
      light(white,q.x-2+4*churn,q.y-32*size*churn*churn,4+6*size,1.8+size*2.7,energy);
    }
  }
}
