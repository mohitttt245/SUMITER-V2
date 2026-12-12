import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronDown,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { Badge, Button, Card, ErrorState, Spinner } from '../../components/ui.jsx';
import { useStatus } from './useStatus.js';
import { NetworkArt } from './NetworkArt.jsx';

function Service({ icon: Icon, name, result, labels, loading, children }) {
  const state = result === null ? 'neutral' : result ? 'good' : 'bad';
  return (
    <details className="group">
      <summary className="flex min-h-20 list-none items-center gap-2 px-4 py-4 focus-visible:-outline-offset-4 hover:bg-slate-50 sm:gap-4 sm:px-8 sm:py-5">
        <span className="hidden size-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 min-[375px]:flex">
          <Icon size={21} aria-hidden="true" />
        </span>
        <span className="mr-auto font-semibold sm:text-lg">{name}</span>
        <Badge state={state}>
          {loading ? (
            <>
              <Spinner /> Checking
            </>
          ) : result === null ? (
            'Unknown'
          ) : result ? (
            labels[0]
          ) : (
            labels[1]
          )}
        </Badge>
        <ChevronDown
          aria-hidden="true"
          size={18}
          className="ml-1 text-slate-500 group-open:rotate-180"
        />
      </summary>
      <p className="px-4 pb-5 text-sm leading-relaxed text-slate-600 sm:pl-[5.75rem] sm:pr-12">
        {children}
      </p>
    </details>
  );
}

function PreviewLink({ to, icon: Icon, children }) {
  return (
    <Link
      to={to}
      className="group flex min-h-20 items-center gap-4 rounded-xl border border-slate-200 bg-white px-5 font-semibold shadow-panel transition-colors hover:border-brand"
    >
      <span className="grid size-11 place-items-center rounded-xl bg-teal-50 text-action">
        <Icon size={23} aria-hidden="true" />
      </span>
      {children}
      <ArrowUpRight
        size={20}
        aria-hidden="true"
        className="ml-auto text-slate-500 group-hover:text-action"
      />
    </Link>
  );
}

export function StatusPage() {
  const {
    status: { loading, health, database, checkedAt },
    check,
  } = useStatus();
  const failed = !loading && (!health || database === null);
  return (
    <div className="mx-auto max-w-4xl">
      <Card className="overflow-hidden">
        <div className="relative isolate overflow-hidden bg-navy bg-linear-to-r from-navy to-[#103151] px-6 py-7 text-white sm:px-9 sm:py-9">
          <NetworkArt />
          <div className="relative">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">System status</h1>
            <p className="mt-2 text-sm text-slate-300">
              {loading ? (
                'Checking services…'
              ) : (
                <>
                  Last checked at{' '}
                  <time dateTime={checkedAt.toISOString()}>
                    {checkedAt.toLocaleTimeString('en-IN')}
                  </time>
                </>
              )}
            </p>
            <Button variant="light" className="mt-6" disabled={loading} onClick={check}>
              {loading ? <Spinner /> : <RefreshCw size={16} aria-hidden="true" />}
              {loading ? 'Checking…' : failed ? 'Retry checks' : 'Refresh status'}
            </Button>
          </div>
        </div>
        <div aria-live="polite" aria-busy={loading} className="divide-y divide-slate-200">
          <Service
            name="API"
            icon={Server}
            result={health}
            labels={['Reachable', 'Unreachable']}
            loading={loading}
          >
            Checks whether the SUMITR API responds to <code>/api/v1/health</code>. This check runs
            independently of the database.
          </Service>
          <Service
            name="Database"
            icon={Database}
            result={database}
            labels={['Ready', 'Not ready']}
            loading={loading}
          >
            Checks the MongoDB connection through <code>/api/v1/ready</code>. An unknown result
            means the API could not confirm the connection.
          </Service>
        </div>
      </Card>
      {failed && (
        <div className="mt-4">
          <ErrorState>
            {!health
              ? 'The API health check failed. Check your connection and retry.'
              : 'Database status could not be verified. Retry the checks.'}
          </ErrorState>
        </div>
      )}
      <section aria-labelledby="previews" className="mt-9 sm:mt-11">
        <h2 id="previews" className="mb-4 text-xl font-bold tracking-tight">
          Workspace previews
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-5">
          <PreviewLink to="/app" icon={Store}>
            Dealer workspace
          </PreviewLink>
          <PreviewLink to="/admin" icon={ShieldCheck}>
            Admin console
          </PreviewLink>
        </div>
      </section>
    </div>
  );
}
