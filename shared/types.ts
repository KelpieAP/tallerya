export type OrderStatus = 'in_workshop' | 'ready' | 'pending_pay' | 'paid' | 'delivered';
export type PeyMethod = 'pn' | 'qr';

export interface OrderLineItem {
  label: string;
  priceMxn: number;
}

export interface ServiceOrder {
  id: string;
  workshopId: string;
  folio: string;
  clientName: string;
  phoneNumber: string;
  itemLabel: string;
  diagnosisNote: string;
  warrantyDays: number;
  lineItems: OrderLineItem[];
  totalMxn: number;
  chargedAmountMxn: number | null;
  isDemoPesoMode: boolean;
  status: OrderStatus;
  peyMethod: PeyMethod | null;
  peyTransactionId: string | null;
  peyCodiId: string | null;
  peyQrId: string | null;
  peyQrDataUrl: string | null;
  numRef: string | null;
  pickupCode: string | null;
  pickupQrDataUrl: string | null;
  webhookDeliveries: number;
  idempotencyBlocked: number;
  paidAt: string | null;
  createdAt: string;
}

export interface WorkshopDashboard {
  id: string;
  name: string;
  category: string;
  city: string;
  orders: ServiceOrder[];
  totalCollectedMxn: number;
  readyCount: number;
  paidCount: number;
  savedCommissionMxn: number;
}

export interface SystemConfigStatus {
  peyMode: 'production' | 'sandbox';
  hasWebhookSecret: boolean;
  publicBaseUrl: string;
  webhookEndpoint: string;
  githubRepoUrl?: string;
}
