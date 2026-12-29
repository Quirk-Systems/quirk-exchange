import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {registry, read, root} from './registry.mjs'
import {impact} from './impact.mjs'
import {question} from './possibilities.mjs'
const fixture=read(join(root,'examples/possibilities.json'))
const [row]=fixture.entries, {id,owner,project}=row
const before='quirk-line-lock@0.1.0', after='quirk-line-lock@0.2.0'
function setup(t) {
  const home=mkdtempSync(join(tmpdir(),'exchange-queue-'))
  t.after(()=>rmSync(home,{recursive:true,force:true}))
  const db=registry(home), file=join(home,'state.json')
  const bind=(doc=fixture)=>db.bindPossibilities(doc,owner,project)
  const raw=()=>readFileSync(file,'utf8')
  function cli(code,...args){
    const p=spawnSync(process.execPath,[join(root,'quirk.mjs'),...args],{cwd:home,env:{...process.env,QUIRK_HOME:home},encoding:'utf8'})
    assert.equal(p.status,code,p.stderr)
    return p.stdout?JSON.parse(p.stdout):null
  }
  return {home,db,bind,raw,cli,file}
}

test('preview predicts the last dependency and its loss without issuing a review',t=>{
  const {db,bind,raw}=setup(t)
  assert.equal(db.possibilities().bound,false)
  db.install(before)
  assert.equal(bind().rediscovery.pending,0)
  const start=raw()
  const projected=impact(db,[after]).results[0].hypotheticalRediscovery
  assert.deepEqual(projected,{wouldOpen:[id],wouldWithdraw:[],authority:'none'})
  assert.equal(raw(),start)
  assert.deepEqual(db.possibilities().pending,[])
  const opened=db.install(after,'update').rediscovery
  const [r]=db.possibilities().pending
  assert.equal(opened.opened[0],r.reviewId)
  assert.deepEqual(r.added,['quirk_revision_card'])
  assert.deepEqual(impact(db,[before]).results[0].hypotheticalRediscovery.wouldWithdraw,[id])
  assert.equal(question(db.possibilities(),id).revision,r.reviewId)
  assert.equal(db.syncPossibilities().rediscovery.opened.length,0)
  assert.deepEqual(db.install('quirk-line-lock','rollback').rediscovery.withdrawn,opened.opened)
  assert.throws(()=>question(db.possibilities(),id))
  assert.throws(()=>db.acknowledge(r.reviewId))
})
test('manual acknowledgement is specific and held entries never reactivate',t=>{
  const {db,bind}=setup(t)
  bind(); db.install(after)
  const q=db.possibilities().pending[0]
  db.acknowledge(q.reviewId)
  assert.equal(db.syncPossibilities().rediscovery.pending,0)
  db.install('quirk-line-lock','remove')
  db.install(after)
  const newer=db.possibilities().pending[0]
  assert.notEqual(q.reviewId,newer.reviewId)
  assert.throws(()=>db.acknowledge(q.reviewId))
  assert.deepEqual(bind({...fixture,entries:[{...row,status:'held'}]}).rediscovery.withdrawn,[newer.reviewId])
  db.install('quirk-line-lock','remove')
  assert.equal(db.install(after).rediscovery.pending,0)
})
test('pin and pending state commit together, reject cross-owner and corrupted changes',t=>{
  const {db,bind,raw,file}=setup(t)
  bind(); db.install(after)
  const s=raw()
  assert.throws(()=>bind({...fixture,entries:[row,row]}))
  assert.throws(()=>bind({...fixture,entries:[row,{...row,owner:'other'}]}))
  assert.throws(()=>db.bindPossibilities({...fixture,entries:[{...row,owner:'other'}]},'other',project))
  assert.equal(raw(),s)
  const broken=JSON.parse(s)
  broken.possibilities.state.pending[0].entry.idea='Changed'
  writeFileSync(file,JSON.stringify(broken))
  const saved=raw()
  assert.throws(()=>db.possibilities())
  assert.throws(()=>db.install('quirk-line-lock','remove'))
  assert.equal(raw(),saved)
})
test('CLI exports exactly a private Choice Engine question and keeps it out of the catalog',t=>{
  const {home,cli,raw}=setup(t)
  cli(0,'possibilities','bind',join(root,'examples/possibilities.json'),owner,project)
  cli(0,'install',before)
  const saved=raw()
  cli(1,'impact',after,'quirk_revision_card')
  cli(1,'possibilities','review',id,'stale.json')
  assert(!existsSync(join(home,'stale.json')))
  assert.equal(saved,raw())
  cli(0,'update',after)
  const pending=cli(0,'possibilities','list').pending
  assert.equal(pending.length,1)
  const card=cli(0,'possibilities','review',id,'review.json')
  assert.equal(card.reviewId,pending[0].reviewId)
  assert.equal(read(join(home,'review.json')).revision,card.reviewId)
  cli(1,'possibilities','review',id,'review.json')
  cli(0,'plugin','preview')
  const plugin=join(home,'preview/plugins/quirk-exchange')
  assert(!readFileSync(join(plugin,'.quirk/state.json'),'utf8').includes(row.id))
  writeFileSync(join(home,'query.json'),JSON.stringify({query:id}))
  assert.deepEqual(cli(0,'run','quirk_search','query.json'),[])
  const catalog=spawnSync(process.execPath,[join(root,'quirk.mjs'),'exchange','catalog.html'],{cwd:home,env:{...process.env,QUIRK_HOME:home}})
  assert.equal(catalog.status,0)
  assert(!readFileSync(join(home,'catalog.html'),'utf8').includes(row.id))
})

test('a different owner or source cannot open a hypothetical Unify review',async t=>{
  const {home,db,bind,raw}=setup(t)
  const {create,pack}=await import('./sdk.mjs')
  const old=registry(home,{releases:[],references:[]})
  old.ingest(pack(create('quirk-unify')))
  old.install('quirk-unify')
  bind({...fixture,entries:[{...row,requires:['quirk_unify']}]})
  const saved=raw()
  const r=impact(db,['quirk-unify@0.2.0']).results[0]
  assert(r.ownerOrSourceChanged && r.needsReview)
  assert(!r.hypotheticalRediscovery)
  assert.throws(()=>db.install('quirk-unify','update'),/Owner or source changed/)
  assert.equal(raw(),saved)
})
