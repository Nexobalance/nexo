# Nexo

Web app para conectar personas que hacen deporte: eliges tus deportes, deslizas perfiles compatibles, haces nexo, chateáis y proponéis un plan.

- **Web:** se publica con GitHub Pages desde la rama `main`. La portada (presentación) es `index.html` + `web.css` + `web.js`; la app está en `app/` (`app/index.html`, que usa `app.js`, `api.js` y `styles.css` de la raíz). Los enlaces de la app que llegan a la portada (`#qr=`, `#chat=`, `#plus=`, emails de acceso) se reenvían solos a `app/`.
- **Datos:** Supabase (usuarios, fotos, nexos, chat en tiempo real). La base de datos se crea con `supabase/schema.sql`.
- **Configuración:** pega la URL y la clave pública (anon/publishable) de Supabase en `config.js`. Mientras esté vacío, la app funciona en modo demo.
- **Guía paso a paso:** abre `GUIA.html`.
