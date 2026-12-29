import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {check} from "./core.mjs"
const read=file=>JSON.parse(readFileSync(file))
const grant=read('examples/grant.json'), output=read('examples/output.json')
const G='quirk_check_grant',O='quirk_check_output'
function trial(name,id,input,modify,status){
  input=structuredClone(input)
  test(name,()=>{
    const copy=structuredClone(input)
    modify(copy)
    if(!status)return assert.throws(()=>check(id,copy))
    const r=check(id,copy)
    assert.equal(r.status,status)
    assert.equal(r.executable,false)
  })
}
trial('scope',G,grant,()=>{},'subject_mismatch')
trial('revocation wins',G,grant,x=>x.grant.state='revoked','revoked')
grant.requested.scope='preview'
trial('matching',G,grant,()=>{},'runtime_check_required')
trial('inclusive start',G,grant,x=>x.at=x.grant.valid_from,'runtime_check_required')
trial('exclusive end',G,grant,x=>x.at=x.grant.expires_at,'expired')
trial('future',G,grant,x=>x.at='2025-01-01T00:00:00Z','not_yet_valid')
trial('empty window',G,grant,x=>x.grant.expires_at=x.grant.valid_from,'invalid_window')
trial('invalid time',G,grant,x=>x.at='2026-02-30T00:00:00Z')
trial('unknown field',G,grant,x=>x.approved=true)
trial('missing',G,grant,x=>delete x.grant)
trial('digest syntax',G,grant,x=>x.requested.payload_sha256='bad')
trial('baseline',O,output,()=>{},'matches_supplied_baseline')
trial('newline',O,output,x=>x.observed.stdout+='\n','mismatch')
trial('drift',O,output,x=>x.observed.revision='r5','mismatch')
trial('failed',O,output,x=>x.observed.exit_code=1,'nonzero_exit')
import {mkdirSync,mkdtempSync,rmSync,writeFileSync,cpSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {registry,root} from './registry.mjs'
import {api} from './server.mjs'
import {create,inspect,pack,run} from './sdk.mjs'
function temp(t){
 const home=mkdtempSync(join(tmpdir(),'quirk-test-'))
 t.after(()=>rmSync(home,{recursive:true,force:true}))
 return home
}
test('npm pack excludes synthetic private files at the root and in public folders',t=>{
 const home=temp(t),cwd=join(home,'fixture')
 for(const dir of ['.quirk','licenses/.quirk','examples'])mkdirSync(join(cwd,dir),{recursive:true})
 cpSync(join(root,'package.json'),join(cwd,'package.json'))
 const controls=['examples/grant.json','licenses/NOTICE']
 const markers=['private.html','.quirk/state.json','fixture.tgz','fixture.quirk.json',
   'licenses/private.html','licenses/.quirk/state.json','licenses/fixture.tgz',
   'licenses/fixture.quirk.json','examples/fixture.quirk.json']
 for(const file of [...controls,...markers])writeFileSync(join(cwd,file),'synthetic')
 const npm=process.env.npm_execpath?[process.execPath,process.env.npm_execpath]:['npm']
 const r=spawnSync(npm[0],[...npm.slice(1),'pack','--json','--offline','--ignore-scripts'],{
   cwd,encoding:'utf8',env:{...process.env,HOME:home,npm_config_cache:join(home,'cache')}})
 assert.equal(r.status,0,r.stderr)
 const paths=JSON.parse(r.stdout)[0].files.map(f=>f.path).sort()
 assert.deepEqual(paths,[...controls,'package.json'].sort())
})
test('all distributed releases replay examples and have notices',t=>{
 const db=registry(temp(t))
 const items=db.list()
 for(const p of items){
   if(p.status==='reference'){assert.throws(()=>db.install(p.name));continue}
   for(const version of p.versions)assert.ok(inspect(db.bundle(p.name+'@'+version)).notice)
   db.install(p.name)
 }
 const s=db.snapshot()
 assert.ok(s.skills.length>=10)
 assert.ok(s.tools.length>=9)
 assert.equal(s.skills.find(x=>x.name==='code-review').files.length,15)
 for(const tool of s.tools)assert.deepEqual(s.call(tool.name,tool.example),tool.expected)
})
test('pin, upgrade, rollback, remove and collisions',t=>{
 const db=registry(temp(t)),n='quirk-line-lock'
 db.install(n+'@0.1.0')
 assert.throws(()=>db.install(n))
 assert.equal(db.snapshot().tools.length,1)
 db.install(n,'update')
 assert.equal(db.snapshot().tools.length,2)
 assert.throws(()=>db.install(n+'@0.1.0','update'))
 db.install(n,'rollback')
 assert.equal(db.snapshot().tools.length,1)
 assert.throws(()=>db.install(n,'rollback'))
 const p=create('overlap')
 p.tools[0].name='quirk_line_lock'
 db.ingest(pack(p))
 assert.throws(()=>db.install(p.name))
 assert.deepEqual(Object.keys(db.snapshot().pins),[n])
 db.install(n,'remove')
 assert.deepEqual(db.snapshot().pins,{})
})
test('tampered file, wrong expectations, unknown fields and unsafe paths',()=>{
 const p=create('field-note'),b=pack(p)
 p.author='someone'
 assert.throws(()=>inspect(b))
 for(const path of ['../bad.md','assets/con.txt','agents/x.js','assets/../a.md','/etc/a.yaml']){
   const q=create('field-note');q.skills[0].files=[{path,text:'abc'}];assert.throws(()=>pack(q))
 }
 for(const id of ['a','--a','../etc','a-b;','con','__proto__','foo--x','constructor'])assert.throws(()=>create(id))
 p.tools[0].operation.kind='exec'
 assert.throws(()=>pack(p))
 const q=create('my-note')
 q.tools[0].expected.draft='bad'
 assert.throws(()=>pack(q))
 assert.throws(()=>pack({...create('clean'),hook:'forbidden'}))
})
test('literal text substitution and exact order with repeated lines',t=>{
 const p=create('my-note')
 assert.equal(run(p.tools[0],{event:'$&',question:'{{event}}'}).draft,'Observed $&\nQuestion for tomorrow • {{event}}')
 const db=registry(temp(t));db.install('quirk-line-lock')
 const s=db.snapshot()
 const check=draft=>s.call('quirk_line_lock',{locked:['a','b','a'],draft})
 assert.deepEqual(check('a\r\nb\na').positions,[1,2,3])
 assert.equal(check('a\na\nb').ordered,false)
 assert.equal(check('a\nb\na ').ordered,false)
})
test('independent creator and recipient, replacement guard and owner drift',t=>{
 const sender=registry(temp(t)),recipient=registry(temp(t))
 const p=create('field-note')
 sender.ingest(pack(p))
 const b=JSON.parse(JSON.stringify(sender.bundle(p.name)))
 recipient.ingest(b)
 assert.equal(recipient.ingest(b).action,'already_present')
 recipient.install(p.name)
 assert.deepEqual(recipient.snapshot().call('field_note_note',p.tools[0].example),p.tools[0].expected)
 assert.throws(()=>recipient.ingest(pack({...p,description:'edit'})))
 assert.throws(()=>recipient.ingest(pack({...p,author:'different',version:'0.2.0'})))
 recipient.ingest(pack({...p,description:'new',version:'0.2.0'}))
 recipient.install(p.name,'update')
 assert.equal(recipient.snapshot().pins[p.name].version,'0.2.0')
 assert.equal(sender.snapshot().active.length,0)
})
test('corrupt installation cannot run',t=>{
 const dir=temp(t),db=registry(dir)
 db.install('quirk-local')
 const path=join(dir,'state.json'),s=read(path)
 s.active['quirk-local'].sha256='junk'
 writeFileSync(path,JSON.stringify(s))
 assert.throws(()=>db.snapshot())
})
test('HTTP auth, discovery, OpenAPI, validation, origin and size',async t=>{
 const db=registry(temp(t))
 db.install('quirk-local')
 const token='x'.repeat(36)
 const server=api(db.snapshot(),token).listen(0,'127.0.0.1')
 await new Promise(resolve=>server.once('listening',resolve))
 t.after(()=>server.close())
 const base='http://127.0.0.1:'+server.address().port
 const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'}
 const post=(body,h={})=>fetch(base+'/v1/'+O,{method:'POST',headers:{...headers,...h},body})
 assert.equal((await fetch(base+'/v1/registry')).status,401)
 assert.equal((await fetch(base+'/v1/registry',{headers})).status,200)
 assert.equal((await (await fetch(base+'/openapi.json',{headers})).json()).openapi,'3.1.0')
 assert.deepEqual(await (await post(JSON.stringify(output))).json(),check(O,output))
 assert.equal((await post('{}')).status,400)
 assert.equal((await post('{')).status,400)
 assert.equal((await post('{}',{Origin:'https://example.org'})).status,403)
 assert.equal((await post('x'.repeat(524289))).status,413)
})
test('CLI creates, exports, imports, installs, runs and escapes an offline exchange',t=>{
 const home=temp(t)
 for(const f of ['core.mjs','registry.mjs','sdk.mjs','server.mjs','quirk.mjs','registry.json','template.html','LICENSE'])cpSync(join(root,f),join(home,f))
 function cli(...args){
   const r=spawnSync(process.execPath,['quirk.mjs',...args],{cwd:home,encoding:'utf8',env:{...process.env,QUIRK_HOME:join(home,'.quirk')}})
   assert.equal(r.status,0,r.stderr);return r.stdout
 }
 cli('create','demo-one')
 const path=join(home,'demo-one/quirk.json'),p=read(path)
 p.description='</script><script>bad()</script>'
 writeFileSync(path,JSON.stringify(p))
 cli('validate','demo-one')
 cli('pack','demo-one')
 const b=JSON.parse(cli('inspect','demo-one.quirk.json'))
 cli('import','demo-one.quirk.json',b.sha256)
 cli('install','demo-one')
 assert.equal(JSON.parse(cli('run','demo_one_note','--example')).draft,p.tools[0].expected.draft)
 cli('export','demo-one','copy.json')
 assert.deepEqual(read(join(home,'copy.json')),b)
 cli('exchange','share.html')
 assert.equal(readFileSync(join(home,'share.html'),'utf8'),readFileSync(join(root,'Exchange.html'),'utf8'))
 cli('exchange','private.html','--include-local')
 const local=readFileSync(join(home,'private.html'),'utf8')
 assert.ok(local.includes('demo-one'))
 assert.ok(!local.includes(p.description))
 cli('plugin','host')
 assert.equal(readFileSync(join(home,'host/plugins/quirk-exchange/skills/demo-one/SKILL.md'),'utf8'),p.skills[0].markdown)
})
test('candidate registry adds a separate reviewed capability, rejects digest drift',t=>{
 const home=temp(t)
 const input=join(home,'proposal.json')
 const p=pack({...create('example-workflow'),author:'Test author',license:'MIT',notice:readFileSync('LICENSE','utf8')})
 writeFileSync(input,JSON.stringify(p))
 const review=(sha,dir)=>spawnSync(process.execPath,['review.mjs',input,sha,join(home,dir)],{encoding:'utf8'})
 assert.notEqual(review('bad','bad').status,0)
 assert.equal(review(p.sha256,'next').status,0)
 const db=registry(join(home,'store'),read(join(home,'next','registry.json')))
 db.install(p.manifest.name)
 assert.equal(db.snapshot().tools[0].name,'example_workflow_note')
})
test('bundled read-only catalog reproduces the published HTML and version metadata', () => {
 const db=registry(null)
 const entries=db.list('',true)
 assert.throws(()=>db.install('quirk-line-lock'),/Read-only/)
 const current=entries.find(p=>p.name==='quirk-line-lock')
 assert.equal(current.earlier[0].manifest.version,'0.1.0')
 assert.equal(current.earlier[0].manifest.tools.length,1)
 const data=JSON.stringify({packages:entries}).replaceAll('<','\\u003c')
 const expected=readFileSync('template.html','utf8').replace('__REGISTRY_JSON__',()=>data)
 assert.equal(expected,readFileSync('Exchange.html','utf8'))
})
test('registry refuses undefined changes and versioned rollback selectors',t=>{
 const db=registry(temp(t))
 db.install('quirk-line-lock@0.1.0')
 assert.throws(()=>db.install('quirk-line-lock','upgrade-anyway'))
 assert.throws(()=>db.install('quirk-line-lock@0.2.0','rollback'))
 assert.equal(db.log().length,1)
})
test('schema and runtime agree on maximum item length',t=>{
 const db=registry(temp(t));db.install('quirk-line-lock')
 const s=db.snapshot(),tool=s.definitions.find(t=>t.name==='quirk_line_lock')
 assert.equal(tool.inputSchema.properties.locked.items.maxLength,1024)
 assert.throws(()=>s.call(tool.name,{locked:['x'.repeat(1025)],draft:'x'}))
})
test('installed CLI works across directories, separates homes and hides user pins in shared HTML',t=>{
 const home=temp(t),another=temp(t)
 const run=(args,cwd,envHome=home)=>{
   const r=spawnSync(process.execPath,[join(root,'bin.mjs'),...args],{cwd,encoding:'utf8',env:{...process.env,QUIRK_HOME:envHome}})
   assert.equal(r.status,0,r.stderr);return r.stdout
 }
 run(['install','quirk-line-lock@0.1.0'],home)
 assert.equal(JSON.parse(run(['list'],another))['quirk-line-lock'].version,'0.1.0')
 assert.deepEqual(JSON.parse(run(['list'],another,another)),{})
 run(['exchange','public.html'],another)
 assert.equal(readFileSync(join(another,'public.html'),'utf8'),readFileSync(join(root,'Exchange.html'),'utf8'))
})
