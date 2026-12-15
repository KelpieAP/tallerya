# TallerYa

[![CI](https://github.com/KelpieAP/tallerya/actions/workflows/ci.yml/badge.svg)](https://github.com/KelpieAP/tallerya/actions/workflows/ci.yml)

Cobro de órdenes de reparación, mecánica y tintorería con **CoDi®** vía **pey** a **$0.00 de comisión** y liberación instantánea de **Vale de Entrega QR + Garantía Digital**.

- **Demo en vivo:** https://tallerya.onrender.com
- **Video Demo (YouTube):** https://youtu.be/Wu1uaxFYQ6E

<!-- HACKATON-CRITERIA-START -->
## Guía rápida para el Jurado (5 Criterios Oficiales · Hackatón México 2026)

> Cada fila enlaza al segundo exacto del video demo (`0:44`) y al archivo de código en este repositorio:

| Criterio Oficial (Peso) | Segundo en Video | Qué demuestra | Evidencia en Código |
| :--- | :---: | :--- | :--- |
| **1. Uso de CoDi® y API de `pey` (30%)** | [`0:08` Generación QR](https://youtu.be/Wu1uaxFYQ6E?t=8) · [`0:15` Escaneo real](https://youtu.be/Wu1uaxFYQ6E?t=15) | Generación de QR CoDi® real en producción + escaneo en app bancaria | [server/peyClient.ts](server/peyClient.ts) |
| **2. Impacto y relevancia (25%)** | [`0:00` Problema](https://youtu.be/Wu1uaxFYQ6E?t=0) · [`0:22` Ahorro 4.06%](https://youtu.be/Wu1uaxFYQ6E?t=22) | Talleres mecánicos y de electrónica cobran reparaciones sin comisiones ni contracargos | [README.md](README.md) |
| **3. Experiencia y diseño (15%)** | [`0:08` Flujo UX](https://youtu.be/Wu1uaxFYQ6E?t=8) | Desglose técnico transparente, QR de entrega en 1 clic y vale QR de garantía digital | [src/App.tsx](src/App.tsx) |
| **4. Ejecución técnica (15%)** | [`0:22` Webhook e Idempotencia](https://youtu.be/Wu1uaxFYQ6E?t=22) | Validación anti-duplicado de entrega en mostrador, webhook HMAC-SHA256 y garantía de 90 días | [server/index.ts](server/index.ts) · [server/db.ts](server/db.ts) |
| **5. Originalidad (15%)** | [`0:00` Propuesta](https://youtu.be/Wu1uaxFYQ6E?t=0) · [`0:29` Ventajas](https://youtu.be/Wu1uaxFYQ6E?t=29) | Une el cobro exacto de reparaciones vía CoDi® con un vale QR criptográfico de garantía | [src/App.tsx](src/App.tsx) |

## Ventajas clave frente a otras propuestas

- **Demo web en 1 clic (sin descargas ni APKs):** funciona directo en cualquier navegador móvil o de escritorio sin instalar apps.
- **Código 100% abierto y auditable:** frontend + backend completos en GitHub con validación de tipos y build en producción.
- **Uso multi-endpoint real de `pey`:** `POST /codi/qr` + `POST /codi/pn` (Push) + Standard Webhooks HMAC-SHA256.
- **Cobros reales a `$0.01 MXN`:** modo jurado activo en producción para validar con cualquier app bancaria de México.
<!-- HACKATON-CRITERIA-END -->

> **Por qué nace:** Talleres de reparación, mecánicos y tintorerías pierden margen con terminales del 3.5%–4% o cobran solo en efectivo, y las notas de papel se pierden. TallerYa permite aprobar y pagar la orden desde el celular en cuanto está lista y entrega un vale QR con garantía digital verificada.

---

## Qué hace

- **Tablero de órdenes en tiempo real:** cambia el estado de la orden de `En taller` → `Listo para entrega` → `Pagado` vía SSE.
- **Ticket técnico detallado:** muestra diagnóstico, refacciones/conceptos, días de garantía y liga directa para el cliente (`?taller=...&orden=...&vista=cliente`).
- **Cobro CoDi® Push o QR:** dispara solicitudes reales (`POST /codi/pn` o `POST /codi/qr`) vía pey con **$0.00 de comisión** y fallback de Push a QR en 1 clic.
- **Vale de Entrega QR + Validador de Mostrador:** al confirmarse el pago por webhook, genera el vale QR y permite validar la entrega física (`POST /api/orders/:id/validate-pickup`).
- **Modo Demo `$0.01 MXN` + vista rápida opcional:** permite probar cobros reales de 1 centavo o simular la confirmación desde navegador.

---

## Seguridad e idempotencia

- **Verificación criptográfica de webhooks:** `POST /api/webhooks/pey` valida la firma HMAC de **Standard Webhooks** (`standardwebhooks`) sobre el `rawBody` antes de `express.json()`.
- **Idempotencia atómica en SQLite:** cada confirmación se guarda en `processed_webhooks`; los reintentos regresan `200 OK` sin duplicar conciliación.
- **Privacidad de clientes:** no se almacenan CLABEs bancarias ni contraseñas; las llaves viven únicamente en variables de entorno del servidor.
- **Sandbox bloqueado en producción:** `/api/orders/:id/sandbox-confirm` responde `403 Forbidden` con API key activa.

---

## Cómo está hecho

```mermaid
flowchart LR
    Taller["🔧 Consola TallerYa"] -->|"Marca orden lista / Cobra CoDi"| API["⚙️ Express + Node 24"]
    Cliente["📱 Ticket del Cliente"] <-->|"SSE estatus + Vale QR"| API
    API <-->|"Órdenes + processed_webhooks"| DB[("🗄️ SQLite")]
    API -->|"POST /codi/pn o /codi/qr"| Pey["💳 API de pey"]
    Pey -->|"Cobra servicio (0% comisión)"| Banxico["🏦 Red CoDi® Banxico"]
    Pey -->|"Webhook firmado (HMAC)"| Webhook["🔐 POST /api/webhooks/pey"]
    Webhook --> DB
    Webhook -->|"order_paid -> Vale Entrega QR"| Taller
    Webhook -->|"order_paid -> Garantía activa"| Cliente
```

---

## Un cobro, paso a paso

```mermaid
sequenceDiagram
    actor M as Taller (Mostrador)
    participant T as TallerYa Server
    participant P as API de pey / CoDi®
    actor C as Cliente

    M->>T: Marca orden ORD-2081 lista y solicita cobro ($0.01 demo)
    T->>P: POST /codi/pn o POST /codi/qr (metadata orderId)
    P-->>T: Devuelve transactionId / qrString
    C->>P: Aprueba el pago en su app bancaria
    P->>T: POST /api/webhooks/pey (Standard Webhooks)
    T->>T: Valida HMAC + marca "paid" + genera Vale QR + Garantía
    T-->>M: SSE order_paid -> Lista para entregar en mostrador
    T-->>C: SSE order_paid -> Vale de Entrega QR activo
```

---

## Lo que sigue (Roadmap)

**Hoy en vivo:** órdenes técnicas, cobro real CoDi® Push y QR, Vale de Entrega QR, validador en mostrador e idempotencia.

1. **Aviso automático por WhatsApp:** notificación cuando el equipo o vehículo pasa a *Listo para entrega*.
2. **Evidencia fotográfica:** fotos de recepción y trabajo terminado adjuntas al folio.
3. **Aprobación de presupuesto adicional:** autorización de refacciones extra directo desde el celular.

---

## Documentación de pey

- Documentación oficial: https://docs.pey.mx
- Portal de comercio y webhooks: https://portal.pey.mx
- Portal del Hackatón México 2026: https://pey.build

---

## Textos listos para postular y entregar en `pey.build`

### Descripción del Proyecto (máx. 500 palabras)
**TallerYa** digitaliza las órdenes de reparación, talleres mecánicos y tintorerías en México para que el cliente pague su servicio al instante con **CoDi®** vía pey a **$0 comisiones** y obtenga su **Vale de Entrega QR + Garantía Digital**.

### Instrucciones para probar el Proyecto (máx. 1000 palabras)
1. Abre **TallerYa** con **Demo $0.01 MXN** encendido.
2. Elige cualquier orden lista en el panel izquierdo y cobra por **Código QR**, **Push** o **Simular pago (vista rápida)** a la derecha.
3. Observa cómo se libera el **Vale de Entrega QR** y presiona **Validar entrega en mostrador**; también puedes avanzar una orden *En taller* o probar **Idempotencia**.

### Declaración de componentes previos y de terceros (Sección 9)
Construido durante el Hackatón México 2026 usando librerías open-source estándar (`react`, `express`, `tailwindcss`, `lucide-react`, `qrcode`, `standardwebhooks`, `node:sqlite`).

---

## Autoría

Proyecto desarrollado para el **Hackatón México 2026** — creado por **Kelpie Alcalá**.
