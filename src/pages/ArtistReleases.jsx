import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, num, TYPE_LABEL, formatDate } from '../api.js';
import { CoverArt, EmptyState, Modal, StatusBadge, TypeBadge } from '../components/Ui.jsx';
import { Icon } from '../components/Icon.jsx';

const EMPTY = { title: '', type: 'single', genre: '', release_date: '', description: '' };
const FILTERS = ['todos', 'rascunho', 'em_analise', 'aprovado', 'rejeitado'];

export default function ArtistReleases() {
  const [albums, setAlbums] = useState(null);
  const [filter, setFilter] = useState('todos');
  const [error, setError] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api
      .get('/albums')
      .then((data) => setAlbums(data.albums))
      .catch((err) => setError(err.message));
  }, []);

  useEffect(load, [load]);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const create = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api.post('/albums', form);
      setOpen(false);
      setForm(EMPTY);
      load();
      window.location.assign(`/app/lancamentos/${data.album.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const visible = (albums || []).filter((album) => filter === 'todos' || album.status === filter);

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <p className="muted" style={{ margin: 0 }}>
          Crie lançamentos, envie capa e músicas e submeta para análise do administrador.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
          <Icon name="plus" size={16} /> Novo lançamento
        </button>
      </div>

      {error ? <p className="alert alert-error">{error}</p> : null}

      <div className="tabs">
        {FILTERS.map((status) => (
          <button key={status} type="button" className={`tab${filter === status ? ' active' : ''}`} onClick={() => setFilter(status)}>
            {status === 'todos' ? 'Todos' : status === 'em_analise' ? 'Em análise' : status.charAt(0).toUpperCase() + status.slice(1)}
            {status !== 'todos' && albums ? ` (${albums.filter((a) => a.status === status).length})` : ''}
          </button>
        ))}
      </div>

      {!albums ? (
        <div className="loading-screen"><div className="spinner" /></div>
      ) : visible.length === 0 ? (
        <EmptyState title="Nenhum lançamento nesta aba">
          {filter === 'todos' ? 'Comece criando seu primeiro single, EP ou álbum.' : 'Troque o filtro ou crie um novo lançamento.'}
        </EmptyState>
      ) : (
        <div className="catalog-grid">
          {visible.map((album) => (
            <Link key={album.id} to={`/app/lancamentos/${album.id}`} className="release-card" style={{ textDecoration: 'none', color: 'inherit' }}>
              <CoverArt src={album.cover_url} alt={`Capa de ${album.title}`} className="cover" />
              <div className="release-body">
                <h3>{album.title}</h3>
                <span className="release-meta">
                  {formatDate(album.release_date)} · {num(album.tracks_count)} faixa(s) · {num(album.streams)} execuções
                </span>
                <div className="release-tags">
                  <TypeBadge type={album.type} />
                  <StatusBadge status={album.status} />
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {open ? (
        <Modal
          title="Novo lançamento"
          subtitle="Preencha os dados básicos. Depois você envia a capa e as músicas na página do lançamento."
          onClose={() => setOpen(false)}
        >
          <form onSubmit={create} className="stack">
            <div className="field">
              <label htmlFor="rel-title">Título</label>
              <input id="rel-title" className="input" required maxLength={120} value={form.title} onChange={set('title')} placeholder="Nome do single, EP ou álbum" />
            </div>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="rel-type">Tipo</label>
                <select id="rel-type" className="input" value={form.type} onChange={set('type')}>
                  {Object.entries(TYPE_LABEL).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="rel-genre">Gênero</label>
                <input id="rel-genre" className="input" maxLength={60} value={form.genre} onChange={set('genre')} placeholder="Ex.: Pop, MPB, Sertanejo" />
              </div>
              <div className="field">
                <label htmlFor="rel-date">Data de lançamento</label>
                <input id="rel-date" className="input" type="date" value={form.release_date} onChange={set('release_date')} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="rel-desc">Descrição</label>
              <textarea id="rel-desc" className="input" rows={3} maxLength={1200} value={form.description} onChange={set('description')} placeholder="Conte sobre o conceito do lançamento" />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <span className="spinner" /> : <Icon name="plus" size={16} />} Criar lançamento
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
