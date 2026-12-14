import { useState } from 'react';
import { Activity, ArrowRight, ShieldCheck, Sparkles, Zap } from 'lucide-react';

export function LiveEngineShowcase() {
  const [volume, setVolume] = useState<number>(35);
  const [ticket, setTicket] = useState<number>(1250);

  const monthlyGross = volume * ticket * 4;
  const monthlySavings = Math.round(monthlyGross * 0.0406);
  const annualSavings = monthlySavings * 12;

  return (
    <section className="mt-10 space-y-5">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white/90 p-6 text-slate-900 shadow-sm backdrop-blur-md sm:p-8">
        {/* Live Trust Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 text-blue-800 px-3 py-1 text-[11px] font-bold">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              Red CoDi® Banxico / SPEI 24/7
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-600">
              Talleres y Reparaciones
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-[#1D4ED8]" /> Liquidación &lt; 3 seg</span>
            <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-[#1D4ED8]" /> HMAC-SHA256</span>
          </div>
        </div>

        {/* Animated 4-Stage Real-Time Pipeline */}
        <div className="mt-6">
          <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <Activity className="h-3.5 w-3.5 text-[#1D4ED8]" />
            Motor CoDi® en Tiempo Real
          </p>
          <div className="grid items-center gap-3 md:grid-cols-7">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#1D4ED8]">1. Origen</div>
              <div className="mt-1 text-xs font-bold text-slate-900">Orden de Servicio</div>
              <div className="mt-0.5 text-[11px] text-slate-500">QR o Push</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" /></div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#1D4ED8]">2. API pey</div>
              <div className="mt-1 text-xs font-bold text-slate-900">Orden CoDi®</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Monto exacto</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" style={{ animationDelay: '0.7s' }} /></div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#1D4ED8]">3. Banxico</div>
              <div className="mt-1 text-xs font-bold text-slate-900">App Bancaria</div>
              <div className="mt-0.5 text-[11px] text-slate-500">SPEI $0.00</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" style={{ animationDelay: '1.4s' }} /></div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="text-[10px] font-bold uppercase text-[#1D4ED8]">4. Webhook</div>
              <div className="mt-1 text-xs font-bold text-slate-900">Conciliado ✓</div>
              <div className="mt-0.5 text-[11px] text-slate-600">Tiempo real</div>
            </div>
          </div>
        </div>

        {/* Interactive ROI Calculator */}
        <div className="mt-6 grid gap-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
              <Sparkles className="h-3.5 w-3.5" />
              Simulador de ahorro real vs terminal bancaria (4.06% IVA incl.)
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Órdenes por semana</span>
                  <strong className="text-slate-900">{volume}</strong>
                </span>
                <input
                  type="range"
                  min={5}
                  max={120}
                  step={5}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="mt-2 w-full cursor-pointer accent-blue-600"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Reparación promedio</span>
                  <strong className="text-slate-900">${ticket.toLocaleString('es-MX')}</strong>
                </span>
                <input
                  type="range"
                  min={300}
                  max={5000}
                  step={50}
                  value={ticket}
                  onChange={(e) => setTicket(Number(e.target.value))}
                  className="mt-2 w-full cursor-pointer accent-blue-600"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs lg:col-span-5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs text-slate-500">Ahorro mensual</span>
              <span className="text-2xl font-extrabold text-[#1D4ED8]">
                ${monthlySavings.toLocaleString('es-MX')} MXN
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2 text-xs">
              <span className="text-slate-500">Ahorro anual proyectado</span>
              <span className="inline-flex items-center gap-1 font-bold text-slate-900">
                <ArrowRight className="h-3 w-3 text-[#1D4ED8]" />
                ${annualSavings.toLocaleString('es-MX')} MXN/año
              </span>
            </div>
            <div className="mt-3 space-y-1.5 text-[10px] text-slate-500">
              <div className="flex items-center gap-2">
                <span className="w-20">CoDi® pey</span>
                <div className="h-2 flex-1 rounded-full bg-emerald-100">
                  <div className="h-2 w-2 rounded-full bg-emerald-600" />
                </div>
                <span className="font-bold text-emerald-700">$0.00</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-20">Tarjeta 4.06%</span>
                <div className="h-2 flex-1 rounded-full bg-rose-100">
                  <div className="h-2 w-full rounded-full bg-rose-500/80" />
                </div>
                <span className="font-bold text-rose-600">-${monthlySavings.toLocaleString('es-MX')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
