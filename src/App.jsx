import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppLayout from './components/Layout.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ArtistDashboard from './pages/ArtistDashboard.jsx';
import ArtistReleases from './pages/ArtistReleases.jsx';
import ArtistTracks from './pages/ArtistTracks.jsx';
import ArtistProfile from './pages/ArtistProfile.jsx';
import ReleaseDetail from './pages/ReleaseDetail.jsx';
import RoyaltiesPage from './pages/RoyaltiesPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import AdminOverview from './pages/AdminOverview.jsx';
import AdminReleases from './pages/AdminReleases.jsx';
import AdminArtists from './pages/AdminArtists.jsx';
import AdminIntegrations from './pages/AdminIntegrations.jsx';
import NotFound from './pages/NotFound.jsx';

function Booting() {
  return (
    <div className="boot-screen">
      <div className="spinner" />
      <span>Carregando…</span>
    </div>
  );
}

function RequireRole({ role, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Booting />;
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={user.role === 'admin' ? '/admin' : '/app'} replace />;
  return children;
}

function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Booting />;
  if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/app'} replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route
        path="/entrar"
        element={
          <GuestOnly>
            <Login />
          </GuestOnly>
        }
      />
      <Route
        path="/cadastro"
        element={
          <GuestOnly>
            <Register />
          </GuestOnly>
        }
      />

      <Route
        path="/app"
        element={
          <RequireRole role="artist">
            <AppLayout variant="artist" />
          </RequireRole>
        }
      >
        <Route index element={<ArtistDashboard />} />
        <Route path="lancamentos" element={<ArtistReleases />} />
        <Route path="lancamentos/:id" element={<ReleaseDetail mode="artist" />} />
        <Route path="musicas" element={<ArtistTracks />} />
        <Route path="royalties" element={<RoyaltiesPage />} />
        <Route path="relatorios" element={<ReportsPage />} />
        <Route path="perfil" element={<ArtistProfile />} />
      </Route>

      <Route
        path="/admin"
        element={
          <RequireRole role="admin">
            <AppLayout variant="admin" />
          </RequireRole>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="lancamentos" element={<AdminReleases />} />
        <Route path="lancamentos/:id" element={<ReleaseDetail mode="admin" />} />
        <Route path="artistas" element={<AdminArtists />} />
        <Route path="royalties" element={<RoyaltiesPage admin />} />
        <Route path="relatorios" element={<ReportsPage admin />} />
        <Route path="integracoes" element={<AdminIntegrations />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
