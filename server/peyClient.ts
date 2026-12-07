import crypto from 'node:crypto';
import { Webhook } from 'standardwebhooks';
import QRCode from 'qrcode';

export interface PeyClientConfig {
  apiKey?: string;
  webhookSecret?: string;
  bankAccountId?: string;
  baseUrl?: string;
}

export interface CreatePushParams {
  amount: number;
  phoneNumber: string;
  concept: string;
  expiration?: number;
  numRef?: string;
  metadata?: Record<string, unknown>;
}

export interface CreatePushResult {
  mode: 'production' | 'sandbox';
  transactionId: string;
  codiId: string;
  expiration: number;
}

export interface CreateQrParams {
  amount: number;
  concept: string;
  expiration?: number;
  numRef?: string;
  metadata?: Record<string, unknown>;
}

export interface CreateQrResult {
  mode: 'production' | 'sandbox';
  id: string;
  qrString: string;
  qrDataUrl: string;
  expiration: number;
}

export interface PeyWebhookPayload {
  type: 'codi.pn.payment_received' | 'codi.qr.payment_received' | string;
  transactionId?: string;
  codiQrId?: string;
  id?: string;
  amount?: number;
  concept?: string;
  datePaid?: number;
  numRef?: string;
  bankAccountId?: string;
  metadata?: Record<string, unknown>;
}

export class PeyClient {
  private readonly apiKey: string;
  private readonly webhookSecret: string;
  private readonly bankAccountId?: string;
  private readonly baseUrl: string;

  constructor(config: PeyClientConfig) {
    this.apiKey = (config.apiKey || '').trim();
    this.webhookSecret = (config.webhookSecret || '').trim();
    this.bankAccountId = config.bankAccountId?.trim() || undefined;
    this.baseUrl = (config.baseUrl || 'https://api.pey.mx').replace(/\/+$/, '');
  }

  public get isProduction(): boolean {
    return this.apiKey.length > 0;
  }

  public get hasWebhookSecret(): boolean {
    return this.webhookSecret.length > 0;
  }

