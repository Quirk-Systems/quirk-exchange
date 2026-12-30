import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {pack,inspect} from '../../sdk.mjs'
import {registry} from '../../registry.mjs'
import {validate} from './forge.mjs'

const script=fileURLToPath(new URL('forge.mjs',import.meta.url))
const manifest=JSON.parse(readFileSync(new URL('quirk.json',import.meta.url)))
function temp(t) {
  const dir=mkdtempSync(join(tmpdir(),'forge-smoke-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  return dir
}
function invoke(cwd,expected,...args) {
  const r=spawnSync(process.execPath,[script,...args],{cwd,encoding:'utf8',timeout:10000})
  assert.equal(r.status,expected,r.stderr+' '+r.stdout)
  return expected===2?r.stderr:JSON.parse(r.stdout)
}
test('Import and pin all eight examples in an isolated Exchange profile',t=>{
  const db=registry(temp(t)), b=pack(manifest)
  assert.equal(b.sha256,'36aac0272037cb1d763ccacdd8d1d1e97bf9ea0d307d89ad82f678d57b860504')
  assert.equal(db.ingest(b).action,'import')
  assert.equal(db.install('forge-workflows@0.1.0').action,'install')
  const snap=db.snapshot()
  assert.equal(snap.tools.length,8)
  for (const tool of manifest.tools) {
    assert.deepEqual(snap.call(tool.name,tool.example),tool.expected)
    assert.throws(()=>snap.call(tool.name,{...tool.example,approve:true}))
  }
  assert.equal(snap.call('forge_edit',{locked:['A','B'],draft:'B\nA'}).ordered,false)
  b.manifest.version='0.1.1'
  assert.throws(()=>inspect(b),/Digest/)
})
function fixture(t) {
  const cwd=temp(t), put=(name,bytes)=>writeFileSync(join(cwd,name),bytes)
  const read=name=>JSON.parse(readFileSync(join(cwd,name)))
  const cmd=(...args)=>invoke(cwd,0,...args)
  const bad=(...args)=>invoke(cwd,1,...args)
  const reject=(...args)=>invoke(cwd,2,...args)
  put('a','Last boat.'); put('b','Last[turn]boat.'); put('c','Lost[turn]boat.')
  assert.equal(cmd('create','a','b','r1','book','Last boat.').output_verified,true)
  return {cwd,put,read,cmd,bad,reject}
}
test('Eight local methods. Break an edit, recover the old revision and reopen both copies',t=>{
  const {cmd,bad,reject,read}=fixture(t)
  assert.deepEqual(cmd('design','r1').page_lengths,[4,5])
  assert.equal(cmd('code','r1','b').comparison.status,'matches_supplied_baseline')
  assert.deepEqual(bad('code','r1','c').failed,['candidate_bytes'])
  assert.equal(cmd('edit','r1','c','r2').revision,2)
  assert.deepEqual(bad('run','r2','c').failed,['protected_phrase'])
  assert.match(cmd('document','r2').draft,/protected_phrase/)
  assert.equal(cmd('update','r2','R1','restored').revision,1)
  assert.deepEqual(read('restored').history,read('r2').history)
  assert.deepEqual(read('restored').work,read('r1').work)
  assert.equal(cmd('extract','restored','copy').output_verified,true)
  assert.equal(cmd('sync','restored','copy').state,'UNCHANGED')
  assert.equal(cmd('run','restored','copy').trial.decision,'human_review')
  assert.match(reject('recover','r2','R1','r2'),/EEXIST/)
  assert.equal(read('r2').base,2)
})
test('Dirty work survives recovery, old results stay attached, invalid history stops',t=>{
  const {put,read,cmd,reject}=fixture(t), p=read('r1')
  p.work.draft='A different ending.'
  p.runs=[{rev:1,when:'example',pass:true}]
  put('dirty',JSON.stringify(p))
  cmd('recover','dirty','R1','next')
  assert.deepEqual(read('next').history[1].copy,p.work)
  assert.deepEqual(read('next').runs,p.runs)
  assert.match(reject('recover','dirty','R2','not-written'),/Unknown checkpoint/)
  p.runs[0].pass=false
  assert.throws(()=>validate(p),/Recorded result/)
  p.history[0].parent=1
  assert.throws(()=>validate(p),/Invalid revision/)
})
test('Three-way comparison holds on missing base, divergence or a newer destination',t=>{
  const {bad,put,cmd,reject}=fixture(t)
  assert.equal(bad('sync','r1','c').state,'UNKNOWN_BASE')
  assert.equal(bad('sync','r1','c','b').state,'DESTINATION_AHEAD')
  assert.equal(bad('sync','r1','c','c').state,'MODIFIED')
  assert.equal(bad('sync','r1','c','a').state,'CONFLICT')
  put('extra','Last[turn]boat.\n')
  assert.equal(bad('sync','r1','extra').matches,false)
  put('large',Buffer.alloc(2000001))
  assert.match(reject('verify','large'),/bounded regular file/)
  assert.equal(cmd('verify','r1').byte_comparison,'omitted')
})
test('JSON work remains inert, syntax is checked, and new work does not inherit a pass',t=>{
  const {cmd,bad,put}=fixture(t)
  put('source','{"count":1}'); put('broken','{"count":2,}'); put('repair','{"count":2}')
  cmd('create','source','broken','bad','json')
  assert.deepEqual(bad('code','bad').failed,['json_syntax'])
  cmd('edit','bad','repair','good')
  assert.equal(cmd('run','good').pass,true)
  assert.deepEqual(bad('run','bad').failed,['json_syntax'])
})

// Optional integration input stays outside the repo. Use a passing, checkpointed
// project with room for one more checkpoint. Never print its text or path.
if (process.env.FORGE_PROJECT || process.env.FORGE_TEXT) {
  test('External Forge save survives verification, a changed copy and recovery',t=>{
    const cwd=temp(t), file=process.env.FORGE_PROJECT, candidate=process.env.FORGE_TEXT
    assert.ok(file && candidate,'Provide both absolute paths')
    const baseline=invoke(cwd,0,'verify',file,candidate)
    assert.ok(baseline.revision && baseline.checkpoints<64)
    const saved=readFileSync(candidate,'utf8')
    const change=saved.length<16000?saved+'!':(saved.startsWith('!')?'?':'!')+Array.from(saved).slice(1).join('')
    writeFileSync(join(cwd,'changed'),change,{mode:0o600})
    assert.deepEqual(invoke(cwd,1,'verify',file,'changed').failed,['candidate_bytes'])
    const edited=invoke(cwd,0,'edit',file,'changed','next')
    assert.equal(edited.checkpoints,baseline.checkpoints+1)
    const restored=invoke(cwd,0,'recover','next','R'+baseline.revision,'restored')
    assert.equal(restored.checkpoints,edited.checkpoints)
    assert.equal(restored.candidate_sha256,baseline.candidate_sha256)
    assert.equal(invoke(cwd,0,'verify','restored',candidate).pass,true)
    assert.equal(invoke(cwd,0,'verify',file,candidate).project_sha256,baseline.project_sha256)
  })
}
