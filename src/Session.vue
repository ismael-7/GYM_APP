<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { exKey } from './storage'
import type { AppData, Day } from './types'

const props = defineProps<{ day: Day; data: AppData }>()
const emit = defineEmits<{ finish: []; cancel: [] }>()

interface Row { weight: string; reps: string; done: boolean }
const blank = (): Row => ({ weight: '', reps: '', done: false })

// Filas iniciales: las series del plan, o las de la última vez si fueron más
const logs = reactive(
  props.day.exercises.map(e => {
    const n = Math.max(e.sets, props.data.hist[exKey(e.name)]?.last.length ?? 0)
    return Array.from({ length: n }, blank)
  })
)

// Borrador de sesión: si la app se cierra a mitad de entreno, al reabrir se recupera
const DKEY = 'gym-app-session-v1'
const sig = props.day.exercises.map(e => e.name).join('|')

// Reloj con Date.now (tiempo real): no se desvía aunque el sistema ralentice los intervalos
const start = ref(Date.now())
const pausedAt = ref(0)
const restHold = ref(0)
const now = ref(Date.now())
const restEnd = ref(0)

try {
  const saved = JSON.parse(localStorage.getItem(DKEY) ?? 'null') as
    { dayId: string; sig: string; start: number; rows: Row[][] } | null
  if (saved?.dayId === props.day.id && saved?.sig === sig) {
    start.value = Number(saved.start) || Date.now()
    saved.rows?.forEach((arr, i) => {
      if (!logs[i] || !arr?.length) return
      logs[i].splice(0, logs[i].length, ...arr.map(r => ({ weight: String(r?.weight ?? ''), reps: String(r?.reps ?? ''), done: !!r?.done })))
    })
  }
} catch { /* sin borrador válido */ }

watch(logs, () =>
  localStorage.setItem(DKEY, JSON.stringify({
    dayId: props.day.id,
    sig,
    start: start.value,
    rows: logs.map(a => a.map(r => ({ weight: r.weight, reps: r.reps, done: r.done })))
  })),
{ deep: true })

const timer = setInterval(() => (now.value = Date.now()), 500)
onUnmounted(() => clearInterval(timer))

const secs = computed(() => Math.floor(((pausedAt.value || now.value) - start.value) / 1000))
const restLeft = computed(() => Math.max(0, Math.ceil((restEnd.value - now.value) / 1000)))
const paused = computed({
  get: () => !!pausedAt.value,
  set: (v: boolean) => {
    if (v && !pausedAt.value) { pausedAt.value = Date.now(); restHold.value = restLeft.value }
    else if (!v && pausedAt.value) {
      start.value += Date.now() - pausedAt.value
      pausedAt.value = 0
      if (restHold.value) restEnd.value = Date.now() + restHold.value * 1000
    }
  }
})

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const show = (s?: { weight: number; reps: number } | null) => (s ? `${s.reps}×${s.weight}kg` : '–')
const prev = (i: number, j: number) => show(props.data.hist[exKey(props.day.exercises[i].name)]?.last[j])
const best = (i: number, j: number) => show(props.data.hist[exKey(props.day.exercises[i].name)]?.best[j])

function toggle(i: number, j: number) {
  const row = logs[i][j]
  row.done = !row.done
  if (row.done) restEnd.value = Date.now() + props.day.exercises[i].rest * 1000
}

// Pulsar el número de serie ofrece eliminarla
function removeSet(i: number, j: number) {
  const n = logs[i].length
  if (n <= 1) return
  if (confirm(`¿Eliminar la serie ${j + 1} de ${props.day.exercises[i].name}?`)) logs[i].splice(j, 1)
}

function clearDraft() { localStorage.removeItem(DKEY) }

function finish() {
  clearDraft()
  props.day.exercises.forEach((e, i) => {
    const h = (props.data.hist[exKey(e.name)] ??= { last: [], best: [] })
    logs[i].forEach((row, j) => {
      if (!row.done) return
      const s = { weight: Number(row.weight.replace(',', '.')) || 0, reps: Number(row.reps) || 0 }
      h.last[j] = s
      const b = h.best[j]
      // Mejor = más peso; a igual peso, más repeticiones
      if (!b || s.weight > b.weight || (s.weight === b.weight && s.reps > b.reps)) h.best[j] = s
    })
  })
  emit('finish')
}

function cancel() {
  if (logs.some(a => a.some(r => r.done)) && !confirm('Hay series marcadas. ¿Salir sin guardar?')) return
  clearDraft()
  emit('cancel')
}
</script>

<template>
  <div class="session">
    <header class="top">
      <button class="round" @click="cancel">←</button>
      <h1>{{ fmt(secs) }}</h1>
      <button class="round" @click="paused = !paused">{{ paused ? '▶' : 'II' }}</button>
    </header>
    <div v-if="restLeft" class="rest">Descanso {{ fmt(restLeft) }}</div>

    <section v-for="(e, i) in day.exercises" :key="e.name" class="ex">
      <h2>{{ e.name }}</h2>
      <p class="meta">Objetivo {{ e.reps }} reps, descanso {{ fmt(e.rest) }}</p>
      <div class="row head"><span>Serie</span><span>Previo</span><span>Mejor</span><span>Kg</span><span>Reps</span><span></span></div>
      <div v-for="(r, j) in logs[i]" :key="j" class="row" :class="{ ok: r.done }">
        <button class="n" :disabled="logs[i].length <= 1" :title="logs[i].length > 1 ? 'Pulsa para eliminar esta serie' : undefined" @click="removeSet(i, j)">{{ j + 1 }}</button>
        <span class="s">{{ prev(i, j) }}</span>
        <span class="s">{{ best(i, j) }}</span>
        <input v-model="r.weight" inputmode="decimal" />
        <input v-model="r.reps" inputmode="numeric" />
        <button class="chk" @click="toggle(i, j)">{{ r.done ? '✓' : '' }}</button>
      </div>
      <button class="add" @click="logs[i].push(blank())">+ Añadir serie</button>
    </section>

    <footer class="foot">
      <button class="cancel" @click="cancel">Cancelar</button>
      <button class="primary" @click="finish">Finalizar</button>
    </footer>
  </div>
</template>