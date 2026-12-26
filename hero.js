// The wordmark is a liquid. Each point of a small grid keeps an offset and a speed: the pointer pushes it, a spring
// pulls it back. The page draws the letters through that offset, as halftone dots.
const DRIPS = 10
const FULL = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`

const SIM = `#version 300 es
precision highp float;
uniform sampler2D state; uniform vec2 size; uniform vec4 pointer; uniform float dt; out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), top = textureSize(state, 0) - 1;
  vec4 s = texelFetch(state, c, 0);
  vec4 near = (texelFetch(state, min(c + ivec2(1, 0), top), 0) + texelFetch(state, max(c - ivec2(1, 0), ivec2(0)), 0)
    + texelFetch(state, min(c + ivec2(0, 1), top), 0) + texelFetch(state, max(c - ivec2(0, 1), ivec2(0)), 0)) * .25;
  s = mix(s, near, .22);
  vec2 q = gl_FragCoord.xy / vec2(top + 1) * size - pointer.xy;
  s.zw += pointer.zw * 9. * exp(-dot(q, q) / 3600.);
  s.zw += (-46. * s.xy - 3.4 * s.zw) * dt;
  s.xy += s.zw * dt;
  float l = length(s.xy);
  o = l > 70. ? vec4(s.xy * 70. / l, s.zw * .8) : s;
}`

const INK = `#version 300 es
precision highp float;
uniform sampler2D state, mask; uniform vec2 size; uniform float scale, time, reveal, pitch; uniform vec4 drips[${DRIPS * 2}];
out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float ink(vec2 p, vec2 d) {
  vec2 q = p - d;
  float m = texture(mask, q / size).r;
  m *= smoothstep(-14., 14., reveal + 50. * noise(p * .035) - p.x);
  for (int i = 0; i < ${DRIPS * 2}; i++) {
    vec4 k = drips[i];
    if (k.w <= 0.) continue;
    vec2 r = p - d * .6 - k.xy;
    float t = clamp(r.y / max(k.z, .001), 0., 1.);
    float w = k.z > 0. ? k.w * (mix(.5, 1., smoothstep(.55, 1., t)) + 1.5 * exp(-max(r.y, 0.) / (k.w * 1.6))) : k.w;
    m = max(m, smoothstep(1., -1., length(vec2(r.x, r.y - t * k.z)) - w));
  }
  return m;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, size.y * scale - gl_FragCoord.y) / scale;
  vec2 g = vec2(pitch, pitch * .866);
  float row = floor(p.y / g.y);
  vec2 c = vec2((floor(p.x / g.x - .5 * mod(row, 2.)) + .5 + .5 * mod(row, 2.)) * g.x, (row + .5) * g.y);
  vec2 d = texture(state, c / size).xy, here = texture(state, p / size).xy;
  float a = ink(c, d);
  float flow = noise(c * .011 + vec2(time * .11, -time * .16) + d * .03) * .65 + noise(c * .034 - vec2(0, time * .3)) * .35;
  float light = a * (.3 + 1.15 * smoothstep(.25, .72, flow) + .012 * length(d));
  float trail = (1. - a) * clamp(length(d) * .016 - .04, 0., .42);
  float r = pitch * .66 * sqrt(clamp(max(light, trail), 0., 1.25));
  float dot_ = smoothstep(.6, -.6, (length(p - c) - r) * min(scale, 2.));
  float edge = a > .5 ? smoothstep(.35, .65, ink(p, here)) : 1.;
  vec3 col = mix(vec3(.60, .11, .15), vec3(.85, .22, .27), smoothstep(.3, .75, flow));
  col = mix(col, vec3(.97, .62, .58), .55 * a * smoothstep(.78, .92, flow));
  o = vec4(col, 1) * dot_ * smoothstep(.1, .5, r) * edge * (a > .5 ? 1. : .8);
}`

export async function hero(root) {
  const canvas = root.querySelector('#blood'), title = root.querySelector('h1'), writer = root.querySelector('#writer')
  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true })
  // Without WebGL the heading stays plain text in the same place.
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return
  gl.getExtension('OES_texture_float_linear')
  await document.fonts.load('100px Gasoek', 'BLOODWRIGHT')
  const still = matchMedia('(prefers-reduced-motion: reduce)')

  const program = source => {
    const p = gl.createProgram()
    for (const [type, text] of [[gl.VERTEX_SHADER, FULL], [gl.FRAGMENT_SHADER, source]]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, text)
      gl.compileShader(s)
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader')
    return { p, u: new Proxy({}, { get: (c, n) => c[n] ??= gl.getUniformLocation(p, n) }) }
  }
  const sim = program(SIM), ink = program(INK)
  const texture = () => {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }
  const mask = texture(), states = [0, 1].map(() => ({ t: texture(), f: gl.createFramebuffer() }))
  let W = 0, H = 0, scale = 1, box, cap, spots = [], drips = [], reveal = -99, start = 0, last = 0, visible = true, frame = 0
  const picks = [...root.querySelectorAll('.lead .pick')]
  let pointer = null, push = [0, 0, 0, 0]

  function layout() {
    const r = title.getBoundingClientRect(), top = canvas.getBoundingClientRect().top
    if (innerWidth === W && r.width === box?.width) return
    box = { left: r.left, top: r.top - top, width: r.width }
    W = document.documentElement.clientWidth
    cap = null
    const size = parseFloat(getComputedStyle(title).fontSize)
    H = Math.round(box.top + r.height + Math.max(110, size * .95))
    scale = Math.min(devicePixelRatio || 1, 2)
    canvas.style.height = H + 'px'
    canvas.width = Math.round(W * scale)
    canvas.height = Math.round(H * scale)
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    const x = c.getContext('2d', { willReadFrequently: true })
    x.font = `${size}px Gasoek`
    x.fillStyle = '#fff'
    let base
    for (const word of title.children) {
      const b = word.getBoundingClientRect(), m = x.measureText(word.textContent)
      base = b.top - top + b.height / 2 + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2
      x.fillText(word.textContent, b.left, base)
      cap = { top: Math.min(cap?.top ?? 1e6, base - m.actualBoundingBoxAscent), bottom: base, size: m.actualBoundingBoxAscent }
    }
    cap.height = cap.bottom - cap.top
    // A drip needs ink above it on both sides.
    const line = x.getImageData(0, Math.round(base - 4), W, 1).data, half = Math.max(3, size * .035)
    spots = []
    for (let i = Math.ceil(half); i < W - half; i++) if (line[(i - Math.floor(half)) * 4] > 200 && line[(i + Math.floor(half)) * 4] > 200 && line[i * 4] > 200) spots.push(i)
    drips = Array.from({ length: DRIPS }, (_, i) => ({ wait: i < 4 ? i * .35 : 1 + Math.random() * 6, len: 0, goal: 0, fall: null }))
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.bindTexture(gl.TEXTURE_2D, mask)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c)
    for (const s of states) {
      gl.bindTexture(gl.TEXTURE_2D, s.t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, Math.ceil(W / 10), Math.ceil(H / 10), 0, gl.RGBA, gl.HALF_FLOAT, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.f)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.t, 0)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
  }

  function dripping(dt) {
    const out = new Float32Array(DRIPS * 8), thick = Math.max(2.4, cap.size * .034)
    drips.forEach((k, i) => {
      if (k.fall) {
        k.fall.v += 1500 * dt
        k.fall.y += k.fall.v * dt
        const r = thick * 1.15 * Math.min(1, (H - k.fall.y) / 60)
        if (r > 0) out.set([k.fall.x, k.fall.y, 0, r], i * 8 + 4)
        else k.fall = null
      }
      if (k.wait > 0) {
        k.wait -= dt
        if (k.wait <= 0) {
          const free = spots.filter(x => drips.every(o => o === k || !o.len || Math.abs(o.x - x) > thick * 7))
          k.x = free[Math.floor(Math.random() * free.length)] ?? W / 2
          k.goal = cap.size * (.25 + Math.random() * .5)
          k.speed = .35 + Math.random() * .5
          k.len = .5
        }
      } else if (k.goal) {
        k.len += (k.goal * 1.08 - k.len) * k.speed * dt
        if (k.len >= k.goal) { k.fall = { x: k.x, y: cap.bottom - 4 + k.len, v: 30 }; k.goal = 0 }
      } else {
        k.len -= (k.len + 8) * 1.4 * dt
        if (k.len <= 0) { k.len = 0; k.wait = 1 + Math.random() * 5 }
      }
      if (k.len) out.set([k.x, cap.bottom - 4, k.len, thick * Math.min(1, k.len / 14)], i * 8)
    })
    return out
  }

  function draw(now) {
    frame = 0
    const dt = Math.min((now - last) / 1000 || 0, 1 / 40), t = (now - start) / 1000
    last = now
    if (still.matches) reveal = W + 99, root.classList.remove('unpicked')
    else if (reveal < W + 60) {
      // Something else moves the pointer first. That is the whole product.
      const k = Math.min(t / 1.5, 1), e = k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2
      const x = -60 + (W + 120) * e, y = cap.top + cap.height * (.5 + .34 * Math.sin(e * 24))
      if (pointer) push = [x, y, (x - pointer[0]) * .5, (y - pointer[1]) * .5]
      pointer = [x, y]
      reveal = x
      writer.style.opacity = 1
      writer.style.transform = `translate(${Math.min(x, W - 36)}px, ${y}px)`
      if (k === 1) { reveal = W + 99; pointer = null; pick() }
    }
    const [from, to] = states
    gl.useProgram(sim.p)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.f)
    gl.viewport(0, 0, Math.ceil(W / 10), Math.ceil(H / 10))
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, from.t)
    gl.uniform1i(sim.u.state, 0)
    gl.uniform2f(sim.u.size, W, H)
    gl.uniform4fv(sim.u.pointer, push)
    gl.uniform1f(sim.u.dt, dt)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    push = [0, 0, 0, 0]
    states.reverse()

    gl.useProgram(ink.p)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.bindTexture(gl.TEXTURE_2D, to.t)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, mask)
    gl.uniform1i(ink.u.state, 0)
    gl.uniform1i(ink.u.mask, 1)
    gl.uniform2f(ink.u.size, W, H)
    gl.uniform1f(ink.u.scale, scale)
    gl.uniform1f(ink.u.time, still.matches ? 3 : t)
    gl.uniform1f(ink.u.reveal, reveal)
    gl.uniform1f(ink.u.pitch, W < 720 ? 2.8 : 3.4)
    gl.uniform4fv(ink.u.drips, still.matches || reveal < W ? new Float32Array(DRIPS * 8) : dripping(dt))
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    if (!still.matches) wake()
  }
  // Then it picks the words on the page and ends up as the marker of the open tab.
  async function pick() {
    const go = async (x, y) => { writer.style.transform = `translate(${x}px, ${y + scrollY}px)`; await new Promise(r => setTimeout(r, 430)) }
    writer.classList.add('travel')
    for (const p of picks) {
      const b = p.getBoundingClientRect()
      await go(b.right - 10, b.bottom - 9)
      p.classList.add('on')
    }
    const b = root.querySelector('.tabs svg').getBoundingClientRect()
    writer.style.width = writer.style.height = '17px'
    await go(b.left, b.top)
    root.classList.remove('unpicked')
    writer.style.opacity = 0
  }
  const wake = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw) }

  root.addEventListener('pointermove', e => {
    if (still.matches || reveal < W) return
    const at = [e.clientX, e.clientY - canvas.getBoundingClientRect().top]
    if (pointer) push = [at[0], at[1], push[2] + at[0] - pointer[0], push[3] + at[1] - pointer[1]]
    pointer = at
  })
  root.addEventListener('pointerleave', () => { if (reveal > W) pointer = null })
  document.addEventListener('visibilitychange', wake)
  still.addEventListener('change', wake)
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wake() }).observe(canvas)
  new ResizeObserver(() => { layout(); wake() }).observe(title)
  canvas.addEventListener('webglcontextlost', () => { visible = false; root.classList.remove('live'); canvas.hidden = true })
  layout()
  root.classList.add('live')
  if (!still.matches) root.classList.add('unpicked')
  start = last = performance.now()
  wake()
}
