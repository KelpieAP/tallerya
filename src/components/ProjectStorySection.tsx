import { BellRing, CheckCircle2, ClipboardCheck, Code2, CreditCard, FileBadge2, MessageSquare, Wrench } from 'lucide-react';

interface ProjectStorySectionProps {
  githubRepoUrl?: string;
  onOpenCodeModal: () => void;
}

export function ProjectStorySection({ githubRepoUrl, onOpenCodeModal }: ProjectStorySectionProps) {
  return (
    <section className="space-y-6 pt-4">
      <details className="group rounded-3xl border border-black/10 bg-white/85 px-6 py-4 shadow-2xs">
        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-neutral-600 select-none">
          <span>Historia, arquitectura y próximos pasos del proyecto</span>
          <span className="rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold text-neutral-700 group-open:hidden">Ver detalles</span>
          <span className="hidden rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-bold text-neutral-700 group-open:inline">Ocultar</span>
        </summary>
        <div className="mt-6 space-y-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1D4ED8]">
          ¿Por qué nace TallerYa?
        </span>
        <h2 className="mt-3 font-display text-2xl font-bold text-slate-900 sm:text-3xl">
          Recoger tu celular, auto o traje sin cargos del 4% ni recibos de papel perdidos.
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          Talleres de reparación, mecánicos y tintorerías suelen cobrar solo efectivo para no perder
          margen con terminales bancarias, y sus notas de papel se pierden cuando alguien quiere
          hacer válida una garantía. Con <strong>TallerYa + CoDi® vía pey</strong>, el cliente paga
          al recibir aviso de que su orden está lista y obtiene su Vale QR + garantía digital.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <CreditCard className="h-5 w-5 text-[#EA580C]" />
            <h3 className="mt-2.5 text-sm font-bold text-slate-900">
              Recargos por pagar con tarjeta
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Muchos talleres trasladan el 3.5%–4% al cliente o solo aceptan efectivo en mostrador.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <FileBadge2 className="h-5 w-5 text-[#1D4ED8]" />
            <h3 className="mt-2.5 text-sm font-bold text-slate-900">
              Notas de papel extraviadas
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Sin folio digital es difícil verificar qué trabajo se hizo y cuántos días de garantía
              siguen vigentes.
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/55 p-4">
            <CheckCircle2 className="h-5 w-5 text-emerald-700" />
            <h3 className="mt-2.5 text-sm font-bold text-slate-900">
              Cobro CoDi® + Vale QR al instante
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Aprobación directa desde el banco a $0 comisión y entrega validada en mostrador en un
              clic.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
              <Wrench className="h-3.5 w-3.5" />
              Próximas actualizaciones
            </span>
            <h3 className="mt-1 font-display text-xl font-bold text-slate-900">
              Flujo completo para talleres, veterinarias y tintorerías
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800">
              <span className="h-2 w-2 rounded-full bg-emerald-600" />
              Hoy en vivo: Órdenes + Cobro CoDi® real + Vale QR de entrega
            </span>
            {githubRepoUrl ? (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
              >
                <Code2 className="h-3.5 w-3.5" />
                Ver el código
              </a>
            ) : (
              <button
                type="button"
                onClick={onOpenCodeModal}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#1D4ED8] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
              >
                <Code2 className="h-3.5 w-3.5" />
                Ver el código
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <MessageSquare className="h-4 w-4 text-[#1D4ED8]" />
              Aviso WhatsApp "Ya quedó"
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Envía automáticamente el enlace de la orden y pago CoDi en cuanto el técnico marca
              listo.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <ClipboardCheck className="h-4 w-4 text-[#1D4ED8]" />
              Fotos de recepción y entrega
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Evidencia fotográfica del equipo o prenda adjunta al folio antes y después del servicio.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
              <BellRing className="h-4 w-4 text-[#1D4ED8]" />
              Autorización de presupuesto extra
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Si aparece una refacción adicional, el cliente aprueba el nuevo monto desde su celular.
            </p>
          </div>
        </div>
      </div>
        </div>
      </details>
    </section>
  );
}
