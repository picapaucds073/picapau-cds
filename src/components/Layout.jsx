import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Icon, BrandMark } from './Icon.jsx';

const NAV = {
  artist: [
    {
      label: 'Área do artista',
      items: [
        { to: '/app', label: 'Visão geral', icon: 'dashboard', end: true },
        { to: '/app/lancamentos', label: 'Lançamentos', icon: 'disc' },
        { to: '/app/musicas', label: 'Músicas', icon: 'music' },
        { to: '/app/royalties', label: 'Royalties', icon: 'wallet' },
        { to: '/app/relatorios', label: 'Relatórios', icon: 'chart' },
      ],
    },
    {
      label: 'Conta',
      items: [{ to: '/app/perfil', label: 'Perfil do artista', icon: 'user' }],
    },
  ],
  admin: [
    {
      label: 'Administração',
      items: [
        { to: '/admin', label: 'Visão geral', icon: 'dashboard', end: true },
        { to: '/admin/lancamentos', label: 'Lançamentos', icon: 'disc' },
        { to: '/admin/artistas', label: 'Artistas', icon: 'artists' },
        { to: '/admin/royalties', label: 'Royalties', icon: 'wallet' },
        { to: '/admin/relatorios', label: 'Relatórios', icon: 'chart' },
        { to: '/admin/integracoes', label: 'Integrações', icon: 'plug' },
      ],
    },
  ],
};

function findActive(variant, pathname) {
  const all = NAV[variant].flatMap((group) => group.items);
  const sorted = [...all].sort((a, b) => b.to.length - a.to.length);
  return (
    sorted.find((item) => (item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`))) ||
    all[0]
  );
}

export default function AppLayout({ variant }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const active = findActive(variant, location.pathname);
  const initials = (user?.name || 'P')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <div className="shell">
      {open ? <div className="sidebar-overlay" onClick={() => setOpen(false)} /> : null}
      <aside className={`sidebar${open ? ' open' : ''}`}>
        <div className="sidebar-head">
          <Link to="/" className="brand">
            <BrandMark />
            <span>
              PICAPAU<small>CDs · música digital</small>
            </span>
          </Link>
          <button type="button" className="sidebar-close" onClick={() => setOpen(false)} aria-label="Fechar menu">
            <Icon name="close" size={16} />
          </button>
        </div>

        <nav className="side-nav" aria-label="Menu principal">
          {NAV[variant].map((group) => (
            <div key={group.label}>
              <span className="side-label">{group.label}</span>
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => `side-link${isActive ? ' active' : ''}`}
                >
                  <Icon name={item.icon} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <div className="user-box">
            <span className="avatar">{initials}</span>
            <div style={{ minWidth: 0, flex: 1 }}>
              <strong>{user?.name}</strong>
              <span>{user?.role === 'admin' ? 'Administrador' : user?.artist?.name || 'Artista'}</span>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm btn-block" onClick={handleLogout}>
            <Icon name="logout" size={16} /> Sair da conta
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="menu-toggle" onClick={() => setOpen(true)} aria-label="Abrir menu">
              <Icon name="menu" />
            </button>
            <div>
              <h1>{active.label}</h1>
              <p>{variant === 'admin' ? 'Painel administrativo' : 'Área do artista'}</p>
            </div>
          </div>
          <div className="topbar-actions">
            <span className={`badge ${variant === 'admin' ? 'badge-red' : 'badge-aprovado'}`}>
              {variant === 'admin' ? 'Administrador' : 'Artista'}
            </span>
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
