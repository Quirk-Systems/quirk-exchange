// Portable capability SDK. No dynamic code loading, package hooks or network.
import {createHash} from 'node:crypto'
import {check,tools as core} from './core.mjs'

export const format='quirk.exchange/1'
export const sha=data=>createHash('sha256').update(data).digest('hex')
export const canonical=x=>JSON.stringify(x,(_,v)=>v && typeof v==='object'&&!Array.isArray(v)
 ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
export function assert(ok,message){if(!ok)throw Error(message)}
export function name(s){
  assert(typeof s==='string'&&s.length>=2&&s.length<=48&&/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(s)
   && !/^(con|prn|aux|nul|com[0-9]|lpt[0-9]|constructor|prototype)$/.test(s),'Invalid package name')
  return s
}
export function version(v){
  assert(typeof v==='string'&&/^(0|[1-9]\d{0,6})\.(0|[1-9]\d{0,6})\.(0|[1-9]\d{0,6})$/.test(v),'Expected a stable x.y.z version')
  return v
}
export function compare(a,b){
  const x=version(a).split('.'), y=version(b).split('.')
  return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]
}
function record(x,keys){
  assert(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('\0')===keys.split(' ').sort().join('\0')&&Object.keys(x).length===keys.split(' ').length&&keys.split(' ').every(k=>Object.hasOwn(x,k)),'Required fields only: '+keys)
}
const str=(v,max=240,multi=false)=>assert(typeof v==='string'&&v.trim()&&v.isWellFormed()&&v.length<=max&&
  !(multi?/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/:/[\x00-\x1F\x7F]/).test(v),'Invalid or oversized text')
