import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
export const dynamic='force-static'
export async function GET(){
 const bytes=await readFile(join(process.cwd(),'node_modules/@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf'))
 return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'font/ttf','Cache-Control':'public, max-age=604800'}})
}
