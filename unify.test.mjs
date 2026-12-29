import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {registry,root} from './registry.mjs'
import {api,spec} from './server.mjs'
import {create,pack} from './sdk.mjs'
import {check} from './core.mjs'

const id='quirk_unify',pkg='quirk-unify',pin=pkg+'@0.2.0'
const fixture=registry(null).bundle(pin).manifest.tools[0]
const input=()=>structuredClone(fixture.example)
const run=x=>check(id,x)
const base=run(input())
function store(t){
  const path=mkdtempSync(join(tmpdir(),'unify-test-'))
  t.after(()=>rmSync(path,{force:true,recursive:true}))
  return {path,db:registry(path)}
}
test('Unify gives the same receipt after object key reordering and grants nothing',()=>{
  const {trial,source,consumer}=input()
  assert.deepEqual(run({trial,consumer,source:Object.fromEntries(Object.entries(source).reverse())}),fixture.expected)
  assert.equal(base.status,'consistent')
  assert.equal(base.authority,'none')
  assert.equal(base.executable,false)
  assert.equal(base.execution_verified,false)
})
for(const field of ['owner','project','subject','scope','revision','sha256']){
  test('Unify preserves a different '+field,()=>{
    const x=input()
    x.consumer[field]=field==='sha256'?'f'.repeat(64):'other'
    const r=run(x)
    assert.deepEqual(r.different,[field])
    assert.equal(r.status,({sha256:'content_conflict',revision:'revision_changed'})[field]||'separate')
    assert.notEqual(r.receipt_id,base.receipt_id)
  })
}
test('Unify distinguishes rejected controls, absent trials and stale test evidence',()=>{
  for(const key of ['positive','negative']){
    const x=input()
    x.trial[key]='fail'
    assert.equal(run(x).status,'handoff_failed')
    x.trial[key]='unobserved'
    assert.equal(run(x).status,'incomplete')
    assert.deepEqual(run(x).missing,['trial.'+key])
  }
  for(const key of ['owner','project','subject','scope','revision','sha256']){
    const x=input()
    x.trial[key]=key==='sha256'?'0'.repeat(64):'r1'
    assert.equal(run(x).status,'stale_trial')
  }
  for(const k of ['owner','scope','revision','sha256']){
    const gap=input()
    gap.source[k]='unknown'
    assert.equal(run(gap).status,'incomplete')
  }
  const unknown=input()
  for(const row of Object.values(unknown))row.sha256='unknown'
  assert.equal(run(unknown).status,'incomplete')
})
test('Unify does not infer a stale trial from missing labels in any letter case',()=>{
  for(const key of ['owner','project','subject','scope','revision']){
    for(const value of ['unknown','UNKNOWN','UnKnOwN','unobserved','Unobserved']){
      const x=input()
      x.trial[key]=value
      const r=run(x)
      assert.deepEqual(r.missing,['trial.'+key])
      assert.equal(r.status,'incomplete')
    }
  }
  const x=input()
  x.trial.owner='UNKNOWN'
  x.trial.revision='r1'
  assert.equal(run(x).status,'stale_trial')
})
test('Unify needs independent locators and tracks changed observations',()=>{
  const x=input()
  x.consumer.reference=x.source.reference
  assert.equal(run(x).status,'incomplete')
  x.consumer.reference='sample/reader-retest'
  assert.notEqual(run(x).receipt_id,base.receipt_id)
  assert.equal(run(x).status,'consistent')
})
test('Unify rejects extra fields, control characters and invalid results',()=>{
  const a=input()
  for(const [obj,key,value] of [['source','approved',true],['consumer','reference',' '],
    ['trial','sha256','bad'],['trial','negative','true'],['source','scope','a\nb']]){
    const x=structuredClone(a)
    x[obj][key]=value
    assert.throws(()=>run(x))
  }
  assert.throws(()=>run({...a,apply:true}))
  assert.throws(()=>run({source:a.source}))
})
test('A private package cannot claim the Unify core tool or inherit a public update',t=>{
  const {path,db}=store(t)
  const other=create('unrelated')
  other.tools=[fixture]
  assert.throws(()=>pack(other),/Unknown core tool/)
  const privateDraft=pack(create(pkg))
  const old=registry(path,{releases:[],references:[]})
  old.ingest(privateDraft);old.install(pkg)
  assert.throws(()=>db.install(pkg,'update'),/Owner or source changed/)
  assert.equal(db.snapshot().pins[pkg].sha256,privateDraft.sha256)
})
test('Unify CLI uses only a local pin and never mutates it during comparison',t=>{
  const {db,path}=store(t)
  const cli=(...args)=>spawnSync(process.execPath,[join(root,'bin.mjs'),...args],{
    env:{...process.env,QUIRK_HOME:path},cwd:path,encoding:'utf8'})
  assert.match(cli('unify','--example').stderr,/Install quirk-unify first/)
  assert.ok(!existsSync(join(path,'state.json')))
  db.install(pin)
  const read=()=>readFileSync(join(path,'state.json'),'utf8')
  const before=read()
  writeFileSync(join(path,'input.json'),JSON.stringify(input()))
  for(const args of [['unify','--example'],['unify','input.json'],['run',id,'input.json']]){
    const r=cli(...args)
    assert.equal(r.status,0,r.stderr)
    assert.deepEqual(JSON.parse(r.stdout),base)
  }
  assert.notEqual(cli('unify','--example','extra').status,0)
  assert.equal(read(),before)
  db.install(pkg,'remove')
  assert.match(cli('unify','--example').stderr,/Install quirk-unify first/)
})
test('Local HTTP and OpenAPI use the same Unify contract',async t=>{
  const {db}=store(t)
  db.install(pin)
  const snapshot=db.snapshot()
  const route='/v1/'+id
  const props=spec(snapshot).paths[route].post.requestBody.content['application/json'].schema
  assert.deepEqual(props.required,['source','consumer','trial'])
  const token='a'.repeat(48),server=api(snapshot,token)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const post=x=>fetch('http://127.0.0.1:'+server.address().port+route,{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(x)})
  assert.deepEqual(await (await post(input())).json(),base)
  assert.equal((await post({approved:true})).status,400)
  const changed=input();changed.consumer.project='another'
  assert.equal((await (await post(changed)).json()).status,'separate')
})
