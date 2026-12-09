// Clave de historial de un ejercicio: minúsculas, sin acentos y sin espacios repetidos.
// "Press inclinado con barra" y "Press inclinado con mancuernas" son ejercicios distintos
// y cada uno tiene su propio Previo y Mejor.
export const exKey = (name: string) =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()
