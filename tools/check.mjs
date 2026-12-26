// Compares every number in bench.js with the published evidence. Usage: node tools/check.mjs
import assert from 'node:assert/strict'
import { BENCH } from '../bench.js'
import data from '../data.js'

const get = f => fetch(`https://raw.githubusercontent.com/Thimorrow/bloodwright/main/evidence/${f}.json`).then(r => { assert(r.ok, f); return r.json() })
const [mcp, suite, cases] = await Promise.all(['mcp', 'suite', 'conformance'].map(get))
const { blood: b, playwright: p } = mcp.report
const pairs = g => BENCH[g].rows.map(r => [r[1], r[2]])
assert.deepEqual(pairs(0), [[b.cold_first_page_ms.p50, p.cold_first_page_ms.p50], [b.server_rss_mib, p.server_rss_mib], [b.tool_schema_bytes, p.tool_schema_bytes], [b.task_bytes, p.task_bytes]])
const ms = (runner, workers) => Math.round(suite.results.find(r => r.runner === runner && r.workers === workers).median_ms)
assert.deepEqual(pairs(1), [['blood_reuse', 1], ['blood_reuse', 2], ['blood', 1], ['blood', 2]].map(([r, w]) => [ms(r, w), Math.round(ms('playwright', w))]))
for (const g of BENCH) assert.equal(g.headline[0], (g.rows[0][2] / g.rows[0][1]).toFixed(2) + '×')
for (const [e, c] of Object.entries(data.cases)) {
  assert.equal(c.passed, cases.engines[e].passed)
  assert.equal(c.passed + c.rest.length, cases.casesPerEngine)
}
console.log('ok')
