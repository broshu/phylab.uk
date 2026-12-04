(function () {
    'use strict';

    // ---------------------------------------------------------------------------
    // Water Waves: one ripple pond, four phenomena.
    // The pond is a finite-difference solution of the 2-D wave equation
    //   u_tt = c^2 (u_xx + u_yy)
    // on a grid of NX x NY cells (4 px each), surrounded by an absorbing sponge.
    // Walls are reflecting (zero slope, like a real pond edge).
    // ---------------------------------------------------------------------------

    var S = {
        pause: 'Pause', play: 'Play', slow: 'Slow motion', swim: 'Swim', stopSwim: 'Stop',
        gapWidth: 'Gap width', gapSep: 'Distance between the gaps', blockSize: 'Obstacle size',
        imgPoint: 'Mirror image of the chicken', imgPlane: 'Incident ray, reflected ray and normal',
        tips: {
            interference: 'Two chickens flap at the same frequency: two coherent sources. Where the path difference Δr is a whole number of wavelengths the water moves most; where it is an odd number of half wavelengths it stays still. Drag the chickens or the marker P.',
            doppler: 'Drag the chicken around the pond! Ahead of it the crests crowd together (shorter wavelength, higher frequency at A); behind it they spread out (lower frequency at B). Faster than the waves, it makes a bow wave.',
            diffraction: 'Straight waves meeting a gap or an obstacle spread into the region behind it. The spreading is strongest when the gap is about one wavelength or narrower; a wide gap lets the waves pass almost straight through.',
            reflection: 'Waves bounce off the bank. The reflected waves look as if they come from a mirror-image chicken behind the bank; for straight waves the angle of reflection equals the angle of incidence.'
        },
        title: { interference: 'Pond from above · two sources', doppler: 'Pond from above · a moving source', diffraction: 'Pond from above · straight waves and a barrier', reflection: 'Pond from above · reflection at the bank' },
        crest: 'Crest (bright)', trough: 'Trough (dark)', anti: 'Maximum vibration', node: 'No vibration', fronts: 'Wavefronts',
        levelAt: 'Water level at', now: 'now', past: 'earlier',
        r1: 'r₁', r2: 'r₂', dr: '|r₁ − r₂|', dOverL: 'd/λ',
        maxv: 'At P: maximum (crest meets crest)', minv: 'At P: minimum (crest meets trough)', mid: 'At P: between maximum and minimum', single: 'Only one chicken is flapping: no interference',
        vNow: 'Chicken speed', fA: 'Frequency at A', fB: 'Frequency at B', f0: 'f₀',
        dopNote: 'Frequencies are measured by counting the ups and downs of the water over the last few periods.',
        lam: 'λ', w: 'Gap', wOverL: 'gap/λ', sep: 'Spacing', block: 'Obstacle',
        difNote: { gap: 'With a gap about one wavelength wide, the waves behind it are almost semicircles centred on the gap.', two: 'Each gap acts as a new source, so an interference pattern forms behind them.', block: 'An obstacle smaller than the wavelength hardly disturbs the waves.' },
        incAngle: 'Angle of incidence', refAngle: 'Angle of reflection', i: 'i', r: 'r', normal: 'normal',
        refNote: 'The bank absorbs nothing: the reflected waves have the same wavelength and frequency.', refNotePoint: 'The reflected wavefronts are circles centred on the mirror-image chicken. Drag the chicken and its image follows.',
        cm: ' cm', speedOfWave: 'wave speed',
        S1: 'S₁', S2: 'S₂'
    };

    // ---- grid ----
    var CELL = 4, NX = 320, NY = 180, PAD = 44;
    var GX = NX + 2 * PAD, GY = NY + 2 * PAD, N = GX * GY;
    var CM = 0.2;                 // cm per cell
    var C2 = 0.25;                // (c dt/dx)^2, c = 0.5 cell per step
    var u = new Float32Array(N), up = new Float32Array(N), un = new Float32Array(N);
    var wall = new Uint8Array(N), edge = new Uint8Array(N), damp = new Float32Array(N);

    (function buildSponge() {
        for (var y = 0; y < GY; y++) {
            for (var x = 0; x < GX; x++) {
                var dx = Math.max(PAD - x, x - (GX - 1 - PAD), 0);
                var dy = Math.max(PAD - y, y - (GY - 1 - PAD), 0);
                var e = Math.max(dx, dy) / PAD;
                damp[y * GX + x] = 0.5 * 0.35 * e * e;     // sigma*dt/2 of a damping term u_t
            }
        }
    })();

    // ---- canvases ----
    function $(id) { return document.getElementById(id); }
    var cv = $('stage'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    var gcv = $('graph'), gctx = gcv.getContext('2d'), GW = gcv.width, GH = gcv.height;
    var off = document.createElement('canvas'); off.width = NX; off.height = NY;
    var octx = off.getContext('2d');
    var img = octx.createImageData(NX, NY);

    var INK = '#1a1a1a', MUTED = '#5f6b73';
    var BLUE = '#0072B2', ORANGE = '#D55E00', AMBER = '#E69F00';
    var SANS = 'Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif';
    var SERIF = '"Times New Roman","STIX Two Text",Times,serif';

    // Water colour map: trough (dark blue) -> rest -> crest (pale).
    var LUT = (function () {
        var stops = [[-1, [10, 40, 74]], [-0.45, [28, 86, 132]], [0, [58, 130, 176]], [0.45, [132, 192, 226]], [1, [236, 248, 255]]];
        var out = new Uint8ClampedArray(256 * 3);
        for (var i = 0; i < 256; i++) {
            var v = i / 255 * 2 - 1, k = 0;
            while (k < stops.length - 2 && v > stops[k + 1][0]) k++;
            var a = stops[k], b = stops[k + 1], f = (v - a[0]) / (b[0] - a[0]);
            for (var c = 0; c < 3; c++) out[i * 3 + c] = a[1][c] + (b[1][c] - a[1][c]) * f;
        }
        return out;
    })();
    var LAND = [196, 178, 140], STONE = [128, 124, 116];

    // ---- state ----
    var st = {
        mode: 'interference', lam: 18, d: 54, phase2: 0, src2: true, showAnti: false, showNode: false,
        vs: 0.5, swim: false, swimDir: 1, showFronts: true,
        barrier: 'gap', w: 16, sep: 50, block: 20,
        rsrc: 'point', ang: 0, showImage: false
    };
    var omega = 0, kWave = 0, cph = 0.5;
    var theta = 0, nStep = 0, age = 0;
    var playing = true, slow = false, stepAcc = 0;
    try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { playing = false; } } catch (e) {}

    var obj = {
        s1: { x: 0, y: 0 }, s2: { x: 0, y: 0 },
        chick: { x: 0, y: 0, px: 0, py: 0, face: 1 },
        rchick: { x: 0, y: 0 },
        P: { x: 0, y: 0 }, A: { x: 0, y: 0 }, B: { x: 0, y: 0 }
    };
    var vMeas = 0;
    var fronts = [];               // Doppler: crest emission points
    var HN = 320;                  // graph history length (frames)
    var hist = { P: new Float32Array(HN), A: new Float32Array(HN), B: new Float32Array(HN) }, hPos = 0;
    var cross = { A: [], B: [] }, prevVal = { A: 0, B: 0 };
    var gain = 4;
    var wallGeom = null;           // for drawing the reflection bank

    // dispersion of the discrete scheme: choose omega so the grid wavelength is exactly lam
    function setWave() {
        kWave = 2 * Math.PI / st.lam;
        omega = Math.acos(1 - C2 * (1 - Math.cos(kWave)));
        cph = omega / kWave;
    }

    function clearField() {
        u.fill(0); up.fill(0); un.fill(0);
        fronts = []; cross.A = []; cross.B = []; age = 0;
        hist.P.fill(0); hist.A.fill(0); hist.B.fill(0);
    }

    // ---- walls ----
    function setWall(x, y) { if (x >= 0 && y >= 0 && x < GX && y < GY) wall[y * GX + x] = 1; }

    function buildWalls() {
        wall.fill(0); wallGeom = null;
        if (st.mode === 'diffraction') {
            var bx = PAD + Math.round(NX * 0.36), cy = PAD + NY / 2, x, y;
            for (y = 0; y < GY; y++) {
                var dy = y + 0.5 - cy, open;
                if (st.barrier === 'gap') open = Math.abs(dy) < st.w / 2;
                else if (st.barrier === 'two') open = Math.abs(Math.abs(dy) - st.sep / 2) < 4;
                else open = Math.abs(dy) >= st.block / 2;
                if (!open) for (x = bx; x < bx + 3; x++) setWall(x, y);
            }
        } else if (st.mode === 'reflection') {
            var a = st.ang * Math.PI / 180;
            var cx = NX * 0.7, cyv = NY / 2;
            var nx = Math.cos(a), ny = -Math.sin(a);   // normal pointing into the bank
            wallGeom = { cx: cx, cy: cyv, nx: nx, ny: ny, a: a };
            for (y = 0; y < GY; y++) for (x = 0; x < GX; x++) {
                var s = (x + 0.5 - PAD - cx) * nx + (y + 0.5 - PAD - cyv) * ny;
                if (s >= 0) wall[y * GX + x] = 1;
            }
        }
        edge.fill(0);
        for (var i = GX; i < N - GX; i++) {
            if (!wall[i] && (wall[i - 1] || wall[i + 1] || wall[i - GX] || wall[i + GX] || wall[i - GX - 1] || wall[i - GX + 1] || wall[i + GX - 1] || wall[i + GX + 1])) edge[i] = 1;
        }
        for (i = 0; i < N; i++) if (wall[i]) { u[i] = 0; up[i] = 0; }
    }

    // ---- sources ----
    function pointSources() {
        if (st.mode === 'interference') {
            var list = [{ x: obj.s1.x, y: obj.s1.y, ph: 0 }];
            if (st.src2) list.push({ x: obj.s2.x, y: obj.s2.y, ph: st.phase2 });
            return list;
        }
        if (st.mode === 'doppler') return [{ x: obj.chick.x, y: obj.chick.y, ph: 0, moving: true }];
        if (st.mode === 'reflection' && st.rsrc === 'point') return [{ x: obj.rchick.x, y: obj.rchick.y, ph: 0 }];
        return [];
    }
    function lineSource() { return st.mode === 'diffraction' || (st.mode === 'reflection' && st.rsrc === 'plane'); }

    function inject(x, y, val) {
        // soft source: Gaussian spread over a few cells so a moving source glides smoothly
        var gx = x + PAD, gy = y + PAD, x0 = Math.floor(gx) - 2, y0 = Math.floor(gy) - 2;
        for (var j = y0; j <= y0 + 5; j++) for (var i = x0; i <= x0 + 5; i++) {
            if (i < 1 || j < 1 || i >= GX - 1 || j >= GY - 1) continue;
            var k = j * GX + i;
            if (wall[k]) continue;
            var dx = i + 0.5 - gx, dy = j + 0.5 - gy;
            un[k] += val * Math.exp(-(dx * dx + dy * dy) / 1.8);
        }
    }

    // ---- one time step ----
    function step(frac) {
        var x, y, i, lap;
        for (y = 1; y < GY - 1; y++) {
            i = y * GX + 1;
            for (x = 1; x < GX - 1; x++, i++) {
                if (wall[i]) { un[i] = 0; continue; }
                var c = u[i];
                if (edge[i]) {
                    var e = wall[i - 1] ? c : u[i - 1], w = wall[i + 1] ? c : u[i + 1];
                    var n = wall[i - GX] ? c : u[i - GX], s = wall[i + GX] ? c : u[i + GX];
                    var ne = wall[i - GX + 1] ? c : u[i - GX + 1], nw = wall[i - GX - 1] ? c : u[i - GX - 1];
                    var se = wall[i + GX + 1] ? c : u[i + GX + 1], sw = wall[i + GX - 1] ? c : u[i + GX - 1];
                    lap = (4 * (e + w + n + s) + ne + nw + se + sw - 20 * c) / 6;
                } else {
                    lap = (4 * (u[i - 1] + u[i + 1] + u[i - GX] + u[i + GX]) +
                        u[i - GX - 1] + u[i - GX + 1] + u[i + GX - 1] + u[i + GX + 1] - 20 * c) / 6;
                }
                var sg = damp[i];
                un[i] = sg ? (2 * c - (1 - sg) * up[i] + C2 * lap) / (1 + sg) : 2 * c - up[i] + C2 * lap;
            }
        }
        theta += omega; nStep++; age++;
        // sources fade in over two periods so the water is not given a sudden kick
        var ramp = Math.min(1, age * omega / (4 * Math.PI)); ramp = ramp * ramp * (3 - 2 * ramp);
        var src = pointSources();
        for (var k = 0; k < src.length; k++) {
            var p = src[k], sx = p.x, sy = p.y;
            if (p.moving) { sx = obj.chick.px + (obj.chick.x - obj.chick.px) * frac; sy = obj.chick.py + (obj.chick.y - obj.chick.py) * frac; }
            inject(sx, sy, 0.35 * ramp * Math.sin(theta + p.ph));
        }
        if (lineSource()) {
            var lx = PAD + 2, v = 0.12 * ramp * Math.sin(theta);
            for (y = 1; y < GY - 1; y++) { i = y * GX + lx; if (!wall[i]) un[i] += v; }
        }
        // crest emitted by the moving chicken (phase pi/2) -> remember where for the wavefront circles
        if (st.mode === 'doppler') {
            var a0 = ((theta - omega - Math.PI / 2) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
            if (a0 + omega >= 2 * Math.PI) {
                fronts.push({ x: obj.chick.px + (obj.chick.x - obj.chick.px) * frac, y: obj.chick.py + (obj.chick.y - obj.chick.py) * frac, n: nStep });
                if (fronts.length > 16) fronts.shift();
            }
            sampleCross('A', obj.A); sampleCross('B', obj.B);
        }
        var t = up; up = u; u = un; un = t;
    }

    function sample(p) {
        var gx = p.x + PAD - 0.5, gy = p.y + PAD - 0.5;
        var x0 = Math.max(0, Math.min(GX - 2, Math.floor(gx))), y0 = Math.max(0, Math.min(GY - 2, Math.floor(gy)));
        var fx = gx - x0, fy = gy - y0, i = y0 * GX + x0;
        return (u[i] * (1 - fx) + u[i + 1] * fx) * (1 - fy) + (u[i + GX] * (1 - fx) + u[i + GX + 1] * fx) * fy;
    }

    // upward zero crossings at an observer, for measuring the received frequency
    function sampleCross(key, p) {
        var v = sample(p), pv = prevVal[key];
        if (pv < 0 && v >= 0) cross[key].push(nStep - v / (v - pv));
        prevVal[key] = v;
        var keep = nStep - 7 * 2 * Math.PI / omega;
        while (cross[key].length && cross[key][0] < keep) cross[key].shift();
    }
    function measuredRatio(key) {
        var c = cross[key];
        if (c.length < 3) return null;
        var f = (c.length - 1) / (c[c.length - 1] - c[0]);
        return f / (omega / (2 * Math.PI));
    }

    // ---- layout per mode ----
    function placeDefaults() {
        var cx = NX * 0.3, cy = NY / 2;
        obj.s1.x = cx; obj.s1.y = cy - st.d / 2;
        obj.s2.x = cx; obj.s2.y = cy + st.d / 2;
        obj.chick.x = obj.chick.px = NX * 0.5; obj.chick.y = obj.chick.py = NY / 2; obj.chick.face = 1;
        obj.rchick.x = NX * 0.52; obj.rchick.y = NY * 0.42;
        obj.A.x = NX * 0.9; obj.A.y = NY / 2;
        obj.B.x = NX * 0.1; obj.B.y = NY / 2;
        if (st.mode === 'interference') { obj.P.x = NX * 0.78; obj.P.y = NY * 0.3; }
        else if (st.mode === 'diffraction') { obj.P.x = NX * 0.72; obj.P.y = NY * 0.2; }
        else { obj.P.x = NX * 0.3; obj.P.y = NY * 0.75; }
        vMeas = 0; st.swim = false;
    }

    function setMode(m, keepPos) {
        st.mode = m;
        document.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === m ? 'true' : 'false'); });
        document.querySelectorAll('.mode-group').forEach(function (g) { g.hidden = g.dataset.for !== m; });
        $('tip').textContent = S.tips[m];
        $('stageTitle').textContent = S.title[m];
        if (!keepPos) placeDefaults();
        buildWalls(); clearField(); syncUI();
        if (location.hash !== '#' + m) history.replaceState(null, '', '#' + m);
    }

    // ---- UI ----
    function fmt(v, d) { return v.toFixed(d === undefined ? 1 : d); }
    function cm(v) { return fmt(v * CM) + S.cm; }

    function syncUI() {
        $('lamOut').textContent = cm(st.lam);
        $('dOut').textContent = cm(st.d) + ' (' + fmt(st.d / st.lam) + 'λ)';
        document.querySelectorAll('[data-phase]').forEach(function (b) { b.setAttribute('aria-pressed', (+b.dataset.phase === Math.round(st.phase2 * 180 / Math.PI)) ? 'true' : 'false'); });
        $('vsOut').textContent = Math.round(st.vs * 100) + '%';
        $('swimBtn').textContent = st.swim ? S.stopSwim : S.swim;
        $('swimBtn').setAttribute('aria-pressed', st.swim ? 'true' : 'false');
        document.querySelectorAll('[data-barrier]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.barrier === st.barrier ? 'true' : 'false'); });
        var wr = $('w');
        if (st.barrier === 'gap') { $('wLabel').textContent = S.gapWidth; wr.min = 4; wr.max = 90; wr.value = st.w; $('wOut').textContent = cm(st.w) + ' (' + fmt(st.w / st.lam) + 'λ)'; }
        else if (st.barrier === 'two') { $('wLabel').textContent = S.gapSep; wr.min = 24; wr.max = 110; wr.value = st.sep; $('wOut').textContent = cm(st.sep) + ' (' + fmt(st.sep / st.lam) + 'λ)'; }
        else { $('wLabel').textContent = S.blockSize; wr.min = 4; wr.max = 90; wr.value = st.block; $('wOut').textContent = cm(st.block) + ' (' + fmt(st.block / st.lam) + 'λ)'; }
        document.querySelectorAll('[data-rsrc]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.rsrc === st.rsrc ? 'true' : 'false'); });
        $('angOut').textContent = st.ang + '°';
        $('imageLabel').textContent = st.rsrc === 'point' ? S.imgPoint : S.imgPlane;
        $('playBtn').textContent = playing ? S.pause : S.play;
        $('slowBtn').setAttribute('aria-pressed', slow ? 'true' : 'false');
        setLegend();
    }

    function setLegend() {
        var parts = ['<span><i class="swatch" style="background:#ecf8ff;border:1px solid #9bb"></i>' + S.crest + '</span>',
            '<span><i class="swatch" style="background:#0a284a"></i>' + S.trough + '</span>'];
        if (st.mode === 'interference') {
            if (st.showAnti) parts.push('<span><i class="swatch amber"></i>' + S.anti + '</span>');
            if (st.showNode) parts.push('<span><i class="swatch ink"></i>' + S.node + '</span>');
        }
        $('legend').innerHTML = parts.join('');
    }

    document.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.mode); }); });
    $('lam').addEventListener('input', function () { st.lam = +this.value; setWave(); syncUI(); });
    $('d').addEventListener('input', function () {
        st.d = +this.value;
        var mx = (obj.s1.x + obj.s2.x) / 2, my = (obj.s1.y + obj.s2.y) / 2;
        var dx = obj.s2.x - obj.s1.x, dy = obj.s2.y - obj.s1.y, L = Math.hypot(dx, dy) || 1;
        obj.s1.x = mx - dx / L * st.d / 2; obj.s1.y = my - dy / L * st.d / 2;
        obj.s2.x = mx + dx / L * st.d / 2; obj.s2.y = my + dy / L * st.d / 2;
        clampAll(); syncUI();
    });
    document.querySelectorAll('[data-phase]').forEach(function (b) { b.addEventListener('click', function () { st.phase2 = +b.dataset.phase * Math.PI / 180; syncUI(); }); });
    $('src2').addEventListener('change', function () { st.src2 = this.checked; });
    $('showAnti').addEventListener('change', function () { st.showAnti = this.checked; setLegend(); });
    $('showNode').addEventListener('change', function () { st.showNode = this.checked; setLegend(); });
    $('vs').addEventListener('input', function () { st.vs = +this.value / 100; syncUI(); });
    $('swimBtn').addEventListener('click', function () { st.swim = !st.swim; if (st.swim) st.swimDir = obj.chick.x > NX * 0.8 ? -1 : 1; syncUI(); });
    $('homeBtn').addEventListener('click', function () { st.swim = false; obj.chick.x = NX / 2; obj.chick.y = NY / 2; syncUI(); });
    $('showFronts').addEventListener('change', function () { st.showFronts = this.checked; });
    document.querySelectorAll('[data-barrier]').forEach(function (b) { b.addEventListener('click', function () { st.barrier = b.dataset.barrier; buildWalls(); syncUI(); }); });
    $('w').addEventListener('input', function () {
        if (st.barrier === 'gap') st.w = +this.value; else if (st.barrier === 'two') st.sep = +this.value; else st.block = +this.value;
        buildWalls(); syncUI();
    });
    document.querySelectorAll('[data-rsrc]').forEach(function (b) { b.addEventListener('click', function () { st.rsrc = b.dataset.rsrc; clearField(); syncUI(); }); });
    $('ang').addEventListener('input', function () { st.ang = +this.value; buildWalls(); clampAll(); syncUI(); });
    $('showImage').addEventListener('change', function () { st.showImage = this.checked; });
    $('playBtn').addEventListener('click', function () { playing = !playing; syncUI(); });
    $('slowBtn').addEventListener('click', function () { slow = !slow; syncUI(); });
    $('clearBtn').addEventListener('click', clearField);

    // ---- dragging ----
    var drag = null;
    function draggables() {
        if (st.mode === 'interference') return [['s1', 26], ['s2', 26], ['P', 18]];
        if (st.mode === 'doppler') return [['chick', 30], ['A', 18], ['B', 18]];
        if (st.mode === 'reflection') return st.rsrc === 'point' ? [['rchick', 30], ['P', 18]] : [['P', 18]];
        return [['P', 18]];
    }
    function toCell(ev) {
        var r = cv.getBoundingClientRect();
        return { x: (ev.clientX - r.left) / r.width * W / CELL, y: (ev.clientY - r.top) / r.height * H / CELL };
    }
    function hit(p) {
        var list = draggables(), best = null, bd = 1e9;
        list.forEach(function (it) {
            var o = obj[it[0]], d = Math.hypot(o.x - p.x, o.y - p.y) * CELL;
            if (d < it[1] && d < bd) { bd = d; best = it[0]; }
        });
        return best;
    }
    function inPond(o, margin) {
        o.x = Math.max(margin, Math.min(NX - margin, o.x));
        o.y = Math.max(margin, Math.min(NY - margin, o.y));
        if (wallGeom) {
            var s = (o.x - wallGeom.cx) * wallGeom.nx + (o.y - wallGeom.cy) * wallGeom.ny;
            if (s > -margin) { o.x -= (s + margin) * wallGeom.nx; o.y -= (s + margin) * wallGeom.ny; }
        }
        if (st.mode === 'diffraction' && o === obj.P) o.x = Math.max(o.x, NX * 0.36 + 5);
    }
    function clampAll() {
        ['s1', 's2', 'rchick', 'P', 'A', 'B'].forEach(function (k) { inPond(obj[k], 3); });
    }
    cv.addEventListener('pointerdown', function (ev) {
        var p = toCell(ev), k = hit(p);
        if (!k && st.mode !== 'doppler') { k = 'P'; }
        if (!k) return;
        drag = { key: k, dx: obj[k].x - p.x, dy: obj[k].y - p.y };
        if (k === 'P' && !hit(p)) { drag.dx = 0; drag.dy = 0; obj.P.x = p.x; obj.P.y = p.y; inPond(obj.P, 3); }
        if (k === 'chick') st.swim = false;
        cv.setPointerCapture(ev.pointerId);
        cv.classList.add('grabbing');
        syncUI();
        ev.preventDefault();
    });
    cv.addEventListener('pointermove', function (ev) {
        var p = toCell(ev);
        if (!drag) { cv.classList.toggle('grab', !!hit(p)); return; }
        var o = obj[drag.key];
        o.x = p.x + drag.dx; o.y = p.y + drag.dy;
        inPond(o, drag.key === 'chick' || drag.key === 'rchick' ? 4 : 3);
        if (drag.key === 's1' || drag.key === 's2') {
            st.d = Math.round(Math.hypot(obj.s2.x - obj.s1.x, obj.s2.y - obj.s1.y));
            $('d').value = st.d; $('dOut').textContent = cm(st.d) + ' (' + fmt(st.d / st.lam) + 'λ)';
        }
    });
    function endDrag() { drag = null; cv.classList.remove('grabbing'); }
    cv.addEventListener('pointerup', endDrag);
    cv.addEventListener('pointercancel', endDrag);

    // ---- drawing ----
    function renderWater() {
        var d = img.data, sum = 0, cnt = 0, g = gain, p = 0;
        for (var y = 0; y < NY; y++) {
            var i = (y + PAD) * GX + PAD;
            for (var x = 0; x < NX; x++, i++, p += 4) {
                if (wall[i]) {
                    var col = st.mode === 'reflection' ? LAND : STONE;
                    d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = 255;
                    continue;
                }
                var v = u[i];
                sum += v * v; cnt++;
                var t = v * g;
                t = t > 3 ? 1 : t < -3 ? -1 : Math.tanh(t);
                var li = ((t + 1) * 127.5) | 0;
                d[p] = LUT[li * 3]; d[p + 1] = LUT[li * 3 + 1]; d[p + 2] = LUT[li * 3 + 2]; d[p + 3] = 255;
            }
        }
        var rms = Math.sqrt(sum / Math.max(1, cnt));
        var target = Math.max(1.2, Math.min(40, 0.55 / Math.max(rms, 1e-4)));
        gain += (target - gain) * 0.04;
        octx.putImageData(img, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(off, 0, 0, W, H);
    }

    function richText(c, str, x, y, size, align, color) {
        var segs = str.split('*').map(function (s, k) { return { s: s, it: k % 2 === 1 }; });
        function fontOf(sg) { return sg.it ? 'italic ' + size + 'px ' + SERIF : size + 'px ' + SANS; }
        var total = 0;
        segs.forEach(function (sg) { c.font = fontOf(sg); total += c.measureText(sg.s).width; });
        var cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
        c.fillStyle = color || INK; c.textBaseline = 'middle'; c.textAlign = 'left';
        segs.forEach(function (sg) { c.font = fontOf(sg); c.fillText(sg.s, cx, y); cx += c.measureText(sg.s).width; });
    }

    function label(text, x, y, color) {
        ctx.font = '600 15px ' + SANS;
        var w = ctx.measureText(text).width + 12;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        roundRect(ctx, x - w / 2, y - 11, w, 22, 6); ctx.fill();
        ctx.fillStyle = color || INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, x, y + 0.5);
    }
    function roundRect(c, x, y, w, h, r) {
        c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    }

    // A cartoon hen seen from the side, flapping. phase drives the wings, face = +1 (right) or -1.
    function drawChicken(px, py, phase, face, alpha, tag) {
        var s = 1.05;
        ctx.save();
        ctx.globalAlpha = alpha === undefined ? 1 : alpha;
        // splash ring on the water
        var lift = 0.5 + 0.5 * Math.sin(phase);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(px, py + 4, 26 + 6 * (1 - lift), 8 + 2 * (1 - lift), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.translate(px, py - 8);
        ctx.scale(face * s, s);
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        var wingA = -0.2 - 1.1 * lift;
        // far wing
        ctx.save(); ctx.translate(-2, -6); ctx.rotate(wingA - 0.35);
        ctx.fillStyle = '#d9d2c3'; ctx.strokeStyle = '#3b3b3b'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(-12, 0, 15, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
        // tail
        ctx.fillStyle = '#f6f1e4'; ctx.strokeStyle = '#3b3b3b'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(-30, -18); ctx.lineTo(-27, -4); ctx.lineTo(-33, -8); ctx.lineTo(-24, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
        // body
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath(); ctx.ellipse(0, 0, 21, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // head and neck
        ctx.beginPath(); ctx.ellipse(15, -14, 9, 9.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        // comb
        ctx.fillStyle = '#d7263d'; ctx.strokeStyle = '#7a1020'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(11, -24, 3.2, Math.PI, 0); ctx.arc(16, -25.5, 3.6, Math.PI, 0); ctx.arc(21, -23, 3, Math.PI * 1.1, 0.3);
        ctx.lineTo(19, -21); ctx.lineTo(11, -21); ctx.closePath(); ctx.fill(); ctx.stroke();
        // wattle
        ctx.beginPath(); ctx.ellipse(22, -6, 2.6, 4, 0, 0, Math.PI * 2); ctx.fill();
        // beak (opens a little on the down-stroke)
        var open = 1.5 + 2.5 * (1 - lift);
        ctx.fillStyle = '#f2a93b'; ctx.strokeStyle = '#8a5a12';
        ctx.beginPath(); ctx.moveTo(23, -15); ctx.lineTo(31, -13 + open * 0.2); ctx.lineTo(23, -11); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(23, -11); ctx.lineTo(29, -10 + open); ctx.lineTo(23, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
        // eye
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(17.5, -16, 1.8, 0, Math.PI * 2); ctx.fill();
        // near wing
        ctx.save(); ctx.translate(-1, -5); ctx.rotate(wingA);
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#3b3b3b'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(-12, 0, 16, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-22, -1); ctx.lineTo(-10, 1); ctx.moveTo(-20, 3); ctx.lineTo(-9, 4); ctx.stroke();
        ctx.restore();
        ctx.restore();
        if (tag) label(tag, px, py + 26);
    }

    function marker(o, letter, color) {
        var x = o.x * CELL, y = o.y * CELL;
        ctx.save();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff';
        ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 2; ctx.strokeStyle = color;
        ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        label(letter, x + 20, y - 16, color);
    }

    // curve of points whose path difference r1 - r2 equals D (cells), foci s1, s2
    function hyperbola(D, color, dashed, text) {
        var ax = obj.s2.x - obj.s1.x, ay = obj.s2.y - obj.s1.y, d = Math.hypot(ax, ay);
        if (d < 1 || Math.abs(D) >= d - 1e-6) return;
        var ux = ax / d, uy = ay / d, nx = uy, ny = -ux;
        var mx = (obj.s1.x + obj.s2.x) / 2, my = (obj.s1.y + obj.s2.y) / 2;
        var a = D / 2, b = Math.sqrt(d * d / 4 - a * a), tMax = Math.asinh(500 / b);
        ctx.save();
        ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.setLineDash(dashed ? [8, 6] : []);
        ctx.beginPath();
        for (var k = 0; k <= 240; k++) {
            var t = -tMax + 2 * tMax * k / 240;
            var lx = a * Math.cosh(t), ly = b * Math.sinh(t);
            var X = (mx + lx * ux + ly * nx) * CELL, Y = (my + lx * uy + ly * ny) * CELL;
            if (k === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
        }
        ctx.stroke(); ctx.restore();
        if (text) {
            // label where the curve is ~0.55 W away from the midpoint, on the side with more room
            var side = (mx * CELL < W / 2) ? 1 : -1;
            var tt = Math.asinh(Math.min(520 / CELL, 260 / CELL * 1.6) / b) * side * Math.sign(nx || 1);
            var LX = (mx + a * Math.cosh(tt) * ux + b * Math.sinh(tt) * nx) * CELL, LY = (my + a * Math.cosh(tt) * uy + b * Math.sinh(tt) * ny) * CELL;
            if (LX > 20 && LX < W - 20 && LY > 14 && LY < H - 14) label(text, LX, LY, color === AMBER ? '#8a5a00' : INK);
        }
    }

    function lamText(q) {
        var r = Math.round(q * 2) / 2;
        if (r === 0) return '0';
        if (Math.abs(r - Math.round(r)) < 1e-9) return (r === 1 ? '' : String(r)) + 'λ';
        return (2 * r === 1 ? '' : String(2 * r)) + 'λ/2';
    }

    function drawInterferenceOverlay() {
        var d = Math.hypot(obj.s2.x - obj.s1.x, obj.s2.y - obj.s1.y), lam = st.lam;
        var off = st.phase2 / (2 * Math.PI);
        var nMax = Math.ceil(d / lam) + 1, n;
        if (st.showNode && st.src2) {
            for (n = -nMax; n <= nMax; n++) { var D = lam * (n + 0.5 - off); hyperbola(D, INK, true, n + 0.5 - off >= 0 ? lamText(Math.abs(n + 0.5 - off)) : null); }
        }
        if (st.showAnti && st.src2) {
            for (n = -nMax; n <= nMax; n++) { var D2 = lam * (n - off); hyperbola(D2, AMBER, false, n - off >= 0 ? lamText(Math.abs(n - off)) : null); }
        }
    }

    function drawDopplerOverlay() {
        if (!st.showFronts) return;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6; ctx.setLineDash([6, 6]);
        fronts.forEach(function (f) {
            var r = (nStep - f.n) * cph * CELL;
            if (r < 4) return;
            ctx.beginPath(); ctx.arc(f.x * CELL, f.y * CELL, r, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.beginPath(); ctx.arc(f.x * CELL, f.y * CELL, 2.2, 0, Math.PI * 2); ctx.fill();
        });
        ctx.restore();
    }

    function bankPath() {
        // polygon of the pond side of the bank (for clipping)
        var g = wallGeom, dx = -g.ny, dy = g.nx, L = 2000 / CELL;
        var ax = g.cx - dx * L, ay = g.cy - dy * L, bx = g.cx + dx * L, by = g.cy + dy * L;
        ctx.beginPath();
        ctx.moveTo(ax * CELL, ay * CELL); ctx.lineTo(bx * CELL, by * CELL);
        ctx.lineTo((bx - g.nx * L) * CELL, (by - g.ny * L) * CELL); ctx.lineTo((ax - g.nx * L) * CELL, (ay - g.ny * L) * CELL);
        ctx.closePath();
    }

    function drawReflectionOverlay() {
        var g = wallGeom;
        // bank edge
        ctx.save();
        ctx.strokeStyle = '#6f5f3e'; ctx.lineWidth = 3;
        var dx = -g.ny, dy = g.nx, L = 1000 / CELL;
        ctx.beginPath(); ctx.moveTo((g.cx - dx * L) * CELL, (g.cy - dy * L) * CELL); ctx.lineTo((g.cx + dx * L) * CELL, (g.cy + dy * L) * CELL); ctx.stroke();
        ctx.restore();
        if (!st.showImage) return;
        if (st.rsrc === 'point') {
            var c = obj.rchick, s = (c.x - g.cx) * g.nx + (c.y - g.cy) * g.ny;
            var ix = c.x - 2 * s * g.nx, iy = c.y - 2 * s * g.ny;
            // reflected crests: circles about the image, only on the pond side
            ctx.save(); bankPath(); ctx.clip();
            ctx.strokeStyle = 'rgba(255,214,102,0.95)'; ctx.lineWidth = 1.8; ctx.setLineDash([7, 6]);
            var base = (((theta - Math.PI / 2) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) / kWave;
            var dist = Math.hypot(ix - c.x, iy - c.y);
            for (var m = 0; m < 30; m++) {
                var r = base + m * st.lam;
                if (r < dist - 2) continue;
                ctx.beginPath(); ctx.arc(ix * CELL, iy * CELL, r * CELL, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.restore();
            ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.setLineDash([4, 5]); ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(c.x * CELL, c.y * CELL); ctx.lineTo(ix * CELL, iy * CELL); ctx.stroke(); ctx.restore();
            drawChicken(ix * CELL, iy * CELL, theta, -obj.chick.face, 0.45, 'image');
        } else {
            // rays for straight waves travelling in +x
            var hx = g.cx, hy = g.cy;
            var rx = 1 - 2 * g.nx * g.nx, ry = -2 * g.nx * g.ny;      // reflect (1,0)
            ctx.save();
            ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff';
            arrowLine((hx - 120) * CELL, hy * CELL, (hx - 2) * CELL, hy * CELL);
            ctx.strokeStyle = '#FFD166'; ctx.fillStyle = '#FFD166';
            arrowLine(hx * CELL, hy * CELL, (hx + rx * 110) * CELL, (hy + ry * 110) * CELL);
            ctx.setLineDash([7, 6]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.beginPath(); ctx.moveTo(hx * CELL, hy * CELL); ctx.lineTo((hx - g.nx * 100) * CELL, (hy - g.ny * 100) * CELL); ctx.stroke();
            ctx.restore();
            var i = Math.abs(st.ang);
            label(S.normal, (hx - g.nx * 100) * CELL, (hy - g.ny * 100) * CELL - 16);
            label(S.incAngle + ' ' + i + '°', (hx - 70) * CELL, hy * CELL + 22);
            label(S.refAngle + ' ' + i + '°', (hx + rx * 80) * CELL, (hy + ry * 80) * CELL + (ry >= 0 ? 24 : -24), '#8a5a00');
        }
    }
    function arrowLine(x1, y1, x2, y2) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        var a = Math.atan2(y2 - y1, x2 - x1), L = 14;
        ctx.beginPath(); ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - L * Math.cos(a - 0.4), y2 - L * Math.sin(a - 0.4));
        ctx.lineTo(x2 - L * Math.cos(a + 0.4), y2 - L * Math.sin(a + 0.4));
        ctx.closePath(); ctx.fill();
    }

    function drawScene() {
        renderWater();
        var m = st.mode;
        if (m === 'interference') {
            drawInterferenceOverlay();
            drawChicken(obj.s1.x * CELL, obj.s1.y * CELL, theta, 1, 1, S.S1);
            drawChicken(obj.s2.x * CELL, obj.s2.y * CELL, theta + st.phase2, 1, st.src2 ? 1 : 0.55, S.S2);
            marker(obj.P, 'P', INK);
            if (st.src2) {
                ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.setLineDash([3, 5]); ctx.lineWidth = 1.3;
                ctx.beginPath(); ctx.moveTo(obj.s1.x * CELL, obj.s1.y * CELL); ctx.lineTo(obj.P.x * CELL, obj.P.y * CELL);
                ctx.lineTo(obj.s2.x * CELL, obj.s2.y * CELL); ctx.stroke(); ctx.restore();
            }
        } else if (m === 'doppler') {
            drawDopplerOverlay();
            marker(obj.A, 'A', BLUE); marker(obj.B, 'B', ORANGE);
            drawChicken(obj.chick.x * CELL, obj.chick.y * CELL, theta, obj.chick.face, 1);
        } else if (m === 'diffraction') {
            marker(obj.P, 'P', INK);
        } else {
            drawReflectionOverlay();
            if (st.rsrc === 'point') drawChicken(obj.rchick.x * CELL, obj.rchick.y * CELL, theta, 1, 1);
            else {
                ctx.save(); ctx.fillStyle = '#7a5c3a'; ctx.fillRect(0, 0, 10, H); ctx.restore();
            }
            marker(obj.P, 'P', INK);
        }
        if (m === 'diffraction') { ctx.save(); ctx.fillStyle = '#7a5c3a'; ctx.fillRect(0, 0, 10, H); ctx.restore(); }
        if (!playing) label('Paused', W - 60, 24);
    }

    // ---- graph of water level at the markers ----
    function drawGraph() {
        var c = gctx;
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, GW, GH);
        var x0 = 150, x1 = GW - 30, mid = GH / 2 + 6, amp = GH / 2 - 30;
        var traces = st.mode === 'doppler' ? [['A', BLUE], ['B', ORANGE]] : [['P', INK]];
        var mx = 1e-6;
        traces.forEach(function (tr) { var h = hist[tr[0]]; for (var i = 0; i < HN; i++) mx = Math.max(mx, Math.abs(h[i])); });
        c.strokeStyle = '#c9ced2'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(x0, mid); c.lineTo(x1, mid); c.stroke();
        c.beginPath(); c.moveTo(x0, mid - amp); c.lineTo(x0, mid + amp); c.stroke();
        richText(c, S.levelAt + ' ' + traces.map(function (t) { return t[0]; }).join(' and '), 18, 22, 15, 'left', INK);
        richText(c, S.past, x0, GH - 12, 13, 'left', MUTED);
        richText(c, S.now, x1, GH - 12, 13, 'right', MUTED);
        richText(c, '+', x0 - 14, mid - amp + 4, 15, 'center', MUTED);
        richText(c, '−', x0 - 14, mid + amp - 4, 15, 'center', MUTED);
        traces.forEach(function (tr) {
            var h = hist[tr[0]];
            c.strokeStyle = tr[1]; c.lineWidth = 2.4; c.beginPath();
            for (var k = 0; k < HN; k++) {
                var v = h[(hPos + k) % HN];
                var X = x0 + (x1 - x0) * k / (HN - 1), Y = mid - v / mx * amp;
                if (k === 0) c.moveTo(X, Y); else c.lineTo(X, Y);
            }
            c.stroke();
            richText(c, tr[0], 40 + (tr[0] === 'B' ? 40 : 0), GH / 2 + 18, 16, 'left', tr[1]);
        });
    }

    // ---- readouts ----
    function setReadout(items, note) {
        $('readout').innerHTML = items.map(function (it) { return '<p><span>' + it[0] + '</span><strong>' + it[1] + '</strong></p>'; }).join('') +
            '<p class="note">' + (note || '') + '</p>';
    }
    var roTimer = 0;
    function updateReadout() {
        var m = st.mode;
        if (m === 'interference') {
            var r1 = Math.hypot(obj.P.x - obj.s1.x, obj.P.y - obj.s1.y), r2 = Math.hypot(obj.P.x - obj.s2.x, obj.P.y - obj.s2.y);
            var q = (r1 - r2) / st.lam + st.phase2 / (2 * Math.PI);
            var e = Math.abs(q - Math.round(q)), verdict;
            if (!st.src2) verdict = S.single;
            else if (e < 0.12) verdict = S.maxv; else if (e > 0.38) verdict = S.minv; else verdict = S.mid;
            setReadout([[S.r1 + ', ' + S.r2, cm(r1) + ', ' + cm(r2)], [S.dr, fmt(Math.abs(r1 - r2) / st.lam, 2) + 'λ'], [S.dOverL, fmt(Math.hypot(obj.s2.x - obj.s1.x, obj.s2.y - obj.s1.y) / st.lam, 2)]], verdict);
        } else if (m === 'doppler') {
            var fa = measuredRatio('A'), fb = measuredRatio('B');
            setReadout([[S.vNow, Math.round(vMeas / cph * 100) + '% ' + S.speedOfWave], [S.fA, fa ? fmt(fa, 2) + ' ' + S.f0 : '–'], [S.fB, fb ? fmt(fb, 2) + ' ' + S.f0 : '–']], S.dopNote);
        } else if (m === 'diffraction') {
            var val = st.barrier === 'gap' ? st.w : st.barrier === 'two' ? st.sep : st.block;
            var name = st.barrier === 'gap' ? S.w : st.barrier === 'two' ? S.sep : S.block;
            setReadout([[S.lam, cm(st.lam)], [name, cm(val)], [name + '/λ', fmt(val / st.lam, 2)]], S.difNote[st.barrier]);
        } else {
            if (st.rsrc === 'plane') setReadout([[S.lam, cm(st.lam)], [S.incAngle, Math.abs(st.ang) + '°'], [S.refAngle, Math.abs(st.ang) + '°']], S.refNote);
            else {
                var g = wallGeom, s = -((obj.rchick.x - g.cx) * g.nx + (obj.rchick.y - g.cy) * g.ny);
                setReadout([[S.lam, cm(st.lam)], ['Chicken to bank', cm(s)], ['Image to bank', cm(s)]], S.refNotePoint);
            }
        }
    }

    // ---- main loop ----
    function frame() {
        if (playing) {
            // auto swimming in the Doppler mode
            var rate = slow ? 0.5 : 2;
            stepAcc += rate;
            var steps = Math.floor(stepAcc); stepAcc -= steps;
            var ch = obj.chick;
            if (st.mode === 'doppler' && st.swim && !drag && steps > 0) {
                ch.x += st.swimDir * st.vs * cph * steps;
                if (ch.x > NX * 0.88) { ch.x = NX * 0.88; st.swimDir = -1; }
                if (ch.x < NX * 0.12) { ch.x = NX * 0.12; st.swimDir = 1; }
            }
            for (var k = 1; k <= steps; k++) step(k / steps);
            if (steps > 0) {
                var mv = Math.hypot(ch.x - ch.px, ch.y - ch.py) / steps;
                vMeas += (mv - vMeas) * 0.12;
                if (Math.abs(ch.x - ch.px) > 0.05) ch.face = ch.x > ch.px ? 1 : -1;
                ch.px = ch.x; ch.py = ch.y;
            }
            if (steps > 0) {
                hist.P[hPos] = sample(obj.P); hist.A[hPos] = sample(obj.A); hist.B[hPos] = sample(obj.B);
                hPos = (hPos + 1) % HN;
            }
        } else {
            obj.chick.px = obj.chick.x; obj.chick.py = obj.chick.y;
        }
        drawScene();
        drawGraph();
        if (++roTimer % 6 === 0) updateReadout();
        requestAnimationFrame(frame);
    }

    // ---- start ----
    setWave();
    var start = (location.hash || '').slice(1);
    setMode(['interference', 'doppler', 'diffraction', 'reflection'].indexOf(start) >= 0 ? start : 'interference');
    window.addEventListener('hashchange', function () {
        var h = location.hash.slice(1);
        if (h !== st.mode && ['interference', 'doppler', 'diffraction', 'reflection'].indexOf(h) >= 0) setMode(h);
    });
    updateReadout();
    requestAnimationFrame(frame);
})();
