# Cambios en la app (sesión de mantenimiento)

Fecha: 09/12/2026. Todo compila (`npm run build` OK). No se tocaron `types.ts`, `seed.ts`, `key.ts` ni la lógica de guardado de historial de `Session.vue`.

## 1. Borrar una serie en la sesión (`src/Session.vue`, `src/style.css`)

- El **número de serie** (columna "Serie") ahora es un **botón**, no un `<span>`.
- Al pulsarlo se pide confirmación (`confirm`) "¿Eliminar la serie X de {ejercicio}?" y, si se acepta, se elimina la fila con `logs[i].splice(j, 1)`. El array `logs` se renumera solo (Vue reactiva).
- Si el ejercicio tiene **una sola serie**, el botón sale deshabilitado (no se puede dejar un ejercicio sin series).
- Añadido `title="Pulsa para eliminar esta serie"` cuando hay más de una serie.
- Nueva función `removeSet(i, j)` junto a `toggle`.
- CSS: `.n` ahora tiene `padding: 0`.

Nota: la eliminación afecta solo a la sesión actual (igual que "+ Añadir serie", que ya persistía de facto porque el historial guarda tantas series como se registraron la última vez).

## 2. Importar reemplazando solo algunos días (`src/importer.ts`, `src/App.vue`)

Antes, importar una rutina **siempre** reemplazaba el programa completo. Ahora el modal de importación ofrece varias acciones (ver sección 6 para la lista final de tres).

### "Reemplazar solo los días coincidentes"
- Solo aparece si algún `days[].name` del JSON **coincide por nombre** con un día existente (coincidencia sin mayúsculas ni espacios extra, vía `dayKey`).
- Sustituye únicamente esos días, **en todas las semanas**, conservando el resto del programa, el número de semanas y las marcas "✓ Hecho" de los demás días. El día reemplazado vuelve a "sin hacer".
- Caso de uso típico: JSON con un solo día para cambiar ese día sin tocar nada más.

### Detalles de implementación

`src/importer.ts`:
- Nuevas exportaciones: `matchDays(data, p): boolean[]` y `applyDays(data, p): AppData | null` (devuelve `null` si no hay coincidencias).
- Refactor: la siembra de historial desde el campo `best` del archivo se extrajo a `seedHist(hist, p)`, y el mapeo de ejercicio a `toExercise`.

`src/App.vue`:
- `pending` guarda también `matches` (resultado de `matchDays`).
- Computados: `nMatch`, `singleMatchName` (para el texto del botón cuando es un solo día), `nWeeks`.
- En el modal, cada día se etiqueta con un chip **"día existente"** (verde) o **"día nuevo"** (gris).

`src/style.css`:
- `.sheet-actions` con `flex-wrap` y `gap: 10px`; nueva clase `.secondary` (botón verde `--accent` con texto `--base`).

## 3. Días distintos por semana (`src/importer.ts`, `RUTINA_FORMATO.md`)

El JSON acepta **dos formatos**:

### Formato A: plano (los mismos días se repiten en todas las semanas)
```json
{ "weeks": 12, "days": [ ... ] }
```

### Formato B: `weeks` como lista de semanas, cada una con sus propios días
```json
{
  "weeks": [
    { "name": "Semana 1 (3 días)", "days": [ ...3 días... ] },
    { "days": [ ...4 días... ] },
    { "days": [] }
  ]
}
```
- `name` de semana opcional (por defecto "Semana N"); `"days": []` = semana de descanso; el nº de semanas es la longitud de la lista.

### Detalles de implementación
- Nueva interfaz `ProgWeek { name?: string; days: ProgDay[] }` y `Program.schedule?: ProgWeek[]`.
- `parseImport` detecta si `raw.weeks` es un array de semanas (formato B) o si hay `raw.days` (formato A). Una copia de seguridad completa (`{ weeks: [...], done, hist }`) sigue detectándose primero y no se confunde.
- Validación extraída a `parseDays(arr, weekNum?)`; errores en formato B prefijados con "Semana N: ...".
- `uniqueDays(schedule)` deduplica días por nombre para vista previa y enlazado de historial (`p.days` sigue poblado en formato B).
- `applyProgram` construye las semanas desde `p.schedule` si existe (respetando `pw.name`), o desde `p.days` replicado si no (ahora vía `buildWeeks`, ver sección 6).

## 4. Documentación (`RUTINA_FORMATO.md`)

- Explicados los modos de importación y el formato B por semanas con ejemplo.
- Recomendación de usar nombres genéricos "Día 1", "Día 2"... en vez de "Lunes", "Martes": la app no asocia días a fechas, así se puede cambiar orden y cantidad de días cada semana sin líos, y "Reemplazar solo «Día 1»" funciona siempre.
- El prompt para Claude/Gemini incluye las dos variantes de formato y la regla de usar la B si alguna semana tiene distinto número de días.

