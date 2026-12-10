<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { addDishDef, foodOf, plans } from './diet/data'
import { DAYS, generateMenu, kcal, macros, regenDay, swapComp, type DayOut } from './diet/generate'

interface Extra { name: string; kcal: number; p: number; f: number; c: number }
interface Dish { id: string; name: string; g: number; kcal: number; p: number; f: number; c: number; meal: 0 | 1 | 2 }
interface WeekEntry { plan: number; days: DayOut[]; extras: Record<number, Extra[]> }
interface Saved { weeks: Record<string, WeekEntry>; dishes: Dish[] }

const KEY = 'gym-app-diet-v1'

// Convierte el formato antiguo (comidas aplanadas) al nuevo (con componentes)
const toNewDay = (d: any): DayOut => ({
  ids: Array.isArray(d?.ids) ? d.ids : [],
  meals: (Array.isArray(d?.meals) ? d.meals : []).map((m: any) => ({
    name: String(m?.name ?? ''),
    comps: Array.isArray(m?.comps) && m.comps.length ? m.comps : [{ items: Array.isArray(m?.items) ? m.items : [], opts: [] }]
  }))
})

let initial: Saved = { weeks: {}, dishes: [] }
try {
  const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}')
  if (raw?.weeks) initial = { weeks: raw.weeks, dishes: Array.isArray(raw.dishes) ? raw.dishes : [] }
  else for (const [k, v] of Object.entries(raw)) {
    const e = v as { plan: number; days: any[] }
    initial.weeks[k] = { plan: e.plan, days: (e.days ?? []).map(toNewDay), extras: {} }
  }
} catch { /* sin datos guardados */ }

// Registra los platos propios y los deja disponibles para generar
for (const d of initial.dishes) {
  addDishDef(d.id, d.name, d.g, d.kcal, d.p, d.f, d.c)
  if (d.meal) for (const pl of plans) {
    const c = pl.meals[d.meal]?.comps[0]
    if (c && !c.opts.some(o => o[0][0] === d.id)) c.opts.push([[d.id, d.g]])
  }
}

const store = ref<Saved>(initial)
watch(store, v => localStorage.setItem(KEY, JSON.stringify(v)), { deep: true })

// Semanas de calendario (lunes a sábado; el domingo queda libre)
const offset = ref(0)
const monday = computed(() => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset.value * 7)
  return d
})
const pad = (n: number) => String(n).padStart(2, '0')
const key = computed(() => `${monday.value.getFullYear()}-${pad(monday.value.getMonth() + 1)}-${pad(monday.value.getDate())}`)
const fmt = (d: Date) => d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
const range = computed(() => {
  const end = new Date(monday.value)
  end.setDate(end.getDate() + 5)
  return `${fmt(monday.value)} – ${fmt(end)}`
})

const entry = computed(() => store.value.weeks[key.value])
const sel = ref(1)
watch(entry, e => { if (e) sel.value = e.plan }, { immediate: true })
const planKcal = (i: number) => kcal([plans[i].p, plans[i].f, plans[i].c])

function generate() {
  const old = entry.value
  store.value.weeks[key.value] = { plan: sel.value, days: generateMenu(plans[sel.value - 1]), extras: old?.extras ?? {} }
}
function pick(n: number) {
  if (n === sel.value) return
  if (entry.value && !confirm(`Cambiar a la ${plans[n - 1].name} regenera el menú de esta semana. ¿Seguir?`)) return
  sel.value = n
  if (entry.value) generate()
}
function regen(i: number) {
  const e = entry.value
  if (e) e.days[i] = regenDay(plans[e.plan - 1], e.days, i)
}

const flat = (d: DayOut) => d.meals.flatMap(m => m.comps.flatMap(c => c.items))
const name = (id: string) => foodOf(id)?.[0] ?? 'Alimento'
const info = (t: number[]) => `${kcal(t)} kcal · P ${Math.round(t[0])} · G ${Math.round(t[1])} · H ${Math.round(t[2])}`
const mealInfo = (m: DayOut['meals'][number]) => info(macros(m.comps.flatMap(c => c.items)))
const extrasOf = (di: number): Extra[] => entry.value?.extras[di] ?? []

