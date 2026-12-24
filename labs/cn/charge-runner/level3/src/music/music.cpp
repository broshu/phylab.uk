// 《风暴之眼》配乐合成：128 BPM，344 拍，全部由波形合成
#include <cstdio>
#include <cmath>
#include <vector>
#include <cstdint>
#include <cstdlib>
#include <algorithm>
#include <string>
using namespace std;
const double SR=48000, SPB=60./128, PI=M_PI; const int NB=344; const size_t N=size_t((NB*SPB+6)*SR);
enum{DRY,DUCK,RS,RL,DL,NBUS}; vector<float> L[NBUS],R[NBUS];
static uint32_t sd=1234567; inline double rn(){sd^=sd<<13;sd^=sd>>17;sd^=sd<<5;return sd/4294967296.0;} inline double nz(){return rn()*2-1;}
inline double hz(double m){return 440*pow(2,(m-69)/12);} inline size_t at(double b){return size_t(max(0.,b)*SPB*SR);}
struct Out{int bus=DUCK;double rs=0,rl=0,dl=0;};
inline void put(size_t i,double l,double r,const Out&o){if(i>=N)return;L[o.bus][i]+=l;R[o.bus][i]+=r;if(o.rs){L[RS][i]+=l*o.rs;R[RS][i]+=r*o.rs;}if(o.rl){L[RL][i]+=l*o.rl;R[RL][i]+=r*o.rl;}if(o.dl){L[DL][i]+=l*o.dl;R[DL][i]+=r*o.dl;}}
inline double blep(double t,double d){if(t<d){t/=d;return t+t-t*t-1;}if(t>1-d){t=(t-1)/d;return t*t+t+t+1;}return 0;}
struct SVF{double a=0,b=0,g=.1,k=1,a1=1,a2=0,a3=0;void set(double f,double q){f=min(f,SR*.45);g=tan(PI*f/SR);k=1/q;a1=1/(1+g*(g+k));a2=g*a1;a3=g*a2;}
  double lp,bp,hp;void run(double v){double v3=v-b,v1=a1*a+a2*v3,v2=b+a2*a+a3*v3;a=2*v1-a;b=2*v2-b;lp=v2;bp=v1;hp=v-k*v1-v2;}};
