# MAX PAGE

Web pública de herramientas digitales con diseño **Future Samurai**: negro/violeta, samurái futurista, partículas intensas, LEDs magenta y tarjetas glassmorphism. Diseñada para GitHub Pages.

## Archivos principales
- `index.html`, `styles.css`, `app.js`: página principal.
- `data/tools.json`: catálogo local de respaldo.
- `tools/max-pdf/`: MAX PDF Mobile.
- `tools/cv-builder/`: creador de CV en hebreo.
- `admin/`: panel privado preparado para Supabase Auth.
- `backend-config.js`: URL y clave anon pública de Supabase (vacías inicialmente).
- `supabase-setup.sql`: esquema y políticas de seguridad.
- `README_CLAUDE.md`: contexto y reglas completas para continuar el proyecto con Claude.

## Publicar en GitHub Pages
Sube el contenido de esta carpeta a la raíz del repositorio `Max-Page`, conserva las carpetas y confirma los cambios. GitHub Pages publicará automáticamente después del workflow exitoso.

## Importante: activar las funciones privadas
GitHub Pages por sí solo no proporciona autenticación segura, base de datos, comentarios ni presencia en tiempo real. Para esas funciones se preparó Supabase. Sigue todos los pasos de `README_CLAUDE.md` y ejecuta `supabase-setup.sql` antes de poner el panel en uso.

**Nunca guardes contraseñas, tokens GitHub ni la clave `service_role` en este repositorio.** La URL y la clave anon/publishable pueden estar en frontend solo con RLS correctamente configurado.