## 5. Estado del proyecto (tras la primera tanda)

- `npm run build` compila sin errores (vue-tsc + vite).
- Sin cambios de formato de datos en `localStorage` (`gym-app-v3`). El historial sigue siendo por nombre de ejercicio (`exKey`), independiente de días y semanas.

## 6. Segunda tanda de cambios (misma sesión)

### a) Reemplazar solo la semana actual (`src/importer.ts`, `src/App.vue`)
- Nueva función `applyWeek(data, p, weekIdx): AppData | null`: sustituye únicamente `data.weeks[weekIdx]` por los días del programa (`p.days`, la lista deduplicada si venía en formato por semanas). El resto de semanas, sus marcas "Hecho" y el historial no se tocan; los días de esa semana vuelven a "sin hacer".
- El modal de importación ahora tiene **tres** acciones: "Solo la Semana N" (la semana que estás viendo), "Reemplazar solo «día» / N días" (si hay coincidencias por nombre) y "Programa completo". `applyImport(mode: 'week' | 'days' | 'full')`.

### b) "Programa completo" preserva las semanas completadas (`src/importer.ts`)
- Antes hacía `done: {}` (perdía todas las marcas). Ahora `applyProgram` conserva las marcas de las semanas **completadas** (todos sus días "Hecho"): se copian por posición de día, solo si la semana nueva tiene un día en esa posición. Las semanas parcialmente hechas se resetean. La construcción de semanas se extrajo a `buildWeeks(data, p)`.

### c) Recordar la última semana vista (`src/storage.ts`, `src/App.vue`)
- Nueva clave `gym-app-week` en localStorage (aparte, para no tocar el formato de datos) con `loadWeek(max)` / `saveWeek(idx)`. `weekIdx` se inicializa desde ahí y se guarda al cambiar (`watch`).

### d) Botón "Ir a la semana en curso" (`src/App.vue`, `src/style.css`)
- Computado `currentWeekIdx`: primera semana con algún día sin hacer (si están todas hechas, la última). Si no estás en ella, debajo de la cabecera aparece un botón verde "↓ Ir a la semana en curso: {nombre}" que salta a esa semana. Nueva clase `.jump`.

### e) Auto-avance de semana (`src/App.vue`)
- En `finish()`: si con el día completado se terminan todos los días de la semana y hay semana siguiente, avanza `weekIdx` a la siguiente y muestra un aviso "Semana completada: X. Pasas a Y".

- Build OK tras estos cambios (~83.4 kB JS / 3.8 kB CSS). `RUTINA_FORMATO.md` actualizado con el modo "Solo la semana actual" y la preservación de semanas completadas.

## 7. Corrección tras revisión

- **Off-by-one en la semana recordada** (`src/App.vue`): `loadWeek` espera el máximo valor guardable (`weeks.length`, pues se guarda `idx + 1`) y se le pasaba `weeks.length - 1`; al cerrar la app en la última semana no restauraba y volvía a la Semana 1. Corregido: `ref(loadWeek(data.value.weeks.length))`.

## 8. "Pegar rutina" con JSON grandes

- **Problema**: se usaba `prompt()` del navegador, que con textos largos (rutinas de 3 días con muchos ejercicios) no permite desplazar el texto ni confirmar.
- **Solución** (`src/App.vue`, `src/style.css`): modal propio con `textarea` grande (`.paste`, monoespaciada, `min-height: 40vh`, redimensionable). Al abrirlo intenta leer el portapapeles automáticamente (`navigator.clipboard.readText`, con fallback silencioso si no hay permiso). "Continuar" valida y abre la vista previa; Ctrl/Cmd+Enter también confirma. El textarea se limpia al cerrar.

## 9. Pestaña Nutrición (integrada desde gym-app-nutricion.zip)

- **Origen**: zip generado por Claude (`gym-app-nutricion.zip`). Verificado antes de integrar: su `App.vue` estaba construido sobre la versión actual (incluía el fix de `loadWeek`, el modal de pegado y `applyWeek`), y su `style.css` era el actual + estilos añadidos al final. Sin cambios en `storage.ts`, `types.ts`, `importer.ts` ni `Session.vue`.
- **Archivos añadidos/actualizados**:
  - `src/App.vue`: pestañas Entreno/Nutrición (`tab` ref, `<nav class="tabs">`, `Nutrition v-else-if`), `main { padding-bottom: 72px }` para no tapar con la barra.
  - `src/style.css`: estilos nuevos al final (`.tabs`, `.seg`, `.generate`, `.dcard`, `.dhead`, `.mini`, `.dtot`, `.meal`).
  - `src/Nutrition.vue` (nuevo): pestaña de nutrición. Elige Opción 1/2 por semana natural (lunes a sábado, domingo libre), genera menú de 6 días, regeneración por día (botón ↻), navegación por semanas con ‹ ›. Guarda sus datos en `localStorage` con clave propia `gym-app-diet-v1` (independiente de `gym-app-v3`).
  - `src/diet/data.ts` (nuevo): alimentos con macros por 100 g (`foods`) y los dos planes (`plans`) con comidas, componentes y opciones. `salmon` con límite de 2 veces/semana.
  - `src/diet/generate.ts` (nuevo): generador — reparte los macros del día entre comidas según el peso de la comida de ejemplo (`mealTargets`), elige opciones evitando repeticiones (`buildDay`), ajusta gramos por descenso de coordenadas dentro de 0.6–1.6× (`solveDay`), y `regenDay` regenera un día evitando lo del día anterior. Aviso visual si un día se desvía >5% de las kcal del plan.
