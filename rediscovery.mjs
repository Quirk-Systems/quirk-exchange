// Local, declarative matching only. The caller supplies an observed
// active-profile transition, never a search result or hypothetical preview.
import { createHash } from 'node:crypto'

const format = 'quirk.rediscovery/1'
const isRecord = x => x && typeof x === 'object' && !Array.isArray(x)
const text = x => typeof x === 'string' && !!x.trim() && x.isWellFormed()
const check = (ok, message) => { if (!ok) throw Error('Rediscovery: ' + message) }
const label = x => text(x) && x.length <= 500 && x === x.trim() && !/[\u0000-\u001F\u007F]/.test(x)
const digest = x => createHash('sha256').update(JSON.stringify(x, (_, v) => isRecord(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v)).digest('hex')
function capabilities(xs) {
  check(Array.isArray(xs) && xs.every(c => label(c) &&
    /^(?:[a-z][a-z0-9_]{1,62}|skill:[a-z][a-z0-9-]{1,47})$/.test(c)), 'invalid tool or skill name')
  return [...new Set(xs)].sort()
}
function validPending(q, owner, project) {
  return isRecord(q) && q.owner === owner && q.project === project && q.id === q.entry?.id &&
    q.entry.owner === owner && q.entry.project === project && q.authority === 'none' &&
    q.disposition === 'REVIEW_REACTIVATION' && eligible(q.entry) && label(q.eventId) &&
    digest(q.requires) === digest(capabilities(q.entry.requires)) &&
    q.reviewId === digest({owner, project, eventId:q.eventId, row:q.entry})
}
function eligible(row) {
  return row.status === 'dormant' && row.requires.length > 0 &&
    [row.source, row.author, row.idea, row.obstacle, row.trigger, row.test].every(text)
}

// Source records stay dormant. The pending view can be exported for review
// or acknowledged by removing one reviewId. Held records never match.
export function rediscover({registry, before, after, owner, project, eventId, previous}) {
  check([owner, project, eventId].every(label), 'owner, project and event ID required')
  check(registry?.schema === 'quirk.possibilities/1' && Array.isArray(registry.entries), 'invalid registry')
  const records = new Map()
  for (const row of registry.entries) {
    check(isRecord(row) && [row.id, row.owner, row.project].every(label), 'invalid record identity')
    if (row.owner !== owner || row.project !== project) continue
    check(!records.has(row.id), 'duplicate scoped record ID')
    check(label(row.status), 'record status required')
    capabilities(row.requires)
    records.set(row.id, row)
  }
  const from = capabilities(before), to = capabilities(after)
  const state = previous == null ? {schema:format, owner, project, capabilities:from, pending:[], seen:[]} : structuredClone(previous)
  check(state.schema === format && state.owner === owner && state.project === project, 'state scope mismatch')
  check(Array.isArray(state.pending) && Array.isArray(state.seen) &&
    state.pending.every(q => validPending(q, owner, project)) &&
    new Set(state.pending.map(q => q.id)).size === state.pending.length, 'invalid review history')
  const reviews = [], withdrawals = [], holds = []
  const signature = digest({owner, project, from, to, records:Object.fromEntries(records)})
  const prior = state.seen.find(x => x.eventId === eventId)
  if (prior) {
    check(prior.signature === signature, 'event ID reused for different facts')
    return {reviews, withdrawals, holds, state}
  }
  check(JSON.stringify(state.capabilities) === JSON.stringify(from), 'out-of-order transition')
  const old = new Set(from), active = new Set(to)
  state.pending = state.pending.filter(q => {
    const row = records.get(q.id)
    const missing = q.requires.filter(c => !active.has(c))
    const reason = !row ? 'record_removed' : !eligible(row) ? 'record_held'
      : digest(row) !== digest(q.entry) ? 'record_changed' : missing.length ? 'capability_lost' : null
    if (!reason) return true
    withdrawals.push({id:q.id, owner, project, eventId, reviewId:q.reviewId, reason, missing,
      disposition:'PRESERVE_DORMANT', authority:'none'})
    return false
  })
  const pending = new Set(state.pending.map(q => q.id))
  for (const row of records.values()) {
    const id = row.id
    if (!eligible(row)) {
      holds.push({id, owner, project, disposition:'HOLD_CONTEXT', authority:'none'})
      continue
    }
    const required = capabilities(row.requires)
    const added = required.filter(c => !old.has(c) && active.has(c))
    if (!added.length || pending.has(id) || !required.every(c => active.has(c))) continue
    const reviewId = digest({owner, project, eventId, row})
    const review = {id, owner, project, eventId, reviewId, entry:structuredClone(row),
      requires:required, added, disposition:'REVIEW_REACTIVATION', authority:'none'}
    reviews.push(review)
    state.pending.push(structuredClone(review))
  }
  state.capabilities = to
  state.seen.push({eventId, signature})
  return {reviews, withdrawals, holds, state}
}
