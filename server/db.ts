import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import QRCode from 'qrcode';
import type { OrderLineItem, OrderStatus, PeyMethod, ServiceOrder, WorkshopDashboard } from '../shared/types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'tallerya.db'));
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
CREATE TABLE IF NOT EXISTS workshops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  city TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  workshop_id TEXT NOT NULL,
  folio TEXT NOT NULL,
  client_name TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  item_label TEXT NOT NULL,
  diagnosis_note TEXT NOT NULL,
  warranty_days INTEGER NOT NULL DEFAULT 30,
  line_items_json TEXT NOT NULL,
  total_mxn REAL NOT NULL,
  charged_amount_mxn REAL,
  is_demo_peso_mode INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'ready',
  pey_method TEXT,
  pey_transaction_id TEXT,
  pey_codi_id TEXT,
  pey_qr_id TEXT,
  pey_qr_data_url TEXT,
  num_ref TEXT,
  pickup_code TEXT,
  pickup_qr_data_url TEXT,
  webhook_deliveries INTEGER NOT NULL DEFAULT 0,
  idempotency_blocked INTEGER NOT NULL DEFAULT 0,
  paid_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS processed_webhooks (
  idempotency_key TEXT PRIMARY KEY,
  webhook_id TEXT NOT NULL,
  transaction_id TEXT,
  event_type TEXT NOT NULL,
  order_id TEXT NOT NULL,
  raw_payload TEXT,
  processed_at TEXT NOT NULL
);
`);

interface WorkshopSeed {
  id: string;
  name: string;
  category: string;
  city: string;
  orders: Array<{
    folio: string;
    clientName: string;
    phone: string;
    itemLabel: string;
    diagnosisNote: string;
    warrantyDays: number;
    status: 'in_workshop' | 'ready' | 'paid';
    lineItems: OrderLineItem[];
  }>;
}

const WORKSHOPS_SEED: WorkshopSeed[] = [
  {
    id: 'fixcel-express',
    name: 'FixCel Express',
    category: 'Reparación de celulares',
    city: 'Del Valle, CDMX',
    orders: [
      {
        folio: 'ORD-2081',
        clientName: 'Andrea Salinas',
        phone: '5511223344',
        itemLabel: 'iPhone 13 · Cambio de pantalla OLED',
        diagnosisNote: 'Display reemplazado, Face ID probado al 100%',
        warrantyDays: 90,
        status: 'ready',
        lineItems: [
          { label: 'Módulo OLED original + sellado', priceMxn: 1450 },
          { label: 'Mano de obra y calibración', priceMxn: 400 },
        ],
      },
      {
        folio: 'ORD-2084',
        clientName: 'Luis Romero',
        phone: '5522334455',
        itemLabel: 'Samsung Galaxy S23 · Puerto USB-C',
        diagnosisNote: 'Limpieza profunda + reemplazo de flex de carga rápida',
        warrantyDays: 30,
        status: 'ready',
        lineItems: [
          { label: 'Sub-placa de carga USB-C', priceMxn: 480 },
          { label: 'Instalación y prueba 25W', priceMxn: 270 },
        ],
      },
      {
        folio: 'ORD-2089',
        clientName: 'Karla Ortiz',
        phone: '5533445566',
        itemLabel: 'MacBook Air M1 · Pasta térmica',
        diagnosisNote: 'En banco de pruebas térmicas (termina en 20 min)',
        warrantyDays: 30,
        status: 'in_workshop',
        lineItems: [
          { label: 'Mantenimiento interno + pasta térmica', priceMxn: 650 },
        ],
      },
      {
        folio: 'ORD-2074',
        clientName: 'Diego Luna',
        phone: '5544556677',
        itemLabel: 'iPad Air · Batería nueva',
        diagnosisNote: 'Carga completa verificada al 100%',
        warrantyDays: 90,
        status: 'paid',
        lineItems: [
          { label: 'Batería nueva + sellado', priceMxn: 1150 },
        ],
      },
    ],
  },
  {
    id: 'taller-ruta57',
    name: 'Taller Ruta 57',
    category: 'Mecánica y afinación',
    city: 'Querétaro, QRO',
    orders: [
      {
        folio: 'MEC-704',
        clientName: 'Fernando Cruz',
        phone: '4421223344',
        itemLabel: 'Mazda 3 2021 · Afinación mayor',
        diagnosisNote: 'Listo para entregar. Filtros, bujías iridium y escáner en verde.',
        warrantyDays: 60,
        status: 'ready',
        lineItems: [
          { label: 'Aceite sintético 5W-30 + filtro', priceMxn: 980 },
          { label: '4 bujías iridium + mano de obra', priceMxn: 1120 },
        ],
      },
      {
        folio: 'MEC-709',
        clientName: 'Paola Reyes',
        phone: '4422334455',
        itemLabel: 'Nissan Versa · Balatas delanteras',
        diagnosisNote: 'Rectificado de discos y cambio de balatas cerámicas listo.',
        warrantyDays: 45,
        status: 'ready',
        lineItems: [
          { label: 'Juego balatas cerámicas', priceMxn: 790 },
          { label: 'Rectificado y purga', priceMxn: 560 },
        ],
      },
      {
        folio: 'MEC-712',
        clientName: 'Óscar Téllez',
        phone: '4423445566',
        itemLabel: 'VW Tiguan · Revisión suspensión',
        diagnosisNote: 'En rampa de alineación.',
        warrantyDays: 30,
        status: 'in_workshop',
        lineItems: [{ label: 'Diagnóstico + alineación y balanceo', priceMxn: 650 }],
      },
      {
        folio: 'MEC-698',
        clientName: 'Claudia Mora',
        phone: '4424556677',
        itemLabel: 'Honda CR-V · Cambio de batería',
        diagnosisNote: 'Alternador verificado sin fallas.',
        warrantyDays: 365,
        status: 'paid',
        lineItems: [{ label: 'Batería AGM instalada', priceMxn: 2450 }],
      },
    ],
  },
  {
    id: 'tintoreria-limpio',
    name: 'Tintorería Limpio',
    category: 'Tintorería y sastrería',
    city: 'Contry, MTY',
    orders: [
      {
        folio: 'TIN-3310',
        clientName: 'Héctor Garza',
        phone: '8111223344',
        itemLabel: '2 Trajes + 3 Camisas ejecutivas',
        diagnosisNote: 'Lavado en seco y planchado al vapor en funda listos.',
        warrantyDays: 15,
        status: 'ready',
        lineItems: [
          { label: '2 trajes completos (lavado en seco)', priceMxn: 340 },
          { label: '3 camisas lavadas y planchadas', priceMxn: 150 },
        ],
      },
      {
        folio: 'TIN-3318',
        clientName: 'Valeria Lozano',
        phone: '8122334455',
        itemLabel: 'Vestido de noche + dobladillo',
        diagnosisNote: 'Ajuste de bastilla y vaporizado terminado.',
        warrantyDays: 15,
        status: 'ready',
        lineItems: [
          { label: 'Limpieza delicada', priceMxn: 280 },
          { label: 'Sastrería dobladillo fino', priceMxn: 190 },
        ],
      },
      {
        folio: 'TIN-3321',
        clientName: 'Raúl Cantú',
        phone: '8133445566',
        itemLabel: 'Edredón King Size pluma',
        diagnosisNote: 'En ciclo de secado suave.',
        warrantyDays: 15,
        status: 'in_workshop',
        lineItems: [{ label: 'Lavado edredón King Size', priceMxn: 310 }],
      },
      {
        folio: 'TIN-3302',
        clientName: 'Sofía Alanís',
        phone: '8144556677',
        itemLabel: 'Abrigo de lana largo',
        diagnosisNote: 'Listo en gancho #14.',
        warrantyDays: 15,
        status: 'paid',
        lineItems: [{ label: 'Lavado en seco abrigo', priceMxn: 240 }],
      },
    ],
  },
];

async function buildPickupQr(orderId: string, pickupCode: string): Promise<string> {
  return QRCode.toDataURL(
    JSON.stringify({ app: 'TallerYa', orderId, pickupCode, authorized: true }),
    { width: 220, margin: 1, color: { dark: '#0F172A', light: '#FFFFFF' } }
  );
}

async function seedWorkshop(w: WorkshopSeed): Promise<void> {
  db.prepare(
    'INSERT OR REPLACE INTO workshops (id, name, category, city) VALUES (?, ?, ?, ?)'
  ).run(w.id, w.name, w.category, w.city);

  const now = new Date().toISOString();
  for (let i = 0; i < w.orders.length; i++) {
    const o = w.orders[i];
    const id = `ord_${w.id}_${i + 1}`;
    const total = o.lineItems.reduce((a, li) => a + li.priceMxn, 0);
    const isPaid = o.status === 'paid';
    const pickupCode = isPaid ? `ENT-${w.id.slice(0, 3).toUpperCase()}-${20 + i}` : null;
    const pickupQr = isPaid && pickupCode ? await buildPickupQr(id, pickupCode) : null;

    db.prepare(
      `INSERT INTO orders
       (id, workshop_id, folio, client_name, phone_number, item_label, diagnosis_note,
        warranty_days, line_items_json, total_mxn, charged_amount_mxn, is_demo_peso_mode,
        status, pey_method, pickup_code, pickup_qr_data_url, webhook_deliveries, idempotency_blocked, paid_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      w.id,
      o.folio,
      o.clientName,
      o.phone,
      o.itemLabel,
      o.diagnosisNote,
      o.warrantyDays,
      JSON.stringify(o.lineItems),
      total,
      isPaid ? total : null,
      o.status,
      isPaid ? 'qr' : null,
      pickupCode,
      pickupQr,
      isPaid ? 1 : 0,
      isPaid ? now : null,
      now
    );
  }
}

