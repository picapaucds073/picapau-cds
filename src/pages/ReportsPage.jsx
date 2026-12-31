import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, brl, formatDateTime, num, TYPE_LABEL } from '../api.js';
import { BarChart, EmptyState, StatCard, StatusBadge } from '../components/Ui.jsx';

export default function ReportsPage({ admin = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(admin ? '/admin/reports' : '/artist/reports')
      .then(setData)
      .catch((err) => setError(err.message));
  }, [admin]);

  if (error) return <p className="alert alert-error">{error}</p>;
  if (!data) return <div className="loading-screen"><div className="spinner" /></div>;

  const { totals, releasesByStatus, monthly, byPlatform, generatedAt } = data;
  const topTracks = data.topTracks || [];
  const topArtists = data.topArtists || [];
  const pendingReleases = data.pendingReleases || [];

  return (
    <div className="stack">
      <div className="stat-grid">
        {admin ? (
          <>
            <StatCard label="Artistas cadastrados" value={num(totals.artists)} icon="artists" hint={`${num(totals.activeArtists)} ativos`} />
            <StatCard label="Lançamentos" value={num(totals.releases)} icon="disc" hint={`${releasesByStatus.aprovado} aprovados · ${releasesByStatus.em_analise} em análise`} />
            <StatCard label="Músicas" value={num(totals.tracks)} icon="music" hint={`${num(totals.streams)} execuções registradas`} />
            <StatCard label="Royalties a pagar" value={brl(totals.royaltyPending)} icon="wallet" hint={`Bruto ${brl(totals.royaltyGross)} · pago ${brl(totals.royaltyPaid)}`} />
          </>
        ) : (
          <>
            <StatCard label="Seus lançamentos" value={num(totals.releases)} icon="disc" hint={`${releasesByStatus.aprovado} aprovados · ${releasesByStatus.em_analise} em análise`} />
            <StatCard label="Músicas" value={num(totals.tracks)} icon="music" hint={`${num(totals.streams)} execuções registradas`} />
            <StatCard label="Royalties recebidos" value={brl(totals.royaltyPaid)} icon="check" hint={`A receber: ${brl(totals.royaltyPending)}`} />
            <StatCard label="Total histórico" value={brl(totals.royaltyTotal)} icon="wallet" hint={`Bruto ${brl(totals.royaltyGross)}`} />
          </>
        )}
      </div>

      <div className="two-col">
        <div className="card">
          <h2 className="card-title">Royalties por mês</h2>
          <BarChart data={monthly} valueKey="artist_amount" labelKey="month" />
        </div>
        <div className="card">
          <h2 className="card-title">Execuções por plataforma</h2>
          <BarChart data={monthly.map((row) => ({ month: row.month, streams: row.streams }))} valueKey="streams" labelKey="month" format={num} soft />
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <h2 className="card-title">Receita por plataforma</h2>
          {byPlatform.length === 0 ? (
            <EmptyState title="Sem receitas registradas">Os dados aparecem quando houver lançamentos de royalties por plataforma.</EmptyState>
          ) : (
            <div className="table-wrap" style={{ border: 'none', background: 'transparent' }}>
              <table>
                <thead>
                  <tr>
                    <th>Plataforma</th>
                    <th>Execuções</th>
                    <th>Bruto</th>
                    <th>{admin ? 'Artistas' : 'Seu repasse'}</th>
                  </tr>
                </thead>
                <tbody>
                  {byPlatform.map((row) => (
                    <tr key={row.platform}>
                      <td>{row.platform}</td>
                      <td className="mono">{num(row.streams)}</td>
                      <td className="mono">{row.gross !== undefined ? brl(row.gross) : '—'}</td>
                      <td className="mono"><strong>{brl(admin ? row.artist_amount : row.amount)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="card-title">Lançamentos por status</h2>
          <div className="kv">
            {Object.entries(releasesByStatus).map(([status, total]) => (
              <div className="kv-row" key={status}>
                <StatusBadge status={status} />
                <strong className="mono">{num(total)}</strong>
              </div>
            ))}
          </div>
        </div>
      </div>

      {admin ? (
        <div className="two-col">
          <div className="card">
            <h2 className="card-title">Artistas em destaque</h2>
            {topArtists.length === 0 ? (
              <EmptyState title="Nenhum artista cadastrado">Cadastre artistas para acompanhar o desempenho.</EmptyState>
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
                    {topArtists.map((artist) => (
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

          <div className="card">
            <h2 className="card-title">Aguardando aprovação</h2>
            {pendingReleases.length === 0 ? (
              <EmptyState title="Nada pendente">Nenhum lançamento em análise no momento.</EmptyState>
            ) : (
              pendingReleases.map((album) => (
                <Link key={album.id} to={`/admin/lancamentos/${album.id}`} className="list-row" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="list-main">
                    <strong>{album.title}</strong>
                    <span className="small muted">{album.artist_name} · {TYPE_LABEL[album.type]} · enviado em {formatDateTime(album.submitted_at)}</span>
                  </div>
                  <span className="list-side"><StatusBadge status={album.status} /></span>
                </Link>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="card">
          <h2 className="card-title">Músicas mais executadas</h2>
          {topTracks.length === 0 ? (
            <EmptyState title="Sem músicas cadastradas">Envie músicas nos seus lançamentos para acompanhar o desempenho.</EmptyState>
          ) : (
            <div className="table-wrap" style={{ border: 'none', background: 'transparent' }}>
              <table>
                <thead>
                  <tr>
                    <th>Música</th>
                    <th>Lançamento</th>
                    <th>Execuções</th>
                  </tr>
                </thead>
                <tbody>
                  {topTracks.map((track) => (
                    <tr key={track.id}>
                      <td>{track.title}</td>
                      <td>{track.album_title}</td>
                      <td className="mono"><strong>{num(track.plays)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <p className="small muted" style={{ margin: 0 }}>Relatório gerado em {formatDateTime(generatedAt)}.</p>
    </div>
  );
}
