'use client'
import {useEffect,useRef,useState} from 'react'
async function api(fields:object){
 const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(fields)})
 return await res.json() as any
}
export default function GoogleAccess(){
 const holder=useRef<HTMLDivElement>(null),[link,setLink]=useState<any>(null),[err,error]=useState(''),[busy,setBusy]=useState(false),[active,show]=useState(false)
 async function submit(credential:string,password?:string){
 setBusy(true);error('')
 try{
 const result=await api({action:'google',credential,password})
 if(result.link){setLink({credential,email:result.email});return}
 if(!result.ok){error(result.error||'Google sign-in failed. Please try again.');return}
 const next=new URLSearchParams(location.search).get('next')||'/'
 location.replace(/^\/(\?(manage=[a-f0-9-]{36}|new=1))?$/.test(next)?next:'/')
 }catch{error('Please check your connection and try again.')}finally{setBusy(false)}
 }
 useEffect(()=>{
 let stopped=false
 function start(){
 if(stopped||!holder.current)return
 api({action:'google-start'}).then(({client,nonce})=>{
 if(stopped||!holder.current||!client)return
 const id=(window as any).google.accounts.id
 id.initialize({client_id:client,nonce,auto_select:false,callback:({credential}:{credential:string})=>submit(credential)})
 id.renderButton(holder.current,{type:'standard',size:'large',theme:'outline',text:'continue_with',shape:'rectangular',width:Math.min(400,holder.current.clientWidth)})
 show(true)
 }).catch(()=>{})
 }
 const script=document.createElement('script')
 script.async=true;script.src='https://accounts.google.com/gsi/client';script.onload=start
 if((window as any).google?.accounts?.id)start()
 else document.head.appendChild(script)
 return()=>{stopped=true;script.remove()}
 },[])
 return <div style={{marginTop:active?20:0}}>
 <div style={{display:link?'none':'flex',justifyContent:'center'}} ref={holder}/>
 {link&&<form onSubmit={e=>{e.preventDefault();submit(link.credential,String(new FormData(e.currentTarget).get('password')))}}><p>Enter your existing Lecture Register password once to connect {link.email} and keep your classes.</p>
 <label>Lecture Register password<input required name="password" autoComplete="current-password" type="password" maxLength={256}/></label>
 <button disabled={busy}>Link Google account</button>
 <small><a href="/forgot-password">Forgot your password?</a></small></form>}
 {err&&<p role="alert">{err}</p>}
 {active&&<small style={{textAlign:'center',marginTop:16}}>or continue with email</small>}
 </div>
}
