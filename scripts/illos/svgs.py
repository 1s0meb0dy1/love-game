# Векторні ілюстрації-іконки ASK ME: кольори лише через CSS-змінні --s1…--s6, --sd, --sh, --wood,
# тож одна розмітка працює в «Ночі» і «Світанку» та для Пари/Компанії. Рух — класи .bob/.flick/.tw/.clink (лише transform/opacity).
import math, pathlib
# Запуск: python3 scripts/illos/svgs.py — пише SVG у scripts/illos/out і модуль src/ui/illos.js
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'scripts' / 'illos' / 'out'
OUT.mkdir(parents=True, exist_ok=True)

def heart(cx, cy, r, fill, cls=''):
    # серце, вписане в коло радіуса r навколо (cx, cy)
    p = (f'M{cx:.1f} {cy + r * .95:.1f}C{cx - r * 1.55:.1f} {cy - r * .05:.1f} {cx - r * .95:.1f} {cy - r * 1.35:.1f} {cx:.1f} {cy - r * .5:.1f}'
         f'C{cx + r * .95:.1f} {cy - r * 1.35:.1f} {cx + r * 1.55:.1f} {cy - r * .05:.1f} {cx:.1f} {cy + r * .95:.1f}Z')
    c = f' class="{cls}"' if cls else ''
    return f'<path{c} d="{p}" fill="var({fill})"/>'

def spark(cx, cy, r, fill, cls='tw'):
    p = f'M{cx} {cy - r}Q{cx + r * .18} {cy - r * .18} {cx + r} {cy}Q{cx + r * .18} {cy + r * .18} {cx} {cy + r}Q{cx - r * .18} {cy + r * .18} {cx - r} {cy}Q{cx - r * .18} {cy - r * .18} {cx} {cy - r}Z'
    return f'<path class="{cls}" d="{p}" fill="var({fill})"/>'

def conf(x, y, kind, fill, rot=0):
    t = f' transform="rotate({rot} {x} {y})"'
    if kind == 'r': return f'<rect{t} x="{x - 2}" y="{y - 4.5}" width="4" height="9" rx="1.5" fill="var({fill})"/>'
    if kind == 'c': return f'<circle cx="{x}" cy="{y}" r="2.8" fill="var({fill})"/>'
    if kind == 't': return f'<path{t} d="M{x} {y - 4}L{x + 4} {y + 3}H{x - 4}Z" fill="var({fill})"/>'
    return f'<path{t} d="M{x - 6} {y}q3-5 6 0t6 0" fill="none" stroke="var({fill})" stroke-width="2.4" stroke-linecap="round"/>'

import re
TAG = re.compile(r'<(path|rect|circle|ellipse)\b([^>]*?)/>')
def role(m):
    tag, at = m.group(1), m.group(2)
    cls = re.search(r'class="([^"]*)"', at); cls = cls.group(1).split() if cls else []
    at = re.sub(r'\s*class="[^"]*"', '', at)
    fill = re.search(r'fill="var\((--[\w]+)\)"', at); stroke = re.search(r'stroke="var\((--[\w]+)\)"', at)
    op = re.search(r'\bopacity="([\d.]+)"', at)
    if 'fill="none"' in at and stroke:            # уже лінія
        cls.append('k'); c = stroke.group(1); at = at.replace(stroke.group(0), '')
    elif fill and fill.group(1) == '--sd':          # тінь під предметом
        cls.append('x'); c = '--sd'
    elif fill and op and float(op.group(1)) < .6:   # дрібна деталь поверх заливки
        cls.append('x'); c = fill.group(1)
    elif fill:
        cls.append('f'); c = fill.group(1); at = at.replace(fill.group(0), '')
    else:
        return m.group(0)
    cls.append('c-' + c[2:])                         # для 3D: який градієнт брати
    if 'halo' in cls: cls = [k for k in cls if k not in ('f', 'x')]; at += f' fill="var({c})"'
    return f'<{tag} class="{" ".join(cls)}" style="--c:var({c})"{at}/>'
