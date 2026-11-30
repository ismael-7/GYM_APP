# Gym

App Android personal para seguir un programa de fuerza por semanas. Vue 3 + TypeScript + Capacitor. Los datos se guardan en el móvil (sin servidor).

## Probar en el navegador

    npm install
    npm run dev

Ábrelo en Chrome con el modo móvil (F12 → icono de dispositivo).

## Generar el APK (gratis)

**Opción A: GitHub Actions (sin instalar nada de Android).**
Al subir a `main`, el workflow `.github/workflows/android.yml` compila el APK. En GitHub: Actions → último "Build APK" → Artifacts → `gym-apk`. Descomprime, pásalo al móvil e instálalo (hay que permitir "instalar apps de origen desconocido").

**Opción B: local con Android Studio.**

    npm install
    npx cap add android
    npm run sync
    npx cap open android

Desde Android Studio: Build → Build APK(s), o Run con el móvil conectado por USB.

## Editar el programa

Los días y ejercicios están en `src/seed.ts`. Los datos ya guardados en el móvil no se sobrescriben: para aplicar cambios del programa en una instalación existente, haz copia de seguridad, borra los datos de la app y restaura solo si quieres conservar el historial.

## Datos

- "Previo" es la última vez que completaste esa serie; "Mejor" es la serie con más peso (a igual peso, más repeticiones). Se guardan por ejercicio y número de serie, y se mantienen entre semanas.
- "Copiar copia de seguridad" copia todo a un JSON en el portapapeles; "Restaurar" lo pega de vuelta.
