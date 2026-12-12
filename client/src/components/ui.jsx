import { useId, useLayoutEffect, useRef } from 'react';
import { AlertCircle, LoaderCircle, X } from 'lucide-react';

export function Button({ variant = 'primary', className = '', ...props }) {
  const style =
    variant === 'primary'
      ? 'bg-action text-white hover:bg-teal-800'
      : 'bg-white text-navy hover:bg-teal-50 border border-slate-200';
  return <button type="button" className={`action ${style} ${className}`} {...props} />;
}

export function Input({ label, ...props }) {
  const id = useId();
  return (
    <label className="grid gap-2 text-sm font-semibold" htmlFor={id}>
      {label}
      <input
        {...props}
        id={id}
        className="min-h-11 rounded-lg border border-slate-400 bg-white px-3 font-normal"
      />
    </label>
  );
}

export function Card({ className = '', children }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white shadow-panel ${className}`}>
      {children}
    </div>
  );
}

export function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      trigger?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={onClose}
      className="w-[calc(100%-2rem)] max-w-md rounded-2xl p-6 text-navy shadow-xl"
    >
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id={id} className="text-xl font-bold">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="rounded-lg p-3 hover:bg-canvas"
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function Spinner() {
  return <LoaderCircle size={17} aria-label="Loading" className="motion-safe:animate-spin" />;
}

export function Badge({ state, children }) {
  const color = {
    good: 'text-green-800 bg-green-50',
    bad: 'text-red-800 bg-red-50',
    neutral: 'text-slate-700 bg-slate-100',
  }[state];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold sm:text-sm ${color}`}
    >
      {state === 'neutral' ? null : (
        <span className={`size-2 rounded-full ${state === 'good' ? 'bg-success' : 'bg-error'}`} />
      )}
      {children}
    </span>
  );
}

export function EmptyState({ icon: Icon, title, children }) {
  return (
    <Card className="mx-auto max-w-lg p-7 sm:p-10">
      <Icon aria-hidden="true" size={32} className="mb-5 text-action" />
      <h1 className="mb-3 text-2xl font-bold">{title}</h1>
      <div className="space-y-5 leading-relaxed text-slate-600">{children}</div>
    </Card>
  );
}

export function ErrorState({ children }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-xl bg-red-50 p-4 text-sm text-red-900"
    >
      <AlertCircle size={18} className="shrink-0" aria-hidden="true" />
      {children}
    </div>
  );
}
