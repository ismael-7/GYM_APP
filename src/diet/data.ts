// Alimentos por 100 g: [nombre, proteína, grasa, hidratos, máx. veces por semana (opcional)].
// Pesos en crudo (carnes, pescados, arroz y pasta en seco) salvo patata/boniato (cocidos).
// Valores medios de tablas: REVÍSALOS con los de tus productos.
export const foods: Record<string, [string, number, number, number, number?]> = {
  pan: ['Pan integral', 9, 3.4, 41],
  arroz: ['Arroz basmati (seco)', 8.5, 0.6, 77],
  pasta: ['Pasta (seca)', 12, 1.5, 72],
  patata: ['Patata cocida', 1.9, 0.1, 20],
  boniato: ['Boniato cocido', 1.6, 0.1, 20],
  pollo: ['Pechuga de pollo', 23, 1.5, 0],
  pavo: ['Pechuga de pavo', 24, 1, 0],
  ternera: ['Ternera magra', 21, 4.5, 0],
  cerdo: ['Solomillo de cerdo', 21, 3.5, 0],
  merluza: ['Merluza', 17, 1, 0],
  bacalao: ['Bacalao', 18, 0.7, 0],
  lubina: ['Lubina', 18.5, 2.2, 0],
  salmon: ['Salmón', 20, 13, 0, 2],
  atun: ['Atún al natural', 25, 1, 0],
  huevo: ['Huevos', 12.5, 9.5, 0.7],
  claras: ['Claras', 11, 0.2, 0.7],
  jamon: ['Jamón serrano magro', 30, 7, 0],
  skyr: ['Yogur proteico / skyr', 11, 0.2, 4],
  queso: ['Queso fresco batido 0%', 8, 0.2, 4],
  aove: ['Aceite de oliva virgen extra', 0, 100, 0],
  aguacate: ['Aguacate', 2, 14.7, 1.8],
  frutossecos: ['Frutos secos', 17, 55, 9],
  manzana: ['Manzana', 0.3, 0.2, 11.5],
  platano: ['Plátano', 1, 0.3, 20],
  frutosrojos: ['Frutos rojos', 0.8, 0.4, 9],
  kiwi: ['Kiwi', 1.1, 0.5, 12],
  naranja: ['Naranja', 0.9, 0.1, 9],
  brocoli: ['Brócoli', 2.8, 0.4, 4],
  calabacin: ['Calabacín', 1.2, 0.3, 2],
  judias: ['Judías verdes', 1.8, 0.2, 4],
  ensalada: ['Ensalada variada', 1.2, 0.2, 2.5]
}

export type Food = [string, number, number, number, number?]

// Alimentos propios (platos sugeridos por el usuario), registrados al arrancar la pestaña.
// Se guardan en el store de nutrición y aquí solo viven durante la sesión.
export const userFoods: Record<string, Food> = {}
export const foodOf = (id: string): Food | undefined => userFoods[id] ?? foods[id]

// Registra un plato propio a partir de su porción: g, kcal y macros de ESA porción
export function addDishDef(id: string, name: string, g: number, kcal: number, p: number, f: number, c: number, max = 2) {
  userFoods[id] = [name, +((p * 100) / g).toFixed(1), +((f * 100) / g).toFixed(1), +((c * 100) / g).toFixed(1), max]
}

export type Opt = [string, number][] // alimentos de una opción con sus gramos de partida
export interface Comp { opts: Opt[]; fixed?: boolean } // fixed = cantidad fija (no se ajusta a los macros)
export interface Meal { name: string; comps: Comp[] }
export interface Plan { name: string; p: number; f: number; c: number; meals: Meal[] }

const o = (...items: [string, number][]): Opt => items
const one = (id: string, g: number): Opt => [[id, g]]
const pick = (ids: string[], g: number): Comp => ({ opts: ids.map(id => one(id, g)) })
const veg = (g: number): Comp => ({ fixed: true, opts: ['brocoli', 'calabacin', 'judias', 'ensalada'].map(id => one(id, g)) })
const fixed = (ids: string[], g: number): Comp => ({ fixed: true, opts: ids.map(id => one(id, g)) })
const oil = (g: number): Comp => ({ opts: [one('aove', g)] })

export const plans: Plan[] = [
  { name: 'Opción 1', p: 125, f: 53, c: 155.5, meals: [
    { name: 'Desayuno', comps: [
      { opts: [one('pan', 65)] },
      { opts: [one('aove', 10), one('aguacate', 48)] },
      { opts: [one('huevo', 110), one('jamon', 65)] }
    ] },
    { name: 'Comida', comps: [
      pick(['pollo', 'pavo', 'ternera', 'cerdo'], 150),
      { opts: [one('arroz', 60), one('pasta', 60), one('patata', 220)] },
      veg(175), oil(10)
    ] },
    { name: 'Merienda', comps: [
      fixed(['skyr', 'queso'], 140),
      fixed(['manzana', 'platano', 'frutosrojos', 'kiwi'], 150),
      fixed(['frutossecos'], 12)
    ] },
    { name: 'Cena', comps: [
      { opts: [one('merluza', 170), one('bacalao', 170), one('lubina', 170), one('atun', 130), o(['huevo', 110], ['claras', 100])] },
      { opts: [one('patata', 150), one('pan', 45)] },
      veg(200), oil(6)
    ] }
  ] },
  { name: 'Opción 2', p: 140, f: 60, c: 200, meals: [
    { name: 'Desayuno', comps: [
      { opts: [one('pan', 95)] },
      { opts: [one('aove', 13), one('aguacate', 68)] },
      { opts: [o(['huevo', 110], ['claras', 70]), one('jamon', 85)] },
      fixed(['platano', 'naranja', 'kiwi'], 150)
    ] },
    { name: 'Comida', comps: [
      pick(['pollo', 'cerdo', 'ternera'], 190),
      { opts: [one('arroz', 88), one('pasta', 88), one('patata', 335)] },
      veg(175), oil(10)
    ] },
    { name: 'Cena', comps: [
      { opts: [one('salmon', 190), one('merluza', 190), one('pollo', 190), o(['huevo', 110], ['atun', 80])] },
      { opts: [one('arroz', 60), one('pan', 60), one('patata', 235), one('boniato', 235)] },
      veg(175), oil(10), fixed(['skyr'], 140)
    ] }
  ] }
]
