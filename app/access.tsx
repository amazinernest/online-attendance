'use client'
import {useState} from 'react'
import {BookOpenCheck,ArrowRight} from 'lucide-react'
export default function Access({mode}:{mode:'login'|'register'|'recover'}){
 const [busy,B]=useState(false),[error,E]=useState(''),[code,C]=useState('')
 const login=mode==='login',join=mode==='register'
 const title=login?'Lecturer sign in':join?'Register as a lecturer':'Reset your password'
 return <><header><div className="wrap"><div className="brand"><span><BookOpenCheck size={25}/></span>Lecture Register</div><div className="school">University of Lagos</div></div></header>
 <main className="wrap access"><aside><h1>My classes</h1><p>Schedule lectures and manage attendance.</p></aside>
 <section className="panel">
 {code?<><h2>Save your recovery code</h2><p>Keep this code somewhere private. You’ll need it to reset your password. It works once and won’t be shown again.</p><code>{code}</code><a className="button" href="/">Open dashboard <ArrowRight/></a></>:<>
 <h2>{title}</h2>
 {join&&<p>Create your own private class register. Students only need a class link.</p>}
 <form onSubmit={async e=>{
 e.preventDefault();E('')
 const fields=Object.fromEntries(new FormData(e.currentTarget))
 if(!login&&fields.password!==fields.confirm){E('The passwords do not match.');return}
 delete fields.confirm
 B(true)
 try{
 const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fields,action:mode})})
 const data:any=await res.json()
 if(data.error){E(data.error);return}
 if(!data.ok)throw Error()
 if(data.code){C(data.code);return}
 const next=new URLSearchParams(location.search).get('next')||'/'
 location.replace(/^\/(\?(manage=[a-f0-9-]{36}|new=1))?$/.test(next)?next:'/')
 }catch{E('Unable to connect. Please try again.')}finally{B(false)}
 }}>
 {join&&<label>Full name<input autoComplete="name" name="fullname" required maxLength={100}/></label>}
 <label>Email address<input type="email" name="email" autoComplete="email" required maxLength={254}/></label>
 {mode==='recover'&&<label>Recovery code<input required name="code" autoComplete="off"/></label>}
 <label>{mode==='recover'?'New password':'Password'}<input type="password" name="password" required minLength={12} maxLength={256} autoComplete={login?'current-password':'new-password'}/></label>
 {!login&&<><small>Use at least 12 characters.</small><label>Confirm password<input type="password" name="confirm" required minLength={12} maxLength={256} autoComplete="new-password"/></label></>}
 {login&&<small><a href="/forgot-password">Forgot password?</a></small>}
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy}>{busy?'Please wait…':login?'Sign in':join?'Create account':'Reset password'} <ArrowRight/></button>
 </form>
 <p className="choice">{login?<>New lecturer? <a href="/register">Register</a></>:<a href="/login">Back to sign in</a>}</p>
 {login&&<small>Previously used ChatGPT? <a href="/signin-with-chatgpt">Open your original register</a></small>}
 </>}
 </section></main></>
}
