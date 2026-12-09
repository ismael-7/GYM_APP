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

## Cambiar la rutina

Dentro de la app, abajo en la pantalla principal: **Importar rutina (archivo)** o **Pegar rutina**. Carga un JSON con tus días y ejercicios (formato y prompt para Claude o Gemini en `RUTINA_FORMATO.md`). El programa se reemplaza y el historial se conserva: Previo y Mejor se enlazan por nombre de ejercicio.

La rutina inicial está en `src/seed.ts`. El móvil solo carga ese programa la primera vez; para forzar una recarga completa (borrando el historial) sube el número de `KEY` en `src/storage.ts`.

## Actualizar sin perder datos

Cada compilación en GitHub genera una clave de firma nueva, y Android no deja instalar encima de una app firmada con otra clave. Para evitarlo, genera una clave fija una vez y guárdala como secreto `DEBUG_KEYSTORE_B64` (Settings → Secrets and variables → Actions):

    keytool -genkeypair -keystore debug.keystore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
    base64 -w0 debug.keystore

(En Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("debug.keystore"))`.) No subas el archivo `debug.keystore` al repo.

## Datos

- "Previo" es la última vez que completaste esa serie; "Mejor" es la serie con más peso (a igual peso, más repeticiones). Se guardan por ejercicio y número de serie, y se mantienen entre semanas.
- "Copiar copia de seguridad" copia todo a un JSON en el portapapeles; "Restaurar" lo pega de vuelta.
