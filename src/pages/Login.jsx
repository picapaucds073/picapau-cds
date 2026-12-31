import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandMark, Icon } from '../components/Icon.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const user = await login(email, password);
      const fallback = user.role === 'admin' ? '/admin' : '/app';
      const from = location.state?.from;
      const target = from && (user.role === 'admin' ? from.startsWith('/admin') : from.startsWith('/app')) ? from : fallback;
      navigate(target, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <aside className="auth-side">
        <Link to="/" className="brand">
          <BrandMark />
          <span>
            PICAPAU<small>CDs · música digital</small>
          </span>
        </Link>
        <h2>Acesse sua área</h2>
        <p>
          Artistas acompanham lançamentos, royalties e relatórios. O administrador revisa materiais e gerencia todo o
          catálogo da plataforma.
        </p>
        <ul className="auth-points">
          <li>Catálogo de singles, EPs e álbuns com upload de áudio e capa</li>
          <li>Fluxo de aprovação com parecer do administrador</li>
          <li>Royalties calculados por plataforma e mês de referência</li>
          <li>Relatórios com receita paga e pendente</li>
        </ul>
      </aside>

      <div className="auth-form-wrap">
        <div className="auth-card">
          <h1>Entrar na conta</h1>
          <p>Informe seu e-mail e senha para continuar.</p>
          {error ? <p className="alert alert-error">{error}</p> : null}
          <form className="auth-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="login-email">E-mail</label>
              <input
                id="login-email"
                className="input"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@email.com"
              />
            </div>
            <div className="field">
              <label htmlFor="login-password">Senha</label>
              <input
                id="login-password"
                className="input"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Sua senha"
              />
            </div>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : <Icon name="shield" size={17} />}
              {busy ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
          <p className="auth-alt">
            Ainda não tem conta? <Link to="/cadastro">Cadastre-se como artista</Link>
          </p>
          <p className="auth-alt">
            <Link to="/">← Voltar para a página inicial</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