- **Pendiente que planteó Claude**: platos propios asignables a una opción (con JSON), lista de la compra, sustituir un alimento por equivalente, editar alimentos desde la app, y aclarar si la Opción 2 es 1.800 o 1.900 kcal (sus macros suman ~1.900; la Opción 1 suma ~1.599).
- Build OK tras integrar (~92.8 kB JS / 5.3 kB CSS).

## 10. Sesión robusta + dieta dinámica

### a) Reloj de sesión en tiempo real (`src/Session.vue`)
- **Problema**: el cronómetro usaba `setInterval(1000)` y Android ralentiza/congela los intervalos en segundo plano → se quedaba atrás respecto al tiempo real de entreno.
- **Solución**: el tiempo se calcula con `Date.now()` (`start` + `pausedAt`), un intervalo corto solo refresca la pantalla. La pausa congela sumando el desfase al reanudar. El descanso también pasa a ser por marca de tiempo (`restEnd`), congelándose junto con la pausa.

### b) Borrador de sesión (recuperación tras cierre de la app)
- **Problema**: las series apuntadas vivían solo en memoria; si Android mataba la app al cambiar de aplicación, se perdía todo.
- **Solución**: cada cambio se autoguarda en `localStorage` (clave `gym-app-session-v1`: día, firma de ejercicios, tiempo de inicio y filas). Al abrir un día, si hay borrador de ese mismo día se restauran filas y tiempo transcurrido real (contabiliza también el tiempo que la app estuvo cerrada). Se limpia al Finalizar o Cancelar. Cancelar con series marcadas pide confirmación.

### c) Menú editable (`src/diet/generate.ts`, `src/diet/data.ts`, `src/Nutrition.vue`)
- **Nueva estructura de `DayOut`**: cada comida tiene `comps` (componentes) con `items` (alimentos con gramos) y `opts` (ids intercambiables). `solveDay` ya no aplana; `buildDay` redondea. `swapComp(plan, day, mi, ci)` sustituye un componente por la siguiente opción **manteniendo las kcal** (reescala gramos).
- **`data.ts`**: añadidos `Food`, `userFoods` (alimentos propios en runtime), `foodOf()` (fallback foods→userFoods, usado por `macros` y el límite semanal) y `addDishDef()` (registra un plato desde su porción: g/kcal/macros → valores por 100 g).
- **UI**: gramos editables por alimento (`v-model.number`, recalcula al vuelo), ✕ para quitar un alimento, botón "⇄ cambiar" en los componentes con alternativas (carne↔pescado, arroz↔pasta↔patata...). Migración automática del formato antiguo de `gym-app-diet-v1` (comidas aplanadas → comps con `opts: []`).

### d) Extras y control de exceso
- Botón **"+ Extra"** en cada día: presets rápidos (pipas 50 g ≈290 kcal, chocolate, cerveza, pizza, helado, frutos secos) o personalizado (nombre + kcal + P/G/H). Se suman al total del día y al aviso de desvío (>5%).
- **"Resumen de la semana"**: kcal por día vs objetivo, diferencia, y **pasos estimados para compensar** (~0,04 kcal/paso, ~75 kg) por día y total semanal. Botón "Copiar" al portapapeles.

### e) Platos propios / sugerencias
- Botón **"🥘 Plato propio / sugerencia"**: formulario (nombre, porción g, kcal, P, G, H). Dos usos:
  1. **Sustitución manual**: botón 🥘 en cada comida → sustituye toda la comida del día por el plato.
  2. **En próximas generaciones**: al guardarlo se elige Comida o Cena; el plato se añade como opción del primer componente de esa comida en ambos planes (con máx. 2 veces/semana vía `max`), así el generador puede elegirlo con sus reglas de variedad.
- Los platos se guardan en el store global de dieta (`dishes`) y se re-registran en `userFoods` al arrancar.
- Build OK (~106 kB JS / 7.1 kB CSS).
