import {registry} from './registry.mjs'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
const home=mkdtempSync(join(tmpdir(),'quirk-demo-'))
try{
  const db=registry(home)
  console.log(db.list('line-lock')[0])
  db.install('quirk-line-lock@0.1.0')
  const before=db.snapshot()
  console.log(before.call('quirk_line_lock',{locked:['One','Two'],draft:'Two\nOne'}))
  console.log(db.install('quirk-line-lock','update'))
  console.log(db.snapshot().call('quirk_revision_card',{revision:'r5',editable:'the first sentence',locked:'One\nTwo'}))
  console.log(db.install('quirk-line-lock','rollback'))
}finally{rmSync(home,{recursive:true,force:true})}
