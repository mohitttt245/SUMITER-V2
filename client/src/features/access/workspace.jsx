import { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import {
  Home,
  Inbox,
  Building2,
  LogOut,
  ArrowRight,
  Users,
  ShieldCheck,
  RefreshCw,
  Plus,
  UserRoundPlus,
  Store,
  Monitor,
  ChevronRight,
} from 'lucide-react';
import { Brand } from '../../components/Brand.jsx';
import { useAuth } from './auth.jsx';
import { call } from './transport.js';
import { Form, Field, Contact, Passwords, BusinessFields, businessData, Limit } from './forms.jsx';

const dealerNav = [
  ['/app/home', 'Home', Home],
  ['/app/profile', 'Profile', Store, 'business.profile.read'],
  ['/app/staff', 'Team', Users, 'business.staff.read'],
  ['/app/security', 'Security', ShieldCheck],
];
const platformNav = [
  ['/admin/home', 'Home', Home],
  ['/admin/requests', 'Requests', Inbox, 'platform.business.approve'],
  ['/admin/businesses', 'Businesses', Building2, 'platform.business.read'],
  ['/admin/security', 'Security', ShieldCheck],
];
const iconName = (txt) =>
  txt
    .split(' ')
    .slice(0, 2)
    .map((s) => s.charAt(0))
    .join('')
    .toUpperCase();
const showTime = (iso) =>
  new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const available = (user, can) =>
  (user.scope === 'platform' ? platformNav : dealerNav).filter((row) => can(row[3]));
export function Workspace() {
  const { user, can, clear } = useAuth();
  const [error, setError] = useState('');
  return (
    <div className="portal">
      <header>
        <Brand />
        <nav aria-label="Workspace">
          {available(user, can).map(([to, name, Icon]) => (
            <NavLink key={to} to={to}>
              <Icon size={20} />
              {name}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          className="out"
          onClick={async () => {
            try {
              await call('/auth/logout', {});
              clear();
            } catch (e) {
              setError(e.message);
            }
          }}
        >
          <LogOut size={17} />
          Sign out
        </button>
      </header>
      <main key={user.sessionId}>
        <div className="identity">
          <div className="avatar">{iconName(user.fullName)}</div>
          <div>
            <strong>{user.fullName}</strong>
            <p>
              {user.business?.name || 'SUMITR Enterprises'} · {user.role.replaceAll('_', ' ')}
            </p>
          </div>
        </div>
        {error && (
          <p className="notice bad" role="alert">
            {error}
          </p>
        )}
        <Outlet />
      </main>
    </div>
  );
}
export function HomePage() {
  const { user, can, sync } = useAuth();
  const go = useNavigate();
  return (
    <>
      <h1>{user.business?.name || 'Admin console'}</h1>
      {user.workspaces?.length > 1 && (
        <Form
          className="panel"
          label="Switch business"
          submit={async (b) => {
            await call('/auth/switch', b);
            await sync();
            go('/app/home');
          }}
        >
          <Field
            name="membershipId"
            label="Business"
            options={user.workspaces.map((w) => [w.membershipId, w.name])}
          />
        </Form>
      )}
      <div className="portal-grid">
        {available(user, can)
          .slice(1)
          .map(([to, title, Icon]) => (
            <Link className="panel quick" key={to} to={to}>
              <Icon />
              <span>{title}</span>
              <ArrowRight size={18} />
            </Link>
          ))}
      </div>
    </>
  );
}
function Resource({ path, children }) {
  const [stamp, setStamp] = useState(0),
    [state, setState] = useState(null);
  const key = path + ' ' + stamp;
  useEffect(() => {
    let live = true;
    call(path)
      .then((data) => {
        if (live) setState({ key, data });
      })
      .catch((e) => {
        if (live) setState({ key, error: e.message });
      });
    return () => {
      live = false;
    };
  }, [key, path]);
  const reload = () => setStamp((n) => n + 1);
  if (state?.key !== key) return <p role="status">Loading…</p>;
  if (state.error)
    return (
      <div role="alert" className="notice bad">
        {state.error}{' '}
        <button type="button" onClick={reload}>
          <RefreshCw size={16} /> Retry
        </button>
      </div>
    );
  return children(state.data, reload);
}
function Next({ page, onChange }) {
  return page?.nextCursor ? (
    <button className="secondary" onClick={() => onChange(page.nextCursor)}>
      Next page <ChevronRight size={16} />
    </button>
  ) : null;
}
function Seats({ value: v }) {
  return (
    <div className={'notice ' + (v.overLimit ? 'bad' : '')}>
      <strong>
        {v.active} active · {v.reserved} pending · {v.limit} staff seats
      </strong>
      <p>
        {v.overLimit
          ? 'Over limit. Current memberships are preserved.'
          : v.available + ' seats available. Owners are excluded.'}
      </p>
    </div>
  );
}
function Result({ message }) {
  return message ? (
    <p className="notice" role="status">
      {message}
    </p>
  ) : null;
}
function delivery(r) {
  return r.delivery === 'accepted'
    ? 'Invitation saved and accepted by the email server.'
    : 'Invitation saved. Email delivery failed. Resend or revoke it before trying again.';
}
export function Profile() {
  const { can, sync } = useAuth(),
    [message, set] = useState('');
  return (
    <>
      <h1>Business profile</h1>
      <Result message={message} />
      <Resource path="/business/profile">
        {(v, reload) =>
          can('business.profile.update') ? (
            <Form
              label="Save profile"
              className="panel"
              submit={async (b) => {
                await call('/business/profile', businessData(b), 'patch');
                await sync();
                set('Profile saved.');
                reload();
              }}
            >
              <BusinessFields value={v} />
            </Form>
          ) : (
            <Facts value={v} />
          )
        }
      </Resource>
    </>
  );
}
function Facts({ value: v }) {
  return (
    <dl className="panel facts">
      {Object.entries({
        Business: v.businessName,
        Type: v.businessType,
        Owner: v.fullName,
        Email: v.email || v.contactEmail,
        Mobile: v.mobile || v.contactMobile,
        Address: [v.address.line1, v.address.line2, v.address.city, v.address.state, v.address.pin]
          .filter(Boolean)
          .join(', '),
        GSTIN: v.gstin,
        Status: v.status?.replaceAll('_', ' '),
        'Review reason': v.reviewReason || v.suspensionReason,
      })
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  );
}
function Confirm({ label, path, reload, reason = false, report }) {
  return (
    <details className="decision">
      <summary>{label}</summary>
      <Form
        label={label}
        submit={async (b) => {
          const r = await call(path, b);
          report?.(r.delivery ? delivery(r) : 'Change saved.');
          reload();
        }}
      >
        {reason ? (
          <Field name="reason" label="Reason" minLength={3} maxLength={300} />
        ) : (
          <p>Confirm this action?</p>
        )}
      </Form>
    </details>
  );
}
export function Security() {
  const [cursor, setCursor] = useState('');
  const { clear, user } = useAuth();
  const leave = () => {
    clear();
  };
  return (
    <>
      <h1>Account security</h1>
      <section className="panel">
        <h2>Active sessions</h2>
        <Resource path={'/auth/sessions' + (cursor ? '?cursor=' + cursor : '')}>
          {(v, reload) => (
            <>
              {v.items.map((row) => (
                <div className="record" key={row.id}>
                  <Monitor size={20} />
                  <span>
                    {row.device}
                    {row.current ? ' · This device' : ''}
                    <small>{showTime(row.lastUsedAt)}</small>
                  </span>
                  {!row.current && (
                    <Form
                      label="Revoke"
                      submit={async () => {
                        await call('/auth/sessions/' + row.id, {}, 'delete');
                        reload();
                      }}
                    />
                  )}
                </div>
              ))}
              {cursor && (
                <button className="secondary" onClick={() => setCursor('')}>
                  First page
                </button>
              )}
              <Next page={v.page} onChange={setCursor} />
            </>
          )}
        </Resource>
        <Form
          label="Sign out everywhere"
          submit={async () => {
            await call('/auth/logout-all', {});
            leave();
          }}
        />
      </section>
      {user.scope === 'platform' && (
        <details className="panel">
          <summary>Replace authenticator</summary>
          <Form
            label="Reset MFA and sign out"
            submit={async (b) => {
              await call('/auth/admin/mfa/reset', b);
              leave();
            }}
          >
            <p>
              All sessions and existing recovery codes will expire. Enroll again on your next
              sign-in.
            </p>
            <Field
              label="Confirm current password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
            />
            <Field
              label="Unused recovery code"
              name="code"
              minLength={32}
              maxLength={32}
              autoComplete="off"
            />
          </Form>
        </details>
      )}
      <section className="panel">
        <h2>Change password</h2>
        <Form
          label="Change password and sign out"
          submit={async (b) => {
            await call('/auth/password/change', b);
            leave();
          }}
        >
          <Field
            type="password"
            label="Current password"
            name="currentPassword"
            autoComplete="current-password"
          />
          <Passwords />
        </Form>
      </section>
    </>
  );
}
function Member({ row, manage, reload, report }) {
  const path = '/business/staff/' + row.id;
  return (
    <div className="panel">
      <div className="record">
        <span className="avatar">{iconName(row.fullName)}</span>
        <span>
          {row.fullName}
          <small>{row.email}</small>
        </span>
        <span className="tag">
          {row.role.replaceAll('_', ' ')} · {row.status}
        </span>
      </div>
      {manage && row.role !== 'owner' && (
        <>
          <details className="decision">
            <summary>Edit permissions</summary>
            <Form
              label="Save permissions"
              submit={async (b) => {
                await call(path + '/permissions', { permissions: Object.keys(b) }, 'patch');
                report('Permissions updated.');
                reload();
              }}
            >
              {row.allowed.map((p) => (
                <label key={p} className="check">
                  <input type="checkbox" name={p} defaultChecked={row.permissions.includes(p)} />
                  {p.replace('business.', '').replaceAll('.', ' ')}
                </label>
              ))}
            </Form>
          </details>
          <Confirm
            reason
            label={row.status === 'active' ? 'Suspend staff' : 'Reactivate staff'}
            path={path + (row.status === 'active' ? '/suspend' : '/reactivate')}
            reload={reload}
            report={report}
          />
        </>
      )}
    </div>
  );
}
export function Team() {
  const { can } = useAuth(),
    [message, set] = useState(''),
    [cursor, setCursor] = useState(''),
    [pending, setPending] = useState('');
  const manage = can('business.staff.manage');
  return (
    <>
      <h1>Your team</h1>
      <Result message={message} />
      <Resource path={'/business/staff?limit=20' + (cursor ? '&cursor=' + cursor : '')}>
        {(v, reload) => (
          <>
            <Seats value={v.seats} />
            {can('business.staff.invite') && (
              <details className="panel">
                <summary>
                  <UserRoundPlus size={18} /> Invite staff
                </summary>
                <Form
                  label="Send invitation"
                  disabled={!v.seats.available}
                  submit={async (b) => {
                    const r = await call('/business/staff/invite', b);
                    set(delivery(r));
                    setPending('');
                    reload();
                  }}
                >
                  <div className="form-grid">
                    <Contact />
                    <Field
                      label="Role"
                      name="role"
                      options={[
                        ['sales_staff', 'Sales staff'],
                        ['manager', 'Manager'],
                      ]}
                    />
                  </div>
                </Form>
              </details>
            )}
            <h2>Memberships</h2>
            {v.items.map((i) => (
              <Member key={i.id} row={i} manage={manage} reload={reload} report={set} />
            ))}
            {cursor && (
              <button className="secondary" onClick={() => setCursor('')}>
                First page
              </button>
            )}
            <Next page={v.page} onChange={setCursor} />
            {manage && (
              <>
                <h2>Invitations</h2>
                <Resource
                  path={'/business/invitations?limit=20' + (pending ? '&cursor=' + pending : '')}
                >
                  {(d) => (
                    <>
                      {!d.items.length && <p>No outstanding invitations.</p>}
                      {d.items.map((i) => (
                        <div className="panel" key={i.id}>
                          <strong>{i.email}</strong>
                          <p>
                            {Date.parse(i.expiresAt) <= Date.now() ? 'Expired' : 'Expires'}{' '}
                            {showTime(i.expiresAt)}
                          </p>
                          <Confirm
                            label="Revoke invitation"
                            path={'/business/invitations/' + i.id + '/revoke'}
                            report={set}
                            reload={reload}
                          />
                        </div>
                      ))}
                      {pending && (
                        <button className="secondary" onClick={() => setPending('')}>
                          First page
                        </button>
                      )}
                      <Next page={d.page} onChange={setPending} />
                    </>
                  )}
                </Resource>
              </>
            )}
          </>
        )}
      </Resource>
    </>
  );
}
export function AdminDirectory({ requests = false }) {
  const { can } = useAuth();
  const [filters, set] = useState({ status: requests ? 'pending' : '' });
  const [cursor, setCursor] = useState('');
  const qs = new URLSearchParams(Object.entries({ ...filters, cursor }).filter(([, v]) => v));
  const statuses = requests
    ? ['pending', 'approved', 'rejected', 'withdrawn']
    : ['active', 'pending_activation', 'suspended', 'archived'];
  return (
    <>
      <h1>{requests ? 'Access requests' : 'Businesses'}</h1>
      {!requests && can('platform.business.invite') && (
        <Link className="primary mb-5" to="/admin/invite">
          <Plus size={18} /> Invite business
        </Link>
      )}
      <Form
        className="filters"
        label="Search"
        submit={(b) => {
          set(b);
          setCursor('');
        }}
      >
        <Field name="q" type="search" label="Name or contact" required={false} />
        <Field
          name="status"
          label="Status"
          required={false}
          defaultValue={filters.status}
          options={[['', 'All statuses'], ...statuses.map((s) => [s, s.replaceAll('_', ' ')])]}
        />
      </Form>
      <Resource path={(requests ? '/admin/access-requests' : '/admin/businesses') + '?' + qs}>
        {(v) => (
          <>
            {!v.items.length && <p className="panel">No matching records.</p>}
            {v.items.map((i) => (
              <Link
                className="record panel"
                key={i.id}
                to={(requests ? '/admin/requests/' : '/admin/businesses/') + i.id}
              >
                <span>
                  {i.businessName}
                  <small>{i.email || i.contactEmail}</small>
                </span>
                <span className="tag">{i.status.replaceAll('_', ' ')}</span>
                <ChevronRight size={18} />
              </Link>
            ))}
            {cursor && (
              <button className="secondary" onClick={() => setCursor('')}>
                First page
              </button>
            )}
            <Next page={v.page} onChange={setCursor} />
          </>
        )}
      </Resource>
    </>
  );
}
export function InviteBusiness() {
  const [result, set] = useState(null);
  return (
    <>
      <h1>Invite a business</h1>
      {result ? (
        <div className="panel">
          <Result message={delivery(result)} />
          <Link to={'/admin/businesses/' + result.businessId}>Review business</Link>
        </div>
      ) : (
        <Form
          label="Create invitation"
          className="panel"
          submit={async (b) => set(await call('/admin/businesses/invite', businessData(b)))}
        >
          <BusinessFields owner limit />
        </Form>
      )}
    </>
  );
}
export function AdminDetail({ request = false }) {
  const { id } = useParams(),
    { can } = useAuth();
  const path = (request ? '/admin/access-requests/' : '/admin/businesses/') + id;
  const [message, set] = useState('');
  return (
    <>
      <h1>{request ? 'Review request' : 'Business details'}</h1>
      <Result message={message} />
      <Resource path={path}>
        {(v, reload) => (
          <>
            <Facts value={v} />
            {request && v.status === 'pending' && (
              <section className="panel">
                <Confirm
                  label="Approve and send invitation"
                  path={path + '/approve'}
                  reload={reload}
                  report={set}
                />
                <Confirm
                  label="Reject request"
                  path={path + '/reject'}
                  reload={reload}
                  report={set}
                  reason
                />
              </section>
            )}
            {!request && (
              <>
                <Seats value={v.seats} />
                {v.invitation && can('platform.business.invite') && (
                  <section className="panel">
                    <h2>Owner invitation</h2>
                    <p>
                      {v.invitation.email} · Expires {showTime(v.invitation.expiresAt)}
                    </p>
                    {['resend', 'revoke'].map((k) => (
                      <Confirm
                        key={k}
                        label={k === 'resend' ? 'Resend invitation' : 'Revoke and archive'}
                        path={'/admin/invitations/' + v.invitation.id + '/' + k}
                        reload={reload}
                        report={set}
                      />
                    ))}
                  </section>
                )}
                {v.status !== 'archived' && can('platform.business.staff_limit.update') && (
                  <Form
                    className="panel"
                    label="Update limit"
                    submit={async (b) => {
                      await call(
                        path + '/staff-limit',
                        { staffLimit: Number(b.staffLimit) },
                        'patch',
                      );
                      reload();
                      set('Staff limit updated.');
                    }}
                  >
                    <Limit value={v.staffLimit} />
                  </Form>
                )}
                {['suspended', 'active'].includes(v.status) && can('platform.business.suspend') && (
                  <section className="panel">
                    <Confirm
                      reason
                      label={v.status === 'active' ? 'Suspend business' : 'Reactivate business'}
                      path={path + (v.status === 'active' ? '/suspend' : '/reactivate')}
                      reload={reload}
                      report={set}
                    />
                  </section>
                )}
              </>
            )}
          </>
        )}
      </Resource>
    </>
  );
}
