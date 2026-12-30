// Local source adapter for the Exchange package. Drafts are never executed.
import {constants as C, openSync, closeSync, readSync, fstatSync, writeFileSync, fsyncSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {assert, inspect, pack, run, sha} from '../../sdk.mjs'
import {registry} from '../../registry.mjs'

const MAX = 2000000, TEXT = 16000, SCHEMA = 'quirk.forge.work/1'
const utf8 = b => new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(b)
const timestamp = () => new Date().toISOString()
function read(file, limit = MAX) {
  const fd = openSync(file, C.O_RDONLY | (C.O_NOFOLLOW || 0) | (C.O_NONBLOCK || 0))
  try {
    const st = fstatSync(fd)
    assert(st.isFile() && st.size <= limit, 'Expected a bounded regular file')
    const buf = Buffer.alloc(st.size + 1)
    let n = 0, chunk
    while(n < buf.length && (chunk = readSync(fd,buf,n,buf.length-n,null))) n += chunk
    const end = fstatSync(fd)
    assert(n === st.size && end.size === n && end.ctimeMs === st.ctimeMs, 'File changed during read')
    return buf.subarray(0,n)
  } finally { closeSync(fd) }
}
function writeNew(file, bytes) {
  const fd = openSync(file,'wx',0o600)
  try { writeFileSync(fd,bytes); fsyncSync(fd) } finally { closeSync(fd) }
  assert(read(file).equals(bytes),'Output readback failed. Inspect the new file.')
}
function fields(obj, names) {
  const keys = names.split(' ')
  assert(obj && Object.getPrototypeOf(obj) === Object.prototype &&
    Object.keys(obj).length === keys.length && keys.every(k=>Object.hasOwn(obj,k)), 'Unexpected record shape')
}
function text(s,max=TEXT,line=false) {
  assert(typeof s==='string' && s.length<=max && s.isWellFormed() && !s.includes('\0') &&
    (!line || (s.trim() && !/[\p{Cc}\p{Bidi_Control}]/u.test(s))), 'Invalid or oversized text')
}
function copy(c) {
  fields(c,'draft mode lock question')
  assert(['text','book','json'].includes(c.mode),'Unknown format')
  text(c.draft); text(c.lock,240); text(c.question,240)
}
const same = (a,b) => ['draft','mode','lock','question'].every(k=>a[k]===b[k])
const current = p => p.base && same(p.work,p.history[p.base-1].copy) ? p.base : null
const pages = w => w.mode==='book' ? w.draft.split('[turn]') : [w.draft]
function failures(p,w=p.work) {
  const failed = [], parts = pages(w)
  if (!p.original.trim() || !w.draft.trim()) failed.push('empty')
  if (p.original===w.draft) failed.push('unchanged')
  if (w.lock && (!p.original.includes(w.lock) || !parts.join(' ').includes(w.lock))) failed.push('protected_phrase')
  if (w.mode==='book' && (parts.length>32 || parts.length<2 || parts.some(s=>!s.trim()))) failed.push('page_turns')
  if (w.mode==='json') {
    try {
      const root = JSON.parse(w.draft)
      if (!root || typeof root!=='object') failed.push('json_root')
    } catch { failed.push('json_syntax') }
  }
  if (!w.question.trim()) failed.push('question')
  return failed
}
export function validate(p) {
  fields(p,'schema id project origin original work base history observations runs')
  assert(p.schema===SCHEMA && typeof p.id==='string' && /^[a-f0-9]{24}$/.test(p.id),'Wrong project schema or ID')
  text(p.project,100,true); text(p.origin,240,true); text(p.original); copy(p.work)
  for (const [a,n] of [[p.history,64],[p.runs,128],[p.observations,128]])
    assert(Array.isArray(a) && a.length<=n,'History limit exceeded')
  function ref(k,lo=1,hi=p.history.length) {
    assert(Number.isInteger(k) && k>=lo && k<=hi,'Invalid revision')
  }
  ref(p.base,0)
  for(const [i,h] of p.history.entries()) {
    fields(h,'parent copy note when'); ref(h.parent,0,i); copy(h.copy)
    text(h.note,120,true); text(h.when,40,true)
  }
  for(const r of p.runs) {
    fields(r,'rev when pass'); ref(r.rev); text(r.when,40,true)
    assert(r.pass===(failures(p,p.history[r.rev-1].copy).length===0),'Recorded result conflicts with saved copy')
  }
  for(const o of p.observations) {
    fields(o,'rev decision text when'); ref(o.rev); text(o.when,40,true); text(o.text,1200)
    assert(['Original','Candidate','Tie','Neither','Defer','Observation only'].includes(o.decision),'Invalid reading')
  }
  assert(Buffer.byteLength(JSON.stringify(p))<=MAX,'Project over 2 MB')
  return p
}
function checkpoint(p,note) {
  if(current(p)) return
  p.history.push({parent:p.base,copy:{...p.work},note,when:timestamp()})
  p.base=p.history.length
}
function load(path) {
  const bytes=read(path)
  return {bytes,p:validate(JSON.parse(utf8(bytes)))}
}
const manifest=inspect(pack(JSON.parse(utf8(read(new URL('quirk.json',import.meta.url),512000)))))
function apply(name,data) {
  return run(manifest.tools.find(t=>t.name==='forge_'+name),data)
}
const usage='create ORIGINAL DRAFT OUT MODE [LOCK] | edit PROJECT DRAFT OUT | design PROJECT | code PROJECT [TEXT] | document PROJECT | update PROJECT Rn OUT | sync PROJECT TEXT [BASE] | run PROJECT [TEXT] | extract PROJECT OUT'
function execute([cmd,...args]) {
  const action=({verify:'code',recover:'update'})[cmd] ?? cmd
  const range=new Map([['create',[4,5]],['edit',[3]],['design',[1]],['code',[1,2]],['document',[1]],['update',[3]],['sync',[2,3]],['run',[1,2]],['extract',[2]]])
  assert(range.get(action)?.includes(args.length),'Usage: node examples/forge-workflows/forge.mjs '+usage)
  const [file,second,third,mode,lock='']=args
  const readText=path=>utf8(read(path,TEXT*4))
  let p, bytes, out, extra={}
  if (action==='create') {
    const original=readText(file), draft=readText(second)
    const work={mode,draft,lock,question:'What changes for the reader?'}
    p={schema:SCHEMA,id:randomBytes(12).toString('hex'),project:'Local comparison',origin:'Source SHA-256 '+sha(original),original,work,history:[],observations:[],runs:[],base:0}
    checkpoint(p,'First candidate')
    out=third
  } else {
    ;({p,bytes}=load(file))
    if (action==='edit' || action==='update') {
      const old=p.history.length
      if (action==='update') {
        assert(/^R[1-9][0-9]?$/.test(second) && Number(second.slice(1))<=old,'Unknown checkpoint')
        checkpoint(p,'Working copy before recovery')
        p.base=Number(second.slice(1))
        p.work={...p.history[p.base-1].copy}
      } else {
        const draft=readText(second)
        assert(draft!==p.work.draft,'No edit to save')
        checkpoint(p,'Working copy before edit')
        p.work={...p.work,draft}
        checkpoint(p,'Edited candidate')
      }
      extra={source_sha256:sha(bytes),preserved_checkpoints:old}
      out=third
    }
  }
  if (out) {
    bytes=Buffer.from(JSON.stringify(validate(p)))
    writeNew(out,bytes)
    extra.output_verified=true
  }
  const candidate=Buffer.from(p.work.draft), digest=sha(candidate), revision=current(p)
  const result={action,project:p.id,revision,checkpoints:p.history.length,project_sha256:sha(bytes),candidate_sha256:digest,authority:'none',...extra}
  if (action==='extract') {
    writeNew(second,candidate)
    return {...result,output_verified:true}
  }
  if (action==='design') {
    return {...result,format:p.work.mode,page_lengths:pages(p.work).map(s=>s.length),unit:'UTF-16',structural_failures:failures(p)}
  }
  const failed=failures(p)
  if (action==='document') {
    const readingCount=revision ? p.observations.filter(o=>o.rev===revision).length : 0
    return {...result,structural_failures:failed,recorded_readings:readingCount,...apply('document',{
      source:'project '+p.id,revision:revision?'R'+revision:'uncheckpointed draft',
      observation:failed.length?'Check '+failed.join(', '):'Structural checks passed locally.',
      recover:revision?'Open R'+revision+' in a fresh copy.':'Extract the working text before switching revisions.',
      open:'Review with the owner. Reading records are supplied by the file.'})}
  }
  if (action==='sync') {
    const dst=read(second,TEXT*4), base=third?read(third,TEXT*4):null
    const state=candidate.equals(dst)?'UNCHANGED':!base?'UNKNOWN_BASE':base.equals(dst)?'MODIFIED':
      base.equals(candidate)?'DESTINATION_AHEAD':'CONFLICT'
    // Byte comparison only. The files carry no independent owner statement.
    return {...result,state,destination_sha256:sha(dst),base_sha256:base?sha(base):null,matches:state==='UNCHANGED',writes:0}
  }
  if (action==='code' || action==='run') {
    const target=second?read(second,TEXT*4):null
    if (target) {
      const observed=utf8(target)
      const identity={case_id:p.id,revision:result.project_sha256}
      const tool=registry(null).bundle('quirk-local@0.1.0').manifest.tools.find(t=>t.name==='quirk_check_output')
      const replay=run(tool,{expected:{...identity,sha256:digest},observed:{...identity,stdout:observed,exit_code:0}})
      result.comparison=replay
      if (!candidate.equals(target) || replay.status!=='matches_supplied_baseline') failed.push('candidate_bytes')
    }
    result.byte_comparison=target?'performed':'omitted'
    if (action==='run') result.trial=apply('run',{
      prediction:'The working copy meets its format and preservation rules.',
      threshold:'Zero failed checks for the supplied inputs.',
      observation:failed.length?'Failed '+failed.join(', '):'All supplied structural checks passed.'})
    return {...result,scope:'structural',failed,pass:!failed.length}
  }
  return {...result,structural_failures:failed}
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const result=execute(process.argv.slice(2))
    console.log(JSON.stringify(result,null,2))
    if(result.pass===false || result.matches===false) process.exitCode=1
  } catch(e) {
    console.error(e instanceof SyntaxError?'Invalid project JSON':e.message)
    process.exitCode=2
  }
}
