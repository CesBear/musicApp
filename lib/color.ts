// Transparencia para los colores de la app, que vienen en dos formatos: los grados son
// "oklch(L C H)" (data/scales DEGREE_COLORS) y algunos acentos son "#rrggbb".
//
// No pegar un alfa hex al final (`${color}20`): solo vale para "#rrggbb". Con un oklch da
// "oklch(0.80 0.15 70)20", que no es un color: el navegador descarta la declaración entera y
// el fondo, el borde o el brillo simplemente no se pintan.

/** `color` con opacidad `a` (0–1). Acepta "oklch(…)", "rgb(…)", "#rgb" y "#rrggbb". */
export function alpha(color: string, a: number): string {
  const opacity = Math.min(1, Math.max(0, a))
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map(ch => ch + ch).join("") : hex[1]
    return `#${h}${Math.round(opacity * 255).toString(16).padStart(2, "0")}`
  }
  // Forma funcional sin alfa propio: "oklch(L C H)" → "oklch(L C H / a)"
  if (/^(oklch|oklab|lch|lab|rgb|hsl|hwb)\([^/]*\)$/i.test(color)) return `${color.slice(0, -1)} / ${opacity})`
  return color   // ya trae alfa, o no es un color literal (var(--x)): se deja igual
}
