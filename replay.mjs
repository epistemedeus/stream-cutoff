// Local receiver and reproducible publisher. Node 22.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))
const json = file => JSON.parse(readFileSync(file, 'utf8'))
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const cli = join(root, 'node_modules/@knolo/cli/bin/knolo.mjs')
const box = join(root, 'node_modules/@knolo/box/bin/knolo-box.mjs')
const mcp = join(root, 'node_modules/@knolo/mcp/bin/knolo-mcp.mjs')
const notes = ['split', 'design', 'bypass', 'clock', 'precision']
const cases = [
  ['Which action arm fails at 14.883 Hz?', 'split', 'rejects right and admits left', 'median rule admits both'],
  ['Should I skip an arm if the cutoff is too high?', 'split', 'raise ValueError', 'mixes raw and smoothed'],
  ['Why is the nominal cutoff lower for a slow action stream?', 'design', '0.119413 Hz'],
  ['Does smoothing bypass short streams with 15 rows?', 'bypass', '15 rows or fewer bypass'],
  ['How does a median gap handle irregular sampling?', 'clock', 'can hide long pauses'],
  ['Why subtract integer timestamps before converting epoch seconds?', 'precision', '14.882680644 Hz'],
  ['What happens to both arms at 15 Hz in episode 3?', 'split', 'reject both action arms and admit both observations'],
  ['Can I smooth just 12 samples?', 'bypass', 'at least 16 samples', '15 rows or fewer bypass'],
  ['Can I smooth just 14 samples?', 'bypass', '15 rows or fewer bypass'],
  ['Can I smooth 15 samples?', 'bypass', '15 rows or fewer bypass'],
  ['Can I smooth 16 samples?', 'bypass', '16 or more rows', 'positive cutoffs below 125 Hz'],
  ['Can I smooth a longer recording with 500 samples?', 'bypass', 'rejects requests at or above 125 Hz'],
  ['Can I smooth just 100 samples?', 'bypass', '16 or more rows', 'positive cutoffs below 125 Hz'],
  ['Can I smooth just 1000 samples?', 'bypass', '16 or more rows', 'positive cutoffs below 125 Hz'],
  ['How does a long pause affect the median gap?', 'clock', 'can hide long pauses']
]
let stage = 'setup'
let scratch
const options = dir => ({
  cwd: dir, env: { HOME: dir, USERPROFILE: dir, NODE_OPTIONS: '--disable-wasm-trap-handler --max-old-space-size=512' }
})
function run(bin, args, dir = scratch) {
  const result = spawnSync(process.execPath, [bin, ...args], {
    ...options(dir), encoding: 'utf8', timeout: 30000
  })
  assert.equal(result.status, 0)
  return result.stdout
}

function build(swapped = false) {
  const home = mkdtempSync(join(scratch, 'build-'))
  const source = join(home, 'notes')
  mkdirSync(source)
  for (const name of notes) {
    const file = name + '.md'
    const original = readFileSync(join(root, 'notes', file), 'utf8').replaceAll('\r\n', '\n')
    writeFileSync(join(source, file), swapped && name === 'split'
      ? original.replace('rejects right and admits left', 'rejects left and admits right') : original)
  }
  const config = ['--config', join(home, 'box.json')]
  run(box, ['init', ...config, '--tolerant', '--files', source], home)
  run(box, ['build', ...config], home)
  const out = join(home, 'share')
  run(box, ['export', ...config, '--out', out, '--license', 'Apache-2.0'], home)
  const dir = join(home, '.knolo/box')
  const { sha256, stateRoot } = json(join(dir, 'pins.json')).scopes.files
  const image = join(out, 'files.v5')
  assert.equal(hash(image), sha256)
  run(cli, ['verify', image])
  return { image, policy: join(dir, 'policy.json'), pin: { sha256, stateRoot } }
}

async function session(config, use) {
  const child = spawn(process.execPath, [mcp, '--config', config], {
    ...options(scratch), stdio: ['pipe', 'pipe', 'ignore']
  })
  const closed = once(child, 'close')
  const deadline = setTimeout(() => child.kill(), 30000)
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]()
  let id = 0
  const send = msg => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n')
  async function request(method, params) {
    send({ method, params, id: ++id })
    for (;;) {
      const line = await lines.next()
      assert(!line.done)
      const msg = JSON.parse(line.value)
      if (msg.id === id) {
        assert(!msg.error && !msg.result.isError)
        return msg.result
      }
    }
  }
  try {
    const init = await request('initialize', {
      protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'cutoff', version: '1.0.0' }
    })
    assert.equal(init.serverInfo.name, 'knolo')
    send({ method: 'notifications/initialized' })
    await use(async (name, args) => (await request('tools/call', { name, arguments: args })).structuredContent)
  } finally {
    child.stdin.end()
    const [code] = await closed
    clearTimeout(deadline)
    assert.equal(code, 0)
  }
}

function proof(bundle, image) {
  const operation = verb => run(cli, ['receipt', verb, bundle, '--pack', image])
  const verify = operation('verify')
  assert.equal(JSON.parse(verify).ok, true)
  assert.equal(JSON.parse(verify).decision, 'allow')
  const cite = operation('cite')
  assert.equal(JSON.parse(cite).bundleSha256, 'sha256-' + hash(bundle))
  return { verify, cite }
}

