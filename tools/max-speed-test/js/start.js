// Carga los módulos. Si el archivo se abre con doble clic (file://) los navegadores bloquean los módulos,
// así que en ese caso se usa la versión empaquetada, generada a partir de los mismos archivos.
(function () {
  var s = document.createElement('script');
  if (location.protocol === 'file:') s.src = 'js/offline-bundle.js'; else { s.type = 'module'; s.src = 'js/app.js'; }
  document.body.appendChild(s);
})();
