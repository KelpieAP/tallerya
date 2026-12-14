import { useEffect } from 'react';
import { Code2, ExternalLink, X } from 'lucide-react';

interface LegalModalProps {
  mode: 'privacy' | 'howto' | 'code';
  githubRepoUrl?: string;
  onClose: () => void;
}

export function LegalModal({ mode, githubRepoUrl, onClose }: LegalModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-xs">
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="sticky top-0 float-right cursor-pointer rounded-full border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:bg-slate-200"
        >
          <X className="h-4 w-4" />
        </button>

        {mode === 'privacy' ? (
          <div className="space-y-3 text-xs leading-relaxed text-slate-600">
            <h3 className="font-display text-2xl font-bold text-slate-900">
              Aviso de Privacidad · TallerYa
            </h3>
            <p>
              Conforme a la Ley Federal de Protección de Datos Personales en Posesión de los
              Particulares (LFPDPPP), <strong>TallerYa</strong> informa que el folio de la orden,
              nombre del cliente, diagnóstico técnico y número celular a 10 dígitos se utilizan
              exclusivamente para procesar el cobro CoDi® de la reparación o servicio y emitir su
              Vale QR de entrega con garantía digital.
            </p>
            <p>
              Los pagos se depositan directamente a la cuenta del taller o comercio mediante el API
              de <strong>pey</strong> y la red <strong>CoDi®</strong> de Banco de México. TallerYa
              no almacena contraseñas bancarias ni tarjetas.
            </p>
            <p>
              Los talleres, clientes y órdenes precargadas son ficticios para demostración en el
              Hackatón México 2026.
            </p>
            <p>
              <strong>Sin custodia de fondos:</strong> los cobros se liquidan directamente de cuenta a cuenta vía <strong>Banxico CoDi® / SPEI</strong> mediante la API de <strong>pey</strong> ($0.00 comisión bancaria), conforme a los lineamientos de interoperabilidad CoDi® y cumplimiento LFPDPPP.
            </p>
            <p>
              <strong>Analítica anónima de usabilidad:</strong> utilizamos Microsoft Clarity con enmascaramiento estricto de campos únicamente para analizar navegación y mejorar la experiencia de la demostración; nunca se capturan números telefónicos, RFC, CLABE ni datos bancarios.
            </p>
          </div>
        ) : mode === 'code' ? (
          <div className="space-y-4 text-xs leading-relaxed text-slate-600">
            <div className="flex items-center gap-2 text-[#1D4ED8]">
              <Code2 className="h-4 w-4" />
              <span className="text-[11px] font-bold uppercase tracking-wider">
                Arquitectura técnica · TallerYa
              </span>
            </div>
            <h3 className="font-display text-2xl font-bold text-slate-900">
              Cómo está construido TallerYa
            </h3>
            <div className="space-y-2.5">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">1. Órdenes y desglose de reparación</p>
                <p className="mt-1">
                  Administra el estatus de cada orden (<code className="font-mono">in_workshop</code>{' '}
                  → <code className="font-mono">ready</code> → <code className="font-mono">paid</code>)
                  con partidas de refacciones, mano de obra y días de garantía.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">2. Cobro CoDi® Push y QR con pey</p>
                <p className="mt-1">
                  Cobra directamente al celular del cliente vía{' '}
                  <code className="font-mono">POST /codi/pn</code> o{' '}
                  <code className="font-mono">POST /codi/qr</code> a $0 de comisión bancaria.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">3. Vale de Entrega QR + Garantía</p>
                <p className="mt-1">
                  Verifica firmas <code className="font-mono">standardwebhooks</code> con
                  idempotencia atómica en SQLite y activa el Vale QR validable en mostrador.
                </p>
              </div>
            </div>
            {githubRepoUrl ? (
              <a
                href={githubRepoUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] py-3 text-xs font-bold text-white hover:bg-blue-800"
              >
                Abrir repositorio en GitHub
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                Stack: React 19 + Vite + Tailwind + Express + SQLite (Node 24).
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-4 text-xs leading-relaxed text-slate-600">
            <h3 className="font-display text-2xl font-bold text-slate-900">
              ¿Cómo funciona TallerYa?
            </h3>
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">1. El taller termina el servicio</p>
                <p className="mt-1">
                  Marca la orden como <strong>Listo para entrega</strong> con su desglose de
                  refacciones, mano de obra y garantía digital.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">2. El cliente paga por CoDi ($0 comisión)</p>
                <p className="mt-1">
                  Paga antes de pasar a recoger o directo en mostrador con Push o QR, sin recargos
                  del 4% por terminal.
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="font-bold text-slate-900">3. Vale de Entrega QR + Garantía activa</p>
                <p className="mt-1">
                  Al caer el webhook de pey se libera su Vale QR y queda validado en mostrador al
                  instante.
                </p>
              </div>
            </div>
          </div>
        )}
        <div className="mt-5 flex justify-end border-t border-black/10 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