export async function ensureSeeded(): Promise<void> {
  const row = db.prepare('SELECT COUNT(*) as c FROM workshops').get() as { c: number };
  if (row.c === 0) {
    for (const w of WORKSHOPS_SEED) {
      await seedWorkshop(w);
    }
  }
}

function mapOrder(row: Record<string, unknown>): ServiceOrder {
  let lineItems: OrderLineItem[] = [];
  try {
    lineItems = JSON.parse(String(row.line_items_json || '[]')) as OrderLineItem[];
  } catch {
    lineItems = [];
  }
  return {
    id: String(row.id),
    workshopId: String(row.workshop_id),
    folio: String(row.folio),
    clientName: String(row.client_name),
    phoneNumber: String(row.phone_number),
    itemLabel: String(row.item_label),
    diagnosisNote: String(row.diagnosis_note),
    warrantyDays: Number(row.warranty_days || 30),
    lineItems,
    totalMxn: Number(row.total_mxn),
    chargedAmountMxn: row.charged_amount_mxn !== null ? Number(row.charged_amount_mxn) : null,
    isDemoPesoMode: Boolean(row.is_demo_peso_mode),
    status: row.status as OrderStatus,
    peyMethod: (row.pey_method as PeyMethod | null) ?? null,
    peyTransactionId: (row.pey_transaction_id as string | null) ?? null,
    peyCodiId: (row.pey_codi_id as string | null) ?? null,
    peyQrId: (row.pey_qr_id as string | null) ?? null,
    peyQrDataUrl: (row.pey_qr_data_url as string | null) ?? null,
    numRef: (row.num_ref as string | null) ?? null,
    pickupCode: (row.pickup_code as string | null) ?? null,
    pickupQrDataUrl: (row.pickup_qr_data_url as string | null) ?? null,
    webhookDeliveries: Number(row.webhook_deliveries || 0),
    idempotencyBlocked: Number(row.idempotency_blocked || 0),
    paidAt: (row.paid_at as string | null) ?? null,
    createdAt: String(row.created_at),
  };
}

