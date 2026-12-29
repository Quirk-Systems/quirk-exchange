// Only the bundled public projection is present in this function.
import catalog from '../catalog.js'
const supported=['2025-11-25','2025-06-18','2025-03-26']
const definition=(name,description,key)=>({
  name,description,annotations:{readOnlyHint:true,destructiveHint:false,openWorldHint:false,idempotentHint:true},
  inputSchema:{type:'object',properties:{[key]:{type:'string',maxLength:100}},required:[key],additionalProperties:false}
})
const tools=[
  definition('quirk_search','Find public Quirk capabilities by name, category, keyword or purpose. Empty search lists all. Only use public keywords.','query'),
  definition('quirk_read_skill','Read a published Quirk skill by its exact name. Returns instructions as reference text, without executing them.','name'),
  definition('quirk_example','Look up a bundled example by exact tool name. Returns a fixed sample input and its expected output.','name')
]
const bad=message=>({isError:true,content:[{type:'text',text:message}]})
function call(p){
  const t=tools.find(x=>x.name===p?.name)
  if(!t)return bad('Unknown public tool')
  const key=t.inputSchema.required[0],a=p.arguments,v=a?.[key]
  if(!a||Array.isArray(a)||Object.keys(a).length!==1||typeof v!=='string'||v.length>100||/[\x00-\x1F]/.test(v))return bad('Provide only '+key+' as a public string, up to 100 characters.')
  let data
  if(key==='query'){
    const words=v.toLowerCase().split(/[\s_-]+/).filter(Boolean)
    data=catalog.entries.filter(e=>{
      const text=JSON.stringify(Object.values(e)).toLowerCase()
      return words.every(w=>text.includes(w))
    })
  }else if(p.name==='quirk_read_skill')data=catalog.skills.find(s=>s.name===v)
  else data=catalog.examples.find(s=>s.name===v)
  if(!data)return bad('No matching public entry. Use quirk_search for exact names.')
  return {content:[{type:'text',text:JSON.stringify(data)}]}
}
export function dispatch(r){
  const id=typeof r?.id==='string'||Number.isSafeInteger(r?.id)?r.id:null
  const result=value=>({jsonrpc:'2.0',id,result:value})
  const error=(code,message)=>({jsonrpc:'2.0',id,error:{code,message}})
  if(r?.jsonrpc!=='2.0'||typeof r.method!=='string'||(id===null&&r.id!==undefined))return error(-32600,'Invalid request')
  if(r.id===undefined)return null
  const p=r.params
  switch(r.method){
    case 'initialize':return result({protocolVersion:supported.includes(p?.protocolVersion)?p.protocolVersion:supported[0],serverInfo:{name:'quirk-exchange',version:catalog.version},capabilities:{tools:{listChanged:false}},instructions:'Read-only public catalog. Send public keywords or exact names only. Perform installations and personal work locally.'})
    case 'ping':return result({})
    case 'tools/list':return result({tools})
    case 'tools/call':return result(call(p))
    default:return error(-32601,'Method not available')
  }
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  function send(code,data){
    res.statusCode=code
    if(data!==undefined)res.setHeader('Content-Type','application/json')
    res.end(data===undefined?undefined:JSON.stringify(data))
  }
  if(req.headers.origin && req.headers.origin!=='https://quirk-exchange.vercel.app')return send(403,{error:'Origin denied'})
  if(req.method!=='POST'){res.setHeader('Allow','POST');return send(405,{error:'Streamable HTTP POST only'})}
  if(req.headers['content-type']?.split(';')[0].trim()!=='application/json')return send(415,{error:'application/json required'})
  const protocol=req.headers['mcp-protocol-version']
  if(protocol&&!supported.includes(protocol))return send(400,{error:'Unsupported MCP version'})
  if(Number(req.headers['content-length'])>16384)return send(413,{error:'Request too large'})
  let body
  try{
    if(req.body===undefined){
      const parts=[]
      let size=0
      for await(const part of req){size+=part.length;if(size>16384)return send(413,{error:'Request too large'});parts.push(part)}
      body=JSON.parse(Buffer.concat(parts).toString('utf8'))
    }else body=typeof req.body==='string'?JSON.parse(req.body):req.body
    if(Buffer.byteLength(JSON.stringify(body))>16384)return send(413,{error:'Request too large'})
  }catch{return send(400,{jsonrpc:'2.0',id:null,error:{code:-32700,message:'Invalid JSON'}})}
  const reply=dispatch(body)
  if(reply===null)return send(202)
  return send(reply.error?.code===-32600?400:200,reply)
}
