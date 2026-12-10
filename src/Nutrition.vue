<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { foods, plans } from './diet/data'
import { DAYS, generateMenu, kcal, macros, regenDay, type DayOut, type Item } from './diet/generate'

const KEY = 'gym-app-diet-v1'
type Saved = Record<string, { plan: number; days: DayOut[] }>
let initial: Saved = {}
try { initial = JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { /* sin datos guardados */ }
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

const entry = computed(() => store.value[key.value])
const sel = ref(1)
watch(entry, e => { if (e) sel.value = e.plan }, { immediate: true })
const planKcal = (i: number) => kcal([plans[i].p, plans[i].f, plans[i].c])

function generate() {
  store.value[key.value] = { plan: sel.value, days: generateMenu(plans[sel.value - 1]) }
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

const items = (d: DayOut) => d.meals.flatMap(m => m.items)
const dayMacros = (d: DayOut) => macros(items(d))
// Aviso si el día se desvía más de un 5 % de las kcal del plan
const off = (d: DayOut) => {
  const target = planKcal((entry.value?.plan ?? sel.value) - 1)
  return Math.abs(kcal(dayMacros(d)) - target) > 0.05 * target
}
const mealText = (list: Item[]) => {
  const m = macros(list)
  return `${kcal(m)} kcal · P ${Math.round(m[0])} · G ${Math.round(m[1])} · H ${Math.round(m[2])}`
}
const label = (it: Item) =>
  it.id === 'huevo' ? `${it.g} g huevos (≈ ${Math.max(1, Math.round(it.g / 55))})` : `${it.g} g ${foods[it.id][0]}`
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

    <article v-for="(d, di) in entry?.days" :key="di" class="dcard">
      <div class="dhead">
        <h2>{{ DAYS[di] }}</h2>
        <button class="mini" title="Regenerar este día" @click="regen(di)">↻</button>
      </div>
      <p class="dtot" :class="{ warn: off(d) }">
        {{ mealText(items(d)) }}
      </p>
      <div v-for="m in d.meals" :key="m.name" class="meal">
        <b>{{ m.name }}</b>
        <small>{{ mealText(m.items) }}</small>
        <ul><li v-for="it in m.items" :key="it.id">{{ label(it) }}</li></ul>
      </div>
    </article>
    <p v-if="entry" class="meta">Domingo libre. Cantidades en crudo (carnes, pescados, arroz y pasta en seco) salvo patata y boniato (cocidos).</p>
  </main>
</template>
