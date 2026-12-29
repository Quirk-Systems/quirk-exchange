export default function handler(req,res){
  res.setHeader('Content-Type','text/plain; charset=utf-8')
  res.setHeader('Cache-Control','no-store')
  const key=process.env.OPENAI_APPS_CHALLENGE
  if(!key||req.method!=='GET'){res.statusCode=404;return res.end()}
  return res.end(key)
}
