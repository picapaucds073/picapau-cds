import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Icon } from '../components/Icon.jsx';

export default function ArtistProfile() {
  const { refresh, logout } = useAuth();
  const [artist, setArtist] = useState(null);
  const [form, setForm] = useState({ name: '', genre: '', city: '', bio: '' });
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [pwd, setPwd] = useState({ current: '', next: '' });
  const [pwdNotice, setPwdNotice] = useState('');
  const [pwdError, setPwdError] = useState('');
  const fileRef = useRef(null);

  useEffect(() => {
    api
      .get('/albums/artist/profile')
      .then((data) => {
        setArtist(data.artist);
        setForm({ name: data.artist.name || '', genre: data.artist.genre || '', city: data.artist.city || '', bio: data.artist.bio || '' });
      })
      .catch((err) => setError(err.message));
  }, []);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const body = new FormData();
      body.append('name', form.name);
      body.append('genre', form.genre);
      body.append('city', form.city);
      body.append('bio', form.bio);
      if (photo) body.append('photo', photo);
      const data = await api.form('/albums/artist/profile', body, 'PATCH');
      setArtist(data.artist);
      setPhoto(null);
      if (fileRef.current) fileRef.current.value = '';
      setNotice('Perfil atualizado com sucesso.');
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setPwdError('');
    setPwdNotice('');
    try {
      await api.post('/auth/password', pwd);
      setPwd({ current: '', next: '' });
      setPwdNotice('Senha alterada com sucesso.');
    } catch (err) {
      setPwdError(err.message);
    }
  };

  if (error && !artist) return <p className="alert alert-error">{error}</p>;
  if (!artist) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="two-col">
      <div className="card">
        <h2 className="card-title">Perfil do artista</h2>
        {error ? <p className="alert alert-error">{error}</p> : null}
        {notice ? <p className="alert alert-success">{notice}</p> : null}
        <form onSubmit={save} className="stack">
          <div className="field">
            <label htmlFor="pf-name">Nome artístico</label>
            <input id="pf-name" className="input" required maxLength={90} value={form.name} onChange={set('name')} />
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="pf-genre">Gênero musical</label>
              <input id="pf-genre" className="input" maxLength={60} value={form.genre} onChange={set('genre')} placeholder="Ex.: Pop, MPB, Sertanejo" />
            </div>
            <div className="field">
              <label htmlFor="pf-city">Cidade</label>
              <input id="pf-city" className="input" maxLength={90} value={form.city} onChange={set('city')} placeholder="Onde você está baseado" />
            </div>
          </div>
          <div className="field">
            <label htmlFor="pf-bio">Biografia</label>
            <textarea id="pf-bio" className="input" rows={5} maxLength={1500} value={form.bio} onChange={set('bio')} placeholder="Sua história, influências e projetos" />
          </div>
          <div className="upload-zone">
            <strong>Foto do artista</strong>
            <span className="small muted">JPG, PNG ou WEBP até 3 MB. Opcional.</span>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
          </div>
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? <span className="spinner" /> : <Icon name="check" size={16} />} Salvar alterações
            </button>
          </div>
        </form>
      </div>

      <div className="stack">
        <div className="card">
          <h2 className="card-title">Identidade visual</h2>
          <div className="row">
            {artist.photo_url ? (
              <img src={artist.photo_url} alt={`Foto de ${artist.name}`} className="avatar" style={{ width: 72, height: 72 }} />
            ) : (
              <span className="avatar" style={{ width: 72, height: 72, fontSize: 22 }}>
                {(artist.name || 'A').slice(0, 2).toUpperCase()}
              </span>
            )}
            <div>
              <strong>{artist.name}</strong>
              <div className="small muted">{artist.genre || 'Gênero não informado'}{artist.city ? ` · ${artist.city}` : ''}</div>
              <div className="small muted">Status: {artist.status === 'ativo' ? 'Ativo' : 'Inativo'}</div>
            </div>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Alterar senha</h2>
          {pwdError ? <p className="alert alert-error">{pwdError}</p> : null}
          {pwdNotice ? <p className="alert alert-success">{pwdNotice}</p> : null}
          <form onSubmit={changePassword} className="stack">
            <div className="field">
              <label htmlFor="pwd-current">Senha atual</label>
              <input id="pwd-current" className="input" type="password" required value={pwd.current} onChange={(e) => setPwd((p) => ({ ...p, current: e.target.value }))} autoComplete="current-password" />
            </div>
            <div className="field">
              <label htmlFor="pwd-next">Nova senha</label>
              <input id="pwd-next" className="input" type="password" required minLength={6} value={pwd.next} onChange={(e) => setPwd((p) => ({ ...p, next: e.target.value }))} autoComplete="new-password" />
            </div>
            <button type="submit" className="btn btn-ghost">Alterar senha</button>
          </form>
        </div>

        <button type="button" className="btn btn-ghost btn-block" onClick={() => logout()}>
          <Icon name="logout" size={16} /> Sair da conta
        </button>
      </div>
    </div>
  );
}
