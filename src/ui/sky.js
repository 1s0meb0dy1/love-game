// Живий фон «Побачення / Вечірка» на canvas у .bg-room.
// Пара (html[data-aud=pair]): сердечка спливають угору + м'яке боке свічок. Компанія (crew): конфеті падає й крутиться.
// Економія: 30 кадрів/с, DPR ≤ 1.5, пауза у фоновій вкладці та при html.fx-paused;
// «менше руху» (prefers-reduced-motion) і html.fx-lite — один нерухомий кадр без анімації.
// Кольори беруться з токенів --sky-acc-rgb / --sky-gold-rgb / --sky-dust-rgb (styles.css), тож тема й аудиторія змінюються без перезапуску.

const SKY_HEART = (c, x, y, r) => { c.beginPath(); c.moveTo(x, y + r * .9); c.bezierCurveTo(x - r * 1.6, y - r * .1, x - r * .8, y - r * 1.3, x, y - r * .45); c.bezierCurveTo(x + r * .8, y - r * 1.3, x + r * 1.6, y - r * .1, x, y + r * .9); c.fill(); };
const SKY_CONF = ['#FFA94D', '#FFE066', '#4FE0B6', '#6FB7FF', '#FF7AB8', '#A58BFF'];
const SKY_CONF_L = ['#C25400', '#A87C00', '#0E8A6A', '#1F5FD6', '#C2246F', '#6A44D6'];
const skyRnd = (a, b) => a + Math.random() * (b - a);

