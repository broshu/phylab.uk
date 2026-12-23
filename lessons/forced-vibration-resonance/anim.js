/* Animations for "Forced Vibration and Resonance". See ../lesson-assets/anim.js for the drawing kit. */
window.ANIM=(function(){
  "use strict";
  var P2=2*Math.PI,this_t0=null;
  /* Steady response of a damped oscillator whose support moves with unit amplitude at r = f/f0. */
  function amp(r,z){return 1/Math.sqrt(Math.pow(1-r*r,2)+Math.pow(2*z*r,2));}
  function lag(r,z){return Math.atan2(2*z*r,1-r*r);}
  return {
    swing:function(k,t){
      var C=k.C,px=350,py=70,l=400,T=2.6,w=P2/T,A=(10+22*(1-Math.exp(-t/9)))*k.R,th=-A*Math.cos(w*t),om=A*w*Math.sin(w*t);
      k.ln(20,610,680,610,'#C9C3B6',4);k.ln(130,66,60,608,C.MU,10);k.ln(570,66,640,608,C.MU,10);k.ln(100,66,600,66,C.K,14);
      k.arc(px,py,l,Math.PI/2-33*k.R,Math.PI/2+33*k.R,C.GR,3,[12,12]);
      var X=k.X;X.save();X.translate(px,py);X.rotate(-th);
      k.ln(0,0,0,l,C.K,4);k.box(-46,l-6,92,13,C.K,4);k.ln(0,l-10,-6,l-78,C.O,18);k.cir(-8,l-108,25,C.O);k.ln(4,l-12,46,l-6,C.O,13);k.ln(46,l-6,56,l+34,C.O,11);k.ln(-4,l-66,14,l-44,C.O,9);
      if(om>0&&th<0.02&&th>-A*.75){k.ar(-150,l-50,-46,l-50,C.BL,8);k.mt([['push','b']],-150,l-72,30,C.BL);}
      X.restore();k.cir(px,py,9,C.K);
    },
    damped:function(k,t){
      var C=k.C,T=1.6,w=P2/T,tau=9,D=19,r=t%(D+2),s=Math.min(r,D),env=function(u){return Math.exp(-u/tau);};
      var px=140,py=40,l=300,th=22*k.R*env(s)*Math.cos(w*s);
      k.bar(70,24,140,14);k.ln(px,py,px,py+l+30,C.LG,3,[8,8]);k.arc(px,py,l,Math.PI/2-22*k.R,Math.PI/2+22*k.R,C.LG,3,[8,8]);
      var bx=px+l*Math.sin(th),by=py+l*Math.cos(th);k.ln(px,py,bx,by,C.K,4);k.cir(bx,by,22,C.O);k.cir(px,py,6,C.K);
      var x0=320,x1=880,yc=250,a=170,sx=(x1-40-x0)/D,f=function(u){return [x0+u*sx,yc-a*env(u)*Math.cos(w*u)];};
      k.ar(x0,yc,x1,yc,C.K,3);k.ar(x0,470,x0,40,C.K,3);k.mt([['x','i']],x0+16,58,34,C.K);k.mt([['t','i']],x1-14,yc+40,34,C.K);
      k.plot(function(u){return [x0+u*sx,yc-a*env(u)];},0,D,C.BL,3,80,[10,9]);k.plot(function(u){return [x0+u*sx,yc+a*env(u)];},0,D,C.BL,3,80,[10,9]);
      if(s>0)k.plot(f,0,s,C.K,4,400);var p=f(s);k.cir(p[0],p[1],8,C.O);
      if(s>T){k.ln(x0,yc-a-24,x0+T*sx,yc-a-24,C.OD,3);k.ln(x0,yc-a-34,x0,yc-a-14,C.OD,3);k.ln(x0+T*sx,yc-a-34,x0+T*sx,yc-a-14,C.OD,3);k.mt([['T','i']],x0+T*sx/2,yc-a-36,30,C.OD,'c');}
      if(s>8*T){var q=7*T;k.ln(x0+q*sx,yc-100,x0+(q+T)*sx,yc-100,C.OD,3);k.ln(x0+q*sx,yc-110,x0+q*sx,yc-90,C.OD,3);k.ln(x0+(q+T)*sx,yc-110,x0+(q+T)*sx,yc-90,C.OD,3);k.mt([['T','i']],x0+(q+T/2)*sx,yc-114,30,C.OD,'c');}
      k.mt([['Amplitude: smaller and smaller','c']],600,520,30,C.BL,'c');k.mt([['Time for each swing: the same','c']],600,566,30,C.OD,'c');
    },
    pend0:function(k,t){var C=k.C,px=130,py=26,l=270,th=13*k.R*Math.cos(P2*t/2.1),bx=px+l*Math.sin(th),by=py+l*Math.cos(th);
      k.bar(70,12,120,14);k.ln(px,py,px,py+l+30,C.LG,3,[8,8]);k.ln(px,py,bx,by,C.K,4);k.cir(bx,by,24,C.O);k.cir(px,py,5,C.K);
      k.mt([['l','i']],px+l*.5*Math.sin(th)+(th>=0?16:-30),py+l*.5,38,C.K);},
    spring0:function(k,t){var C=k.C,y=210+38*Math.cos(P2*t/1.5);k.bar(70,12,120,14);k.spring(130,26,y,7,24);k.box(92,y,76,64,C.O,8);
      k.mt([['m','i']],130,y+42,36,'#fff','c');k.mt([['k','i']],172,26+(y-26)/2+10,36,C.K);},
    crank:function(k,t){
      var C=k.C,cx=250,cy=110,a=t*P2*.55,r=46,yr=cy-r*Math.sin(a);
      k.ln(120,20,120,700,C.MU,12);k.ln(60,704,600,704,C.MU,12);k.ln(120,cy,cx-10,cy,C.MU,8);
      k.cir(cx,cy,r+12,'#EEF1F4',C.GR,null,4);k.ln(cx,cy,cx+r*Math.cos(a),cy-r*Math.sin(a),C.K,8);k.cir(cx,cy,9,C.K);k.cir(cx+r*Math.cos(a),cy-r*Math.sin(a),10,C.O);
      /* yoke: turns the circular motion of the pin into an up-and-down motion */
      k.box(cx+4-66,yr-7,132,14,'rgba(46,109,164,.28)',7);k.ln(cx+66,yr,400,yr,C.BL,6);k.ln(400,yr,400,yr+130,C.BL,6);
      k.box(384,196,32,26,C.MU,4);
      var top=yr+130,m=470+92*Math.sin(a+Math.PI*1.35)*-1*.8;k.spring(400,Math.max(top,228),m,8,24);k.box(358,m,84,70,C.O,8);
      k.box(500,340,52,300,'#fff',4);k.ln(500,340,500,640,C.K,3);for(var i=0;i<=15;i++)k.ln(500,340+20*i,500+(i%5?16:30),340+20*i,C.K,2);
      k.ar(442,m+35,496,m+35,C.OD,3);
      k.mt([['crank','c']],150,196,28,C.MU);k.mt([['spring','c']],440,300,28,C.MU);k.mt([['mass','c']],298,m+44,28,C.OD,'r');k.mt([['scale','c']],526,674,26,C.MU,'c');
    },
    three:function(k,t){
      var C=k.C,f=[1,2,4],slow=4,u=t/slow,z=.09,a0=17,y0=138;
      k.mt([['4 times slower than real','c']],990,452,22,C.MU,'r');
      f.forEach(function(fr,i){
        var x=180+i*320,r=fr/2,sup=a0*Math.sin(P2*fr*u),m=a0*amp(r,z)*Math.sin(P2*fr*u-lag(r,z)),A=a0*amp(r,z),yt=70-sup,yb=y0+130-m;
        k.ln(x-70,70-a0,x-70,70+a0,C.LG,3);k.box(x-50,yt-8,100,14,C.BL,4);
        k.box(x+44,y0+130-A,8,2*A,'#FBD9C4',4);
        k.spring(x,yt+6,yb,7,20);k.box(x-34,yb,68,52,i===1?C.OD:C.O,8);
        k.ln(x+40,yb,x+56,yb,C.OD,3);
        k.mt([[fr+(fr===1?' turn':' turns')+' per second','b']],x,418,28,i===1?C.OD:C.K,'c');
      });
    },
    instep:function(k,t){force(k,1,0);},
    outstep:function(k,t){force(k,1.55,.9);},
    trio:function(k,t){
      var C=k.C,go=document.querySelector('#trio-go').parentNode.classList.contains('visible');
      if(go){if(this_t0===null)this_t0=t;}else this_t0=null;
      var u=go?(t-this_t0)/10:0,ramp=go?Math.min(1,(t-this_t0)/2.5):0,f=5,a0=9,z=.06,sup=a0*ramp*Math.sin(P2*f*u),y0=150;
      k.ln(60,40,60,560,C.MU,10);k.ln(20,564,740,564,C.MU,10);
      k.cir(126,92,42,'#EEF1F4',C.GR,null,4);k.cir(126+14*Math.cos(P2*f*u),92-14*Math.sin(P2*f*u),9,C.O);k.ln(60,92,84,92,C.MU,8);
      k.mt([['motor','c']],126,164,24,C.MU,'c');
      k.box(180,84-sup,550,18,C.BL,5);k.ln(126,92-sup,184,93-sup,C.BL,8);k.cir(126+14*Math.cos(P2*f*u),92-14*Math.sin(P2*f*u),9,C.O);
      [['P',2,12,16],['Q',5,8,18],['R',8,6,20]].forEach(function(o,i){
        var x=290+i*165,r=f/o[1],A=a0*ramp*amp(r,z),m=A*Math.sin(P2*f*u-lag(r,z)),yb=270+[70,30,0][i]-m*(1);
        k.spring(x,102-sup,yb,o[2],o[3]);k.box(x-36,yb,72,56,i===1?C.OD:C.O,8);k.mt([[o[0],'b']],x,yb+39,30,'#fff','c');
        k.mt([['f','i'],['0','sr'],[' = '+o[1]+' Hz','r']],x,520,30,C.K,'c');
      });
      if(go)k.mt([['10 times slower than real','c']],735,40,24,C.MU,'r');
    }
  };
  function force(k,ratio,ph){
    var C=k.C,x0=20,x1=725,yc=140,a=92,W=4*Math.PI,S=function(u){return x0+(x1-30-x0)*u/W;},v=function(u){return Math.sin(u);},F=function(u){return .72*Math.sin(ratio*u+ph);},X=k.X,n=300;
    for(var i=0;i<n;i++){var u=W*(i+.5)/n,p=v(u)*F(u);X.fillStyle=p>=0?'#CFE6D6':'#F6CFC4';var h=Math.min(Math.abs(v(u)),Math.abs(F(u)))*a;var sg=v(u)>=0?1:-1;X.globalAlpha=1;if(p>=0)X.fillRect(S(u)-1.4,sg>0?yc-h:yc,(x1-30-x0)/n+.8,h);else X.fillRect(S(u)-1.4,yc-Math.max(v(u),F(u))*a,(x1-30-x0)/n+.8,(Math.max(v(u),F(u))-Math.min(v(u),F(u)))*a);}
    k.ar(x0,yc,x1,yc,C.K,2.5);k.mt([['t','i']],x1-14,yc+34,32,C.K);
    k.plot(function(u){return [S(u),yc-a*v(u)];},0,W,C.BL,5,200);k.plot(function(u){return [S(u),yc-a*F(u)];},0,W,C.OD,5,200,[12,9]);
    k.mt([['v','i']],S(Math.PI/2)-6,yc-a-14,32,C.BL);if(ratio===1)k.mt([['F','i']],S(Math.PI*1.5),yc+42,32,C.OD,'c');else k.mt([['F','i']],S(.42),yc-.72*a-14,32,C.OD,'c');
  }
})();
