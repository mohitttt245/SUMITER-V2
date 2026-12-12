import { useState } from 'react';
import { CircleHelp, ArrowRight } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { Brand } from '../components/Brand.jsx';
import { Modal } from '../components/ui.jsx';

export function AuthLayout() {
  const [help, setHelp] = useState(false);
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex min-h-18 max-w-6xl items-center justify-between px-4 sm:px-8">
          <Brand />
          <nav aria-label="General" className="flex items-center gap-2 sm:gap-5">
            <button
              className="action px-2! text-slate-600 hover:text-action"
              aria-label="About SUMITR"
              onClick={() => setHelp(true)}
            >
              <CircleHelp size={19} aria-hidden="true" />
              <span className="hidden sm:inline">About</span>
            </button>
            <Link
              className="action whitespace-nowrap bg-action text-white hover:bg-teal-800 max-[375px]:px-3!"
              to="/login"
            >
              Sign in <ArrowRight size={16} className="max-[375px]:hidden" aria-hidden="true" />
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-8 sm:py-14 lg:py-16">
        <Outlet />
      </main>
      <footer className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-6 text-xs text-slate-500 sm:px-8 sm:text-sm">
        <span>© {new Date().getFullYear()} SUMITR Enterprises</span>
        <span>Version 2.0</span>
      </footer>
      {help && (
        <Modal title="About SUMITR" onClose={() => setHelp(false)}>
          <p className="leading-relaxed text-slate-600">
            SUMITR connects independent dealers with SUMITR Enterprises. This foundation release
            shows service availability and public layout previews. Sign-in and access requests are
            unavailable.
          </p>
          <Link
            className="mt-5 inline-block font-semibold text-action underline"
            to="/request-access"
            onClick={() => setHelp(false)}
          >
            How access will work
          </Link>
        </Modal>
      )}
    </div>
  );
}