export function skyStart(cv) {
    if (!cv || typeof window === 'undefined' || !cv.getContext) return () => {};
    const cx = cv.getContext('2d');
    if (!cx) return () => {};
    const root = document.documentElement;
    const rm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let W = 0, H = 0, raf = 0, last = 0, modeT = 0, mode = '', hearts = [], bokeh = [], conf = [], dust = [];
    let col = { acc: '255 127 160', gold: '255 203 138', dust: '255 214 226', light: false };

    const still = () => (rm && rm.matches) || root.classList.contains('fx-lite');
    const paused = () => document.hidden || root.classList.contains('fx-paused');
    const readCols = () => {
        const cs = getComputedStyle(root), g = (n, d) => (cs.getPropertyValue(n).trim() || d);
        col = { acc: g('--sky-acc-rgb', col.acc), gold: g('--sky-gold-rgb', col.gold), dust: g('--sky-dust-rgb', col.dust), light: root.getAttribute('data-theme') === 'light' };
    };
    function size() {
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        W = window.innerWidth; H = window.innerHeight;
        cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const n = Math.min(W * H, 1600 * 1000) / 1e4; // на великих екранах щільність не росте безмежно
        hearts = Array.from({ length: Math.round(n * .5) }, () => ({ x: skyRnd(0, W), y: skyRnd(0, H), r: Math.random() < .2 ? skyRnd(6, 9) : skyRnd(2.5, 5), v: skyRnd(5, 12), sw: skyRnd(6, 18), ph: skyRnd(0, 6.28), a: skyRnd(.18, .5), g: Math.random() < .3 }));
        bokeh = Array.from({ length: 9 }, () => ({ x: skyRnd(0, W), y: skyRnd(0, H), r: skyRnd(18, 46), v: skyRnd(1.5, 4), ph: skyRnd(0, 6.28), a: skyRnd(.05, .12), g: Math.random() < .5 }));
        conf = Array.from({ length: Math.round(n * .7) }, (_, i) => ({ x: skyRnd(0, W), y: skyRnd(0, H), w: skyRnd(3, 5), h: skyRnd(6, 10), sh: i % 4, c: i % SKY_CONF.length, v: skyRnd(10, 22), rot: skyRnd(0, 6.28), vr: skyRnd(-1.6, 1.6), fl: skyRnd(1.5, 4), ph: skyRnd(0, 6.28), sw: skyRnd(8, 22), a: skyRnd(.45, .8) }));
        dust = Array.from({ length: Math.round(n * .5) }, () => ({ x: skyRnd(0, W), y: skyRnd(0, H), r: skyRnd(.4, 1.1), a: skyRnd(.2, .6), sp: skyRnd(.5, 1.6), ph: skyRnd(0, 6.28) }));
    }
    // менше руху посередині екрана, де картки й текст
    const band = (y) => .5 + .5 * Math.abs(1 - 2 * y / H);
    function draw(t, st) {
        const k = Math.min(1, (performance.now() - modeT) / 700), L = col.light;
        cx.clearRect(0, 0, W, H);
        for (const d of dust) { const a = st ? d.a : d.a * (.5 + .5 * Math.sin(t * d.sp + d.ph)); cx.fillStyle = `rgb(${col.dust} / ${a * .6})`; cx.beginPath(); cx.arc(d.x, d.y, d.r, 0, 6.283); cx.fill(); }
        if (mode !== 'crew') {
            for (const b of bokeh) {
                const y = ((b.y - (st ? 0 : t * b.v)) % (H + 100) + H + 100) % (H + 100) - 50, x = b.x + Math.sin(t * .2 + b.ph) * 10;
                const c = b.g ? col.gold : col.acc, a = b.a * k * (L ? 1.4 : 1) * (st ? 1 : .75 + .25 * Math.sin(t * .8 + b.ph));
                const gr = cx.createRadialGradient(x, y, 0, x, y, b.r);
                gr.addColorStop(0, `rgb(${c} / ${a})`); gr.addColorStop(.7, `rgb(${c} / ${a * .5})`); gr.addColorStop(1, `rgb(${c} / 0)`);
                cx.fillStyle = gr; cx.beginPath(); cx.arc(x, y, b.r, 0, 6.283); cx.fill();
            }
            for (const h of hearts) {
                const y = ((h.y - (st ? 0 : t * h.v)) % (H + 40) + H + 40) % (H + 40) - 20, x = h.x + (st ? 0 : Math.sin(t * .6 + h.ph) * h.sw);
                const life = Math.max(0, Math.min(1, (H + 20 - y) / 120, (y + 20) / 160));
                cx.fillStyle = `rgb(${h.g ? col.gold : col.acc} / ${h.a * k * band(y) * life * (L ? .8 : 1)})`;
                SKY_HEART(cx, x, y, h.r);
            }
        } else {
            const pal = L ? SKY_CONF_L : SKY_CONF;
            for (const p of conf) {
                const y = ((p.y + (st ? 0 : t * p.v)) % (H + 30) + H + 30) % (H + 30) - 15, x = p.x + (st ? 0 : Math.sin(t * .7 + p.ph) * p.sw);
                const rot = p.rot + (st ? 0 : t * p.vr), flip = st ? .8 : Math.cos(t * p.fl + p.ph);
                cx.save(); cx.translate(x, y); cx.rotate(rot); cx.scale(1, Math.abs(flip) * .85 + .15);
                cx.globalAlpha = p.a * k * band(y) * (L ? .75 : 1); cx.fillStyle = pal[p.c];
                if (p.sh === 0) cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                else if (p.sh === 1) { cx.beginPath(); cx.arc(0, 0, p.w * .7, 0, 6.283); cx.fill(); }
                else if (p.sh === 2) { cx.beginPath(); cx.moveTo(0, -p.w); cx.lineTo(p.w, p.w * .8); cx.lineTo(-p.w, p.w * .8); cx.closePath(); cx.fill(); }
                else { cx.strokeStyle = pal[p.c]; cx.lineWidth = 2; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(-p.h * .6, 0); cx.quadraticCurveTo(-p.h * .3, -p.w, 0, 0); cx.quadraticCurveTo(p.h * .3, p.w, p.h * .6, 0); cx.stroke(); }
                cx.restore();
            }
            cx.globalAlpha = 1;
        }
    }
    function frame(now) {
        raf = requestAnimationFrame(frame);
        if (now - last < 33) return;
        last = now; draw(now / 1000, false);
    }
    function sync() {
        cancelAnimationFrame(raf); raf = 0;
        const m = root.getAttribute('data-aud') === 'crew' ? 'crew' : 'pair';
        if (m !== mode) { mode = m; modeT = performance.now(); }
        readCols();
        if (still()) { modeT = 0; draw(0, true); return; }
        if (!paused()) raf = requestAnimationFrame(frame);
    }
    const onResize = () => { size(); sync(); };
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ['data-aud', 'data-theme', 'class'] });
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', sync);
    if (rm && rm.addEventListener) rm.addEventListener('change', sync);
    size(); modeT = performance.now() - 1000; sync();
    return () => { cancelAnimationFrame(raf); mo.disconnect(); window.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', sync); if (rm && rm.removeEventListener) rm.removeEventListener('change', sync); };
}

// Аудиторія вигляду: 'couple' → pair, 'group' → crew. Пам'ятаємо на пристрої, щоб ранній скрипт index.html ставив її до першого кадру.
export const LOOK_KEY = 'askme_look_aud_v1';
export function lookApply(aud) {
    if (typeof document === 'undefined') return;
    const v = aud === 'group' || aud === 'crew' ? 'crew' : 'pair';
    const root = document.documentElement;
    if (root.getAttribute('data-aud') !== v) root.setAttribute('data-aud', v);
    try { localStorage.setItem(LOOK_KEY, v); } catch (e) { /* приватний режим */ }
}
