# Dino de Chrome

Juego inspirado en el corredor de Chrome, sin dependencias en el navegador. [Jugar en GitHub Pages](https://ram4-dev.github.io/dino-ranking/).

El sitio y el widget de Pi usan `index.html` y consultan el mismo ranking. Se actualiza inmediatamente después de publicar y consulta los cambios de otros jugadores cada 8 segundos mientras la página está visible. Los nombres elegidos y los 10 mejores puntajes son públicos. No hay verificación antitrampas: es un ranking recreativo.

## Instalar en Pi Roam

En **Plugins → Add plugin**, pegar `https://github.com/ram4-dev/dino-ranking.git` (requiere administrar ese Pi). Después, en los ajustes de un lugar, crear un **Dino game** — o pedirle a un agente: "creá un Dino y abrilo". El plugin muestra la página de GitHub Pages, así que necesita internet y el ranking es el mismo para todos.

## Backend

`backend/` contiene la función de Vercel. Conectar un almacén privado de Vercel Blob al proyecto y desplegar desde esa carpeta (`vercel deploy --prod`). Las escrituras usan el ETag de Blob para evitar sobreescribir cambios simultáneos. El token de Blob solo se configura en Vercel, nunca en Pages ni en Pi. En una instalación nueva, actualizar la URL del API en `index.html` y los orígenes de Pages en `backend/api/ranking.js`.