def svg(name, vb, body, label=''):
    body = TAG.sub(role, body)
    (OUT / f'{name}.svg').write_text(f'<svg class="vi" xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" aria-hidden="true" focusable="false">{body}</svg>')

# ── Пара · Легко: молочний коктейль на двох ──
svg('pair-easy', '0 0 96 96', ''.join([
  '<ellipse cx="48" cy="88" rx="15" ry="3.2" fill="var(--sd)" opacity=".35"/>',
  '<path d="M42 42 37 15.5 45 11" fill="none" stroke="var(--s3)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>',
  '<path d="M54 42 59 15.5 51 11" fill="none" stroke="var(--s2)" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>',
  '<path d="M28 40h40l-6.5 37a4 4 0 0 1-4 3.3H38.5a4 4 0 0 1-4-3.3z" fill="var(--s2)"/>',
  '<path d="M31 52h34l-1.3 7.5H32.3zM33.4 66h29.2l-1.2 7H34.6z" fill="var(--s1)" opacity=".55"/>',
  '<path d="M45 80.3h6V86h-6z" fill="var(--s2)"/><rect x="36" y="85" width="24" height="4" rx="2" fill="var(--s2)"/>',
  '<path d="M26 41c0-5 3.5-8 7.5-8 1.2-4.6 5.4-7.5 10-6.6C45.6 22.6 50 21 54 23.6c4.4-.6 8.6 2.4 9.4 7 3.6.5 6.6 3.6 6.6 8.2 0 1.3-1 2.2-2.2 2.2H28.2A2.2 2.2 0 0 1 26 41z" fill="var(--sh)"/>',
  '<path d="M52 24c1.6-4.4 5.2-7 8.4-6.2" fill="none" stroke="var(--s4)" stroke-width="2" stroke-linecap="round"/>',
  '<circle cx="52.5" cy="25.5" r="5.6" fill="var(--s1)"/><circle cx="50.6" cy="23.6" r="1.6" fill="var(--sh)" opacity=".8"/>',
  '<path d="M33 44h4l-3.6 28h-2z" fill="var(--sh)" opacity=".45"/>',
  '<g class="bob">' + heart(20, 24, 5.5, '--s1') + heart(77, 16, 4, '--s3') + '</g>',
  spark(76, 34, 4, '--s3'), spark(17, 46, 3, '--s2'),
]))

# ── Пара · Ближче: лист із сердечком-печаткою ──
svg('pair-close', '0 0 96 96', ''.join([
  '<ellipse cx="48" cy="86" rx="30" ry="3.4" fill="var(--sd)" opacity=".35"/>',
  '<rect x="16" y="38" width="64" height="44" rx="7" fill="var(--s2)"/>',
  '<g class="bob"><rect x="25" y="18" width="46" height="40" rx="5" fill="var(--sh)" stroke="var(--sg)" stroke-width="1.5"/>',
  '<rect x="32" y="27" width="22" height="3.4" rx="1.7" fill="var(--s4)" opacity=".35"/><rect x="32" y="34" width="30" height="3.4" rx="1.7" fill="var(--s4)" opacity=".25"/>',
  heart(62, 29, 4.2, '--s1') + '</g>',
  '<path d="M16 45 48 66 80 45V75a7 7 0 0 1-7 7H23a7 7 0 0 1-7-7z" fill="var(--s2)"/>',
  '<path d="M16 77 41 59M80 77 55 59" stroke="var(--s4)" stroke-width="2" opacity=".22" stroke-linecap="round"/>',
  '<path d="M16 45 48 66 80 45" fill="none" stroke="var(--s4)" stroke-width="2" opacity=".25" stroke-linejoin="round"/>',
  '<circle cx="48" cy="64" r="11" fill="var(--s1)"/>', heart(48, 64.5, 6.2, '--sh'),
  spark(84, 22, 4, '--s3'), spark(12, 28, 3, '--s1'),
]))

