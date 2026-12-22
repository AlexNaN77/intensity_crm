#!/usr/bin/env python3
"""Recortes para el perchero 3D de la tienda.

uso: python3 recortes.py CARPETA_DE_LA_TIENDA [id id …]

Sin ids hace solo las prendas que faltan o que cambiaron de foto. Con ids las vuelve a hacer.
Lee el catálogo público (nunca el costo), baja cada foto, le quita el fondo, la encuadra, anota dónde
la agarran las pinzas y su color, y escribe:
  images/prendas/{id}-{foto}.webp · js/22-prendas-datos.js · fit/prendas.json
Después hay que crear la copia con huella de js/22-prendas-datos.js y actualizar #fitsArchivos en
index.html, como con cualquier otro js (README de la tienda, «Al editar CSS o JS»).
"""
import json, os, re, subprocess, sys, urllib.request
import numpy as np
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__))
TRABAJO = os.path.join(AQUI, 'trabajo')
# Solo hay foto con modelo: en el perchero cuelgan como foto impresa.
SIN = {7, 188, 189}
# Marca de agua encima de la prenda: centro y radio en la foto.
MARCAS = {80: (636, 637, 24)}


def catalogo(tienda):
    js = open(f'{tienda}/js/01-cloud.js', encoding='utf8').read()
    url = re.search(r'https://\w+\.supabase\.co', js)[0]
    llave = re.search(r'eyJ[\w.-]+|sb_publishable_[\w-]+', js)[0]

    def pide(ruta):
        q = urllib.request.Request(f'{url}/rest/v1/{ruta}', headers={'apikey': llave, 'Authorization': f'Bearer {llave}'})
        return json.load(urllib.request.urlopen(q, timeout=30))
    tipos = {t['id']: t['name'] for t in pide('garment_types?select=id,name')}
    return [{**p, 'tipo': tipos.get(p['garment_type_id'], ''), 'foto': clave(p['photo'], p['id'])}
            for p in pide('products?select=id,name,piece_name,photo,garment_type_id&order=id') if p['photo']]


def clave(foto, i):
    k = re.search(r'_([a-z0-9]+)\.\w+$', foto)
    return k[1] if k else str(i)


def caja(a, r):
    for eje in (0, 1):
        p = np.pad(a, [(r + 1, r) if i == eje else (0, 0) for i in range(a.ndim)], mode='edge')
        c, n = np.cumsum(p, axis=eje), a.shape[eje]
        a = (np.take(c, range(2 * r + 1, 2 * r + 1 + n), axis=eje) - np.take(c, range(n), axis=eje)) / (2 * r + 1)
    return a


def suave(a, r):
    for _ in range(3):
        a = caja(a, r)
    return a