const dayMacros = (di: number) => {
  const d = entry.value!.days[di]
  const t = macros(flat(d))
  for (const e of extrasOf(di)) { t[0] += e.p; t[1] += e.f; t[2] += e.c }
  return t
}
// Aviso si el día se desvía más de un 5 % de las kcal del plan
const off = (di: number) => {
  const target = planKcal((entry.value?.plan ?? sel.value) - 1)
  return Math.abs(kcal(dayMacros(di)) - target) > 0.05 * target
}

// ---- Modales: extra, sustituir con plato propio, nuevo plato, resumen ----
const modal = ref<'' | 'extra' | 'sub' | 'dish' | 'summary'>('')
const extraDay = ref(0)
const subAt = ref<{ di: number; mi: number } | null>(null)

// Extras rápidos (kcal y macros orientativos, editables antes de añadir)
const PRESETS: Extra[] = [
  { name: 'Pipas (bolsa 50 g)', kcal: 290, p: 11, f: 24, c: 5 },
  { name: 'Chocolate (25 g)', kcal: 140, p: 2, f: 8, c: 14 },
  { name: 'Cerveza (330 ml)', kcal: 140, p: 0.5, f: 0, c: 11 },
  { name: 'Pizza (porción)', kcal: 280, p: 12, f: 10, c: 32 },
  { name: 'Helado (bola)', kcal: 210, p: 4, f: 11, c: 24 },
  { name: 'Frutos secos (30 g)', kcal: 180, p: 6, f: 16, c: 4 }
]
const ef = ref<Extra>({ name: '', kcal: 0, p: 0, f: 0, c: 0 })
function addExtra(e: Extra) {
  const list = (entry.value!.extras[extraDay.value] ??= [])
  list.push({ ...e })
  modal.value = ''
  ef.value = { name: '', kcal: 0, p: 0, f: 0, c: 0 }
}

const df = ref<Dish>({ id: '', name: '', g: 100, kcal: 0, p: 0, f: 0, c: 0, meal: 0 })
function saveDish() {
  const d = df.value
  if (!d.name.trim() || d.kcal <= 0) return alert('El plato necesita nombre y kcal.')
  d.id = 'u' + Date.now().toString(36)
  d.name = d.name.trim()
  store.value.dishes.push({ ...d })
  addDishDef(d.id, d.name, d.g, d.kcal, d.p, d.f, d.c)
  if (d.meal) for (const pl of plans) {
    const c = pl.meals[d.meal]?.comps[0]
    if (c && !c.opts.some(o => o[0][0] === d.id)) c.opts.push([[d.id, d.g]])
  }
  modal.value = ''
  df.value = { id: '', name: '', g: 100, kcal: 0, p: 0, f: 0, c: 0, meal: 0 }
}
function delDish(id: string) {
  if (!confirm('¿Borrar este plato propio? Los días ya generados con él lo seguirán mostrando.')) return
  store.value.dishes = store.value.dishes.filter(d => d.id !== id)
}
function subWith(d: Dish) {
  const { di, mi } = subAt.value!
  entry.value!.days[di].meals[mi].comps = [{ items: [{ id: d.id, g: d.g }], opts: [] }]
  modal.value = ''
}

// ---- Resumen semanal ----
const summary = computed(() => {
  const e = entry.value
  if (!e) return null
  const target = planKcal(e.plan - 1)
  const rows = e.days.map((_, di) => {
    const k = kcal(dayMacros(di))
    return { day: DAYS[di], k, diff: k - target, steps: k > target ? Math.round((k - target) / STEPS_KCAL) : 0 }
  })
  const total = rows.reduce((a, r) => a + r.diff, 0)
  return { target, rows, total, steps: total > 0 ? Math.round(total / STEPS_KCAL) : 0 }
})
async function copySummary() {
  const s = summary.value
  if (!s) return
  const head = `${range.value} · ${plans[(entry.value?.plan ?? 1) - 1].name} (≈${s.target} kcal/día)`
  const lines = s.rows.map(r => `${r.day}: ${r.k} kcal (${r.diff >= 0 ? '+' : ''}${r.diff}${r.steps ? ` ≈ ${r.steps} pasos` : ''})`)
  const tail = `Total semana: ${s.total >= 0 ? '+' : ''}${s.total} kcal${s.steps ? ` ≈ ${s.steps} pasos para compensar` : ''}`
  await navigator.clipboard.writeText([head, ...lines, tail].join('\n'))
  alert('Resumen copiado al portapapeles.')
}