export function listWorkshopsSummary() {
  return db.prepare('SELECT id, name, category, city FROM workshops').all().map((r) => {
    const row = r as Record<string, unknown>;
    return {
      id: String(row.id),
      name: String(row.name),
      category: String(row.category),
      city: String(row.city),
    };
  });
}

export function getWorkshopDashboard(workshopId: string): WorkshopDashboard | null {
  const wRow = db.prepare('SELECT * FROM workshops WHERE id = ?').get(workshopId) as Record<string, unknown> | undefined;
  if (!wRow) return null;

  const rows = db
    .prepare('SELECT * FROM orders WHERE workshop_id = ? ORDER BY created_at DESC, id ASC')
    .all(workshopId) as Array<Record<string, unknown>>;
  const orders = rows.map(mapOrder);

  const paidOrders = orders.filter((o) => o.status === 'paid' || o.status === 'delivered');
  const totalCollectedMxn = round2(paidOrders.reduce((a, o) => a + o.totalMxn, 0));
  const savedCommissionMxn = round2(totalCollectedMxn * 0.036 + paidOrders.length * 4.5);

  return {
    id: String(wRow.id),
    name: String(wRow.name),
    category: String(wRow.category),
    city: String(wRow.city),
    orders,
    totalCollectedMxn,
    readyCount: orders.filter((o) => o.status === 'ready' || o.status === 'pending_pay').length,
    paidCount: paidOrders.length,
    savedCommissionMxn,
  };
}

