/* ====== EL PERCHERO · prendas colgadas en 3D ======
   Las fotos ya recortadas (images/prendas) cuelgan de una barra olímpica con pinzas.
   Aquí sí hay 3D en vivo, pero sin librería: una sola malla para todas las prendas,
   una textura de 480 px por prenda y solo las que se ven. El volumen sale de la
   silueta; la barra, las pinzas y su reflejo se calculan en el shader.
   La física: resorte en la barra, péndulo por prenda y tela que llega tarde al giro.

   const perchero = IntensityPerchero.crear(canvas, { recorte, alCambiar, alTocar, alPintar })
   perchero.pon({ id, prendas: [ids], i, x, y, alto, paso, cuelga, r, zona })   una barra
   recorte(id) → { src, w, h, pinzas: [x, y, x, y], foto }   el id 0 es un gancho vacío
   Sin WebGL 2 devuelve null y quien lo usa muestra las fotos quietas. */
const IntensityPerchero = (() => {
  'use strict';

  const TAU = Math.PI * 2, CAM = 1100, COLS = 36, FILAS = 54;
  const calmado = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* Una prenda sin recorte cuelga como foto impresa: nunca falta nada en la barra. */
  function imprime(img) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = 330, H = c.height = 430, m = 11;
    x.fillStyle = '#f1ede4'; x.fillRect(0, 0, W, H);
    const w = W - m * 2, h = H - m * 2, k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, (img.width - sw) / 2, (img.height - sh) * .3, sw, sh, m, m, w, h);
    return c;
  }

  /* ---------- shaders ---------- */
  const COMUN = `#version 300 es
precision highp float;
uniform vec2 uVista, uCentro; uniform vec4 uPos, uMov; uniform float uCam;
vec3 cuelga(vec3 p, float baja){
  float g = mix(uMov.x, uMov.y, baja), c = cos(g), s = sin(g);
  p = vec3(p.x*c + p.z*s, p.y, p.z*c - p.x*s);
  c = cos(uMov.z); s = sin(uMov.z);
  return vec3(p.x*c - p.y*s, p.x*s + p.y*c, p.z)*uPos.w + uPos.xyz;
}
vec4 camara(vec3 p){
  float k = 1. - p.z/uCam; vec2 c = (p.xy - uCentro + k*(uCentro - uVista*.5))/(uVista*.5);
  return vec4(c.x, -c.y, -p.z/4000.*k, k);
}`;
  const TELA_V = `${COMUN}
in vec2 a; uniform vec4 uCaja; uniform vec3 uForma; uniform float uSombra; uniform sampler2D uTex; out vec2 uv; out vec3 n;
/* Silueta desenfocada con filtro B-spline: da el volumen sin escalones. */
float bulto(vec2 q){
  vec2 s = vec2(textureSize(uTex, 5)), p = q*s - .5, f = fract(p), g = 1. - f, w0 = g*g*g, w3 = f*f*f;
  vec2 w1 = 4. - 6.*f*f + 3.*w3, w2 = 6. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3;
  p += .5 - f; vec2 h0 = (p - 1. + w1/g0)/s, h1 = (p + 1. + w3/g1)/s; g0 /= 6.; g1 /= 6.;
  float k = g0.y*(g0.x*textureLod(uTex,h0,5.).a + g1.x*textureLod(uTex,vec2(h1.x,h0.y),5.).a)
          + g1.y*(g0.x*textureLod(uTex,vec2(h0.x,h1.y),5.).a + g1.x*textureLod(uTex,h1,5.).a);
  return smoothstep(.10, .92, k);
}
vec3 punto(vec2 q){
  float t = q.y*q.y, z = uSombra > 0. ? 0. : bulto(q)*uForma.x*uForma.y - step(uForma.y, 0.)*2.;
  z += (sin(q.y*4.6 + q.x*2.2 + uMov.w)*.55 + sin(q.x*6. - uMov.w*.7)*.45)*t*uForma.x*.16;
  return cuelga(vec3(uCaja.xy + q*uCaja.zw + vec2(uForma.z*t, 0.), z), t);
}
void main(){
  uv = uSombra > 0. ? a*1.36 - .18 : a;
  vec3 p = punto(uv); n = vec3(0.,0.,1.);
  if (uSombra > 0.) { p.xy += vec2(.10,.13)*uSombra; p.z = uPos.z - 60.; }
  else { vec2 e = vec2(.03,0.); n = normalize(cross(punto(uv+e.xy)-p, punto(uv+e.yx)-p)); }
  gl_Position = camara(p);
}`;
  const TELA_F = `#version 300 es
precision highp float;
in vec2 uv; in vec3 n; uniform sampler2D uTex; uniform float uSombra, uLuz, uAlfa; uniform vec3 uForma; out vec4 o;
void main(){
  if (uSombra > 0.) {
    vec2 b = smoothstep(vec2(-.16), vec2(.03), uv)*smoothstep(vec2(1.16), vec2(.97), uv);
    o = vec4(0.,0.,0., textureLod(uTex, uv, 5.2).a*b.x*b.y*.72*uAlfa); return;
  }
  vec4 t = texture(uTex, uv, -.6);
  if (t.a < .012) discard;
  vec3 m = normalize(n); const vec3 L = vec3(-.42,-.50,.757);
  float e = dot(textureLod(uTex, uv + vec2(.010,.012), 2.2).rgb - textureLod(uTex, uv - vec2(.010,.012), 2.2).rgb, vec3(.33));
  float luz = clamp(dot(normalize(m + vec3(e,e,0.)*.55*abs(m.x)), L)/L.z, 0., 1.4);
  vec3 c = t.rgb*mix(.16, 1., luz);
  c += vec3(.95,.11,.05)*pow(1. - abs(m.z), 5.)*max(0., m.x)*.8*t.a;
  if (uForma.y < 0.) c *= .22;
  o = vec4(c*uLuz, t.a)*uAlfa;
}`;
  /* Metal: rectángulo redondeado con curva de cilindro y un estudio de luces reflejado.
     tipo 0 barra · 1 varilla · 2 aro y perno · 3 pinza roja */
  const METAL_V = `${COMUN}
in vec2 a; uniform vec4 uBox; uniform float uZ; out vec2 p; out vec2 mundo;
void main(){ p = (a*2. - 1.)*(uBox.zw + 1.5); vec3 q = cuelga(vec3(uBox.xy + p, uZ), 0.); mundo = q.xy; gl_Position = camara(q); }`;
  const METAL_F = `#version 300 es
precision highp float;
in vec2 p; in vec2 mundo; uniform vec4 uBox; uniform float uTipo, uDpr, uLuz, uAlfa, uRadio; uniform vec4 uMov; out vec4 o;
float h2(vec2 q){ q = fract(q*vec2(.1031,.1130)); q += dot(q, q.yx + 33.33); return fract((q.x + q.y)*q.x*31.7); }
float ruido(vec2 q){ vec2 i = floor(q), f = fract(q); f = f*f*(3. - 2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
float franja(float k, float c, float a){ k = (k - c)/a; return exp(-k*k); }
/* Acero redondo: una tira de luz arriba, relleno suave y un hilo rojo abajo. k va de -1 a 1. */
vec3 acero(float k){
  vec3 c = vec3(.055,.05,.048) + vec3(.30,.285,.27)*franja(k, -.30, .52);
  c += vec3(1.12,1.07,1.)*franja(k, -.46, .125) + vec3(.34,.33,.32)*franja(k, -.08, .07);
  c += vec3(.50,.045,.02)*franja(k, .58, .15);
  return c*(1. - .75*pow(abs(k), 7.));
}
void main(){
  vec2 q = abs(p) - uBox.zw + uRadio;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - uRadio, alfa = clamp(.5 - d*uDpr, 0., 1.);
  if (alfa <= 0.) discard;
  vec3 c; vec2 k = clamp(p/uBox.zw, -.995, .995);
  float x = p.x + uBox.x, vuelta = sin(uMov.x);
  if (uTipo < .5) {
    /* Moleteado en tramos, como una barra de verdad, con magnesia encima. */
    float zona = smoothstep(0., 5., abs(mod(x + 118., 236.) - 118.) - 24.), a = asin(k.y)*uBox.w;
    vec2 g = vec2(x + a, x - a)*1.35;
    c = acero(k.y + sin(g.x)*sin(g.y)*.24*zona);
    float polvo = smoothstep(.50, .84, ruido(vec2(x*.045, 3.))*.6 + ruido(vec2(x*.4, k.y*4.))*.4)*smoothstep(.45,-.8,k.y);
    c = mix(c, vec3(.80,.76,.70)*(.35 + .65*sqrt(1. - k.y*k.y)), polvo*.5);
  } else if (uTipo < 1.5) c = acero(k.y);
  else if (uTipo < 2.5) c = acero(k.x*.92 + vuelta*.3)*vec3(.86,.84,.82)*(1. - .55*pow(abs(k.y), 6.));
  else {
    vec3 n = normalize(vec3(sign(k.x)*pow(abs(k.x), 2.4)*.9 + vuelta, sign(k.y)*pow(abs(k.y), 7.)*.8, .8));
    float d3 = max(0., dot(n, vec3(-.42,-.50,.757)));
    c = vec3(.70,.066,.03)*(.24 + .95*d3) + vec3(1.,.82,.76)*pow(d3, 14.)*.34;
    float ranura = smoothstep(.9, 0., abs(p.y - uBox.w*.28)); c *= 1. - ranura*.6;
    float perno = length(p - vec2(0., -uBox.w*.36)); c = mix(c, vec3(.86,.80,.76)*(.5 + .5*step(p.y, -uBox.w*.36)), smoothstep(1.7,.9,perno)*.85);
  }
  o = vec4(c*uLuz, 1.)*alfa*uAlfa;
}`;
  /* El muro: concreto aparente con juntas, taquetes y una luz de estudio. Se pinta una vez por tamaño. */
  const MURO_V = `#version 300 es
in vec2 a; out vec2 q; void main(){ q = a; gl_Position = vec4(a*2. - 1., 0., 1.); }`;
  const MURO_F = `#version 300 es
precision highp float; in vec2 q; uniform vec2 uVista; uniform vec4 uFoco; uniform float uFuerza; out vec4 o;
float h2(vec2 p){ p = fract(p*vec2(.1031,.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*31.7); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x), mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x), f.y); }
float nube(vec2 p){ float v = 0., k = .5; for (int i = 0; i < 5; i++) { v += ruido(p)*k; p = p*2.03 + 7.1; k *= .5; } return v; }
void main(){
  vec2 p = vec2(q.x, 1. - q.y)*uVista, c = p - vec2(uVista.x*.5, 0.);
  float m = nube(p*.0052 + 3.), v = nube(vec2(p.x*.021, p.y*.0035)), g = ruido(p*.83) - .5, f = ruido(p*2.1) - .5;
  float t = .47 + (m - .5)*.42 + (v - .5)*.20 + g*.055 + f*.05;
  t -= smoothstep(.70, .78, nube(p*.05 + 20.))*.10;
  vec2 paso = vec2(330., 262.), j = abs(mod(c + vec2(paso.x*.5, 92.), paso) - paso*.5); j = paso*.5 - j;
  t *= 1. - .34*smoothstep(1.5, .2, min(j.x, j.y)); t += .07*smoothstep(1., 0., abs(min(j.x, j.y) - 2.2));
  vec2 b = j - vec2(38., 34.); float d = length(b);
  t *= 1. - .40*smoothstep(5.2, 3.6, d); t += .07*smoothstep(1.2, 0., abs(d - 5.1))*step(0., -b.y);
  vec2 l = (p - uFoco.xy)/uFoco.zw; float luz = exp(-dot(l,l)*1.25);
  vec3 col = t*mix(vec3(.93,.80,.72), vec3(1.,.955,.90), luz)*(.075 + luz*1.16)*uFuerza;
  col += vec3(.10,.008,.004)*exp(-dot((q - vec2(1.05,.0))*vec2(1.6,2.2), (q - vec2(1.05,.0))*vec2(1.6,2.2))*1.6);
  o = vec4(col + (h2(p*3.7) - .5)*.012, 1.);
}`;
  const COPIA_F = `#version 300 es
precision mediump float; in vec2 q; uniform sampler2D uTex; out vec4 o; void main(){ o = texture(uTex, q); }`;
  const FONDO_F = `#version 300 es
precision highp float; in vec2 p; in vec2 mundo; uniform vec4 uBox; uniform float uAlfa; out vec4 o;
void main(){ float v = p.y/uBox.w; o = vec4(0.,0.,0., exp(-v*v*3.6)*.6*uAlfa); }`;

  /* ---------- texturas: se cargan al acercarse y se sueltan las más viejas ---------- */
  function almacen(gl, alListo) {
    /* Se guardan pocas para no gastar memoria, pero nunca se suelta una que está a la vista. */
    const lista = new Map(), MAX = innerWidth < 900 ? 22 : 32;
    let bajando = 0, cuadro = 0; const cola = [];
    async function abre(src) {
      const respuesta = await fetch(src);
      if (!respuesta.ok) throw new Error(`${src} ${respuesta.status}`);
      const blob = await respuesta.blob();
      if (window.createImageBitmap) try { return await createImageBitmap(blob, { premultiplyAlpha: 'premultiply' }); } catch { /* opción sin soporte */ }
      const img = new Image(); img.src = URL.createObjectURL(blob);
      try { await img.decode(); } finally { setTimeout(() => URL.revokeObjectURL(img.src), 0); }
      return img;
    }
    function sigue() {
      while (bajando < 4 && cola.length) {
        const item = cola.shift(); bajando++;
        abre(item.src).then(img => {
          if (item.foto) { const hoja = imprime(img); img.close?.(); img = hoja; }
          if (gl.isContextLost() || !lista.has(item.src)) return;
          item.tex = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, item.tex);
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !window.ImageBitmap || !(img instanceof ImageBitmap));
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          img.close?.();
          alListo();
        }).catch(() => { item.falla = true; }).finally(() => { bajando--; sigue(); });
      }
    }
    return {
      pide({ src, foto }, urgente) {
        let item = lista.get(src);
        if (item) { lista.delete(src); lista.set(src, item); item.cuadro = cuadro; return item; }
        item = { src, foto, tex: null, cuadro };
        lista.set(src, item);
        urgente ? cola.unshift(item) : cola.push(item);
        for (const [k, viejo] of lista) {
          if (lista.size <= MAX || cuadro - viejo.cuadro < 3) break;
          if (viejo.tex) gl.deleteTexture(viejo.tex);
          const espera = cola.indexOf(viejo); if (espera >= 0) cola.splice(espera, 1);
          lista.delete(k);
        }
        sigue();
        return item;
      },
      cuadro() { cuadro++; },
      listas: () => [...lista.values()].filter(x => x.tex).map(x => x.src)
    };
  }

  function programa(gl, v, f) {
    const p = gl.createProgram();
    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, codigo); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  function crear(canvas, { recorte, alCambiar = () => {}, alTocar = () => {}, alPintar = null, dpr = 2.25, luz: foco }) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) return null;
    let luz = { x: .46, y: .36, alto: .52, fuerza: 1, ...foco };

    let tela, metal, fondo, pared, copia, malla, plano, telas, viva = true, muro = null;
    function arma() {
      tela = programa(gl, TELA_V, TELA_F); metal = programa(gl, METAL_V, METAL_F); fondo = programa(gl, METAL_V, FONDO_F);
      pared = programa(gl, MURO_V, MURO_F); copia = programa(gl, MURO_V, COPIA_F); muro = null;
      const red = (cols, filas) => {
        const v = new Float32Array((cols + 1) * (filas + 1) * 2), i = new Uint16Array(cols * filas * 6);
        for (let y = 0, k = 0; y <= filas; y++) for (let x = 0; x <= cols; x++) { v[k++] = x / cols; v[k++] = y / filas; }
        for (let y = 0, k = 0; y < filas; y++) for (let x = 0; x < cols; x++) {
          const a = y * (cols + 1) + x, b = a + cols + 1;
          i.set([a, b, a + 1, a + 1, b, b + 1], k); k += 6;
        }
        const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, i, gl.STATIC_DRAW);
        return { vao, n: i.length };
      };
      malla = red(COLS, FILAS); plano = red(1, 1);
      telas = almacen(gl, despierta);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
    }
    try { arma(); } catch (error) { console.warn('[Intensity] Perchero sin 3D:', error); return null; }

    let W = 1, H = 1, R = 1, reloj = 0, antes = 0, impar = false, ultimo = 0, cola = [];
    const rieles = new Map();

    function mide() {
      const caja = canvas.getBoundingClientRect();
      if (!caja.width || !caja.height) return;
      W = canvas.clientWidth; H = canvas.clientHeight; R = Math.min(devicePixelRatio || 1, dpr);
      canvas.width = Math.round(W * R); canvas.height = Math.round(H * R);
      pintaMuro();
      despierta();
    }

    function pintaMuro() {
      const w = Math.round(W * Math.min(R, 1.5)), h = Math.round(H * Math.min(R, 1.5));
      muro = muro || { tex: gl.createTexture(), fbo: gl.createFramebuffer() };
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, muro.tex);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, muro.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, muro.tex, 0);
      gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(pared.p);
      gl.uniform2f(pared.u.uVista, W, H); gl.uniform1f(pared.u.uFuerza, luz.fuerza);
      gl.uniform4f(pared.u.uFoco, W * luz.x, H * luz.y, Math.max(260, Math.min(W * .74, H * .62)), H * luz.alto);
      gl.bindVertexArray(plano.vao); gl.drawElements(gl.TRIANGLES, plano.n, gl.UNSIGNED_SHORT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.enable(gl.BLEND);
    }

    /* ---------- barras ---------- */
    const cuerpo = () => ({ vaiven: 0, vv: 0, cola: 0, giro: 0, vg: 0, bajo: 0, extra: 0, alfa: 0, cae: 0, vc: 0, fase: Math.random() * 9, lado: Math.random() < .5 ? -1 : 1 });
    function pon(def) {
      const viejo = rieles.get(def.id);
      const riel = Object.assign(viejo || { at: 0, vel: 0, meta: 0, v: 0, cuerpos: new Map(), dedo: null, tira: null, luz: 1 },
        { giro: 1.1, z: 0, grosor: 17, sobre: false, paso: 150, capa: null }, def);
      if ('i' in def || !viejo) { riel.at = riel.meta = def.i || 0; riel.vel = 0; riel.tira = null; }
      rieles.set(def.id, riel);
      cola = [...rieles.values()].sort((a, b) => a.z - b.z);
      despierta();
      return riel;
    }
    const lista = riel => riel.tira || riel.prendas;
    const lados = riel => Math.min(4, Math.ceil(W / 2 / riel.paso + .35));
    const vueltas = riel => !riel.tira && !riel.recta && riel.prendas.length > lados(riel) * 2 + 1;
    const enLista = (riel, i) => {
      const l = lista(riel), n = l.length;
      return vueltas(riel) ? l[((i % n) + n) % n] : l[i];
    };
    const actual = riel => riel.tira ? riel.destino : enLista(riel, Math.round(riel.meta));
    const cuerpoDe = (riel, id) => riel.cuerpos.get(id) || (riel.cuerpos.set(id, cuerpo()), riel.cuerpos.get(id));

    function mete(riel, meta, avisa = true) {
      const antesId = actual(riel);
      const n = lista(riel).length;
      riel.meta = vueltas(riel) ? meta : clamp(meta, 0, n - 1);
      despierta();
      const id = actual(riel);
      if (avisa && id !== antesId) alCambiar(riel.id, id);
    }

    /* ---------- física ---------- */
    function paso(dt, t) {
      let quieto = true;
      for (const riel of rieles.values()) {
        const antesDe = riel.at;
        if (riel.dedo === null) {
          const k = riel.tira ? 0 : 70, c = 15.5;
          if (riel.tira) {
            riel.reloj = Math.min(1, riel.reloj + dt / riel.dura);
            const e = 1 - Math.pow(1 - riel.reloj, 3.2);
            riel.at = riel.desde + (riel.hasta - riel.desde) * e;
            if (riel.reloj === 1) termina(riel);
          } else {
            riel.vel += ((riel.meta - riel.at) * k - riel.vel * c) * dt;
            riel.at += riel.vel * dt;
          }
        }
        const v = (riel.at - antesDe) / dt * riel.paso, jalon = clamp((v - riel.v) / dt, -9000, 9000);
        riel.v = v;
        if (Math.abs(v) > 1.5 || riel.dedo !== null) quieto = false;
        const centro = Math.round(riel.at), n = lados(riel);
        for (let i = centro - n - 1; i <= centro + n + 1; i++) {
          const id = enLista(riel, i);
          if (id === undefined) continue;
          if (!mueve(cuerpoDe(riel, id), -clamp(i - riel.at, -1.12, 1.12) * riel.giro, v, jalon, dt, t)) quieto = false;
        }
        if (riel.capa && !mueve(cuerpoDe(riel, `capa${riel.capa}`), -.62, v * .3, jalon * .3, dt, t)) quieto = false;
      }
      return quieto;
    }
    function mueve(b, frente, v, jalon, dt, t) {
      if (calmado) { b.giro = b.bajo = frente; b.vaiven = b.cola = b.cae = 0; return true; }
      const brisa = .010 * Math.sin(t * .9 + b.fase) + .006 * Math.sin(t * 1.7 + b.fase * 2);
      b.vv += (-30 * (b.vaiven - brisa) - 2.5 * b.vv + jalon * .0042) * dt;
      b.vaiven = clamp(b.vaiven + b.vv * dt, -.36, .36);
      const meta = frente + b.extra + .055 * Math.sin(t * .55 + b.fase * 3);
      b.vg += (-40 * (b.giro - meta) - 4.6 * b.vg + b.lado * jalon * .0011 - v * .004) * dt;
      b.giro += b.vg * dt;
      if (b.extra && Math.abs(b.giro - meta) < .12) { b.giro -= b.extra; b.bajo -= b.extra; b.extra = 0; }
      b.bajo = clamp(b.bajo + (b.giro - b.bajo) * Math.min(1, dt * 6.5), b.giro - .5, b.giro + .5);
      b.cola += (b.vaiven - b.cola) * Math.min(1, dt * 5.5);
      if (b.cae) {
        b.vc += (-120 * b.cae - 13 * b.vc) * dt; b.cae += b.vc * dt;
        if (Math.abs(b.cae) < .4 && Math.abs(b.vc) < 4) b.cae = 0;
      }
      return !b.extra && !b.cae && Math.abs(b.vg) < .12 && Math.abs(b.vv) < .04;
    }

    /* ---------- dibujo ---------- */
    const comun = (u, pos, mov) => {
      gl.uniform2f(u.uVista, W, H); gl.uniform2f(u.uCentro, W / 2, H * .46); gl.uniform1f(u.uCam, CAM);
      gl.uniform4f(u.uPos, ...pos); gl.uniform4f(u.uMov, ...mov);
    };
    function chapa(tipo, caja, radio, z, pos, mov, luz, alfa) {
      const { u } = metal;
      gl.useProgram(metal.p); comun(u, pos, mov);
      gl.uniform4f(u.uBox, ...caja); gl.uniform1f(u.uRadio, radio); gl.uniform1f(u.uZ, z); gl.uniform1f(u.uTipo, tipo);
      gl.uniform1f(u.uDpr, R * pos[3]); gl.uniform1f(u.uLuz, luz); gl.uniform1f(u.uAlfa, alfa);
      gl.bindVertexArray(plano.vao); gl.drawElements(gl.TRIANGLES, plano.n, gl.UNSIGNED_SHORT, 0);
    }
    function prenda(riel, id, x, b, luz, alfa, sombra, z = riel.z) {
      if (oculto) { const r = id && recorte(id); if (r) telas.pide(r, true); return; }
      const vacio = !id;
      if (vacio && (sombra || riel.sobre)) return;
      const rec = vacio ? { w: 300, h: 1, pinzas: [.28, 0, .72, 0] } : recorte(id);
      if (!rec) return;
      const item = vacio ? null : telas.pide(rec, luz > .9);
      if (item && !item.tex) return;
      if (!sombra) b.alfa = Math.min(1, b.alfa + (calmado ? 1 : .07));
      alfa *= b.alfa;
      const e = riel.alto / (riel.base || 500), w = rec.w * e, h = rec.h * e, [lx, ly, rx, ry] = rec.pinzas;
      const vuelo = (b.vaiven - b.cola) * h * .5;
      const eje = (lx + rx) / 2 * w, cuello = riel.sobre ? -h * .93 : riel.cuelga - Math.min(ly, ry) * h;
      const pos = [x, riel.y + b.cae, z, 1], mov = [b.giro, b.bajo, b.vaiven, b.fase * 5 + reloj2 * 1.3];
      if (vacio) return gancho(riel, x, z, b, w, h, rec.pinzas, 4, luz, alfa * .9);
      const { u } = tela;
      gl.useProgram(tela.p); comun(u, pos, mov);
      gl.uniform4f(u.uCaja, -eje, cuello, w, h);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, item.tex); gl.uniform1i(u.uTex, 0);
      gl.uniform1f(u.uLuz, luz); gl.uniform1f(u.uAlfa, alfa);
      gl.bindVertexArray(malla.vao);
      if (sombra) {
        gl.uniform1f(u.uSombra, riel.alto); gl.uniform3f(u.uForma, 0, 1, vuelo);
        gl.drawElements(gl.TRIANGLES, malla.n, gl.UNSIGNED_SHORT, 0);
        return;
      }
      gl.uniform1f(u.uSombra, 0);
      gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
      const grosor = rec.foto ? 1.5 : riel.grosor;
      if (Math.cos(b.giro) < .55) { gl.uniform3f(u.uForma, grosor * .7, -1, vuelo); gl.drawElements(gl.TRIANGLES, malla.n, gl.UNSIGNED_SHORT, 0); }
      gl.uniform3f(u.uForma, grosor, 1, vuelo); gl.drawElements(gl.TRIANGLES, malla.n, gl.UNSIGNED_SHORT, 0);
      gl.disable(gl.DEPTH_TEST);
      if (!riel.sobre) gancho(riel, x, z, b, w, h, rec.pinzas, grosor, luz, alfa);
    }
    /* Aro en la barra, varilla y dos pinzas: todo gira con la prenda. Una gorra cuelga de una sola. */
    function gancho(riel, x, z, b, w, h, [lx, ly, rx, ry], grosor, luz, alfa) {
      const g = riel.r, vx = (rx - lx) * w / 2, vy = riel.cuelga - g * 1.9, sola = vx < g;
      const pos = [x, riel.y + b.cae, z, 1], mov = [b.giro, b.bajo, b.vaiven, 0];
      chapa(2, [0, (vy + g) / 2, g * .22, (vy - g) / 2 + 2], g * .2, 0, pos, [0, 0, b.vaiven, 0], luz, alfa);
      chapa(2, [0, 0, g * .46, g * 1.24], g * .44, g, pos, [0, 0, 0, 0], luz, alfa);
      if (!sola) chapa(1, [0, vy, vx + g * .5, g * .26], g * .26, 0, pos, mov, luz, alfa);
      const sube = Math.abs(ly - ry) * h, pinza = (px, dy) => chapa(3, [px, vy + g * 1.15 + dy, g * .62, g * 1.25], g * .34, grosor * .32, pos, mov, luz, alfa);
      if (sola) return pinza(0, 0);
      pinza(-vx, ly > ry ? sube * .5 : 0); pinza(vx, ry > ly ? sube * .5 : 0);
    }
    /* De lado a lado, o desde x0 con su manga y su collarín. */
    function barra(riel) {
      const g = riel.r, pos = [0, riel.y, riel.z, 1], fijo = [0, 0, 0, 0], x0 = riel.x0;
      if (x0 === undefined) return chapa(0, [W / 2, 0, W * .75, g], 0, 0, pos, fijo, riel.luz, 1);
      const largo = W * 1.3 - x0, manga = g * 5.2;
      chapa(0, [x0 + largo / 2, 0, largo / 2, g], 0, 0, pos, fijo, riel.luz, 1);
      chapa(1, [x0 + manga / 2, 0, manga / 2, g * 1.42], g * .3, 1, pos, fijo, riel.luz, 1);
      chapa(1, [x0 + manga, 0, g * .42, g * 2.1], g * .3, 2, pos, fijo, riel.luz, 1);
    }
    let reloj2 = 0, oculto = false;
    const lugares = [];
    function pinta() {
      lugares.length = 0; telas.cuadro();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(copia.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, muro.tex); gl.uniform1i(copia.u.uTex, 0);
      gl.disable(gl.BLEND); gl.bindVertexArray(plano.vao); gl.drawElements(gl.TRIANGLES, plano.n, gl.UNSIGNED_SHORT, 0); gl.enable(gl.BLEND);
      for (const riel of cola) {
        const centro = Math.round(riel.at), n = lados(riel), fila = [];
        for (let i = centro - n - 1; i <= centro + n + 1; i++) {
          const id = enLista(riel, i), off = i - riel.at;
          if (id === undefined || Math.abs(off) > n + .9) continue;
          const lejos = Math.min(1, Math.abs(off));
          fila.push({ id, off, x: riel.x + off * riel.paso * (1 - .06 * Math.max(0, Math.abs(off) - 1)), z: riel.z - lejos * 70, luz: riel.luz * (1 - lejos * riel.apaga), b: cuerpoDe(riel, id) });
        }
        /* Con la punta de la barra a la vista, ninguna prenda cuelga más allá de ella. */
        const cabe = f => riel.x0 ? clamp((f.x - riel.x0 - riel.paso * .42) / (riel.paso * .4), 0, 1) : 1;
        fila.sort((a, b) => Math.abs(b.off) - Math.abs(a.off));
        const capa = riel.capa && { id: riel.capa, x: riel.x + riel.paso * .5, z: riel.z - 34, luz: riel.luz * .93, b: cuerpoDe(riel, `capa${riel.capa}`) };
        fila.forEach(f => { f.alfa = cabe(f); if (f.alfa) prenda(riel, f.id, f.x, f.b, f.luz, f.alfa, true, f.z); });
        if (!riel.sobre) {
          gl.useProgram(fondo.p); comun(fondo.u, [0, riel.y + riel.r * 2.6, riel.z - 50, 1], [0, 0, 0, 0]);
          gl.uniform4f(fondo.u.uBox, W / 2, 0, W, riel.r * 2.2); gl.uniform1f(fondo.u.uZ, 0); gl.uniform1f(fondo.u.uAlfa, 1);
          gl.bindVertexArray(plano.vao); gl.drawElements(gl.TRIANGLES, plano.n, gl.UNSIGNED_SHORT, 0);
          barra(riel);
        }
        const cerca = fila.pop();
        fila.forEach(f => { if (f.alfa) prenda(riel, f.id, f.x, f.b, f.luz, f.alfa, false, f.z); });
        if (capa) prenda(riel, capa.id, capa.x, capa.b, capa.luz, 1, false, capa.z);
        if (cerca) prenda(riel, cerca.id, cerca.x, cerca.b, cerca.luz, 1, false, cerca.z);
        const rec = alPintar && cerca && cerca.id && recorte(cerca.id);
        if (rec) {
          const e = riel.alto / (riel.base || 500), w = rec.w * e, h = rec.h * e, top = riel.y + cerca.b.cae + (riel.sobre ? -h * .93 : riel.cuelga);
          lugares.push({ riel: riel.id, id: cerca.id, x: cerca.x, y: top, w, h, giro: cerca.b.giro, vaiven: cerca.b.vaiven, cola: cerca.b.cola, puesta: !riel.tira && Math.abs(cerca.off) < .12 && cerca.b.alfa > .6 && Math.abs(cerca.b.cae) < 30 });
        }
      }
    }

    /* ---------- reloj: duerme fuera de pantalla y baja a la mitad en reposo ---------- */
    let visible = false, quietoDesde = 0;
    function tic(ahora) {
      reloj = 0;
      if (!viva || !visible || document.hidden) return;
      if (!muro) { mide(); if (!muro) return; }        // nació sin tamaño: lo despierta la regla
      const dt = Math.min(.034, (ahora - antes) / 1000 || .016);
      impar = !impar;
      if (quietoDesde && ahora - quietoDesde > 500 && impar) { reloj = requestAnimationFrame(tic); return; }
      antes = ahora; reloj2 += dt;
      const quieto = paso(dt / 2, ahora / 1000) & paso(dt / 2, ahora / 1000);
      quietoDesde = quieto ? quietoDesde || ahora : 0;
      pinta();
      alPintar?.(lugares);
      const esperando = [...rieles.values()].some(r => [...r.cuerpos.values()].some(b => b.alfa > 0 && b.alfa < 1));
      if (calmado && quieto && !esperando && ahora - ultimo > 700) return;       // sin brisa no hace falta seguir
      reloj = requestAnimationFrame(tic);
    }
    function despierta() {
      ultimo = performance.now();
      if (!reloj && visible && viva) { antes = ultimo; reloj = requestAnimationFrame(tic); }
    }
    const ojo = new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; despierta(); }, { rootMargin: '80px' });
    ojo.observe(canvas);
    const regla = new ResizeObserver(mide);
    regla.observe(canvas);
    document.addEventListener('visibilitychange', despierta);
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); viva = false; });
    canvas.addEventListener('webglcontextrestored', () => { viva = true; arma(); mide(); });

    /* ---------- dedos ---------- */
    const dedo = {};
    const rielEn = y => [...rieles.values()].sort((a, b) => b.z - a.z).find(r => y >= r.zona[0] && y <= r.zona[1]);
    canvas.addEventListener('pointerdown', e => {
      const caja = canvas.getBoundingClientRect(), x = e.clientX - caja.left, y = e.clientY - caja.top, riel = rielEn(y);
      if (!riel || riel.dedo !== null || riel.tira) return;
      if (!riel.fija) { riel.dedo = e.pointerId; riel.suelto = true; }
      dedo[e.pointerId] = { riel, x, y, at: riel.at, t: e.timeStamp, px: x, vel: 0, lejos: 0 };
      if (e.pointerType !== 'touch') try { canvas.setPointerCapture(e.pointerId); } catch { /* ya se soltó */ }
      despierta();
    });
    canvas.addEventListener('pointermove', e => {
      const d = dedo[e.pointerId];
      if (!d) return;
      const x = e.clientX - canvas.getBoundingClientRect().left, dt = Math.max(6, e.timeStamp - d.t);
      d.lejos = Math.max(d.lejos, Math.abs(x - d.x));
      if (d.riel.fija) return;                         // no se desliza, solo se toca
      let at = d.at - (x - d.x) / d.riel.paso;
      const n = lista(d.riel).length;
      if (!vueltas(d.riel)) at = at < 0 ? at * .35 : at > n - 1 ? n - 1 + (at - n + 1) * .35 : at;    // liga en los extremos
      d.riel.at = at;
      d.vel = d.vel * .55 - (x - d.px) / d.riel.paso / dt * 1000 * .45;
      d.px = x; d.t = e.timeStamp;
      despierta();
    });
    const suelta = e => {
      const d = dedo[e.pointerId];
      if (!d) return;
      delete dedo[e.pointerId];
      const { riel } = d;
      if (riel.fija) {
        const i = clamp(Math.round(riel.at + (d.x - riel.x) / riel.paso), 0, riel.prendas.length - 1);
        if (e.type === 'pointerup' && d.lejos < 9) alTocar(riel.id, riel.prendas[i]);
        return;
      }
      riel.dedo = null;
      if (e.type === 'pointerup' && d.lejos < 7) {
        const off = Math.round((d.x - riel.x) / riel.paso);
        if (off) mete(riel, Math.round(riel.at) + off);
        else { riel.meta = Math.round(riel.at); alTocar(riel.id, actual(riel)); }
        return;
      }
      if (e.timeStamp - d.t > 90) d.vel = 0;
      riel.vel = clamp(d.vel, -16, 16);
      /* Un jalón corto siempre avanza una; uno fuerte, varias. */
      let meta = Math.round(riel.at + riel.vel * .16);
      if (meta === Math.round(d.at) && Math.abs(riel.at - d.at) > .16) meta += Math.sign(riel.at - d.at);
      riel.meta = Math.round(d.at); mete(riel, meta);
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => canvas.addEventListener(n, suelta));

    function termina(riel) {
      const i = riel.prendas.indexOf(riel.destino);
      riel.tira = null; riel.at = riel.meta = Math.max(0, i); riel.vel = 0;
      riel.v = 0;
    }

    mide();
    return {
      gl, pon, mide, despierta, calmado,
      riel: id => rieles.get(id),
      get ancho() { return W; }, get alto() { return H; },
      ilumina(foco) { luz = { ...luz, ...foco }; if (muro) pintaMuro(); despierta(); },
      vacia() { rieles.clear(); cola = []; },
      /* Barras puestas y prendas fuera, hasta que se abra la caja. */
      esconde(si) { oculto = si; despierta(); },
      quita(id) { rieles.delete(id); cola = [...rieles.values()].sort((a, b) => a.z - b.z); despierta(); },
      actual: id => { const r = rieles.get(id); return r && actual(r); },
      avanza(id, n, sola) { const r = rieles.get(id); if (r && !r.tira) { if (!sola) r.suelto = true; mete(r, Math.round(r.meta) + n); } },
      ir(id, prenda, avisa = false) {
        const r = rieles.get(id), i = r ? r.prendas.indexOf(prenda) : -1;
        if (i < 0) return;
        const n = r.prendas.length; let meta = i;
        if (vueltas(r)) { const base = Math.round(r.at / n) * n; meta = [base - n + i, base + i, base + n + i].reduce((a, b) => Math.abs(b - r.at) < Math.abs(a - r.at) ? b : a); }
        r.tira = null; mete(r, meta, avisa);
      },
      /* Ruleta: pasan prendas que ya están en memoria y se detiene en la elegida. */
      ruleta(id, prenda, dura = 1.7, pasan = 9) {
        const r = rieles.get(id), i = r ? r.prendas.indexOf(prenda) : -1;
        if (i < 0) return;
        if (calmado) return this.ir(id, prenda);
        const vecinas = k => [-1, 0, 1].map(d => r.prendas[((k + d) % r.prendas.length + r.prendas.length) % r.prendas.length]);
        const aqui = r.prendas.indexOf(actual(r)), listas = new Set(telas.listas());
        const cargadas = r.prendas.filter(x => { const c = x && recorte(x); return c && listas.has(c.src); }).sort(() => Math.random() - .5);
        const medio = Array.from({ length: pasan }, (_, k) => cargadas[k % Math.max(1, cargadas.length)]).filter(Boolean);
        r.tira = [...vecinas(aqui), ...medio, ...vecinas(i)];
        r.desde = r.at = 1; r.hasta = r.tira.length - 2; r.reloj = 0; r.dura = dura; r.destino = prenda; r.dedo = null;
        vecinas(i).forEach(x => { const c = x && recorte(x); if (c) telas.pide(c, true); });
        despierta();
      },
      /* Una vuelta completa a la prenda del centro. */
      gira(id) { const r = rieles.get(id), b = r && cuerpoDe(r, actual(r)); if (b && !calmado && !b.extra) { b.extra = TAU * b.lado; b.vg += 5 * b.lado; despierta(); } },
      /* Caen de arriba (o suben de la caja) una barra tras otra. */
      entra(desde = -1) {
        if (calmado) return;
        [...rieles.values()].forEach((r, k) => {
          const c = Math.round(r.at);
          for (let i = c - lados(r); i <= c + lados(r); i++) { const id = enLista(r, i); if (id === undefined) continue; const b = cuerpoDe(r, id); b.cae = desde * (H * .7 + Math.abs(i - c) * 90 + k * 120); b.vc = 0; b.vaiven = .16 * b.lado; }
          if (r.capa) cuerpoDe(r, `capa${r.capa}`).cae = desde * (H + k * 120);
        });
        despierta();
      },
      sacude(fuerza = 1) { rieles.forEach(r => r.cuerpos.forEach(b => { b.vv += fuerza * (.6 + Math.random() * .8) * b.lado; b.vg += fuerza * 2.4 * b.lado; })); despierta(); },
      destruye() {
        viva = false; cancelAnimationFrame(reloj); ojo.disconnect(); regla.disconnect();
        document.removeEventListener('visibilitychange', despierta);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      }
    };
  }

  return { crear, calmado };
})();
