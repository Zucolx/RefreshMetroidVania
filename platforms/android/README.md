# Android (Capacitor)

`src/core/platform.js` detecta `window.Capacitor` y activa el modo nativo: pantalla completa, horizontal, vibración y pausa en segundo plano. **Pendiente de probar con la versión 3D.**

```bash
pnpm build
pnpm add -D @capacitor/core @capacitor/cli @capacitor/android
cp platforms/android/capacitor.config.json capacitor.config.json
pnpm exec cap add android
pnpm exec cap sync android
pnpm exec cap open android      # compila y firma desde Android Studio
```

Plugins opcionales: `@capacitor/screen-orientation`, `@capacitor/haptics`, `@capacitor/app` y `@capacitor/status-bar`. Si faltan, se usan las funciones web.

En `AndroidManifest.xml` añade `android:screenOrientation="sensorLandscape"` a la actividad principal.
