import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Icon, BrandMark } from './Icon.jsx';

const NAV = {
  artist: [
    {
      group: 'Área do artista',
      items: [
        { to: '/app', label: 'Visão geral', icon: 'dashboard', end: true },
        { to: '/app/lancamentos', label: 'Lançamentos', icon: 'disc' },
        { to: '/app/musicas', label: 'Músicas', icon: 'music' },
        { to: '/app/royalties', label: 'Royalties', icon: 'wallet' },
        { to: '/app/relatorios', label: 'Relatórios', icon: 'chart' },
      ],
    },
    {
      group: 'Conta',
      items: [{ to: '/app/perfil', label: 'Perfil do artista', icon: 'user' }],
    },
  ],
  admin: [
    {
      group: 'Administração',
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
      <div className={`sidebar-backdrop${open ? ' open' : ''}`} onClick={() => setOpen(false)} />
      <aside className={`sidebar${open ? ' open' : ''}`}>
        <div className="sidebar-head">
          <Link to="/" className="brand">
            <BrandMark />
            <span className="brand-text">
              PICAPAU<small>CDs · distribuição digital</small>
            </span>
          </Link>
          <button type="button" className="icon-btn side-close" onClick={() => setOpen(false)} aria-label="Fechar menu">
            <Icon name="close" />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Menu principal">
          {NAV[variant].map((group) => (
            <div key={group.group}>
              <span className="side-group">{group.group}</span>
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

        <div className="sidebar-user">
          <span className="avatar">{initials}</span>
          <div className="list-main">
            <strong>{user?.name}</strong>
            <span className="small muted">{user?.role === 'admin' ? 'Administrador' : user?.artist?.name || 'Artista'}</span>
          </div>
          <button type="button" className="icon-btn" onClick={handleLogout} title="Sair" aria-label="Sair da conta">
            <Icon name="logout" />
          </button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Abrir menu">
            <Icon name="menu" />
          </button>
          <div className="page-title">
            <h1>{active.label}</h1>
            <span className="small muted">{variant === 'admin' ? 'Painel administrativo' : 'Área do artista'}</span>
          </div>
          <div className="topbar-actions">
            <span className={`badge ${variant === 'admin' ? 'badge-vermelho' : 'badge-branco'}`}>
              {variant === 'admin' ? 'Admin' : 'Artista'}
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
