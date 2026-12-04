/* Shared viewer for the olympiad slide decks (lessons/olympiad-*).
   Arrow keys, space, click: next step / slide. Build steps come from
   data-build-in="fade N" and .fragment[data-fragment-index=N]. */
(function(){
  "use strict";
  var app = document.querySelector(".app");
  var stage = document.getElementById("stage");
  var canvas = document.getElementById("canvas");
  var slides = Array.prototype.slice.call(canvas.children).filter(function(n){ return n.tagName === "SECTION"; });
  var countEl = document.getElementById("count");
  var notesEl = document.getElementById("notes");
  var cur = 0, step = 0;

  function scale(){
    var w = stage.clientWidth;
    canvas.style.transform = "scale(" + (w / 1920) + ")";
  }

  function stepOf(n){
    var b = n.getAttribute("data-build-in");
    if (b){ var m = b.match(/(\d+)/); return m ? +m[1] : 1; }
    var f = n.getAttribute("data-fragment-index");
    return f ? +f : 1;
  }
  function steppers(s){
    return Array.prototype.slice.call(s.querySelectorAll("[data-build-in], .fragment"));
  }
  function maxStep(s){
    return steppers(s).reduce(function(m, n){ return Math.max(m, stepOf(n)); }, 0);
  }

  function loadEmbeds(s){
    s.querySelectorAll("iframe.embed[data-srcdoc]").forEach(function(f){
      f.srcdoc = f.getAttribute("data-srcdoc"); f.removeAttribute("data-srcdoc");
    });
  }

  /* Shrink the font of each .tb box until its content fits. */
  function fitBox(b){
    var inner = b.firstElementChild; if (!inner) return;
    var hi = +(b.getAttribute("data-max") || 34), lo = +(b.getAttribute("data-min") || 16);
    b.classList.add("fitting");
    b.style.fontSize = hi + "px";
    if (inner.scrollHeight <= b.clientHeight + 1 && inner.scrollWidth <= b.clientWidth + 1){ b.classList.remove("fitting"); return; }
    for (var i = 0; i < 9; i++){
      var mid = (hi + lo) / 2;
      b.style.fontSize = mid + "px";
      if (inner.scrollHeight <= b.clientHeight + 1 && inner.scrollWidth <= b.clientWidth + 1) lo = mid; else hi = mid;
    }
    b.style.fontSize = lo + "px";
    b.classList.remove("fitting");
  }
  function fitAll(s){
    var boxes = s.querySelectorAll(".tb");
    if (!boxes.length) return;
    var go = function(){ boxes.forEach(fitBox); };
    if (window.MathJax && MathJax.startup && MathJax.startup.promise) MathJax.startup.promise.then(go); else go();
    setTimeout(go, 400);
  }

  function render(){
    slides.forEach(function(s, i){ s.classList.toggle("active", i === cur); });
    var s = slides[cur];
    steppers(s).forEach(function(n){
      var on = stepOf(n) <= step;
      n.classList.toggle("hid", !on);
      n.classList.toggle("visible", on);
    });
    loadEmbeds(s);
    if (slides[cur + 1]) loadEmbeds(slides[cur + 1]);
    fitAll(s);
    countEl.textContent = (cur + 1) + " / " + slides.length;
    var a = s.querySelector("aside");
    notesEl.textContent = a ? a.textContent.trim() : "";
    if (history.replaceState) history.replaceState(null, "", "#" + (cur + 1));
  }
  function go(i, atEnd){
    if (i < 0 || i >= slides.length) return;
    cur = i; step = atEnd ? maxStep(slides[i]) : 0; render();
  }
  function next(){ if (step < maxStep(slides[cur])){ step++; render(); } else go(cur + 1); }
  function prev(){ if (step > 0){ step--; render(); } else go(cur - 1, true); }

  document.addEventListener("keydown", function(e){
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key;
    if (k === "ArrowRight" || k === "PageDown" || k === " " || k === "Enter"){ e.preventDefault(); next(); }
    else if (k === "ArrowLeft" || k === "PageUp" || k === "Backspace"){ e.preventDefault(); prev(); }
    else if (k === "ArrowDown"){ e.preventDefault(); go(cur + 1); }
    else if (k === "ArrowUp"){ e.preventDefault(); go(cur - 1); }
    else if (k === "Home"){ go(0); } else if (k === "End"){ go(slides.length - 1, true); }
    else if (k === "n" || k === "N"){ toggleNotes(); }
    else if (k === "f" || k === "F"){ fullscreen(); }
  });
  stage.addEventListener("click", function(e){
    var r = stage.getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.25) prev(); else next();
  });
  var tx = null;
  stage.addEventListener("touchstart", function(e){ tx = e.touches[0].clientX; }, {passive:true});
  stage.addEventListener("touchend", function(e){
    if (tx === null) return; var dx = e.changedTouches[0].clientX - tx; tx = null;
    if (Math.abs(dx) > 40){ if (dx < 0) next(); else prev(); }
  });

  function toggleNotes(){
    var on = !app.classList.contains("notes-on");
    app.classList.toggle("notes-on", on);
    document.getElementById("notesBtn").setAttribute("aria-pressed", on ? "true" : "false");
    requestAnimationFrame(function(){ scale(); fitAll(slides[cur]); });
  }
  function fullscreen(){
    if (document.fullscreenElement) document.exitFullscreen();
    else if (app.requestFullscreen) app.requestFullscreen();
  }
  document.getElementById("prevBtn").addEventListener("click", prev);
  document.getElementById("nextBtn").addEventListener("click", next);
  document.getElementById("notesBtn").addEventListener("click", toggleNotes);
  document.getElementById("fsBtn").addEventListener("click", fullscreen);
  document.getElementById("printBtn").addEventListener("click", function(){ window.print(); });

  /* Printing shows every slide with every step: fit their text boxes first. */
  window.addEventListener("beforeprint", function(){
    slides.forEach(function(s){ loadEmbeds(s); s.style.display = "flex"; s.querySelectorAll(".tb").forEach(fitBox); s.style.display = ""; });
  });

  window.addEventListener("resize", scale);
  document.addEventListener("fullscreenchange", function(){ requestAnimationFrame(scale); });
  scale();
  var h = parseInt((location.hash || "").slice(1), 10);
  go(h >= 1 && h <= slides.length ? h - 1 : 0);
})();
