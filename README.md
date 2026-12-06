# Ejercicio práctico · Founding Engineer en 021

Solución al ejercicio sobre cómo ordenar los pedidos de contratos del equipo de Legales.

El repositorio tiene las dos piezas construidas:

- **API de permisos** (`GET /requests/:id/status`). Decide del lado del servidor qué puede consultar cada usuario sobre un pedido.
- **Clasificador de pedidos** (`POST /classifier/messages`). Recibe los datos de un mensaje, decide con reglas qué hacer con el pedido y lo registra.

Los datos son ficticios y viven en memoria. No hay login, base de datos ni despliegue. La identidad de quien consulta está simulada con un encabezado.

## Cómo levantarlo

Con Docker:

```sh
docker compose up --build
```

Sin Docker, con Node 22 o superior:

```sh
npm install
npm start
```

La API queda en `http://localhost:3000`.

## Cómo correr las pruebas

Con Docker:

```sh
docker compose run --rm --build api npm test
```

Sin Docker:

```sh
npm test
```

## Cómo correr la demo

Con la API levantada, en otra terminal y en este orden:

```sh
demo/01-standard-request.sh
demo/02-missing-information.sh
demo/03-counterparty-asks-for-changes.sh
demo/04-authorized-read.sh
demo/05-unauthorized-read.sh
```

Cada paso muestra lo que entra y lo que sale. Necesitan `curl` y `jq`.

La consola de la API muestra, por cada paso, quién hizo qué sobre qué pedido, sin contenido del contrato.

Los datos viven en memoria. Para repetir la demo desde cero hay que reiniciar la API.
