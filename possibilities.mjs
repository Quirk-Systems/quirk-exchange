// A private per-profile copy of one owner's registry. Runs inside the pin transaction.
import { assert, canonical, sha } from './sdk.mjs'
import { rediscover } from './rediscovery.mjs'

export const namesOf = active => active.flatMap(p => [
  ...p.tools.map(t=>t.name), ...p.skills.map(s=>'skill:'+s.name)
]).sort()
const hash = x => sha(canonical(x))
const clean = (s,n) => typeof s==='string' && s.length<=n && s.trim()===s && s.length>0 &&
  s===s.normalize('NFC') && !/[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(s)

export function bind(s, registry, owner, project) {
  assert(clean(owner,80) && clean(project,100),'Owner and project required')
  assert(registry?.schema==='quirk.possibilities/1' && Array.isArray(registry.entries) &&
    registry.entries.length>0 && registry.entries.length<=500,'Expected 1–500 possibilities')
  assert(Buffer.byteLength(JSON.stringify(registry))<=1048576,'Registry exceeds 1 MiB')
  assert(registry.entries.every(e=>e?.owner===owner && e?.project===project && clean(e.id,76)),
    'Use one owner and project per profile, with short, stable IDs')
  const prior=s.possibilities
  assert(!prior || (prior.owner===owner && prior.project===project),'Use a separate profile for another owner or project')
  const digest=hash(registry)
  s.possibilities={owner,project,registry,digest,state:prior?.state}
  return {action:'bind-possibilities',digest,previous:prior?.digest??null}
}

// Only controls private queue state. No decision or activation gets inferred.
export function acknowledge(s,reviewId) {
  const q=s.possibilities?.state
  assert(q?.pending.some(r=>r.reviewId===reviewId),'Review is absent or no longer pending')
  q.pending=q.pending.filter(r=>r.reviewId!==reviewId)
  return {action:'acknowledge-review',reviewId}
}

export function reconcile(s,prior,active,event) {
  const p=s.possibilities
  if (!p || !['install','update','remove','rollback','bind-possibilities','sync-possibilities'].includes(event.action)) return
  assert(hash(p.registry)===p.digest,'Registry changed outside bind')
  const {owner,project,registry}=p
  const after=namesOf(active)
  const before=p.state?.capabilities??namesOf(prior)
  const eventId='change-'+hash([s.log.length,event,p.digest,s.active])
  const {reviews,withdrawals,holds,state}=rediscover({registry,before,after,owner,project,eventId,previous:p.state})
  p.state=state
  event.rediscovery={eventId,opened:reviews.map(r=>r.reviewId),withdrawn:withdrawals.map(r=>r.reviewId),
    held:holds.length,pending:state.pending.length,authority:'none'}
}
export function queue(s,active) {
  const p=s.possibilities
  if(!p)return {bound:false,pending:[]}
  assert(hash(p.registry)===p.digest,'Registry changed outside bind')
  assert(canonical([...p.state.capabilities].sort())===canonical(namesOf(active)),
    'Pins changed outside this client. Run possibilities sync')
  const checked=rediscover({registry:p.registry,owner:p.owner,project:p.project,previous:p.state,
    before:p.state.capabilities,after:p.state.capabilities,eventId:'validate'})
  assert(!checked.withdrawals.length && p.state.pending.every(q=>s.log.some(r=>
    r.rediscovery?.eventId===q.eventId && r.rediscovery.opened.includes(q.reviewId))),
    'Pending review no longer matches the registry or receipts')
  return {bound:true,owner:p.owner,project:p.project,digest:p.digest,entries:p.registry.entries.length,
    pending:p.state.pending,authority:'none'}
}

export function question(q,id) {
  const r=q.pending.find(r=>r.id===id)
  assert(r,'No current review for this ID')
  const short=text=>{
    const v=text.normalize('NFC').replace(/[\p{Cc}\p{Bidi_Control}\s]+/gu,' ').trim()
    return v.length<=178 ? v : Array.from(v).slice(0,88).join('').trimEnd()+'…'
  }
  const choice={project:q.project,subject:q.owner+'/'+r.id,revision:r.reviewId,
    prompt:'Review this idea after a capability change. '+short(r.entry.idea),
    A:'Try one bounded comparison',B:'Keep the current method',
    expected:'Test the original obstacle. '+short(r.entry.test),
    reconsider:'Review again if a required capability changes or the comparison fails.'}
  assert(clean(choice.revision,128) && clean(choice.subject,160) && clean(choice.prompt,240) &&
    clean(choice.expected,240),'Review contains text incompatible with this Choice Engine')
  return choice
}

// Compare an in-memory proposal without writing a queue or issuing a usable review ID.
export function simulate(s,active,candidate) {
  queue(s,active)
  const {registry,owner,project,state}=s.possibilities
  const after=namesOf([...active.filter(p=>p.name!==candidate.name),candidate])
  const {reviews,withdrawals}=rediscover({registry,owner,project,before:state.capabilities,after,previous:state,eventId:'preview'})
  return {wouldOpen:reviews.map(r=>r.id),wouldWithdraw:withdrawals.map(r=>r.id),authority:'none'}
}
