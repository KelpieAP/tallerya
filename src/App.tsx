import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Code2,
  ExternalLink,
  HelpCircle,
  Loader2,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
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
import { LiveEngineShowcase } from './components/LiveEngineShowcase';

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

  // Add order modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newClient, setNewClient] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newItem, setNewItem] = useState('');
  const [newDiag, setNewDiag] = useState('');
  const [newTotal, setNewTotal] = useState('450');
  const [creatingOrder, setCreatingOrder] = useState(false);

  const [legalModal, setLegalModal] = useState<'privacy' | 'howto' | 'code' | null>(null);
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

  // Production status poll fallback
  useEffect(() => {
    if (
      !activeOrder ||
      activeOrder.status !== 'pending_pay' ||
      config?.peyMode !== 'production'
    ) {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${activeOrder.id}/check-status`, { method: 'POST' });
        if (!res.ok) return;
        const data = (await res.json()) as { paid?: boolean; workshop?: WorkshopDashboard };
        if (data.paid && data.workshop) setWorkshop(data.workshop);
      } catch {
        // ignore transient poll errors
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

  // --- STANDALONE CLIENT PICKUP VIEW (?vista=cliente) ---
  if (standaloneOrderId && workshop && activeOrder) {
    const isPaid = activeOrder.status === 'paid' || activeOrder.status === 'delivered';
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-6 text-[#0F172A]">
        {toast && (
          <div className="fixed top-4 right-4 z-50 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold shadow-lg">
            {toast.text}
          </div>
        )}
        <div className="mx-auto max-w-md space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
                <Wrench className="h-4 w-4" />
              </div>
              <span className="font-display text-lg font-bold">TallerYa</span>
            </div>
            <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-bold text-[#1D4ED8]">
              {isDemoPesoMode ? 'Demo $0.01 MXN' : workshop.name}
            </span>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-xl">
            <span className="font-mono text-xs font-bold text-[#1D4ED8]">
              {activeOrder.folio} · {workshop.name}
            </span>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
              {activeOrder.itemLabel}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Cliente: <strong>{activeOrder.clientName}</strong> · Garantía {activeOrder.warrantyDays} días
            </p>

            <div className="mt-4 space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              {activeOrder.lineItems.map((li, idx) => (
                <div key={idx} className="flex justify-between">
                  <span className="text-slate-600">{li.label}</span>
                  <span className="font-mono font-bold text-slate-900">${li.priceMxn}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
                <span>Total</span>
                <span className="text-[#1D4ED8]">
                  ${(isDemoPesoMode ? 0.01 : activeOrder.totalMxn).toFixed(2)} MXN
                </span>
              </div>
            </div>

            {isPaid ? (
              <div className="mt-5 rounded-2xl bg-[#1D4ED8] p-5 text-center text-white">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-300" />
                <p className="mt-2 font-display text-xl font-bold">Vale de Entrega Activo</p>
                <p className="mt-0.5 text-xs text-blue-100">
                  Garantía digital: {activeOrder.warrantyDays} días · {activeOrder.pickupCode}
                </p>
                {activeOrder.pickupQrDataUrl && (
                  <img
                    src={activeOrder.pickupQrDataUrl}
                    alt="Vale QR de entrega"
                    className="mx-auto mt-4 h-40 w-40 rounded-2xl bg-white p-2"
                  />
                )}
              </div>
            ) : activeOrder.status === 'pending_pay' ? (
              <div className="mt-5 space-y-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 text-center">
                {activeOrder.peyMethod === 'qr' && activeOrder.peyQrDataUrl ? (
                  <img
                    src={activeOrder.peyQrDataUrl}
                    alt="QR CoDi"
                    className="mx-auto h-44 w-44 rounded-xl border border-slate-200 bg-white p-1.5"
                  />
                ) : (
                  <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#1D4ED8]" />
                )}
                <button
                  type="button"
                  disabled={confirmingDemo}
                  onClick={() => void handleDemoConfirm()}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 py-3 text-xs font-bold text-emerald-900"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Simular pago (vista rápida)
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={charging}
                onClick={() => void handlePayOrder('qr')}
                className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] py-4 text-sm font-bold text-white hover:bg-blue-800"
              >
                <QrCode className="h-4 w-4" />
                Pagar con QR CoDi (${(isDemoPesoMode ? 0.01 : activeOrder.totalMxn).toFixed(2)})
              </button>
            )}
          </div>

          <div className="space-y-2 text-center text-[11px] text-slate-500">
            <button
              type="button"
              onClick={() => {
                setStandaloneOrderId(null);
                const url = new URL(window.location.href);
                url.searchParams.delete('vista');
                url.searchParams.delete('orden');
                window.history.replaceState({}, '', url.toString());
              }}
              className="cursor-pointer font-semibold text-[#1D4ED8] underline"
            >
              ← Volver al mostrador completo de TallerYa
            </button>
            <p>
              Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
              <strong className="text-slate-800">Kelpie Alcalá</strong>.
            </p>
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="cursor-pointer underline"
            >
              Aviso de Privacidad
            </button>
          </div>
        </div>
        {legalModal && (
          <LegalModal
            mode={legalModal}
            githubRepoUrl={config?.githubRepoUrl}
            onClose={() => setLegalModal(null)}
          />
        )}
      </div>
    );
  }

  const isPaidSelected = activeOrder && (activeOrder.status === 'paid' || activeOrder.status === 'delivered');

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      {toast && (
        <div className="fixed top-4 right-4 z-50 max-w-sm rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-semibold shadow-lg">
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                toast.type === 'ok' ? 'bg-emerald-600' : 'bg-[#EA580C]'
              }`}
            />
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      {/* Technical Header */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
                <Wrench className="h-4 w-4" />
              </div>
              <span className="font-display text-2xl font-bold leading-none text-slate-900">
                TallerYa
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {workshops.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => selectWorkshop(w.id)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-bold transition ${
                    w.id === activeWorkshopId
                      ? 'bg-[#1D4ED8] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {w.name}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsDemoPesoMode((v) => !v)}
              className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition ${
                isDemoPesoMode
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isDemoPesoMode ? 'bg-emerald-600' : 'bg-slate-400'
                }`}
              />
              Demo $0.01 MXN
            </button>

            {config && (
              <span className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 sm:inline-flex">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    config.peyMode === 'production' ? 'bg-emerald-600' : 'bg-amber-500'
                  }`}
                />
                {config.peyMode === 'production' ? 'Producción' : 'Prueba local'}
              </span>
            )}

            <button
              type="button"
              onClick={() => setLegalModal('howto')}
              className="flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Cómo funciona</span>
            </button>

                        <a
              href="https://youtu.be/Wu1uaxFYQ6E"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
            >
              <span>▶</span>
              Video Demo
            </a>
            <a
              href="https://wa.me/?text=Hola,%20paga%20tu%20cobro%20CoDi%20($0%20comisi%C3%B3n)%20aqu%C3%AD:%20https://tallerya.onrender.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              WhatsApp
            </a>
            {config?.githubRepoUrl ? (
              <a
                href={config.githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#1D4ED8] hover:bg-blue-100"
              >
                <Code2 className="h-3.5 w-3.5" />
                Ver el código
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setLegalModal('code')}
                className="flex cursor-pointer items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#1D4ED8] hover:bg-blue-100"
              >
                <Code2 className="h-3.5 w-3.5" />
                Ver el código
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {/* Hero */}
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3.5 py-1 text-[11px] font-bold tracking-wide text-[#1D4ED8]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#1D4ED8]" />
              Hackatón México 2026 · Proyecto participante
            </div>
            <h1 className="font-display text-4xl font-bold leading-tight text-slate-900 sm:text-5xl">
              Cobra reparaciones con CoDi® y libera el Vale QR de entrega.
            </h1>
            <p className="mt-2.5 text-sm text-slate-600">
              Para talleres mecánicos, reparación de celulares y tintorerías: $0 comisiones, cero
              notas de papel y garantía digital verificada en mostrador.
            </p>
          </div>

          {workshop && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                className="flex cursor-pointer items-center gap-1.5 rounded-2xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Nueva orden
              </button>
              <button
                type="button"
                onClick={() => void handleReset()}
                disabled={resetting}
                className="flex cursor-pointer items-center gap-1 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reiniciar
              </button>
            </div>
          )}
        </div>

        {/* KPI Bar */}
        {workshop && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Cobrado en mostrador</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#1D4ED8]">
                ${workshop.totalCollectedMxn.toLocaleString('es-MX')}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Listas para entrega</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#EA580C]">
                {workshop.readyCount}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Órdenes liquidadas</p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-700">
                {workshop.paidCount} / {workshop.orders.length}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Ahorro en comisiones</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-900">
                ${workshop.savedCommissionMxn.toFixed(2)}
              </p>
            </div>
          </div>
        )}
                  {/* Quick-start 3-step bar */}
        <div className=" flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-black/10 bg-white/90 px-4 py-2.5 text-xs font-medium text-neutral-700 shadow-2xs">
          <span className="font-bold text-neutral-900">Cómo probar en 3 pasos:</span>
          <span className="rounded-full bg-neutral-100 px-3 py-1">1. Elige una orden lista</span>
          <span className="text-neutral-400">→</span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-800">2. Cobra con CoDi® ($0.01 Demo)</span>
          <span className="text-neutral-400">→</span>
          <span className="rounded-full bg-neutral-100 px-3 py-1">3. Libera Vale QR de entrega</span>
        </div>

        {loading || !workshop ? (
          <div className="flex h-80 items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-[#1D4ED8]" />
          </div>
        ) : (
        <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* LEFT 7 COLS: ORDERS LIST */}
            <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Órdenes de servicio · {workshop.name}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {workshop.category} · {workshop.city}
                  </p>
                </div>
                <span className="text-xs text-slate-500">
                  Toca una orden para ver su ticket y cobrar
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {workshop.orders.map((o) => {
                  const selected = activeOrder?.id === o.id;
                  const paid = o.status === 'paid' || o.status === 'delivered';
                  return (
                    <div
                      key={o.id}
                      onClick={() => setSelectedOrderId(o.id)}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 px-6 py-4 transition ${
                        selected ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#1D4ED8]">
                            {o.folio}
                          </span>
                          <span className="text-sm font-bold text-slate-900">{o.itemLabel}</span>
                          {o.status === 'delivered' ? (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              Entregado ✓
                            </span>
                          ) : paid ? (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              Pagado CoDi ✓
                            </span>
                          ) : o.status === 'pending_pay' ? (
                            <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                              Cobro activo
                            </span>
                          ) : o.status === 'ready' ? (
                            <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[10px] font-bold text-[#EA580C]">
                              Listo para entrega
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                              En taller
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {o.clientName} · {o.diagnosisNote}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="font-mono text-sm font-bold text-slate-900">
                          ${o.totalMxn.toFixed(0)}
                        </span>
                        {o.status === 'in_workshop' && (
                          <button
                            type="button"
                            onClick={() => void handleMarkReady(o.id)}
                            className="cursor-pointer rounded-xl bg-[#EA580C] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-orange-700"
                          >
                            Marcar listo
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* RIGHT 5 COLS: STICKY SERVICE TICKET & CODI CHECKOUT */}
            <aside className="lg:sticky lg:top-6 lg:col-span-5">
              {activeOrder ? (
                <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-lg">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-6 py-4">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-[#1D4ED8]">
                        {activeOrder.folio} · Garantía {activeOrder.warrantyDays} días
                      </span>
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {activeOrder.clientName}
                      </h3>
                    </div>
                    <a
                      href={`/?taller=${encodeURIComponent(workshop.id)}&orden=${encodeURIComponent(activeOrder.id)}&vista=cliente`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-white px-3 py-1 text-[11px] font-bold text-[#1D4ED8] hover:bg-blue-50"
                    >
                      Vista cliente
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  <div className="space-y-4 p-6">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{activeOrder.itemLabel}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{activeOrder.diagnosisNote}</p>
                    </div>

                    {/* Line items */}
                    <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                      {activeOrder.lineItems.map((li, i) => (
                        <div key={i} className="flex justify-between">
                          <span className="text-slate-600">{li.label}</span>
                          <span className="font-mono font-bold text-slate-900">
                            ${li.priceMxn.toFixed(2)}
                          </span>
                        </div>
                      ))}
                      <div className="flex items-baseline justify-between border-t border-slate-200 pt-2.5">
                        <span className="font-bold text-slate-900">Total servicio</span>
                        <div className="text-right">
                          <span className="font-display text-2xl font-bold text-[#1D4ED8]">
                            ${(isPaidSelected
                              ? activeOrder.chargedAmountMxn ?? activeOrder.totalMxn
                              : isDemoPesoMode
                                ? 0.01
                                : activeOrder.totalMxn
                            ).toFixed(2)}{' '}
                            MXN
                          </span>
                          {!isPaidSelected && isDemoPesoMode && (
                            <p className="text-[10px] font-semibold text-emerald-700">
                              Demo $0.01 (real ${activeOrder.totalMxn.toFixed(2)})
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    {isPaidSelected ? (
                      <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-700 px-3 py-1 text-xs font-bold text-white">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Vale de Entrega QR · {activeOrder.pickupCode}
                        </span>

                        {activeOrder.pickupQrDataUrl && (
                          <img
                            src={activeOrder.pickupQrDataUrl}
                            alt="Vale QR de entrega"
                            className="mx-auto h-36 w-36 rounded-2xl border border-emerald-200 bg-white p-2 shadow-xs"
                          />
                        )}

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => void handleValidatePickup()}
                            disabled={validating}
                            className="flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#1D4ED8] py-2.5 text-xs font-bold text-white hover:bg-blue-800"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            Validar entrega
                          </button>
                          <button
                            type="button"
                            onClick={() => window.print()}
                            className="flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Imprimir
                          </button>
                        </div>

                        {counterMsg && (
                          <p
                            className={`rounded-xl px-3 py-2 font-mono text-[11px] font-semibold ${
                              counterMsg.allowed
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-rose-100 text-rose-900'
                            }`}
                          >
                            {counterMsg.reason}
                          </p>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleTestIdempotency()}
                          disabled={testingIdemp}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-300 bg-white px-3 py-1 text-[10px] font-semibold text-emerald-900"
                        >
                          <ShieldCheck className="h-3 w-3" />
                          {testingIdemp
                            ? 'Probando...'
                            : `Idempotencia (${activeOrder.idempotencyBlocked})`}
                        </button>
                      </div>
                    ) : activeOrder.status === 'pending_pay' ? (
                      <div className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-center">
                        {activeOrder.peyMethod === 'qr' && activeOrder.peyQrDataUrl ? (
                          <>
                            <img
                              src={activeOrder.peyQrDataUrl}
                              alt="QR CoDi"
                              className="mx-auto h-40 w-40 rounded-xl border border-slate-200 bg-white p-1.5"
                            />
                            <p className="text-xs font-bold text-slate-900">
                              Escanea este QR desde la sección CoDi de tu banco
                            </p>
                          </>
                        ) : (
                          <>
                            <Loader2 className="mx-auto h-7 w-7 animate-spin text-[#1D4ED8]" />
                            <p className="text-xs font-bold text-slate-900">
                              Push enviado al ***{activeOrder.phoneNumber.slice(-4)}
                            </p>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={confirmingDemo}
                          onClick={() => void handleDemoConfirm()}
                          className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                        >
                          <ShieldCheck className="h-4 w-4 text-emerald-700" />
                          Simular pago (vista rápida)
                        </button>
                        <p className="text-[10px] text-slate-500">
                          Opcional sin banco a la mano · El cobro CoDi real sigue activo
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-slate-100 p-1">
                          <button
                            type="button"
                            onClick={() => setPeyMethod('qr')}
                            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold ${
                              peyMethod === 'qr'
                                ? 'bg-white text-[#1D4ED8] shadow-xs'
                                : 'text-slate-500'
                            }`}
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            Código QR (/codi/qr)
                          </button>
                          <button
                            type="button"
                            onClick={() => setPeyMethod('pn')}
                            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold ${
                              peyMethod === 'pn'
                                ? 'bg-white text-[#1D4ED8] shadow-xs'
                                : 'text-slate-500'
                            }`}
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                            Push (/codi/pn)
                          </button>
                        </div>

                        {peyMethod === 'pn' && (
                          <input
                            type="tel"
                            maxLength={14}
                            value={phoneInput}
                            onChange={(e) => setPhoneInput(e.target.value)}
                            placeholder="Celular 10 dígitos"
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900"
                          />
                        )}

                        <button
                          type="button"
                          disabled={charging}
                          onClick={() => void handlePayOrder()}
                          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] py-3.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-45"
                        >
                          {charging && <Loader2 className="h-4 w-4 animate-spin" />}
                          {peyMethod === 'qr' ? 'Generar QR de entrega CoDi' : 'Enviar cobro Push'}
                        </button>

                        {pushError && (
                          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-[11px] text-amber-900">
                            <p className="font-bold">No se pudo enviar el Push ({pushError}).</p>
                            <button
                              type="button"
                              onClick={() => {
                                setPeyMethod('qr');
                                void handlePayOrder('qr');
                              }}
                              className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#1D4ED8] py-2 text-[11px] font-bold text-white"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              Pagar con Código QR en su lugar
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </aside>
          </div>
        )}

        <LiveEngineShowcase />
        <ProjectStorySection
          githubRepoUrl={config?.githubRepoUrl}
          onOpenCodeModal={() => setLegalModal('code')}
        />
      </main>

      <footer className="mt-12 border-t border-slate-200 py-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:px-6">
          <div className="space-y-1">
            <p className="font-medium text-slate-800">
              Proyecto desarrollado para el <strong>Hackatón México 2026</strong> · Creado por{' '}
              <strong>Kelpie Alcalá</strong>.
            </p>
            <p className="text-[11px]">
              <strong>TallerYa</strong> integra pagos CoDi® mediante el API de pey. No es un
              producto oficial de pey ni de Banco de México. Talleres y órdenes precargadas son
              ficticios para demostración.
            </p>
          </div>
          <div className="flex items-center gap-4 font-semibold text-slate-900">
            <button
              type="button"
              onClick={() => setLegalModal('privacy')}
              className="cursor-pointer hover:underline"
            >
              Aviso de Privacidad
            </button>
            <button
              type="button"
              onClick={() => setLegalModal('howto')}
              className="cursor-pointer hover:underline"
            >
              Cómo funciona
            </button>
          </div>
        </div>
      </footer>

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold text-slate-900">
                Nueva orden de servicio
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="cursor-pointer rounded-full border border-slate-200 p-1.5 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <input
                type="text"
                value={newClient}
                onChange={(e) => setNewClient(e.target.value)}
                placeholder="Nombre del cliente (ej. Marco Polo)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900"
              />
              <input
                type="tel"
                maxLength={14}
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Celular 10 dígitos (opcional)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-slate-900"
              />
              <input
                type="text"
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                placeholder="Equipo o servicio (ej. Cambio de batería)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900"
              />
              <input
                type="text"
                value={newDiag}
                onChange={(e) => setNewDiag(e.target.value)}
                placeholder="Diagnóstico breve"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-slate-900"
              />
              <input
                type="number"
                value={newTotal}
                onChange={(e) => setNewTotal(e.target.value)}
                placeholder="Total MXN"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-slate-900"
              />
              <button
                type="button"
                disabled={creatingOrder || !newClient.trim() || !newItem.trim()}
                onClick={() => void handleCreateOrder()}
                className="w-full cursor-pointer rounded-xl bg-[#1D4ED8] py-3 font-bold text-white hover:bg-blue-800 disabled:opacity-45"
              >
                {creatingOrder ? 'Creando orden...' : 'Crear orden lista para cobro'}
              </button>
            </div>
          </div>
        </div>
      )}

      {legalModal && (
        <LegalModal
          mode={legalModal}
          githubRepoUrl={config?.githubRepoUrl}
          onClose={() => setLegalModal(null)}
        />
      )}
    </div>
  );
}
