# PlanillaPro — Frontend

Interfaz web de PlanillaPro, un sistema de planillas para empresas peruanas: sueldos, AFP/ONP, renta de 5ta, vacaciones, gratificaciones, CTS, liquidaciones, PLAME, T-Registro y AFPnet.

El backend (Spring Boot) y la descripción completa del proyecto están en [planillas-backend](https://github.com/suclupe-tech/planillas-backend).

**Demo en vivo:** https://planillapro.onrender.com — usa solo datos ficticios. En la pantalla de login pulsa **Entrar con la cuenta demo**; no necesitas pedir acceso. Si nadie la usó en los últimos 15 minutos, la primera carga tarda cerca de un minuto (plan gratuito de Render) y los datos vuelven a su estado inicial.

![Dashboard](docs/dashboard.png)

## Características

- Angular 20.
- Diseño responsive: en celular el menú se abre con un botón y las tablas se desplazan dentro de su tarjeta.
- Modo claro y oscuro, con colores definidos como variables de tema.
- Sesión con JWT; los botones para editar se muestran según el rol del usuario.
- Gráfico del dashboard hecho a mano en HTML/CSS, sin librerías de gráficos.

<img src="docs/movil.png" alt="Vista en celular" width="260">

## Correr en local

Requisitos: Node 20.19 o superior, y el backend corriendo en `http://localhost:8080`.

```bash
npm ci
npm start
```

Luego abre `http://localhost:4200`.

## Compilar para producción

```bash
API_URL=https://tu-backend/api npm run build:render
```

`scripts/configurar-api.mjs` pone la dirección del backend al compilar. Debe terminar en `/api`; si no, el build falla. En Render esto se hace solo con `render.yaml`.
