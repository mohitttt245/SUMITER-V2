import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LoaderCircle, ShieldCheck, Store } from 'lucide-react';
import { Brand } from '../../components/Brand.jsx';
export function Screen({ title, intro, children, admin = false, wide = false }) {
  const Icon = admin ? ShieldCheck : Store;
  return (
    <div className="access-page">
      <header>
        <Brand />
        <Link to="/">System status</Link>
      </header>
      <main className={'access-card ' + (wide ? 'wide' : '')}>
        <aside className="access-art">
          <div className="flex items-center gap-2 text-sm font-semibold tracking-wide">
            <Icon size={20} />
            {admin ? 'Admin console' : 'Dealer workspace'}
          </div>
          <img alt="" src="/workspace.svg" width="440" height="356" />
          <div className="access-caption">
            <strong>{admin ? 'Manage business access' : 'Your business, connected'}</strong>
            <p>
              {admin
                ? 'Review applications and manage dealer access securely.'
                : 'One sign-in for your business profile, team and account security.'}
            </p>
          </div>
        </aside>
        <section className="access-body">
          <h1>{title}</h1>
          <p className="lead">{intro}</p>
          {children}
        </section>
      </main>
      <footer>© {new Date().getFullYear()} SUMITR Enterprises</footer>
    </div>
  );
}
export function Field({ name, label, type = 'text', options, required = true, hint, ...rest }) {
  const id = useId(),
    [visible, set] = useState(false);
  const attrs = {
    name,
    id,
    required,
    'aria-describedby': hint ? id + '-hint' : undefined,
    ...rest,
  };
  return (
    <div className="access-field">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        {options ? (
          <select {...attrs}>
            {options.map(([v, l]) => (
              <option value={v} key={v}>
                {l}
              </option>
            ))}
          </select>
        ) : (
          <input type={type === 'password' && visible ? 'text' : type} {...attrs} />
        )}
        {type === 'password' && (
          <button
            className="peek"
            aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
            type="button"
            onClick={() => set(!visible)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
      {hint && <small id={id + '-hint'}>{hint}</small>}
    </div>
  );
}
export const Mobile = (props) => (
  <Field
    label="Mobile number"
    name="mobile"
    type="tel"
    inputMode="tel"
    autoComplete="tel"
    placeholder="10-digit mobile number"
    pattern="(?:[+]91|91|0)?[6-9][0-9]{9}"
    {...props}
  />
);
export const Email = (props) => (
  <Field name="email" label="Email address" type="email" autoComplete="email" {...props} />
);
export const Code = ({ label = 'Email verification code' }) => (
  <Field
    name="code"
    label={label}
    className="otp"
    autoComplete="one-time-code"
    pattern="[0-9]{6}"
    inputMode="numeric"
    maxLength={6}
    placeholder="000000"
  />
);
export const Passwords = () => (
  <>
    <Field
      type="password"
      name="password"
      label="New password"
      minLength={12}
      autoComplete="new-password"
      hint="At least 12 characters, up to 72 UTF-8 bytes."
    />
    <Field
      type="password"
      name="confirmPassword"
      label="Confirm password"
      autoComplete="new-password"
    />
  </>
);
export function Form({ submit, label, children, secondary, className = '', disabled = false }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  return (
    <form
      className={'access-form ' + className}
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy || disabled) return;
        const input = Object.fromEntries(new FormData(e.currentTarget));
        setError('');
        setBusy(true);
        try {
          if ('confirmPassword' in input) {
            if (input.password !== input.confirmPassword) throw Error('Passwords must match.');
            if (
              [...input.password].length < 12 ||
              new TextEncoder().encode(input.password).length > 72
            )
              throw Error('Use at least 12 characters and no more than 72 bytes.');
          }
          await submit(input);
        } catch (e) {
          setError(e.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      {error && (
        <p className="notice bad" role="alert">
          {error}
        </p>
      )}
      <button className="primary" type="submit" disabled={busy || disabled}>
        {busy ? <LoaderCircle className="motion-safe:animate-spin" size={18} /> : null}
        {busy ? 'Please wait…' : label}
        {!busy && <ArrowRight size={17} />}
      </button>
      {secondary}
    </form>
  );
}
export function Contact({ owner = false }) {
  return (
    <>
      <Field
        label={owner ? 'Owner full name' : 'Full name'}
        name="fullName"
        autoComplete="name"
        minLength={2}
      />
      <Mobile />
      <Email />
    </>
  );
}
export function BusinessFields({ value = {}, owner = false, limit = false }) {
  const a = value.address || {};
  return (
    <div className="form-grid">
      {owner && <Contact owner />}
      <Field
        name="businessName"
        label="Business name"
        defaultValue={value.businessName}
        autoComplete="organization"
      />
      <Field
        name="businessType"
        label="Business type"
        placeholder="e.g. Distributor"
        defaultValue={value.businessType}
      />
      <Field
        name="line1"
        label="Address line 1"
        autoComplete="address-line1"
        defaultValue={a.line1}
      />
      <Field
        name="line2"
        label="Address line 2 (optional)"
        autoComplete="address-line2"
        required={false}
        defaultValue={a.line2}
      />
      <Field name="city" label="City" defaultValue={a.city} />
      <Field name="state" label="State" defaultValue={a.state} />
      <Field
        name="pin"
        label="PIN code"
        inputMode="numeric"
        autoComplete="postal-code"
        pattern="[1-9][0-9]{5}"
        maxLength={6}
        defaultValue={a.pin}
      />
      <Field
        name="gstin"
        label="GSTIN (optional)"
        required={false}
        minLength={15}
        maxLength={15}
        defaultValue={value.gstin}
      />
      {limit && <Limit value={5} />}
    </div>
  );
}
export const Limit = ({ value }) => (
  <Field
    label="Staff limit"
    name="staffLimit"
    type="number"
    min="0"
    max="10000"
    defaultValue={value}
    hint="Excludes the business owner."
  />
);
export function businessData({ line1, line2, city, state, pin, gstin, staffLimit, ...rest }) {
  return {
    ...rest,
    address: { line1, line2: line2 || undefined, city, state, pin },
    gstin: gstin || undefined,
    staffLimit: staffLimit === undefined ? undefined : Number(staffLimit),
  };
}
