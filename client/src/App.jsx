import { Routes, Route } from 'react-router-dom';
import { StatusPage } from './features/status/StatusPage.jsx';
import { AuthLayout } from './layouts/AuthLayout.jsx';
import { AdminLayout, DealerLayout, WorkspacePreview } from './layouts/WorkspaceLayouts.jsx';
import { Forbidden, Login, NotFound, RequestAccess } from './pages/PublicPages.jsx';

export function App() {
  return (
    <Routes>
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
