// Read the same stored records via each revision's actual storage API.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const { getScripts } = await import(
  pathToFileURL(resolve(process.argv[2], 'src/background/storage.js'))
)
const actions = [{ type: 'keypress', params: { modifiers: ['Shift'] }, children: [] }]
const variables = [{ name: 'x', value: { 0: 'keep' } }]
const legacy = {
  actions: {
    0: {
      type: 'if',
      children: { 0: { type: 'keypress', params: { modifiers: { 0: 'Shift' } }, children: {} } },
    },
  },
  variables: { 0: variables[0] },
}
const fixtures = [
  ['legacy-tree', legacy, { actions: [{ type: 'if', children: actions }], variables }],
  ['normal-arrays', { actions, variables }, { actions, variables }],
  ['empty-legacy', { actions: {}, variables: {} }, { actions: [], variables: [] }],
  [
    'malformed-preserved',
    { actions: { 2: 'missing-index' }, variables: { name: 'unknown' } },
    { actions: { 2: 'missing-index' }, variables: { name: 'unknown' } },
  ],
]
const cases = []
for (const [name, record, expected] of fixtures) {
  globalThis.chrome = {
    runtime: {},
    storage: {
      local: {
        get(_key, reply) {
          reply({ scripts: { example: globalThis.structuredClone(record) } })
        },
      },
    },
  }
  const { example } = await getScripts()
  try {
    assert.deepEqual(example, expected)
    cases.push({ name, pass: true })
  } catch {
    cases.push({ name, pass: false, actual: example, expected })
  }
}
console.log(
  JSON.stringify(
    {
      node: process.version,
      runnerSha256: createHash('sha256')
        .update(await readFile(new URL(import.meta.url)))
        .digest('hex'),
      cases,
    },
    null,
    2,
  ),
)
if (cases.some((result) => !result.pass)) process.exitCode = 1
