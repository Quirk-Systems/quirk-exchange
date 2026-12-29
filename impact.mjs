// One hypothetical package substitution. Examples use SDK data operations only.
import {registry} from './registry.mjs'
import {assert, canonical, run, schema, pack} from './sdk.mjs'

const names = (items, field) => items.flatMap(p => p[field].map(t => t.name))
const minus = (a, b) => a.filter(x => !b.includes(x))
const ref = p => p ? { name:p.name, version:p.version, sha256:pack(p).sha256 } : null

function preview(active, candidate, required) {
  const prior = active.find(p => p.name === candidate.name)
  const next = [...active.filter(p => p !== prior), candidate]
  const before = names(active, 'tools'), after = names(next, 'tools')
  const collisions = {}
  for (const field of ['skills', 'tools']) {
    const ids = names(next, field)
    collisions[field] = [...new Set(ids.filter((x,i) => ids.indexOf(x) !== i))]
  }
  const skills = {
    removed:minus(names(active,'skills'), names(next,'skills')),
    added:minus(names(next,'skills'), names(active,'skills')),
    changed:(prior?.skills ?? []).filter(s => candidate.skills.some(t =>
      t.name === s.name && canonical(t) !== canonical(s))).map(s => s.name)
  }
  const replay = []
  for (const old of prior?.tools ?? []) {
    const tool = candidate.tools.find(t => t.name === old.name)
    if (!tool) continue
    let result = 'input rejected'
    try {
      result = canonical(run(tool, old.example)) === canonical(old.expected)
        ? 'matches' : 'output changed'
    } catch { /* Rejections are reported without printing inputs. */ }
    replay.push({ tool:old.name, schemaChanged:canonical(schema(old)) !== canonical(schema(tool)), result })
  }
  const missingAfter = minus(required, after)
  const ownerOrSourceChanged=Boolean(prior && (prior.author!==candidate.author || prior.source!==candidate.source))
  const review = Boolean(ownerOrSourceChanged || missingAfter.length || minus(before, after).length ||
    skills.removed.length || skills.changed.length || collisions.tools.length || collisions.skills.length ||
    replay.some(t => t.schemaChanged || t.result !== 'matches'))
  return {
    from:ref(prior), to:ref(candidate), required,
    missingNow:minus(required, before), missingAfter,
    added:minus(after, before), removed:minus(before, after),
    skills, collisions, ownerOrSourceChanged, previousExampleReplay:replay, needsReview:review
  }
}

export function impact(db, [target,...requested]) {
  const demo = target === '--demo' && !requested.length
  const results = []
  if (demo) {
    // Reading only the bundled catalog keeps the example isolated from every profile.
    const catalog = registry(null)
    const a = catalog.bundle('quirk-line-lock@0.1.0').manifest
    const b = catalog.bundle('quirk-line-lock@0.2.0').manifest
    const required = ['quirk_line_lock', 'quirk_revision_card']
    results.push(preview([a], b, required), preview([b], a, required))
  } else {
    assert(/^[a-z][a-z0-9-]*@\d+\.\d+\.\d+$/.test(target ?? '') &&
      requested.every(t => /^[a-z][a-z0-9_]{1,62}$/.test(t)),
      'Usage: impact NAME@VERSION [TOOL ...] or impact --demo')
    const snapshot = db.snapshot()
    const candidate = db.bundle(target).manifest
    assert(canonical(snapshot.pins) === canonical(db.snapshot().pins), 'Profile changed. Retry the preview.')
    const report=preview(snapshot.active, candidate, [...new Set(requested)])
    if (!report.ownerOrSourceChanged && !report.collisions.skills.length && !report.collisions.tools.length) {
      const projected=db.previewPossibilities?.(candidate,snapshot.pins)
      if(projected)report.hypotheticalRediscovery=projected
    }
    results.push(report)
  }
  return {mode:demo?'bundled example':'local profile preview', results,
    limits:'Checks package tool names, skill changes, collisions and prior tool examples. No workflow execution, approval or profile change.'}
}
