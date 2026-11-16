import Link from "next/link"

// 404 en español. Se muestra dentro del layout del dashboard (con la barra lateral) cuando una
// página llama a notFound(), y app/not-found.tsx lo reutiliza para las URL que no existen.
export default function NotFound() {
  return (
    <div className="flex flex-col gap-8">
      <div className="mc-hero">
        <div>
          <div className="mc-eyebrow">Error 404</div>
          <h1 className="mc-h1">Página no encontrada</h1>
          <p className="mc-lede">
            Esta dirección no existe o cambió de lugar. Elige una sección en la barra lateral o vuelve al inicio.
          </p>
          <div style={{ marginTop: 20 }}>
            <Link href="/" className="mc-play-btn" style={{ textDecoration: "none" }}>
              Volver al inicio
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
