// Exercise the inline catalog behavior in a minimal DOM test double.
// Real layout, permissions and save dialogs require a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {inspect} from './sdk.mjs'
const html=readFileSync(new URL('./Exchange.html',import.meta.url),'utf8')
function exercise(mobile){
  let blob
  const context={matchMedia:()=>({matches:mobile,addEventListener(){}}),window:{scrollTo(){}},Blob,
    clearTimeout(){},setTimeout(){},URL:{createObjectURL:b=>{blob=b;return 'test'}}}
  class Node {
    constructor(tag){
      this.tag=tag;this.children=[];this.attributes={};this.value=''
      this.content={cloneNode(){return new Node('template')}}
      const classes=new Set()
      this.classList={add:key=>classes.add(key),toggle:(key,state)=>state?classes.add(key):classes.delete(key),contains:key=>classes.has(key)}
    }
    append(...children){this.children.push(...children)}
    replaceChildren(...children){this.children=children}
    remove(){}focus(){}click(){this.onclick?.()}add(child){this.append(child)}
    setAttribute(key,value){this.attributes[key]=value}
    find(test){return test(this)?this:this.children.map(x=>x instanceof Node?x.find(test):null).find(Boolean)}
    querySelector(tag){return this.find(x=>x.tag===tag)}
    set textContent(value){this.children=[value]}
    get textContent(){return this.children.map(x=>x instanceof Node?x.textContent:x).join(' ')}
  }
  const elements={}
  const get=id=>elements[id]??=new Node(id)
  get('runner').value='node quirk.mjs'
  get('registry').textContent=html.match(/<script id="registry".*?>(.*?)<\/script>/s)[1]
  get('creator').hidden=true
  context.Option=class extends Node{constructor(text,val){super('option');this.textContent=text;this.value=val}}
  context.document={createElement:tag=>new Node(tag),getElementById:get,body:get('body'),addEventListener(){}}
  runInNewContext(html.match(/<script>\s*([\s\S]*?)<\/script>/)[1],context)
  return {get,download:async()=>{
    get('panel').find(x=>x.className==='download').click()
    return inspect(JSON.parse(await blob.text()))
  }}
}
for(const mobile of [true,false])test('catalog behavior with mobile flag '+mobile,async()=>{
 const {get,download}=exercise(mobile)
 assert.equal(get('rows').children.length,22)
 get('status').value='reference';get('status').onchange()
 assert.equal(get('rows').children.length,12)
 get('status').value='available';get('status').onchange()
 assert.equal(get('rows').children.length,10)
 get('q').value='line lock';get('q').oninput()
 get('rows').children.find(x=>x.textContent.includes('quirk-line-lock')).click()
 assert.equal(get('catalog').classList.contains('viewing'),mobile)
 assert.ok(get('panel').textContent.includes('quirk_revision_card'))
 const select=get('panel').querySelector('select')
 select.value='0.1.0';select.onchange()
 assert.ok(!get('panel').textContent.includes('quirk_revision_card'))
 assert.ok(get('panel').textContent.includes('node quirk.mjs install quirk-line-lock@0.1.0'))
 get('runner').value='quirk';get('runner').onchange()
 assert.ok(!get('panel').textContent.includes('node quirk.mjs install'))
 assert.ok(get('panel').textContent.includes('quirk install quirk-line-lock@0.1.0'))
 assert.equal((await download()).version,'0.1.0')
 get('create').click()
 get('name').value='../test';get('name').oninput()
 assert.equal(get('name').attributes['aria-invalid'],'true')
 for(const reserved of ['quirk-line-lock','quirk-applause-gate']){
  get('name').value=reserved;get('name').oninput()
  assert.equal(get('name').attributes['aria-invalid'],'true')
  assert.match(get('namehint').textContent,/appears in the catalog/)
  assert.ok(!get('instructions').querySelector('code'))
 }
 get('name').value='workshop';get('name').oninput()
 assert.equal(get('name').attributes['aria-invalid'],'false')
 assert.ok(get('instructions').textContent.includes('quirk run workshop_note --example'))
})