# ── Пара · Глибоко: місяць, що тримає серце ──
svg('pair-deep', '0 0 96 96', ''.join([
  '<path d="M41.58 19.09A31 31 0 1 0 74.31 56.5 25 25 0 0 1 41.58 19.09z" fill="var(--s3)"/>',
  '<circle cx="30" cy="60" r="3" fill="var(--sd)" opacity=".18"/><circle cx="24" cy="44" r="2" fill="var(--sd)" opacity=".18"/><circle cx="37" cy="73" r="2.2" fill="var(--sd)" opacity=".18"/>',
  '<g class="bob">' + heart(58, 60, 12, '--s1') + '<path d="M52 54.5c1.6-2.4 4-3 5.6-2.2" fill="none" stroke="var(--sh)" stroke-width="2.2" stroke-linecap="round" opacity=".7"/></g>',
  spark(74, 18, 5, '--sh'), spark(84, 40, 3, '--s2'), spark(66, 82, 3.4, '--s5'),
  '<circle cx="80" cy="64" r="1.8" fill="var(--sh)" class="tw"/><circle cx="20" cy="20" r="1.6" fill="var(--s2)" class="tw"/>',
]))

# ── Компанія · Легко: хлопавка з конфеті ──
cf = [(58, 20, 'r', '--s2', 20), (70, 14, 'c', '--s3', 0), (80, 26, 't', '--s5', 15), (66, 34, 's', '--s4', -20), (84, 44, 'r', '--s6', 60),
      (50, 10, 'c', '--s5', 0), (76, 54, 'c', '--s2', 0), (88, 14, 'r', '--s1', -30), (60, 46, 't', '--s3', 40)]
svg('crew-easy', '0 0 96 96', ''.join([
  '<ellipse cx="34" cy="86" rx="18" ry="3.2" fill="var(--sd)" opacity=".35"/>',
  '<path d="M16 82 34 40l26 26z" fill="var(--s5)"/>',
  '<path d="M23.5 64.5 29 51.6l15.8 15.8-12.9 5.5zM18.6 76l2.6-6 8.6 8.6-6 2.6z" fill="var(--s2)"/>',
  '<ellipse cx="47" cy="53" rx="18.4" ry="6.5" transform="rotate(45 47 53)" fill="var(--sd)" opacity=".55"/>',
  '<g class="pop">' + ''.join(conf(*c) for c in cf) + '</g>',
  spark(44, 26, 5.5, '--s2'), spark(88, 62, 3.5, '--sh'),
]))

# ── Компанія · Ближче: розмова кількох ──
svg('crew-close', '0 0 96 96', ''.join([
  '<path d="M20 16h36a12 12 0 0 1 12 12v10a12 12 0 0 1-12 12H32l-11 8 2-8.6A12 12 0 0 1 8 38V28a12 12 0 0 1 12-12z" fill="var(--s4)"/>',
  '<circle cx="26" cy="33" r="3.4" fill="var(--sh)" class="tw"/><circle cx="38" cy="33" r="3.4" fill="var(--sh)" class="tw" style="animation-delay:.25s"/><circle cx="50" cy="33" r="3.4" fill="var(--sh)" class="tw" style="animation-delay:.5s"/>',
  '<g class="bob"><path d="M76 42H42a12 12 0 0 0-12 12v8a12 12 0 0 0 12 12h22l11 8-2-8.4A12 12 0 0 0 88 62v-8a12 12 0 0 0-12-12z" fill="var(--s1)"/>',
  '<circle cx="51" cy="56" r="2.6" fill="var(--sd)"/><circle cx="66" cy="56" r="2.6" fill="var(--sd)"/><path d="M50 63c4 5 13 5 17 0" fill="none" stroke="var(--sd)" stroke-width="3" stroke-linecap="round"/></g>',
  conf(84, 18, 'r', '--s2', 25), conf(10, 70, 'c', '--s5'), conf(20, 82, 't', '--s3', -15), spark(88, 30, 4, '--s2'),
]))

