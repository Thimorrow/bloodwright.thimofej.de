// Compares every number in bench.js with the published evidence. Usage: node tools/check.mjs
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { BENCH } from '../bench.js'
import data from '../data.js'

const get = f => fetch(`https://raw.githubusercontent.com/Thimorrow/bloodwright/main/evidence/${f}.json`).then(r => { assert(r.ok, f); return r.json() })
const [mcp, suite, cases] = await Promise.all(['mcp', 'suite', 'conformance'].map(get))
const { blood: b, playwright: p } = mcp.report
const pairs = g => BENCH[g].rows.map(r => [r[1], r[2]])
assert.deepEqual(pairs(1), [[b.cold_first_page_ms.p50, p.cold_first_page_ms.p50], [b.server_rss_mib, p.server_rss_mib], [b.tool_schema_bytes, p.tool_schema_bytes], [b.task_bytes, p.task_bytes]])
const boat = JSON.parse(readFileSync(new URL('../boat.json', import.meta.url)))
const median = (rows, engine) => {
  const values = rows.map(r => r.runs.find(a => a.engine === engine).seconds).sort((a, b) => a - b)
  const half = values.length / 2
  return (values[half - 1] + values[half]) / 2
}
assert.deepEqual(pairs(0), ['large2', 'large4', 'mixed2', 'small1'].map(suite => {
  const rows = boat.comparison.filter(r => r.suite === suite)
  assert.equal(rows.length, 6)
  assert(rows.every(r => r.runs.every(a => a.workersUsed === r.workers)))
  return ['bloodwright', 'playwright'].map(engine => Math.round(median(rows, engine) * 1000))
}))
assert.equal(boat.release.length, 4)
const before = median(boat.release, '0.1.0'), after = median(boat.release, '0.1.2')
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
assert(page.includes((before / after).toFixed(2) + '× as fast'))
assert(page.includes(before.toFixed(2) + ' s to ' + after.toFixed(2) + ' s'))
const ms = (runner, workers) => Math.round(suite.results.find(r => r.runner === runner && r.workers === workers).median_ms)
assert.deepEqual(pairs(2), [['blood_reuse', 1], ['blood_reuse', 2], ['blood', 1], ['blood', 2]].map(([r, w]) => [ms(r, w), Math.round(ms('playwright', w))]))
for (const g of BENCH) assert.equal(g.headline[0], (g.rows[0][2] / g.rows[0][1]).toFixed(2) + '×')
for (const [e, c] of Object.entries(data.cases)) {
  assert.equal(c.passed, cases.engines[e].passed)
  assert.equal(c.passed + c.rest.length, cases.casesPerEngine)
}
console.log('ok')
