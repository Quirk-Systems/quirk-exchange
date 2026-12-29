import {realpathSync,mkdirSync,writeFileSync,readFileSync,copyFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {create,assert,name,pack,inspect} from './sdk.mjs'
import {root,read,registry} from './registry.mjs'
import {api,stdio,spec} from './server.mjs'
const json=x=>JSON.stringify(x,null,2)+'\n'
const save=(file,value)=>writeFileSync(file,typeof value==='string'?value:json(value),{flag:'wx'})
const print=x=>console.log(typeof x==='string'?x:JSON.stringify(x,null,2))
// npm may launch via a symlink. QUIRK_HOME can be set for either entry point.
const entry=realpathSync(process.argv[1])
const runner=entry===join(root,'bin.mjs')?'quirk':
  entry===resolve('quirk.mjs')?'node quirk.mjs':
  "node '"+entry.replaceAll("'",process.platform==='win32'?"''":"'\\''")+"'"
const usage=`Quirk Exchange   0.4.0-rc.1   •   Node.js 22+
  ${runner} search [words]
  show NAME[@VERSION]   install NAME[@VERSION]   list   history
  unify --example    unify INPUT.json    (requires quirk-unify)
  run TOOL --example    run TOOL INPUT.json     skill SKILL
  protected ORIGINAL.txt REVISION.txt EDITABLE.json
  possibilities bind FILE OWNER PROJECT    possibilities list | sync
  possibilities review ID NEW.json         possibilities ack REVIEW_ID
  impact NAME@VERSION [TOOL ...]   impact --demo
  update NAME[@VERSION]   rollback NAME   remove NAME
  create NAME    validate FOLDER    pack FOLDER [OUT]
  inspect FILE   import FILE [SHA256]   export NAME[@VERSION] [OUT]
  exchange OUT.html [--include-local]   plugin NEW_FOLDER   spec   api [--ephemeral]   mcp
`
const [cmd,a,b,...rest]=process.argv.slice(2)
const home=process.env.QUIRK_HOME || join(root,'.quirk')
const db=registry(home)
function plugin(dest){
  const s=db.snapshot()
  assert(s.active.length,'Install at least one package')
  const target=resolve(dest)
  const path=join(target,'plugins/quirk-exchange')
  mkdirSync(target)
  mkdirSync(join(target,'.agents/plugins'),{recursive:true})
  mkdirSync(join(path,'.codex-plugin'),{recursive:true})
  mkdirSync(join(path,'skills'))
  save(join(target,'.agents/plugins/marketplace.json'),{name:'quirk-community',interface:{displayName:'Quirk Exchange'},plugins:[{name:'quirk-exchange',source:{source:'local',path:'./plugins/quirk-exchange'},policy:{installation:'AVAILABLE',authentication:'ON_INSTALL'},category:'Productivity'}]})
  const meta={name:'quirk-exchange',version:'0.4.0-rc.1',description:'Run a pinned set of Quirk capabilities.',skills:'./skills/',mcpServers:'./.mcp.json'}
  save(join(path,'plugin.json'),meta)
  save(join(path,'.codex-plugin/plugin.json'),meta)
  save(join(path,'.mcp.json'),{mcpServers:{'quirk-exchange':{cwd:'.',command:'node',args:['./server.mjs']}}})
  for(const file of ['server.mjs','sdk.mjs','registry.mjs','core.mjs','possibilities.mjs','rediscovery.mjs','LICENSE'])copyFileSync(join(root,file),join(path,file))
  save(join(path,'registry.json'),{releases:s.active.map(pack),references:[]})
  mkdirSync(join(path,'.quirk'))
  save(join(path,'.quirk/state.json'),{active:s.pins,releases:[],history:{},log:[]})
  save(join(path,'NOTICES.txt'),s.active.map(p=>p.name+' '+p.version+'\n'+p.source+'\n'+p.notice).join('\n\n'))
  for(const sk of s.skills){
    mkdirSync(join(path,'skills',sk.name))
    save(join(path,'skills',sk.name,'SKILL.md'),sk.markdown)
    for(const file of sk.files||[]){
      mkdirSync(join(path,'skills',sk.name,file.path.split('/')[0]),{recursive:true})
      save(join(path,'skills',sk.name,file.path),file.text)
    }
  }
  print({marketplace:target,installed:s.pins})
}
try{
  switch(cmd){
    case 'search':print(db.list(process.argv.slice(3).join(' ')).map(p=>p.name+'@'+p.version+' ['+p.status+'] '+p.description).join('\n')||'No matches');break
    case 'show':print(db.list().find(p=>p.name===a&&p.status==='reference')??db.bundle(a));break
    case 'list':print(db.snapshot().pins);break
    case 'history':print(db.log());break
    case 'protected':{
      assert(a && b && rest.length===1,'Expected source, revision and editable indexes')
      const {checkProtected}=await import('./protected.mjs')
      const utf8=file=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(readFileSync(file))
      const report=checkProtected(utf8(a),utf8(b),read(rest[0]))
      print(report)
      if(!report.ok)process.exitCode=1
      break
    }
    case 'possibilities':{
      if(a==='bind' && b && rest.length===2) print(db.bindPossibilities(read(b),...rest))
      else if(a==='list' && b===undefined) print(db.possibilities())
      else if(a==='sync' && b===undefined) print(db.syncPossibilities())
      else if(a==='ack' && b && !rest.length) print(db.acknowledge(b))
      else if(a==='review' && b && rest.length===1 && rest[0].endsWith('.json')){
        const {question}=await import('./possibilities.mjs')
        const card=question(db.possibilities(),b)
        writeFileSync(rest[0],json(card),{flag:'wx',mode:0o600})
        print({file:rest[0],reviewId:card.revision,authority:'none'})
      }else throw Error('Check possibilities arguments. Run help')
      break
    }
    case 'impact':{
      const {impact}=await import('./impact.mjs')
      const report=impact(db,process.argv.slice(3))
      print(report)
      if(a!=='--demo'&&report.results[0].needsReview)process.exitCode=1
      break
    }
    case 'install':case 'update':case 'remove':case 'rollback':
      assert(!b&&(!['remove','rollback'].includes(cmd)||!a.includes('@')),'Check selector')
      print(db.install(a,cmd));break
    case 'skill':print(db.snapshot().readSkill(a));break
    case 'unify':{
      assert(a&&!b&&!rest.length,'Expected one input file or --example')
      const s=db.snapshot(),tool=s.tools.find(t=>t.name==='quirk_unify')
      assert(tool&&tool.operation.kind==='core','Install quirk-unify first')
      print(s.call(tool.name,a==='--example'?tool.example:read(a)));break
    }
    case 'run':{
      const s=db.snapshot(),tool=s.tools.find(t=>t.name===a)
      if(b==='--example')assert(tool,'Install package first or supply JSON for discovery')
      print(s.call(a,b==='--example'?tool.example:read(b)));break
    }
    case 'create':{
      const p=create(a);mkdirSync(p.name);save(join(p.name,'quirk.json'),p)
      print('Edit '+p.name+'/quirk.json then run '+runner+' pack '+p.name);break
    }
    case 'validate':case 'pack':{
      const bundle=pack(read(join(a,'quirk.json')))
      const dest=b||bundle.manifest.name+'.quirk.json'
      if(cmd==='pack')save(dest,bundle)
      print({name:bundle.manifest.name,version:bundle.manifest.version,sha256:bundle.sha256,...cmd==='pack'?{file:dest}:{}});break
    }
    case 'inspect':case 'import':{
      const bundle=read(a);inspect(bundle)
      if(b)assert(b===bundle.sha256,'Expected digest differs')
      print(cmd==='import'?db.ingest(bundle):bundle);break
    }
    case 'export':{
      const bundle=db.bundle(a),file=b||bundle.manifest.name+'.quirk.json'
      save(file,bundle);print({file,sha256:bundle.sha256});break
    }
    case 'exchange':{
      assert(a?.endsWith('.html')&&(!b||b==='--include-local')&&!rest.length,'Usage: exchange NEW.html [--include-local]')
      // A normal export must be independent of all user state, including pins.
      const source=b==='--include-local'?db:registry(null)
      const data=JSON.stringify({packages:source.list('',true)}).replaceAll('<','\\u003c')
      const template=readFileSync(join(root,'template.html'),'utf8')
      save(a,template.replace('__REGISTRY_JSON__',()=>data))
      print('Created '+a+(b?' including private imports and local pins. Keep private until reviewed.':' with bundled entries only.'));break
    }
    case 'plugin':plugin(a);break
    case 'spec':print(spec(db.snapshot()));break
    case 'api':{
      const server=api(db.snapshot(),process.env.QUIRK_TOKEN)
      server.listen(a==='--ephemeral'?0:7381,'127.0.0.1',()=>{
        console.log('Quirk API and MCP on http://127.0.0.1:'+server.address().port)
      })
      break
    }
    case 'mcp':stdio(db.snapshot());break
    case 'help':case '--help':case undefined:print(usage);break
    default:throw Error('Unknown command. Run '+runner+' help')
  }
}catch(e){console.error('Quirk:',e.message);process.exitCode=cmd==='impact'?2:1}
