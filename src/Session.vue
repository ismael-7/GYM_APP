<script setup lang="ts">
import { onUnmounted, reactive, ref } from 'vue'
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

const secs = ref(0)
const rest = ref(0)
const paused = ref(false)
const timer = setInterval(() => {
  if (!paused.value) secs.value++
  if (rest.value > 0) rest.value--
}, 1000)
onUnmounted(() => clearInterval(timer))

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
const show = (s?: { weight: number; reps: number } | null) => (s ? `${s.reps}×${s.weight}kg` : '–')
const prev = (i: number, j: number) => show(props.data.hist[exKey(props.day.exercises[i].name)]?.last[j])
const best = (i: number, j: number) => show(props.data.hist[exKey(props.day.exercises[i].name)]?.best[j])

function toggle(i: number, j: number) {
  const row = logs[i][j]
  row.done = !row.done
  if (row.done) rest.value = props.day.exercises[i].rest
}

// Pulsar el número de serie ofrece eliminarla
function removeSet(i: number, j: number) {
  const n = logs[i].length
  if (n <= 1) return
  if (confirm(`¿Eliminar la serie ${j + 1} de ${props.day.exercises[i].name}?`)) logs[i].splice(j, 1)
}

function finish() {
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
</script>

<template>
  <div class="session">
    <header class="top">
      <button class="round" @click="emit('cancel')">←</button>
      <h1>{{ fmt(secs) }}</h1>
      <button class="round" @click="paused = !paused">{{ paused ? '▶' : 'II' }}</button>
    </header>
    <div v-if="rest" class="rest">Descanso {{ fmt(rest) }}</div>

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
      <button class="cancel" @click="emit('cancel')">Cancelar</button>
      <button class="primary" @click="finish">Finalizar</button>
    </footer>
  </div>
</template>