# ── Компанія · Глибоко: вогнище й маршмелоу ──
svg('crew-deep', '0 0 96 96', ''.join([
  '<ellipse cx="48" cy="86" rx="30" ry="3.6" fill="var(--sd)" opacity=".4"/>',
  '<rect x="20" y="72" width="56" height="9" rx="4.5" transform="rotate(-14 48 76.5)" fill="var(--wood)"/>',
  '<rect x="20" y="72" width="56" height="9" rx="4.5" transform="rotate(14 48 76.5)" fill="var(--wood)"/>',
  '<circle cx="23" cy="83" r="3" fill="var(--sd)" opacity=".35"/><circle cx="73" cy="83" r="3" fill="var(--sd)" opacity=".35"/>',
  '<g class="flick"><path d="M48 18c4 9 15 16 15 31 0 11-7 21-15 21s-15-10-15-21c0-8 4-12 7-17 1 5 3 8 5 9 0-8 1-15 3-23z" fill="var(--s1)"/>',
  '<path d="M48 40c3 6 9 10 9 18 0 7-4 12-9 12s-9-5-9-12c0-4 2-7 4-9 .5 3 2 5 3 5 0-5 1-9 2-14z" fill="var(--s2)"/>',
  '<path d="M48 56c2 3 4 5 4 8 0 3-2 5-4 5s-4-2-4-5c0-3 2-5 4-8z" fill="var(--sh)"/></g>',
  '<path d="M84 34 62 52" stroke="var(--wood)" stroke-width="2.4" stroke-linecap="round"/><rect x="58" y="47" width="10" height="9" rx="3" transform="rotate(-40 63 51.5)" fill="var(--sh)"/>',
  '<circle cx="34" cy="22" r="2" fill="var(--s2)" class="rise"/><circle cx="62" cy="16" r="1.6" fill="var(--s1)" class="rise" style="animation-delay:.8s"/><circle cx="56" cy="30" r="1.4" fill="var(--s2)" class="rise" style="animation-delay:1.6s"/>',
  spark(18, 40, 3.4, '--s6'), spark(80, 18, 3, '--s4'),
]))

# ── Пара · головна: келихи дзенькають під гірляндою ──
bulbs = ''.join(f'<circle class="tw" style="animation-delay:{i * .3:.1f}s" cx="{x}" cy="{y}" r="4.2" fill="var(--s3)"/>' for i, (x, y) in enumerate([(30, 26), (70, 40), (112, 48), (156, 50), (200, 48), (244, 40), (288, 26)]))
def flute(tx, rot, liq):
    return (f'<g transform="translate({tx} 0) rotate({rot} 0 196)">'
            '<path d="M-17 70h34l-3 44c-1 13-7 21-14 21s-13-8-14-21z" fill="var(--sh)" fill-opacity=".3" stroke="var(--sg)" stroke-width="2"/>'
            f'<path d="M-15.4 92h30.8l-1.5 22c-1 11-6 17.5-13.9 17.5S-15.9 125-16.9 114z" fill="var({liq})"/>'
            '<circle cx="-4" cy="110" r="2" fill="var(--sh)" opacity=".75" class="rise"/><circle cx="5" cy="102" r="1.5" fill="var(--sh)" opacity=".75" class="rise" style="animation-delay:.9s"/>'
            '<path d="M-10 76v30" stroke="var(--sh)" stroke-width="3" stroke-linecap="round" opacity=".55"/>'
            '<rect x="-2.2" y="134" width="4.4" height="52" fill="var(--sg)"/><rect x="-18" y="184" width="36" height="6" rx="3" fill="var(--sg)"/></g>')
