<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Nutrition from './Nutrition.vue'
import Session from './Session.vue'
import { applyDays, applyProgram, applyWeek, checkExercises, matchDays, parseImport, type Program } from './importer'
import { load, loadWeek, migrate, save, saveWeek } from './storage'
import type { Day } from './types'

const data = ref(load())
const weekIdx = ref(loadWeek(data.value.weeks.length))
const active = ref<Day | null>(null)
const tab = ref<'entreno' | 'nutricion'>('entreno')
const week = computed(() => data.value.weeks[weekIdx.value])

watch(data, d => save(d), { deep: true })
watch(weekIdx, i => saveWeek(i))

// Primera semana con días pendientes (la "semana en curso"); si están todas hechas, la última
const currentWeekIdx = computed(() => {
  const i = data.value.weeks.findIndex(w => w.days.length && w.days.some(d => !data.value.done[d.id]))
  return i === -1 ? data.value.weeks.length - 1 : i
})

function finish() {
  if (!active.value) return
  data.value.done[active.value.id] = true
  // Si con este día se completa la semana, se salta a la siguiente
  const w = week.value
  if (w.days.length && w.days.every(d => data.value.done[d.id]) && weekIdx.value < data.value.weeks.length - 1) {
    weekIdx.value++
    alert(`Semana completada: ${w.name}. Pasas a ${data.value.weeks[weekIdx.value].name}.`)
  }
  active.value = null
}

async function backup() {
  await navigator.clipboard.writeText(JSON.stringify(data.value))
  alert('Copia de seguridad en el portapapeles. Pégala en una nota para guardarla.')
}

const fileInput = ref<HTMLInputElement | null>(null)
const pending = ref<{
  program: Program
  report: ReturnType<typeof checkExercises>
  matches: boolean[]
} | null>(null)
const pasteOpen = ref(false)
const pasteArea = ref<HTMLTextAreaElement | null>(null)

function handleText(text: string) {
  const res = parseImport(text)
  if (res.kind === 'error') return alert(res.message)
  if (res.kind === 'backup') {
    if (confirm('Es una copia de seguridad completa: reemplaza el programa y el historial actuales. ¿Continuar?')) data.value = migrate(res.data)
    return
  }
  pending.value = { program: res.program, report: checkExercises(data.value, res.program), matches: matchDays(data.value, res.program) }
}

async function onFile(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) handleText(await file.text())
}

function pasteText() {
  pasteOpen.value = true
  // Al abrir, intenta leer el portapapeles y pega directamente
  navigator.clipboard?.readText()
    .then(t => { if (t && !pasteArea.value?.value) pasteArea.value!.value = t })
    .catch(() => { /* sin permiso: se pega a mano */ })
}

function pasteOk() {
  const text = pasteArea.value?.value.trim()
  pasteOpen.value = false
  if (pasteArea.value) pasteArea.value.value = ''
  if (text) handleText(text)
}

function applyImport(mode: 'week' | 'days' | 'full') {
  const p = pending.value?.program
  if (!p) return
  if (mode === 'week') {
    const next = applyWeek(data.value, p, weekIdx.value)
    if (!next) return
    data.value = next
  } else if (mode === 'days') {
    const next = applyDays(data.value, p)
    if (!next) return // sin coincidencias: no debería poder pasar (el botón no se muestra)
    data.value = next
  } else {
    data.value = applyProgram(data.value, p)
    weekIdx.value = 0
  }
  pending.value = null
}

const label = { hist: 'Con historial', file: 'Historial del archivo', new: 'Nuevo' }

// Días del archivo que coinciden con días existentes
const nMatch = computed(() => pending.value?.matches.filter(Boolean).length ?? 0)
const singleMatchName = computed(() => {
  const p = pending.value
  if (!p || nMatch.value !== 1) return null
  return p.program.days[p.matches.indexOf(true)]?.name ?? null
})
const nWeeks = computed(() => {
  const p = pending.value?.program
  return p?.schedule?.length ?? p?.weeks ?? data.value.weeks.length
})
</script>

<template>
  <Session v-if="active" :day="active" :data="data" @cancel="active = null" @finish="finish" />
  <Nutrition v-else-if="tab === 'nutricion'" />
  <main v-else>
    <header class="top">
      <button class="round" :disabled="weekIdx === 0" @click="weekIdx--">‹</button>
      <h1>{{ week.name }}</h1>
      <button class="round" :disabled="weekIdx === data.weeks.length - 1" @click="weekIdx++">›</button>
    </header>
    <button v-if="weekIdx !== currentWeekIdx" class="jump" @click="weekIdx = currentWeekIdx">
      ↓ Ir a la semana en curso: {{ data.weeks[currentWeekIdx].name }}
    </button>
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
  <nav v-if="!active" class="tabs">
    <button :class="{ on: tab === 'entreno' }" @click="tab = 'entreno'">Entreno</button>
    <button :class="{ on: tab === 'nutricion' }" @click="tab = 'nutricion'">Nutrición</button>
  </nav>
  <div v-if="pasteOpen" class="modal">
    <div class="sheet">
      <h2>Pegar rutina</h2>
      <p class="meta">Pega aquí el JSON de la rutina (formato en <i>RUTINA_FORMATO.md</i>).</p>
      <textarea
        ref="pasteArea"
        class="paste"
        rows="10"
        placeholder='{"days": [ ... ]}'
        @keydown.meta.enter="pasteOk"
        @keydown.ctrl.enter="pasteOk"
      ></textarea>
      <div class="sheet-actions">
        <button class="cancel" @click="pasteOpen = false">Cancelar</button>
        <button class="primary" @click="pasteOk">Continuar</button>
      </div>
    </div>
  </div>
  <div v-if="pending" class="modal">
    <div class="sheet">
      <h2>Importar rutina</h2>
      <p class="meta">
        El historial se conserva. Elige cómo aplicarla:
        <b>Solo la {{ week.name }}</b> reemplaza únicamente esa semana;
        <b>Reemplazar solo los días coincidentes</b> mantiene el resto del programa;
        <b>Aplicar programa completo</b> sustituye las {{ nWeeks }} semanas (las semanas ya completadas conservan sus marcas ✓).
      </p>
      <section v-for="(d, di) in pending.report" :key="d.day">
        <h3>
          {{ d.day }}
          <span v-if="pending.matches[di]" class="chip hist">día existente</span>
          <span v-else class="chip">día nuevo</span>
        </h3>
        <div v-for="it in d.items" :key="it.name" class="imp-row">
          <span>{{ it.name }}</span>
          <span class="chip" :class="it.status">{{ label[it.status] }}</span>
          <small v-if="it.similar">¿Parecido a «{{ it.similar }}»? Si es el mismo, usa ese nombre en el JSON.</small>
        </div>
      </section>
      <div class="sheet-actions">
        <button class="cancel" @click="pending = null">Cancelar</button>
        <button class="secondary" @click="applyImport('week')">Solo la {{ week.name }}</button>
        <button
          v-if="nMatch"
          class="secondary"
          @click="applyImport('days')"
        >{{ singleMatchName ? `Reemplazar solo «${singleMatchName}»` : `Reemplazar solo ${nMatch} días` }}</button>
        <button class="primary" @click="applyImport('full')">Programa completo</button>
      </div>
    </div>
  </div>
</template>
