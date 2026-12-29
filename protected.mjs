// Compare two supplied texts by position. Only content in editable slots is masked.
// Line separators always belong to the protected structure, including a final LF.
import {assert, run, sha} from './sdk.mjs'

function rows(text) {
  assert(typeof text === 'string' && text.isWellFormed(), 'Expected well-formed Unicode text')
  const parts=text.split(/(\r\n|[\n\r\v\f\u0085\u2028\u2029])/u)
  if (parts.at(-1)==='') parts.pop()
  const lines=[]
  for (let i=0;i<parts.length;i+=2) lines.push([parts[i],parts[i+1]??''])
  return lines
}

export function checkProtected(original, revision, editable) {
  const source=rows(original), draft=rows(revision)
  assert(Array.isArray(editable), 'Editable positions must be an array')
  const slots=new Set()
  for (const n of editable) {
    assert(Number.isSafeInteger(n) && n>=1 && n<=source.length, 'Invalid editable position')
    assert(!slots.has(n), 'Duplicate editable position')
    slots.add(n)
  }
  const changed=[], violations=[]
  for (let i=0;i<Math.max(source.length,draft.length);i++) {
    const a=source[i], b=draft[i]
    if (a && b && a[0]===b[0] && a[1]===b[1]) continue
    changed.push(i+1)
    if (!a || !b || a[1]!==b[1] || !slots.has(i+1)) violations.push(i+1)
  }

  // A typed null cannot collide with literal text. A compact transcript keeps
  // long documents inside quirk_check_output's 65,536-character input limit.
  const transcript=lines=>JSON.stringify({
    lines:lines.length,
    protectedSha256:sha(JSON.stringify(lines.map(([s,end],i)=>[slots.has(i+1)?null:s,end])))
  })
  const sourceSha256=sha(original)
  const id={case_id:'line-lock-positions-v1', revision:sourceSha256}
  const expected={...id,sha256:sha(transcript(source))}
  const observed={...id,stdout:transcript(draft),exit_code:0}
  const proof=run({name:'quirk_check_output',operation:{kind:'core'}},{expected,observed})
  const ok=source.length===draft.length && !violations.length && proof.status==='matches_supplied_baseline'
  return {
    ok, status:ok?'protected':source.length!==draft.length?'line_count_changed':'protected_change',
    lineCount:source.length, revisionLineCount:draft.length, protectedCount:source.length-slots.size,
    editable:[...slots].sort((a,b)=>a-b), changed, violations,
    sourceSha256, revisionSha256:sha(revision), expectedSha256:expected.sha256,
    observedSha256:proof.actual.sha256, comparison:proof.status, executable:false
  }
}
