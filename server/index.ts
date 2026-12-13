import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { PeyClient } from './peyClient.js';
import type { PeyMethod, SystemConfigStatus } from '../shared/types.js';
import {
  confirmOrderPaymentIdempotently,
  createServiceOrder,
  ensureSeeded,
  findOrderForWebhook,
  getOrderById,
  getWorkshopDashboard,
  listWorkshopsSummary,
  markOrderChargeRequested,
  markOrderReady,
  resetWorkshop,
  validateCounterPickup,
} from './db.js';
import { workshopHub } from './events.js';

const PORT = Number(process.env.PORT || 3007);
const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const GITHUB_REPO_URL = (process.env.GITHUB_REPO_URL || '').trim();

const peyClient = new PeyClient({
  apiKey: process.env.PEY_API_KEY,
  webhookSecret: process.env.PEY_WEBHOOK_SECRET,
  bankAccountId: process.env.PEY_BANK_ACCOUNT_ID,
});

const app = express();
app.use(cors());

/**
 * 1. WEBHOOK OFICIAL DE PEY (Standard Webhooks)
 */
app.post(
  '/api/webhooks/pey',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body.toString('utf8')
      : typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body || {});

    try {
      const { verified, webhookId, payload } = peyClient.verifyWebhook(rawBody, req.headers);

      const metadataOrderId =
        payload.metadata && typeof payload.metadata.orderId === 'string'
          ? payload.metadata.orderId
          : undefined;

      const order = findOrderForWebhook({
        orderId: metadataOrderId,
        transactionId: payload.transactionId,
        qrId: payload.codiQrId || payload.id,
        numRef: payload.numRef,
      });

      if (!order) {
        res.status(200).json({ received: true, matched: false, webhookId });
        return;
      }

      const idempotencyKey = payload.transactionId
        ? `tx:${payload.transactionId}`
        : `wh:${webhookId}`;

      const result = await confirmOrderPaymentIdempotently({
        idempotencyKey,
        webhookId,
        transactionId: payload.transactionId,
        eventType: payload.type || 'codi.payment_received',
        orderId: order.id,
        rawPayload: rawBody,
      });

      if (result.isDuplicate) {
        if (result.order && result.workshop) {
          workshopHub.emit(result.order.workshopId, 'idempotency_blocked', {
            order: result.order,
            workshop: result.workshop,
          });
        }
        res.status(200).json({
          received: true,
          idempotentSkip: true,
          message: 'Orden ya conciliada previamente; duplicado ignorado.',
        });
        return;
      }

      if (result.order && result.workshop) {
        workshopHub.emit(result.order.workshopId, 'order_paid', {
          order: result.order,
          workshop: result.workshop,
          verified,
        });
      }

      res.status(200).json({
        received: true,
        verified,
        orderId: result.order?.id,
        status: result.order?.status,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Firma de webhook inválida';
      res.status(400).json({ error: msg });
    }
  }
);

app.use(express.json({ limit: '1mb' }));

/**
 * 2. CONFIGURACIÓN
 */
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'tallerya',
    peyMode: peyClient.isProduction ? 'production' : 'sandbox',
    hasWebhookSecret: peyClient.hasWebhookSecret,
  });
});

app.get('/api/config', (_req, res) => {
  const status: SystemConfigStatus = {
    peyMode: peyClient.isProduction ? 'production' : 'sandbox',
    hasWebhookSecret: peyClient.hasWebhookSecret,
    publicBaseUrl: PUBLIC_BASE_URL,
    webhookEndpoint: `${PUBLIC_BASE_URL}/api/webhooks/pey`,
    githubRepoUrl: GITHUB_REPO_URL || undefined,
  };
  res.json(status);
});

/**
 * 3. TALLERES Y ÓRDENES EN VIVO
 */
app.get('/api/workshops', (_req, res) => {
  res.json({ workshops: listWorkshopsSummary() });
});

app.get('/api/workshops/:id', (req, res) => {
  const workshop = getWorkshopDashboard(req.params.id);
  if (!workshop) {
    res.status(404).json({ error: 'Taller no encontrado.' });
    return;
  }
  res.json({ workshop });
});

app.get('/api/workshops/:id/stream', (req, res) => {
  const workshop = getWorkshopDashboard(req.params.id);
  if (!workshop) {
    res.status(404).json({ error: 'Taller no encontrado.' });
    return;
  }
  const unsubscribe = workshopHub.subscribe(workshop.id, res);
  req.on('close', unsubscribe);
});

