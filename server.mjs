import {createServer} from 'node:http'
import {createInterface} from 'node:readline'
import {timingSafeEqual} from 'node:crypto'
import {registry} from './registry.mjs'
import {pathToFileURL} from 'node:url'

const version='0.4.0-rc.1'
const supported=['2025-11-25','2025-06-18','2025-03-26','2024-11-05']
export function spec(s){
  const paths={'/v1/registry':{get:{operationId:'listRegistry',responses:{200:{description:'Registry snapshot'}}}}}
  for(const t of s.definitions) paths['/v1/'+t.name]={post:{operationId:t.name,description:t.description,
    requestBody:{required:true,content:{'application/json':{schema:t.inputSchema}}},
    responses:{200:{description:'Local result'},400:{description:'Input rejected'}}}}
  return {openapi:'3.1.0',info:{title:'Quirk Exchange',version},servers:[{url:'http://127.0.0.1:7381'}],
    components:{securitySchemes:{token:{type:'http',scheme:'bearer'}}},security:[{token:[]}],paths}
}
function rpc(s,stateless=false){
  let phase=0
  return r=>{
    const base={jsonrpc:'2.0',id:r?.id??null}
    const ok=result=>({...base,result})
    const fail=(code,message)=>({...base,error:{code,message}})
    if(r?.jsonrpc!=='2.0'||typeof r.method!=='string')return fail(-32600,'Invalid request')
    if(r.id===undefined){
      if(r.method==='notifications/initialized'&&phase===1)phase=2
      return
    }
    const p=r.params||{}
    if(r.method==='initialize'&&(stateless||!phase)){
      phase=1
      return ok({protocolVersion:supported.includes(p.protocolVersion)?p.protocolVersion:supported[0],
        capabilities:{tools:{listChanged:false}},serverInfo:{name:'quirk-exchange',version}})
    }
    if(r.method==='ping')return ok({})
    if(!stateless&&phase!==2)return fail(-32002,'Initialize first')
    if(r.method==='tools/list')return ok({tools:s.definitions})
    if(r.method!=='tools/call')return fail(-32601,'Unknown method')
    try{return ok({content:[{type:'text',text:JSON.stringify(s.call(p.name,p.arguments))}]})}
    catch(e){return ok({isError:true,content:[{type:'text',text:e.message}]})}
  }
}
export function stdio(s){
  const dispatch=rpc(s)
  createInterface({input:process.stdin,crlfDelay:Infinity}).on('line',line=>{
    try{
      const reply=dispatch(JSON.parse(line))
      if(reply)console.log(JSON.stringify(reply))
    }catch{console.log(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}}))}
  })
}
export function api(s,token){
  if(!token||!/^[-a-zA-Z0-9_.~]{32,256}$/.test(token))throw Error('Set QUIRK_TOKEN to a random 32–256 character token')
  const credential=Buffer.from('Bearer '+token)
  const dispatch=rpc(s,true)
  return createServer(async(req,res)=>{
    function send(code,data){
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
      res.end(JSON.stringify(data))
    }
    if(req.headers.origin!==undefined||req.headers.host!=='127.0.0.1:'+req.socket.localPort)return send(403,{error:'Only loopback non-browser clients'})
    const provided=Buffer.from(req.headers.authorization||'')
    if(provided.length!==credential.length||!timingSafeEqual(provided,credential))return send(401,{error:'Unauthorized'})
    if(req.method==='GET'&&req.url==='/openapi.json')return send(200,spec(s))
    if(req.method==='GET'&&req.url==='/v1/registry')return send(200,s.catalogRows)
    const mcp=req.url==='/mcp'
    if(mcp&&req.method!=='POST')return send(405,{error:'Stateless POST only'})
    if(req.method!=='POST'||(!mcp&&!s.definitions.some(t=>req.url==='/v1/'+t.name)))return send(404,{error:'No route'})
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(415,{error:'Use application/json'})
    const chunks=[]
    let size=0,body
    try{
      for await(const part of req){
        size+=part.length
        if(size>524288)return send(413,{error:'Limit 512 KiB'})
        chunks.push(part)
      }
      body=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks)))
    }catch{return send(400,{error:'Invalid JSON'})}
    if(mcp){
      const reply=dispatch(body)
      return send(reply?200:202,reply)
    }
    try{send(200,s.call(req.url.slice(4),body))}
    catch(e){send(400,{error:e.message})}
  })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)stdio(registry().snapshot())
