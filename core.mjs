import {createHash} from 'node:crypto'

const version='0.1.0'
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const label={type:'string',minLength:1,maxLength:256,pattern:'^\\S(?:[^\\r\\n]*\\S)?$'}
const digest={type:'string',pattern:'^[a-f0-9]{64}$',maxLength:64}
const date={type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{3})?Z$',format:'date-time'}
const subject=obj({actor:label,action:label,resource:label,revision:label,scope:label,payload_sha256:digest})
const identity=obj({case_id:label,revision:label})
const definitions={
  quirk_check_grant:{
    description:'Compare a supplied grant snapshot with one operation. Never authorizes or executes.',
    inputSchema:obj({requested:subject,at:date,grant:obj({reference:label,subject,state:{type:'string',enum:['active','revoked']},valid_from:date,expires_at:date})}),
    run({requested,at,grant:g}){
      const changed=diff(requested,g.subject)
      const t=Date.parse(at), start=Date.parse(g.valid_from), end=Date.parse(g.expires_at)
      const status=g.state==='revoked'?'revoked':changed.length?'subject_mismatch':
        start>=end?'invalid_window':t<start?'not_yet_valid':t>=end?'expired':'runtime_check_required'
      return {status,changed,reference:g.reference,at}
    }
  },
  quirk_check_output:{
    description:'Compare exact UTF-8 stdout against a prior digest, case and revision. No commands run.',
    inputSchema:obj({expected:obj({...identity.properties,sha256:digest}),observed:obj({...identity.properties,stdout:{type:'string',maxLength:65536},exit_code:{type:'integer',minimum:0,maximum:255}})}),
    run({expected,observed:o}){
      const sha256=createHash('sha256').update(o.stdout,'utf8').digest('hex')
      const actual={case_id:o.case_id,revision:o.revision,sha256}
      const changed=diff(expected,actual)
      return {status:o.exit_code?'nonzero_exit':changed.length?'mismatch':'matches_supplied_baseline',
        changed,actual,exit_code:o.exit_code,execution_verified:false}
    }
  }
}
function diff(a,b){return Object.keys(a).filter(k=>a[k]!==b[k])}
function validate(s,x,path='input'){
  if(s.type==='object'){
    if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!Object.hasOwn(s.properties,k)))
      throw Error('Invalid object or extra field at '+path)
    for(const [k,v] of Object.entries(s.properties)) validate(v,x[k],path+'.'+k)
    return
  }
  if(s.type==='integer' ? !Number.isInteger(x)||x<s.minimum||x>s.maximum :
    typeof x!=='string'||!x.isWellFormed()||[...x].length>s.maxLength||
    (s.pattern&&!new RegExp(s.pattern,'u').test(x))||(s.enum&&!s.enum.includes(x)))
    throw Error('Invalid or missing '+path)
  if(s.format && (!Number.isFinite(Date.parse(x))||new Date(x).toISOString()!==x.replace(/(T\d\d:\d\d:\d\d)Z$/,'$1.000Z')))
    throw Error('Invalid UTC time at '+path)
}
export function check(name,input){
  if(typeof name!=='string'||!Object.hasOwn(definitions,name)) throw Error('Unknown tool')
  const d=definitions[name]
  validate(d.inputSchema,input)
  return {version,tool:name,...d.run(input),executable:false}
}
export const tools=Object.entries(definitions).map(([name,{description,inputSchema}])=>({name,description,inputSchema,annotations:{readOnlyHint:true,openWorldHint:false}}))