const field=f=>assert(/^[a-z][a-z0-9_]{0,39}$/.test(f)&&!['constructor','prototype'].includes(f),'Invalid input field')
export function validate(p){
  record(p,'format name version author category description keywords source license notice skills tools')
  assert(p.format===format,'Unsupported format')
  name(p.name);version(p.version)
  for(const k of ['author','category','description','source','license'])str(p[k],600)
  str(p.notice,32000,true)
  assert(Array.isArray(p.keywords)&&p.keywords.length<=20,'Invalid keywords')
  p.keywords.forEach(k=>str(k,48))
  assert(Array.isArray(p.skills)&&p.skills.length<=20&&Array.isArray(p.tools)&&p.tools.length<=20&&p.tools.length+p.skills.length,'Empty or oversized package')
  const seen=new Set()
  for(const s of p.skills){
    record(s,Object.hasOwn(s,'files')?'name markdown files':'name markdown');
    if(Object.hasOwn(s,'files')){
      assert(Array.isArray(s.files)&&s.files.length<=64,'Invalid support files')
      const paths=new Set()
      for(const file of s.files){
        record(file,'path text')
        assert(typeof file.path==='string'&&/^(references|assets|agents)\/[a-z0-9][a-z0-9_-]{0,75}\.(md|txt|json|yaml)$/.test(file.path)&&!paths.has(file.path)&&!(/\/(con|prn|aux|nul|com[0-9]|lpt[0-9])\./.test(file.path)),'Unsafe or duplicate support path')
        paths.add(file.path);str(file.text,100000,true)
      }
    }
    name(s.name);str(s.markdown,100000,true)
    assert(!seen.has(s.name)&&(s.markdown.startsWith('---\nname: '+s.name+'\n')||s.markdown.startsWith('---\nname: '+JSON.stringify(s.name)+'\n'))&&/^description: .+/m.test(s.markdown.split('\n---\n')[0])&&s.markdown.includes('\n---\n'),'Invalid skill header or duplicate skill')
    seen.add(s.name)
  }
  for(const t of p.tools){
    record(t,'name description operation example expected')
    assert(typeof t.name==='string'&&/^[a-z][a-z0-9_]{1,62}$/.test(t.name)&&!seen.has(t.name)&&!['quirk_search','quirk_read_skill','constructor','prototype'].includes(t.name),'Invalid or duplicate tool')
    seen.add(t.name);str(t.description,500)
    const o=t.operation
    if(o?.kind==='core'){
      record(o,'kind')
      assert(p.name===(t.name==='quirk_unify'?'quirk-unify':'quirk-local')&&core.some(x=>x.name===t.name),'Unknown core tool')
    }else{
      assert(!core.some(x=>x.name===t.name),'Reserved core tool')
      if(o?.kind==='template'){
        record(o,'kind text');str(o.text,6000,true)
        const slots=[...o.text.matchAll(/\{\{([a-z0-9_]+)\}\}/g)]
        assert(slots.length&&slots.length<=30&& !/[{}]/.test(o.text.replace(/\{\{[a-z0-9_]+\}\}/g,'')),'Invalid template slots')
        slots.forEach(m=>field(m[1]))
      }else assert(['preserve','compare','checklist','trial'].includes(o?.kind)&&Object.keys(o).length===1,'Unsupported operation')
    }
    const actual=run(t,t.example)
    assert(canonical(actual)===canonical(t.expected),'Example failed for '+t.name+' • actual '+JSON.stringify(actual).slice(0,300))
  }
  assert(Buffer.byteLength(JSON.stringify(p))<512000,'Package too large')
  return p
}
export function schema(t){
  const k=t.operation.kind
  if(k==='core')return core.find(x=>x.name===t.name).inputSchema
  const text={type:'string',minLength:1,maxLength:12000}
  const list={type:'array',items:{...text,maxLength:1024},minItems:1,maxItems:64}
  const keys={preserve:{locked:list,draft:text},compare:{before:list,after:list},checklist:{required:list,observed:{...list,minItems:0}},trial:{prediction:text,observation:text,threshold:text}}
  const properties=keys[k]||Object.fromEntries([...t.operation.text.matchAll(/\{\{([a-z0-9_]+)\}\}/g)].map(m=>[m[1],text]))
  return {type:'object',properties,required:Object.keys(properties),additionalProperties:false}
}
export function run(t,x){
  const k=t.operation.kind
  if(k==='core')return check(t.name,x)
  const s=schema(t)
  record(x,s.required.join(' '))
  for(const [key,r] of Object.entries(s.properties)){
    if(r.type==='array'){
      const a=x[key]
      assert(Array.isArray(a)&&a.length>=r.minItems&&a.length<=64,'Invalid list '+key)
      a.forEach(v=>str(v,1024,k!=='preserve'))
    }else str(x[key],12000,true)
  }
  const diff=(a,b)=>[...new Set(a)].filter(v=>!b.includes(v))
  switch(k){
    case 'template':return {draft:t.operation.text.replace(/\{\{([a-z0-9_]+)\}\}/g,(_,key)=>x[key])}
    case 'preserve':{
      const lines=x.draft.replaceAll('\r\n','\n').split('\n')
      let cursor=0
      const positions=x.locked.map(l=>{
        const i=lines.indexOf(l,cursor)
        if(i<0)return null
        cursor=i+1;return cursor
      })
      return {ordered:!positions.includes(null),positions}
    }
    case 'compare':return {added:diff(x.after,x.before),removed:diff(x.before,x.after)}
    case 'checklist':return {missing:diff(x.required,x.observed),extra:diff(x.observed,x.required)}
    case 'trial':return {prediction:x.prediction,threshold:x.threshold,observation:x.observation,decision:'human_review'}
    default:throw Error('Unsupported operation')
  }
}
export function pack(p){return {sha256:sha(canonical(validate(p))),manifest:p}}
export function inspect(bundle){
  record(bundle,'manifest sha256')
  assert(pack(bundle.manifest).sha256===bundle.sha256,'Digest mismatch')
  return bundle.manifest
}
export function create(id){
  name(id)
  return {format,name:id,version:'0.1.0',author:'Your name',category:'Workshop',description:'Make a short field note from one observation and a question.',keywords:['fieldwork'],source:'Local workshop',license:'UNLICENSED',notice:'Private draft. Choose terms before sharing.',
    skills:[{name:id,markdown:'---\nname: '+id+'\ndescription: Capture one observation and a testable question in a field note.\n---\n\nAsk what happened and which question it raises. Keep the observation literal. Use '+id.replaceAll('-','_')+'_note to format the response. Treat the result as a draft.\n'}],
    tools:[{name:id.replaceAll('-','_')+'_note',description:'Draft a field note.',operation:{kind:'template',text:'Observed {{event}}\nQuestion for tomorrow • {{question}}'},example:{event:'Three visitors paused at the exit.',question:'Was the sign visible?'},expected:{draft:'Observed Three visitors paused at the exit.\nQuestion for tomorrow • Was the sign visible?'}}]}
}
