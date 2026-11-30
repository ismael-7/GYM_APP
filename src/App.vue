<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import Session from './Session.vue'
import { load, save } from './storage'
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

function restore() {
  const text = prompt('Pega aquí la copia de seguridad')
  if (!text) return
  try { data.value = JSON.parse(text) } catch { alert('El texto no es una copia válida.') }
}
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
      <button @click="backup">Copiar copia de seguridad</button>
      <button @click="restore">Restaurar</button>
    </footer>
  </main>
</template>
