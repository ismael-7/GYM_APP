import { foodOf, type Opt, type Plan } from './data'

export interface Item { id: string; g: number }
export interface CompOut { items: Item[]; opts: string[] } // opts = ids intercambiables del componente
export interface MealOut { name: string; comps: CompOut[] }
export interface DayOut { meals: MealOut[]; ids: string[] } // ids = principales elegidos (para la variedad)

export const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
type V = [number, number, number] // proteína, grasa, hidratos

export const macros = (items: Item[]): V => {
  const t: V = [0, 0, 0]
  for (const { id, g } of items) {
    const f = foodOf(id)
    if (f) for (let k = 0; k < 3; k++) t[k] += (f[k + 1] as number) * g / 100
  }
  return t
}
export const kcal = ([p, f, c]: number[]) => Math.round(4 * p + 9 * f + 4 * c)

const optMacros = (opt: Opt) => macros(opt.map(([id, g]) => ({ id, g })))

// Objetivo de cada comida: macros del día repartidos según el peso de la comida de ejemplo de cada plan
function mealTargets(plan: Plan): V[] {
  const ref = plan.meals.map(m => {
    const t: V = [0, 0, 0]
    m.comps.forEach(c => optMacros(c.opts[0]).forEach((v, k) => (t[k] += v)))
    return t
  })
  const sum = [0, 1, 2].map(k => ref.reduce((a, r) => a + r[k], 0))
  const day = [plan.p, plan.f, plan.c]
  return ref.map(r => [0, 1, 2].map(k => (day[k] * r[k]) / sum[k]) as V)
}

// Ajusta los gramos de los componentes no fijos (descenso por coordenadas): prioriza que el día
// cuadre con el objetivo y, en menor medida, que cada comida se parezca a su reparto.
// Devuelve gramos sin redondear, por componente (no aplanados).
function solveDay(plan: Plan, chosen: Opt[][], targets: V[]): number[][][] {
  const day = [plan.p, plan.f, plan.c]
  const base = chosen.map(m => m.map(optMacros))
  const s = chosen.map(m => m.map(() => 1))
  const w = [1.5, 1, 1]
  const sum = (mi?: number) => {
    const t: V = [0, 0, 0]
    base.forEach((m, i) => (mi === undefined || mi === i) && m.forEach((b, j) => b.forEach((v, k) => (t[k] += v * s[i][j]))))
    return t
  }
  for (let it = 0; it < 80; it++) {
    plan.meals.forEach((meal, mi) => meal.comps.forEach((c, ci) => {
      if (c.fixed) return
      const dt = sum(), mt = sum(mi)
      let num = 0, den = 0
      base[mi][ci].forEach((v, k) => {
        num += w[k] * (1 * (dt[k] - day[k]) + 0.3 * (mt[k] - targets[mi][k])) * v
        den += w[k] * 1.3 * v * v
      })
      if (den > 0) s[mi][ci] = Math.min(1.6, Math.max(0.6, s[mi][ci] - num / den))
    }))
  }
  return chosen.map((m, mi) => m.map((opt, ci) => opt.map(([, g]) => g * s[mi][ci])))
}

const roundG = (x: number) => (x < 25 ? Math.round(x) : Math.round(x / 5) * 5)

function buildDay(plan: Plan, targets: V[], used: Record<string, number>, avoid: Set<string>): DayOut {
  const today = new Set<string>()
  const ids: string[] = []
  const chosen = plan.meals.map(m => m.comps.map(c => {
    if (c.opts.length === 1) return c.opts[0]
    let best = c.opts[0], bestScore = Infinity
    for (const opt of c.opts) {
      const id = opt[0][0]
      const max = foodOf(id)?.[4]
      let score = (used[id] ?? 0) + Math.random() * 0.9
      if (avoid.has(id)) score += 5
      if (today.has(id)) score += 3
      if (max !== undefined && (used[id] ?? 0) >= max) score += 100
      if (score < bestScore) { bestScore = score; best = opt }
    }
    const id = best[0][0]
    today.add(id); ids.push(id); used[id] = (used[id] ?? 0) + 1
    return best
  }))
  const grams = solveDay(plan, chosen, targets)
  const comps = chosen.map((m, mi) => m.map((opt, ci) => ({
    items: opt.map(([id], k): Item => ({ id, g: roundG(grams[mi][ci][k]) })),
    opts: plan.meals[mi].comps[ci].opts.map(o => o[0][0])
  })))
  return { meals: plan.meals.map((m, i) => ({ name: m.name, comps: comps[i] })), ids }
}

export function generateMenu(plan: Plan, days = 6): DayOut[] {
  const targets = mealTargets(plan)
  const used: Record<string, number> = {}
  const out: DayOut[] = []
  for (let d = 0; d < days; d++) out.push(buildDay(plan, targets, used, new Set(out[d - 1]?.ids)))
  return out
}

// Regenera un solo día evitando repetir lo del día anterior y lo que ya tenía
export function regenDay(plan: Plan, menu: DayOut[], i: number): DayOut {
  const used: Record<string, number> = {}
  menu.forEach((d, j) => j !== i && d.ids.forEach(id => (used[id] = (used[id] ?? 0) + 1)))
  return buildDay(plan, mealTargets(plan), used, new Set([...menu[i].ids, ...(menu[i - 1]?.ids ?? [])]))
}

// Sustituye los alimentos de un componente por la siguiente opción, manteniendo sus kcal
export function swapComp(plan: Plan, day: DayOut, mi: number, ci: number) {
  const comp = day.meals[mi]?.comps[ci]
  const base = plan.meals[mi]?.comps[ci]
  if (!comp || !base || base.opts.length < 2) return
  const cur = comp.items[0]?.id
  const i = Math.max(0, base.opts.findIndex(o => o[0][0] === cur))
  const opt = base.opts[(i + 1) % base.opts.length]
  const f = kcal(macros(comp.items)) / (kcal(optMacros(opt)) || 1)
  comp.items = opt.map(([id, g]): Item => ({ id, g: roundG(g * f) }))
  const k = day.ids.indexOf(cur ?? '')
  if (k >= 0) day.ids[k] = opt[0][0]
}