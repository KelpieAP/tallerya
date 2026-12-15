import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Loader2,
  Printer,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wrench,
  X,
} from 'lucide-react';
import type {
  PeyMethod,
  ServiceOrder,
  SystemConfigStatus,
  WorkshopDashboard,
} from '../shared/types';
import { LegalModal } from './components/LegalModals';
import { ProjectStorySection } from './components/ProjectStorySection';
import { CompactMenu } from './components/CompactMenu';
import { RevealSection } from './components/RevealSection';
import { ReceiptModal } from './components/ReceiptModal';

const fmtMxn = (n: number) =>
  `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

interface WorkshopSummary {
  id: string;
  name: string;
  category: string;
  city: string;
}

export default function App() {
  const [config, setConfig] = useState<SystemConfigStatus | null>(null);
  const [workshops, setWorkshops] = useState<WorkshopSummary[]>([]);
  const [activeWorkshopId, setActiveWorkshopId] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('taller') || 'fixcel-express';
  });
  const [standaloneOrderId, setStandaloneOrderId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('vista') === 'cliente' ? params.get('orden') : null;
  });

  const [workshop, setWorkshop] = useState<WorkshopDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoPesoMode, setIsDemoPesoMode] = useState(true);

  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [peyMethod, setPeyMethod] = useState<PeyMethod>('qr');
  const [phoneInput, setPhoneInput] = useState('');
  const [charging, setCharging] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [confirmingDemo, setConfirmingDemo] = useState(false);
  const [counterMsg, setCounterMsg] = useState<{ allowed: boolean; reason: string } | null>(null);
  const [validating, setValidating] = useState(false);
  const [testingIdemp, setTestingIdemp] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newClient, setNewClient] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newItem, setNewItem] = useState('');
  const [newDiag, setNewDiag] = useState('');
  const [newTotal, setNewTotal] = useState('450');
  const [creatingOrder, setCreatingOrder] = useState(false);

  const [legalModal, setLegalModal] = useState<'privacy' | 'howto' | 'code' | null>(null);
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast((curr) => (curr?.text === text ? null : curr)), 4200);
  };

  useEffect(() => {
    fetch('/api/config')
      .then((r) => r.json())
      .then((c: SystemConfigStatus) => setConfig(c))
      .catch(() => null);

    fetch('/api/workshops')
      .then((r) => r.json())
      .then((d: { workshops: WorkshopSummary[] }) => setWorkshops(d.workshops))
      .catch(() => null);
  }, []);

  useEffect(() => {
    setLoading(true);
    setCounterMsg(null);
    setPushError(null);

    fetch(`/api/workshops/${activeWorkshopId}`)
      .then((r) => r.json())
      .then((d: { workshop?: WorkshopDashboard }) => {
        if (d.workshop) {
          setWorkshop(d.workshop);
          const firstReady = d.workshop.orders.find(
            (o) => o.status === 'ready' || o.status === 'pending_pay'
          );
          setSelectedOrderId(firstReady?.id || d.workshop.orders[0]?.id || '');
        }
      })
      .finally(() => setLoading(false));

    const es = new EventSource(`/api/workshops/${activeWorkshopId}/stream`);
    es.addEventListener('workshop_updated', (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as { workshop: WorkshopDashboard };
      setWorkshop(data.workshop);
    });
    es.addEventListener('order_paid', (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as {
        order: ServiceOrder;
        workshop: WorkshopDashboard;
      };
      setWorkshop(data.workshop);
      showToast('ok', `Orden ${data.order.folio} liquidada vía CoDi · Vale QR listo`);
    });
    es.addEventListener('idempotency_blocked', (ev) => {
      const data = JSON.parse((ev as MessageEvent).data) as { workshop: WorkshopDashboard };
      setWorkshop(data.workshop);
      showToast('ok', 'Webhook duplicado bloqueado por idempotencia.');
    });

    return () => es.close();
  }, [activeWorkshopId]);

  const activeOrder =
    workshop && standaloneOrderId
      ? workshop.orders.find((o) => o.id === standaloneOrderId) || workshop.orders[0] || null
      : workshop?.orders.find((o) => o.id === selectedOrderId) || workshop?.orders[0] || null;

  useEffect(() => {
    if (activeOrder) {
      setPhoneInput(activeOrder.phoneNumber);
      setCounterMsg(null);
      setPushError(null);
    }
  }, [activeOrder?.id]);

  useEffect(() => {
    if (!activeOrder || activeOrder.status !== 'pending_pay' || config?.peyMode !== 'production') {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${activeOrder.id}/check-status`, { method: 'POST' });
        if (!res.ok) return;
        const data = (await res.json()) as { paid?: boolean; workshop?: WorkshopDashboard };
        if (data.paid && data.workshop) setWorkshop(data.workshop);
      } catch {
        // ignore
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [activeOrder?.id, activeOrder?.status, config?.peyMode]);

  const selectWorkshop = (id: string) => {
    setActiveWorkshopId(id);
    const url = new URL(window.location.href);
    url.searchParams.set('taller', id);
    window.history.replaceState({}, '', url.toString());
  };

  const handleMarkReady = async (orderId: string) => {
    const res = await fetch(`/api/orders/${orderId}/ready`, { method: 'POST' });
    const data = (await res.json()) as { workshop?: WorkshopDashboard };
    if (data.workshop) setWorkshop(data.workshop);
    showToast('ok', 'Orden marcada como Lista para entrega.');
  };

  const handlePayOrder = async (override?: PeyMethod) => {
    if (!activeOrder) return;
    const chosen = override || peyMethod;
    if (chosen === 'pn' && phoneInput.replace(/\D/g, '').length < 10) {
      showToast('err', 'Ingresa celular a 10 dígitos para enviar el Push CoDi.');
      return;
    }

    setCharging(true);
    setPushError(null);
    try {
      const res = await fetch(`/api/orders/${activeOrder.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          peyMethod: chosen,
          phoneNumber: phoneInput,
          isDemoPesoMode,
        }),
      });
      const data = (await res.json()) as { workshop?: WorkshopDashboard; error?: string };
      if (!res.ok) throw new Error(data.error || 'Error generando cobro CoDi');
      if (data.workshop) setWorkshop(data.workshop);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error generando cobro CoDi';
      if (chosen === 'pn') setPushError(msg);
      else showToast('err', msg);
    } finally {
      setCharging(false);
    }
  };

  const handleDemoConfirm = async () => {
    if (!activeOrder) return;
    setConfirmingDemo(true);
    try {
      const res = await fetch(`/api/orders/${activeOrder.id}/demo-confirm`, { method: 'POST' });
      const data = (await res.json()) as { workshop?: WorkshopDashboard; error?: string };
      if (!res.ok) throw new Error(data.error || 'Error confirmando orden');
      if (data.workshop) setWorkshop(data.workshop);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error confirmando orden');
    } finally {
      setConfirmingDemo(false);
    }
  };

  const handleValidatePickup = async () => {
    if (!activeOrder) return;
    setValidating(true);
    try {
      const res = await fetch(`/api/orders/${activeOrder.id}/validate-pickup`, { method: 'POST' });
      const data = (await res.json()) as {
        allowed: boolean;
        reason: string;
        workshop?: WorkshopDashboard;
      };
      setCounterMsg({ allowed: data.allowed, reason: data.reason });
      if (data.workshop) setWorkshop(data.workshop);
    } finally {
      setValidating(false);
    }
  };

  const handleTestIdempotency = async () => {
    if (!activeOrder) return;
    setTestingIdemp(true);
    try {
      await fetch(`/api/orders/${activeOrder.id}/test-idempotency`, { method: 'POST' });
    } finally {
      setTestingIdemp(false);
    }
  };

  const handleCreateOrder = async () => {
    if (!workshop || !newClient.trim() || !newItem.trim()) return;
    setCreatingOrder(true);
    try {
      const res = await fetch(`/api/workshops/${workshop.id}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: newClient.trim(),
          phoneNumber: newPhone,
          itemLabel: newItem.trim(),
          diagnosisNote: newDiag.trim(),
          totalMxn: Number(newTotal) || 450,
        }),
      });
      const data = (await res.json()) as {
        order?: ServiceOrder;
        workshop?: WorkshopDashboard;
        error?: string;
      };
      if (!res.ok || !data.order) throw new Error(data.error || 'Error creando orden');
      if (data.workshop) setWorkshop(data.workshop);
      setSelectedOrderId(data.order.id);
      setShowAddModal(false);
      setNewClient('');
      setNewPhone('');
      setNewItem('');
      setNewDiag('');
      showToast('ok', `Orden ${data.order.folio} registrada.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Error creando orden');
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleReset = async () => {
    if (!workshop) return;
    setResetting(true);
    try {
      const res = await fetch(`/api/workshops/${workshop.id}/reset`, { method: 'POST' });
      const data = (await res.json()) as { workshop?: WorkshopDashboard };
      if (data.workshop) {
        setWorkshop(data.workshop);
        const firstReady = data.workshop.orders.find((o) => o.status === 'ready');
        setSelectedOrderId(firstReady?.id || data.workshop.orders[0]?.id || '');
        showToast('ok', 'Órdenes del taller reiniciadas.');
      }
    } finally {
      setResetting(false);
    }
  };

  if (standaloneOrderId && workshop && activeOrder) {
    const isPaid = activeOrder.status === 'paid' || activeOrder.status === 'delivered';
    return (
      <div className="blueprint-grid min-h-screen px-4 py-6 text-[#0F172A]">
        {toast && (
          <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[80] pointer-events-auto rounded-xl border border-[#93C5FD] bg-white px-4 py-3 text-xs font-semibold shadow-lg">
            {toast.text}
          </div>
        )}
        <div className="mx-auto max-w-md space-y-5">
          <div className="rounded-2xl border border-[#93C5FD] bg-white p-6 shadow-xl">
            <span className="font-mono text-xs font-bold text-[#1D4ED8]">{activeOrder.folio} · {workshop.name}</span>
            <h1 className="mt-1 text-2xl font-bold">{activeOrder.itemLabel}</h1>
            <p className="mt-1 text-xs text-slate-500">Cliente: <strong>{activeOrder.clientName}</strong> · Garantía {activeOrder.warrantyDays} días</p>
            <div className="mt-4 space-y-1.5 rounded-xl border border-[#DCE8FA] bg-[#F2F7FF] p-3.5 text-xs">
              {activeOrder.lineItems.map((li, idx) => (
                <div key={idx} className="flex justify-between">
                  <span className="text-slate-600">{li.label}</span>
                  <span className="font-mono font-bold">${li.priceMxn}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-[#BFDBFE] pt-2 font-bold">
                <span>Total</span>
                <span className="text-[#1D4ED8]">${(isDemoPesoMode ? 0.01 : activeOrder.totalMxn).toFixed(2)} MXN</span>
              </div>
            </div>
            {isPaid ? (
              <div className="mt-5 rounded-xl bg-[#1D4ED8] p-5 text-center text-white">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-300" />
                <p className="mt-2 text-lg font-bold">Vale de Entrega Activo</p>
                {activeOrder.pickupQrDataUrl && <img src={activeOrder.pickupQrDataUrl} alt="Vale QR" className="mx-auto mt-3 h-40 w-40 rounded-xl bg-white p-2" />}
              </div>
            ) : activeOrder.status === 'pending_pay' ? (
              <div className="mt-5 space-y-3 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] p-4 text-center">
                {activeOrder.peyQrDataUrl && <img src={activeOrder.peyQrDataUrl} alt="QR CoDi" className="mx-auto h-44 w-44 rounded-xl bg-white p-1.5" />}
                <button type="button" disabled={confirmingDemo} onClick={() => void handleDemoConfirm()} className="w-full cursor-pointer rounded-xl border border-emerald-600 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-900">
                  Simular pago (vista rápida)
                </button>
              </div>
            ) : (
              <button type="button" disabled={charging} onClick={() => void handlePayOrder('qr')} className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] py-3.5 text-sm font-bold text-white">
                <QrCode className="h-4 w-4" /> Pagar con QR CoDi (${(isDemoPesoMode ? 0.01 : activeOrder.totalMxn).toFixed(2)})
              </button>
            )}
          </div>
          <div className="space-y-2 text-center text-[11px] text-slate-500">
            <button type="button" onClick={() => { setStandaloneOrderId(null); const u = new URL(window.location.href); u.searchParams.delete('vista'); u.searchParams.delete('orden'); window.history.replaceState({}, '', u.toString()); }} className="cursor-pointer font-bold text-[#1D4ED8] underline">
              ← Volver al mostrador completo
            </button>
            <p>Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por <strong>Kelpie Alcalá</strong>.</p>
            <button type="button" onClick={() => setLegalModal('privacy')} className="cursor-pointer underline">Aviso de Privacidad</button>
          </div>
        </div>
        {legalModal && <LegalModal mode={legalModal} githubRepoUrl={config?.githubRepoUrl} onClose={() => setLegalModal(null)} />}

      {showReceiptModal && workshop && activeOrder && (
        <ReceiptModal
          onClose={() => setShowReceiptModal(false)}
          accentColor="#1D4ED8"
          badgeText="VALE DE ENTREGA Y GARANTÍA DIGITAL · CODI®"
          title={workshop.name}
          subtitle={`${workshop.category} · ${workshop.city}`}
          folio={`${activeOrder.folio} · Vale ${activeOrder.pickupCode || 'LIBERADO'}`}
          rows={[
            { label: 'Cliente', value: activeOrder.clientName, bold: true },
            { label: 'Equipo / Servicio', value: activeOrder.itemLabel },
            { label: 'Garantía digital', value: `${activeOrder.warrantyDays} días` },
            { label: 'Comisión bancaria', value: '$0.00 MXN' },
          ]}
          items={activeOrder.lineItems.map((li) => ({
            label: li.label,
            amount: fmtMxn(li.priceMxn),
          }))}
          totalLabel="Total del servicio"
          totalValue={`${fmtMxn(activeOrder.totalMxn)} MXN`}
          demoNote={
            activeOrder.chargedAmountMxn === 0.01
              ? 'Modo Demo Jurado: cobro real enviado a Banxico CoDi® por $0.01 MXN'
              : undefined
          }
          qrDataUrl={activeOrder.pickupQrDataUrl}
          qrCaption={`Vale QR de garantía · ${activeOrder.pickupCode || ''}`}
        />
      )}
      </div>
    );
  }

  const isPaidSelected = activeOrder && (activeOrder.status === 'paid' || activeOrder.status === 'delivered');
  const stageIdx = !activeOrder
    ? 0
    : activeOrder.status === 'delivered'
      ? 3
      : activeOrder.status === 'paid' || activeOrder.status === 'ready' || activeOrder.status === 'pending_pay'
        ? 2
        : 1;

  return (
    <div className="blueprint-grid min-h-screen text-[#0F172A]">
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-[80] pointer-events-auto max-w-sm rounded-xl border border-[#93C5FD] bg-white px-4 py-3 text-xs font-semibold shadow-lg">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${toast.type === 'ok' ? 'bg-emerald-600' : 'bg-[#EA580C]'}`} />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Technical Blueprint Header */}
      <header className="sticky top-0 z-30 border-b border-[#C7DAFA] bg-[#F2F7FF]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-10">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
              <Wrench className="h-4 w-4" />
            </div>
            <span className="text-xl font-bold tracking-tight">TallerYa</span>
            {activeOrder && (
              <span className="hidden rounded-md bg-[#DBEAFE] px-2.5 py-1 font-mono text-xs font-semibold text-[#1D4ED8] sm:inline">
                ORDEN {activeOrder.folio}
              </span>
            )}
          </div>

          <div className="flex items-center gap-5 text-xs font-semibold">
            <a href="#diagnostico-mesa" className="hidden hover:text-[#1D4ED8] sm:inline">Diagnóstico</a>
            <a href="#vale-garantia" className="hidden hover:text-[#1D4ED8] sm:inline">Garantía QR</a>
            <CompactMenu
              isDemoPesoMode={isDemoPesoMode}
              onToggleDemoPeso={() => {
                setIsDemoPesoMode((v) => {
                  const next = !v;
                  showToast('ok', next ? 'Modo Jurado ($0.01 MXN) activado.' : 'Modo Monto Real activado.');
                  return next;
                });
              }}
              peyMode={config?.peyMode}
              videoUrl="https://youtu.be/p7NxPau721k"
              githubRepoUrl={config?.githubRepoUrl}
              onNewOrder={() => setShowAddModal(true)}
              onReset={workshop ? () => void handleReset() : undefined}
              resetting={resetting}
              onOpenHowTo={() => setLegalModal('howto')}
              onOpenCode={() => setLegalModal('code')}
              onOpenPrivacy={() => setLegalModal('privacy')}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-5 py-10 sm:px-10">
        {/* Hero */}
        <section className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="font-mono text-xs font-bold text-[#1D4ED8]">
              TALLER DE SERVICIO · {workshop?.name?.toUpperCase() || 'DIAGNÓSTICO DIGITAL'}
            </div>
            <h1 className="mt-1.5 text-4xl leading-[1.05] font-bold sm:text-5xl">
              Aprueba el presupuesto y libera tu equipo con CoDi®.
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {workshops.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => selectWorkshop(w.id)}
                className={`cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-bold transition ${
                  w.id === activeWorkshopId
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                    : 'border-[#93C5FD] bg-white text-slate-700 hover:bg-[#EFF6FF]'
                }`}
              >
                {w.name}
              </button>
            ))}
          </div>
        </section>

        {/* 4-Stage Horizontal Repair Stepper */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { num: '01 · RECIBIDO', label: 'Recibido' },
            { num: '02 · REVISIÓN', label: 'Diagnóstico' },
            { num: '03 · COBRO CODI®', label: 'Listo para pago' },
            { num: '04 · ENTREGA', label: 'Entregado' },
          ].map((s, idx) => {
            const done = idx < stageIdx;
            const current = idx === stageIdx;
            return (
              <div
                key={s.num}
                className={`rounded-xl border bg-white p-4 transition ${
                  current
                    ? 'step-active-pulse border-2 border-[#1D4ED8] bg-[#EFF6FF]'
                    : done
                      ? 'border-[#2563EB] bg-[#EFF6FF]/70'
                      : 'border-[#BFDBFE]'
                }`}
              >
                <div className={`font-mono text-[11px] font-bold ${current || done ? 'text-[#1D4ED8]' : 'text-slate-400'}`}>
                  {s.num}
                </div>
                <strong className={`mt-1 block text-base ${current || done ? 'text-[#0F172A]' : 'text-slate-400'}`}>
                  {s.label}
                </strong>
              </div>
            );
          })}
        </div>

        {loading || !workshop ? (
          <div className="flex h-80 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#1D4ED8]" />
          </div>
        ) : (
          <>
            {/* Service Bench: Left Diagnostic Breakdown & Orders | Right Perforated Vale QR de Garantía */}
            <RevealSection>
              <div id="diagnostico-mesa" className="grid items-start gap-7 lg:grid-cols-12">
                {/* Left 7 Cols */}
                <div className="space-y-6 lg:col-span-7">
                  {activeOrder && (
                    <div className="rounded-2xl border border-[#93C5FD] bg-white p-6 shadow-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE8FA] pb-4">
                        <div>
                          <span className="font-mono text-xs font-bold text-[#1D4ED8]">
                            DESGLOSE TÉCNICO · {activeOrder.folio}
                          </span>
                          <h2 className="text-xl font-bold">{activeOrder.itemLabel}</h2>
                          <p className="text-xs text-slate-500">{activeOrder.diagnosisNote}</p>
                        </div>
                        <a
                          href={`/?taller=${encodeURIComponent(workshop.id)}&orden=${encodeURIComponent(activeOrder.id)}&vista=cliente`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#93C5FD] bg-[#F2F7FF] px-3 py-1.5 text-xs font-bold text-[#1D4ED8]"
                        >
                          Vista cliente <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      <div className="mt-4 divide-y divide-slate-100 text-sm">
                        {activeOrder.lineItems.map((li, i) => (
                          <div key={i} className="flex justify-between py-2.5">
                            <span className="text-slate-600">{li.label}</span>
                            <strong className="font-mono">{fmtMxn(li.priceMxn)}</strong>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2 border-t border-[#DCE8FA] pt-3">
                        <div>
                          <strong className="text-base">Total del servicio</strong>
                          {(isPaidSelected ? activeOrder.chargedAmountMxn === 0.01 : isDemoPesoMode) && (
                            <div className="mt-1 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                              Modo Demo Jurado · Cobro CoDi®: $0.01 MXN
                            </div>
                          )}
                        </div>
                        <strong className="font-mono text-2xl text-[#1D4ED8]">
                          {fmtMxn(activeOrder.totalMxn)} MXN
                        </strong>
                      </div>
                    </div>
                  )}

                  {/* Orders Switcher Table */}
                  <div className="overflow-hidden rounded-2xl border border-[#93C5FD] bg-white">
                    <div className="flex items-center justify-between border-b border-[#DCE8FA] px-5 py-3.5 text-sm font-bold">
                      <span>Órdenes en taller ({workshop.orders.length})</span>
                      <span className="font-mono text-xs text-[#1D4ED8]">Cobrado: ${workshop.totalCollectedMxn.toLocaleString('es-MX')}</span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {workshop.orders.map((o) => {
                        const paid = o.status === 'paid' || o.status === 'delivered';
                        return (
                          <div
                            key={o.id}
                            onClick={() => setSelectedOrderId(o.id)}
                            className={`flex cursor-pointer flex-wrap items-center justify-between gap-2 px-5 py-3.5 ${
                              activeOrder?.id === o.id ? 'bg-[#EFF6FF]' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-[#1D4ED8]">{o.folio}</span>
                                <span className="text-xs font-bold">{o.itemLabel}</span>
                              </div>
                              <div className="text-[11px] text-slate-500">{o.clientName}</div>
                            </div>
                            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                              <span className="font-mono text-xs font-bold">{fmtMxn(o.totalMxn)}</span>
                              {o.status === 'in_workshop' ? (
                                <button type="button" onClick={() => void handleMarkReady(o.id)} className="cursor-pointer rounded-lg bg-[#EA580C] px-2.5 py-1 text-[11px] font-bold text-white">
                                  Marcar listo
                                </button>
                              ) : (
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${paid ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-[#1D4ED8]'}`}>
                                  {o.status === 'delivered' ? 'Entregado ✓' : paid ? 'Pagado ✓' : 'Por cobrar'}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Perforated Vale QR de Garantía + CoDi Checkout */}
                <aside id="vale-garantia" className="lg:sticky lg:top-24 lg:col-span-5">
                  {activeOrder && (
                    <div className="rounded-2xl border-2 border-dashed border-[#1D4ED8] bg-white p-6 shadow-md">
                      <div className="font-mono text-[11px] font-bold text-[#1D4ED8]">
                        VALE QR DE GARANTÍA ({activeOrder.warrantyDays} DÍAS)
                      </div>
                      <h3 className="mt-1 text-2xl font-bold">
                        {isPaidSelected ? 'Garantía activada y equipo liberado' : 'Escanea para liquidar y activar garantía'}
                      </h3>

                      {isPaidSelected ? (
                        <div className="mt-5 space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white">
                            <CheckCircle2 className="h-3.5 w-3.5" /> LIBERADO · {activeOrder.pickupCode}
                          </span>
                          {activeOrder.pickupQrDataUrl && (
                            <img src={activeOrder.pickupQrDataUrl} alt="Vale QR de garantía" className="mx-auto h-36 w-36 rounded-xl border border-emerald-200 bg-white p-1.5" />
                          )}
                          <div className="grid grid-cols-2 gap-2">
                            <button type="button" onClick={() => void handleValidatePickup()} disabled={validating || activeOrder.status === 'delivered'} className="flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#1D4ED8] py-2.5 text-xs font-bold text-white disabled:cursor-default disabled:opacity-60">
                              <ClipboardCheck className="h-3.5 w-3.5" /> {activeOrder.status === 'delivered' ? 'Entrega validada ✓' : 'Validar entrega'}
                            </button>
                            <button type="button" onClick={() => setShowReceiptModal(true)} className="flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-2.5 text-xs font-bold">
                              <Printer className="h-3.5 w-3.5" /> Imprimir
                            </button>
                          </div>
                          {counterMsg && (
                            <p className={`rounded-lg px-3 py-2 font-mono text-[11px] font-semibold ${counterMsg.allowed ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}`}>
                              {counterMsg.reason}
                            </p>
                          )}
                          <button type="button" onClick={() => void handleTestIdempotency()} disabled={testingIdemp} className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-300 bg-white px-3 py-1 text-[10px] font-semibold text-emerald-900">
                            <ShieldCheck className="h-3 w-3" /> Anti-duplicado ({activeOrder.idempotencyBlocked})
                          </button>
                        </div>
                      ) : activeOrder.status === 'pending_pay' ? (
                        <div className="mt-5 space-y-3 rounded-xl border border-[#93C5FD] bg-[#EFF6FF] p-4 text-center">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-bold text-[#1D4ED8]">{activeOrder.folio}</span>
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-900">
                              {fmtMxn(activeOrder.totalMxn)} MXN{isDemoPesoMode ? ' · Demo $0.01' : ''}
                            </span>
                          </div>
                          {activeOrder.peyMethod === 'qr' && activeOrder.peyQrDataUrl ? (
                            <img src={activeOrder.peyQrDataUrl} alt="QR CoDi" className="mx-auto h-40 w-40 rounded-xl border border-[#93C5FD] bg-white p-1.5" />
                          ) : (
                            <p className="text-xs font-bold">Push enviado al ***{activeOrder.phoneNumber.slice(-4)}</p>
                          )}
                          <button type="button" disabled={confirmingDemo} onClick={() => void handleDemoConfirm()} className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-600 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-900">
                            <ShieldCheck className="h-4 w-4" /> Simular pago (vista rápida)
                          </button>
                        </div>
                      ) : (
                        <div className="mt-5 space-y-3">
                          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F2F7FF] p-1">
                            <button type="button" onClick={() => setPeyMethod('qr')} className={`flex cursor-pointer items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold ${peyMethod === 'qr' ? 'bg-[#1D4ED8] text-white' : 'text-slate-600'}`}>
                              <QrCode className="h-3.5 w-3.5" /> Código QR
                            </button>
                            <button type="button" onClick={() => setPeyMethod('pn')} className={`flex cursor-pointer items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold ${peyMethod === 'pn' ? 'bg-[#1D4ED8] text-white' : 'text-slate-600'}`}>
                              <Smartphone className="h-3.5 w-3.5" /> Push
                            </button>
                          </div>
                          {peyMethod === 'pn' && (
                            <input type="tel" maxLength={14} value={phoneInput} onChange={(e) => setPhoneInput(e.target.value)} placeholder="Celular 10 dígitos" className="w-full rounded-xl border border-[#93C5FD] bg-[#F2F7FF] px-3.5 py-2.5 font-mono text-xs" />
                          )}
                          <button type="button" disabled={charging} onClick={() => void handlePayOrder()} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] py-3.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-45">
                            {charging && <Loader2 className="h-4 w-4 animate-spin" />}
                            {charging
                              ? 'Conectando con Banxico CoDi® vía pey...'
                              : peyMethod === 'qr'
                                ? 'Generar QR de entrega CoDi®'
                                : 'Enviar cobro Push'}
                          </button>
                          {pushError && (
                            <div className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                              <p className="font-bold">{pushError}</p>
                              <button type="button" onClick={() => { setPeyMethod('qr'); void handlePayOrder('qr'); }} className="mt-1.5 w-full cursor-pointer rounded bg-[#1D4ED8] py-1.5 font-bold text-white">
                                Pagar con QR en su lugar
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </aside>
              </div>
            </RevealSection>

            <RevealSection delayMs={120}>
              <ProjectStorySection
                githubRepoUrl={config?.githubRepoUrl}
                onOpenCodeModal={() => setLegalModal('code')}
              />
            </RevealSection>
          </>
        )}
      </main>

      <footer className="border-t border-[#C7DAFA] bg-white py-7">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 text-xs text-slate-500 sm:px-10">
          <div className="space-y-1">
            <p className="font-medium text-[#0F172A]">
              Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
              <strong>Kelpie Alcalá</strong>.
            </p>
            <p className="text-[11px]">
              <strong>TallerYa</strong> integra pagos CoDi® mediante el API de pey. No es un
              producto oficial de pey ni de Banco de México. Talleres y órdenes precargadas son
              ficticios para demostración.
            </p>
          </div>
          <div className="flex items-center gap-4 font-semibold text-[#0F172A]">
            <button type="button" onClick={() => setLegalModal('privacy')} className="cursor-pointer hover:underline">
              Aviso de Privacidad
            </button>
            <button type="button" onClick={() => setLegalModal('howto')} className="cursor-pointer hover:underline">
              Cómo funciona
            </button>
          </div>
        </div>
      </footer>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#93C5FD] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Nueva orden de servicio</h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="cursor-pointer rounded p-1 text-slate-600">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <input type="text" value={newClient} onChange={(e) => setNewClient(e.target.value)} placeholder="Nombre del cliente" className="w-full rounded-xl border border-[#93C5FD] bg-[#F2F7FF] px-3.5 py-2.5" />
              <input type="tel" maxLength={14} value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="Celular 10 dígitos (opcional)" className="w-full rounded-xl border border-[#93C5FD] bg-[#F2F7FF] px-3.5 py-2.5 font-mono" />
              <input type="text" value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Equipo o servicio" className="w-full rounded-xl border border-[#93C5FD] bg-[#F2F7FF] px-3.5 py-2.5" />
              <input type="text" value={newDiag} onChange={(e) => setNewDiag(e.target.value)} placeholder="Diagnóstico breve" className="w-full rounded-xl border border-[#93C5FD] bg-[#F2F7FF] px-3.5 py-2.5" />
              <input type="number" value={newTotal} onChange={(e) => setNewTotal(e.target.value)} placeholder="Total MXN" className="w-full rounded-xl border border-[#93C5FD] bg-[#F2F7FF] px-3.5 py-2.5 font-mono" />
              <button type="button" disabled={creatingOrder || !newClient.trim() || !newItem.trim()} onClick={() => void handleCreateOrder()} className="w-full cursor-pointer rounded-xl bg-[#1D4ED8] py-3 font-bold text-white disabled:opacity-45">
                {creatingOrder ? 'Creando orden...' : 'Crear orden lista para cobro'}
              </button>
            </div>
          </div>
        </div>
      )}

      {legalModal && <LegalModal mode={legalModal} githubRepoUrl={config?.githubRepoUrl} onClose={() => setLegalModal(null)} />}

      {showReceiptModal && workshop && activeOrder && (
        <ReceiptModal
          onClose={() => setShowReceiptModal(false)}
          accentColor="#1D4ED8"
          badgeText="VALE DE ENTREGA Y GARANTÍA DIGITAL · CODI®"
          title={workshop.name}
          subtitle={`${workshop.category} · ${workshop.city}`}
          folio={`${activeOrder.folio} · Vale ${activeOrder.pickupCode || 'LIBERADO'}`}
          rows={[
            { label: 'Cliente', value: activeOrder.clientName, bold: true },
            { label: 'Equipo / Servicio', value: activeOrder.itemLabel },
            { label: 'Garantía digital', value: `${activeOrder.warrantyDays} días` },
            { label: 'Comisión bancaria', value: '$0.00 MXN' },
          ]}
          items={activeOrder.lineItems.map((li) => ({
            label: li.label,
            amount: fmtMxn(li.priceMxn),
          }))}
          totalLabel="Total del servicio"
          totalValue={`${fmtMxn(activeOrder.totalMxn)} MXN`}
          demoNote={
            activeOrder.chargedAmountMxn === 0.01
              ? 'Modo Demo Jurado: cobro real enviado a Banxico CoDi® por $0.01 MXN'
              : undefined
          }
          qrDataUrl={activeOrder.pickupQrDataUrl}
          qrCaption={`Vale QR de garantía · ${activeOrder.pickupCode || ''}`}
        />
      )}
    </div>
  );
}
