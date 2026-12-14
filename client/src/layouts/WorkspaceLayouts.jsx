import { createContext, useContext, useState } from 'react';
import { Activity, Menu, ShieldCheck, Store, X } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Brand } from '../components/Brand.jsx';
import { EmptyState } from '../components/ui.jsx';

const WorkspaceContext = createContext(null);
const dealer = { title: 'Dealer workspace', href: '/app', icon: Store };
const admin = { title: 'Admin console', href: '/admin', icon: ShieldCheck };

function Navigation({ mobile = false }) {
  const { title, href, icon: Icon } = useContext(WorkspaceContext);
  const item = mobile
    ? 'nav-item flex-col gap-1! py-2 text-xs! md:flex-row md:text-sm!'
    : 'nav-item';
  return (
    <>
      <NavLink to={href} end className={item}>
        <Icon size={20} aria-hidden="true" />
        {title}
      </NavLink>
      <NavLink to="/" className={item}>
        <Activity size={20} aria-hidden="true" />
        System status
      </NavLink>
    </>
  );
}

export function DealerLayout() {
  return (
    <WorkspaceContext.Provider value={dealer}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white p-5 lg:flex-col lg:items-stretch lg:justify-start lg:gap-10 lg:border-r lg:border-b-0">
          <Brand />
          <nav
            aria-label="Dealer navigation"
            className="fixed inset-x-0 bottom-0 flex justify-evenly gap-2 border-t border-slate-200 bg-white p-2 pb-[max(.5rem,env(safe-area-inset-bottom))] md:static md:border-0 md:p-0 lg:flex-col"
          >
            <Navigation mobile />
          </nav>
        </header>
        <main className="px-4 py-12 pb-28 md:py-20">
          <Outlet />
        </main>
      </div>
    </WorkspaceContext.Provider>
  );
}

export function AdminLayout() {
  const [open, setOpen] = useState(false);
  return (
    <WorkspaceContext.Provider value={admin}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
        <header className="border-b border-slate-200 bg-white p-5 lg:border-r lg:border-b-0">
          <div className="flex items-center justify-between">
            <Brand />
            <button
              aria-label="Toggle navigation"
              aria-controls="admin-nav"
              aria-expanded={open}
              onClick={() => setOpen(!open)}
              className="rounded-lg p-3 hover:bg-canvas lg:hidden"
            >
              {open ? <X /> : <Menu />}
            </button>
          </div>
          <nav
            id="admin-nav"
            aria-label="Admin navigation"
            className={`mt-6 flex-col gap-2 lg:mt-10 lg:flex ${open ? 'flex' : 'hidden'}`}
          >
            <Navigation />
          </nav>
        </header>
        <main className="min-w-0 px-4 py-12 md:py-20">
          <Outlet />
        </main>
      </div>
    </WorkspaceContext.Provider>
  );
}

export function WorkspacePreview() {
  const { title, icon } = useContext(WorkspaceContext);
  return (
    <EmptyState icon={icon} title={title}>
      <p>This public layout preview contains no business data. Sign in to open your workspace.</p>
      <Link className="primary" to={title === 'Admin console' ? '/admin/home' : '/app/home'}>
        Open workspace
      </Link>
      <Link className="inline-block font-semibold text-action underline" to="/">
        Back to system status
      </Link>
    </EmptyState>
  );
}
