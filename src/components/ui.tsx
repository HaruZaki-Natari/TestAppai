// ===== UI Components กลางของแอป =====
import { Children, createContext, forwardRef, isValidElement, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, CheckCircle2, ChevronDown, Copy, Info, Loader2, X } from 'lucide-react';

export type PageId = 'dashboard' | 'keys' | 'plugins' | 'mcp' | 'chat' | 'team' | 'agents' | 'githubstudio' | 'imagestudio' | 'settings';

// ---------- Toast ----------
type ToastKind = 'success' | 'error' | 'info';
const ToastCtx = createContext<(text: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; text: string; kind: ToastKind }[]>([]);
  const push = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3400);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed z-[120] bottom-24 lg:bottom-8 left-1/2 -translate-x-1/2 flex flex-col gap-2 items-center w-[92vw] max-w-md pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              className="glass pointer-events-auto rounded-xl px-4 py-3 text-sm flex items-center gap-2 shadow-2xl"
              style={{ background: 'var(--card-solid)' }}
            >
              {t.kind === 'success' ? (
                <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
              ) : t.kind === 'error' ? (
                <AlertCircle size={18} className="text-red-400 shrink-0" />
              ) : (
                <Info size={18} className="text-sky-400 shrink-0" />
              )}
              <span>{t.text}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

// ---------- Buttons & Cards ----------
export function Btn({
  children, onClick, variant = 'primary', className = '', disabled, type = 'button', small, title,
}: {
  children: ReactNode; onClick?: () => void; variant?: 'primary' | 'ghost' | 'danger' | 'outline' | 'soft';
  className?: string; disabled?: boolean; type?: 'button' | 'submit'; small?: boolean; title?: string;
}) {
  const base = `inline-flex items-center justify-center gap-2 rounded-xl font-medium transition active:scale-[0.97] ${small ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm'} ${className}`;
  const styles: Record<string, string> = {
    primary: 'btn-grad',
    ghost: 'hover:bg-white/10',
    outline: 'border hover:border-[var(--acc1)]',
    soft: 'glass hover:border-[var(--acc1)]',
    danger: 'bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25',
  };
  return (
    <button type={type} title={title} onClick={onClick} disabled={disabled} className={`${base} ${styles[variant]} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`} style={variant === 'outline' ? { borderColor: 'var(--border)' } : undefined}>
      {children}
    </button>
  );
}

