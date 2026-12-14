import { useState, useEffect } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { call } from './transport.js';
import { useAuth } from './auth.jsx';
import {
  Screen,
  Form,
  Field,
  Email,
  Mobile,
  Code,
  Passwords,
  BusinessFields,
  businessData,
} from './forms.jsx';
export function LoginPage({ admin = false }) {
  const { sync, setMfa, loading, clear } = useAuth(),
    go = useNavigate();
  return (
    <Screen
      admin={admin}
      title={admin ? 'Admin sign in' : 'Welcome back'}
      intro={
        admin
          ? 'Use your administrator email and authenticator.'
          : 'Sign in with your registered mobile number.'
      }
    >
      <Form
        label={admin ? 'Continue' : 'Sign in'}
        disabled={loading}
        submit={async (b) => {
          const r = await call(admin ? '/auth/admin/login' : '/auth/dealer/login', b);
          if (admin) {
            clear();
            setMfa(r.mfa);
            go('/login/admin/mfa');
            return;
          }
          await sync();
          go('/app/home', { replace: true });
        }}
      >
        {admin ? <Email /> : <Mobile />}
        <Field
          type="password"
          label="Password"
          name="password"
          autoComplete="current-password"
          placeholder="Enter your password"
        />
        {!admin && (
          <Link className="justify-self-end" to="/forgot-password">
            Forgot password?
          </Link>
        )}
      </Form>
      <div className="access-foot">
        {admin ? (
          <Link to="/login/dealer">Dealer sign in</Link>
        ) : (
          <>
            New to SUMITR? <Link to="/request-access/new">Request business access</Link>
          </>
        )}
      </div>
    </Screen>
  );
}
export function RequestPage() {
  const go = useNavigate();
  return (
    <Screen
      wide
      title="Request business access"
      intro="Tell us about your business. We’ll review your request before emailing an invitation."
    >
      <Form
        label="Submit request"
        submit={async (b) => {
          await call('/access-requests', businessData(b));
          go('/request-access/submitted', { replace: true });
        }}
      >
        <BusinessFields owner />
      </Form>
      <div className="access-foot">
        <Link to="/login/dealer">Return to sign in</Link>
      </div>
    </Screen>
  );
}
export function Confirmation({ title, intro }) {
  return (
    <Screen title={title} intro={intro}>
      <CheckCircle2 size={38} className="mb-6 text-action" />
      <Link className="primary" to="/login/dealer">
        Go to sign in
      </Link>
    </Screen>
  );
}
export function MfaPage() {
  const { mfa, setMfa, sync } = useAuth(),
    [qr, setQr] = useState(''),
    [codes, setCodes] = useState(null),
    [recovery, setRecovery] = useState(false);
  const go = useNavigate();
  const setup = mfa === 'setup';
  if (!mfa) return <Navigate replace to="/login/admin" />;
  if (codes)
    return (
      <Screen
        admin
        title="Save your recovery codes"
        intro="Store these ten single-use codes privately. You’ll see them only once."
      >
        <ul className="backup">
          {codes.map((code, i) => (
            <li key={i}>{code}</li>
          ))}
        </ul>
        <button
          className="primary"
          onClick={() => {
            setMfa(null);
            go('/admin/home', { replace: true });
          }}
        >
          I saved my codes
        </button>
      </Screen>
    );
  return (
    <Screen
      admin
      title={
        setup ? 'Set up an authenticator' : recovery ? 'Use a recovery code' : 'Verify your sign-in'
      }
      intro={
        setup
          ? 'Scan the QR code in your authenticator app, then enter its six-digit code.'
          : recovery
            ? 'Enter an unused recovery code. Each code works once.'
            : 'Enter the current six-digit code from your authenticator app.'
      }
    >
      {setup && !qr ? (
        <Form
          label="Show QR code"
          submit={async () => setQr((await call('/auth/admin/mfa/setup', {})).qr)}
        />
      ) : (
        <>
          {qr && (
            <img
              className="mx-auto mb-4 max-w-full"
              width="230"
              height="230"
              alt="Scan with your authenticator app"
              src={qr}
            />
          )}
          <Form
            key={String(recovery)}
            label={setup ? 'Enable MFA' : 'Verify and sign in'}
            submit={async (b) => {
              const r = await call(
                '/auth/admin/mfa/' + (setup ? 'confirm' : recovery ? 'recovery' : 'verify'),
                b,
              );
              await sync();
              if (r.recoveryCodes) {
                setCodes(r.recoveryCodes);
                return;
              }
              setMfa(null);
              go('/admin/home', { replace: true });
            }}
          >
            {recovery ? (
              <Field
                name="code"
                label="Recovery code"
                autoComplete="off"
                minLength={32}
                maxLength={32}
              />
            ) : (
              <Code label="Authenticator code" />
            )}
          </Form>
        </>
      )}
      <div className="access-foot">
        {!setup && (
          <button type="button" onClick={() => setRecovery(!recovery)}>
            {recovery ? 'Use authenticator' : 'Use a recovery code'}
          </button>
        )}{' '}
        <Link to="/login/admin" onClick={() => setMfa(null)}>
          Start over
        </Link>
      </div>
    </Screen>
  );
}
export function ForgotPage() {
  const [mobile, setMobile] = useState(''),
    [verified, setVerified] = useState(false),
    [done, setDone] = useState(false);
  if (done)
    return (
      <Confirmation
        title="Password updated"
        intro="All devices have been signed out. Use your new password to sign in."
      />
    );
  const title = verified ? 'Set a new password' : mobile ? 'Check your email' : 'Reset password';
  return (
    <Screen
      title={title}
      intro={
        verified
          ? 'Choose a new password for this account.'
          : mobile
            ? 'If your account is eligible, we’ll send a code to the email already on file.'
            : 'Enter the mobile number registered to your dealer account.'
      }
    >
      <Form
        key={title}
        label={verified ? 'Update password' : mobile ? 'Verify code' : 'Request code'}
        submit={async (b) => {
          if (verified) {
            await call('/auth/password/reset', b);
            setDone(true);
          } else if (mobile) {
            await call('/auth/password/verify', { ...b, mobile });
            setVerified(true);
          } else {
            await call('/auth/password/forgot', b);
            setMobile(b.mobile);
          }
        }}
      >
        {verified ? <Passwords /> : mobile ? <Code /> : <Mobile />}
      </Form>
      {mobile && !verified && <Resend action={() => call('/auth/password/forgot', { mobile })} />}
      <div className="access-foot">
        <Link to="/login/dealer">Return to sign in</Link>
      </div>
    </Screen>
  );
}
function Resend({ action }) {
  const [wait, setWait] = useState(60),
    [msg, setMsg] = useState('');
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  return (
    <div className="mt-4 text-sm">
      <button
        className="text-action font-semibold min-h-11"
        disabled={!!wait}
        onClick={async () => {
          setWait(60);
          try {
            await action();
            setMsg('Code requested. Check your email.');
          } catch (e) {
            setMsg(e.message);
          }
        }}
      >
        {wait ? 'Request another code in ' + wait + 's' : 'Resend code'}
      </button>
      <span role="status">{msg}</span>
    </div>
  );
}
export function Activation() {
  const { invitation: token, clear, sync, user } = useAuth(),
    [info, setInfo] = useState(null),
    [step, setStep] = useState('validate'),
    [issue, setIssue] = useState('');
  useEffect(() => {
    if (!token) return;
    let current = true;
    call('/invitations/validate', { token })
      .then((r) => {
        if (current) {
          setInfo(r);
          setStep('send');
        }
      })
      .catch((e) => {
        if (current) setIssue(e.message);
      });
    return () => {
      current = false;
    };
  }, [token]);
  if (step === 'done')
    return (
      <Confirmation
        title="Account activated"
        intro="Your membership is active. Sign in to continue."
      />
    );
  if (!token || issue)
    return (
      <Screen
        title="Invitation unavailable"
        intro={issue || 'Open your original invitation link or request a new one.'}
      >
        <Link to="/login">Return to sign in</Link>
      </Screen>
    );
  if (!info) return <Screen title="Checking invitation" intro="Please wait…" />;
  if (
    step === 'activate' &&
    user &&
    (!info.existing || user.email !== info.email || user.mobile !== info.mobile)
  ) {
    return (
      <Screen
        title="Different account signed in"
        intro="Sign out of the current account, then reopen the original email invitation for the intended recipient."
      >
        <Form
          label="Sign out"
          submit={async () => {
            await call('/auth/logout', {});
            clear();
          }}
        />
      </Screen>
    );
  }
  const needsLogin = step === 'activate' && info.existing && !user;
  const send = () => call('/invitations/request-otp', { token });
  return (
    <Screen
      title={step === 'activate' ? 'Confirm your account' : 'Join ' + info.businessName}
      intro={info.fullName + ' · ' + info.role.replaceAll('_', ' ') + ' · ' + info.email}
    >
      <Form
        key={step + needsLogin}
        label={
          step === 'send'
            ? 'Email my code'
            : step === 'verify'
              ? 'Verify email'
              : needsLogin
                ? 'Sign in to confirm'
                : info.existing
                  ? 'Accept membership'
                  : 'Activate account'
        }
        submit={async (b) => {
          if (step === 'send') {
            await send();
            setStep('verify');
          } else if (step === 'verify') {
            const data = await call('/invitations/verify-otp', { token, ...b });
            setInfo({ ...info, ...data });
            setStep('activate');
          } else if (needsLogin) {
            await call('/auth/dealer/login', { mobile: info.mobile, password: b.password });
            await sync();
          } else {
            await call(
              '/invitations/activate',
              info.existing ? { token, consent: true } : { ...b, token },
            );
            setStep('done');
            clear();
          }
        }}
      >
        {step === 'verify' && <Code />}
        {step === 'activate' && (
          <>
            <p className="text-sm">
              {info.businessName} · {info.mobile}
            </p>
            {needsLogin ? (
              <Field
                type="password"
                name="password"
                label="Existing account password"
                autoComplete="current-password"
              />
            ) : info.existing ? (
              <label>
                <input required type="checkbox" /> I agree to join this business as {user.email}.
              </label>
            ) : (
              <Passwords />
            )}
          </>
        )}
      </Form>
      {step === 'verify' && <Resend action={send} />}
    </Screen>
  );
}