struct Env{double A=.005,D=.2,S=.7,Rl=.15;double at(double t,double len)const{double e;if(t<A)e=t/A;else e=S+(1-S)*exp(-(t-A)/D);if(t>len)e*=exp(-(t-len)/(Rl*.35));return e;}};
// —— 合成乐器 ——
struct SS{int n=7;double det=.14,spread=.85,cA=2500,cB=2500,ce=0,ct=.15,Q=.75;Env e;double vib=0,vibD=.4,sub=0,drive=0,sq=0,glide=0,from=0,hp=0;};
void saw(double b,double len,double m,double v,const SS&p,const Out&o){
  size_t s=at(b);double T=len*SPB,tot=T+p.e.Rl*2.2;size_t n=tot*SR;vector<double>ph(p.n),dt(p.n),gl(p.n),gr(p.n);
  for(int i=0;i<p.n;i++){double u=p.n>1?2.*i/(p.n-1)-1:0;ph[i]=rn();dt[i]=pow(2,u*p.det/12*(1+.1*nz()));double pan=u*p.spread*(i%2?1:-1);gl[i]=sqrt(.5*(1-pan));gr[i]=sqrt(.5*(1+pan));}
  SVF fl,fr,hl,hr;double sph=rn(),f0=hz(m),fg=p.from?hz(p.from):f0;double nrm=v/sqrt((double)p.n);if(p.hp){hl.set(p.hp,.7);hr.set(p.hp,.7);}
  for(size_t i=0;i<n;i++){double t=i/SR;if(i%16==0){double c=p.cA+(p.cB-p.cA)*min(1.,t/T)+p.ce*exp(-t/p.ct);c=max(60.,c);fl.set(c,p.Q);fr.set(c,p.Q);}
    double f=p.glide&&p.from?fg*pow(f0/fg,min(1.,t/p.glide)):f0;if(p.vib)f*=1+p.vib*.01*sin(2*PI*5.6*t)*min(1.,max(0.,(t-p.vibD*.3)/p.vibD));
    double l=0,r=0;for(int k=0;k<p.n;k++){double d=f*dt[k]/SR;ph[k]+=d;if(ph[k]>=1)ph[k]-=1;double x=2*ph[k]-1-blep(ph[k],d);if(p.sq){double q=ph[k]+.5;if(q>=1)q-=1;x=x*(1-p.sq)+p.sq*(x-(2*q-1-blep(q,d)));}l+=x*gl[k];r+=x*gr[k];}
    fl.run(l);fr.run(r);l=fl.lp;r=fr.lp;if(p.sub){sph+=f*.5/SR;if(sph>=1)sph-=1;double x=sin(2*PI*sph)*p.sub*1.6;l+=x;r+=x;}
    if(p.drive){l=tanh(l*p.drive)/pow(p.drive,.6);r=tanh(r*p.drive)/pow(p.drive,.6);}if(p.hp){hl.run(l);hr.run(r);l=hl.hp;r=hr.hp;}
    double e=p.e.at(t,T)*nrm;put(s+i,l*e,r*e,o);}
}
void piano(double b,double len,double m,double v,const Out&o){
  size_t s=at(b);double f0=hz(m),T=len*SPB;size_t n=min(5.5,T+1.2)*SR;double pan=(m-66)/60,gl=sqrt(.5*(1-pan)),gr=sqrt(.5*(1+pan));SVF h;h.set(1800+v*2500,.7);
  double ph[12]={},am[12],ta[12],fr[12];int K=0;for(int k=1;k<=11;k++){double f=k*f0*sqrt(1+.0004*k*k);if(f>9000)break;fr[K]=f;am[K]=pow(k,-1.25-(1-v)*.7)*(k==1?1:.9);ta[K]=2.6/(1+.3*k)*pow(220/f0,.45);ph[K]=rn();K++;}
  for(size_t i=0;i<n;i++){double t=i/SR,x=0;for(int k=0;k<K;k++){ph[k]+=fr[k]/SR;x+=am[k]*sin(2*PI*ph[k])*exp(-t/ta[k]);}h.run(nz());x+=h.lp*.25*exp(-t/.008);
    double e=min(1.,t/.003)*(t>T?exp(-(t-T)/.28):1)*v*.42;double w=sin(2*PI*.7*t)*.08;put(s+i,x*e*(gl+w),x*e*(gr-w),o);}
}
void bell(double b,double m,double v,double dec,const Out&o,double ratio=3.5,double idx=2.2,double pan=0){
  size_t s=at(b);size_t n=dec*4*SR;double f=hz(m),p1=0,p2=0,gl=sqrt(.5*(1-pan)),gr=sqrt(.5*(1+pan));
  for(size_t i=0;i<n;i++){double t=i/SR;p2+=f*ratio/SR;p1+=f/SR;double x=sin(2*PI*p1+idx*exp(-t/(dec*.35))*sin(2*PI*p2))+.35*sin(4*PI*p1)*exp(-t/(dec*.5));x*=exp(-t/dec)*min(1.,t/.002)*v*.3;put(s+i,x*gl,x*gr,o);}
}
void choir(double b,double len,double m,double v,const Out&o,double bright=1,double A=.5){
  size_t s=at(b);double T=len*SPB;size_t n=(T+1.6)*SR;const int K=7;double ph[K],d[K],lf[K];for(int i=0;i<K;i++){ph[i]=rn();d[i]=pow(2,nz()*.14/12);lf[i]=rn()*6;}
  SVF fl[4],fr[4];double F1[4]={420,780,2500,3300},F2[4]={720,1180,2650,3400},ga[4]={1,.62,.26*bright,.14*bright};double f=hz(m);
  for(size_t i=0;i<n;i++){double t=i/SR;if(i%32==0){double u=.5-.5*cos(min(1.,t/(T*.7))*PI);for(int k=0;k<4;k++){double c=F1[k]+(F2[k]-F1[k])*u;c*=m>72?1.12:1;fl[k].set(c,k<2?5:8);fr[k].set(c*1.012,k<2?5:8);}}
    double l=0,r=0;for(int k=0;k<K;k++){double q=f*d[k]*(1+.0055*sin(2*PI*(4.7+.25*k)*t+lf[k])*min(1.,t/.8))/SR;ph[k]+=q;if(ph[k]>=1)ph[k]-=1;double x=2*ph[k]-1-blep(ph[k],q);double pn=(k-3)/3.5;l+=x*(1-pn)*.5;r+=x*(1+pn)*.5;}
    double br=nz()*.10;l+=br;r+=br;double ol=0,or_=0;for(int k=0;k<4;k++){fl[k].run(l);fr[k].run(r);ol+=fl[k].bp*ga[k]*fl[k].k;or_+=fr[k].bp*ga[k]*fr[k].k;}
    double e=min(1.,t/A);e=e*e*(3-2*e);if(t>T)e*=exp(-(t-T)/.45);e*=v*.62;put(s+i,ol*e,or_*e,o);}
}
// —— 鼓和音效 ——
vector<pair<double,double>>kicks;
void kick(double b,double v,double tone=1,bool side=true){if(side)kicks.push_back({b,v});size_t s=at(b);double p=0;Out o{DRY,.03,0,0};for(size_t i=0;i<SR*.5;i++){double t=i/SR,f=46*tone+130*exp(-t/.028)+900*exp(-t/.0035);p+=f/SR;double x=sin(2*PI*p)*exp(-t/.17)*min(1.,t/.0008);x=tanh(x*2.1)*.72+nz()*exp(-t/.0022)*.22;put(s+i,x*v,x*v,o);}}
void snare(double b,double v,double big=0){size_t s=at(b);Out o{DRY,.22+.2*big,.10+.42*big,0};SVF h,q;h.set(1500,.7);q.set(5200,.9);double p=0,p2=0;for(size_t i=0;i<SR*(.45+big*.3);i++){double t=i/SR;p+=(178+90*exp(-t/.012))/SR;p2+=(330+60*exp(-t/.01))/SR;double n=nz();h.run(n);q.run(n);double x=(sin(2*PI*p)*.75*exp(-t/.09)+sin(2*PI*p2)*.32*exp(-t/.05)+(h.hp*.42+q.bp*.5)*exp(-t/(.085+big*.05)));for(int k=0;k<3;k++){double u=t-k*.011;if(u>0)x+=h.hp*.12*exp(-u/.008);}x=tanh(x*1.7)*.62*v;put(s+i,x*(1+.04*n),x*(1-.04*n),o);}}
void clap(double b,double v){size_t s=at(b);Out o{DRY,.35,.12,0};SVF q,q2;q.set(1500,1.6);q2.set(1650,1.6);for(size_t i=0;i<SR*.35;i++){double t=i/SR,e=0;for(int k=0;k<4;k++){double u=t-k*.0105;if(u>0)e+=exp(-u/(k==3?.085:.006))*(k==3?.8:.6);}q.run(nz());q2.run(nz());put(s+i,q.bp*e*v*.8,q2.bp*e*v*.8,o);}}
void hat(double b,double v,double d=.028,double pan=.15){size_t s=at(b);Out o{DRY,.05,0,0};SVF h;h.set(7800,.8);double ph[5]={},fr[5]={3170,4230,5410,6920,8310};for(size_t i=0;i<SR*d*7;i++){double t=i/SR,m=0;for(int k=0;k<5;k++){ph[k]+=fr[k]/SR;m+=fmod(ph[k],1.)<.5?1:-1;}h.run(nz()*.75+m*.13);double x=h.hp*exp(-t/d)*v*.32;put(s+i,x*(1-pan),x*(1+pan),o);}}
void crash(double b,double v,double d=1.5){size_t s=at(b);Out o{DRY,.1,.3,0};SVF h,h2;h.set(3300,.7);h2.set(3500,.7);double ph[7]={},fr[7]={2110,2873,3451,4217,5333,6011,7919};for(size_t i=0;i<SR*d*4;i++){double t=i/SR,m=0;for(int k=0;k<7;k++){ph[k]+=fr[k]*(1+.002*sin(t*9+k))/SR;m+=sin(2*PI*ph[k]);}double e=(exp(-t/d)*.8+exp(-t/.05)*.5)*v*.27;h.run(nz()+m*.09);h2.run(nz()+m*.09);put(s+i,h.hp*e,h2.hp*e,o);}}
void revcrash(double b1,double beats,double v){size_t s=at(b1-beats);double T=beats*SPB;Out o{DRY,.1,.25,0};SVF h,h2;for(size_t i=0;i<T*SR;i++){double t=i/SR/T;if(i%32==0){h.set(900+5000*t,.7);h2.set(950+5000*t,.7);}double e=pow(t,3.2)*v*.3;h.run(nz());h2.run(nz());put(s+i,h.hp*e,h2.hp*e,o);}}
void taiko(double b,double v,double tone=1,double pan=0){size_t s=at(b);Out o{DRY,.12,.34,0};SVF q;q.set(700*tone,.8);double p=0;double gl=1-pan*.5,gr=1+pan*.5;for(size_t i=0;i<SR*1.1;i++){double t=i/SR;p+=(58*tone+62*tone*exp(-t/.045))/SR;q.run(nz());double x=sin(2*PI*p)*exp(-t/.30)+q.lp*1.1*exp(-t/.035)+sin(2*PI*p*1.62)*.3*exp(-t/.09);x=tanh(x*1.5)*.62*v;put(s+i,x*gl,x*gr,o);}}
void boom(double b,double v,double f0=38){size_t s=at(b);Out o{DRY,0,.42,0};SVF q;q.set(320,.7);double p=0;for(size_t i=0;i<SR*3.2;i++){double t=i/SR;p+=(f0+58*exp(-t/.12))/SR;q.run(nz());double x=sin(2*PI*p)*exp(-t/.95)+q.lp*1.6*exp(-t/.22);x=tanh(x*1.6)*.66*v;put(s+i,x,x,o);}}
void braam(double b,double len,double m,double v){SS p;p.n=9;p.det=.24;p.cA=340;p.cB=180;p.ce=2600;p.ct=.42;p.Q=1.1;p.e={.03,1.2,.75,.8};p.drive=2.6;p.spread=.7;Out o{DRY,.1,.45,0};saw(b,len,m,v*.62,p,o);saw(b,len,m+12,v*.42,p,o);saw(b,len,m+19,v*.2,p,o);saw(b,len,m-12,v*.45,p,o);}
void riser(double b0,double b1,double v,double f0=300,double f1=9000,double tone=0){size_t s=at(b0);double T=(b1-b0)*SPB;Out o{DRY,.1,.3,0};SVF q,q2;double ph=0;for(size_t i=0;i<T*SR;i++){double t=i/SR/T;if(i%32==0){double f=f0*pow(f1/f0,t);q.set(f,1.6);q2.set(f*1.05,1.6);}q.run(nz());q2.run(nz());double e=pow(t,1.7)*v*.4;double x=0;if(tone){double f=tone*pow(2,t*2);ph+=f/SR;if(ph>=1)ph-=1;x=(2*ph-1-blep(ph,f/SR))*.22*t;}put(s+i,(q.bp+x)*e,(q2.bp+x)*e,o);}}
void fall(double b0,double beats,double v){size_t s=at(b0);double T=beats*SPB;Out o{DRY,.1,.4,0};SVF q,q2;double p=0;for(size_t i=0;i<T*SR;i++){double t=i/SR/T;if(i%32==0){double f=7000*pow(.02,t);q.set(f,1.3);q2.set(f*1.06,1.3);}q.run(nz());q2.run(nz());p+=420*pow(.08,t)/SR;double e=(1-t)*v*.4,x=sin(2*PI*p)*.4;put(s+i,(q.bp+x)*e,(q2.bp+x)*e,o);}}
void thunder(double b,double v){size_t s=at(b);Out o{DRY,.1,.55,0};SVF q,h;double br=0,e2=1;for(size_t i=0;i<SR*4.5;i++){double t=i/SR;if(i%32==0){q.set(180+3800*exp(-t/.16)+500*exp(-t/.9),.7);if(rn()<.012)e2=.5+rn()*1.2;}br=br*.985+nz()*.35;q.run(br+nz()*.6);h.run(nz());double x=q.lp*(exp(-t/.13)*1.5+exp(-t/1.25)*.8*e2);x=tanh(x*1.4)*.7*v;put(s+i,x*(1+.25*sin(t*3)),x*(1-.25*sin(t*3)),o);}}
void wind(double b0,double b1,double v){size_t s=at(b0),n=(b1-b0)*SPB*SR;SVF q,q2;Out o{DRY,0,.2,0};for(size_t i=0;i<n;i++){double t=i/SR;if(i%64==0){q.set(420+260*sin(t*.37)+160*sin(t*.91+1),1.3);q2.set(520+260*sin(t*.31+2)+160*sin(t*.77),1.3);}q.run(nz());q2.run(nz());double e=v*.15*min(1.,t/2.)*min(1.,(n-i)/SR/2.)*(.7+.3*sin(t*.23));put(s+i,q.bp*e,q2.bp*e,o);}}
void whale(double b,double len,double f0,double f1,double f2,double v,double pan){size_t s=at(b);double T=len*SPB,p=0;size_t n=T*SR;Out o{DRY,0,.95,.25};double gl=sqrt(.5*(1-pan)),gr=sqrt(.5*(1+pan));for(size_t i=0;i<n;i++){double t=i/SR/T,f=t<.45?f0*pow(f1/f0,pow(t/.45,1.4)):f1*pow(f2/f1,(t-.45)/.55);f*=1+.012*sin(2*PI*4.3*i/SR)*t;p+=f/SR;double e=pow(sin(PI*pow(t,.75)),1.5)*v*.22;double x=sin(2*PI*p)+.38*sin(4*PI*p+.4)+.16*sin(6*PI*p)+.05*sin(10*PI*p);put(s+i,x*e*gl,x*e*gr,o);}}
void sub(double b,double len,double m,double v){size_t s=at(b);double T=len*SPB,p=0;Out o{DUCK};for(size_t i=0;i<(T+.08)*SR;i++){double t=i/SR;p+=hz(m)/SR;double e=min(1.,t/.012)*(t>T?exp(-(t-T)/.02):1)*v*.5;double x=sin(2*PI*p);x=tanh(x*1.3)*e;put(s+i,x,x,o);}}
// —— 和弦 ——  根音(低音) + 和弦音
struct Ch{int root;vector<int> n;};
Ch ch(const string&s,int tr=0){static const char*nm="C D EF G A B";Ch c;int i=1,r=0;for(int k=0;k<12;k++)if(nm[k]==s[0])r=k;if(s[i]=='#'){r++;i++;}else if(s[i]=='b'){r--;i++;}string q=s.substr(i),bs;auto sl=q.find('/');if(sl!=string::npos){bs=q.substr(sl+1);q=q.substr(0,sl);}
  vector<int>iv={0,4,7};if(q=="m")iv={0,3,7};else if(q=="m7")iv={0,3,7,10};else if(q=="M7")iv={0,4,7,11};else if(q=="m9")iv={0,3,7,14};else if(q=="add9")iv={0,4,7,14};else if(q=="sus")iv={0,5,7};int root=r;if(!bs.empty()){for(int k=0;k<12;k++)if(nm[k]==bs[0])root=k;if(bs.size()>1)root+=bs[1]=='#'?1:-1;}
  c.root=36+((root+tr+12)%12);if(c.root>43)c.root-=12;for(int v:iv){int m=60+((r+tr+12)%12)+v;while(m>71)m-=12;c.n.push_back(m);}sort(c.n.begin(),c.n.end());return c;}
