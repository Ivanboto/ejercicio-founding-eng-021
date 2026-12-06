# Ejercicio práctico · Founding Engineer en 021

Solución al ejercicio del equipo de Legales. Por ahora el repositorio tiene la API de permisos. El clasificador de pedidos y el documento de diseño se suman en los próximos commits.

## API de permisos

Decide del lado del servidor qué puede consultar cada usuario sobre un pedido. Tiene un endpoint de lectura:

```
GET /requests/:id/status
```

Reglas que aplica:

| Quién consulta | Estado | Contenido |
|---|---|---|
| Quien hizo el pedido | Sí | No, salvo permiso explícito |
| La persona de Legales que lo tiene asignado | Sí | Sí |
| Otra persona de Legales | Sí | No |
| Un empleado sin relación con el pedido | No | No |

- El estado tiene la etapa, quién lo tiene asignado, la fecha límite y qué información falta. La contraparte, el mensaje original y los documentos son contenido, y este endpoint no los devuelve.
- Un pedido que el usuario no puede ver y un pedido que no existe devuelven la misma respuesta, un `404`. Así la respuesta no confirma que el pedido existe.
- Cada consulta queda registrada con quién consultó, cuándo, qué pedido y si se permitió o se negó. El registro no guarda contenido del contrato.

Los datos son ficticios y viven en memoria. La identidad está simulada con el encabezado `x-user-email`: no hay login. El mail identifica a quien consulta. Por dentro, los pedidos y el registro de consultas apuntan al identificador del usuario, así un cambio de mail no rompe esas referencias.

| Mail | Área | Relación con los pedidos |
|---|---|---|
| `laura.gomez@empresa.example` | Compras | Pidió `REQ-1001` |
| `martin.ruiz@empresa.example` | Comercial | Pidió `REQ-1002` |
| `ana.perez@empresa.example` | Legales | Tiene asignado `REQ-1001` |
| `pedro.sosa@empresa.example` | Legales | Tiene asignado `REQ-1002` |

## Cómo correrlo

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

## Cómo probarlo

Las pruebas automáticas:

```sh
docker compose run --rm api npm test
# o, sin Docker
npm test
```

Las dos pruebas que pide la consigna están en `test/request-status.spec.ts`:

- La consulta autorizada devuelve solo lo permitido: quien hizo el pedido recibe el estado y nada del contenido.
- La consulta no autorizada no revela el estado ni el contenido, y recibe la misma respuesta que un pedido que no existe.

A mano, con la API levantada:

```sh
# Laura consulta su pedido: recibe el estado
curl -H 'x-user-email: laura.gomez@empresa.example' localhost:3000/requests/REQ-1001/status

# Martín consulta el pedido de Laura: 404
curl -H 'x-user-email: martin.ruiz@empresa.example' localhost:3000/requests/REQ-1001/status

# Martín consulta un pedido que no existe: el mismo 404
curl -H 'x-user-email: martin.ruiz@empresa.example' localhost:3000/requests/REQ-9999/status
```

## Estructura

```
src/permissions/
  access-policy.ts            La decisión de quién ve qué, en un solo lugar
  request-status.service.ts   Aplica la decisión y arma la respuesta
  requests.controller.ts      El endpoint
  identity.guard.ts           Identidad simulada
  audit-log.ts                Registro de consultas, sin contenido
  stores.ts, fixtures.ts      Datos ficticios en memoria
test/
  access-policy.spec.ts       Una prueba por cada fila de la tabla de permisos
  request-status.spec.ts      Las pruebas del endpoint
```