app.post('/api/workshops/:id/orders', (req, res) => {
  const { clientName, phoneNumber, itemLabel, diagnosisNote, totalMxn } = req.body as {
    clientName?: string;
    phoneNumber?: string;
    itemLabel?: string;
    diagnosisNote?: string;
    totalMxn?: number;
  };
  const cleanPhone = (phoneNumber || '').replace(/\D/g, '').slice(-10);
  if (!clientName?.trim() || !itemLabel?.trim()) {
    res.status(400).json({ error: 'Ingresa cliente y equipo o servicio.' });
    return;
  }
  const order = createServiceOrder(req.params.id, {
    clientName: clientName.trim(),
    phoneNumber: /^[0-9]{10}$/.test(cleanPhone) ? cleanPhone : '5500000000',
    itemLabel: itemLabel.trim(),
    diagnosisNote: diagnosisNote?.trim() || 'Listo para entregar.',
    totalMxn: Number(totalMxn) || 350,
  });
  if (!order) {
    res.status(404).json({ error: 'Taller no encontrado.' });
    return;
  }
  const workshop = getWorkshopDashboard(order.workshopId)!;
  workshopHub.emit(order.workshopId, 'workshop_updated', { workshop });
  res.status(201).json({ order, workshop });
});

app.post('/api/workshops/:id/reset', async (req, res) => {
  const workshop = await resetWorkshop(req.params.id);
  if (!workshop) {
    res.status(404).json({ error: 'Taller no encontrado.' });
    return;
  }
  workshopHub.emit(workshop.id, 'workshop_updated', { workshop });
  res.json({ workshop });
});

app.post('/api/orders/:id/ready', (req, res) => {
  const order = markOrderReady(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Orden no encontrada.' });
    return;
  }
  const workshop = getWorkshopDashboard(order.workshopId)!;
  workshopHub.emit(order.workshopId, 'workshop_updated', { workshop });
  res.json({ order, workshop });
});

/**
 * 4. COBRAR ORDEN POR CODI (PUSH /codi/pn O QR /codi/qr)
 */
app.post('/api/orders/:id/pay', async (req, res) => {
  const order = getOrderById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Orden no encontrada.' });
    return;
  }
  if (order.status === 'paid' || order.status === 'delivered') {
    res.status(400).json({ error: 'Esta orden ya está pagada.' });
    return;
  }

  const workshop = getWorkshopDashboard(order.workshopId)!;
  const { peyMethod, phoneNumber, isDemoPesoMode } = req.body as {
    peyMethod?: PeyMethod;
    phoneNumber?: string;
    isDemoPesoMode?: boolean;
  };

  const method: PeyMethod = peyMethod === 'qr' ? 'qr' : 'pn';
  const useDemoPeso = Boolean(isDemoPesoMode);
  const amount = useDemoPeso ? 0.01 : order.totalMxn;
  const targetPhone = (phoneNumber || order.phoneNumber).replace(/\D/g, '').slice(-10);
  const numRef = String(Math.floor(1000000 + Math.random() * 8999999)).slice(0, 7);
  const concept = `${workshop.name} ${order.folio}`.slice(0, 40);

  try {
    if (method === 'pn') {
      const push = await peyClient.createPushNotification({
        amount,
        phoneNumber: targetPhone,
        concept,
        expiration: 360,
        numRef,
        metadata: { orderId: order.id, workshopId: workshop.id, folio: order.folio },
      });

      const updatedOrder = markOrderChargeRequested(order.id, {
        peyMethod: 'pn',
        phoneNumber: targetPhone,
        chargedAmountMxn: amount,
        isDemoPesoMode: useDemoPeso,
        peyTransactionId: push.transactionId,
        peyCodiId: push.codiId,
        numRef,
      })!;

      const updatedWorkshop = getWorkshopDashboard(workshop.id)!;
      workshopHub.emit(workshop.id, 'workshop_updated', { workshop: updatedWorkshop });
      res.json({ order: updatedOrder, workshop: updatedWorkshop });
      return;
    }

    const qr = await peyClient.createQrCharge({
      amount,
      concept,
      expiration: 600,
      numRef,
      metadata: { orderId: order.id, workshopId: workshop.id, folio: order.folio },
    });

    const updatedOrder = markOrderChargeRequested(order.id, {
      peyMethod: 'qr',
      chargedAmountMxn: amount,
      isDemoPesoMode: useDemoPeso,
      peyQrId: qr.id,
      peyQrDataUrl: qr.qrDataUrl,
      numRef,
    })!;

    const updatedWorkshop = getWorkshopDashboard(workshop.id)!;
    workshopHub.emit(workshop.id, 'workshop_updated', { workshop: updatedWorkshop });
    res.json({ order: updatedOrder, workshop: updatedWorkshop });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Error generando cobro CoDi' });
  }
});

/**
 * 5. POLLING + SANDBOX + DEMO CONFIRM + VALIDACIÓN MOSTRADOR + IDEMPOTENCIA
 */