export function getOrderById(orderId: string): ServiceOrder | null {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<string, unknown> | undefined;
  return row ? mapOrder(row) : null;
}

export function createServiceOrder(
  workshopId: string,
  input: { clientName: string; phoneNumber: string; itemLabel: string; diagnosisNote: string; totalMxn: number }
): ServiceOrder | null {
  const id = `ord_${crypto.randomBytes(4).toString('hex')}`;
  const folio = `${workshopId.slice(0, 3).toUpperCase()}-${Math.floor(4000 + Math.random() * 5900)}`;
  const now = new Date().toISOString();
  const total = round2(Math.max(50, input.totalMxn));
  const items: OrderLineItem[] = [{ label: input.itemLabel, priceMxn: total }];

  db.prepare(
    `INSERT INTO orders
     (id, workshop_id, folio, client_name, phone_number, item_label, diagnosis_note,
      warranty_days, line_items_json, total_mxn, is_demo_peso_mode, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 30, ?, ?, 1, 'ready', ?)`
  ).run(
    id,
    workshopId,
    folio,
    input.clientName,
    input.phoneNumber,
    input.itemLabel,
    input.diagnosisNote || 'Servicio concluido y listo para entregar.',
    JSON.stringify(items),
    total,
    now
  );

  return getOrderById(id);
}

export function markOrderReady(orderId: string): ServiceOrder | null {
  db.prepare("UPDATE orders SET status = 'ready' WHERE id = ? AND status = 'in_workshop'").run(orderId);
  return getOrderById(orderId);
}

export function markOrderChargeRequested(
  orderId: string,
  fields: {
    peyMethod: PeyMethod;
    phoneNumber?: string;
    chargedAmountMxn: number;
    isDemoPesoMode: boolean;
    peyTransactionId?: string;
    peyCodiId?: string;
    peyQrId?: string;
    peyQrDataUrl?: string;
    numRef: string;
  }
): ServiceOrder | null {
  db.prepare(
    `UPDATE orders
     SET status = 'pending_pay',
         pey_method = ?,
         phone_number = COALESCE(?, phone_number),
         charged_amount_mxn = ?,
         is_demo_peso_mode = ?,
         pey_transaction_id = COALESCE(?, pey_transaction_id),
         pey_codi_id = COALESCE(?, pey_codi_id),
         pey_qr_id = COALESCE(?, pey_qr_id),
         pey_qr_data_url = COALESCE(?, pey_qr_data_url),
         num_ref = ?
     WHERE id = ? AND status IN ('in_workshop', 'ready', 'pending_pay')`
  ).run(
    fields.peyMethod,
    fields.phoneNumber ?? null,
    fields.chargedAmountMxn,
    fields.isDemoPesoMode ? 1 : 0,
    fields.peyTransactionId ?? null,
    fields.peyCodiId ?? null,
    fields.peyQrId ?? null,
    fields.peyQrDataUrl ?? null,
    fields.numRef,
    orderId
  );
  return getOrderById(orderId);
}

export function findOrderForWebhook(params: {
  orderId?: string;
  transactionId?: string;
  qrId?: string;
  numRef?: string;
}): ServiceOrder | null {
  if (params.orderId) {
    const o = getOrderById(params.orderId);
    if (o) return o;
  }
  if (params.transactionId) {
    const row = db
      .prepare('SELECT * FROM orders WHERE pey_transaction_id = ? LIMIT 1')
      .get(params.transactionId) as Record<string, unknown> | undefined;
    if (row) return mapOrder(row);
  }
  if (params.qrId) {
    const row = db
      .prepare('SELECT * FROM orders WHERE pey_qr_id = ? LIMIT 1')
      .get(params.qrId) as Record<string, unknown> | undefined;
    if (row) return mapOrder(row);
  }
  if (params.numRef) {
    const row = db
      .prepare('SELECT * FROM orders WHERE num_ref = ? LIMIT 1')
      .get(params.numRef) as Record<string, unknown> | undefined;
    if (row) return mapOrder(row);
  }
  return null;
}

