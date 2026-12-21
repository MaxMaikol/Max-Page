# MAX Page

Portal estático de herramientas HTML, preparado para GitHub Pages.

## Estructura
- `index.html`: página principal.
- `styles.css`: diseño Glassmorphism futurista.
- `app.js`: búsqueda, categorías y favoritos.
- `data/tools.json`: catálogo de herramientas.
- `tools/max-pdf/`: MAX PDF Mobile (HTML autocontenido).
- `tools/cv-builder/`: בונה קורות חיים (constructor de currículums en hebreo, HTML autocontenido).
- `tools/`: aquí se colocan nuevas herramientas HTML.
- `admin/`: panel local para gestionar el catálogo y exportar `tools.json`.
- `manifest.webmanifest` y `sw.js`: instalación PWA y caché básica.

## Añadir una herramienta
1. Crea una carpeta dentro de `tools/`, por ejemplo `tools/mi-conversor/`.
2. Copia dentro todos los archivos de esa herramienta y asegúrate de que su entrada sea `index.html`.
3. Abre `admin/` en tu web y rellena los datos. Ruta: `tools/mi-conversor/`.
4. Pulsa Guardar herramienta y luego Descargar `tools.json`.
5. En GitHub reemplaza `data/tools.json` por el archivo descargado y sube también la carpeta nueva dentro de `tools/`.

El panel no escribe directamente en GitHub: GitHub Pages es hosting estático. No pongas tokens de GitHub ni contraseñas dentro del código público. El panel usa el catálogo cargado y exporta el JSON actualizado.

## Publicar con GitHub Pages
1. Crea un repositorio en GitHub, por ejemplo `max-page`.
2. Sube el contenido de esta carpeta a la raíz del repositorio (index.html debe quedar en la raíz).
3. En Settings → Pages, en Build and deployment selecciona Deploy from a branch.
4. Elige `main` y `/ (root)`, y guarda.
5. Espera el despliegue. La URL será `https://TU-USUARIO.github.io/max-page/`.

Si el repositorio se llama `TU-USUARIO.github.io`, la web se publicará en la raíz de tu dominio GitHub Pages.

## Notas
- GitHub Pages requiere HTTPS para las funciones PWA.
- Para instalar, abre la URL desde Chrome (Android) o Safari (iPhone) y usa el menú de instalación / añadir a pantalla de inicio.
- Las herramientas externas deben usar rutas relativas y no depender de rutas absolutas desde `/`.
- El service worker usa `max-page-v2`: la página y `data/tools.json` se consultan primero en la red para que los cambios de GitHub Pages aparezcan; los archivos estáticos se guardan en caché para uso rápido. Si cambias la estrategia de caché, incrementa el nombre `CACHE` en `sw.js`.
- Esta versión es estática. Para login real, edición multiusuario o guardar datos compartidos necesitarás backend/servicio externo.

## Herramientas integradas actualmente
- MAX PDF Mobile: `tools/max-pdf/index.html`
- בונה קורות חיים: `tools/cv-builder/index.html`

Ambos archivos originales se mantienen dentro de sus carpetas y se abren como páginas independientes desde el catálogo.
