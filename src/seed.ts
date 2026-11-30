import type { AppData, Exercise } from './types'

const ex = (name: string, sets = 4, reps = '6-10', rest = 60): Exercise => ({ name, sets, reps, rest })

// Edita aquí tus días y ejercicios (se aplican a todas las semanas)
const plan: { name: string; exercises: Exercise[] }[] = [
  { name: 'Lunes: Pierna I', exercises: [ex('Peso muerto rumano'), ex('Prensa inclinada unilateral', 3), ex('Sentadilla búlgara', 3)] },
  { name: 'Martes: Torso I', exercises: [ex('Press banca'), ex('Remo con barra'), ex('Press militar', 3)] },
  { name: 'Jueves: Pierna II', exercises: [ex('Sentadilla'), ex('Curl femoral', 3), ex('Elevación de gemelos', 3, '10-15')] },
  { name: 'Viernes: Torso II', exercises: [ex('Press inclinado con mancuernas'), ex('Dominadas'), ex('Curl de bíceps', 3, '8-12')] }
]

export const seed = (): AppData => ({
  weeks: Array.from({ length: 4 }, (_, w) => ({
    name: `Semana ${w + 1}`,
    days: plan.map((d, i) => ({
      id: `s${w + 1}d${i + 1}`,
      name: d.name,
      exercises: d.exercises.map(e => ({ ...e }))
    }))
  })),
  done: {},
  hist: {}
})