export async function confirmOrderPaymentIdempotently(params: {
  idempotencyKey: string;
  webhookId: string;
  transactionId?: string;
  eventType: string;
  orderId: string;
  rawPayload: string;
}): Promise<{ isDuplicate: boolean; order: ServiceOrder | null; workshop: WorkshopDashboard | null }> {
  const existing = db
    .prepare('SELECT idempotency_key FROM processed_webhooks WHERE idempotency_key = ?')
    .get(params.idempotencyKey);

  if (existing) {
    db.prepare(
      'UPDATE orders SET webhook_deliveries = webhook_deliveries + 1, idempotency_blocked = idempotency_blocked + 1 WHERE id = ?'
    ).run(params.orderId);
    const order = getOrderById(params.orderId);
    return {
      isDuplicate: true,
      order,
      workshop: order ? getWorkshopDashboard(order.workshopId) : null,
    };
  }

  const current = getOrderById(params.orderId);
  if (!current) return { isDuplicate: false, order: null, workshop: null };

  const pickupCode = current.pickupCode || `ENT-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const pickupQr = current.pickupQrDataUrl || (await buildPickupQr(current.id, pickupCode));
  const nowIso = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE;');
  try {
    db.prepare(
      `INSERT INTO processed_webhooks
       (idempotency_key, webhook_id, transaction_id, event_type, order_id, raw_payload, processed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      params.idempotencyKey,
      params.webhookId,
      params.transactionId ?? null,
      params.eventType,
      params.orderId,
      params.rawPayload,
      nowIso
    );

    db.prepare(
      `UPDATE orders
       SET status = CASE WHEN status = 'delivered' THEN 'delivered' ELSE 'paid' END,
           pey_transaction_id = COALESCE(?, pey_transaction_id),
           pickup_code = ?,
           pickup_qr_data_url = ?,
           webhook_deliveries = webhook_deliveries + 1,
           paid_at = COALESCE(paid_at, ?)
       WHERE id = ?`
    ).run(params.transactionId ?? null, pickupCode, pickupQr, nowIso, params.orderId);

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  const updated = getOrderById(params.orderId)!;
  return {
    isDuplicate: false,
    order: updated,
    workshop: getWorkshopDashboard(updated.workshopId),
  };
}

export function validateCounterPickup(orderId: string): {
  allowed: boolean;
  reason: string;
  order: ServiceOrder | null;
  workshop: WorkshopDashboard | null;
} {
  const order = getOrderById(orderId);
  if (!order) {
    return { allowed: false, reason: 'ORDEN NO ENCONTRADA', order: null, workshop: null };
  }
  if (order.status === 'paid' || order.status === 'delivered') {
    if (order.status === 'paid') {
      db.prepare("UPDATE orders SET status = 'delivered' WHERE id = ?").run(order.id);
    }
    const updated = getOrderById(order.id)!;
    return {
      allowed: true,
      reason: `ENTREGA AUTORIZADA · Vale ${updated.pickupCode} · Garantía ${updated.warrantyDays} días activa`,
      order: updated,
      workshop: getWorkshopDashboard(updated.workshopId),
    };
  }
  return {
    allowed: false,
    reason: `ENTREGA BLOQUEADA · Saldo pendiente de $${order.totalMxn.toFixed(2)} MXN`,
    order,
    workshop: getWorkshopDashboard(order.workshopId),
  };
}

export async function resetWorkshop(workshopId: string): Promise<WorkshopDashboard | null> {
  const seed = WORKSHOPS_SEED.find((w) => w.id === workshopId);
  if (!seed) return null;

  db.prepare('DELETE FROM processed_webhooks WHERE order_id IN (SELECT id FROM orders WHERE workshop_id = ?)').run(workshopId);
  db.prepare('DELETE FROM orders WHERE workshop_id = ?').run(workshopId);
  await seedWorkshop(seed);
  return getWorkshopDashboard(workshopId);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
