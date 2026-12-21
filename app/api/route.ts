const origin = 'https://lecture-register-akoka.tonedant1024.chatgpt.site'
const headers = {'Cache-Control':'private, no-store'}
export const dynamic='force-dynamic'

async function register(request:RequestInit) {
  try {
    const upstream=await fetch(origin+'/api',{...request,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)})
    if(upstream.ok && upstream.headers.get('content-type')?.includes('application/json')){
      return Response.json(await upstream.json(),{headers})
    }
  }catch{}
  return Response.json({error:'The attendance service is temporarily unavailable.'},{status:503,headers})
}

export async function GET(){
  return register({method:'GET'})
}

export async function POST(req:Request){
  if (!req.headers.get('content-type')?.startsWith('application/json') || req.headers.get('sec-fetch-site')==='cross-site')
    return new Response(null,{status:403})
  const body=await req.json().catch(()=>null) as Record<string,unknown>|null
  if(!body || typeof body.id!=='string' || typeof body.action!=="string" || !['submit','student'].includes(body.action))
    return Response.json({login:true,now:Date.now()},{headers})
  const {action,id,name,matric,dept}=body
  return register({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,name,matric,dept})})
}
