# Steam (Electron)

**Pendiente de probar con la versión 3D.**

```bash
pnpm build
cp -r dist platforms/steam/game
cd platforms/steam
pnpm install --ignore-workspace
pnpm start                      # probar
pnpm run dist                   # instalador (electron-builder)
```

- `preload.js` expone `window.electronAPI`; `src/core/platform.js` lo detecta y guarda los ajustes en un JSON dentro de `userData`.
- Steamworks es opcional: instala `steamworks.js` y define `STEAM_APP_ID`.
- pnpm no ejecuta scripts de instalación salvo los permitidos en `package.json`. Aquí solo se permite el de Electron, que descarga su programa.
