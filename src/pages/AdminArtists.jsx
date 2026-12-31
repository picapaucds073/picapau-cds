import { useCallback, useEffect, useState } from 'react';
import { api, brl, formatDate, num } from '../api.js';
import { EmptyState, Modal } from '../components/Ui.jsx';
import { Icon } from '../components/Icon.jsx';

const EMPTY_CREATE = { name: '', genre: '', city: '', bio: '', email: '', password: '' };
const EMPTY_EDIT = { name: '', genre: '', city: '', bio: '', status: 'ativo' };

export default function AdminArtists() {
  const [artists, setArtists] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_EDIT);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api
      .get('/admin/artists')
      .then((result) => setArtists(result.artists || []))
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  if (artists === null && !error) return <div className="loading-screen"><div className="spinner" /></div>;

  const term = search.trim().toLowerCase();
  const filtered = (artists || []).filter((artist) =>
    !term || [artist.name, artist.genre, artist.city, artist.user_email].filter(Boolean).some((value) => String(value).toLowerCase().includes(term)),
  );

  const createArtist = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await api.post('/admin/artists', createForm);
      setCreating(false);
      setCreateForm(EMPTY_CREATE);
      setNotice(
        result.access
          ? `Artista "${result.artist.name}" cadastrado. Acesso criado para ${result.access.email}${createForm.password ? ' com a senha informada.' : ' com a senha padrão Picapau@2026 — oriente o artista a alterá-la.'}`
          : `Artista "${result.artist.name}" cadastrado sem conta de acesso (nenhum e-mail informado).`,
      );
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (artist) => {
    setEditing(artist);
    setEditForm({ name: artist.name || '', genre: artist.genre || '', city: artist.city || '', bio: artist.bio || '', status: artist.status || 'ativo' });
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.patch(`/admin/artists/${editing.id}`, editForm);
      setEditing(null);
      setNotice('Cadastro do artista atualizado.');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (artist) => {
    const next = artist.status === 'ativo' ? 'inativo' : 'ativo';
    const warn = next === 'inativo'
      ? `Desativar ${artist.name}? O artista não conseguirá fazer login nem enviar novos lançamentos.`
      : `Reativar ${artist.name}? O artista voltará a acessar o painel.`;
    if (!window.confirm(warn)) return;
    setError('');
    setNotice('');
    try {
      await api.patch(`/admin/artists/${artist.id}`, { status: next });
      setNotice(next === 'ativo' ? 'Artista reativado.' : 'Artista desativado.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const removeArtist = async (artist) => {
    if (!window.confirm(`Excluir ${artist.name}, todos os lançamentos, músicas, arquivos e registros de royalties? Esta ação não pode ser desfeita.`)) return;
    setError('');
    setNotice('');
    try {
      await api.del(`/admin/artists/${artist.id}`);
      setNotice('Artista excluído.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const setCreate = (key) => (event) => setCreateForm((prev) => ({ ...prev, [key]: event.target.value }));
  const setEdit = (key) => (event) => setEditForm((prev) => ({ ...prev, [key]: event.target.value }));

  return (
    <div className="stack">
      {error ? <p className="alert alert-error">{error}</p> : null}
      {notice ? <p className="alert alert-success">{notice}</p> : null}

      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <input
          className="input"
          style={{ maxWidth: 320 }}
          placeholder="Buscar por nome, gênero, cidade ou e-mail"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Buscar artistas"
        />
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
          <Icon name="plus" size={16} /> Cadastrar artista
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={artists.length ? 'Nenhum artista encontrado' : 'Nenhum artista cadastrado'}>
          {artists.length ? 'Tente outro termo de busca.' : 'Cadastre o primeiro artista para iniciar o catálogo da PICAPAU CDs.'}
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Artista</th>
                <th>Acesso</th>
                <th>Lançamentos</th>
                <th>Execuções</th>
                <th>Royalties</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((artist) => (
                <tr key={artist.id}>
                  <td>
                    <div className="cell-main">
                      <div className="avatar" style={{ width: 34, height: 34, fontSize: 13 }}>
                        {artist.photo_url ? <img src={artist.photo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }} /> : artist.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <strong>{artist.name}</strong>
                        <div className="small muted">
                          {[artist.genre, artist.city].filter(Boolean).join(' · ') || 'Sem gênero/cidade'}
                          {artist.created_at ? ` · desde ${formatDate(artist.created_at)}` : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    {artist.user_email ? <span className="small">{artist.user_email}</span> : <span className="small muted">Sem conta</span>}
                  </td>
                  <td className="mono">
                    {num(artist.releases)}
                    <div className="small muted">{num(artist.approved)} aprov. · {num(artist.pending)} análise</div>
                  </td>
                  <td className="mono">{num(artist.streams)}</td>
                  <td className="mono">{brl(artist.royalties)}</td>
                  <td>
                    <span className={`badge ${artist.status === 'ativo' ? 'badge-aprovado' : 'badge-rejeitado'}`}>
                      {artist.status === 'ativo' ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td>
                    <div className="cell-actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(artist)}>Editar</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleStatus(artist)}>
                        {artist.status === 'ativo' ? 'Desativar' : 'Reativar'}
                      </button>
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => removeArtist(artist)}>Excluir</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {creating ? (
        <Modal title="Cadastrar artista" subtitle="Crie o cadastro do artista. Opcionalmente, defina um e-mail e senha para que ele acesse o painel." onClose={() => setCreating(false)}>
          <form onSubmit={createArtist} className="stack">
            <div className="form-grid">
              <div className="field">
                <label htmlFor="ar-name">Nome artístico</label>
                <input id="ar-name" className="input" required maxLength={90} value={createForm.name} onChange={setCreate('name')} />
              </div>
              <div className="field">
                <label htmlFor="ar-genre">Gênero musical</label>
                <input id="ar-genre" className="input" maxLength={60} value={createForm.genre} onChange={setCreate('genre')} placeholder="Ex.: MPB, Sertanejo, Rap" />
              </div>
              <div className="field">
                <label htmlFor="ar-city">Cidade</label>
                <input id="ar-city" className="input" maxLength={90} value={createForm.city} onChange={setCreate('city')} />
              </div>
              <div className="field">
                <label htmlFor="ar-email">E-mail de acesso (opcional)</label>
                <input id="ar-email" className="input" type="email" maxLength={160} value={createForm.email} onChange={setCreate('email')} placeholder="artista@email.com" />
              </div>
              <div className="field">
                <label htmlFor="ar-pass">Senha de acesso (opcional)</label>
                <input id="ar-pass" className="input" type="password" maxLength={100} value={createForm.password} onChange={setCreate('password')} placeholder="Mínimo 6 caracteres" disabled={!createForm.email} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="ar-bio">Biografia</label>
              <textarea id="ar-bio" className="input" rows={3} maxLength={1500} value={createForm.bio} onChange={setCreate('bio')} />
            </div>
            <p className="small muted" style={{ margin: 0 }}>
              {createForm.email && !createForm.password
                ? 'Sem senha informada, a conta será criada com a senha padrão Picapau@2026. Oriente o artista a alterá-la no perfil.'
                : 'Informe e-mail e senha para liberar o acesso do artista ao painel imediatamente.'}
            </p>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <span className="spinner" /> : <Icon name="plus" size={16} />} Cadastrar
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {editing ? (
        <Modal title={`Editar ${editing.name}`} subtitle="Atualize os dados do artista ou mude o status do acesso." onClose={() => setEditing(null)}>
          <form onSubmit={saveEdit} className="stack">
            <div className="form-grid">
              <div className="field">
                <label htmlFor="edt-name">Nome artístico</label>
                <input id="edt-name" className="input" required maxLength={90} value={editForm.name} onChange={setEdit('name')} />
              </div>
              <div className="field">
                <label htmlFor="edt-genre">Gênero musical</label>
                <input id="edt-genre" className="input" maxLength={60} value={editForm.genre} onChange={setEdit('genre')} />
              </div>
              <div className="field">
                <label htmlFor="edt-city">Cidade</label>
                <input id="edt-city" className="input" maxLength={90} value={editForm.city} onChange={setEdit('city')} />
              </div>
              <div className="field">
                <label htmlFor="edt-status">Status</label>
                <select id="edt-status" className="input" value={editForm.status} onChange={setEdit('status')}>
                  <option value="ativo">Ativo</option>
                  <option value="inativo">Inativo</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label htmlFor="edt-bio">Biografia</label>
              <textarea id="edt-bio" className="input" rows={3} maxLength={1500} value={editForm.bio} onChange={setEdit('bio')} />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <span className="spinner" /> : <Icon name="check" size={16} />} Salvar alterações
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
