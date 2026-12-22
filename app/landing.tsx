'use client'
import {BookOpenCheck,Users,Clock3,FileSpreadsheet,Menu,X,CalendarPlus,Link2,Download,ArrowUpRight} from 'lucide-react'
import {useState} from 'react'
const steps=[
 [CalendarPlus,'Create a class','Choose a title and start time. Add a Zoom link if you’re teaching online.'],
 [Link2,'Share one link','Students enter their name, matric number and department on their phones.'],
 [Download,'Save the register','Close attendance yourself or set a closing time. Download the class list as a PDF for printing or a CSV for Excel.']
] as const
const faqs=[
 ['Do my students need accounts?','No. Send them the link for that class. They can mark attendance during the window you set.'],
 ['Can another lecturer see my classes?','Each lecturer has a separate dashboard. Only the account that created a class can view or export its register.'],
 ['Can a student submit twice?','The register accepts each matric number once per class. It records submissions and does not verify Zoom participation.'],
 ['Where are my earlier classes?','Sign in with your lecturer email and open Past classes. Select a class to see or download its register.']
]
export default function Landing(){
 const [open,toggle]=useState(false)
 const logo=<a className="wordmark" href="/"><BookOpenCheck size={38}/>Lecture Register</a>
 const buttons=<div className="mainbuttons"><a href="/register">Register</a><a href="/login">Sign in</a></div>
 return <div className="front" id="home">
 <div className="night"><div className="bound">
 <div className="topline">{logo}<nav className={open?'show':''} onClick={()=>toggle(false)}><a href="#home">Home</a><a href="#steps">How it works</a><a href="#students">For students</a><a href="#faq">FAQs</a></nav><a href="/login" className="whitebtn">Sign in</a><button className="hamb" aria-label="Toggle menu" aria-expanded={open} onClick={()=>toggle(!open)}>{open?<X/>:<Menu/>}</button></div>
 <div className="intro">
 <div className="pitch"><h1>Take attendance for<br/>every lecture with<br/>one simple link</h1>{buttons}
 <div className="portraits"><div>{['1531123897727-8f129e1688ce','1506794778202-cad84cf45f1d','1500648767791-00dcc994a43e'].map(a=><img key={a} src={'/'+a+'.jpg'} alt=""/>)}</div><div><strong>For lecturers</strong>University of Lagos</div></div></div>
 <div className="art"><img src="/reader.webp" alt="Green robot carrying a stack of books" fetchPriority="high"/>
 <div className="glass g1"><i><Clock3/></i><div><strong>Flexible</strong>Closing time</div></div>
 <div className="glass g2"><i><Users/></i><div><strong>One link</strong>Per class</div></div>
 <div className="glass g3"><i><FileSpreadsheet/></i><div><strong>PDF &amp; CSV</strong>Export register</div></div>
 </div></div></div></div>
 <div className="bound">
 <section className="how" id="steps"><span className="tag">How it works</span><h2>From your first class to<br/>a complete register</h2><div className="three">{steps.map(([Icon,title,desc],i)=><article key={title}><Icon size={34}/><span>0{i+1}</span><h3>{title}</h3><p>{desc}</p></article>)}</div></section>
 <section className="learners" id="students"><div><span className="tag">For students</span><h2>Joining a class?</h2><p>Open the link your lecturer sent you. When attendance opens, enter your details and tap <strong>Submit attendance</strong>. Look for “Attendance recorded” before leaving.</p></div><div className="lecturePic"/></section>
 <section id="faq" className="questions"><div><span className="tag">FAQs</span><h2>Frequently asked questions</h2></div><div>{faqs.map(([title,desc])=><details key={title}><summary>{title}</summary><p>{desc}</p></details>)}</div></section></div>
 <footer className="night"><div className="bound"><h2>Ready for your next lecture?</h2>{buttons}<div className="bottomline">{logo}<a href="#home">Back to top <ArrowUpRight/></a></div></div></footer>
 </div>
}
