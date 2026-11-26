// Run against either source tree. Only Chrome APIs and IO dependencies are replaced.
import { registerHooks } from 'node:module'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers'

const modules = {
  'logger.js': 'export const logger = {info(){}, debug(){}, error(){}}',
  'scheduler.js': 'export const getScheduler = () => ({init:async()=>{}})',
  'storage.js': 'export const getScripts = async () => ({})',
  'executor.js': 'export const getExecutor = () => globalThis.fakeExecutor',
}
const calls = []
globalThis.fakeExecutor = {
  async execute(id, { tabId }) {
    calls.push([id, tabId])
    if (!id) throw new Error('missing script')
    if (id === 'throws') throw new Error('busy')
    if (id === 'fails') return { success: false, log: { error: 'step failed' } }
    return { success: true, log: {} }
  },
}
let listener
const event = { addListener() {} }
globalThis.chrome = {
  runtime: {
    onMessage: {
      addListener(fn) {
        listener = fn
      },
    },
    onInstalled: event,
  },
  tabs: { onRemoved: event },
}
registerHooks({
  load(url, context, next) {
    const file = new URL(url).pathname.split('/').pop()
    if (url.includes('/src/background/') && Object.hasOwn(modules, file)) {
      return { format: 'module', source: modules[file], shortCircuit: true }
    }
    return next(url, context)
  },
})
await import(pathToFileURL(resolve(process.argv[2] ?? '.', 'src/background/index.js')))
async function dispatch(request) {
  calls.length = 0
  const replies = []
  const retained = listener(request, {}, (reply) => replies.push(reply))
  await new Promise((done) => setImmediate(done))
  return { retained, replies, calls: [...calls] }
}
const cases = [
  [
    'async_list',
    { type: 'LIST_SCRIPTS' },
    (r) => {
      assert.equal(r.retained, true)
      assert.deepEqual(
        r.replies.map((x) => x.data),
        [{ scripts: [] }],
      )
    },
  ],
  [
    'popup_arguments',
    { type: 'EXECUTE_SCRIPT', scriptId: 'demo', tabId: 4 },
    (r) => {
      assert.deepEqual(r.calls, [['demo', 4]])
      assert.deepEqual(
        r.replies.map((x) => x.success),
        [true],
      )
    },
  ],
  [
    'tool_arguments',
    { type: 'EXECUTE_SCRIPT', script_id: 'demo', tab_id: 4 },
    (r) => {
      assert.deepEqual(r.calls, [['demo', 4]])
      assert.deepEqual(
        r.replies.map((x) => x.success),
        [true],
      )
    },
  ],
  [
    'missing_id',
    { type: 'EXECUTE_SCRIPT' },
    (r) => {
      assert.deepEqual(r.calls, [])
      assert.deepEqual(
        r.replies.map((x) => x.success),
        [false],
      )
    },
  ],
  [
    'invalid_tab',
    { type: 'EXECUTE_SCRIPT', script_id: 'demo', tab_id: '4' },
    (r) => {
      assert.deepEqual(r.calls, [])
      assert.deepEqual(
        r.replies.map((x) => x.success),
        [false],
      )
    },
  ],
  [
    'throw_reason',
    { type: 'EXECUTE_SCRIPT', script_id: 'throws' },
    (r) =>
      assert.deepEqual(
        r.replies.map((x) => [x.success, x.message]),
        [[false, 'busy']],
      ),
  ],
  [
    'step_reason',
    { type: 'EXECUTE_SCRIPT', script_id: 'fails' },
    (r) =>
      assert.deepEqual(
        r.replies.map((x) => [x.success, x.message]),
        [[false, 'step failed']],
      ),
  ],
  [
    'unowned',
    { type: 'UNKNOWN_MESSAGE' },
    (r) => {
      assert.equal(r.retained, false)
      assert.deepEqual(r.replies, [])
    },
  ],
]
const results = []
for (const [name, request, check] of cases) {
  const observed = await dispatch(request)
  try {
    check(observed)
    results.push({ name, passed: true, observed })
  } catch (err) {
    results.push({ name, passed: false, observed, reason: err.message })
  }
}
console.log(JSON.stringify({ node: process.version, results }, null, 2))
if (results.some((row) => !row.passed)) process.exitCode = 1
