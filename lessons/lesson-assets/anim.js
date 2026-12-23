/* Animations for the classroom lessons.
   <canvas data-anim="name" width="W" height="H"> draws ANIM[name](ctx helpers, seconds).
   Only the slide on show runs; an animation starts from zero when it appears. */
(function(){
  "use strict";
  var MF='"Times New Roman","Liberation Serif",Times,serif', SF='"Inter",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif';
  var C={K:'#1E2A36',O:'#E0773A',OD:'#B4521C',BL:'#2E6DA4',GR:'#9AA6B1',MU:'#4A5662',LG:'#D6DCE2'};
  function kit(X,W,H){
    var k={X:X,W:W,H:H,C:C,PI:Math.PI,R:Math.PI/180};
    k.cl=function(v,a,b){return Math.max(a,Math.min(b,v));};
    k.ln=function(a,b,e,f,col,w,dash){X.save();X.strokeStyle=col;X.lineWidth=w||2;X.lineCap='round';X.setLineDash(dash||[]);X.beginPath();X.moveTo(a,b);X.lineTo(e,f);X.stroke();X.restore();};
    k.ar=function(a,b,e,f,col,w,dash){var dx=e-a,dy=f-b,L=Math.hypot(dx,dy);if(L<6)return;var ux=dx/L,uy=dy/L,s=Math.min(L,Math.max(12,(w||2)*3.2));k.ln(a,b,e-ux*s*.8,f-uy*s*.8,col,w,dash);X.fillStyle=col;X.beginPath();X.moveTo(e,f);X.lineTo(e-ux*s-uy*s*.5,f-uy*s+ux*s*.5);X.lineTo(e-ux*s+uy*s*.5,f-uy*s-ux*s*.5);X.closePath();X.fill();};
    k.cir=function(a,b,r,f,s,dash,w){X.save();X.beginPath();X.arc(a,b,r,0,7);if(f){X.fillStyle=f;X.fill();}if(s){X.strokeStyle=s;X.lineWidth=w||2;X.setLineDash(dash||[]);X.stroke();}X.restore();};
    k.arc=function(a,b,r,s,e,col,w,dash){X.save();X.strokeStyle=col;X.lineWidth=w||2;X.setLineDash(dash||[]);X.beginPath();X.arc(a,b,r,Math.min(s,e),Math.max(s,e));X.stroke();X.restore();};
    k.box=function(a,b,w,h,f,r){X.save();X.fillStyle=f;X.beginPath();X.roundRect(a,b,w,h,r||0);X.fill();X.restore();};
    k.plot=function(f,a,b,col,w,n,dash){X.save();X.strokeStyle=col;X.lineWidth=w||3;X.lineJoin='round';X.setLineDash(dash||[]);X.beginPath();n=n||240;for(var i=0;i<=n;i++){var p=f(a+(b-a)*i/n);if(i)X.lineTo(p[0],p[1]);else X.moveTo(p[0],p[1]);}X.stroke();X.restore();};
    function fnt(t,sz){return t==='i'?'italic '+sz+'px '+MF:t==='r'?sz+'px '+MF:t==='s'?'italic '+Math.round(sz*.7)+'px '+MF:t==='sr'?Math.round(sz*.7)+'px '+MF:t==='b'?'600 '+sz+'px '+SF:sz+'px '+SF;}
    /* mt([[text,kind],…]): kind i = italic variable, r = upright maths, s / sr = subscript, c = words, b = bold words */
    k.mw=function(g,sz){var w=0;g.forEach(function(p){X.font=fnt(p[1],sz);w+=X.measureText(p[0]).width;});return w;};
    k.mt=function(g,x,y,sz,col,al){var w=k.mw(g,sz),a=al==='c'?x-w/2:al==='r'?x-w:x;X.fillStyle=col;X.textBaseline='alphabetic';X.textAlign='left';g.forEach(function(p){X.font=fnt(p[1],sz);X.fillText(p[0],a,p[1][0]==='s'?y+sz*.24:y);a+=X.measureText(p[0]).width;});return w;};
    k.bar=function(a,b,w,h){k.box(a,b,w,h,C.GR,2);};
    k.spring=function(x,y0,y1,n,w,col){X.save();X.strokeStyle=col||C.MU;X.lineWidth=3;X.lineJoin='round';X.beginPath();X.moveTo(x,y0);var a=y0+10,b=y1-10;X.lineTo(x,a);for(var i=0;i<n;i++){var h=(b-a)/n;X.lineTo(x+w,a+h*(i+.25));X.lineTo(x-w,a+h*(i+.75));}X.lineTo(x,b);X.lineTo(x,y1);X.stroke();X.restore();};
    k.axes=function(x0,y0,x1,y1){k.ar(x0,y0,x1,y0,C.K,2);k.ar(x0,y0,x0,y1,C.K,2);};
    return k;
  }
  var list=[].slice.call(document.querySelectorAll('canvas[data-anim]')).map(function(c){
    var W=+c.getAttribute('width'),H=+c.getAttribute('height'),D=Math.min(2,window.devicePixelRatio||1)*1;
    c.style.width=W+'px';c.style.height=H+'px';c.width=W*D;c.height=H*D;
    var X=c.getContext('2d');
    return {c:c,W:W,H:H,D:D,X:X,k:kit(X,W,H),f:(window.ANIM||{})[c.dataset.anim],on:false,t0:0,s:c.closest('section')};
  });
  function shown(o){
    if(!o.s.classList.contains('active'))return false;
    var h=o.c.closest('.hid');return !(h&&o.s.contains(h));
  }
  function paint(o,t){o.X.setTransform(1,0,0,1,0,0);o.X.clearRect(0,0,o.c.width,o.c.height);o.X.setTransform(o.D,0,0,o.D,0,0);o.X.globalAlpha=1;o.X.setLineDash([]);o.f(o.k,t);}
  function loop(now){
    list.forEach(function(o){
      if(!o.f)return;
      if(!shown(o)){o.on=false;return;}
      /* data-wait="N": a still figure (time -1) until click N, then the animation runs. */
      var w=o.c.dataset.wait;if(w){var m=o.s.querySelector('.go');if(m&&m.classList.contains('hid')){o.on=false;paint(o,-1);return;}}
      if(!o.on){o.on=true;o.t0=now;}paint(o,(now-o.t0)/1000);
    });
    requestAnimationFrame(loop);
  }
  /* Printing: draw every animation once at a telling moment. */
  addEventListener('beforeprint',function(){list.forEach(function(o){if(o.f)paint(o,+(o.c.dataset.still||1.2));});});
  requestAnimationFrame(loop);

  /* Shrink a block slightly when its text does not fit the slide (other fonts, wider formulas). */
  function fit(s){
    s.classList.add('measuring');
    s.querySelectorAll('.row>.col,.grid2,.grid3').forEach(function(e){
      if(e.parentNode.closest('.grid2,.grid3,.col .row'))return;
      var grid=!e.classList.contains('col'),z=1;e.style.zoom='';
      for(var i=0;i<5;i++){
        var top=s.getBoundingClientRect(),u=top.height/1080,r=e.getBoundingClientRect(),row=e.parentNode.getBoundingClientRect(),need,have;
        if(grid){var last=0;[].forEach.call(e.children,function(c){last=Math.max(last,c.getBoundingClientRect().bottom);});need=last-r.top;have=top.top+990*u-r.top;}
        else{need=r.height;have=row.height;}
        if(need<=have+1)break;
        z=Math.max(.72,z*Math.max(.9,Math.sqrt(have/need)));e.style.zoom=z.toFixed(3);
      }
    });
    s.classList.remove('measuring');
  }
  function fitAll(){[].forEach.call(document.querySelectorAll('.canvas>section'),fit);}
  function ready(){var m=window.MathJax&&MathJax.startup&&MathJax.startup.promise;(m||Promise.resolve()).then(function(){(document.fonts?document.fonts.ready:Promise.resolve()).then(fitAll);});}
  if(document.readyState==='complete')ready();else addEventListener('load',ready);
})();
