import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandMark, Icon } from '../components/Icon.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', artist_name: '', genre: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('As senhas não conferem.');
      return;
    }
    setBusy(true);
    try {
      await register({
        name: form.name,
        artist_name: form.artist_name,
        genre: form.genre,
        email: form.email,
        password: form.password,
      });
      navigate('/app', { replace: true });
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
        <h2>Comece a lançar com a PICAPAU CDs</h2>
        <p>O cadastro é gratuito e cria automaticamente seu perfil de artista e sua conta de acesso.</p>
        <ul className="auth-points">
          <li>Área do artista com menu lateral profissional</li>
          <li>Envio de músicas e capas direto no painel</li>
          <li>Aprovação de lançamentos com parecer do administrador</li>
          <li>Controle de royalties e relatórios detalhados</li>
        </ul>
      </aside>

      <div className="auth-form-wrap">
        <div className="auth-card">
          <h1>Criar conta de artista</h1>
          <p>Preencha seus dados para acessar o painel.</p>
          {error ? <p className="alert alert-error">{error}</p> : null}
          <form className="auth-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="reg-name">Nome completo</label>
              <input id="reg-name" className="input" required maxLength={90} value={form.name} onChange={set('name')} placeholder="Seu nome" />
            </div>
            <div className="field">
              <label htmlFor="reg-artist">Nome artístico</label>
              <input
                id="reg-artist"
                className="input"
                required
                maxLength={90}
                value={form.artist_name}
                onChange={set('artist_name')}
                placeholder="Como você quer ser conhecido"
              />
            </div>
            <div className="field">
              <label htmlFor="reg-genre">Gênero musical</label>
              <input id="reg-genre" className="input" maxLength={60} value={form.genre} onChange={set('genre')} placeholder="Ex.: Pop, MPB, Sertanejo, Funk" />
            </div>
            <div className="field">
              <label htmlFor="reg-email">E-mail</label>
              <input id="reg-email" className="input" type="email" autoComplete="email" required value={form.email} onChange={set('email')} placeholder="voce@email.com" />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="reg-password">Senha</label>
                <input
                  id="reg-password"
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={form.password}
                  onChange={set('password')}
                  placeholder="Mínimo 6 caracteres"
                />
              </div>
              <div className="field">
                <label htmlFor="reg-confirm">Confirmar senha</label>
                <input
                  id="reg-confirm"
                  className="input"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={form.confirm}
                  onChange={set('confirm')}
                  placeholder="Repita a senha"
                />
              </div>
            </div>
            <button className="btn btn-primary btn-block" type="submit" disabled={busy}>
              {busy ? <span className="spinner" /> : <Icon name="artists" size={17} />}
              {busy ? 'Criando conta…' : 'Criar minha conta'}
            </button>
          </form>
          <p className="auth-alt">
            Já possui conta? <Link to="/entrar">Entrar</Link>
          </p>
          <p className="auth-alt">
            <Link to="/">← Voltar para a página inicial</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
