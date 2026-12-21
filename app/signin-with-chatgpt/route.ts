export function GET(req:Request){
 const target=new URL('https://lecture-register-akoka.tonedant1024.chatgpt.site/signin-with-chatgpt')
 const next=new URL(req.url).searchParams.get('return_to')||'/'
 target.searchParams.set('return_to',/^\/(\?(new=1|manage=[a-f0-9-]{36}))?$/.test(next)?next:'/')
 return Response.redirect(target,303)
}
