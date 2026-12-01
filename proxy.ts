import { auth } from "@/auth"
import { NextResponse } from "next/server"

const PUBLIC_PATHS = ["/login", "/register"]

export default auth((req) => {
  // Un token sin user.id (emitido antes del callback jwt) no sirve para las APIs (responden 401):
  // se trata como sesión vencida y se pide login de nuevo.
  const isLoggedIn  = !!req.auth?.user?.id
  const isPublicPage = PUBLIC_PATHS.includes(req.nextUrl.pathname)

  if (!isLoggedIn && !isPublicPage) {
    return NextResponse.redirect(new URL("/login", req.url))
  }

  if (isLoggedIn && isPublicPage) {
    return NextResponse.redirect(new URL("/escalas", req.url))
  }
})

// /_next/image SÍ pasa por aquí: la app no usa next/image, y el optimizador serviría las hojas de
// clase de /public/clases (?url=/clases/…) a quien no ha iniciado sesión.
export const config = {
  matcher: ["/((?!api|_next/static|favicon.ico).*)"],
}
