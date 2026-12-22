import {PDFDocument,rgb,StandardFonts,type PDFPage} from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'

type Entry={name:string,matric:string,dept:string,stamp:number}
type Lecture={title:string,start:number}
const day=new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Lagos'})
const clock=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hour12:true,timeZone:'Africa/Lagos'})
const green=rgb(.04,.31,.25),ink=rgb(.09,.16,.19),muted=rgb(.29,.37,.40)
const white=rgb(1,1,1),tint=rgb(.95,.97,.96)
export async function buildRegister(row:Lecture,records:Entry[],bytes:Uint8Array){
 const doc=await PDFDocument.create()
 doc.registerFontkit(fontkit)
 const regular=await doc.embedFont(bytes,{subset:false})
 const bold=await doc.embedFont(StandardFonts.HelveticaBold)
 doc.setTitle(row.title+' - Attendance register')
 const stamp=(n:number)=>day.format(n)+'  '+clock.format(n)
 const printed=stamp(Date.now())
 const xs=[38,67,239,339,474],widths=[26,163,91,126,82]
 function wrap(value:string,width:number,size:number){
   const lines:string[]=[]
   let line=''
   const fits=(s:string)=>regular.widthOfTextAtSize(s,size)<=width
   for(const word of value.normalize().trim().split(/\s+/)){
     if(line&&fits(line+' '+word)){line+=' '+word;continue}
     if(line)lines.push(line)
     line=''
     if(fits(word)){line=word;continue}
     for(const ch of word){
       if(line&&!fits(line+ch)){lines.push(line);line=''}
       line+=ch
     }
   }
   lines.push(line)
   return lines
 }
 const title=wrap(row.title,525,16)
 let page:PDFPage,y=0
 function line(s:string,x:number,top:number,size=9,color=ink,heavy=false){
   page.drawText(s,{x,y:842-top,size,font:heavy?bold:regular,color})
 }
 function band(top:number,height:number,color:ReturnType<typeof rgb>){
   page.drawRectangle({x:30,y:842-top-height,width:535,height,color})
 }
 function header(){
   page=doc.addPage([595,842])
   line('UNIVERSITY OF LAGOS',30,38,10,green,true)
   line('ATTENDANCE REGISTER',438,38,10,green,true)
   band(49,1,green)
   title.forEach((s,i)=>line(s,30,75+22*i,16))
   y=78+22*title.length
   line('Class start   '+stamp(row.start)+' WAT',30,y,10,muted)
   line('Total present   '+records.length,438,y,10,green,true)
   y+=15
   band(y,25,green)
   ;['No.','Full name','Matric no.','Department','Check-in (WAT)'].forEach((s,i)=>line(s,xs[i],y+16,9,white,true))
   y+=25
 }
 header()
 if(!records.length)line('No attendance recorded.',38,y+24,10,muted)
 records.forEach((r,i)=>{
   const cells=[String(i+1),r.name,r.matric,r.dept].map((v,j)=>wrap(v,widths[j],9))
   cells.push([day.format(r.stamp),clock.format(r.stamp)])
   const height=Math.max(...cells.map(c=>c.length))*12+10
   if(y+height>784)header()
   if(i%2===0)band(y,height,tint)
   cells.forEach((cell,j)=>cell.forEach((s,k)=>line(s,xs[j],y+14+12*k,9,j===0?muted:ink)))
   y+=height
 })
 const pages=doc.getPages()
 pages.forEach((p,i)=>{
   page=p
   band(796,1,tint)
   line('Lecture Register    /    Exported '+printed+' WAT',30,813,8,muted)
   line('Page '+(i+1)+' of '+pages.length,488,813,8,muted)
 })
 return doc.save()
}