const STEPS_KCAL = 0.04
</script>

<template>
  <main class="nutri">
    <header class="top">
      <button class="round" @click="offset--">‹</button>
      <h1>{{ range }}</h1>
      <button class="round" @click="offset++">›</button>
    </header>
    <div class="seg">
      <button v-for="(p, i) in plans" :key="i" :class="{ on: sel === i + 1 }" @click="pick(i + 1)">
        {{ p.name }}
        <small>≈{{ planKcal(i) }} kcal · {{ p.meals.length }} comidas</small>
      </button>
    </div>
    <p class="meta">Objetivo diario: P {{ plans[sel - 1].p }} · G {{ plans[sel - 1].f }} · H {{ plans[sel - 1].c }} g</p>
    <button class="generate" @click="generate">{{ entry ? 'Regenerar la semana' : 'Generar menú de 6 días' }}</button>
    <button v-if="entry" class="generate alt" @click="modal = 'summary'">Resumen de la semana</button>
    <button class="generate alt" @click="modal = 'dish'">🥘 Plato propio / sugerencia</button>

    <article v-for="(d, di) in entry?.days" :key="di" class="dcard">
      <div class="dhead">
        <h2>{{ DAYS[di] }}</h2>
        <button class="mini" title="Regenerar este día" @click="regen(di)">↻</button>
      </div>
      <p class="dtot" :class="{ warn: off(di) }">{{ info(dayMacros(di)) }}</p>

      <div v-for="(m, mi) in d.meals" :key="m.name" class="meal">
        <div class="mhead">
          <b>{{ m.name }}</b>
          <span class="mside">
            <small>{{ mealInfo(m) }}</small>
            <button v-if="store.dishes.length" class="icon" title="Sustituir con plato propio" @click="subAt = { di, mi }; modal = 'sub'">🥘</button>
          </span>
        </div>
        <div v-for="(c, ci) in m.comps" :key="ci" class="comp">
          <template v-for="(it, ii) in c.items" :key="ii">
            <input v-model.number="it.g" class="gedit" inputmode="numeric" />
            <span class="iname">{{ name(it.id) }}</span>
            <button class="icon" title="Quitar" @click="c.items.splice(ii, 1)">✕</button>
          </template>
          <button v-if="c.opts.length > 1" class="icon swap" title="Cambiar por otra opción" @click="swapComp(plans[(entry?.plan ?? 1) - 1], d, mi, ci)">⇄ cambiar</button>
        </div>
      </div>

      <div class="extras">
        <div v-for="(e, ei) in extrasOf(di)" :key="ei" class="exrow">
          <span>{{ e.name }}</span>
          <span class="mside">
            <small>+{{ e.kcal }} kcal</small>
            <button class="icon" @click="extrasOf(di).splice(ei, 1)">✕</button>
          </span>
        </div>
        <button class="add" @click="extraDay = di; modal = 'extra'">+ Extra</button>
      </div>
    </article>
    <p v-if="entry" class="meta">Domingo libre. Cantidades en crudo (carnes, pescados, arroz y pasta en seco) salvo patata y boniato (cocidos).</p>

    <div v-if="modal" class="modal">
      <div class="sheet">
        <template v-if="modal === 'extra'">
          <h2>Extra de {{ DAYS[extraDay] }}</h2>
          <p class="meta">Se suma al total del día y cuenta para el resumen semanal.</p>
          <div class="presets">
            <button v-for="p in PRESETS" :key="p.name" @click="addExtra(p)">{{ p.name }} · {{ p.kcal }} kcal</button>
          </div>
          <div class="field"><label>Nombre</label><input v-model="ef.name" /></div>
          <div class="frow">
            <div class="field"><label>kcal</label><input v-model.number="ef.kcal" inputmode="numeric" /></div>
            <div class="field"><label>Prot (g)</label><input v-model.number="ef.p" inputmode="decimal" /></div>
            <div class="field"><label>Grasa (g)</label><input v-model.number="ef.f" inputmode="decimal" /></div>
            <div class="field"><label>Hidr (g)</label><input v-model.number="ef.c" inputmode="decimal" /></div>
          </div>
          <div class="sheet-actions">
            <button class="cancel" @click="modal = ''">Cancelar</button>
            <button class="primary" :disabled="!ef.name || !ef.kcal" @click="addExtra(ef)">Añadir</button>
          </div>
        </template>

        <template v-else-if="modal === 'sub'">
          <h2>Sustituir {{ entry?.days[subAt!.di].meals[subAt!.mi].name }}</h2>
          <p class="meta">El plato sustituye a toda la comida de ese día.</p>
          <button v-for="d in store.dishes" :key="d.id" class="dishrow" @click="subWith(d)">
            <span>{{ d.name }}</span><small>{{ d.kcal }} kcal · {{ d.g }} g</small>
          </button>
          <div class="sheet-actions"><button class="cancel" @click="modal = ''">Cancelar</button></div>
        </template>

        <template v-else-if="modal === 'dish'">
          <h2>Plato propio</h2>
          <p class="meta">Macros de la porción que vas a comer. Se guarda para reutilizarlo.</p>
          <div class="field"><label>Nombre</label><input v-model="df.name" placeholder="Ej: Poke bowl" /></div>
          <div class="frow">
            <div class="field"><label>Porción (g)</label><input v-model.number="df.g" inputmode="numeric" /></div>
            <div class="field"><label>kcal</label><input v-model.number="df.kcal" inputmode="numeric" /></div>
            <div class="field"><label>Prot (g)</label><input v-model.number="df.p" inputmode="decimal" /></div>
            <div class="field"><label>Grasa (g)</label><input v-model.number="df.f" inputmode="decimal" /></div>
            <div class="field"><label>Hidr (g)</label><input v-model.number="df.c" inputmode="decimal" /></div>
          </div>
          <div class="field">
            <label>Usarlo al generar la dieta</label>
            <select v-model.number="df.meal">
              <option :value="0">Solo como sustitución manual</option>
              <option :value="1">En la Comida de próximas semanas</option>
              <option :value="2">En la Cena de próximas semanas</option>
            </select>
          </div>
          <div v-if="store.dishes.length" class="dishlist">
            <div v-for="d in store.dishes" :key="d.id" class="exrow">
              <span>{{ d.name }} <small>{{ d.kcal }} kcal</small></span>
              <button class="icon" @click="delDish(d.id)">✕</button>
            </div>
          </div>
          <div class="sheet-actions">
            <button class="cancel" @click="modal = ''">Cancelar</button>
            <button class="primary" @click="saveDish">Guardar plato</button>
          </div>
        </template>

        <template v-else-if="modal === 'summary' && summary">
          <h2>Resumen de la semana</h2>
          <p class="meta">Objetivo ≈{{ summary.target }} kcal/día. Pasos estimados: ~25 pasos por kcal de exceso.</p>
          <div v-for="r in summary.rows" :key="r.day" class="sumrow">
            <span>{{ r.day }}</span>
            <span :class="{ warn: r.diff > 0.05 * summary.target }">{{ r.k }} kcal ({{ r.diff >= 0 ? '+' : '' }}{{ r.diff }}{{ r.steps ? ` · ≈${r.steps} pasos` : '' }})</span>
          </div>
          <p class="dtot">Total: {{ summary.total >= 0 ? '+' : '' }}{{ summary.total }} kcal{{ summary.steps ? ` ≈ ${summary.steps} pasos para compensar` : ' (dentro del objetivo)' }}</p>
          <div class="sheet-actions">
            <button class="cancel" @click="modal = ''">Cerrar</button>
            <button class="primary" @click="copySummary">Copiar</button>
          </div>
        </template>
      </div>
    </div>
  </main>
</template>