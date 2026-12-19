// Offline render. Horizon y=8. Positions relative to the 1200x390 surf plate.
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <algorithm>
#include <cstring>
#include <random>
using namespace std;
constexpr double tau=6.28318530718;
constexpr int W=1200,H=675,B=285;
using Byte=unsigned char;
struct C {
 double r,g,b;
 C operator*(double a)const{return {r*a,g*a,b*a};}
 C operator+(C a)const{return {r+a.r,g+a.g,b+a.b};}
};
Byte input[H][W][3],out[H][W][3];
double sat(double u){return clamp(u,0.,1.);}
template<typename T>T mix(T a,T b,double u){return a*(1-u)+b*u;}
double fade(double a,double b,double u){u=sat((u-a)/(b-a));return u*u*(3-2*u);}
double sq(double x){return x*x;}
C col(int x,int y){auto p=input[y+B][x];return {double(p[0]),double(p[1]),double(p[2])};}
C tex(double x,double y){
 x=clamp(x,0.,1198.999); y=clamp(y,-280.,388.999);
 int i=floor(x),j=floor(y);
 return mix(mix(col(i,j),col(i+1,j),x-i),mix(col(i,j+1),col(i+1,j+1),x-i),y-j);
}
void writepixel(int x,int y,C v){
 auto p=out[y+B][x]; p[0]=clamp(v.r+.5,0.,255.);p[1]=clamp(v.g+.5,0.,255.);p[2]=clamp(v.b+.5,0.,255.);
}
double table[512][512];
double noise(double x,double y){
 int i=floor(x),j=floor(y);
 double a=fade(0,1,x-i),b=fade(0,1,y-j);
 int k=(i+1)&511,l=(j+1)&511;i&=511;j&=511;
 return mix(mix(table[i][j],table[k][j],a),mix(table[i][l],table[k][l],a),b);
}
struct Bands{double lip,foot,edge;};
Bands bands(double x){
 // Surveyed points across the water material, left to right every 50 px.
 static const double lip[]={208,188,171,166,151,145,131,117,112,97,96,88,84,76,71,68,58,54,49,42,38};
 static const double foot[]={347,319,298,281,258,233,218,198,181,160,146,136,119,110,96,87,74,63,59,52,49};
 static const double edge[]={438,412,389,371,355,342,323,307,280,254,241,222,210,193,166,152,132,115,98,80,74};
 int i=clamp(int(x/50),0,19);double f=x/50-i;
 return {mix(lip[i],lip[i+1],f),mix(foot[i],foot[i+1],f),mix(edge[i],edge[i+1],f)};
}
bool dark;
void slice(int x,double t) {
 const auto [lip,foot,edge]=bands(x);
 const double D=edge-8, scale=D/400, A=tau*t;
 // Refract the front along the shallows. Outgoing and incoming flows overlap.
 const double delay=.19*x/900+.016*sin(x*.023)+.01*noise(.038*x,4);
 double a=t+delay+.37;
 a-=floor(a);
 double run=.5+.5*cos(tau*(a-.105));
 const double swash=1.003+.23*run+.022*noise(.03*x+cos(A),sin(A))+.011*noise(.095*x+sin(A),3+cos(A));
 const double rim=8+D*swash;
 const double blend=fade(896,735,x);
 // Track each wave packet from deep water through the break.
 struct Wave{double age,top,base,weight,materialX;};
 Wave waves[3];
 for(int k=-1;k<2;k++){
   double p=a+k-0.18;

   double h=fade(-.02,.52,p)*fade(.92,.56,p);
   double bp=(foot-8)/D+.58*(p-.48)+.10*sq(p-.48);
   // Project the lip and plunging face at separate distances from the camera.
   double z0=1600/(D*bp);
   double base=8+1600/z0;
   double lift=(foot-lip)/D*(.43+.82*h);
   double reach=(.72-.93*fade(.33,.79,p))*(z0*.074);
   double top=8+1600*(1-lift)/(z0+reach);
   waves[k+1]={p,top,base,fade(-.08,.14,p)*fade(.96,.75,p),x-86*(p-.48)*scale};
 }
 // Near-to-far samples of a trochoidal surface, projected back-to-front.
 // Wavelengths shorten with distance in the image. Overlapping crests occlude
 // their troughs. Shade each exposed facet from the local surface normal.
 struct Hit { double slope=0, height=0, glint=0; };
 Hit hits[430];
 double prev=7;
 for(double sy=7;sy<450;sy+=.7){
   double z=1600/sy, wx=(x-600)*z/800;
   double dy=0,dz=0,dhdz=0,dhdx=0;
   auto swell=[&](double k,double dir,double amplitude,int speed){
      double arg=k*(z*cos(dir)-wx*sin(dir))+speed*A;
      double r=sin(arg)*amplitude;
      double slope=cos(arg)*amplitude*k;
      dy+=r;dz+=slope/k*cos(dir);
      dhdz+=slope*cos(dir); dhdx-=slope*sin(dir);
   };
   swell(1.55,.47,.045,2);
   swell(3.12,.15,.019,3);
   swell(6.7,-.46,.0095,4);
   swell(13.3,.81,.005,6);
   swell(24.,-.31,.003,8);
   double screen=8+800*(2-dy)/(z+dz);
   double spec=pow(sat(.69-1.6*dhdz+.76*dhdx),7);
   for(int i=max(0,(int)prev);i<min((int)screen,430);i++)
     hits[i]={dhdz-.32*dhdx,dy,spec};
   prev=screen;
 }
 // Backwash over a film of wet sand. Advect sea foam separately from the face.
 for(int y=10;y<390;y++){
   C bg=col(x,y);
   if(x>=896||y>rim+8){writepixel(x,y,bg);continue;}
   double s=(y-8)/D;
   double front=(y-rim)/scale;
   double jitter=noise(x*.016+cos(A),s*13+2*sin(A))+.3*noise(x*.087,s*41+sin(2*A));
   auto m=hits[y];
   double rip=3*noise(x*.043,s*95+sin(A)) +1.4*noise(x*.13,s*224+2*cos(A));
   double shallow=fade(lip*.58,lip*.92,y);
   C sea=tex(x+4*jitter, min(lip*.92,y+scale*(rip+3*jitter)-2*m.height*y));
   C texture=tex(45+0.07*x+7*jitter,108+22*noise(x*.011,y*.06+sin(A))+rip*3);
   C oceanShade=dark ? C{3,33,57}:C{19,129,150};
   C shine=dark ? C{4,39,58}:C{144,153,154};
   C surface=mix(texture,oceanShade,.56)*(1+1.5*m.slope+m.height)+shine*m.glint;
   sea=mix(sea,surface,shallow);
   C water=sea;
   if(s>.44){
     double u=(y-(rim-edge)*.81-foot)/(edge-foot);
     double st=sat(u+0.07*noise(x*.047,u*12+sin(A)));
     double fx=x-(rim-edge)*.25*fade(0,100,x)+scale*(7*jitter+10*sin(A+x*.021+st*3))*(1-st);
     const auto fb=bands(fx);
     double uv=fb.foot+(fb.edge-fb.foot)*(.11+.89*st)+scale*3*jitter;
     double fx2=132+.43*x+18*sin(A+s*17)+rip*1.6;
     auto fb2=bands(fx2);
     double uv2=fb2.foot+(fb2.edge-fb2.foot)*(.5+.27*sin(u*4-2*A)+.18*noise(.061*x,u*17+2*sin(A)))+(rip*2+jitter)*scale;
     C foam=mix(tex(fx2,uv2),tex(abs(fx),uv),fade(-.01,.26,u));
     double amount=fade(.53,.85,s+.07*jitter)*(.64+.36*fade(.63,1.,s));
     water=mix(water,foam,amount);
     if(front>-42){
        double border=front+4*noise(.18*x,s*40+2*cos(A));
        C white=dark?C{19,171,230}:C{255,254,249};
        water=mix(water,white,.64*exp(-sq((border+4)/4))*(.74+.26*jitter));
        water=mix(water,bg,fade(-5,3,border));
     }
   }
   for(auto w:waves){
     if(w.weight<=0)continue;
     double q=(y-w.top)/(w.base-w.top);
     if(q<-.7||q>1.8)continue;
     double churn=fade(.36,.8,w.age);
     double matx=abs(w.materialX+scale*(8*jitter+16*sin(.011*x+q*1.6-5*w.age)));
     auto b=bands(matx);
     double v=q+(w.age-.48)*.23*(1-q)*fade(1.35,.9,q);
     v=mix(v,.60+.56*v,fade(.59,.81,w.age));
     v+=.017*rip*churn;
     double uv=b.lip+(b.foot-b.lip)*v+scale*(3+5*churn)*jitter;
     C roll=tex(matx,uv);
     double mask=fade(-.28,-.04,q)*fade(1.36,1.01,q)*w.weight;
     // Collapse into an aerated roller. Short lived turbulent patches get
     // carried forward along the face rather than sliding down a fixed ridge.
     double froth=noise(x*.065+sin(A*2),y*.09+cos(A*2)-w.age*8)+.53*noise(x*.19,y*.26-w.age*16);
     double spray=fade(.51,.76,w.age)*fade(.96,.74,w.age)*fade(-.3,.19,q)*fade(1.42,.83,q);
     roll=mix(roll,dark?C{83,216,255}:C{240,249,255},spray*fade(-.5,.9,froth)*.8);
     water=mix(water,roll,mask);
   }
   writepixel(x,y,mix(bg,water,blend*fade(12,33,y)));
 }
}
// Ballistic spray from the lip as it pitches over.
void spray(double t){
 mt19937 gen(1);
 auto rnd=[&](){return double(gen())/gen.max();};
 for(int i=0;i<3500;i++){
   double x=rnd()*777+14;
   auto b=bands(x);
   double delay=.19*x/900+.016*sin(x*.023)+.01*noise(.038*x,4);
   double p=.34+.36*rnd();
   double age=t+delay+.19-p;
   age-=floor(age);
   double dx=42*rnd()-8;
   double v=22*rnd()+7;
   double life=.048+.064*rnd();
   double size=.54+.53*rnd();
   if(age>life)continue;
   double u=age/life;
   double D=b.edge-8;
   double h=fade(-.02,.52,p)*fade(.92,.56,p);
   double base=b.foot+D*(.58*(p-.48)+.10*sq(p-.48));
   double top=8+(base-8)*(1-(b.foot-b.lip)/D*(.43+.82*h))/(1+.074*(.72-.93*fade(.33,.79,p)));
   double y=top+D/400*(9-v*3.4*u+(v*3.4+22)*u*u);
   x+=dx*u*D/400;
   if(y<34||y>=388) continue;
   double bright=.67*sin(u*tau/2)*fade(810,650,x);
   for(int j=int(x)-1;j<=int(x)+1;j++)for(int k=int(y)-1;k<=int(y)+1;k++){
     auto pix=out[k+B][j];
     C col{double(pix[0]),double(pix[1]),double(pix[2])};
     writepixel(j,k,mix(col,dark?C{116,236,255}:C{255,255,255},bright*exp(-(sq(j-x)+sq(k-y))/sq(size))));
   }
 }
}
void stars(double t) {
 if(!dark)return;
 mt19937 gen(339);
 for(int i=0;i<94;i++){
   int x=5+gen()%1190,y=-282+gen()%197;
   double a=.5+.5*sin(tau*(t*(1+i%3)+i*.382));
   double power=a*a;
   for(int dx=-3;dx<=3;dx++)for(int dy=-3;dy<=3;dy++){
     double s=power*exp(-(dx*dx+dy*dy)/(i%4==0?4.:1.65));
     writepixel(x+dx,y+dy,col(x+dx,y+dy)+C{181,205,225}*s);
   }
 }
}
int main(int argc,char**argv){
 if(argc!=2)return 2;
 dark=atoi(argv[1]);
 constexpr int n=132;
 mt19937 rng(13);for(auto& row:table)for(auto&v:row)v=uniform_real_distribution<>(-1,1)(rng);
 if(fread(input,1,sizeof(input),stdin)!=sizeof(input))return 1;
 memcpy(out,input,sizeof(input));
 for(int frame=0;frame<n;frame++){
  #pragma omp parallel for schedule(dynamic,8)
  for(int x=0;x<W;x++)slice(x,double(frame)/n);
  stars(double(frame)/n);
  spray(double(frame)/n);
  if(fwrite(out,1,sizeof(out),stdout)!=sizeof(out))return 1;
 }
}