struct Nt{double m,l;};
int main(){
  for(int i=0;i<NBUS;i++){L[i].assign(N,0);R[i].assign(N,0);}
  const char*CH[86]={"Fadd9","Bb/F","Dm9","Csus","F","C/E","Dm","Bb","F","C/E","Bb","C","F","C","Dm","Bb","F","C","Bb","C", "Dm","Dm","Bb","A",
   "Dm","Dm","Bb","C","Dm","Dm","Gm","A","Dm","F","Bb","C","Dm","F","Gm","A", "BbM7","C","Am7","Dm9","BbM7","C","Fadd9","F/A","Bb","C","Dm","F/A","Bb","C","Gm","A",
   "Dm","Bb","F","C","Dm","Bb","F","C","Gm","A", "Dm","Bb","F","C","Dm","Bb","F","C","Gm","A", "Bb","Csus", "F","C/E","Dm","Bb","F/A","Bb","C","Fadd9"};
  vector<Ch>C;for(int i=0;i<86;i++)C.push_back(ch(CH[i],i>=66?2:0));
  auto mel=[&](double b,const vector<Nt>&v,auto f){double t=b;double prev=0;for(auto&n:v){if(n.m>0)f(t,n.l,n.m,prev);prev=n.m;t+=n.l;}};
  vector<Nt> TA={{72,1.5},{74,.5},{77,1},{81,1},{79,2.5},{76,.5},{77,.5},{79,.5},{81,1.5},{79,.5},{77,1},{74,1},{77,2},{74,1},{72,1},{72,1.5},{74,.5},{77,1},{81,1},{84,2.5},{82,.5},{81,.5},{79,.5},{77,1.5},{79,.5},{81,1},{77,1},{79,3},{0,1}};
  vector<Nt> TD={{81,1.5},{79,.5},{77,1},{81,1},{86,2},{84,1},{82,1},{81,1.5},{79,.5},{77,1},{72,1},{79,3},{76,.5},{77,.5},{81,1.5},{79,.5},{77,1},{81,1},{86,1.5},{88,.5},{89,1},{86,1},{84,2},{81,1},{77,1},{79,1},{81,1},{79,1},{76,1},{82,2},{81,1},{79,1},{81,3},{85,1}};
  vector<Nt> TG={{74,1.5},{76,.5},{79,1},{83,1},{81,2.5},{78,.5},{79,.5},{81,.5},{83,1.5},{81,.5},{79,1},{76,1},{79,2},{76,1},{74,1},{74,1.5},{76,.5},{79,1},{83,1},{88,1.5},{86,.5},{84,1},{83,1},{81,2},{83,1},{81,1},{79,7}};
  // 铺底
  auto pad=[&](int b0,int b1,double v,double c0,double c1,int bus,double rl){for(int k=b0;k<b1;k++){double u=(k-b0)/double(max(1,b1-b0));SS p;p.n=5;p.det=.16;p.cA=c0+(c1-c0)*u;p.cB=c0+(c1-c0)*(u+1./(b1-b0));p.e={.35,1,.9,.7};p.hp=160;for(int m:C[k].n)saw(k*4,4,m,v*.32,p,{bus,0,rl,0});saw(k*4,4,C[k].n[0]+12,v*.18,p,{bus,0,rl,0});}};
  auto strs=[&](int b0,int b1,double v,double cut,double rl){for(int k=b0;k<b1;k++){SS p;p.n=6;p.det=.11;p.cA=cut;p.cB=cut*1.2;p.vib=.35;p.e={.12,1,.92,.35};p.hp=200;int i=0;for(int m:C[k].n)saw(k*4,4,m+(i++==0?12:0),v*.26,p,{DUCK,0,rl,0});}};
  auto arp=[&](int b0,int b1,double st,double v,int oct,double c,double dec){static const int pt[16]={0,1,2,3,2,1,4,2,0,2,3,4,3,2,1,2};for(int k=b0;k<b1;k++){auto n=C[k].n;vector<int>s=n;for(int m:n)s.push_back(m+12);int j=0;for(double t=0;t<4;t+=st,j++){int m=s[pt[j%16]%s.size()]+oct;SS p;p.n=3;p.det=.07;p.cA=c*.35;p.cB=c*.35;p.ce=c;p.ct=dec*.6;p.Q=1.4;p.e={.002,dec,.0,.08};p.spread=.6;saw(k*4+t,st*.8,m,v*(j%4==0?.42:.3)*(.9+.2*rn()),p,{DUCK,.05,.14,.32});}}};
  auto bassP=[&](int b0,int b1,const vector<pair<double,double>>&pt,double v,double c,double dr){for(int k=b0;k<b1;k++)for(auto&q:pt){SS p;p.n=3;p.det=.09;p.spread=.35;p.cA=c*.4;p.cB=c*.3;p.ce=c;p.ct=.12;p.Q=1.1;p.e={.003,.25,.75,.05};p.drive=dr;p.sub=.55;p.sq=.3;saw(k*4+q.first,q.second*.9,C[k].root,v*.62,p,{DUCK,0,0,0});}};
  auto subs=[&](int b0,int b1,double v){for(int k=b0;k<b1;k++)sub(k*4,3.95,C[k].root,v);};
  auto lead=[&](double b,const vector<Nt>&t,double tr,double v,double c,int n,double det){mel(b,t,[&](double q,double l,double m,double pr){SS p;p.n=n;p.det=det;p.cA=c;p.cB=c*.8;p.ce=c*.6;p.ct=.2;p.vib=.55;p.vibD=.28;p.e={.012,.5,.82,.18};p.glide=.05;p.from=pr>0?pr+tr:0;p.hp=260;p.spread=.55;saw(q,l*.96,m+tr,v*.5,p,{DUCK,.06,.2,.26});});};
  auto stac=[&](int b0,int b1,double st,double v,int oct){static const int pt[8]={0,2,1,2,0,2,1,3};for(int k=b0;k<b1;k++){auto n=C[k].n;n.push_back(n[0]+12);int j=0;for(double t=0;t<4;t+=st,j++){SS p;p.n=5;p.det=.1;p.cA=2400;p.cB=1800;p.ce=2200;p.ct=.05;p.e={.004,.07,.18,.05};p.hp=170;saw(k*4+t,st*.55,n[pt[j%8]%n.size()]+oct,v*(j%4==0?.5:.34),p,{DUCK,.12,.12,0});}}};

  // 序：b0–16
  wind(0,30,1.1);pad(0,4,.9,500,2200,DRY,.5);subs(0,4,.35);{double m[]={77,81,84,86,84,81,79,77};for(int i=0;i<8;i++)piano(i*2+.0,2,m[i],.5,{DRY,.05,.5,.25});}for(int i=0;i<6;i++)bell(6+i*1.5,89+(i%3)*(-5),.22,1.4,{DRY,0,.6,.4},3.5,1.6,i%2?.5:-.5);riser(8,16,.55,250,7000);revcrash(16,4,.7);boom(0,.55);
  // 壹 A1：b16–48
  crash(16,.7);boom(16,.5);pad(4,12,.8,900,2200,DUCK,.3);arp(4,8,.5,.8,0,2600,.16);arp(8,12,.25,.62,12,3200,.12);subs(4,8,.5);bassP(8,12,{{0,1.5},{1.5,1},{2.5,.5},{3,1}},.55,900,1.3);
  for(int b=16;b<32;b+=2)kick(b,.62);for(int b=32;b<48;b++){kick(b,.72);hat(b+.5,.5);if(b%2)clap(b,.32);}for(double b=32;b<48;b+=.25)hat(b,.16+.1*rn(),.018,-.3);for(int i=0;i<16;i++)bell(16+i*2+.5,C[4+i/2].n[i%3]+24,.17,.9,{DRY,0,.5,.45},2,1.3,i%2?.6:-.6);
  mel(32,{{72,1.5},{74,.5},{77,2},{79,3},{0,1},{77,1.5},{74,.5},{72,2},{79,3},{0,1}},[&](double q,double l,double m,double){piano(q,l,m,.55,{DRY,.05,.35,.2});piano(q,l,m+12,.35,{DRY,.05,.35,.2});});riser(40,48,.6);for(double b=46;b<48;b+=.25)snare(b,.2+.25*(b-46)/2);
  // 壹 A2：b48–80 主题
  crash(48,.95);boom(48,.75);pad(12,20,.9,1800,3800,DUCK,.25);strs(12,20,.95,3000,.3);arp(12,20,.25,.6,12,4200,.12);bassP(12,20,{{.5,.5},{1.5,.5},{2.5,.5},{3.5,.5}},.85,1300,1.5);subs(12,20,.55);lead(48,TA,0,.95,4600,5,.10);mel(48,TA,[&](double q,double l,double m,double){bell(q,m+12,.2,.8,{DRY,0,.35,.3},2,1.2);});
  for(int b=48;b<80;b++){kick(b,.92);hat(b+.5,.6,.05);if(b%2)snare(b,.62),clap(b,.4);}for(double b=48;b<80;b+=.25)hat(b,.2+.12*rn(),.016,-.35);for(int b:{64,70}){boom(b,.9);crash(b,.8);}for(double b=78;b<80;b+=.25)taiko(b,.45+.3*(b-78)/2,1.3,sin(b*9)*.6);riser(72,80,.55);
  // 贰 过场：b80–96
  braam(80,3.5,38,.95);thunder(80,.9);braam(84,3.5,38,.8);braam(88,3,34,.75);braam(92,3,33,.8);wind(80,96,1.2);for(int b:{80,82,83,84,85,86})boom(b,.8);for(double b=80;b<88;b+=.5)taiko(b,(fmod(b,2)==0?.8:.42),1,sin(b*5)*.5);
  for(double b=88;b<95;b+=.25){double u=(b-88)/7;taiko(b,.3+.5*u,1+.4*u,sin(b*11)*.6);}stac(20,24,.25,.62,0);strs(20,24,.7,1900,.35);{SS p;p.n=7;p.cA=1200;p.cB=5200;p.e={.02,1,.9,.2};p.hp=250;for(int i=0;i<14;i++)saw(88+i*.5,.45,62+i+(i%2)*2,.26,p,{DUCK,.1,.3,.2});}riser(86,95.5,.75,300,10000,110);revcrash(96,3,.8);
  // 贰 B1、B2：b96–157
  vector<pair<double,double>>gal={{0,.5},{.5,.25},{.75,.25},{1,.5},{1.5,.25},{1.75,.25},{2,.5},{2.5,.25},{2.75,.25},{3,.5},{3.5,.25},{3.75,.25}};
  crash(96,1);boom(96,.9);bassP(24,39,gal,.92,1500,2.3);stac(24,32,.5,.95,0);stac(24,32,.25,.42,12);stac(32,39,.25,.72,0);strs(24,32,.62,2100,.3);strs(32,39,.85,3000,.3);subs(24,39,.4);
  for(double b=96;b<157;b++){kick(b,1);if(int(b)%2)snare(b,.88,.25);hat(b+.5,.62,.06);if(b>=128)taiko(b+.75,.35,1.4,.4);}for(double b=96;b<157;b+=.25)hat(b,.22+.14*rn(),.015,-.3);for(int b=96;b<157;b+=8)braam(b,2.2,C[b/4].root+2-2,.42);
  mel(112,{{69,2},{74,2},{77,3},{76,1},{74,2},{70,2},{69,3},{73,1}},[&](double q,double l,double m,double pr){SS p;p.n=6;p.det=.12;p.cA=2600;p.cB=3000;p.vib=.4;p.e={.06,.8,.9,.25};p.hp=220;saw(q,l,m,.5,p,{DUCK,.05,.35,.15});saw(q,l,m+12,.3,p,{DUCK,.05,.35,.15});});
  crash(128,1);boom(128,.8);lead(128,{{74,1},{77,1},{81,2},{84,1.5},{81,.5},{77,2},{82,1},{81,1},{77,2},{79,2},{76,2},{74,1},{77,1},{81,2},{86,1.5},{84,.5},{81,2},{82,1.5},{81,.5},{79,2},{81,1}},0,.8,3800,7,.14);for(int b:{120,124,126,144,148,152,154})crash(b,.4,.7);for(double b=126;b<128;b+=.25)snare(b,.35+.3*(b-126)/2);for(double b=155;b<157;b+=.25)snare(b,.4+.4*(b-155)/2,.3);
  thunder(157,1.25);boom(157,1.1,32);crash(157,.9,2.2);fall(157,3.4,.85);
  // 叁 C1：b160–192 巨鲸
  wind(158,216,.9);pad(40,48,.85,700,1700,DRY,.55);subs(40,48,.42);for(int k=40;k<48;k++){choir(k*4,4.1,C[k].n[1]+0,.30,{DRY,0,.6,0},.8,.7);choir(k*4,4.1,C[k].n[2]+0,.26,{DRY,0,.6,0},.8,.7);choir(k*4,4.1,C[k].n[0]-12,.30,{DRY,0,.5,0},.6,.7);}
  mel(164,{{0,0},{72,1.5},{74,.5},{77,2},{81,2},{79,2},{77,1.5},{76,.5},{72,4},{0,2},{74,1.5},{76,.5},{77,2},{84,3},{81,1},{79,2},{77,4}},[&](double q,double l,double m,double){piano(q,l+1,m,.62,{DRY,.05,.55,.25});piano(q,l+1,m-12,.3,{DRY,.05,.5,.1});});for(int k=41;k<48;k++)for(int j=0;j<4;j++)piano(k*4+j+.5,1.5,C[k].n[j%C[k].n.size()]-12+(j==3?12:0),.32,{DRY,.03,.45,.2});
  whale(161,7,170,330,210,.8,-.5);whale(170,6,260,190,420,.62,.45);whale(179,8,150,360,240,.8,-.2);whale(190,6,300,470,260,.55,.5);whale(201,7,180,390,300,.7,-.45);whale(211,7,220,520,330,.65,.3);
  // 叁 C2：b192–224
  strs(48,56,1.0,2300,.45);pad(48,56,.95,1300,4200,DRY,.4);subs(48,56,.5);arp(48,56,.5,.62,12,2600,.2);arp(52,56,.25,.5,12,3800,.12);for(int k=48;k<56;k++){choir(k*4,4.1,C[k].n[1]+12,.26,{DRY,0,.55,0},1,.5);choir(k*4,4.1,C[k].n[0],.32,{DRY,0,.5,0},.9,.5);}
  mel(192,{{77,2},{74,2},{79,2},{76,2},{81,3},{79,1},{84,4},{82,3},{81,1},{79,2},{84,2},{86,4},{85,3},{0,1}},[&](double q,double l,double m,double){SS p;p.n=6;p.det=.12;p.cA=3000;p.cB=3600;p.vib=.45;p.e={.1,1,.95,.35};p.hp=250;saw(q,l,m,.46,p,{DUCK,.05,.45,.15});saw(q,l,m-12,.34,p,{DUCK,.05,.45,0});});
  for(int b=200;b<216;b++){kick(b,.35+.3*(b-200)/16);if(b%4==3)taiko(b+.5,.4,1.2,.4);}for(int b=216;b<223;b++)kick(b,.75);for(double b=208;b<223;b+=(b<216?.5:.25))snare(b,.12+.55*pow((b-208)/15,1.6));riser(200,223,.85,200,11000,73.4);revcrash(223,6,1);
  // 肆 D1：b224–264
  auto drop=[&](int k0,int k1,double tr,int lv){double b0=k0*4,b1=k1*4;
    for(int k=k0;k<k1;k++){for(double t:{0.,.75,1.5,2.,2.75,3.5}){SS p;p.n=7;p.det=.2;p.cA=3400+lv*900;p.cB=3000;p.ce=2600;p.ct=.12;p.e={.004,.3,.72,.09};p.hp=180;for(int m:C[k].n)saw(k*4+t,(t==1.5||t==3.5?.48:.7),m,.30,p,{DUCK,.1,.12,0});saw(k*4+t,.6,C[k].n[0]+12,.22,p,{DUCK,.1,.14,0});}}
    bassP(k0,k1,{{0,.75},{.75,.75},{1.5,.5},{2,.75},{2.75,.75},{3.5,.5}},1.0,1900,2.6);subs(k0,k1,.62);arp(k0,k1,.25,.52+lv*.1,12,5200,.1);strs(k0,k1,.7,3600,.25);
    for(int k=k0;k<k1;k++){choir(k*4,4,C[k].n[1]+12,.30,{DUCK,0,.4,0},1.2,.12);choir(k*4,4,C[k].n[0]+0,.34,{DUCK,0,.4,0},1.1,.12);}
    for(double b=b0;b<b1;b++){kick(b,1.05);if(int(b)%2)snare(b,1,.55),clap(b,.5);hat(b+.5,.7,.07);if(lv&&int(b)%4==2)kick(b+.75,.7,1,false);if(lv)snare(b+.75,.16);}for(double b=b0;b<b1;b+=.25)hat(b,.26+.16*rn(),.015,-.3);for(double b=b0;b<b1;b+=8){crash(b,.8);boom(b,.62);}};
  crash(224,1.2,2);boom(224,1.15);thunder(224,.7);drop(56,66,0,0);lead(224,TD,0,1.0,5200,7,.15);lead(224,TD,-12,.5,3000,5,.1);for(double b=254;b<256;b+=.25)taiko(b,.5,1.2+.1*(b-254),sin(b*8)*.6);for(double b=262;b<264;b+=.125)snare(b,.25+.4*(b-262)/2);riser(256,264,.7,300,10000,146.8);
  // 肆 D2：b264–304，升一个全音
  crash(264,1.2,2);boom(264,1.2);drop(66,76,0,1);lead(264,TD,2,1.0,6000,7,.16);lead(264,TD,14,.34,6500,5,.12);lead(264,TD,-10,.5,3200,5,.1);stac(66,76,.25,.5,12);for(double b=284;b<288;b+=.5)taiko(b,.6,1.2,sin(b*8)*.6);for(int b=290;b<304;b++){taiko(b,.8,1,b%2?.5:-.5);crash(b,.32,.5);}for(double b=296;b<304;b+=.25)snare(b,.15+.5*(b-296)/8);riser(288,304,1.0,200,12000,82.4);
  // 慢镜头：b304–312
  boom(304,1.25,30);fall(304,4,.5);for(double b:{305.,307.,309.,311.}){kick(b,.62,.85,false);kick(b+.36,.42,.8,false);}{SS p;p.n=8;p.det=.13;p.cA=900;p.cB=6000;p.vib=.6;p.vibD=.1;p.e={1.6,1,1,.1};p.hp=300;for(int m:{76,79,83,86})saw(304,8,m,.24,p,{DRY,.1,.5,0});saw(304,8,50,.3,p,{DRY,0,.3,0});}for(int k=0;k<4;k++)choir(304+k*2,2.1,(int[]){74,76,78,81}[k],.24+.05*k,{DRY,0,.7,0},1.2,.4);riser(304,312,1.05,150,12000,73.4);revcrash(312,7,1.2);
  // 终 破晓：b312–344
  crash(312,1.4,3);boom(312,1.35,34);crash(312.02,1,2.5);pad(78,85,1.05,3200,2400,DUCK,.4);strs(78,85,1.15,3600,.45);subs(78,85,.6);lead(312,TG,0,.8,4200,6,.12);mel(312,TG,[&](double q,double l,double m,double){piano(q,l+1,m,.7,{DRY,.05,.4,.15});piano(q,l+1,m+12,.45,{DRY,.05,.4,.15});choir(q,l,m-12,.34,{DRY,0,.5,0},1.1,.18);});
  for(int k=78;k<85;k++){choir(k*4,4.1,C[k].n[1]+12,.30,{DRY,0,.5,0},1.1,.3);choir(k*4,4.1,C[k].n[0]-12,.36,{DRY,0,.5,0},.9,.3);for(int j=0;j<8;j++)piano(k*4+j*.5,1.2,C[k].n[(int[]){0,1,2,1,0,2,1,2}[j]%C[k].n.size()]+(j>3?12:0),.34,{DRY,.03,.4,.22});}
  for(int b=312;b<336;b+=4){kick(b,.95);snare(b+2,.72,1);kick(b+2.75,.55,1,false);taiko(b+3.5,.5,1.1,.4);taiko(b+3.75,.4,1.3,-.4);for(double q=0;q<4;q+=.5)hat(b+q,.32,.05);}crash(328,.9,2);boom(328,.7);crash(336,1,3);boom(336,.9);taiko(336,.9);
  {SS p;p.n=6;p.det=.13;p.cA=3000;p.cB=500;p.e={.1,2,.8,2.5};p.hp=120;for(int m:C[85].n){saw(336,6,m,.3,p,{DRY,0,.6,0});saw(336,6,m+12,.16,p,{DRY,0,.6,0});}sub(336,6,C[85].root,.5);choir(336,6,83,.26,{DRY,0,.7,0},1,.3);choir(336,6,67,.3,{DRY,0,.7,0},1,.3);}whale(337,6,210,440,280,.5,.2);for(int i=0;i<8;i++)bell(336+i*.5,(int[]){79,83,86,91,95,98,103,107}[i]-0,.2,1.6,{DRY,0,.6,.4},2,1.1,i%2?.5:-.5);wind(330,344,.8);

  // —— 混音 ——  侧链：底鼓响时压低
  vector<float>dk(N,1);for(auto&k:kicks){size_t s=at(k.first);double dep=.72*min(1.,k.second);for(size_t i=0;i<SR*.30&&s+i<N;i++){double t=i/SR,g=1-dep*(t<.004?t/.004:exp(-pow((t-.004)/.105,1.5)));dk[s+i]=min(dk[s+i],(float)g);}}
  for(size_t i=0;i<N;i++){L[DUCK][i]*=dk[i];R[DUCK][i]*=dk[i];double g=.45+.55*dk[i];L[RL][i]*=g;R[RL][i]*=g;}
  // 乒乓延迟（附点八分）
  {size_t d=.75*SPB*SR;SVF a,b;a.set(3400,.7);b.set(3400,.7);vector<float>dl(N,0),dr(N,0);for(size_t i=0;i<N;i++){double il=(L[DL][i]+R[DL][i])*.5,l=il,r=0;if(i>=d){l+=dr[i-d]*.46;r+=dl[i-d]*.92;}a.run(l);b.run(r);dl[i]=a.lp;dr[i]=b.lp;}for(size_t i=0;i<N;i++){L[DRY][i]+=dl[i]*dk[i]*.8;R[DRY][i]+=dr[i]*dk[i]*.8;L[RL][i]+=dl[i]*.2;R[RL][i]+=dr[i]*.2;}}
  auto rev=[&](int bus,double size,double t60,double damp,double pre,double gain){const int K=8;double len[K]={1433,1699,1999,2237,2617,2927,3251,3571};vector<vector<double>>q(K);vector<size_t>w(K,0);double lp[K]={},g[K];for(int k=0;k<K;k++){len[k]=floor(len[k]*size)*SR/44100;q[k].assign(len[k]+64,0);g[k]=pow(10,-3*(len[k]/SR)/t60);}size_t pd=pre*SR;
    double apb[4][2400]={};int apw=0;int apl[4]={347,521,787,1123};
    for(size_t i=0;i<N;i++){double il=i>=pd?L[bus][i-pd]:0,ir=i>=pd?R[bus][i-pd]:0;for(int a=0;a<4;a++){double&x=a%2?ir:il;int rp=(apw-apl[a]+2400)%2400;double d=apb[a][rp],y=-.62*x+d;apb[a][apw]=x+.62*y;x=y;}apw=(apw+1)%2400;
      double o[K],sm=0;for(int k=0;k<K;k++){size_t sz=q[k].size();double md=6+5*sin(2*PI*(.13+.05*k)*i/SR+k);double rp=w[k]+sz-len[k]+md;size_t r0=(size_t)rp;double f=rp-r0;double v=q[k][r0%sz]*(1-f)+q[k][(r0+1)%sz]*f;lp[k]+=(v-lp[k])*damp;o[k]=lp[k]*g[k];sm+=o[k];}
      sm*=2./K;double ol=0,or_=0;for(int k=0;k<K;k++){size_t sz=q[k].size();q[k][w[k]]=(k%2?ir:il)*.5+(o[k]-sm);w[k]=(w[k]+1)%sz;(k%2?or_:ol)+=o[k]*(k%4<2?1:-1);}
      L[DRY][i]+=ol*gain;R[DRY][i]+=or_*gain;}};
  rev(RS,.62,1.1,.62,.008,.55);rev(RL,1.75,4.2,.42,.028,.62);
  // 母带：去低频直流、整体压缩、软削波、归一
  vector<float>&A=L[DRY],&Bf=R[DRY];for(size_t i=0;i<N;i++){A[i]+=L[DUCK][i];Bf[i]+=R[DUCK][i];}
  // 分段响度（调试用）
  auto rms=[&](double b0,double b1){double s=0;size_t a=at(b0),b=at(b1);for(size_t i=a;i<b&&i<N;i++)s+=A[i]*A[i]+Bf[i]*Bf[i];return 10*log10(s/(2*(b-a))+1e-12);};
  double sec[][2]={{0,16},{16,32},{32,48},{48,80},{80,96},{96,128},{128,157},{160,192},{192,223},{224,264},{264,304},{304,312},{312,336},{336,344}};for(auto&q:sec)fprintf(stderr,"b%3.0f-%3.0f  rms %.1f dB\n",q[0],q[1],rms(q[0],q[1]));
  {SVF hl,hr,sl,sr,bl,br;hl.set(27,.7);hr.set(27,.7);sl.set(5200,.7);sr.set(5200,.7);bl.set(95,.7);br.set(95,.7);double env=0;
   for(size_t i=0;i<N;i++){hl.run(A[i]);hr.run(Bf[i]);double l=hl.hp,r=hr.hp;sl.run(l);sr.run(r);bl.run(l);br.run(r);l+=sl.hp*.55-bl.lp*.26;r+=sr.hp*.55-br.lp*.26;
     double p=max(fabs(l),fabs(r));env=p>env?env+(p-env)*.0012:env+(p-env)*.00005;double g=env>.62?pow(env/.62,-.35):1;l*=g*.62;r*=g*.62;
     auto kn=[&](double x){double a=fabs(x);return a<.62?x:(x>0?1:-1)*(.62+.36*(1-exp(-(a-.62)/.36)));};A[i]=kn(l);Bf[i]=kn(r);}}
  size_t fo=2.5*SR;for(size_t i=0;i<fo;i++){double g=double(i)/fo;A[N-1-i]*=g*g;Bf[N-1-i]*=g*g;}
  FILE*f=fopen("song.wav","wb");uint32_t dl=N*4;auto w32=[&](uint32_t v){fwrite(&v,4,1,f);};auto w16=[&](uint16_t v){fwrite(&v,2,1,f);};fwrite("RIFF",1,4,f);w32(36+dl);fwrite("WAVEfmt ",1,8,f);w32(16);w16(1);w16(2);w32(SR);w32(SR*4);w16(4);w16(16);fwrite("data",1,4,f);w32(dl);
  for(size_t i=0;i<N;i++){int16_t q[2]={(int16_t)lrint(max(-1.f,min(1.f,A[i]))*32200),(int16_t)lrint(max(-1.f,min(1.f,Bf[i]))*32200)};fwrite(q,2,2,f);}fclose(f);
}