svg('hero-pair', '8 -14 304 268', ''.join([
  heart(160, 132, 82, '--s1', 'halo'),
  '<path d="M10 14C80 62 240 62 310 14" fill="none" stroke="var(--s4)" stroke-width="2"/>', bulbs,
  '<g class="clink-l">' + flute(128, 7, '--s3') + '</g><g class="clink-r">' + flute(192, -7, '--s3') + '</g>',
  spark(160, 66, 12, '--sh', 'tw'), spark(142, 56, 4, '--s3'), spark(180, 52, 5, '--s2'),
  '<g><rect x="44" y="178" width="20" height="44" rx="5" fill="var(--s2)"/><path class="flick" d="M54 158c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z" fill="var(--s3)"/><circle cx="54" cy="175" r="3" fill="var(--sh)"/></g>',
  '<g><rect x="256" y="190" width="18" height="32" rx="5" fill="var(--s2)"/><path class="flick" style="animation-delay:.4s" d="M265 172c4 6 7 9 7 13a7 7 0 0 1-14 0c0-4 3-7 7-13z" fill="var(--s3)"/><circle cx="265" cy="187" r="2.6" fill="var(--sh)"/></g>',
  '<rect x="20" y="222" width="280" height="6" rx="3" fill="var(--s4)" opacity=".5"/>',
  '<g class="bob">' + heart(40, 104, 13, '--s1') + heart(282, 92, 10, '--s2') + heart(250, 136, 7, '--s1') + heart(78, 140, 6, '--s5') + '</g>',
  '<g class="bob" style="animation-delay:-2s">' + heart(296, 150, 5.5, '--s3') + heart(18, 160, 5, '--s2') + '</g>',
]))

# ── Компанія · головна: карти гри, ковпак, хлопавка, кульки й конфеті ──
cards = ''.join([
  '<g transform="rotate(-16 160 210)"><rect x="118" y="88" width="72" height="104" rx="12" fill="var(--sh)" stroke="var(--sg)" stroke-width="2"/>' + heart(154, 140, 14, '--s5') + '</g>',
  '<g transform="rotate(14 160 210)"><rect x="132" y="88" width="72" height="104" rx="12" fill="var(--sh)" stroke="var(--sg)" stroke-width="2"/><path d="M172 118l-17 24h13l-4 20 18-26h-13z" fill="var(--s1)"/></g>',
  '<g transform="rotate(0 160 210)"><rect x="124" y="80" width="72" height="104" rx="12" fill="var(--sh)"/><rect x="124" y="80" width="72" height="104" rx="12" fill="none" stroke="var(--s4)" stroke-width="3"/>',
  '<path d="M150 120a10 10 0 1 1 15 8.6c-3 1.8-5 3.4-5 7.4" fill="none" stroke="var(--s4)" stroke-width="7" stroke-linecap="round"/><circle cx="160" cy="152" r="4.6" fill="var(--s4)"/></g>',
])
crew_conf = [(40, 40, 'r', '--s2', 20), (78, 22, 'c', '--s3', 0), (110, 46, 's', '--s5', -10), (214, 30, 't', '--s2', 20), (246, 58, 'r', '--s3', -30), (286, 26, 'c', '--s5', 0),
             (300, 100, 's', '--s2', 30), (24, 110, 'c', '--s4', 0), (60, 150, 't', '--s6', -20), (270, 160, 'r', '--s1', 40), (210, 210, 'c', '--s3', 0), (96, 214, 'r', '--s5', -40), (140, 30, 'c', '--s6', 0), (182, 54, 'r', '--s4', 70)]
