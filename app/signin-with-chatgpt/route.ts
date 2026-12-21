export function GET(req:Request){
 return Response.redirect(new URL('/login',req.url),303)
}
