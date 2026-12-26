// Bloodwright first, Playwright second. tools/check.mjs compares these with the published results.
export const BENCH = [
  {
    tab: 'MCP server',
    headline: ['2.39×', 'faster from starting the MCP server to the first page.'],
    rows: [['Start to first page', 140.8, 337.1, 'ms'], ['Server memory', 5, 134, 'MiB'], ['Tool description', 1062, 21838, 'bytes'], ['Replies for one form', 272, 5528, 'bytes']],
    note: 'Apple Silicon, same Chromium. Replies differ on purpose: Bloodwright lists controls and headings, Playwright returns the page text.',
  },
  {
    tab: 'Test suite',
    headline: ['1.79×', 'faster on six short tests with one worker and a reused browser.'],
    rows: [['1 worker, reused browser', 633, 1134, 'ms'], ['2 workers, reused browser', 629, 925, 'ms'], ['1 worker, new process each', 1561, 1134, 'ms'], ['2 workers, new process each', 944, 925, 'ms']],
    note: 'Medians of five runs. Reuse is an option. By default Bloodwright starts a new process for every test, and that costs time.',
  },
]
