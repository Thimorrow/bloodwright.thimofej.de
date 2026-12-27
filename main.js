import { hero } from './hero.js'
import { BENCH } from './bench.js'
import data from './data.js'

const $ = (s, at = document) => at.querySelector(s)
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n }
const still = matchMedia('(prefers-reduced-motion: reduce)')
const ENGINES = { chromium: 'Chromium', firefox: 'Firefox', webkit: 'WebKit' }
const number = n => n.toLocaleString('en-US')
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name)

/** Wires a tablist: click, arrow keys, one tab stop. */
function tabs(list, pick) {
  const all = [...list.children]
  list.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="#drop"/></svg>')
  const place = () => {
    const t = all.find(t => t.ariaSelected === 'true')
    if (t) list.lastElementChild.style.transform = `translate(${t.offsetLeft + t.offsetWidth - 3}px, ${t.offsetTop + t.offsetHeight / 2 + 5}px)`
  }
  new ResizeObserver(place).observe(list)
  document.fonts.ready.then(place)
  const select = (tab, focus) => {
    for (const t of all) { t.ariaSelected = t === tab; t.tabIndex = t === tab ? 0 : -1 }
    place()
    if (focus) tab.focus()
    pick(all.indexOf(tab))
  }
  list.addEventListener('click', e => { const t = e.target.closest('[role=tab]'); if (t) select(t) })
  list.addEventListener('keydown', e => {
    const at = all.indexOf(document.activeElement), to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    select(all.at(to % all.length), true)
  })
  select(all[0])
}
const addTabs = (list, names) => list.append(...names.map(n => el('button', { role: 'tab', textContent: n })))

/** Sizes a canvas to its box and hands back a context in CSS pixels. */
function context(canvas, height) {
  const w = canvas.clientWidth, s = Math.min(devicePixelRatio || 1, 2)
  canvas.width = w * s
  canvas.height = height * s
  canvas.style.height = height + 'px'
  const x = canvas.getContext('2d')
  x.scale(s, s)
  return [x, w]
}

hero($('.hero')).catch(e => console.error(e))

/* setup */
{
  const panels = [...document.querySelectorAll('.start [role=tab]')].map(tab => document.getElementById(tab.getAttribute('aria-controls')))
  tabs($('.start .tabs'), i => panels.forEach((p, j) => { p.hidden = i !== j }))
  for (const p of panels) {
    const label = $('.copied', p)
    let timer
    p.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('code', p).textContent); label.textContent = 'copied' }
      catch { getSelection().selectAllChildren($('code', p)); label.textContent = 'select' }
      clearTimeout(timer)
      timer = setTimeout(() => { label.textContent = 'copy' }, 1500)
    })
  }
}

/* bench */
{
  const defaultSource = $('#source').href
  const RED = css('--red'), DEEP = '#8f1c27', LINE = '#6b4443'
  // Same halftone as the wordmark: a red run against the grey one.
  const bar = (canvas, ours, theirs, grow) => {
    const [x, w] = context(canvas, 22), max = Math.max(ours, theirs), a = w * ours / max * grow, b = w * theirs / max
    for (let row = 0; row < 6; row++) for (let i = 0; i < w / 4; i++) {
      const px = (i + .5 + (row % 2) / 2) * 4, py = 1 + (row + .5) * 3.4
      const wave = .5 + .5 * Math.sin(px * .045 + row * .9 + Math.sin(px * .017) * 3)
      const inside = px < a - Math.abs(row - 2.5) * 1.6 + 2
      if (!inside && px > b) continue
      x.fillStyle = inside ? (wave > .4 ? RED : DEEP) : LINE
      x.beginPath()
      x.arc(px, py, inside ? 1.5 + 1.3 * wave : .8, 0, 7)
      x.fill()
    }
    // Where Playwright finished, if the red run passes it.
    if (a > b) { x.fillStyle = css('--fg'); x.fillRect(b - 2, 0, 2, 22) }
  }
  const panels = BENCH.map(g => {
    const rows = g.rows.map(([name, ours, theirs, unit]) => {
      const f = theirs / ours, [better, worse] = unit === 'ms' ? ['faster', 'slower'] : ['less', 'more']
      const verdict = f >= 1.005 ? `${f >= 9.95 ? Math.round(f) : f.toFixed(2)}× ${better}` : f > .995 ? 'same' : `${(1 / f).toFixed(2)}× ${worse}`
      return el('div', { className: 'row' }, el('span', { textContent: name }), el('canvas', { className: 'track', ariaHidden: true }),
        el('span', { textContent: verdict, className: f >= 1.005 ? 'win' : 'loss' }),
        el('span', { textContent: `${number(ours)} ${unit}` }), el('span', { textContent: `${number(theirs)} ${unit}`, className: 'theirs' }))
    })
    const head = el('div', { className: 'row head' }, ...['', '', '', 'Bloodwright', 'Playwright'].map(t => el('span', { textContent: t })))
    return el('div', { className: 'rows', role: 'tabpanel' }, head, ...rows, el('p', { className: 'note', textContent: g.note }))
  })
  $('#bench').append(...panels)
  addTabs($('#bench-tabs'), BENCH.map(g => g.tab))
  let shown = 0, frame
  const paint = grow => panels[shown].querySelectorAll('canvas').forEach((c, i) => bar(c, BENCH[shown].rows[i][1], BENCH[shown].rows[i][2], grow))
  const run = () => {
    cancelAnimationFrame(frame)
    if (still.matches) return paint(1)
    const from = performance.now()
    const step = now => { const k = Math.min((now - from) / 600, 1); paint(1 - (1 - k) ** 3); if (k < 1) frame = requestAnimationFrame(step) }
    step(from)
  }
  tabs($('#bench-tabs'), i => {
    shown = i
    $('#source').href = BENCH[i].source || defaultSource
    panels.forEach((p, j) => { p.hidden = i !== j; p.setAttribute('aria-label', BENCH[j].tab) })
    const [stamp, rest] = BENCH[i].headline
    $('#headline').replaceChildren(el('span', { className: 'pick', textContent: stamp }), ' ' + rest)
    run()
  })
  let width = innerWidth
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; cancelAnimationFrame(frame); paint(1) } })
}

