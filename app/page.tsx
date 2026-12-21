import {cookies} from 'next/headers'
import Landing from './landing'
import Dashboard from './dashboard'
export default async function Home({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams
 if(params.class || params.manage || (await cookies()).has('__Host-lecture'))return <Dashboard/>
 return <Landing/>
}
