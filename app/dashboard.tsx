"use client"
import Access from './access'
import {useEffect,useState,useRef} from 'react'
import {BookOpenCheck,CalendarDays,Plus,Search,CalendarPlus,ArrowLeft,Video,Copy,Download,Clock3,CheckCircle2,X,Users,ChevronRight,ClipboardList,Link2,Pencil,BookOpen,Radio,GraduationCap} from 'lucide-react'
const date=(n:number,opts:any={day:'numeric',month:'short',year:'numeric'})=>new Date(n).toLocaleString('en-GB',{timeZone:'Africa/Lagos',...opts})
const time=(n:number)=>date(n,{hour:'numeric',minute:'2-digit',hour12:true})
const status=(r:any,n:number)=>r.closed||n>=r.end?'Closed':n<r.start?'Scheduled':'Open'
function download(row:any,records:any[]){
 const csv=[['Full name','Matric number','Department','Submitted (WAT)','Class','Lecture date','Start (WAT)'],...records.map(r=>[r.name,r.matric,r.dept,date(r.stamp)+' '+time(r.stamp),row.title,date(row.start),time(row.start)])].map(line=>line.map(v=>'"'+(/^[=+@-]/.test(v)?"'":"")+v.replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));a.download=row.title.replace(/[^a-z0-9]+/gi,'_')+'_'+date(row.start)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function LinkField({initial=''}:{initial?:string}){
 return <><label>Custom class link (optional)<div className="linkfield"><span>scholarreview.online/class/</span><input name="slug" aria-label="Custom link ending" defaultValue={initial} placeholder="phy203-week-1" minLength={4} maxLength={48} autoCapitalize="none" autoComplete="off" spellCheck={false}/></div></label>
 <small>Use 4–48 letters, numbers or hyphens. Leave blank for an automatic link. Anyone with the link can see class details.</small></>
}
const countDown=(ms:number)=>{
 const secs=Math.max(0,Math.ceil(ms/1000)),days=Math.floor(secs/86400)
 return (days?days+'d ':'')+[Math.floor(secs/3600)%24,Math.floor(secs/60)%60,secs%60].map(x=>String(x).padStart(2,'0')).join(':')
}
function Metrics({items}:{items:any[]}){
 return <section className="metrics">{items.map(([Icon,title,value])=><div key={title}><i><Icon size={21}/></i><div><small>{title}</small><strong>{value}</strong></div></div>)}</section>
}
export default function Page(){
 const [editing,edit]=useState<any>(null),[saved,notice]=useState(''),editDialog=useRef<HTMLDialogElement>(null)
 function openEdit(row:any){
 E('');notice('');edit({...row});editDialog.current?.showModal()
 }
 const [receipt,saveReceipt]=useState(0),[filter,filterRows]=useState(''),rename=useRef<HTMLDialogElement>(null)
 const [p,set]=useState<any>({}),[data,D]=useState<any>({}),[now,N]=useState(0),[err,E]=useState(''),[busy,B]=useState(false),[past,P]=useState(false),[q,Q]=useState(''),[done,F]=useState(false),[copied,C]=useState(false)
 const offset=useRef(0),modal=useRef<HTMLDialogElement>(null),serial=useRef(0)
 async function call(action:string,params:any={},poll=false){
 const seq=++serial.current
 if(!poll){B(true);E('')}
 try{
 const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id:p.slug?null:p.id,slug:p.slug,...params})})
 if(!res.ok)throw Error()
 const j:any=await res.json()
 if(seq!==serial.current)return
 offset.current=j.now-Date.now();N(j.now)
 if(j.error){E(j.error);if(j.error==='Class unavailable.')D({});return}
 if(j.login){D({login:true});if(p.id||action==='create')location.replace('/login?next='+encodeURIComponent('/'+location.search));return}
 if(action==='create'&&j.id){location.href='/?manage='+j.id;return}
 if(action==='edit'&&j.row){
 editDialog.current?.close();C(false);notice('Class updated. Previous links still work.')
 if(p.id)D(j)
 else{
 D({...data,list:data.list.map((x:any)=>x.id===j.row.id?{...j.row,total:j.records.length}:x).sort((a:any,b:any)=>a.start-b.start)})
 P(status(j.row,j.now)==='Closed');Q('')
 }
 return
 }
 if(action==='submit'){
 saveReceipt(j.stamp);F(true)
 try{sessionStorage.setItem('submitted:'+data.row.id,String(j.stamp))}catch{}
 D({...data,row:{...data.row,total:data.row.total+1}});return
 }
 if(action==='student'&&j.row){try{saveReceipt(Number(sessionStorage.getItem('submitted:'+j.row.id))||0)}catch{}}
 if(action==='rename'){rename.current?.close();C(false)}
 if(!poll||err.startsWith('Connection'))E('')
 if(action==='export')download(j.row,j.records)
 D(j)
 if(!poll&&p.create&&!j.login)modal.current?.showModal()
 }catch{if(seq===serial.current)E('Connection failed. Check your internet and try again.')}
 finally{if(seq===serial.current)B(false)}
 }
 useEffect(()=>{const u=new URLSearchParams(location.search),slug=location.pathname.startsWith('/class/')?location.pathname.split('/')[2]:null;set({ready:true,id:slug||u.get('class')||u.get('manage'),slug,student:!!slug||u.has('class'),create:u.has('new')});N(Date.now());const t=setInterval(()=>N(Date.now()+offset.current),1000);return()=>clearInterval(t)},[])
 useEffect(()=>{if(p.ready)call(p.student?'student':'list')},[p])
 useEffect(()=>{if(!p.ready||busy||data.login)return;const t=setInterval(()=>{if(!document.hidden&&!modal.current?.open&&!editDialog.current?.open&&!rename.current?.open)call(p.student?'student':'list',{},true)},p.id?5000:30000);return()=>clearInterval(t)},[p,busy,done,data.login,err])
 const r=data.row,state=r&&status(r,now),link=p.id?'https://www.scholarreview.online'+(r?.slug?'/class/'+r.slug:'/?class='+p.id):''
 const list=data.list||[],active=list.filter((x:any)=>status(x,now)!=='Closed'),closed=list.filter((x:any)=>status(x,now)==='Closed').reverse()
 const rows=(past?closed:active).filter((x:any)=>x.title.toLowerCase().includes(q.trim().toLowerCase()))
 const iso=new Date(now+3600000).toISOString(),alert=err&&<p role="alert">{err}</p>
 const local=editing?new Date(editing.start+3600000).toISOString():iso
 const sign='/login?next=%2F%3Fnew%3D1'
 if(!p.student&&data.login)return <Access mode="login"/>
 if(!p.ready||(!p.student&&!data.list&&!data.row&&!err))return <main className="wrap">Loading register…</main>
 const zoom=r?.zoom&&<a className="button outline" target="_blank" rel="noreferrer" href={r.zoom}><Video/> Join Zoom</a>
 const live=active.filter((x:any)=>x.start<=now),scheduled=active.filter((x:any)=>x.start>now)
 const records=data.records||[],shown=records.filter((v:any)=>[v.matric,v.dept,v.name].join(' ').toLowerCase().includes(filter.trim().toLowerCase()))
 return <div className="desk"><header><div className="wrap"><div className="brand"><span><BookOpenCheck size={25}/></span>Lecture Register</div><div className="school">University of Lagos</div>{!p.student&&<div className="today"><CalendarDays/>{now?date(now,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):''}</div>}{!p.student&&<button className="logout outline" onClick={async()=>{
 try{const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})})
 if(!res.ok)throw Error();location.replace('/login')}catch{E('Please try signing out again.')}
 }}>Sign out</button>}</div></header>
 <main className={'wrap '+(p.student?'pupil':'')}>
 {saved&&<div role="status" className="saved"><CheckCircle2/>{saved}<button className="icon" aria-label="Dismiss" onClick={()=>notice('')}><X/></button></div>}
 {!p.student&&<dialog className="editclass" ref={editDialog} aria-labelledby="editor-title" onClose={()=>{edit(null);E('')}} onCancel={e=>{if(busy)e.preventDefault()}}>
 <button type="button" disabled={busy} aria-label="Cancel" className="icon" onClick={()=>editDialog.current?.close()}><X/></button>
 <h2 id="editor-title">Edit class</h2>
 {editing&&<form key={editing.id} onSubmit={e=>{
 e.preventDefault()
 const v:any=Object.fromEntries(new FormData(e.currentTarget))
 const {title,zoom,start,end,closed,slug}=editing
 const nextStart=v.date===local.slice(0,10)&&v.time===local.slice(11,16)?start:Date.parse(v.date+'T'+v.time+':00+01:00')
 const nextEnd=nextStart+Number(v.minutes)*60000
 if(status(editing,now)==='Open'&&nextEnd<=now&&!confirm('This change closes attendance immediately. Save changes?'))return
 call('edit',{...v,id:editing.id,start:nextStart,reopen:v.reopen==='on',original:{title,zoom,start,end,closed,slug:slug||null}})
 }}>
 <p>Existing attendance records and shared links will be kept.</p>
 <label>Class title<input required name="title" maxLength={140} defaultValue={editing.title}/></label>
 <div className="pair"><label>Date<input type="date" required name="date" defaultValue={local.slice(0,10)}/></label><label>Start time (WAT)<input type="time" required name="time" defaultValue={local.slice(11,16)}/></label></div>
 <label>Zoom meeting link (optional)<input type="url" name="zoom" defaultValue={editing.zoom} placeholder="https://us02web.zoom.us/j/…"/></label>
 <LinkField initial={editing.slug||''}/>
 <label>Attendance window (minutes)<input type="number" min="1" max="180" required name="minutes" defaultValue={(editing.end-editing.start)/60000}/></label>
 {status(editing,now)==='Closed'&&<label className="reopen"><input type="checkbox" name="reopen"/>Reopen attendance for the updated schedule</label>}
 {alert}<div className="editbuttons"><button type="button" disabled={busy} className="outline" onClick={()=>editDialog.current?.close()}>Cancel</button><button disabled={busy}>{busy?'Saving…':'Save changes'}</button></div>
 </form>}</dialog>}
 {!p.id&&!p.student?<><section className="hero"><h1>My classes</h1><p>{data.fullname?'Welcome, '+data.fullname:'Schedule lectures and manage attendance.'}</p>
 <button disabled={busy} onClick={()=>{if(data.login)location.href=sign;else{E('');modal.current?.showModal()}}}><Plus/>Create class</button></section>
 <Metrics items={[[BookOpen,'Total classes',list.length],[Radio,'Open now',live.length],[CalendarDays,'Scheduled',scheduled.length],[Users,'Total check-ins',list.reduce((n:number,x:any)=>n+Number(x.total),0)]]}/>
 <div className="bar"><nav>{['Open & upcoming','Past classes'].map((v,i)=><button key={v} className={past===!!i?'selected':''} onClick={()=>{P(!!i);Q('')}}>{v}<b>{(i?closed:active).length}</b></button>)}</nav><label className="search"><Search/><input aria-label="Search classes" placeholder="Search classes" type="search" value={q} onChange={e=>Q(e.target.value)}/></label></div>
 {!modal.current?.open&&alert}
 {rows.map((x:any)=><div className="row editrow" key={x.id}><a className="viewclass" href={'/?manage='+x.id}><div className="day">{date(x.start,{month:'short'})}<strong>{date(x.start,{day:'numeric'})}</strong></div><div className="info"><h3>{x.title}</h3>{date(x.start)} · {time(x.start)} WAT</div><span className="tally"><Users/>{x.total}</span><em data-state={status(x,now)}>{status(x,now)}</em><ChevronRight/></a><button className="outline" aria-label={'Edit class '+x.title} onClick={()=>openEdit(x)}><Pencil/>Edit class</button></div>)}
 {!rows.length&&!err&&<section className="empty"><div className="circle"><CalendarPlus size={36} strokeWidth={1.5}/></div><h2>{q?'No matching classes':past?'No past classes':'No upcoming classes'}</h2><p>{q?'Try another class title.':past?'Closed registers will appear here.':'Create a class to get your attendance link.'}</p></section>}
 <dialog ref={modal} onClose={()=>E('')}><button aria-label="Cancel" className="icon" onClick={()=>modal.current?.close()}><X/></button><h2>Create class</h2>
 <form onSubmit={e=>{e.preventDefault();const v:any=Object.fromEntries(new FormData(e.currentTarget));call('create',{...v,start:Date.parse(v.date+'T'+v.time+':00+01:00')})}}>
 <label>Class title<input required name="title" maxLength={140} placeholder="PHY 203 – Waves and Optics"/></label>
 {now>0&&<div className="pair"><label>Date<input type="date" required name="date" min={iso.slice(0,10)} defaultValue={iso.slice(0,10)}/></label><label>Start time (WAT)<input type="time" required name="time" defaultValue={iso.slice(11,16)}/></label></div>}
 <label>Zoom meeting link (optional)<input type="url" name="zoom" placeholder="https://us02web.zoom.us/j/…"/></label>
 <LinkField/><label>Attendance window (minutes)<input type="number" name="minutes" defaultValue="10" min="1" max="180" required/></label><small>Attendance opens at the start time. You can close it early.</small>{alert}<button disabled={busy}>Create class</button></form></dialog></>:<>
 {!p.student&&<div className="detailtools"><a className="back" href="/"><ArrowLeft/>My classes</a>{r&&<button className="outline" onClick={()=>openEdit(r)}><Pencil/>Edit class</button>}</div>}{alert}
 {!r&&!err&&<p>Loading class…</p>}
 {r&&<>
 <section className="panel summary">
 <div className="summarytop"><em data-state={state}>{state==='Scheduled'?'Scheduled':'Attendance '+state.toLowerCase()}</em>{p.student&&<span>Student attendance</span>}</div>
 <h1>{r.title}</h1>
 {p.student&&r.lecturer&&<p className="by"><GraduationCap/>{r.lecturer}</p>}
 <div className="when"><span><CalendarDays/>{date(r.start)}</span><span><Clock3/>{time(r.start)} WAT</span>{zoom}</div>
 </section>
 {p.student?<><Metrics items={[[Users,'Checked in',r.total],[Clock3,'Window',(r.end-r.start)/60000+' min'],[state==='Closed'?CheckCircle2:Radio,state==='Scheduled'?'Opens in':state==='Open'?'Time left':'Status',state==='Closed'?'Closed':countDown((state==='Open'?r.end:r.start)-now)]]}/>
 <section className="panel checkin">
 {done||receipt?<><h2 className="success"><CheckCircle2/>Attendance recorded</h2><p>Submitted from this tab at {time(receipt)} WAT on {date(receipt)}. You can close this page.</p></>:state==='Open'?<>
 <h2>Mark your attendance</h2><p>Submit before {time(r.end)} WAT.</p>
 <form onSubmit={e=>{e.preventDefault();call('submit',Object.fromEntries(new FormData(e.currentTarget)))}}>
 <label>Full name<input required name="name" autoComplete="name" maxLength={120}/></label><label>Matric number<input required name="matric" maxLength={40}/></label><label>Department<input required name="dept" maxLength={120}/></label>
 <small>Your lecturer will receive your details and submission time.</small><button disabled={busy}>Submit attendance</button></form></>:<><h2>{state==='Closed'?'Attendance has closed':'Attendance opens at '+time(r.start)+' WAT'}</h2><p>{state==='Closed'?'Contact your lecturer if you need help with your attendance.':'Stay on this page. The form will appear automatically when the register opens.'}</p></>}
 </section></>:<>
 <Metrics items={[[Users,'Checked in',records.length],[GraduationCap,'Departments',new Set(records.map((v:any)=>v.dept.trim().toLowerCase())).size],[Clock3,'Window',(r.end-r.start)/60000+' min'],[Radio,state==='Open'?'Time left':state==='Closed'?'Status':'Opens in',state==='Closed'?'Closed':countDown((state==='Open'?r.end:r.start)-now)]]}/>
 <section className="sharebox">
 <div className="shareline"><Link2/><div><small>Student link</small><a href={link} target="_blank" rel="noreferrer">{link}</a></div></div>
 <button className="outline" onClick={()=>{E('');rename.current?.showModal()}}><Pencil/>Edit link</button>
 <button onClick={async()=>{try{await navigator.clipboard.writeText(link);C(true);setTimeout(()=>C(false),2500)}catch{window.prompt('Copy the student link',link)}}}><Copy/>{copied?'Copied!':'Copy link'}</button>
 </section>
 <dialog ref={rename} onClose={()=>E('')}><button aria-label="Cancel" className="icon" onClick={()=>rename.current?.close()}><X/></button><h2>Edit student link</h2>
 <form key={r.slug||r.id} onSubmit={e=>{e.preventDefault();call('rename',Object.fromEntries(new FormData(e.currentTarget)))}}><LinkField initial={r.slug||''}/><small>Links you shared earlier will still work for this class.</small>{alert}<button disabled={busy}>Save link</button></form></dialog>
 <div className="bar control"><h2>Attendance</h2><label className="search"><Search/><input aria-label="Search attendance" placeholder="Name, matric no. or department" type="search" value={filter} onChange={e=>filterRows(e.target.value)}/></label>
 {state!=='Closed'&&<button disabled={busy} className="outline danger" onClick={()=>{if(confirm('Close attendance now? This cannot be undone.'))call('close')}}>Close attendance</button>}
 <button disabled={busy} onClick={()=>call('export')}><Download/>Export CSV</button></div>
 {shown.length?<div className="scroll"><table><thead><tr><th>Full name</th><th>Matric number</th><th>Department</th><th>Time (WAT)</th></tr></thead><tbody>{shown.map((v:any)=><tr key={v.matric}><td>{v.name}</td><td>{v.matric}</td><td>{v.dept}</td><td>{time(v.stamp)}</td></tr>)}</tbody></table></div>:<div className="empty"><ClipboardList/><p>{filter?'No matching records.':'No attendance recorded.'}</p></div>}</>}</>}
 </>}
 </main></div>
}