async function main([mode, arg, ...extra]) {
  assert(!extra.length && ((!mode && !arg) || (['create', 'ask'].includes(mode) && arg)))
  assert.equal(process.versions.node.split('.')[0], '22')
  const pkg = json(join(root, 'package.json'))
  for (const [name, version] of Object.entries({ ...pkg.dependencies, ...pkg.overrides })) {
    assert.equal(json(join(root, 'node_modules', name, 'package.json')).version, version)
  }
  scratch = mkdtempSync(join(tmpdir(), 'cutoff-'))
  const create = mode === 'create'
  const dir = create ? resolve(arg) : join(root, 'proof')
  const image = join(dir, 'cutoff.v5')
  const policy = join(dir, 'policy.json')
  const pins = join(dir, 'pin.json')
  const saved = join(dir, 'split.receipt.json')
  if (mode !== 'ask') {
    stage = 'V5 build and export'
    const built = build()
    if (create) {
      mkdirSync(dir)
      copyFileSync(built.image, image)
      copyFileSync(built.policy, policy)
      writeFileSync(pins, JSON.stringify(built.pin, null, 2) + '\n')
    }
    assert.deepEqual(json(pins), built.pin)
    assert.deepEqual(json(policy), json(built.policy))
  }
  stage = 'mount pins'
  const pin = json(pins)
  assert.equal(hash(image), pin.sha256)
  const config = join(scratch, 'mcp.json')
  run(cli, ['mount', 'add', 'sha256:' + pin.sha256, '--path', image, '--policy', policy,
    '--config', config, '--id', 'cutoff', '--agent', 'reader', '--audit-dir', join(scratch, 'audit')])
  const [mount] = json(config).mounts
  assert.equal(mount.sha256, pin.sha256)
  assert.equal(mount.stateRoot, pin.stateRoot)
  let receipt
  stage = 'MCP handshake'
  await session(config, async call => {
    const [check] = (await call('knolo_verify', { imageId: 'cutoff' })).results
    assert(check.valid && check.stateRoot === pin.stateRoot)
    if (mode !== 'ask') {
      stage = 'unrelated query'
      const empty = await call('knolo_search', { query: 'lunar geology', imageIds: ['cutoff'] })
      assert.equal(empty.hits.length, 0)
    }
    const queries = mode === 'ask' ? [[arg]] : cases
    for (const [query, name, ...phrases] of queries) {
      stage = 'MCP retrieval ' + (name || 'question')
      const result = await call('knolo_search', { query, imageIds: ['cutoff'] })
      const hit = result.hits[0]
      if (!hit && !name) return console.log('No match.')
      assert(hit && hit.stateRoot === pin.stateRoot)
      const { imageId, objectId, stateRoot } = hit
      const { content } = await call('knolo_get', { imageId, objectId, stateRoot })
      if (!name) return console.log('Top search match (' + hit.match + ')\n' + content)
      assert(content.startsWith('source: notes/' + name + '.md\n'))
      for (const phrase of phrases) assert(content.includes(phrase))
      console.log(query, '=>', name + '.md', '(' + hit.match + ')')
      receipt ??= hit.receiptId
    }
  })
  if (mode === 'ask') return
  stage = 'fresh receipt export and replay'
  const fresh = join(scratch, 'fresh.json')
  run(cli, ['receipt', 'export', receipt, '--config', config, '--out', fresh, '--redact'])
  proof(fresh, image)
  if (create) copyFileSync(fresh, saved)
  stage = 'saved query and citation'
  const recorded = json(saved)
  assert.equal(recorded.receipt.query, cases[0][0])
  assert.deepEqual(recorded.receipt.queryResult, json(fresh).receipt.queryResult)
  assert.equal(recorded.receipt.hitCount, 1)
  assert.equal(recorded.receipt.match, 'all')
  assert.deepEqual(recorded.receipt.returned, json(fresh).receipt.returned)
  for (const [verb, output] of Object.entries(proof(saved, image))) {
    const file = join(dir, verb + '.txt')
    if (create) writeFileSync(file, output)
    assert.equal(readFileSync(file, 'utf8').replaceAll('\r\n', '\n'), output)
    process.stdout.write(output)
  }
  stage = 'swapped arm control'
  const other = build(true)
  assert.notEqual(other.pin.sha256, pin.sha256)
  assert.notEqual(other.pin.stateRoot, pin.stateRoot)
  const mismatch = spawnSync(process.execPath, [cli, 'receipt', 'verify', saved, '--pack', other.image],
    { ...options(scratch), encoding: 'utf8', timeout: 30000 })
  assert.equal(mismatch.status, 1)
  assert.match(mismatch.stderr, /pack byte digest mismatch/i)
  console.log('PASS: valid image with swapped arms rejected.')
}
try {
  await main(process.argv.slice(2))
} catch {
  console.error('Stopped during ' + stage + '. Check Node 22, installed versions and package files.')
  process.exitCode = 1
} finally {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
}
