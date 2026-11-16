import { auth } from "@/auth"
import DashboardLayout from "./(dashboard)/layout"
import NotFoundContent from "./(dashboard)/not-found"

// El not-found de la raíz atiende todas las URL que no coinciden con ninguna ruta, y se renderiza
// solo dentro del layout raíz. Para que el 404 de quien tiene sesión conserve la barra lateral, se
// envuelve en el layout del dashboard; sin sesión (p. ej. /api/… inexistente, que el proxy no
// redirige) se muestra el mismo aviso sin barra lateral.
export default async function NotFound() {
  const session = await auth()
  if (!session) {
    return (
      <main className="mx-auto w-full" style={{ maxWidth: 1320, padding: "28px 48px 48px" }}>
        <NotFoundContent />
      </main>
    )
  }
  return (
    <DashboardLayout>
      <NotFoundContent />
    </DashboardLayout>
  )
}