  public async createPushNotification(params: CreatePushParams): Promise<CreatePushResult> {
    const cleanPhone = params.phoneNumber.replace(/\D/g, '').slice(-10);
    if (!/^[0-9]{10}$/.test(cleanPhone)) {
      throw new Error('Ingresa un número celular mexicano de 10 dígitos (ej. 5512345678).');
    }

    const expiration = Math.max(360, Math.round(params.expiration ?? 360));
    const concept = sanitizeConcept(params.concept);
    const numRef = sanitizeNumRef(params.numRef);

    if (!this.isProduction) {
      const transactionId = `01SBX${crypto.randomBytes(10).toString('hex').toUpperCase()}`;
      const codiId = `${Date.now()}${Math.floor(1000000 + Math.random() * 8999999)}`.slice(0, 20);
      return { mode: 'sandbox', transactionId, codiId, expiration };
    }

    const body: Record<string, unknown> = {
      amount: Number(params.amount.toFixed(2)),
      phoneNumber: cleanPhone,
      concept,
      expiration,
      numRef,
    };

    if (this.bankAccountId) body.bankAccountId = this.bankAccountId;
    if (params.metadata) body.metadata = params.metadata;

    const res = await fetch(`${this.baseUrl}/codi/pn`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await parseResponseJson(res);
    if (!res.ok) {
      throw new Error(extractErrorMessage(data, `Error ${res.status} al enviar Push CoDi`));
    }

    return {
      mode: 'production',
      transactionId: String(data.transactionId || ''),
      codiId: String(data.codiId || ''),
      expiration,
    };
  }

  public async createQrCharge(params: CreateQrParams): Promise<CreateQrResult> {
    const expiration = Math.max(360, Math.round(params.expiration ?? 600));
    const concept = sanitizeConcept(params.concept);
    const numRef = sanitizeNumRef(params.numRef);

    if (!this.isProduction) {
      const id = `sbx_${crypto.randomBytes(5).toString('hex')}`;
      const qrString = JSON.stringify({
        TYP: 20,
        CRY: 'MXN',
        AMT: Number(params.amount.toFixed(2)),
        CON: concept,
        REF: numRef,
        ID: id,
        MODE: 'TALLERYA-LOCAL-TEST',
      });
      const qrDataUrl = await QRCode.toDataURL(qrString, {
        width: 300,
        margin: 2,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
      return { mode: 'sandbox', id, qrString, qrDataUrl, expiration };
    }

    const body: Record<string, unknown> = {
      amount: Number(params.amount.toFixed(2)),
      concept,
      expiration,
      numRef,
    };

    if (this.bankAccountId) body.bankAccountId = this.bankAccountId;
    if (params.metadata) body.metadata = params.metadata;

    const res = await fetch(`${this.baseUrl}/codi/qr`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await parseResponseJson(res);
    if (!res.ok) {
      throw new Error(extractErrorMessage(data, `Error ${res.status} al generar QR CoDi`));
    }

    const qrString = String(data.qrString || '');
    const qrDataUrl = qrString
      ? await QRCode.toDataURL(qrString, {
          width: 300,
          margin: 2,
          color: { dark: '#0F172A', light: '#FFFFFF' },
        })
      : '';

    return {
      mode: 'production',
      id: String(data.id || ''),
      qrString,
      qrDataUrl,
      expiration,
    };
  }

  public verifyWebhook(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>
  ): { verified: boolean; webhookId: string; payload: PeyWebhookPayload } {
    const normalized: Record<string, string> = {};
    for (const [k, v] of Object.entries(headers)) {
      if (typeof v === 'string') normalized[k.toLowerCase()] = v;
      else if (Array.isArray(v) && v.length > 0) normalized[k.toLowerCase()] = v[0];
    }

    const webhookId =
      normalized['webhook-id'] ||
      `wh_${crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`;

    if (this.hasWebhookSecret) {
      const wh = new Webhook(this.webhookSecret);
      const verifiedPayload = wh.verify(rawBody, normalized) as PeyWebhookPayload;
      return { verified: true, webhookId, payload: verifiedPayload };
    }

    const parsed = JSON.parse(rawBody) as PeyWebhookPayload;
    return { verified: !this.isProduction, webhookId, payload: parsed };
  }

  public async checkPushTransactionStatus(
    transactionId: string
  ): Promise<{ paid: boolean; transactionId?: string; raw?: Record<string, unknown> }> {
    if (!this.isProduction || !transactionId) return { paid: false };

    const res = await fetch(
      `${this.baseUrl}/transaction/${encodeURIComponent(transactionId)}`,
      {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: 'application/json',
        },
      }
    );
    if (!res.ok) return { paid: false };
    const data = await parseResponseJson(res);
    const status = String(data.status || '').toUpperCase();
    return {
      paid: status === 'PAID',
      transactionId: String(data.id || data.transactionId || transactionId),
      raw: data,
    };
  }

  public async checkQrTransactionStatus(
    qrId: string
  ): Promise<{ paid: boolean; transactionId?: string; raw?: unknown }> {
    if (!this.isProduction || !qrId) return { paid: false };

    const res = await fetch(
      `${this.baseUrl}/transaction/codi/qr/${encodeURIComponent(qrId)}`,
      {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: 'application/json',
        },
      }
    );
    if (!res.ok) return { paid: false };
    const text = await res.text();
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      return { paid: false };
    }

    const obj = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    const list = Array.isArray(parsed)
      ? (parsed as Record<string, unknown>[])
      : obj && Array.isArray(obj.items)
        ? (obj.items as Record<string, unknown>[])
        : obj && Array.isArray(obj.transactions)
          ? (obj.transactions as Record<string, unknown>[])
          : obj
            ? [obj]
            : [];

    const paidTx = list.find((item) => String(item.status || '').toUpperCase() === 'PAID');
    if (!paidTx) return { paid: false, raw: parsed };

    return {
      paid: true,
      transactionId: String(paidTx.id || paidTx.transactionId || qrId),
      raw: paidTx,
    };
  }
}

async function parseResponseJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return { raw: text };
  }
}

function extractErrorMessage(data: Record<string, unknown>, fallback: string): string {
  if (typeof data.message === 'string' && data.message) return data.message;
  if (typeof data.error === 'string' && data.error) return data.error;
  if (data.error && typeof data.error === 'object') {
    const nested = (data.error as Record<string, unknown>).message;
    if (typeof nested === 'string' && nested) return nested;
  }
  return fallback;
}

function sanitizeConcept(input: string): string {
  const clean = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s:#.\-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (clean || 'TallerYa CoDi').slice(0, 40);
}

function sanitizeNumRef(input?: string): string {
  const digits = (input || '').replace(/\D/g, '');
  if (digits.length > 0) return digits.slice(0, 7);
  return String(Math.floor(100000 + Math.random() * 899999));
}
