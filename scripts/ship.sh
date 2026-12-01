#!/usr/bin/env bash
# Pushea a master y despliega a producción en Vercel con un solo comando:
#   ./scripts/ship.sh            → pruebas, build, commit (si hace falta), push y deploy
#   ./scripts/ship.sh "mensaje"  → usa ese mensaje de commit sin preguntar
#
# El commit se crea DESPUÉS de que todo pasa, y contiene exactamente los archivos que se
# probaron: si algo falla no queda ningún commit local, y si un archivo cambia mientras corren
# las pruebas se aborta sin commitear.
set -euo pipefail
cd "$(dirname "$0")/.."

# 0. Solo desde master
branch="$(git branch --show-current)"
if [[ "$branch" != "master" ]]; then
  echo "Abortado: estás en '${branch:-(HEAD suelto)}', no en master. Nada se pusheó."
  exit 1
fi

# 0b. Las pruebas de navegador tienen que correr contra el build de ESTE directorio en :3100.
#     Con E2E_BASE_URL apuntarían a otro servidor, y si :3100 ya está ocupado Playwright
#     reutilizaría ese servidor (reuseExistingServer) y probaría otro build.
unset E2E_BASE_URL
port_busy() {
  if command -v lsof >/dev/null 2>&1 && lsof -nP -iTCP:3100 -sTCP:LISTEN >/dev/null 2>&1; then
    return 0
  fi
  # Por si lsof no ve el socket: curl sale con 7 solo si nadie acepta la conexión.
  local rc=0
  curl -s -o /dev/null --noproxy '*' --max-time 3 http://localhost:3100/ || rc=$?
  [[ $rc -ne 7 ]]
}
if port_busy; then
  echo "Abortado: el puerto 3100 ya está en uso. Cerrá ese servidor (las pruebas e2e levantan"
  echo "su propio 'next start -p 3100' con este build) y volvé a correr. Nada se pusheó."
  exit 1
fi

# Foto del árbol de trabajo (lo que commitearía `git add -A`) sin tocar el índice real.
snapshot_tree() {
  local idx
  idx="$(mktemp)"
  cp "$(git rev-parse --git-path index)" "$idx"
  # Dentro de $(...) no rige `set -e`: si `git add` falla, las dos fotos saldrían iguales al
  # índice viejo, no habría commit y se desplegaría el árbol de trabajo sin commitear.
  if ! GIT_INDEX_FILE="$idx" git add -A; then rm -f "$idx"; return 1; fi
  GIT_INDEX_FILE="$idx" git write-tree
  rm -f "$idx"
}

# 1. Cambios sin commitear → pedir el mensaje ahora (el commit se hace al final)
msg=""
if [[ -n "$(git status --porcelain)" ]]; then
  echo "── Cambios pendientes ──────────────────────"
  git status --short
  msg="${1:-}"
  if [[ -z "$msg" ]]; then
    read -r -p "Mensaje de commit (vacío = abortar): " msg
    [[ -z "$msg" ]] && { echo "Abortado: nada se pusheó."; exit 1; }
  fi
fi
tree="$(snapshot_tree)" || { echo "Abortado: no se pudo leer el árbol de trabajo (git add falló). Nada se pusheó."; exit 1; }

# 2. Pruebas de teoría + audio renderizado
echo "── Pruebas ─────────────────────────────────"
npm test

# 3. Build local: si no compila, no se commitea ni se pushea nada
echo "── Build de verificación ───────────────────"
npm run build

# 4. Pruebas de navegador contra ese build
echo "── Pruebas de navegador ────────────────────"
npm run test:e2e

# 5. Commit de exactamente lo probado
after="$(snapshot_tree)" || { echo "Abortado: no se pudo leer el árbol de trabajo (git add falló). Nada se pusheó."; exit 1; }
if [[ "$after" != "$tree" ]]; then
  echo "Abortado: algún archivo cambió mientras corrían el build o las pruebas, así que lo"
  echo "probado ya no es lo que hay en disco. No se commiteó ni se pusheó nada; volvé a correr."
  exit 1
fi
if [[ -n "$msg" && "$tree" != "$(git rev-parse 'HEAD^{tree}')" ]]; then
  echo "── Commit ──────────────────────────────────"
  commit="$(git commit-tree "$tree" -p HEAD -m "$msg")"
  git update-ref -m "ship: $msg" refs/heads/master "$commit" "$(git rev-parse HEAD)"
  git reset -q    # el índice pasa a reflejar el commit nuevo; el árbol de trabajo no se toca
  git log -1 --oneline
fi

# 6. Push a master
echo "── Push a origin/master ────────────────────"
git push origin master

# 7. Deploy a producción
echo "── Deploy a producción (Vercel) ────────────"
vercel deploy --prod

echo "✅ Listo: master actualizado y producción desplegada."
