import { Routes, Route } from 'react-router-dom';
import { StatusPage } from './features/status/StatusPage.jsx';
import { AuthLayout } from './layouts/AuthLayout.jsx';
import { AdminLayout, DealerLayout, WorkspacePreview } from './layouts/WorkspaceLayouts.jsx';
import { Forbidden, Login, NotFound, RequestAccess } from './pages/PublicPages.jsx';
import { Protected } from './features/access/auth.jsx';
import {
  LoginPage,
  RequestPage,
  Confirmation,
  MfaPage,
  ForgotPage,
  Activation,
} from './features/access/public.jsx';
import {
  Workspace,
  HomePage,
  Profile,
  Team,
  Security,
  AdminDirectory,
  InviteBusiness,
  AdminDetail,
} from './features/access/workspace.jsx';

export function App() {
  return (
    <Routes>
      <Route path="login/dealer" element={<LoginPage />} />
      <Route path="login/admin" element={<LoginPage admin />} />
      <Route path="login/admin/mfa" element={<MfaPage />} />
      <Route path="forgot-password" element={<ForgotPage />} />
      <Route path="activate" element={<Activation />} />
      <Route path="request-access/new" element={<RequestPage />} />
      <Route
        path="request-access/submitted"
        element={
          <Confirmation
            title="Request submitted"
            intro="SUMITR will review your business details. If approved, you’ll receive an invitation by email."
          />
        }
      />
      <Route element={<Protected scope="dealer" />}>
        <Route element={<Workspace />}>
          <Route path="app/home" element={<HomePage />} />
          <Route path="app/security" element={<Security />} />
          <Route element={<Protected permission="business.profile.read" />}>
            <Route path="app/profile" element={<Profile />} />
          </Route>
          <Route element={<Protected permission="business.staff.read" />}>
            <Route path="app/staff" element={<Team />} />
          </Route>
        </Route>
      </Route>
      <Route element={<Protected scope="platform" />}>
        <Route element={<Workspace />}>
          <Route path="admin/home" element={<HomePage />} />
          <Route path="admin/security" element={<Security />} />
          <Route element={<Protected permission="platform.business.approve" />}>
            <Route path="admin/requests" element={<AdminDirectory requests />} />
            <Route path="admin/requests/:id" element={<AdminDetail request />} />
          </Route>
          <Route element={<Protected permission="platform.business.read" />}>
            <Route path="admin/businesses" element={<AdminDirectory />} />
            <Route path="admin/businesses/:id" element={<AdminDetail />} />
          </Route>
          <Route element={<Protected permission="platform.business.invite" />}>
            <Route path="admin/invite" element={<InviteBusiness />} />
          </Route>
        </Route>
      </Route>
      <Route element={<AuthLayout />}>
        <Route index element={<StatusPage />} />
        <Route path="login" element={<Login />} />
        <Route path="request-access" element={<RequestAccess />} />
        <Route path="403" element={<Forbidden />} />
        <Route path="404" element={<NotFound />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="app" element={<DealerLayout />}>
        <Route index element={<WorkspacePreview />} />
      </Route>
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<WorkspacePreview />} />
      </Route>
    </Routes>
  );
}
