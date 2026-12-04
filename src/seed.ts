import { exKey } from './key'
import type { AppData, Exercise, Hist } from './types'

const WEEKS = 12
const REST = 60

// prev = [peso, reps] por serie: lo último que hiciste. También sirve como "Mejor" inicial.
type Prev = [number, number][]
interface Plan { name: string; sets: number; reps: string; prev?: Prev }
const ex = (name: string, sets: number, reps: string, prev?: Prev): Plan => ({ name, sets, reps, prev })

// Edita aquí tus días y ejercicios (se aplican a todas las semanas)
const plan: { name: string; exercises: Plan[] }[] = [
  { name: 'Lunes: Pierna I', exercises: [
    ex('Sentadilla zercher', 3, '5-8'),
    ex('Peso muerto rumano', 3, '6-10', [[70, 10], [70, 10], [70, 10]]),
    ex('Prensa inclinada unilateral', 3, '8-12', [[65, 8], [60, 10], [60, 8]]),
    ex('Curl femoral sentado', 3, '10-15', [[50, 11], [45, 13], [45, 13]]),
    ex('Aductor en máquina', 2, '10-15', [[45, 10], [45, 14]])
  ] },
  { name: 'Martes: Torso I', exercises: [
    ex('Press inclinado barra', 3, '4-6', [[70, 5], [60, 6], [60, 6]]),
    ex('Dominadas neutras lastre', 4, '8-12', [[10, 8], [10, 7], [0, 10], [0, 7]]),
    ex('Fondos lastre', 3, '5-8', [[20, 8], [20, 8], [20, 6]])
  ] },
  { name: 'Jueves: Pierna II', exercises: [
    ex('Peso muerto convencional', 3, '5-8', [[100, 6], [90, 7], [80, 8]]),
    ex('Hack squat', 3, '6-10', [[80, 8], [60, 10], [60, 10]]),
    ex('Sentadilla búlgara', 3, '8-12', [[24, 12], [24, 10], [24, 10]]),
    ex('Hip thrust máquina', 3, '10-15', [[70, 12], [80, 10], [80, 8]]),
    ex('Extensiones rodilla', 2, '10-15', [[80, 8], [75, 8]]),
    ex('Gemelo de pie', 3, '10-15', [[100, 15], [100, 15], [100, 15]]),
    ex('Rueda abdominal', 4, '8-15', [[0, 15], [0, 15], [0, 15], [0, 15]])
  ] },
  { name: 'Viernes: Torso II', exercises: [
    ex('Press militar barra con pausa pecho', 3, '6-10', [[60, 5], [50, 10], [50, 8]]),
    ex('Dominadas supinas lastre', 3, '4-6', [[20, 5], [20, 4], [20, 4]]),
    ex('Press 20 grados incl mancuernas', 3, '6-10', [[32, 6], [27.5, 10], [27.5, 7]]),
    ex('Remo gironda', 4, '8-12', [[72, 10], [72, 9], [72, 8], [65, 12]]),
    ex('Aperturas planas sentado polea', 4, '10-15', [[22.5, 13], [22.5, 10], [20, 11], [20, 10]]),
    ex('Elevaciones laterales máquina', 3, '12-20', [[15, 16], [15, 12], [10, 18]]),
    ex('Curl bíceps barra Z', 3, '8-12', [[35, 11], [35, 9], [35, 7]]),
    ex('Press francés mancuernas', 3, '8-12', [[20, 12], [20, 12], [20, 10]])
  ] }
]

export const seed = (): AppData => {
  const hist: Record<string, Hist> = {}
  for (const d of plan) {
    for (const e of d.exercises) {
      if (!e.prev) continue
      const log = e.prev.map(([weight, reps]) => ({ weight, reps }))
      hist[exKey(e.name)] = { last: log, best: log.map(s => ({ ...s })) }
    }
  }
  return {
    weeks: Array.from({ length: WEEKS }, (_, w) => ({
      name: `Semana ${w + 1}`,
      days: plan.map((d, i) => ({
        id: `s${w + 1}d${i + 1}`,
        name: d.name,
        exercises: d.exercises.map((e): Exercise => ({ name: e.name, sets: e.sets, reps: e.reps, rest: REST }))
      }))
    })),
    done: {},
    hist
  }
}
