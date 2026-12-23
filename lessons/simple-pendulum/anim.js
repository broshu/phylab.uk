/* Animations for "The Simple Pendulum". See ../lesson-assets/anim.js for the drawing kit. */
window.ANIM=(function(){
  "use strict";
  var P2=2*Math.PI,H=Math.PI/2;
  return {
    model:function(k,t){
      var C=k.C,px=280,py=60,l=480,A=12*k.R,th=A*Math.cos(P2*t/2.6),s=Math.sin(th),c=Math.cos(th),bx=px+l*s,by=py+l*c;
      k.bar(190,36,180,24);k.ln(px,py,px,py+l+70,C.GR,3,[10,10]);k.arc(px,py,l,H-A,H+A,C.GR,3,[10,10]);k.cir(px,py+l,34,null,C.GR,[8,8],3);
      k.ln(px,py,bx-34*s,by-34*c,C.K,4);k.cir(bx,by,34,C.O);k.cir(bx,by,5,C.K);
      if(Math.abs(th)>.012){k.arc(px,py,82,H,H-th,C.OD,3);k.mt([['θ','i']],px+(th>0?-28:12),py+100,34,C.OD);}
      k.mt([['l','i']],px+l*.5*s+(th>=0?20:-36),py+l*.5*c,42,C.K);k.mt([['O','i']],px+14,py+l+72,36,C.K);k.cir(px,py,7,C.K);
    },
    force:function(k,t){
      var C=k.C,px=300,py=40,l=440,A=20*k.R,T=3.8,G=180,th=A*Math.cos(P2*t/T),s=Math.sin(th),c=Math.cos(th),bx=px+l*s,by=py+l*c,sg=th>=0?1:-1;
      k.bar(220,16,160,24);k.ln(px,py,px,py+l+40,C.GR,3,[10,10]);k.arc(px,py,l,H-A,H+A,C.GR,3,[10,10]);k.cir(px,py+l,26,null,C.GR,[8,8],3);
      var fx=-G*s*c,fy=G*s*s,rx=G*c*s,ry=G*c*c,tm=G*(3*c-2*Math.cos(A));
      k.ln(px,py,bx,by,C.K,3);k.ln(bx+fx,by+fy,bx,by+G,C.GR,2,[6,6]);k.ln(bx+rx,by+ry,bx,by+G,C.GR,2,[6,6]);k.cir(bx,by,26,C.O);
      k.ar(bx,by,bx-tm*s,by-tm*c,C.K,4);k.ar(bx,by,bx,by+G,C.K,4);k.ar(bx,by,bx+rx,by+ry,C.BL,4,[10,6]);k.ar(bx,by,bx+fx,by+fy,C.OD,6);
      function lab(g,x,y,col,dx,dy){var w=k.mw(g,30),a=k.cl(x+dx-(dx>=0?0:w),4,k.W-w-4),b=k.cl(y+dy,30,k.H-6);k.box(a-4,b-26,w+8,34,'rgba(246,244,238,.88)',4);k.mt(g,a,b,30,col);}
      lab([['F','i'],['T','s']],bx-tm*s,by-tm*c,C.K,sg>0?-26:14,8);
      lab([['mg','i']],bx,by+G,C.K,sg>0?-14:14,0);
      lab([['mg','i'],[' cos ','r'],['θ','i']],bx+rx,by+ry,C.BL,sg>0?14:-14,-14);
      if(Math.abs(s)>.06)lab([['mg','i'],[' sin ','r'],['θ','i']],bx+fx,by+fy,C.OD,sg>0?-14:14,34);
      if(Math.abs(th)>.015){k.arc(px,py,62,H,H-th,C.OD,3);k.mt([['θ','i']],px+(th>0?-26:12),py+84,32,C.OD);}
      k.cir(px,py,6,C.K);
      if(Math.abs(th)<A*.42){k.X.globalAlpha=k.cl(2-Math.abs(th)/(A*.21),0,1);k.mt([['At ','c'],['O','i'],[': restoring force 0,','c']],4,150,26,C.OD);k.mt([['resultant upwards','c']],4,184,26,C.OD);k.X.globalAlpha=1;}
    },
    period:function(k,t){
      var C=k.C;k.bar(20,14,700,10);
      [[125,100,8,12,C.O],[370,100,18,19,C.OD],[610,225,8,12,C.O]].forEach(function(o){
        var th=o[2]*k.R*Math.cos(P2*t/(1.5*Math.sqrt(o[1]/100))),x=o[0]+o[1]*Math.sin(th),y=24+o[1]*Math.cos(th);
        k.ln(o[0],24,o[0],24+o[1]+o[3]+8,C.LG,2,[6,6]);k.ln(o[0],24,x,y,C.K,2.5);k.cir(x,y,o[3],o[4]);k.cir(o[0],24,4,C.K);});
      k.mt([['period ','c'],['T','i']],125,190,26,C.K,'c');k.mt([['period ','c'],['T','i']],370,190,26,C.K,'c');k.mt([['1.5 ','r'],['T','i']],690,150,28,C.OD,'c');
      k.mt([['small swing','c']],110,306,25,C.MU,'c');k.mt([['wide swing, heavy bob','c']],352,306,25,C.MU,'c');k.mt([['2.25 × the length','c']],624,306,25,C.MU,'c');
    },
    quarters:function(k,t){
      var C=k.C,r=t%5,s,pz=false,px=130,py=20,l=190,A=20*k.R,x0=290,x1=780,yb=120,Q=1.7;
      if(r<Q)s=r;else if(r<4.2){s=Q;pz=true;}else s=Math.min(2,Q+(r-4.2));
      var th=-A*Math.sin(Math.PI*s),om=-A*Math.PI*Math.cos(Math.PI*s),sn=Math.sin(th),c=Math.cos(th),bx=px+l*sn,by=py+l*c;
      k.bar(70,8,120,12);k.ln(px,py,px,py+l+30,C.LG,2,[6,6]);k.arc(px,py,l,H-A,H+A,C.LG,2,[6,6]);k.ln(px,py,bx,by,C.K,2.5);k.cir(px,py,4,C.K);
      var v=om*l*.32,f=-th/A*58;k.ar(bx,by-9,bx+v*c,by-9-v*sn,C.BL,4);k.ar(bx,by+9,bx+f*c,by+9-f*sn,C.OD,4);k.cir(bx,by,14,C.O);
      if(Math.abs(v)>14)k.mt([['v','i']],bx+v*c+(v>0?6:-20),by-9-v*sn-12,28,C.BL);
      if(Math.abs(f)>14)k.mt([['F','i']],bx+f*c+(f>0?8:-26),by+9-f*sn+30,28,C.OD);
      k.mt([['left','c']],36,284,24,C.MU,'c');k.mt([['right','c']],226,284,24,C.MU,'c');k.mt([['O','i']],px,292,26,C.K,'c');
      var L=[[['O','i'],[' → left','c']],[['left → ','c'],['O','i']],[['O','i'],[' → right','c']],[['right → ','c'],['O','i']]],a=['slows down','speeds up','slows down','speeds up'],w=(x1-x0)/4;
      for(var i=0;i<4;i++){k.box(x0+i*w+1,yb,w-2,18,i===3?'#F6CFB4':'#E6EBF0');k.mt(L[i],x0+(i+.5)*w,yb-32,22,C.K,'c');k.mt([[a[i],'c']],x0+(i+.5)*w,yb+48,21,i===3?C.OD:C.MU,'c');}
      var mx=x0+(x1-x0)*s/2;k.ln(mx,yb-4,mx,yb+24,C.OD,3);k.X.fillStyle=C.OD;k.X.beginPath();k.X.moveTo(mx,yb-2);k.X.lineTo(mx-9,yb-16);k.X.lineTo(mx+9,yb-16);k.X.fill();
      k.mt([['t','i'],[' = '+s.toFixed(2)+' s','r']],x0,236,34,C.K);if(pz)k.mt([['moving left, speeding up,','c']],x1,226,25,C.OD,'r'),k.mt([['restoring force shrinking','c']],x1,258,25,C.OD,'r');
    },
    graph:function(k,t){
      var C=k.C,T=1.6,w=P2/T,still=t<0,tp=still?0:Math.min(t%8,6.4)/2,px=130,py=20,l=200,A=18*k.R,ox=310,oy=155,sx=140,am=95,cw=Math.cos(w*tp),th=-A*cw,s=Math.sin(th),c=Math.cos(th);
      k.bar(80,8,100,12);k.ln(px,py,px,py+l+24,C.LG,2,[6,6]);k.arc(px,py,l,H-A,H+A,C.LG,2,[6,6]);
      var bx=px+l*s,by=py+l*c;k.ln(px,py,bx,by,C.K,2.5);k.cir(px,py,4,C.K);
      var at=-s,an=A*A*Math.pow(Math.sin(w*tp),2),q=230,ax=q*(at*c-an*s),ay=q*(-at*s-an*c);k.cir(bx,by,13,C.O);if(!still)k.ar(bx,by,bx+ax,by+ay,C.OD,4);
      k.mt([['B','i']],px-l*Math.sin(A)-4,252,28,C.K,'c');k.mt([['O','i']],px,268,28,C.K,'c');k.mt([['C','i']],px+l*Math.sin(A)+4,252,28,C.K,'c');if(!still)k.mt([['resultant force','c']],px,302,22,C.OD,'c');
      k.ar(ox,oy,790,oy,C.K,2);k.ar(ox,275,ox,20,C.K,2);[.4,.8,1.2,1.6,2,2.4,2.8,3.2].forEach(function(v){var x=ox+v*sx;k.ln(x,oy-5,x,oy+5,C.K,2);var j=Math.round(v/.4)%4;k.mt([[v.toFixed(1),'r']],j===1?x-9:j===3?x+9:x,j%2?oy-11:oy+30,23,C.K,j===1?'r':j===3?'':'c');});
      k.mt([['x','i']],ox+12,38,30,C.K);k.mt([['t','i'],[' / s','r']],792,oy-14,26,C.K,'r');if(!still)k.mt([['half speed','c']],792,300,22,C.MU,'r');
      var f=function(u){return [ox+u*sx,oy+am*Math.cos(w*u)];};if(still)k.plot(f,0,3.2,C.BL,3.5,200);else{if(tp>0)k.plot(f,0,tp,C.BL,3.5,200);var p=f(tp);k.cir(p[0],p[1],8,C.BL);}
    },
    strings:function(k,t){
      var C=k.C,still=t<0,u=still?0:t%14,v=still?.5:u%7,X=k.X,d=62,x=150,y0=30,l=186,h=62;X.globalAlpha=k.cl(Math.min(v,7-v)/.4,0,1);
      if(u<7){k.bar(x-d-20,18,2*d+40,10);var O=[x,y0+h],a=13*k.R*Math.cos(P2*v/2),c=[O[0]+l*Math.sin(a),O[1]+l*Math.cos(a)];
        k.ln(x-d,28,O[0],O[1],C.K,3);k.ln(x+d,28,O[0],O[1],C.K,3);k.ln(O[0],O[1],O[0],O[1]+l+18,C.LG,2,[6,6]);k.ln(O[0],O[1],c[0],c[1],C.K,3);k.cir(c[0],c[1],12,C.O);k.cir(O[0],O[1],7,C.OD);
        k.mt([['A','i']],x-d-34,58,28,C.K);k.mt([['B','i']],x+d+14,58,28,C.K);k.mt([['O','i']],x-44,O[1]+12,28,C.OD);k.mt([['C','i']],c[0]+18,c[1]+10,28,C.K);
        if(!still){k.mt([['In the plane:','c']],x,336,25,C.K,'c');k.mt([['pivot ','c'],['O','i']],x,368,27,C.OD,'c');}
      }else{k.bar(x-40,18,80,10);var b=11*k.R*Math.cos(P2*v/(2*Math.sqrt(4/3))),s=Math.sin(b),q=Math.cos(b),o=[x+h*s,28+h*q],e=[x+(h+l)*s,28+(h+l)*q];
        k.ln(x,28,x,28+h+l+18,C.LG,2,[6,6]);k.ln(x,28,o[0],o[1],C.OD,4);k.ln(o[0],o[1],e[0],e[1],C.K,3);k.cir(e[0],e[1],12,C.O);k.cir(o[0],o[1],5,C.K);k.cir(x,28,7,C.OD);
        k.mt([['P','i']],x-40,56,28,C.OD);k.mt([['h','i']],o[0]+12,28+h*.62,28,C.OD);k.mt([['O','i']],o[0]-36,o[1]+12,28,C.K);k.mt([['C','i']],e[0]+18,e[1]+10,28,C.K);
        k.mt([['Perpendicular (side view):','c']],x,336,24,C.K,'c');k.mt([['pivot ','c'],['P','i']],x,368,27,C.OD,'c');}
      X.globalAlpha=1;
    },
    rail:function(k,t){
      var C=k.C,still=t<0,T=2.5,tau=still?0:Math.min(t%23,20),u=tau%T,rt=u<1.5,Rx=160,Ry=30,U=140,Lt=2.25*U,Ey=Ry+1.25*U,l1=U,th,bx,by;
      if(tau>=20){u=0;rt=true;}
      if(rt){th=8*k.R*Math.sin(Math.PI*u/1.5);bx=Rx+Lt*Math.sin(th);by=Ry+Lt*Math.cos(th);}else{th=-12*k.R*Math.sin(Math.PI*(u-1.5));bx=Rx+l1*Math.sin(th);by=Ey+l1*Math.cos(th);}
      k.bar(60,16,200,14);k.ln(Rx,Ry,Rx,Ry+Lt+18,C.LG,2,[6,6]);if(rt)k.ln(Rx,Ry,bx,by,C.K,3);else{k.ln(Rx,Ry,Rx,Ey,C.K,3);k.ln(Rx,Ey,bx,by,C.K,3);}
      k.cir(Rx-8,Ey,8,rt?C.GR:C.OD);k.cir(Rx,Ry,6,rt?C.OD:C.GR);k.cir(bx,by,13,C.O);
      k.ln(92,Ry+4,92,Ey-4,C.MU,1.5);k.ln(82,Ry+2,102,Ry+2,C.MU,1.5);k.ln(82,Ey,102,Ey,C.MU,1.5);k.ln(92,Ey+4,92,Ry+Lt,C.MU,1.5);k.ln(82,Ry+Lt,102,Ry+Lt,C.MU,1.5);
      k.mt([['h','i']],78,(Ry+Ey)/2+8,30,C.K,'r');k.mt([['1 m','r']],80,Ey+U/2+8,27,C.K,'r');k.mt([['rail','c']],Rx-16,Ey+32,22,C.MU,'r');k.mt([['B','i']],Rx,Ry+Lt+48,28,C.K,'c');
      var n=1+Math.floor((tau+1)/T+1e-9)+Math.floor(tau/T+1e-9);if(still)return;k.mt([['t','i'],[' = '+tau.toFixed(1)+' s','r']],150,434,28,C.K,'c');k.mt([['pass number '+n,'b']],150,464,25,C.OD,'c');
    },
    tension:function(k,t){
      var C=k.C,T=.6*Math.PI,w=P2/T,c0=.996,t0=Math.acos(c0),px=120,py=20,l=220,A=18*k.R,gx=360,gy=280,gw=400,still=t<0,tp=still?0:Math.min((t%10)/2,2*T),ph=w*tp;
      function Fy(F){return 245-(F-4.98)/.06*170;}function F(u){return 5*(3*Math.cos(t0*Math.cos(w*u))-2*c0);}
      var th=-A*Math.cos(ph),bx=px+l*Math.sin(th),by=py+l*Math.cos(th);k.bar(70,8,100,12);k.ln(px,py,px,py+l+20,C.LG,2,[6,6]);k.arc(px,py,l,H-A,H+A,C.LG,2,[6,6]);k.ln(px,py,bx,by,C.K,2.5);k.cir(bx,by,14,C.O);k.cir(px,py,4,C.K);
      k.mt([['A','i']],px-l*Math.sin(A)-4,272,28,C.K,'c');k.mt([['B','i']],px,286,28,C.K,'c');k.mt([['C','i']],px+l*Math.sin(A)+4,272,28,C.K,'c');
      k.ar(gx,gy,gx+gw+30,gy,C.K,2);k.ar(gx,gy,gx,24,C.K,2);
      [5.04,4.98].forEach(function(v){k.ln(gx,Fy(v),gx+gw,Fy(v),C.LG,1.5,[5,5]);k.mt([[v.toFixed(2),'r']],gx-10,Fy(v)+8,25,C.K,'r');});
      for(var i=1;i<5;i++){var x=gx+gw*i/4;k.ln(x,gy-5,x,gy+5,C.K,2);k.mt([[(.3*i).toFixed(1)+'π','r']],x,gy+30,25,C.K,'c');}
      k.mt([['F','i'],[' / N','r']],gx-10,40,26,C.K,'r');k.mt([['t','i'],[' / s','r']],gx+gw+32,gy-14,26,C.K,'r');if(!still)k.mt([['half speed','c']],792,332,22,C.MU,'r');
      if(tp>0||still)k.plot(function(u){return [gx+gw*u/(2*T),Fy(F(u))];},0,still?2*T:tp,C.BL,3.5,260);if(!still)k.cir(gx+gw*tp/(2*T),Fy(F(tp)),8,C.BL);
      if(tp>.45*Math.PI){var a=gx+gw*.125,b=gx+gw*.375;k.cir(a,Fy(5.04),6,C.OD);k.cir(b,Fy(5.04),6,C.OD);k.ln(a,56,b,56,C.OD,3);k.ln(a,49,a,63,C.OD,3);k.ln(b,49,b,63,C.OD,3);k.mt([['0.3π s = ','r'],['T','i'],[' / 2','r']],(a+b)/2+8,40,26,C.OD,'c');}
    },
    slope:function(k,t){
      var C=k.C,l=140,A=20*k.R,w=P2/1.6;
      function pd(x,y,th,col){k.ln(x,y,x,y+l+22,C.LG,2,[6,6]);var bx=x+l*Math.sin(th),by=y+l*Math.cos(th);k.ln(x,y,bx,by,C.K,3);k.cir(bx,by,13,col);k.cir(x,y,4,C.K);}
      k.bar(56,18,120,12);pd(116,30,A*Math.cos(w*t),C.O);k.mt([['upright','b']],216,80,25,C.K);k.mt([['effective ','c'],['g','i']],216,120,26,C.K);k.mt([['period ','c'],['T','i']],216,160,25,C.MU);
      var X=k.X;X.fillStyle='#EBE5D6';X.beginPath();X.moveTo(424,14);X.lineTo(566,14);X.lineTo(584,214);X.lineTo(406,214);X.closePath();X.fill();k.bar(445,18,100,10);pd(495,28,A*Math.cos(w*Math.SQRT1_2*t),C.O);
      k.mt([['on the slope','b']],604,80,25,C.K);k.mt([['effective ','c'],['g','i'],[' sin ','r'],['α','i']],604,120,26,C.K);k.mt([['longer period','c']],604,160,25,C.OD);
    }
  };
})();
