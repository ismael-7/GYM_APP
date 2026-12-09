# Formato de rutina (JSON)

Es lo que se carga desde la app con **Importar rutina (archivo)** o **Pegar rutina**. Conserva el historial (Previo y Mejor). Al importar, la app deja elegir:

- **Solo la semana actual**: reemplaza únicamente la semana que estás viendo por los días del JSON; el resto de semanas, sus marcas "Hecho" y el historial no se tocan. Ideal para semanas cortas o distintas (p. ej. una semana con 3 días).
- **Programa completo**: reemplaza todas las semanas. Las semanas ya completadas (todos sus días "Hecho") conservan sus marcas por posición de día; el resto de días vuelven a "sin hacer".
- **Reemplazar solo los días coincidentes** (aparece si algún `days[].name` coincide con un día existente): sustituye únicamente esos días, en todas las semanas, y el resto del programa y sus marcas "Hecho" se mantienen. El día reemplazado vuelve a "sin hacer".

```json
{
  "weeks": 12,
  "days": [
    {
      "name": "Lunes: Pierna I",
      "exercises": [
        { "name": "Peso muerto rumano", "sets": 3, "reps": "6-10", "rest": 60 },
        {
          "name": "Press inclinado con mancuernas",
          "sets": 3,
          "reps": "8-12",
          "rest": 90,
          "best": [{ "reps": 8, "weight": 30 }, { "reps": 8, "weight": 30 }, null]
        }
      ]
    }
  ]
}
```

- `weeks` (opcional): número de semanas. Si falta, se mantiene el número actual.
- **Días distintos por semana** (opcional): en vez de `weeks` + `days`, puedes pasar `weeks` como lista de semanas, cada una con sus propios `days` (y `name` opcional). Así una semana puede tener 3 días y la siguiente 4, o una semana de descargo sin días.

```json
{
  "weeks": [
    {
      "name": "Semana 1 (3 días)",
      "days": [
        { "name": "Día 1: Pierna", "exercises": [{ "name": "Peso muerto rumano", "sets": 3, "reps": "6-10", "rest": 60 }] },
        { "name": "Día 2: Torso", "exercises": [{ "name": "Press inclinado barra", "sets": 3, "reps": "4-6", "rest": 90 }] },
        { "name": "Día 3: Pierna", "exercises": [{ "name": "Peso muerto convencional", "sets": 3, "reps": "5-8", "rest": 60 }] }
      ]
    },
    { "days": [] }
  ]
}
```

- `days[].name`: nombre del día tal como quieres verlo. Para usar "Reemplazar solo los días coincidentes" tiene que coincidir con el nombre de un día existente (sin distinguir mayúsculas ni espacios extra). Si usas nombres genéricos como "Día 1", "Día 2"... no dependes del día de la semana y puedes cambiar el orden o la cantidad de días cada semana sin líos.
- `exercises[]`: `name` es obligatorio. `sets` (por defecto 3), `reps` como texto con el rango objetivo (por defecto "8-12") y `rest` en segundos (por defecto 60).
- `best` (opcional): marca máxima por serie, `{ "reps", "weight" }`, con `null` para las series sin dato. Solo se usa si la app **no tiene historial** de ese ejercicio; nunca pisa el que ya existe.

## Cómo se enlaza el historial

Por el **nombre del ejercicio**, sin distinguir mayúsculas, acentos ni espacios repetidos. Cada nombre distinto tiene su propio historial, así que "Press inclinado con barra" y "Press inclinado con mancuernas" no se mezclan. Para conservar el historial, el ejercicio tiene que llamarse igual que en la app. Antes de aplicar, la app te muestra qué ejercicios tienen historial y cuáles son nuevos, y avisa si uno parece una variante de otro ya existente.

## Prompt para Claude o Gemini

Copia esto, pega debajo tu rutina y pide el JSON:

```text
Convierte mi rutina de gimnasio a un JSON con exactamente este formato, y responde SOLO con el JSON, sin explicaciones ni bloques de texto extra.

Formato (opción A, mismos días todas las semanas):
{"weeks": número opcional de semanas, "days": [{"name": "Día 1: Pierna", "exercises": [{"name": "...", "sets": 3, "reps": "6-10", "rest": 60}]}]}

Formato (opción B, días distintos por semana):
{"weeks": [{"name": "Semana 1", "days": [{"name": "Día 1: Pierna", "exercises": [{"name": "...", "sets": 3, "reps": "6-10", "rest": 60}]}]}, {"days": []}]}
(usa la opción B si alguna semana tiene distinto número de días; "days": [] es una semana sin entrenar)

Reglas:
- "reps" es siempre texto con el rango objetivo (por ejemplo "6-10"); "rest" son segundos.
- Usa EXACTAMENTE los mismos nombres de ejercicio que te doy; no los traduzcas ni los resumas.
- Si dos variantes usan material distinto (barra, mancuernas, polea, máquina), conserva esa diferencia en el nombre: son ejercicios distintos.
- Si te doy marcas máximas por serie, ponlas en "best": [{"reps": 8, "weight": 30}, null], usando null para las series sin dato.
- No inventes ejercicios, series ni pesos que no te haya dado. Si falta un dato, usa los valores por defecto (sets 3, reps "8-12", rest 60).

Mi rutina:
(pega aquí tu rutina)
```
