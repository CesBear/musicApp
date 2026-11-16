import NextAuth, { CredentialsSignin } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { checkCredentials } from "@/lib/credentials"

// Demasiados intentos: el login vuelve a /login?error=CredentialsSignin&code=rate_limited
class TooManyAttempts extends CredentialsSignin {
  code = "rate_limited"
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers: [
    Credentials({
      credentials: {
        email:    {},
        password: {},
      },
      // Cuenta legacy (.env) solo si ALLOWED_EMAIL y ALLOWED_PASSWORD no están vacías, contraseña
      // comparada en tiempo constante, límite de intentos por IP + email: ver lib/credentials.ts
      async authorize(credentials, request) {
        const result = await checkCredentials(credentials, request)
        if (result === "rate_limited") throw new TooManyAttempts()
        return result
      },
    }),
  ],
  pages: {
    signIn: "/login",
    error:  "/login",
  },
  callbacks: {
    jwt({ token, user }) {
      if (user) token.id = user.id
      return token
    },
    session({ session, token }) {
      if (token.id) session.user.id = token.id as string
      return session
    },
  },
})