def principal(A):
    """Solo la pieza más grande: fuera marcas de agua y sombras sueltas."""
    h, w = A.shape
    k = 4
    s = A[:h // k * k, :w // k * k].reshape(h // k, k, w // k, k).max((1, 3)) > .35
    grupo, n, tam = np.zeros(s.shape, int), 0, [0]
    for y0, x0 in zip(*np.nonzero(s)):
        if grupo[y0, x0]:
            continue
        n += 1
        pila, c = [(y0, x0)], 0
        grupo[y0, x0] = n
        while pila:
            y, x = pila.pop()
            c += 1
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                v, u = y + dy, x + dx
                if 0 <= v < s.shape[0] and 0 <= u < s.shape[1] and s[v, u] and not grupo[v, u]:
                    grupo[v, u] = n
                    pila.append((v, u))
        tam.append(c)
    m = np.isin(grupo, [i for i in range(1, n + 1) if tam[i] >= max(tam) * .04])
    d = m.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            d |= np.roll(np.roll(m, dy, 0), dx, 1)
    grande, sale = np.kron(d, np.ones((k, k), bool)), np.zeros(A.shape, bool)
    sale[:grande.shape[0], :grande.shape[1]] = grande
    return sale


def pinzas(A, tipo):
    """Puntos (x, y) donde agarran las dos pinzas, en fracción del recorte."""
    h, w = A.shape
    top = np.where((A > .5).any(0), (A > .5).argmax(0), h)
    cols = np.nonzero((A[:max(3, int(h * .045))] > .5).any(0))[0]
    cx = (cols[0] + cols[-1]) / 2 if len(cols) else w / 2
    bw = cols[-1] - cols[0] if len(cols) else w * .3
    if re.search('gorra|beanie', tipo, re.I):
        return [cx / w, top[int(cx)] / h] * 2
    if re.search('pant|jogger|short', tipo, re.I):
        lo, hi = bw * .26, bw * .44
    elif re.search('hoodie', tipo, re.I):
        lo, hi = bw * .18, bw * .42
    else:
        lo, hi = w * .13, w * .30
    r = []
    for lado in (-1, 1):
        xs = np.arange(int(lo), int(hi) + 1) * lado + cx
        xs = xs[(xs >= 2) & (xs < w - 2)].astype(int)
        t = np.array([top[x - 1:x + 2].max() for x in xs])
        x = xs[t <= t.min() + 2]
        x = x[len(x) // 2]
        r += [x / w, top[x] / h]
    return r


def borra(C, cx, cy, r):
    """Rellena la marca con lo que la rodea y le devuelve el grano de la tela."""
    y0, x0 = cy - r - 8, cx - r - 8
    P = C[y0:cy + r + 8, x0:cx + r + 8].copy()
    g = P.mean(2)
    yy, xx = np.mgrid[:P.shape[0], :P.shape[1]] - (r + 8)
    lejos = np.hypot(yy, xx)
    m = (lejos < r) & (g > np.median(g[(lejos < r + 6) & (lejos >= r)]) + 7)
    for _ in range(3):
        m |= np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1)
    m &= lejos < r + 4
    Q = P.copy()
    Q[m] = np.median(P[~m & (lejos < r + 8)], 0)
    for _ in range(900):
        V = (np.roll(Q, 1, 0) + np.roll(Q, -1, 0) + np.roll(Q, 1, 1) + np.roll(Q, -1, 1)) / 4
        Q[m] = V[m]
    Q[m] += np.random.default_rng(3).normal(0, 2.2, (int(m.sum()), 1))
    C[y0:cy + r + 8, x0:cx + r + 8] = Q.clip(0, 255)
    return C


def recorta(p, tienda):
    n = f"{p['id']}-{p['foto']}"
    f = f'{TRABAJO}/png/{n}.png'
    if not os.path.exists(f):
        return None
    C = np.asarray(Image.open(f'{TRABAJO}/fotos/{n}.jpg').convert('RGB'), float)
    A = np.asarray(Image.open(f).convert('RGBA').split()[3], float) / 255
    if p['id'] in MARCAS:
        C = borra(C.copy(), *MARCAS[p['id']])
    A = A * principal(A)
    # El borde trae mezclado el color del fondo: se le resta para que no quede halo.
    libre = (A < .02).astype(float)
    B = suave(C * libre[..., None], 14) / (suave(libre, 14) + 1e-4)[..., None]
    borde, F = (A > .02) & (A < .985), C.copy()
    F[borde] = np.clip((C - (1 - A[..., None]) * B) / np.maximum(A, .12)[..., None], 0, 255)[borde]
    A = np.clip((A - .14) / .78, 0, 1)
    ys, xs = np.nonzero(A > .04)
    corte = np.s_[max(0, ys.min() - 2):ys.max() + 3, max(0, xs.min() - 2):xs.max() + 3]
    F, A = F[corte], A[corte]
    q = F[A > .97]
    d = np.abs(q - np.median(q, 0)).sum(1)
    color = np.median(q[d <= np.percentile(d, 60)], 0).astype(int)
    im = Image.fromarray(np.dstack([F, A * 255]).round().astype('uint8'), 'RGBA')
    im.save(f'{tienda}/images/prendas/{n}.webp', quality=84, alpha_quality=92, method=6)
    return [p['foto'], im.width, im.height, *(round(float(v), 3) for v in pinzas(A, p['tipo'])), '%02x%02x%02x' % tuple(color)]


def lugar(tipo):
    return 'gorra' if re.search('gorra|beanie', tipo, re.I) else 'abajo' if re.search('pant|short|jogger', tipo, re.I) else 'arriba'


def main():
    if len(sys.argv) < 2 or not os.path.exists(f'{sys.argv[1]}/js/01-cloud.js'):
        sys.exit(__doc__)
    tienda, ids = sys.argv[1].rstrip('/'), set(map(int, sys.argv[2:]))
    datos = f'{tienda}/js/22-prendas-datos.js'
    t = open(datos, encoding='utf8').read() if os.path.exists(datos) else '= {}\n;'
    indice = {int(k): v for k, v in json.loads(t[t.index('= {') + 2:t.rindex(';')]).items()}
    todas = catalogo(tienda)
    haz = [p for p in todas if p['id'] not in SIN and (p['id'] in ids if ids else indice.get(p['id'], [''])[0] != p['foto'])]
    print(len(todas), 'prendas,', len(haz), 'por recortar')
    for d in (f'{TRABAJO}/fotos', f'{tienda}/images/prendas'):
        os.makedirs(d, exist_ok=True)
    for p in haz:
        f = f"{TRABAJO}/fotos/{p['id']}-{p['foto']}.jpg"
        if not os.path.exists(f):
            urllib.request.urlretrieve(p['photo'], f)
    if haz:
        subprocess.run(['node', 'quita-fondo.mjs', TRABAJO], cwd=AQUI, check=True)
    for p in haz:
        r = recorta(p, tienda)
        print(p['id'], p['piece_name'] or p['name'], r[1:3] if r else 'sin recorte')
        if r:
            indice[p['id']] = r
    open(datos, 'w', encoding='utf8').write(
        '/* Recortes de images/prendas: id → [foto, ancho, alto, pinza izquierda x y, pinza derecha x y, color].\n'
        '   Lo genera herramientas/recortes/recortes.py. Si la foto de una prenda cambia, su recorte deja de usarse. */\n'
        'const PRENDAS_3D = ' + json.dumps(indice, separators=(',', ':')) + ';\n')
    if os.path.isdir(f'{tienda}/fit'):
        previa = {p['id']: [f"{p['id']}-{r[0]}", r[1], r[2], *r[3:7], lugar(p['tipo']), (p['piece_name'] or p['name'].split('·')[-1]).strip()]
                  for p in todas if (r := indice.get(p['id']))}
        json.dump(previa, open(f'{tienda}/fit/prendas.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
    print('listo,', len(indice), 'recortes')


if __name__ == '__main__':
    main()
