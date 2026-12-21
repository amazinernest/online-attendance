import {createRemoteJWKSet,jwtVerify} from 'jose'
import { NextRequest, NextResponse } from 'next/server'
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import {processRequest,rpc} from './register'

const config={
 SUPABASE_URL:process.env.SUPABASE_URL!,
 SUPABASE_PUBLISHABLE_KEY:process.env.SUPABASE_PUBLISHABLE_KEY!,
 REGISTER_TOKEN:process.env.REGISTER_TOKEN!
}
const cookie='__Host-lecture'
const hex=(v:string)=>createHash('sha256').update(v).digest('hex')
const random=()=>randomBytes(32).toString('hex')
const reply=(data:object,status=200)=>NextResponse.json({...data,now:Date.now()},{status,headers:{'Cache-Control':'private, no-store'}})
const run=(action:string,payload:object={})=>rpc(config,{action,...payload})
function derive(password:string,salt:string){
 return new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024},(err,buf)=>err?reject(err):resolve(buf)))
}
function withCookie(data:object,token:string){
 const res=reply(data)
 res.cookies.set(cookie,token,{secure:true,httpOnly:true,sameSite:'lax',path:'/',maxAge:token?14*86400:0})
 return res
}
async function authenticate(req:NextRequest,b:Record<string,unknown>){
 const email=String(b.email||'').trim().toLowerCase(), password=String(b.password||'')
 const fullname=String(b.fullname||'').trim().replace(/\s+/g,' ')
 const action=String(b.action)
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)return reply({error:'Enter a valid email address.'})
 if(password.length<12||password.length>256)return reply({error:'Use a password with 12 to 256 characters.'})
 if(action==='register'&&(fullname.length<2||fullname.length>100))return reply({error:'Enter your full name.'})
 const ip=req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-real-ip')||'local'
 const limit=await run('auth_limit',{mail:hex('mail:'+email),ip:hex('ip:'+ip)})
 if(!limit.ok)return reply({error:'Too many attempts. Please wait 10 minutes.'},429)
 const token=random(),session=hex(token)
 if(action==='login'){
 const {hash}=await run('auth_lookup',{email})
 const [salt,digest]=typeof hash==='string'?hash.split(':'):[random(),'']
 const check=await derive(password,salt)
 if(!digest||!timingSafeEqual(check,Buffer.from(digest,'hex'))||!(await run('auth_login',{email,session,hash})).ok)
 return reply({error:'Email or password incorrect.'})
 return withCookie({ok:true},token)
 }
 const salt=random(),hash=salt+':'+(await derive(password,salt)).toString('hex')
 const code=randomBytes(16).toString('hex').match(/.{4}/g)!.join('-')
 const previous=hex(String(b.code||'').toLowerCase().replace(/[\s-]/g,''))
 const result=await run(action==='register'?'auth_register':'auth_recover',{email,session,hash,fullname,previous,recovery:hex(code.replaceAll('-',''))})
 if(!result.ok)return reply({error:action==='register'?'Unable to register. If you already have an account, sign in.':'Check your email address and recovery code.'})
 return withCookie({ok:true,code},token)
}
const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const challenge='__Host-google-login'
async function googleLogin(req:NextRequest,b:Record<string,unknown>){
 const audience=process.env.GOOGLE_CLIENT_ID
 const nonce=req.cookies.get(challenge)?.value
 const invalid=()=>reply({error:'Google sign-in expired. Refresh and try again.'})
 if(!audience||!nonce||typeof b.credential!=='string')return invalid()
 let claims
 try{
 const {payload}=await jwtVerify(b.credential,keys,{issuer:['accounts.google.com','https://accounts.google.com'],audience,algorithms:['RS256'],requiredClaims:['exp','iat','sub','email','nonce'],maxTokenAge:'10m'})
 claims=payload
 }catch{return invalid()}
 if(claims.nonce!==hex(nonce)||!claims.sub||typeof claims.email!=='string'||claims.email_verified!==true)return invalid()
 const email=claims.email.trim().toLowerCase(),subject=claims.sub
 const fullname=String(claims.name||email.split('@')[0]).trim().slice(0,100)
 const {hash}=await run('auth_google_check',{email,subject})
 if(typeof hash==='string'){
 if(hash==='google-only')return reply({error:'Sign in with the original Google account.'})
 if(!b.password)return reply({link:true,email})
 const ip=req.headers.get('x-vercel-forwarded-for')||req.headers.get('x-real-ip')||'local'
 if(!(await run('auth_limit',{mail:hex('mail:'+email),ip:hex('ip:'+ip)})).ok)return reply({error:'Please wait 10 minutes before trying again.'})
 const [salt,digest]=hash.split(':')
 if(typeof b.password!=='string'||b.password.length>256||!digest||!timingSafeEqual(await derive(b.password,salt),Buffer.from(digest,'hex')))return reply({error:'The current password is incorrect.'})
 }
 const token=random()
 const result=await run('auth_google',{email,subject,fullname,hash,session:hex(token),nonce:hex(nonce)})
 if(!result.ok)return invalid()
 const res=withCookie({ok:true},token)
 res.cookies.set(challenge,'',{secure:true,httpOnly:true,sameSite:'strict',path:'/',maxAge:0})
 return res
}
export async function POST(req:NextRequest){
 try{
 if(!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site'||(req.headers.has('origin')&&new URL(req.headers.get('origin')!).host!==req.headers.get('host')))return reply({error:'Invalid origin.'},403)
 const raw=await req.text()
 if(raw.length>10000)return reply({error:'Form too large.'},400)
 const b=JSON.parse(raw)
 if(b?.action==='google-start'){
 const client=process.env.GOOGLE_CLIENT_ID
 if(!client)return reply({enabled:false})
 const nonce=random()
 const res=reply({client,nonce:hex(nonce)})
 res.cookies.set(challenge,nonce,{secure:true,httpOnly:true,sameSite:'strict',path:'/',maxAge:900})
 return res
 }
 if(b?.action==='google')return await googleLogin(req,b)
 if(['login','register','recover'].includes(b?.action))return await authenticate(req,b)
 const token=req.cookies.get(cookie)?.value
 const session=token?hex(token):undefined
 if(b?.action==='logout'){
 if(session)await run('auth_logout',{session})
 return withCookie({ok:true},'')
 }
 const student=['student','submit'].includes(b?.action)
 if(!student&&!session)return reply({login:true})
 const result=await processRequest(config,student?undefined:session,b)
 if(!student&&!b.id&&b.action==='list'&&'list' in result){
 const user=await run('auth_session',{session})
 return reply({...result,fullname:user.name})
 }
 return reply(result)
 }catch{return reply({error:'The register is temporarily unavailable. Please try again.'},503)}
}
export async function GET(){
 try{if((await run('ping')).ready)return reply({ready:true})}catch{}
 return reply({ready:false},503)
}
