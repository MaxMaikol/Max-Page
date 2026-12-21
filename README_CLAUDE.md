# Contexto del proyecto para Claude — MAX Page

Lee este documento antes de modificar el proyecto. También revisa `README.md` para las instrucciones de publicación.

## 1. Qué estamos creando

**MAX Page** es un portal web personal de herramientas HTML. La página reúne herramientas independientes en un solo sitio, con una interfaz moderna, intuitiva y adaptable a computadoras y móviles.

- Idioma principal de la interfaz: español. Algunas herramientas pueden estar en otros idiomas (por ejemplo, hebreo).
- Identidad visual: Glassmorphism futurista, tema oscuro, acentos violeta y cian, tarjetas limpias y efectos sutiles.
- Hosting: GitHub Pages.
- El sitio es público y estático; no hay backend propio.
- Objetivo: poder añadir nuevas herramientas HTML fácilmente sin romper las que ya funcionan.

## 2. Estructura del proyecto

- `index.html`: página principal, presentación, buscador, filtros/categorías y contenedor del catálogo.
- `styles.css`: estilos globales y diseño responsive.
- `app.js`: carga el catálogo, realiza búsqueda/filtrado, gestiona favoritos en el navegador y la instalación PWA.
- `data/tools.json`: catálogo que define las herramientas visibles en la página principal.
- `tools/`: cada herramienta vive en su propia carpeta y normalmente abre desde `index.html`.
- `tools/max-pdf/index.html`: herramienta MAX PDF Mobile.
- `tools/cv-builder/index.html`: constructor de currículums en hebreo (בונה קורות חיים), con interfaz RTL.
- `admin/`: panel para preparar/editar el catálogo y exportar `tools.json`.
- `manifest.webmanifest`, `sw.js`, `assets/icons/`: configuración PWA, caché e iconos.
- `README.md`: guía general para el usuario y publicación.

## 3. Cómo se agregan herramientas

1. Crear una carpeta única dentro de `tools/`, por ejemplo `tools/nombre-herramienta/`.
2. Colocar allí el HTML y todos sus recursos necesarios (CSS, JS, imágenes, fuentes, etc.).
3. Asegurar que el punto de entrada sea `tools/nombre-herramienta/index.html`.
4. Agregar una entrada correspondiente en `data/tools.json`, con un identificador único, nombre, descripción, categoría y ruta relativa correcta.
5. Comprobar que la tarjeta aparezca y que el enlace abra la herramienta.
6. Probar la herramienta en escritorio y móvil.

El panel `admin/` puede ayudar a editar el catálogo y descargar el JSON actualizado. **No publica archivos por sí mismo ni escribe en GitHub.** Después hay que subir los cambios al repositorio.

## 4. Reglas importantes de desarrollo

- Antes de cambiar código, inspecciona los archivos y conserva las funciones que ya existen.
- No reemplaces una herramienta funcional por una maqueta o placeholder.
- No elimines ni simplifiques características existentes sin autorización.
- Mantén cada herramienta aislada en su carpeta para evitar conflictos de CSS o JavaScript.
- Usa rutas relativas compatibles con GitHub Pages. No asumas que el sitio está alojado en la raíz del dominio.
- No uses rutas locales de la computadora ni enlaces `file:///`.
- Mantén el diseño responsive y accesible: botones claros, contraste legible, navegación sencilla y estados visibles.
- Conserva el idioma y la dirección de escritura propios de cada herramienta. En interfaces hebreas, respeta `dir="rtl"`.
- Evita dependencias externas cuando sea posible. Si una herramienta necesita CDN o Internet, indícalo claramente y ofrece un aviso cuando no pueda cargar.
- No introduzcas claves API, contraseñas, tokens de GitHub ni secretos en archivos públicos.
- No afirmes que existe autenticación, sincronización o almacenamiento compartido si no se ha implementado un backend seguro.
- No cambies el nombre, estructura o rutas de carpetas sin actualizar todas sus referencias.

## 5. Diseño esperado

La experiencia debe sentirse como un portal de herramientas moderno y coherente:

- Glassmorphism oscuro con transparencias moderadas y desenfoque sutil.
- Paleta base violeta/morado y cian, sin saturar la pantalla.
- Jerarquía visual clara: título, buscador, categorías y tarjetas.
- Tarjetas con nombre, descripción y acción fáciles de entender.
- Animaciones discretas y rápidas; priorizar rendimiento y usabilidad.
- Diseño adaptable a móvil, tablet y escritorio.
- No sacrificar legibilidad por efectos visuales.

## 6. Cómo trabajar en cada tarea

Cuando el usuario pida una mejora:

1. Examina primero la implementación actual y localiza los archivos implicados.
2. Resume brevemente qué vas a cambiar y qué no vas a tocar.
3. Implementa la mejora directamente en el proyecto existente.
4. Comprueba rutas, enlaces, JSON y errores de sintaxis cuando corresponda.
5. Verifica que las herramientas ya integradas sigan presentes y accesibles.
6. Informa qué archivos cambiaste y qué debe subirse a GitHub.
7. Si entregas un paquete, incluye el proyecto completo y actualizado, no solo los archivos nuevos.

## 7. Publicación y actualizaciones

El proyecto se publica con GitHub Pages desde la rama `main` y la carpeta raíz (`/`). Para actualizar el sitio, se suben al mismo repositorio los archivos modificados, conservando la estructura de carpetas. GitHub Pages vuelve a desplegar el sitio después del commit/push.

Si modificas archivos estáticos y el navegador sigue mostrando una versión antigua, revisa la caché de `sw.js` y aumenta el identificador de caché cuando sea necesario.

## 8. Límites actuales que debes respetar

- GitHub Pages solo sirve archivos estáticos.
- El panel de administración actual prepara cambios y exporta `data/tools.json`; no puede guardar directamente en el repositorio.
- Los favoritos se guardan localmente en el navegador del visitante, no se sincronizan entre dispositivos.
- La publicación de herramientas nuevas requiere subir sus carpetas y el catálogo actualizado a GitHub.
- Una función que requiera cuentas, permisos, datos compartidos o almacenamiento remoto necesitará un backend o servicio externo diseñado de forma segura.

## 9. Prioridad del proyecto

La prioridad es mejorar MAX Page de forma incremental: mantener estable el portal, hacer más fácil descubrir y abrir herramientas, mejorar la experiencia móvil y permitir añadir nuevas herramientas sin complicaciones. Siempre conserva lo que ya funciona y explica cualquier limitación real.