export function Card({ children, className = '', onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  return (
    <div onClick={onClick} className={`glass rounded-2xl transition-all duration-200 ${onClick ? 'cursor-pointer lift' : ''} ${className}`}>
      {children}
    </div>
  );
}

export function ProviderIcon({ emoji, gradient, size = 44 }: { emoji: string; gradient: string; size?: number }) {
  return (
    <div className="rounded-xl flex items-center justify-center shrink-0 shadow-lg" style={{ width: size, height: size, background: gradient, fontSize: size * 0.48 }}>
      <span className="drop-shadow">{emoji}</span>
    </div>
  );
}

export function Spinner({ size = 18 }: { size?: number }) {
  return <Loader2 size={size} className="animate-spin" style={{ color: 'var(--acc2)' }} />;
}

export function Badge({ kind = 'neutral', children }: { kind?: 'ok' | 'warn' | 'err' | 'neutral'; children: ReactNode }) {
  const map: Record<string, string> = {
    ok: 'bg-emerald-500/15 text-emerald-400',
    warn: 'bg-amber-500/15 text-amber-400',
    err: 'bg-red-500/15 text-red-400',
    neutral: 'bg-white/10',
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${map[kind]}`}>{children}</span>;
}

// ---------- Form ----------
export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium" style={{ color: 'var(--text2)' }}>{label}</span>
      {children}
      {hint ? <span className="block text-[11px]" style={{ color: 'var(--text2)' }}>{hint}</span> : null}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`field ${props.className ?? ''}`} />;
}
export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea(props, ref) {
  return <textarea ref={ref} {...props} className={`field ${props.className ?? ''}`} />;
});
// ---------- ดรอปดาวน์ของแอปเราเอง (ไม่ใช้ native select ของเครื่อง — สวยและเข้าธีม) ----------
export function Select({ value, onChange, children, className = '', disabled }: SelectHTMLAttributes<HTMLSelectElement>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const options: { value: string; label: ReactNode }[] = [];
  Children.forEach(children, (child) => {
    if (isValidElement(child) && child.type === 'option') {
      const pp = child.props as { value?: string | number; children?: ReactNode };
      options.push({ value: String(pp.value ?? ''), label: pp.children });
    }
  });
  const current = options.find((o) => o.value === String(value ?? ''));
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  const emit = (v: string) =>
    onChange?.({ target: { value: v }, currentTarget: { value: v } } as unknown as React.ChangeEvent<HTMLSelectElement>);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className="field w-full flex items-center justify-between gap-2 text-left"
      >
        <span className="truncate">{current?.label ?? String(value ?? '')}</span>
        <ChevronDown size={14} className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} style={{ color: 'var(--text2)' }} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.14 }}
            className="absolute z-[80] mt-1.5 w-full min-w-36 rounded-2xl p-1.5 shadow-2xl max-h-64 overflow-y-auto"
            style={{ background: 'var(--card-solid)', border: '1px solid var(--border)' }}
          >
            {options.map((o) => {
              const active = o.value === String(value ?? '');
              return (
                <button
                  type="button"
                  key={o.value}
                  onClick={() => { emit(o.value); setOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-left text-sm transition ${active ? 'btn-grad' : 'hover:bg-white/5'}`}
                >
                  <span className="flex-1 truncate">{o.label}</span>
                  {active && <Check size={13} className="shrink-0" />}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------- Modal ----------
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        >
          <div className="absolute inset-0 bg-black/70" onClick={onClose} />
          <motion.div
            initial={{ y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className={`relative w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} glass rounded-t-3xl sm:rounded-3xl p-5 max-h-[88vh] overflow-y-auto shadow-2xl`}
            style={{ background: 'var(--card-solid)' }}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">{title}</h3>
              <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/10 transition"><X size={18} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ---------- Small helpers ----------
export function EmptyState({ emoji, image, title, desc, action }: { emoji?: string; image?: string; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      {image ? (
        <img src={image} alt="" className="w-24 h-24 rounded-3xl floaty mb-3" />
      ) : emoji ? (
        <div className="text-5xl mb-3 floaty">{emoji}</div>
      ) : (
        <img src="./img/mascot.png" alt="" className="w-24 h-24 rounded-3xl floaty mb-3" />
      )}
      <div className="font-semibold text-lg">{title}</div>
      {desc && <div className="text-sm mt-1 max-w-sm" style={{ color: 'var(--text2)' }}>{desc}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-3 mt-1">
      <h2 className="text-base font-semibold">{children}</h2>
      {right}
    </div>
  );
}

export function ConfirmBtn({ onConfirm, children, small, className = '' }: { onConfirm: () => void; children: ReactNode; small?: boolean; className?: string }) {
  const [arm, setArm] = useState(false);
  return (
    <Btn
      variant={arm ? 'danger' : 'ghost'}
      small={small}
      className={className}
      onClick={() => {
        if (arm) { onConfirm(); setArm(false); }
        else { setArm(true); setTimeout(() => setArm(false), 2600); }
      }}
    >
      {arm ? 'ยืนยัน? · Confirm?' : children}
    </Btn>
  );
}

export async function copyText(t: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(t);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = t;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }
}

export function CopyBtn({ text, small, label }: { text: string; small?: boolean; label?: string }) {
  const toast = useToast();
  return (
    <Btn small={small} variant="ghost" onClick={async () => { const ok = await copyText(text); toast(ok ? 'คัดลอกแล้ว · Copied' : 'คัดลอกไม่สำเร็จ', ok ? 'success' : 'error'); }}>
      <Copy size={small ? 13 : 15} /> {label}
    </Btn>
  );
}

export function maskKey(k: string): string {
  if (!k) return '—';
  if (k.length <= 8) return '••••••••';
  return k.slice(0, 4) + '••••••••••' + k.slice(-4);
}

export function downloadFile(filename: string, text: string, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
