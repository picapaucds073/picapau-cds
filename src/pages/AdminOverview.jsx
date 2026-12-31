import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, brl, formatDateTime, monthLabel, num } from '../api.js';
import { BarChart, EmptyState, StatCard, StatusBadge, TypeBadge } from '../components/Ui.jsx';
import { Icon } from '../components/Icon.jsx';

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [integrations, setIntegrations] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([api.get('/admin/reports'), api.get('/admin/integrations')])
      .then(([reports, integrationData]) => {
        setData(reports);
        setIntegrations(integrationData);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="alert alert-error">{error}</p>;
  if (!data) return <div className="loading-screen"><div className="spinner" /></div>;

  const { totals, releasesByStatus, monthly, pendingReleases, topArtists, generatedAt } = data;
  const platforms = integrations?.platforms || [];
  const connected = platforms.filter((platform) => platform.connected).length;

  return (
    <div className="stack">
      <div className="stat-grid">
        <StatCard label="Artistas cadastrados" value={num(totals.artists)} icon="artists" hint={`${num(totals.activeArtists)} ativos na plataforma`} />
        <StatCard label="Lançamentos em análise" value={num(releasesByStatus.em_analise)} icon="shield" hint="Aguardando aprovação ou rejeição" />
        <StatCard label="Lançamentos aprovados" value={num(releasesByStatus.aprovado)} icon="disc" hint={`${num(totals.releases)} lançamentos no total`} />
        <StatCard label="Royalties a pagar" value={brl(totals.royaltyPending)} icon="wallet" hint={`Pago: ${brl(totals.royaltyPaid)} · Bruto: ${brl(totals.royaltyGross)}`} />
      </div>

      <div className="two-col">
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <h2 className="card-title" style={{ margin: 0 }}>Fila de aprovação</h2>
            <Link to="/admin/lancamentos" className="btn btn-ghost btn-sm">Ver todos</Link>
          </div>
          {pendingReleases.length === 0 ? (
            <EmptyState title="Nenhum lançamento em análise">
              Quando um artista enviar um lançamento, ele aparecerá aqui para sua aprovação.
            </EmptyState>
          ) : (
            pendingReleases.map((album) => (
              <Link key={album.id} to={`/admin/lancamentos/${album.id}`} className="list-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="list-main">
                  <strong>{album.title}</strong>
                  <span className="small muted">{album.artist_name} · {album.tracks_count} faixa(s) · enviado em {formatDateTime(album.submitted_at)}</span>
                </div>
                <span className="list-side">
                  <TypeBadge type={album.type} />
                  <StatusBadge status={album.status} />
                </span>
              </Link>
            ))
          )}
        </div>

        <div className="card">
          <h2 className="card-title">Royalties por mês</h2>
          {monthly.length ? (
            <BarChart data={monthly} valueKey="artist_amount" labelKey="month" soft />
          ) : (
            <EmptyState title="Sem dados de royalties">Registre os repasses no módulo de royalties para visualizar a evolução.</EmptyState>
          )}
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h2 className="card-title">Artistas em destaque</h2>
          {topArtists.length === 0 ? (
            <EmptyState title="Nenhum artista cadastrado">
              Cadastre artistas no menu <Link to="/admin/artistas">Artistas</Link> para começar.
            </EmptyState>
          ) : (
            <div className="table-wrap" style={{ border: 'none', background: 'transparent' }}>
              <table>
                <thead>
                  <tr>
                    <th>Artista</th>
                    <th>Aprovados</th>
                    <th>Execuções</th>
                    <th>Royalties</th>
                  </tr>
                </thead>
                <tbody>
                  {topArtists.slice(0, 6).map((artist) => (
                    <tr key={artist.id}>
                      <td>{artist.name}{artist.genre ? <div className="small muted">{artist.genre}</div> : null}</td>
                      <td className="mono">{num(artist.approved)}</td>
                      <td className="mono">{num(artist.streams)}</td>
                      <td className="mono"><strong>{brl(artist.royalties)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="stack">
          <div className="card">
            <h2 className="card-title">Integrações de streaming</h2>
            <p className="muted small" style={{ marginTop: 0 }}>
              {platforms.length
                ? `${connected} de ${platforms.length} plataformas autorizadas. Spotify, Deezer e Apple Music permanecem prontas para uma conexão oficial futura — nenhuma distribuição é simulada.`
                : 'Integrações preparadas para uma conexão oficial futura.'}
            </p>
            <div className="kv">
              {platforms.map((platform) => (
                <div className="kv-row" key={platform.key || platform.name}>
                  <span>{platform.name || platform.key}</span>
                  <span className={`badge ${platform.connected ? 'badge-aprovado' : 'badge-rascunho'}`}>
                    {platform.connected ? 'Conectada' : platform.configured ? 'Credenciais configuradas' : 'Aguardando conexão'}
                  </span>
                </div>
              ))}
            </div>
            <Link to="/admin/integracoes" className="btn btn-ghost btn-sm" style={{ marginTop: 12 }}>
              <Icon name="plug" size={16} /> Ver integrações
            </Link>
          </div>

          <div className="card">
            <h2 className="card-title">Resumo do catálogo</h2>
            <div className="kv">
              <div className="kv-row"><span className="muted">Músicas cadastradas</span><span className="mono">{num(totals.tracks)}</span></div>
              <div className="kv-row"><span className="muted">Execuções registradas</span><span className="mono">{num(totals.streams)}</span></div>
              <div className="kv-row"><span className="muted">Lançamentos rejeitados</span><span className="mono">{num(releasesByStatus.rejeitado)}</span></div>
              <div className="kv-row"><span className="muted">Rascunhos</span><span className="mono">{num(releasesByStatus.rascunho)}</span></div>
              <div className="kv-row"><span className="muted">Atualizado em</span><span>{formatDateTime(generatedAt)}</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
