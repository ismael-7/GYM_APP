# Formato de rutina (JSON)

Es lo que se carga desde la app con **Importar rutina (archivo)** o **Pegar rutina**. Reemplaza el programa y conserva el historial (Previo y Mejor).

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
- `days[].name`: nombre del día tal como quieres verlo.
- `exercises[]`: `name` es obligatorio. `sets` (por defecto 3), `reps` como texto con el rango objetivo (por defecto "8-12") y `rest` en segundos (por defecto 60).
- `best` (opcional): marca máxima por serie, `{ "reps", "weight" }`, con `null` para las series sin dato. Solo se usa si la app **no tiene historial** de ese ejercicio; nunca pisa el que ya existe.

## Cómo se enlaza el historial

Por el **nombre del ejercicio**, sin distinguir mayúsculas, acentos ni espacios repetidos. Cada nombre distinto tiene su propio historial, así que "Press inclinado con barra" y "Press inclinado con mancuernas" no se mezclan. Para conservar el historial, el ejercicio tiene que llamarse igual que en la app. Antes de aplicar, la app te muestra qué ejercicios tienen historial y cuáles son nuevos, y avisa si uno parece una variante de otro ya existente.

## Prompt para Claude o Gemini

Copia esto, pega debajo tu rutina y pide el JSON:

```text
Convierte mi rutina de gimnasio a un JSON con exactamente este formato, y responde SOLO con el JSON, sin explicaciones ni bloques de texto extra.

Formato:
{"weeks": número opcional, "days": [{"name": "Lunes: Pierna I", "exercises": [{"name": "...", "sets": 3, "reps": "6-10", "rest": 60}]}]}

Reglas:
- "reps" es siempre texto con el rango objetivo (por ejemplo "6-10"); "rest" son segundos.
- Usa EXACTAMENTE los mismos nombres de ejercicio que te doy; no los traduzcas ni los resumas.
- Si dos variantes usan material distinto (barra, mancuernas, polea, máquina), conserva esa diferencia en el nombre: son ejercicios distintos.
- Si te doy marcas máximas por serie, ponlas en "best": [{"reps": 8, "weight": 30}, null], usando null para las series sin dato.
- No inventes ejercicios, series ni pesos que no te haya dado. Si falta un dato, usa los valores por defecto (sets 3, reps "8-12", rest 60).

Mi rutina:
(pega aquí tu rutina)
```
