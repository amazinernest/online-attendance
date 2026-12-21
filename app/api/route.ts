import {env} from 'cloudflare:workers'
import {getChatGPTUser} from '../chatgpt-auth'
import {processRequest,rpc} from './register'
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json') || req.headers.get('sec-fetch-site')==='cross-site')return new Response(null,{status:403})
 const body=await req.json() as any
 const user=await getChatGPTUser()
 const data=await processRequest(env,user?.userId,body)
 return Response.json({...data,now:Date.now()},{headers:{'Cache-Control':'no-store'}})
}
export async function GET(){
 let code='response'
 try{
 if(!env.SUPABASE_URL||!env.SUPABASE_PUBLISHABLE_KEY||!env.REGISTER_TOKEN)code='configuration'
 else{
 const result=await rpc(env,{action:'ping'})
 if(result.ready)return Response.json({ready:true},{headers:{'Cache-Control':'no-store'}})
 }
 }catch(e){
 const msg=e instanceof Error?e.message:''
 code=/^Database status [0-9]+$/.test(msg)?msg: e instanceof SyntaxError?'format':e instanceof Error?e.name:'network'
 }
 return Response.json({ready:false,code},{headers:{'Cache-Control':'no-store'}})
}
