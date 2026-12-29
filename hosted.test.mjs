import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dispatch} from './hosted/api/mcp.js'
import {registry} from './registry.mjs'
const list=registry(null).list()
const call=(name,args)=>dispatch({jsonrpc:'2.0',method:'tools/call',params:{name,arguments:args},id:1}).result
const data=(name,args)=>JSON.parse(call(name,args).content[0].text)
test('public projection matches bundled releases and excludes local data',()=>{
 const rows=data('quirk_search',{query:''})
 assert.equal(rows.length,list.length)
 assert.ok(rows.every(x=>!('installed'in x)&&!('bundle'in x)))
 for(const r of list.filter(x=>x.status==='available')){
   const p=registry(null).bundle(r.name).manifest
   for(const t of p.tools)assert.deepEqual(data('quirk_example',{name:t.name}).expected,t.expected)
   for(const s of p.skills)assert.equal(data('quirk_read_skill',{name:s.name}).markdown,s.markdown)
 }
})
test('hosted handlers reject private operations and unknown fields',()=>{
 const defs=dispatch({jsonrpc:'2.0',method:'tools/list',id:1}).result.tools
 assert.equal(defs.length,3)
 for(const x of defs)assert.deepEqual(x.annotations,{readOnlyHint:true,destructiveHint:false,openWorldHint:false,idempotentHint:true})
 assert.ok(call('quirk_check_grant',{}).isError)
 assert.ok(call('quirk_unify',{}).isError)
 assert.equal(data('quirk_example',{name:'quirk_unify'}).expected.status,'consistent')
 assert.ok(data('quirk_search',{query:'unify'}).some(r=>r.name==='quirk-unify'))
 assert.ok(call('quirk_search',{query:'',profile:'test'}).isError)
 assert.ok(call('quirk_search',{query:'x'.repeat(101)}).isError)
 assert.ok(call('quirk_read_skill',{name:'../package.json'}).isError)
 assert.equal(dispatch({jsonrpc:'2.0',method:'notifications/initialized'}),null)
})
test('registry and marketplace pin the public endpoint and hosted contract version',()=>{
 const read=p=>JSON.parse(readFileSync(p))
 const app=read('package.json'),entry=read('server.json')
 const init=dispatch({jsonrpc:'2.0',method:'initialize',id:1,params:{}}).result
 assert.equal(entry.version,init.serverInfo.version)
 assert.equal(entry.version,read('plugins/quirk-exchange/.codex-plugin/plugin.json').version)
 assert.equal(entry.name,app.mcpName)
 assert.equal(entry.remotes[0].url,read('plugins/quirk-exchange/.mcp.json').mcpServers['quirk-exchange'].url)
})
