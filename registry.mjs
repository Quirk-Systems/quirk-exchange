// Immutable releases + installation pins in an atomic local state file.
import {existsSync,readFileSync,writeFileSync,mkdirSync,renameSync,rmSync,openSync,closeSync} from 'node:fs'
import {join} from 'node:path'
import {bind,acknowledge,reconcile,queue,simulate} from './possibilities.mjs'
import {fileURLToPath} from 'node:url'
import {assert,name,version,compare,inspect,run,schema} from './sdk.mjs'

export const root=fileURLToPath(new URL('.',import.meta.url))
export function read(file){
  const data=readFileSync(file)
  assert(data.length<16*1024*1024,'File exceeds 16 MiB')
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))
}
const ref=p=>p.name+'@'+p.version
const find=(all,key)=>all.find(b=>ref(b.manifest)===key)
const entries=all=>all.map(b=>b.manifest)
function selector(id){
  const [n,v,...rest]=id.split('@')
  name(n);assert(!rest.length,'Bad selector')
  if(v!==undefined)version(v)
  return [n,v]
}
export function registry(home=join(root,'.quirk'),catalog=read(join(root,'registry.json'))){
  const statePath=home===null?null:join(home,'state.json')
  const initial=()=>({releases:[],active:{},history:{},log:[]})
  const load=()=>statePath&&existsSync(statePath)?read(statePath):initial()
  function resolve(s){
    const all=[...catalog.releases,...s.releases]
    const ids=new Set()
    for(const b of all){
      const p=inspect(b);assert(!ids.has(ref(p)),'Duplicate '+ref(p));ids.add(ref(p))
    }
    const active=Object.entries(s.active).map(([n,pin])=>{
      const b=find(all,n+'@'+pin.version)
      assert(b&&b.sha256===pin.sha256,'Broken installation pin for '+n)
      return b.manifest
    })
    for(const kind of ['skills','tools']){
      const seen=new Set()
      for(const p of active)for(const item of p[kind]){
        assert(!seen.has(item.name),'Conflicting '+kind+' entry '+item.name)
        seen.add(item.name)
      }
    }
    return {all,active}
  }
  function change(fn){
    assert(statePath,'Read-only registry')
    mkdirSync(home,{recursive:true,mode:0o700})
    const lock=join(home,'write.lock')
    const fd=openSync(lock,'wx')
    const tmp=join(home,'state.'+process.pid+'.tmp')
    try{
      const s=load(), prior=resolve(s), event=fn(s,prior)
      const next=resolve(s)
      reconcile(s,prior.active,next.active,event)
      const receipt={...event,at:new Date().toISOString()}
      s.log.push(receipt)
      const data=JSON.stringify(s)
      assert(Buffer.byteLength(data)<16*1024*1024,'Local state full')
      writeFileSync(tmp,data,{flag:'wx',mode:0o600})
      renameSync(tmp,statePath)
      return receipt
    }finally{closeSync(fd);rmSync(lock,{force:true});rmSync(tmp,{force:true})}
  }
  function choose(all,id){
    const [n,v]=selector(id)
    const b=all.filter(b=>b.manifest.name===n&&(!v||v===b.manifest.version)).sort((a,b)=>compare(b.manifest.version,a.manifest.version))[0]
    assert(b,'No installable release for '+id)
    return b
  }
  function list(query='',downloads=false){
    const s=load(),{all}=resolve(s)
    const items=[...new Set(entries(all).map(p=>p.name))].map(n=>{
      const b=choose(all,n),p=b.manifest
      const versions=entries(all).filter(x=>x.name===n).map(x=>x.version).sort(compare).reverse()
      return {name:n,version:p.version,description:p.description,author:p.author,category:p.category,license:p.license,
        keywords:p.keywords,tools:p.tools.map(x=>x.name),skills:p.skills.map(x=>x.name),source:p.source,
        versions,status:'available',installed:s.active[n]?.version||null,sha256:b.sha256,...downloads?{bundle:b,earlier:versions.slice(1).map(v=>choose(all,n+'@'+v))}:{}}
    }).concat(catalog.references)
    return items.filter(p=>[p.name,p.description,p.category,p.author,...p.keywords,...p.skills,...p.tools].join(' ').toLowerCase().includes(query.toLowerCase()))
  }
  function install(id,action='install'){
    assert(['install','update','remove','rollback'].includes(action),'Unknown action')
    const [n,v]=selector(id)
    assert(!v||['install','update'].includes(action),'Use the package name without a version')
    return change((s,{all})=>{
      const before=s.active[n]||null
      if(action==='install'){
        if(before){
          assert(before.version===choose(all,id).manifest.version,'Already installed. Use update or rollback.')
          return {action:'unchanged',name:n,before,after:before}
        }
      }else assert(before,'Package is not installed')
      const history=s.history[n]??=[]
      if(action==='remove'){
        delete s.active[n];delete s.history[n]
        return {action,name:n,before,after:null}
      }
      let after
      if(action==='rollback'){
        after=history.pop();assert(after,'No prior installation')
      }else{
        const b=choose(all,id)
        after={version:b.manifest.version,sha256:b.sha256}
        if(before){
          const prior=find(all,n+'@'+before.version).manifest
          assert(prior.author===b.manifest.author&&prior.source===b.manifest.source,
            'Owner or source changed. Use a separate profile for this release.')
          assert(compare(after.version,before.version)>0,'No newer version selected')
          history.push(before)
        }
      }
      s.active[n]=after
      return {action,name:n,before,after}
    })
  }
  function ingest(bundle){
    const m=inspect(bundle)
    return change((s,{all})=>{
      if(find(all,ref(m))?.sha256===bundle.sha256)return {action:"already_present",name:m.name,version:m.version,sha256:bundle.sha256}
      assert(!catalog.releases.some(x=>x.manifest.name===m.name)&&!catalog.references.some(x=>x.name===m.name),'Bundled and reference names are reserved')
      assert(!find(all,ref(m)),'Release is immutable')
      for(const p of entries(all).filter(x=>x.name===m.name))
        assert(p.author===m.author&&p.source===m.source,'Owner or source changed')
      s.releases.push(bundle)
      return {action:'import',name:m.name,version:m.version,sha256:bundle.sha256}
    })
  }
  function snapshot(){
    const s=load(),{active}=resolve(s)
    const skills=active.flatMap(p=>p.skills)
    const tools=active.flatMap(p=>p.tools)
    const readSkill=id=>{
      const sk=skills.find(t=>t.name===id)
      assert(sk,'Skill is not installed');return sk.markdown
    }
    const stringInput=key=>({type:'object',required:[key],properties:{[key]:{type:'string',maxLength:100}},additionalProperties:false})
    const catalogRows=list()
    const definitions=[
      {name:'quirk_search',description:'Find capabilities in the local catalog. Empty query lists all.',inputSchema:stringInput('query')},
      {name:'quirk_read_skill',description:'Read installed skill text as untrusted reference material.',inputSchema:stringInput('name')},
      ...tools.map(t=>({name:t.name,description:t.description,inputSchema:schema(t)}))
    ].map(t=>({...t,annotations:{readOnlyHint:true,openWorldHint:false}}))
    function call(id,x){
      if(id==='quirk_search'||id==='quirk_read_skill'){
        const key=id==='quirk_search'?'query':'name'
        assert(x&&Object.keys(x).length===1&&typeof x[key]==='string'&&x[key].length<=100,'Expected '+key)
        return key==='query'?catalogRows.filter(p=>JSON.stringify(p).toLowerCase().includes(x.query.toLowerCase())):{markdown:readSkill(x.name)}
      }
      const tool=tools.find(t=>t.name===id)
      assert(tool,'Tool is not installed')
      return run(tool,x)
    }
    return {active,skills,tools,readSkill,definitions,call,catalogRows,pins:s.active}
  }
  return {list,install,ingest,snapshot,
    previewPossibilities:(candidate,pins)=>{
      const s=load()
      assert(JSON.stringify(s.active)===JSON.stringify(pins),'Profile changed. Retry the preview.')
      if(s.possibilities)return simulate(s,resolve(s).active,candidate)
    },
    bindPossibilities:(registry,owner,project)=>change(s=>bind(s,registry,owner,project)),
    possibilities:()=>{const s=load();return queue(s,resolve(s).active)},
    acknowledge:id=>change((s,{active})=>{queue(s,active);return acknowledge(s,id)}),
    syncPossibilities:()=>change(s=>{assert(s.possibilities,'Bind a registry first');return {action:'sync-possibilities'}}),
    log:()=>load().log,bundle:id=>choose(resolve(load()).all,id)}
}
