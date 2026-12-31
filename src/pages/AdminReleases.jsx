import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatDateTime, num, TYPE_LABEL } from '../api.js';
import { CoverArt, EmptyState, StatusBadge, TypeBadge } from '../components/Ui.jsx';
import { Icon } from '../components/Icon.jsx';

const TABS = [
  { key: '', label: 'Todos' },
  { key: 'em_analise', label: 'Em análise' },
  { key: 'aprovado', label: 'Aprovados' },
  { key: 'rejeitado', label: 'Rejeitados' },
  { key: 'rascunho', label: 'Rascunhos' },
];

export default function AdminReleases() {
  const [tab, setTab] = useState('');
  const [albums, setAlbums] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    api
      .get(`/admin/releases${tab ? `?status=${tab}` : ''}`)
      .then((result) => {
        setAlbums(result.albums || []);
        setError('');
      })
      .catch((err) => setError(err.message));
  }, [tab]);

  useEffect(load, [load]);

  const approve = async (album) => {
    if (!window.confirm(`Aprovar o lançamento "${album.title}" de ${album.artist_name}? Ele será liberado no catálogo.`)) return;
    setBusyId(album.id);
    setError('');
    setNotice('');
    try {
      await api.post(`/admin/releases/${album.id}/review`, { decision: 'aprovar', notes: '' });
      setNotice(`Lançamento "${album.title}" aprovado.`);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="stack">
      {error ? <p className="alert alert-error">{error}</p> : null}
      {notice ? <p className="alert alert-success">{notice}</p> : null}

      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div className="tabs">
          {TABS.map((item) => (
            <button key={item.key} type="button" className={`tab ${tab === item.key ? 'active' : ''}`} onClick={() => setTab(item.key)}>
              {item.label}
            </button>
          ))}
        </div>
        <Link to="/admin/relatorios" className="btn btn-ghost btn-sm">
          <Icon name="report" size={16} /> Relatórios
        </Link>
      </div>

      <p className="small muted" style={{ margin: 0 }}>
        Abra um lançamento para ouvir as músicas, analisar a capa e registrar o parecer de aprovação ou rejeição.
      </p>

      {albums === null ? (
        <div className="loading-screen"><div className="spinner" /></div>
      ) : albums.length === 0 ? (
        <EmptyState title="Nenhum lançamento neste filtro">
          {tab === 'em_analise' ? 'Tudo em dia: não há lançamentos aguardando aprovação.' : 'Altere o filtro acima para visualizar outros lançamentos.'}
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Lançamento</th>
                <th>Artista</th>
                <th>Tipo</th>
                <th>Faixas</th>
                <th>Execuções</th>
                <th>Lançamento previsto</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {albums.map((album) => (
                <tr key={album.id}>
                  <td>
                    <div className="cell-main">
                      <CoverArt src={album.cover_url} alt={`Capa de ${album.title}`} iconSize={22} />
                      <div>
                        <Link to={`/admin/lancamentos/${album.id}`} style={{ color: 'inherit', fontWeight: 600 }}>{album.title}</Link>
                        <div className="small muted">
                          {album.genre || 'Sem gênero'}
                          {album.status === 'em_analise' && album.submitted_at ? ` · enviado em ${formatDateTime(album.submitted_at)}` : ''}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>{album.artist_name}</td>
                  <td><TypeBadge type={album.type} /></td>
                  <td className="mono">{num(album.tracks_count)}</td>
                  <td className="mono">{num(album.streams)}</td>
                  <td>{formatDate(album.release_date)}</td>
                  <td><StatusBadge status={album.status} /></td>
                  <td>
                    <div className="cell-actions">
                      <Link to={`/admin/lancamentos/${album.id}`} className="btn btn-ghost btn-sm">
                        {album.status === 'em_analise' ? 'Analisar' : 'Abrir'}
                      </Link>
                      {album.status === 'em_analise' ? (
                        <button type="button" className="btn btn-success btn-sm" onClick={() => approve(album)} disabled={busyId === album.id}>
                          {busyId === album.id ? <span className="spinner" /> : 'Aprovar'}
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="small muted" style={{ margin: 0 }}>Tipo de lançamento: {Object.values(TYPE_LABEL).join(', ')}.</p>
    </div>
  );
}
