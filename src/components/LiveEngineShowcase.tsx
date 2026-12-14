import { useState } from 'react';
import { Activity, ArrowRight, ShieldCheck, Sparkles, Zap } from 'lucide-react';

export function LiveEngineShowcase() {
  const [volume, setVolume] = useState<number>(28);
  const [ticket, setTicket] = useState<number>(1850);

  const monthlyGross = volume * ticket;
  const monthlySavings = Math.round(monthlyGross * 0.0406);
  const annualSavings = monthlySavings * 12;

  return (
    <section id="motor-codi" className="mt-10">
      <div className="overflow-hidden rounded-2xl border border-[#93C5FD] bg-[#E6F0FF] p-6 text-[#0F172A] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#BFDBFE] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#93C5FD] bg-white px-3 py-1 font-mono text-[11px] font-bold text-[#1D4ED8]">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Red CoDi® Banxico / SPEI 24/7
            </span>
            <span className="rounded-md border border-[#BFDBFE] bg-white/70 px-3 py-1 text-[11px] font-semibold text-slate-600">
              Talleres, Electrónica &amp; Tintorerías
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3.5 w-3.5 text-[#1D4ED8]" /> Liquidación &lt; 3 seg
            </span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" /> HMAC-SHA256
            </span>
          </div>
        </div>

        <div className="mt-6">
          <p className="mb-3 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
            <Activity className="h-3.5 w-3.5" />
            Motor CoDi® Talleres
          </p>
          <div className="grid items-center gap-3 md:grid-cols-7">
            <div className="rounded-xl border border-[#BFDBFE] bg-white p-3.5">
              <div className="font-mono text-[10px] font-bold uppercase text-[#1D4ED8]">1. Orden</div>
              <div className="mt-1 text-xs font-bold">Presupuesto</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Equipo listo</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" /></div>
            </div>
            <div className="rounded-xl border border-[#BFDBFE] bg-white p-3.5">
              <div className="font-mono text-[10px] font-bold uppercase text-[#1D4ED8]">2. API pey</div>
              <div className="mt-1 text-xs font-bold">Orden CoDi®</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Monto alto $0</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" style={{ animationDelay: '0.7s' }} /></div>
            </div>
            <div className="rounded-xl border border-[#BFDBFE] bg-white p-3.5">
              <div className="font-mono text-[10px] font-bold uppercase text-[#1D4ED8]">3. Banxico</div>
              <div className="mt-1 text-xs font-bold">SPEI $0.00</div>
              <div className="mt-0.5 text-[11px] text-slate-500">Sin contracargo</div>
            </div>
            <div className="hidden items-center px-1 md:flex">
              <div className="flow-track w-full"><div className="flow-dot" style={{ animationDelay: '1.4s' }} /></div>
            </div>
            <div className="rounded-xl border-2 border-[#1D4ED8] bg-[#EFF6FF] p-3.5">
              <div className="font-mono text-[10px] font-bold uppercase text-[#1D4ED8]">4. Garantía</div>
              <div className="mt-1 text-xs font-bold">Vale QR activo ✓</div>
              <div className="mt-0.5 text-[11px] text-[#1D4ED8]">90 días digital</div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-5 rounded-xl border border-[#BFDBFE] bg-white p-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8]">
              <Sparkles className="h-3.5 w-3.5" />
              Simulador de ahorro vs terminal en reparaciones (4.06% IVA incl.)
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Órdenes al mes</span>
                  <strong className="font-mono text-[#0F172A]">{volume}</strong>
                </span>
                <input
                  type="range"
                  min={10}
                  max={120}
                  step={2}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="mt-2 w-full cursor-pointer accent-[#1D4ED8]"
                />
              </label>
              <label className="block text-xs text-slate-600">
                <span className="flex justify-between">
                  <span>Ticket promedio</span>
                  <strong className="font-mono text-[#0F172A]">${ticket.toLocaleString('es-MX')}</strong>
                </span>
                <input
                  type="range"
                  min={350}
                  max={5000}
                  step={150}
                  value={ticket}
                  onChange={(e) => setTicket(Number(e.target.value))}
                  className="mt-2 w-full cursor-pointer accent-[#1D4ED8]"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-xl border border-[#BFDBFE] bg-[#F2F7FF] p-4 lg:col-span-5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">Ahorro mensual</span>
              <span className="font-mono text-2xl font-bold text-emerald-700">
                ${monthlySavings.toLocaleString('es-MX')} MXN
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-2 text-xs">
              <span className="text-slate-600">Ahorro anual proyectado</span>
              <span className="inline-flex items-center gap-1 font-mono font-bold text-[#0F172A]">
                <ArrowRight className="h-3 w-3 text-[#1D4ED8]" />
                ${annualSavings.toLocaleString('es-MX')} MXN/año
              </span>
            </div>
            <div className="mt-3 space-y-1.5 text-[10px] text-slate-600">
              <div className="flex items-center gap-2">
                <span className="w-20">CoDi® pey</span>
                <div className="h-2 flex-1 rounded-full bg-emerald-100">
                  <div className="h-2 w-2 rounded-full bg-emerald-600" />
                </div>
                <span className="font-mono font-bold text-emerald-700">$0.00</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-20">Terminal 4.06%</span>
                <div className="h-2 flex-1 rounded-full bg-rose-100">
                  <div className="h-2 w-full rounded-full bg-rose-500/80" />
                </div>
                <span className="font-mono font-bold text-rose-600">-${monthlySavings.toLocaleString('es-MX')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
