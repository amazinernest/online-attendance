type Config = {SUPABASE_URL:string, SUPABASE_PUBLISHABLE_KEY:string, REGISTER_TOKEN:string}
export async function rpc(config:Config,payload:Record<string,unknown>){
 const url=new URL('/rest/v1/rpc/register_api',config.SUPABASE_URL)
 const response=await fetch(url,{method:'POST',redirect:'manual',headers:{
 'Content-Type':'application/json',apikey:config.SUPABASE_PUBLISHABLE_KEY,
 'x-register-token':config.REGISTER_TOKEN
 },body:JSON.stringify({payload})})
 if(!response.ok)throw Error('Database status '+response.status)
 return await response.json() as Record<string,unknown>
}
export async function processRequest(config:Config,user:string|undefined,b:any){
 const clean=(v:any)=>typeof v==='string'?v.trim().replace(/\s+/g,' '):''
 const id=clean(b?.id)||null,now=Date.now(),action=clean(b?.action)
 const error=(error:string)=>({error})
 if(id&&!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))return error('Invalid class link.')
 const slug=clean(b.slug).toLowerCase()||null
 if(slug&&!/^[a-z0-9][a-z0-9-]{2,46}[a-z0-9]$/.test(slug))return error('Use 4–48 letters, digits or hyphens. Start and end with a letter or digit.')
 if(action==='student')return rpc(config,{action,id,slug,receipt:clean(b.receipt)||null})
 if(action==='submit'){
 const name=clean(b.name),dept=clean(b.dept),matric=clean(b.matric).toUpperCase()
 if(![name,dept].every(v=>v.length>=2&&v.length<=120&&/\p{L}/u.test(v))||! /^[A-Z0-9][A-Z0-9/._-]{2,39}$/.test(matric))return error('Enter your full name, department and matric number without spaces in the number.')
 return rpc(config,{action,id,slug,name,dept,matric})
 }
 if(!user)return {login:true}
 if(action==='remove'||action==='restore'){
 if(!id||!Array.isArray(b.matrics)||!b.matrics.length||b.matrics.length>200||!b.matrics.every((v:unknown)=>typeof v==='string'&&/^[A-Z0-9][A-Z0-9/._-]{2,39}$/.test(v)))return error('Select between 1 and 200 students.')
 return rpc(config,{action,id,actor:user,matrics:[...new Set(b.matrics)]})
 }
 if(action==='rename'&&id)return rpc(config,{action,id,slug,actor:user})
 if(action==='create'||action==='edit'){
 if(action==='edit'&&(!id||!b.original))return error('Please reload the class.')
 const title=clean(b.title),zoom=clean(b.zoom),start=Number(b.start),end=b.end===undefined?start+Number(b.minutes)*60000:b.end
 if(!title||title.length>140||!Number.isSafeInteger(start)||start<0||start>now+315360000000)return error('Check the class title and start time.')
 if(!Number.isSafeInteger(end)||end>8640000000000000||end-start<60000)return error('Choose a closing time at least one minute after the start.')
 if(action==='create'&&end<=now)return error('Choose a future closing time.')
 if(zoom){
 try{const url=new URL(zoom);if(url.protocol!=='https:'||!/(^|\.)zoom\.(us|com)$/.test(url.hostname)||url.username||url.password||url.pathname==='/'||zoom.length>1500)throw Error()}catch{return error('Paste a valid https Zoom meeting link or leave it blank.')}}
 if(action==='edit')return rpc(config,{action,id,actor:user,slug,title,zoom,start,end,original:b.original,reopen:b.reopen===true})
 return rpc(config,{action,actor:user,slug,title,zoom,start,end})
 }
 if(!['list','close','export'].includes(action))return error('Invalid request.')
 return rpc(config,{action,id,actor:user})
}
