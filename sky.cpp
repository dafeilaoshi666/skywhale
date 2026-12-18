// Offline cloud volume. A full dome is baked once. Sky and neighbouring
// mist banks are projected in camera and world space respectively.
#include <cmath>
#include <algorithm>
#include <thread>
#include <random>
#include <vector>
#include <atomic>
#include <cstdio>
using namespace std;
using F=float;
struct Vec{
 F x,y,z;
 Vec operator*(F a)const{return {x*a,y*a,z*a};}
 Vec operator+(Vec a)const{return {x+a.x,y+a.y,z+a.z};}
 Vec operator-(Vec a)const{return {x-a.x,y-a.y,z-a.z};}
 F dot(Vec a){return x*a.x+y*a.y+z*a.z;}
};
F clamp1(F a){return max(0.f,min(1.f,a));}
F mix(F a,F b,F t){return a+(b-a)*t;}
Vec mix(Vec a,Vec b,F t){return a+(b-a)*t;}
F smooth(F a,F b,F x){F t=clamp1((x-a)/(b-a));return t*t*(3-2*t);}
F grid[128][128][128];
F noise(Vec p){
 int i=floorf(p.x),j=floorf(p.y),k=floorf(p.z);
 F x=p.x-i,y=p.y-j,z=p.z-k;
 x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);
 int a=i&127,b=(i+1)&127;
 auto col=[&](int r,int s){auto q=grid[s&127][r&127];return mix(q[a],q[b],x);};
 return mix(mix(col(j,k),col(j+1,k),y),mix(col(j,k+1),col(j+1,k+1),y),z);
}
F density(Vec p,int count){
 F h=p.y;
 F layer= max(1-abs(h+7.8f)*.128f, (.615f-abs(h-10.8f)*.192f));
 if(h>0)layer*=smooth(8,40,abs(p.z)+abs(p.x));
 Vec q=p*.189f;
 F v=0,amp=.54;
 for(int i=0;i<count;i++){
  v+=amp*(noise(q)-.483f);
  q=Vec{q.z+43,q.x,q.y+33}*2.115f; amp*=.514f;
 }
 return clamp1((layer+v*1.58f-.408f)*2.95f);
}
const F sy=.084f,az=.422f;
Vec L{sin(az)*cos(sy),sin(sy),-cos(az)*cos(sy)};
Vec atmosphere(Vec d){
 F y=d.y;
 F angle=sqrtf(max(.0f,2-2*d.dot(L)));
 Vec c=mix({.99,.711,.444},{.16,.46,.676},smooth(-.02,.306f,y));
 c=mix(c,{.041,.168,.376},smooth(.07,.80,y));
 c=mix(c,{.94,.48,.24},expf(-angle*1.5)*.31);
 c=c+Vec{1,.531,.156}*(.73*expf(-angle*4)+1.13*expf(-angle*17));
 c=c+Vec{1,1,.91}*(.98*(1-smooth(.049,.051,angle)));
 return c;
}
Vec render(Vec d,F jitter){
 Vec bg=atmosphere(d);
 F phase=powf(max(.0f,d.dot(L)),8);
 F t= (d.y<0?1.24f:5.3f)+.15*jitter;
 F trans=1;
 Vec total{0,0,0};
 for(int i=0;i<195 && trans>.006f && t<91.f;i++){
   Vec p=d*t;
   if(p.y>13.1f||p.y< -15.6f)break;
   F step=.094f+.011f*t;
   F a=density(p,6);
   if(a<.003f){t+=step*1.92;continue;}
   F optical=0;
   for(F r:{.16f,.44f,.99f,2.15f,4.4f})optical+=density(p+L*r,4)*(.3f+.41f*r);
   F sun=expf(-1.35f*optical);
   F vertical=clamp1((p.y+9)*.115);
   F scatter=expf(-.58f*optical);
   Vec intensity=mix({.042,.119,.296},{.511,.59,.812},clamp1(.225*vertical+.45*scatter+.23*(1-a)+.108));
   intensity=intensity+Vec{1,.589,.246}*(sun*(.47f+.42f*phase)+scatter*.25f);
   intensity=mix(intensity,Vec{.992,.679,.502},.72f*(1-expf(-.028f*t)));
   intensity=intensity+Vec{1,.24,.028}*(phase*.91*(1-expf(-.028f*t)));
   F opacity=1-expf(-step*a*1.76f);
   total=total+intensity*(trans*opacity);trans*=1-opacity;
   t+=step;
 }
 return total+bg*trans;
}
int main(int argc,char**argv){
 int w=argc>1?atoi(argv[1]):3072,h=w/2;
 mt19937 rng(27);uniform_real_distribution<F> R(0,1);
 for(auto& row:grid)for(auto& line:row)for(auto& n:line)n=R(rng);
 vector<unsigned char> data(w*h*3);atomic<int> next{0};
 auto tile=[&]{
  int y;
  while((y=next.fetch_add(1))<h){
   mt19937 gen(12000+y);uniform_real_distribution<F> J(0,1);
   for(int x=0;x<w;x++){
    F a=((x+.5f)/w-.5f)*6.2831853f,b=(.5f-(y+.5f)/h)*3.14159265f;
    Vec ray{sin(a)*cos(b),sin(b),-cos(a)*cos(b)};
    Vec c=render(ray,J(gen));
    F dark=(1.-smooth(-.42,.81,ray.dot(L)))*.77;
    c=mix(c,Vec{c.x*.32f,c.y*.57f,c.z*.86f},dark);
    c=mix(c,Vec{c.x*.431f,c.y*.634f,c.z*.89f},smooth(.31,1.1,-b)*.81f);
    c=c+Vec{1.0,.96,.85}*(1.-smooth(.046,.048,sqrtf(max(.0f,2-2*ray.dot(L)))));
    int idx=(y*w+x)*3;
    for(F v:{c.x,c.y,c.z})data[idx++]=int(255*clamp1(v+(J(gen)-.5f)*.005f));
   }
  }
 };
 vector<thread> threads;for(unsigned int j=0;j<min(10u,max(2u,thread::hardware_concurrency()));j++)threads.emplace_back(tile);
 for(auto &t:threads)t.join();
 printf("P6\n%d %d\n255\n",w,h);fwrite(data.data(),1,data.size(),stdout);
}
