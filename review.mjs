// Build a separate candidate registry from exactly one reviewed transfer.
import {read,root,registry} from './registry.mjs'
import {inspect,assert,compare} from './sdk.mjs'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
const [file,digest,destination]=process.argv.slice(2)
try{
  assert(file&&digest&&destination,'Usage: node review.mjs FILE EXPECTED_SHA256 NEW_DIRECTORY')
  const b=read(file), p=inspect(b)
  assert(b.sha256===digest,'Unexpected digest')
  assert(p.license!=='UNLICENSED'&&p.author!=='Your name','Choose license and author first')
  const cat=read(join(root,'registry.json'))
  assert(!cat.references.some(x=>x.name===p.name),'Reference is reserved')
  for(const {manifest:q} of cat.releases){
    if(q.name===p.name){
      assert(compare(p.version,q.version)>0&&p.author===q.author&&p.source===q.source,'Require newer release and stable attribution')
    }else for(const key of ['tools','skills']){
      assert(!q[key].some(it=>p[key].some(other=>it.name===other.name)),'Collision with '+q.name)
    }
  }
  cat.releases.push(b)
  mkdirSync(destination)
  const db=registry(join(destination,'.quirk'),cat)
  const data=JSON.stringify({packages:db.list('',true)}).replaceAll('<','\\u003c')
  const template=readFileSync(join(root,'template.html'),'utf8')
  writeFileSync(join(destination,'registry.json'),JSON.stringify(cat,null,2)+'\n',{flag:'wx'})
  writeFileSync(join(destination,'Exchange.html'),template.replace('__REGISTRY_JSON__',()=>data),{flag:'wx'})
  console.log('Candidate written. Review rights, behavior and differences before promotion.')
}catch(e){console.error(e.message);process.exitCode=1}
