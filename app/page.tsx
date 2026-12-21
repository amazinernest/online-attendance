"use client"
import Access from './access'
import {useEffect,useState,useRef} from 'react'
import {BookOpenCheck,CalendarDays,Plus,Search,CalendarPlus,ArrowLeft,Video,Copy,Download,Clock3,CheckCircle2,X,Users,ChevronRight,ClipboardList} from 'lucide-react'
const date=(n:number,opts:any={day:'numeric',month:'short',year:'numeric'})=>new Date(n).toLocaleString('en-GB',{timeZone:'Africa/Lagos',...opts})
const time=(n:number)=>date(n,{hour:'numeric',minute:'2-digit',hour12:true})
const status=(r:any,n:number)=>r.closed||n>=r.end?'Closed':n<r.start?'Scheduled':'Open'
function download(row:any,records:any[]){
 const csv=[['Full name','Matric number','Department','Submitted (WAT)','Class','Lecture date','Start (WAT)'],...records.map(r=>[r.name,r.matric,r.dept,date(r.stamp)+' '+time(r.stamp),row.title,date(row.start),time(row.start)])].map(line=>line.map(v=>'"'+(/^[=+@-]/.test(v)?"'":"")+v.replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));a.download=row.title.replace(/[^a-z0-9]+/gi,'_')+'_'+date(row.start)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export default function Page(){
 const [p,set]=useState<any>({}),[data,D]=useState<any>({}),[now,N]=useState(0),[err,E]=useState(''),[busy,B]=useState(false),[past,P]=useState(false),[q,Q]=useState(''),[done,F]=useState(false),[copied,C]=useState(false)
 const offset=useRef(0),modal=useRef<HTMLDialogElement>(null),serial=useRef(0)
 async function call(action:string,params:any={},poll=false){
 const seq=++serial.current
 if(!poll){B(true);E('')}
 try{
 const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id:p.id,...params})})
 if(!res.ok)throw Error()
 const j:any=await res.json()
 if(seq!==serial.current)return
 offset.current=j.now-Date.now();N(j.now)
 if(j.error){E(j.error);if(j.error==='Class unavailable.')D({});return}
 if(j.login){D({login:true});if(p.id||action==='create')location.replace('/login?next='+encodeURIComponent('/'+location.search));return}
 if(action==='create'&&j.id){location.href='/?manage='+j.id;return}
 if(action==='submit'){F(true);return}
 if(!poll||err.startsWith('Connection'))E('')
 if(action==='export')download(j.row,j.records)
 D(j)
 if(!poll&&p.create&&!j.login)modal.current?.showModal()
 }catch{if(seq===serial.current)E('Connection failed. Check your internet and try again.')}
 finally{if(seq===serial.current)B(false)}
 }
 useEffect(()=>{const u=new URLSearchParams(location.search);set({ready:true,id:u.get('class')||u.get('manage'),student:u.has('class'),create:u.has('new')});N(Date.now());const t=setInterval(()=>N(Date.now()+offset.current),1000);return()=>clearInterval(t)},[])
 useEffect(()=>{if(p.ready)call(p.student?'student':'list')},[p])
 useEffect(()=>{if(!p.ready||busy||done||data.login)return;const t=setInterval(()=>{if(!document.hidden&&!modal.current?.open)call(p.student?'student':'list',{},true)},p.id?5000:30000);return()=>clearInterval(t)},[p,busy,done,data.login,err])
 const r=data.row,state=r&&status(r,now),link=p.id?'https://www.scholarreview.online'+'/?class='+p.id:''
 const list=data.list||[],active=list.filter((x:any)=>status(x,now)!=='Closed'),closed=list.filter((x:any)=>status(x,now)==='Closed').reverse()
 const rows=(past?closed:active).filter((x:any)=>x.title.toLowerCase().includes(q.trim().toLowerCase()))
 const iso=new Date(now+3600000).toISOString(),alert=err&&<p role="alert">{err}</p>
 const sign='/login?next=%2F%3Fnew%3D1'
 if(!p.student&&data.login)return <Access mode="login"/>
 if(!p.ready||(!p.student&&!data.list&&!data.row&&!err))return <main className="wrap">Loading register…</main>
 const zoom=r?.zoom&&<a className="button outline" target="_blank" rel="noreferrer" href={r.zoom}><Video/> Join Zoom</a>
 return <><header><div className="wrap"><div className="brand"><span><BookOpenCheck size={25}/></span>Lecture Register</div><div className="school">University of Lagos</div>{!p.student&&<div className="today"><CalendarDays/>{now?date(now,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):''}</div>}{!p.student&&<button className="logout outline" onClick={async()=>{
 try{const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})})
 if(!res.ok)throw Error();location.replace('/login')}catch{E('Please try signing out again.')}
 }}>Sign out</button>}</div></header>
 <main className={'wrap '+(p.student?'small':'')}>
 {!p.id?<><section className="hero"><h1>My classes</h1><p>{data.fullname?'Welcome, '+data.fullname:'Schedule lectures and manage attendance.'}</p>
 <button disabled={busy} onClick={()=>{if(data.login)location.href=sign;else{E('');modal.current?.showModal()}}}><Plus/>Create class</button></section>
 <div className="bar"><nav>{['Upcoming','Past classes'].map((v,i)=><button key={v} className={past===!!i?'selected':''} onClick={()=>{P(!!i);Q('')}}>{v}<b>{(i?closed:active).length}</b></button>)}</nav><label className="search"><Search/><input aria-label="Search classes" placeholder="Search classes" type="search" value={q} onChange={e=>Q(e.target.value)}/></label></div>
 {!modal.current?.open&&alert}
 {rows.map((x:any)=><a className="row" key={x.id} href={'/?manage='+x.id}><div className="day">{date(x.start,{month:'short'})}<strong>{date(x.start,{day:'numeric'})}</strong></div><div className="info"><h3>{x.title}</h3>{date(x.start)} · {time(x.start)} WAT</div><span className="count"><Users/>{x.total}</span><em>{status(x,now)}</em><ChevronRight/></a>)}
 {!rows.length&&<section className="empty"><div className="circle"><CalendarPlus size={36} strokeWidth={1.5}/></div><h2>{q?'No matching classes':data.login?'Your class register':busy?'Loading classes…':past?'No past classes':'No upcoming classes'}</h2><p>{q?'Try another class title.':data.login?<><a href="/signin-with-chatgpt?return_to=/" target="_top">Sign in with ChatGPT</a> to view your classes.</>:busy?'':past?'Closed registers will appear here.':'Create a class to get your first attendance link.'}</p></section>}
 <dialog ref={modal} onClose={()=>E('')}><button aria-label="Cancel" className="icon" onClick={()=>modal.current?.close()}><X/></button><h2>Create class</h2>
 <form onSubmit={e=>{e.preventDefault();const v:any=Object.fromEntries(new FormData(e.currentTarget));call('create',{...v,start:Date.parse(v.date+'T'+v.time+':00+01:00')})}}>
 <label>Class title<input required name="title" maxLength={140} placeholder="PHY 203 – Waves and Optics"/></label>
 {now>0&&<div className="pair"><label>Date<input type="date" required name="date" min={iso.slice(0,10)} defaultValue={iso.slice(0,10)}/></label><label>Start time (WAT)<input type="time" required name="time" defaultValue={iso.slice(11,16)}/></label></div>}
 <label>Zoom meeting link (optional)<input type="url" name="zoom" placeholder="https://us02web.zoom.us/j/…"/></label>
 <label>Attendance window (minutes)<input type="number" name="minutes" defaultValue="10" min="1" max="180" required/></label><small>Attendance opens at the start time. You can close it early.</small>{alert}<button disabled={busy}>Create class</button></form></dialog></>:<>
 {!p.student&&<a className="back" href="/"><ArrowLeft/>My classes</a>}{alert}
 {!r&&!err&&<p>Loading class…</p>}
 {r&&<><section className="panel"><em>{state==='Open'?'Attendance open':state==='Closed'?'Attendance closed':'Scheduled'}</em><h1>{r.title}</h1><p>{date(r.start)} · {time(r.start)} WAT</p>
 {state!=='Closed'&&<p className="timer"><Clock3/>{state==='Open'?'Closes at '+time(r.end)+' WAT · '+Math.ceil((r.end-now)/60000)+' min left':'Attendance opens at '+time(r.start)+' WAT for '+((r.end-r.start)/60000)+' minutes.'}</p>}
 {p.student?<>{zoom}{done?<h2 className="success"><CheckCircle2/>Attendance recorded</h2>:state==='Open'?<form onSubmit={e=>{e.preventDefault();call('submit',Object.fromEntries(new FormData(e.currentTarget)))}}>
 <label>Full name<input required name="name" autoComplete="name" maxLength={120}/></label><label>Matric number<input required name="matric" maxLength={40}/></label><label>Department<input required name="dept" maxLength={120}/></label><small>Your lecturer will receive these details and the time you submit.</small><button disabled={busy}>Submit attendance</button></form>:<p>{state==='Closed'?'Submissions have ended for this class.':'The form will appear here automatically.'}</p>}</>:<>
 <div className="actions"><button onClick={async()=>{try{await navigator.clipboard.writeText(link);C(true);setTimeout(()=>C(false),2500)}catch{window.prompt('Copy the student link',link)}}}><Copy/>{copied?'Copied!':'Copy student link'}</button>{zoom}{state!=='Closed'&&<button disabled={busy} className="outline danger" onClick={()=>{if(confirm('Close attendance now? This cannot be undone.'))call('close')}}>Close attendance</button>}</div></>}</section>
 {!p.student&&<><div className="bar"><h2>Attendance ({data.records.length})</h2><button className="outline" disabled={busy} onClick={()=>call('export')}><Download/>Export CSV</button></div>
 {data.records.length?<div className="scroll"><table><thead><tr><th>Full name</th><th>Matric number</th><th>Department</th><th>Time (WAT)</th></tr></thead><tbody>{data.records.map((v:any)=><tr key={v.matric}><td>{v.name}</td><td>{v.matric}</td><td>{v.dept}</td><td>{time(v.stamp)}</td></tr>)}</tbody></table></div>:<div className="empty"><ClipboardList/><p>No attendance recorded.</p></div>}</>}</>}
 </>}
 </main></>
}
