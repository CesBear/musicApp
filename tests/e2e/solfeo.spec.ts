import { test, expect } from "@playwright/test"
import { instrument } from "./helpers"

test("Solfeo: con «C D E» guardado no hay error de hidratación y las notas salen en letras", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("mm-solfeo-names", "letters"))
  const errors = await instrument(page)
  await page.goto("/solfeo", { waitUntil: "networkidle" })
  // Lección 2: Do central a Do agudo, ya con la preferencia guardada
  const labels = page.locator("article.sf-lesson").nth(1).locator('svg text[font-weight="600"]')
  await expect(labels).toHaveText(["C", "D", "E", "F", "G", "A", "B", "C"])
  expect(errors, errors.join("\n")).toEqual([])
})

test("Solfeo: en los pentagramas de las lecciones ninguna etiqueta pisa una nota ni otra etiqueta", async ({ page }) => {
  await page.goto("/solfeo", { waitUntil: "networkidle" })
  await page.evaluate(() => document.fonts.ready)
  const problems = await page.evaluate(() => {
    const out: string[] = []
    const hit = (a: DOMRect, b: DOMRect) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
    document.querySelectorAll("article.sf-lesson svg").forEach((svg, k) => {
      const labels = [...svg.querySelectorAll("text")].filter(t => (t.getAttribute("style") ?? "").includes("--font-mono"))
      const heads = [...svg.querySelectorAll("ellipse")]
      labels.forEach((t, i) => {
        const r = t.getBoundingClientRect()
        for (const h of heads) if (hit(r, h.getBoundingClientRect())) out.push(`pentagrama ${k + 1}: «${t.textContent}» pisa una nota`)
        for (const u of labels.slice(i + 1)) if (hit(r, u.getBoundingClientRect())) out.push(`pentagrama ${k + 1}: «${t.textContent}» pisa «${u.textContent}»`)
      })
    })
    return out
  })
  expect(problems, problems.join("\n")).toEqual([])
})
