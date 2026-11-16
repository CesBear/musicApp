import { test, expect } from "@playwright/test"

// La tabla de posiciones es una tablatura: una columna por forma, cuerdas de aguda a grave.
// Cada columna se anuncia como "<inversión>, trastes a a b: <cuerda> traste <n> <nota> (<grado>), …".
const columns = (page: import("@playwright/test").Page) =>
  page.locator(".mc-tt-col").evaluateAll(cs => cs.map(c => c.getAttribute("aria-label")))
const groupSizes = (page: import("@playwright/test").Page) =>
  page.locator(".mc-tt-group").evaluateAll(gs => gs.map(g => [g.querySelector(".mc-tt-glabel")?.textContent, g.querySelectorAll(".mc-tt-col").length]))

test("Tríadas: la tabla lee cada forma como tablatura (A mayor, cuerdas 1–3)", async ({ page }) => {
  await page.goto("/triadas", { waitUntil: "networkidle" })
  expect(await columns(page)).toEqual([
    "Posición de raíz, trastes 0 a 2: e traste 0 E (5), B traste 2 C# (3), G traste 2 A (1)",
    "1ª inversión (3ra en el bajo), trastes 5 a 6: e traste 5 A (1), B traste 5 E (5), G traste 6 C# (3)",
    "2ª inversión (5ta en el bajo), trastes 9 a 10: e traste 9 C# (3), B traste 10 A (1), G traste 9 E (5)",
    "Posición de raíz, trastes 12 a 14: e traste 12 E (5), B traste 14 C# (3), G traste 14 A (1)",
    "1ª inversión (3ra en el bajo), trastes 17 a 18: e traste 17 A (1), B traste 17 E (5), G traste 18 C# (3)",
    "2ª inversión (5ta en el bajo), trastes 21 a 22: e traste 21 C# (3), B traste 22 A (1), G traste 21 E (5)",
  ])
  expect(await groupSizes(page)).toEqual([["Primera octava", 3], ["Segunda octava · +12 trastes", 3]])
})

test("Tríadas: una forma que cruza el traste 12 queda en la primera octava (C mayor, cuerdas 4–6)", async ({ page }) => {
  await page.goto("/triadas", { waitUntil: "networkidle" })
  await page.getByRole("button", { name: "C", exact: true }).click()
  await page.locator("button").filter({ hasText: "Cuerdas 4–6" }).click()
  expect(await columns(page)).toEqual([
    "2ª inversión (5ta en el bajo), trastes 2 a 3: D traste 2 E (3), A traste 3 C (1), E traste 3 G (5)",
    "Posición de raíz, trastes 5 a 8: D traste 5 G (5), A traste 7 E (3), E traste 8 C (1)",
    "1ª inversión (3ra en el bajo), trastes 10 a 12: D traste 10 C (1), A traste 10 G (5), E traste 12 E (3)",
    "2ª inversión (5ta en el bajo), trastes 14 a 15: D traste 14 E (3), A traste 15 C (1), E traste 15 G (5)",
    "Posición de raíz, trastes 17 a 20: D traste 17 G (5), A traste 19 E (3), E traste 20 C (1)",
  ])
  expect(await groupSizes(page)).toEqual([["Primera octava", 3], ["Segunda octava · +12 trastes", 2]])
})

test("Tríadas: pasar el cursor por una columna resalta esa forma en el mástil", async ({ page }) => {
  await page.goto("/triadas", { waitUntil: "networkidle" })
  const shapes = page.locator(".mc-fretboard-scroll svg > g:has(> rect[fill='transparent'])")
  await expect(shapes).toHaveCount(6)
  await page.locator(".mc-tt-col").nth(2).hover()
  await expect(page.locator(".mc-tt-col[data-focus]")).toHaveCount(1)
  expect(await shapes.evaluateAll(gs => gs.map(g => g.getAttribute("opacity")))).toEqual(["0.18", "0.18", "1", "0.18", "0.18", "0.18"])
  await page.mouse.move(0, 0)
  await expect(page.locator(".mc-tt-col[data-focus]")).toHaveCount(0)
})
