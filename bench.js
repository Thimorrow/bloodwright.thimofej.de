// Bloodwright first, Playwright second. tools/check.mjs compares these with the published results.
export const BENCH = [
  {
    tab: 'Chromium',
    source: 'boat.json',
    headline: ['1.30×', 'as fast as Playwright on 100 test runs with two workers.'],
    rows: [['100 runs, 2 workers', 7554, 9828, 'ms'], ['100 runs, 4 workers', 5990, 6744, 'ms'], ['10 tests, 2 workers', 1621, 1855, 'ms'], ['6 tests, 1 worker', 1238, 1767, 'ms']],
    note: 'Bloodwright 0.1.2 and Playwright 1.66.1 on the same 4-vCPU Linux machine on Boat. Median of six runs per setup, including startup and teardown. For 100 runs, we repeated ten tests ten times. All passed.',
  },
  {
    tab: 'MCP server',
    headline: ['2.39×', 'faster from starting the MCP server to the first page.'],
    rows: [['Start to first page', 140.8, 337.1, 'ms'], ['Server memory', 5, 134, 'MiB'], ['Tool description', 1062, 21838, 'bytes'], ['Replies for one form', 272, 5528, 'bytes']],
    note: 'Apple Silicon, same Chromium. Replies differ on purpose: Bloodwright lists controls and headings, Playwright returns the page text.',
  },
  {
    tab: 'Mac suite',
    headline: ['1.79×', 'faster on six short tests with one worker and a reused browser.'],
    rows: [['1 worker, reused browser', 633, 1134, 'ms'], ['2 workers, reused browser', 629, 925, 'ms'], ['1 worker, new process each', 1561, 1134, 'ms'], ['2 workers, new process each', 944, 925, 'ms']],
    note: 'Earlier Apple Silicon benchmark, median of five runs. Bloodwright 0.1.2 reuses browsers by default. Use --isolate-tests for a fresh process per test.',
  },
]