app.post('/api/orders/:id/check-status', async (req, res) => {
  const order = getOrderById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Orden no encontrada.' });
    return;
  }
  if (order.status === 'paid' || order.status === 'delivered') {
    res.json({ paid: true, order, workshop: getWorkshopDashboard(order.workshopId) });
    return;
  }
  if (!peyClient.isProduction) {
    res.json({ paid: false, order });
    return;
  }

  try {
    const check =
      order.peyMethod === 'pn' && order.peyTransactionId
        ? await peyClient.checkPushTransactionStatus(order.peyTransactionId)
        : order.peyMethod === 'qr' && order.peyQrId
          ? await peyClient.checkQrTransactionStatus(order.peyQrId)
          : { paid: false };

    if (!check.paid) {
      res.json({ paid: false, order });
      return;
    }

    const txId = check.transactionId || order.peyTransactionId || `poll_${order.id}`;
    const result = await confirmOrderPaymentIdempotently({
      idempotencyKey: `tx:${txId}`,
      webhookId: `poll_${Date.now()}`,
      transactionId: txId,
      eventType: order.peyMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received',
      orderId: order.id,
      rawPayload: JSON.stringify(check.raw || { polled: true, txId }),
    });

    if (!result.isDuplicate && result.order && result.workshop) {
      workshopHub.emit(order.workshopId, 'order_paid', {
        order: result.order,
        workshop: result.workshop,
        verified: true,
      });
    }

    res.json({ paid: true, order: result.order, workshop: result.workshop });
  } catch {
    res.json({ paid: false, order });
  }
});

app.post('/api/orders/:id/sandbox-confirm', async (req, res) => {
  if (peyClient.isProduction) {
    res.status(403).json({
      error: 'Deshabilitado en producción. La orden se libera únicamente por webhook de pey.',
    });
    return;
  }
  const order = getOrderById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Orden no encontrada.' });
    return;
  }
  const txId = order.peyTransactionId || `01SBX${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
  const result = await confirmOrderPaymentIdempotently({
    idempotencyKey: `tx:${txId}`,
    webhookId: `msg_sbx_${crypto.randomBytes(4).toString('hex')}`,
    transactionId: txId,
    eventType: order.peyMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received',
    orderId: order.id,
    rawPayload: JSON.stringify({ transactionId: txId, sandbox: true, orderId: order.id }),
  });

  if (!result.isDuplicate && result.order && result.workshop) {
    workshopHub.emit(order.workshopId, 'order_paid', { order: result.order, workshop: result.workshop, verified: true });
  }
  res.json({ ok: true, order: result.order, workshop: result.workshop });
});

app.post('/api/orders/:id/demo-confirm', async (req, res) => {
  const order = getOrderById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Orden no encontrada.' });
    return;
  }
  const txId = order.peyTransactionId || `01DEMO${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
  const result = await confirmOrderPaymentIdempotently({
    idempotencyKey: `tx:${txId}`,
    webhookId: `msg_demo_${crypto.randomBytes(4).toString('hex')}`,
    transactionId: txId,
    eventType: order.peyMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received',
    orderId: order.id,
    rawPayload: JSON.stringify({ transactionId: txId, demoSimulated: true, orderId: order.id }),
  });

  if (!result.isDuplicate && result.order && result.workshop) {
    workshopHub.emit(order.workshopId, 'order_paid', { order: result.order, workshop: result.workshop, verified: true });
  }
  res.json({ ok: true, demoSimulated: true, order: result.order, workshop: result.workshop });
});

app.post('/api/orders/:id/validate-pickup', (req, res) => {
  const check = validateCounterPickup(req.params.id);
  if (!check.order) {
    res.status(404).json(check);
    return;
  }
  if (check.allowed && check.workshop) {
    workshopHub.emit(check.order.workshopId, 'workshop_updated', { workshop: check.workshop });
  }
  res.json(check);
});

app.post('/api/orders/:id/test-idempotency', async (req, res) => {
  const order = getOrderById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Orden no encontrada.' });
    return;
  }
  const txId = order.peyTransactionId || `tx_${order.id}`;
  const result = await confirmOrderPaymentIdempotently({
    idempotencyKey: `tx:${txId}`,
    webhookId: `replay_${Date.now()}`,
    transactionId: txId,
    eventType: order.peyMethod === 'qr' ? 'codi.qr.payment_received' : 'codi.pn.payment_received',
    orderId: order.id,
    rawPayload: JSON.stringify({ replayTest: true, transactionId: txId }),
  });
  if (result.order && result.workshop) {
    workshopHub.emit(order.workshopId, 'idempotency_blocked', { order: result.order, workshop: result.workshop });
  }
  res.json({ idempotentSkip: result.isDuplicate, order: result.order, workshop: result.workshop });
});

const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

await ensureSeeded();

app.listen(PORT, () => {
  console.log(`\n🔧 TallerYa corriendo en http://localhost:${PORT}`);
  console.log(`   • Modo CoDi:   ${peyClient.isProduction ? 'PRODUCCIÓN REAL (api.pey.mx)' : 'SANDBOX LOCAL (agrega PEY_API_KEY en .env para producción)'}`);
  console.log(`   • Webhook URL: ${PUBLIC_BASE_URL}/api/webhooks/pey\n`);
});