/* recorded agent session, acted out on the real page */
{
  const frame = $('.page iframe'), driver = $('#driver'), steps = $('#steps'), wire = $('#wire')
  const look = `<style>
    @font-face { font-family: Geist; src: url(/fonts/GeistSans-Variable.woff2) format("woff2"); font-weight: 100 900 }
    body { margin: 0; padding: 26px 28px; background: #ebe3d8; color: #1a1412; font: 16px/1.5 Geist, system-ui, sans-serif }
    form { display: flex; gap: 10px; align-items: end; margin-bottom: 16px } form label { flex: 1; min-width: 0; font-size: 14px }
    form input { display: block; box-sizing: border-box; width: 100%; height: 40px; margin-top: 4px; padding: 0 10px; font: inherit; font-size: 16px; color: inherit; background: #f7f2ea; border: 1px solid #a3978a; border-radius: 0 }
    button { font: inherit; color: inherit; background: none; border: 0; padding: 0 } form button { height: 40px; padding: 0 14px; color: #ebe3d8; background: #1a1412; white-space: nowrap } form button:disabled { background: #a3978a }
    ul { list-style: none; margin: 12px 0; padding: 0 } li { display: flex; justify-content: space-between; height: 34px; align-items: center } li[hidden] { display: none } li button { color: #6d6058; font-size: 14px }
    input[type=checkbox] { width: 16px; height: 16px; margin: 0 8px 0 0; vertical-align: -2px; accent-color: #b3202d } output { color: #6d6058; font-size: 14px }
  </style>`
  // What the recorded request does, by element, on the live copy of the page.
  const item = (doc, name) => [...doc.querySelectorAll('label')].find(l => l.textContent.trim() === name).querySelector('input')
  const ACTS = [
    null,
    { at: d => d.querySelector('form input'), act: (n, text) => { n.value = text; n.dispatchEvent(new Event('input', { bubbles: true })) } },
    { at: d => d.querySelector('form button') },
    { at: d => item(d, 'Passport') },
    { at: d => item(d, 'Hide packed') },
    null,
  ]
  let engine = 'chromium', current = -1, run = 0
  const wait = ms => new Promise(r => setTimeout(r, still.matches ? 0 : ms))
  const load = () => new Promise(r => { frame.onload = r; frame.srcdoc = look + data.page })
  const point = n => {
    const b = n?.getBoundingClientRect()
    driver.style.transform = n ? `translate(${b.left + Math.min(b.width * .6, 90)}px, ${b.top + b.height * .55}px)` : 'translate(calc(var(--w) - 64px), 256px)'
  }
  const colour = json => {
    const p = el('pre')
    // Strings that are values stand out. Keys keep the quiet colour.
    for (const [, value, other] of json.matchAll(/("(?:[^"\\]|\\.)*"(?!:))|("(?:[^"\\]|\\.)*":|[^"]+)/g)) p.append(value ? el('s', { textContent: value }) : other)
    return p
  }

  function perform(i, instant) {
    const a = ACTS[i]
    if (!a) return
    const n = a.at(frame.contentDocument)
    if (instant) point(n)
    if (a.act) a.act(n, JSON.parse(data.sessions[engine][i].request).actions[0].value)
    else n.click()
  }

  async function show(i) {
    const id = ++run, forward = i === current + 1 && i > 0
    current = i
    ;[...steps.children].forEach((li, j) => { li.firstChild.ariaCurrent = j === i ? 'step' : null })
    ;[...wire.children].forEach((w, j) => { w.hidden = j !== i })
    if (!forward) {
      await load()
      if (id !== run) return
      for (let j = 1; j < i; j++) perform(j, true)
    }
    const a = ACTS[i], doc = frame.contentDocument
    if (!a) return point(null)
    if (!a.act) point(a.at(doc))
    else {
      const n = a.at(doc), text = JSON.parse(data.sessions[engine][i].request).actions[0].value
      point(n)
      await wait(560)
      for (let k = 1; k <= text.length && id === run; k++) { a.act(n, text.slice(0, k)); await wait(38) }
      return
    }
    await wait(560)
    if (id !== run) return
    driver.classList.add('press')
    perform(i)
    await wait(140)
    driver.classList.remove('press')
  }

  async function play() {
    for (let i = 0; i < ACTS.length; i++) {
      const mine = run + 1
      await show(i)
      await wait(i === 0 ? 900 : 1100)
      if (run !== mine) return
    }
  }

  function pick(name) {
    engine = name
    steps.replaceChildren(...data.sessions[name].map((s, i) => el('li', {}, el('button', { onclick: () => show(i) },
      el('span', { textContent: s.label }), el('span', { textContent: `${s.ms} ms` }), el('span', { textContent: `${s.bytes} bytes` })))))
    wire.replaceChildren(...data.sessions[name].map(s => el('div', { hidden: true }, colour(s.request), colour(s.reply))))
  }
  const size = () => $('.page').style.setProperty('--w', $('.page').clientWidth + 'px')
  size()
  addEventListener('resize', size)
  addTabs($('#session-tabs'), Object.values(ENGINES))
  let seen = false
  tabs($('#session-tabs'), i => { pick(Object.keys(ENGINES)[i]); $('#session').setAttribute('aria-label', Object.values(ENGINES)[i]); if (seen) { current = -1; still.matches ? show(2) : play() } else { wire.children[0].hidden = false; load().then(() => point(null)) } })
  $('#replay').addEventListener('click', () => { current = -1; play() })
  new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); seen = true; still.matches ? show(2) : play() }, { threshold: .5 }).observe($('.page'))
}

/* suite */
$('#suite tbody').append(...Object.entries(data.suite).map(([title, ms]) =>
  el('tr', {}, el('td', { textContent: title }), ...Object.keys(ENGINES).map(e => el('td', { textContent: number(ms[e]) })))))

/* every upstream case as a dot in one big drop. The tip holds what did not pass. */
{
  const canvas = $('#dots'), name = $('#case-name'), list = $('details ul'), summary = $('summary')
  const LOOK = { skipped: '#7d726c', 'expected failure': '#a59d97', failed: '#fff4e8', 'timed out': '#fff4e8' }
  const kinds = Object.keys(LOOK), shades = ['#8f1c27', '#b52a36', '#d13742', '#e2525a']
  let cases, total, x, w, h, dots = [], pitch, mouse = null, hit = -1, frame = 0, visible = false, began = 0

  // A round belly with two arms that meet in the tip, in units of the radius.
  const half = y => y > -.35 ? Math.sqrt(Math.max(0, 1 - y * y)) : y > -2.1 ? .937 * ((y + 2.1) / 1.75) ** 1.18 : 0
  function lay(r) {
    const out = [], step = pitch * .866
    for (let row = 0, y = r * .99; y > -2.1 * r; row++, y -= step) {
      const n = half(y / r) * r
      for (let px = -Math.floor(n / pitch) * pitch - (row % 2) * pitch / 2; px <= n; px += pitch) if (px >= -n) out.push([px, y])
    }
    return out
  }
  function fit() {
    // The pitch follows from the width, so the drop always holds exactly every case.
    const width = canvas.clientWidth
    pitch = 1
    let lo = 10, hi = 80
    while (hi - lo > .02) { const mid = (lo + hi) / 2; lay(mid).length >= total ? hi = mid : lo = mid }
    const unit = width / (2 * hi + 2)
    dots = lay(hi).slice(0, total)
    const top = dots.at(-1)[1] - 1
    h = Math.ceil((dots[0][1] - top + 1) * unit)
    ;[x, w] = context(canvas, h)
    dots = dots.map(([a, b]) => [w / 2 + a * unit, (b - top) * unit])
    pitch = unit
    draw(performance.now())
  }
  function draw(now) {
    frame = 0
    const t = still.matches ? 4 : now / 1000, level = still.matches ? 1 : began ? 1 - (1 - Math.min((now - began) / 1400, 1)) ** 3 : 0
    const red = shades.map(() => new Path2D()), rest = Object.fromEntries(kinds.map(k => [k, new Path2D()]))
    x.clearRect(0, 0, w, h)
    for (let i = 0; i < total * level; i++) {
      let [px, py] = dots[i]
      const wave = .5 + .25 * Math.sin(px * .021 + t * .8 + 2.2 * Math.sin(py * .013 - t * .35)) + .25 * Math.sin(py * .03 - px * .011 + t * .6)
      const good = i < cases.passed
      let r = pitch * (good ? .2 + .34 * wave : .36), k = 0
      if (mouse) {
        const ax = px - mouse[0], ay = py - mouse[1], d = Math.hypot(ax, ay) || 1
        k = Math.max(0, 1 - d / 80)
        if (good) { px += ax / d * k * k * 26; py += ay / d * k * k * 26 }
      }
      if (i === hit) r *= 1.7
      const path = good ? red[Math.min(3, Math.floor(wave * 4))] : rest[cases.rest[i - cases.passed][1]]
      path.moveTo(px + r, py)
      path.arc(px, py, r, 0, 7)
    }
    red.forEach((p, i) => { x.fillStyle = shades[i]; x.fill(p) })
    for (const k of kinds) { x.fillStyle = x.strokeStyle = LOOK[k]; x.lineWidth = 1.2; k === 'skipped' ? x.stroke(rest[k]) : x.fill(rest[k]) }
    if (!still.matches) wake()
  }
  const wake = () => { if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw) }
  const move = e => {
    const b = canvas.getBoundingClientRect()
    mouse = [e.clientX - b.left, e.clientY - b.top]
    let best = 16
    hit = -1
    for (let i = cases.passed; i < total; i++) { const d = Math.hypot(dots[i][0] - mouse[0], dots[i][1] - mouse[1]); if (d < best) { best = d; hit = i } }
    name.textContent = hit < 0 ? '' : `${cases.rest[hit - cases.passed][0]}: ${cases.rest[hit - cases.passed][1]}`
    if (still.matches) { mouse = null; draw(0) }
  }
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', move)
  canvas.addEventListener('pointerleave', () => { mouse = null; hit = -1; name.textContent = ''; if (still.matches) draw(0) })
  document.addEventListener('visibilitychange', wake)
  addTabs($('#case-tabs'), Object.values(ENGINES))
  tabs($('#case-tabs'), i => {
    const engine = Object.values(ENGINES)[i]
    cases = Object.values(data.cases)[i]
    total = cases.passed + cases.rest.length
    const counts = kinds.map(k => [k, cases.rest.filter(r => r[1] === k).length]).filter(c => c[1])
    $('#case-count').replaceChildren(el('dd', { className: 'big', textContent: number(cases.passed) }), el('dt', { textContent: `of ${number(total)} passed` }),
      ...counts.flatMap(([k, n]) => {
        const mark = el('i')
        mark.style.cssText = `color: ${LOOK[k]}; background: ${k === 'skipped' ? 'none' : LOOK[k]}`
        return [mark, el('dd', { textContent: n }), el('dt', { textContent: k === 'expected failure' && n > 1 ? k + 's' : k })]
      }))
    canvas.ariaLabel = `${engine}: ${cases.passed} of ${total} passed. ${counts.map(([k, n]) => `${n} ${k}`).join(', ')}.`
    $('#case-panel').setAttribute('aria-label', engine)
    summary.textContent = `The ${cases.rest.length} that did not pass`
    list.replaceChildren(...cases.rest.map(([t, k]) => el('li', {}, el('b', { textContent: t }), ` ${k}`)))
    fit()
  })
  new ResizeObserver(() => { if (canvas.clientWidth !== w) fit() }).observe(canvas)
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) began ||= performance.now(); wake() }, { threshold: .15 }).observe(canvas)
}
