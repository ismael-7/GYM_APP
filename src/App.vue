<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Session from './Session.vue'
import { applyProgram, checkExercises, parseImport, type Program } from './importer'
import { load, migrate, save } from './storage'
import type { Day } from './types'

const data = ref(load())
const weekIdx = ref(0)
const active = ref<Day | null>(null)
const week = computed(() => data.value.weeks[weekIdx.value])

watch(data, d => save(d), { deep: true })

function finish() {
  if (active.value) data.value.done[active.value.id] = true
  active.value = null
}

async function backup() {
  await navigator.clipboard.writeText(JSON.stringify(data.value))
  alert('Copia de seguridad en el portapapeles. Pégala en una nota para guardarla.')
}

const fileInput = ref<HTMLInputElement | null>(null)
const pending = ref<{ program: Program; report: ReturnType<typeof checkExercises> } | null>(null)

function handleText(text: string) {
  const res = parseImport(text)
  if (res.kind === 'error') return alert(res.message)
  if (res.kind === 'backup') {
    if (confirm('Es una copia de seguridad completa: reemplaza el programa y el historial actuales. ¿Continuar?')) data.value = migrate(res.data)
    return
  }
  pending.value = { program: res.program, report: checkExercises(data.value, res.program) }
}

async function onFile(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) handleText(await file.text())
}

function pasteText() {
  const text = prompt('Pega aquí la rutina (JSON)')
  if (text) handleText(text)
}

function applyImport() {
  if (!pending.value) return
  data.value = applyProgram(data.value, pending.value.program)
  weekIdx.value = 0
  pending.value = null
}

const label = { hist: 'Con historial', file: 'Historial del archivo', new: 'Nuevo' }
</script>

<template>
  <Session v-if="active" :day="active" :data="data" @cancel="active = null" @finish="finish" />
  <main v-else>
    <header class="top">
      <button class="round" :disabled="weekIdx === 0" @click="weekIdx--">‹</button>
      <h1>{{ week.name }}</h1>
      <button class="round" :disabled="weekIdx === data.weeks.length - 1" @click="weekIdx++">›</button>
    </header>
    <article v-for="d in week.days" :key="d.id" class="card">
      <div>
        <span class="tag">Fuerza</span>
        <span v-if="data.done[d.id]" class="tag done">✓ Hecho</span>
      </div>
      <button class="round" @click="active = d">{{ data.done[d.id] ? '↻' : '▶' }}</button>
      <h2>{{ d.name }}</h2>
    </article>
    <footer class="links">
      <button @click="fileInput?.click()">Importar rutina (archivo)</button>
      <button @click="pasteText">Pegar rutina</button>
      <button @click="backup">Copia de seguridad</button>
    </footer>
    <input ref="fileInput" type="file" accept=".json,application/json,text/plain" hidden @change="onFile" />
  </main>
  <div v-if="pending" class="modal">
    <div class="sheet">
      <h2>Importar rutina</h2>
      <p class="meta">
        Se reemplaza el programa actual ({{ pending.program.weeks ?? data.weeks.length }} semanas) y los días vuelven a "sin hacer".
        El historial se conserva.
      </p>
      <section v-for="d in pending.report" :key="d.day">
        <h3>{{ d.day }}</h3>
        <div v-for="it in d.items" :key="it.name" class="imp-row">
          <span>{{ it.name }}</span>
          <span class="chip" :class="it.status">{{ label[it.status] }}</span>
          <small v-if="it.similar">¿Parecido a «{{ it.similar }}»? Si es el mismo, usa ese nombre en el JSON.</small>
        </div>
      </section>
      <div class="sheet-actions">
        <button class="cancel" @click="pending = null">Cancelar</button>
        <button class="primary" @click="applyImport">Aplicar</button>
      </div>
    </div>
  </div>
</template>
