// Arranque: módulos cuando hay servidor; paquete único cuando se abre el archivo con doble clic.
if (location.protocol === 'file:') { const s = document.createElement('script'); s.src = 'js/offline-bundle.js'; document.head.append(s); }
else { const s = document.createElement('script'); s.type = 'module'; s.src = 'js/app.js'; document.head.append(s); }
