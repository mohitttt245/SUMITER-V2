import { Component } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, Mail, MapPinOff, ShieldAlert } from 'lucide-react';
import { EmptyState, ErrorState } from '../components/ui.jsx';

function BackLink() {
  return (
    <Link to="/" className="inline-block font-semibold text-action underline">
      Back to system status
    </Link>
  );
}

export function Login() {
  return (
    <EmptyState icon={KeyRound} title="Sign in">
      <p>Choose your workspace to continue.</p>
      <Link className="primary" to="/login/dealer">
        Dealer sign in
      </Link>
      <Link className="secondary w-full" to="/login/admin">
        Admin sign in
      </Link>
      <Link className="block font-semibold text-action underline" to="/request-access">
        Request business access
      </Link>
      <BackLink />
    </EmptyState>
  );
}

export function RequestAccess() {
  return (
    <EmptyState icon={Mail} title="Request access">
      <p>
        After approval or a direct invitation, you’ll verify a one-time code and set your own
        password.
      </p>
      <Link className="primary" to="/request-access/new">
        Start request
      </Link>
      <BackLink />
    </EmptyState>
  );
}

export function Forbidden() {
  return (
    <EmptyState icon={ShieldAlert} title="403 · Access denied">
      <p>You don’t have access to this page.</p>
      <BackLink />
    </EmptyState>
  );
}

export function NotFound() {
  return (
    <EmptyState icon={MapPinOff} title="404 · Page not found">
      <p>Check the page address or return to the status page.</p>
      <BackLink />
    </EmptyState>
  );
}

export class RootErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="mx-auto max-w-lg p-8">
        <ErrorState>The page couldn’t load. Please try again.</ErrorState>
        <a href="/" className="mt-5 inline-block text-action underline">
          Reload system status
        </a>
      </main>
    );
  }
}
