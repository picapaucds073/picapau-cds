import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, brl, num, monthLabel } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { BarChart, EmptyState, StatCard, StatusBadge, TypeBadge } from '../components/Ui.jsx';
import { Icon } from '../components/Icon.jsx';

export default function ArtistDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/albums/artist/dashboard').then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="alert alert-error">{error}</p>;
  if (!data) return <div className="loading-screen"><div className="spinner" /></div>;

  const { artist, statusCounts, totals, recentAlbums, recentRoyalties, monthly } = data;

  return (
    <div className="stack">
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div>
            <span className="eyebrow"><Icon name="artists" size={14} /> Bem-vindo, {artist.name}</span>
            <h2 style={{ margin: '8px 0 4px' }}>Sua carreira na PICAPAU CDs</h2>
            <p className="muted small">
              {artist.genre ? `Gênero: ${artist.genre} · ` : ''}Envie lançamentos, acompanhe a aprovação e veja seus royalties.
            </p>
          </div>
          <Link className="btn btn-primary" to="/app/lancamentos">
            <Icon name="plus" size={16} /> Novo lançamento
          </Link>
        </div>
      </div>

      <div className="stat-grid">
        <StatCard label="Lançamentos" value={num(totals.releases)} icon="disc" hint={`${statusCounts.aprovado} aprovado(s) · ${statusCounts.em_analise} em análise`} />
        <StatCard label="Músicas no catálogo" value={num(totals.tracks)} icon="music" hint="Inclui faixas em rascunho" />
        <StatCard label="Execuções" value={num(totals.streams)} icon="chart" hint="Soma de reproduções registradas" />
        <StatCard label="Royalties a receber" value={brl(totals.royaltiesPending)} icon="wallet" hint={`Total histórico: ${brl(totals.royaltiesTotal)}`} />
      </div>

      {(statusCounts.em_analise > 0 || statusCounts.rejeitado > 0) && (
        <div className={`alert ${statusCounts.rejeitado > 0 ? 'alert-error' : 'alert-info'}`}>
          <Icon name="shield" size={16} />{' '}
          {statusCounts.em_analise > 0 ? `${statusCounts.em_analise} lançamento(s) em análise pelo administrador. ` : ''}
          {statusCounts.rejeitado > 0 ? `${statusCounts.rejeitado} lançamento(s) rejeitado(s) — confira o parecer e reenvie.` : ''}
        </div>
      )}

      <div className="two-col">
        <div className="card">
          <h2 className="card-title">Últimos lançamentos</h2>
          {recentAlbums.length === 0 ? (
            <EmptyState title="Você ainda não tem lançamentos">
              Crie seu primeiro single, EP ou álbum em <Link to="/app/lancamentos">Lançamentos</Link>.
            </EmptyState>
          ) : (
            recentAlbums.map((album) => (
              <Link key={album.id} to={`/app/lancamentos/${album.id}`} className="list-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="list-main">
                  <strong>{album.title}</strong>
                  <span className="small muted">
                    <TypeBadge type={album.type} /> · {num(album.tracks_count)} faixa(s) · {num(album.streams)} execuções
                  </span>
                </div>
                <div className="list-side">
                  <StatusBadge status={album.status} />
                </div>
              </Link>
            ))
          )}
          <div className="row" style={{ marginTop: 16 }}>
            <Link className="btn btn-ghost btn-sm" to="/app/lancamentos">Ver todos os lançamentos</Link>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Royalties recentes</h2>
          {recentRoyalties.length === 0 ? (
            <EmptyState title="Sem royalties registrados">Os repasses aparecem aqui quando o administrador lançar receitas para suas músicas.</EmptyState>
          ) : (
            <div className="kv">
              {recentRoyalties.map((entry) => (
                <div className="kv-row" key={entry.id}>
                  <div>
                    <strong>{brl(entry.artist_amount)}</strong>
                    <div className="small muted">
                      {monthLabel(entry.reference_month)} · {entry.platform}
                      {entry.album_title ? ` · ${entry.album_title}` : ''}
                    </div>
                  </div>
                  <span className={`badge ${entry.status === 'pago' ? 'badge-paid' : 'badge-pending'}`}>
                    {entry.status === 'pago' ? 'Pago' : 'A pagar'}
                  </span>
                </div>
              ))}
            </div>
          )}
          <div className="row" style={{ marginTop: 16 }}>
            <Link className="btn btn-ghost btn-sm" to="/app/royalties">Ver royalties</Link>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Evolução mensal de royalties</h2>
        <BarChart data={monthly} valueKey="artist_amount" labelKey="month" />
      </div>
    </div>
  );
}
