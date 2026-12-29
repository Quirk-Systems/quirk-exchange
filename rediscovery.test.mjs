import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { rediscover } from './rediscovery.mjs'

const registry = JSON.parse(readFileSync(new URL('./examples/possibilities.json', import.meta.url)))
const [row] = registry.entries
const {owner, project} = row
const [lock, card] = row.requires
const step = (eventId, previous, after, entries = [row], extra={}) => rediscover({
  owner, project, registry:{...registry, entries}, eventId, previous,
  before:previous?.capabilities ?? [], after, ...extra
})
const trigger = () => step('install', undefined, [lock, card])

test('real registry schema, fictional example: the last missing requirement triggers one read-only review', () => {
  const baseline = JSON.stringify(registry)
  const partial = step('one', undefined, [lock])
  assert.equal(partial.reviews.length, 0)
  const full = step('two', partial.state, [lock, card, card])
  assert.equal(full.reviews.length, 1)
  const [review] = full.reviews
  assert.deepEqual(review.entry, row)
  assert.deepEqual(review.added, [card])
  assert.equal(review.disposition, 'REVIEW_REACTIVATION')
  assert.equal(review.authority, 'none')
  assert.deepEqual(full.state.pending, [review])
  review.entry.idea = 'An edited view'
  assert.equal(full.state.pending[0].entry.idea, row.idea)
  assert.equal(JSON.stringify(registry), baseline)
  assert.equal(partial.state.pending.length, 0)
})
test('reordering, duplicate capability labels and unrelated additions are quiet', () => {
  const x = trigger()
  const b = step('quiet', x.state, [card, lock, card, 'extra_tool'])
  assert.equal(b.reviews.length + b.withdrawals.length, 0)
  assert.deepEqual(b.state.pending, x.state.pending)
})
test('replaying an observed event is idempotent, even after rollback', () => {
  const x = trigger()
  const y = step('rollback', x.state, [lock])
  const replay = step('install', y.state, [card, lock], [row], {before:[]})
  assert.deepEqual(replay.state, y.state)
  assert.deepEqual(replay.reviews, [])
  assert.throws(() => step('install', y.state, [card]), /reused/)
  assert.throws(() => step('bad', y.state, [card], [row], {before:[]}), /out-of-order/)
})
test('capability loss withdraws the review, regain produces a distinct review', () => {
  const x = trigger()
  const y = step('down', x.state, [lock])
  assert.deepEqual(y.withdrawals[0].missing, [card])
  assert.equal(y.withdrawals[0].reviewId, x.reviews[0].reviewId)
  assert.equal(y.withdrawals[0].reason, 'capability_lost')
  assert.equal(y.state.pending.length, 0)
  const z = step('up', y.state, [lock, card])
  assert.equal(z.reviews.length, 1)
  assert.notEqual(z.reviews[0].reviewId, x.reviews[0].reviewId)
})
test('explicit acknowledgment stays quiet on sync and cannot be replayed', () => {
  const x = trigger()
  x.state.pending = []
  const y = step('sync', x.state, [lock, card])
  assert.equal(y.state.pending.length, 0)
  assert.equal(step('install', y.state, [lock,card], [row], {before:[]}).reviews.length, 0)
})
test('record removal, status hold and replacement all retire existing reviews', () => {
  for (const [entries,reason] of [[[], 'record_removed'], [[{...row,status:'held'}],'record_held'],
    [[{...row,requires:[lock]}], 'record_changed'], [[{...row,idea:'Different words'}], 'record_changed']]) {
    const x = step('bind',trigger().state,[lock,card],entries)
    assert.equal(x.withdrawals[0].reason, reason)
    assert.equal(x.reviews.length + x.state.pending.length, 0)
  }
})
test('incomplete evidence, empty mappings and held entries never activate', () => {
  for (const overrides of [{source:''},{author:''},{idea:''},{obstacle:''},{requires:[]},{trigger:'  '},{test:''},{status:'held'},{status:'cancelled'}]) {
    const x = step('held',undefined,[lock,card],[{...row,...overrides}])
    assert.equal(x.holds[0].disposition,'HOLD_CONTEXT')
    assert.equal(x.reviews.length + x.state.pending.length, 0)
  }
})
test('a rewritten pending entry cannot be reported as previously matched', () => {
  const x = trigger()
  x.state.pending[0].entry.source = 'unrelated'
  assert.throws(() => step('replay', x.state, [lock,card]), /invalid review history/)
})
test('same IDs in other owner or project scopes cannot expose their records', () => {
  const x = step('foreign',undefined,[lock,card],[{...row,owner:'other'},{...row,project:'other'}])
  assert.deepEqual([...x.reviews,...x.withdrawals,...x.holds,...x.state.pending],[])
  assert.throws(() => step('x', x.state, [], [row], {project:'other'}), /scope/)
  assert.throws(() => step('x', x.state, [], [row], {owner:'other'}), /scope/)
})
test('duplicate scoped entries, missing IDs, and malformed tool names fail closed', () => {
  assert.throws(() => step('x',undefined,[],[row,row]), /duplicate/)
  assert.throws(() => step('x',undefined,[],[{...row,id:''}]), /identity/)
  assert.throws(() => step('x',undefined,[],[{...row,requires:['*']}] ),/invalid tool/)
  assert.throws(() => step('',undefined,[]),/event ID/)
  assert.throws(() => step('bad',undefined,['skill:Bad Name']),/invalid tool/)
})
test('skill and tool requirements remain distinct, with multiple eligible entries kept privately', () => {
  const entries = [row, {...row,id:'EXAMPLE-02',requires:[lock,'skill:quirk-line-lock']}]
  const x = step('lock',undefined, [lock],entries)
  assert.equal(x.reviews.length, 0)
  const y = step('both', x.state, [lock,'skill:quirk-line-lock',card],entries)
  assert.deepEqual(y.reviews.map(r=>r.id), ['EXAMPLE-01','EXAMPLE-02'])
  const z = step('lost',y.state,[lock,card],entries)
  assert.deepEqual(z.state.pending.map(r=>r.id), ['EXAMPLE-01'])
})