svg('hero-crew', '8 -14 304 268', ''.join([
  '<circle cx="160" cy="132" r="96" fill="var(--s4)" class="halo"/>',
  '<g class="bob" style="animation-delay:-1s"><ellipse cx="262" cy="92" rx="22" ry="26" fill="var(--s4)"/><path d="M262 118l-4 6h8z" fill="var(--s4)"/><path d="M262 124c-6 14 8 22 0 40" fill="none" stroke="var(--sh)" stroke-width="1.6" opacity=".6"/><ellipse cx="254" cy="82" rx="5" ry="8" fill="var(--sh)" opacity=".35"/></g>',
  '<g class="bob" style="animation-delay:-3s"><ellipse cx="290" cy="122" rx="16" ry="19" fill="var(--s5)"/><path d="M290 141l-3 5h6z" fill="var(--s5)"/><path d="M290 146c5 10-6 16 0 30" fill="none" stroke="var(--sh)" stroke-width="1.6" opacity=".6"/></g>',
  cards,
  '<g transform="rotate(-14 70 120)"><path d="M70 44 98 116H42z" fill="var(--s3)"/><path d="M57 82h26l5 12H52zM50 101h40l4 11H46z" fill="var(--s2)"/><circle cx="70" cy="42" r="9" fill="var(--s5)"/><rect x="40" y="112" width="60" height="9" rx="4.5" fill="var(--s6)"/></g>',
  '<g transform="translate(222 150)"><path d="M0 70 16 32l22 22z" fill="var(--s6)"/><path d="M6 56 10.6 45 24 58.4 13 63z" fill="var(--s2)"/></g>',
  '<g class="pop">' + ''.join(conf(*c) for c in crew_conf) + '</g>',
  spark(234, 150, 9, '--s2'), spark(30, 196, 6, '--sh'), spark(196, 70, 5, '--s2'),
  '<rect x="20" y="226" width="280" height="6" rx="3" fill="var(--sd)" opacity=".5"/>',
]))
print('ok', sorted(p.name + ' ' + str(p.stat().st_size) for p in OUT.iterdir()))

# ── Модуль для застосунку: розмітка 8 ілюстрацій + спільні градієнти й фільтр «3D глянець» ──
V = ['s1', 's2', 's3', 's4', 's5', 's6', 'sh', 'sg', 'wood']
def lg(v):
    st = [(0, f'color-mix(in srgb,var(--{v}),#fff 58%)'), (.42, f'var(--{v})'), (1, f'color-mix(in srgb,var(--{v}),#000 42%)')]
    return f'<linearGradient id="g3-{v}" x1="0" y1="0" x2=".3" y2="1">' + ''.join(f'<stop offset="{o}" style="stop-color:{c}"/>' for o, c in st) + '</linearGradient>'
DEFS = ''.join(lg(v) for v in V) + (
    '<filter id="bev3" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">'
    '<feGaussianBlur in="SourceAlpha" stdDeviation="1.5" result="b"/>'
    '<feSpecularLighting in="b" surfaceScale="2.8" specularConstant="1.05" specularExponent="20" lighting-color="#fff" result="sp"><feDistantLight azimuth="225" elevation="50"/></feSpecularLighting>'
    '<feComposite in="sp" in2="SourceAlpha" operator="in" result="spi"/>'
    '<feOffset in="SourceAlpha" dx="-1.3" dy="-1.8" result="o"/>'
    '<feComposite in="SourceAlpha" in2="o" operator="out" result="edge"/>'
    '<feGaussianBlur in="edge" stdDeviation=".9" result="eb"/>'
    '<feFlood flood-color="#000" flood-opacity=".38"/><feComposite in2="eb" operator="in"/><feComposite in2="SourceAlpha" operator="in" result="ish"/>'
    '<feMerge result="base"><feMergeNode in="SourceGraphic"/><feMergeNode in="ish"/></feMerge>'
    '<feComposite in="base" in2="spi" operator="arithmetic" k2="1" k3=".6"/></filter>')
import json
mod = ['// Згенеровано scripts/illos/svgs.py — не редагуйте вручну.',
       '// Векторні 3D-ілюстрації «Побачення / Вечірка»: кольори з CSS-змінних --s1…--s6/--sd/--sh/--sg/--wood (styles.css, html[data-aud]),',
       '// об\'єм — градієнти g3-* і фільтр bev3 з ILLO_DEFS (вставляється один раз у index.html). Розмітка статична, без даних користувача.',
       'export const ILLOS = {']
for f in sorted(OUT.glob('*.svg')):
    mod.append(f'    {json.dumps(f.stem)}: {json.dumps(f.read_text())},')
mod += ['};', f'export const ILLO_DEFS = {json.dumps(DEFS)};', '']
(ROOT / 'src' / 'ui' / 'illos.js').write_text('\n'.join(mod))
print('illos.js', (ROOT / 'src' / 'ui' / 'illos.js').stat().st_size)
