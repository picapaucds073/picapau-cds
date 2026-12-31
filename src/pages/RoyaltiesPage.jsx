import { useCallback, useEffect, useState } from 'react';
import { api, brl, formatDate, monthLabel, num } from '../api.js';
import { EmptyState, Modal, StatCard } from '../components/Ui.jsx';
import { Icon } from '../components/Icon.jsx';

const PLATFORMS = ['Spotify', 'Deezer', 'Apple Music', 'YouTube Music', 'Amazon Music', 'Tidal', 'Outro'];
const EMPTY = {
  artist_id: '',
  album_id: '',
  platform: 'Spotify',
  reference_month: '',
  streams: '',
  gross_amount: '',
  artist_rate: '70',
  notes: '',
};

export default function RoyaltiesPage({ admin = false }) {
  const [data, setData] = useState(null);
  const [options, setOptions] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [filters, setFilters] = useState({ artist_id: '', platform: '', month: '' });

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (admin) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.set(key, value);
      });
    }
    const query = params.toString();
    api
      .get(`/royalties${query ? `?${query}` : ''}`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, [admin, filters]);

  useEffect(load, [load]);

  useEffect(() => {
    if (!admin) return;
    api
      .get('/royalty-options')
      .then((result) => {
        setOptions(result);
        setForm((prev) => ({ ...prev, reference_month: prev.reference_month || result.currentMonth }));
      })
      .catch((err) => setError(err.message));
  }, [admin]);

  if (error && !data) return <p className="alert alert-error">{error}</p>;
  if (!data) return <div className="loading-screen"><div className="spinner" /></div>;

  const { entries, summary } = data;
  const albumsForArtist = (options?.albums || []).filter((album) => String(album.artist_id) === String(form.artist_id));

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const createEntry = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.post('/admin/royalties', {
        ...form,
        album_id: form.album_id || null,
        artist_rate: Number(form.artist_rate || 0) / 100,
      });
      setOpen(false);
      setForm((prev) => ({ ...EMPTY, reference_month: options?.currentMonth || prev.reference_month }));
      setNotice('Repasse de royalties registrado.');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const markPaid = async (entry) => {
    if (!window.confirm(`Marcar o repasse de ${brl(entry.artist_amount)} para ${entry.artist_name} como pago?`)) return;
    try {
      await api.patch(`/admin/royalties/${entry.id}/pay`, {});
      setNotice('Repasse marcado como pago.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const removeEntry = async (entry) => {
    if (!window.confirm('Excluir este lançamento de royalties? O histórico do artista será recalculado.')) return;
    try {
      await api.del(`/admin/royalties/${entry.id}`);
      setNotice('Registro de royalties excluído.');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="stack">
      {error ? <p className="alert alert-error">{error}</p> : null}
      {notice ? <p className="alert alert-success">{notice}</p> : null}

      <div className="stat-grid">
        <StatCard label="Receita bruta registrada" value={brl(summary.gross)} icon="chart" hint="Soma dos valores informados por plataforma" />
        <StatCard label={admin ? 'Total devido a artistas' : 'Seus royalties'} value={brl(admin ? summary.artistTotal : summary.artistTotal)} icon="wallet" hint={`${num(summary.streams)} execuções informadas`} />
        <StatCard label="Já pago" value={brl(summary.paid)} icon="check" hint="Repasses quitados" />
        <StatCard label="A pagar" value={brl(summary.pending)} icon="upload" hint="Repasses pendentes" />
      </div>

      {admin ? (
        <>
          <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              <select className="input" style={{ minWidth: 170 }} value={filters.artist_id} onChange={(e) => setFilters((f) => ({ ...f, artist_id: e.target.value }))} aria-label="Filtrar por artista">
                <option value="">Todos os artistas</option>
                {(options?.artists || []).map((artist) => (
                  <option key={artist.id} value={artist.id}>{artist.name}</option>
                ))}
              </select>
              <select className="input" style={{ minWidth: 160 }} value={filters.platform} onChange={(e) => setFilters((f) => ({ ...f, platform: e.target.value }))} aria-label="Filtrar por plataforma">
                <option value="">Todas as plataformas</option>
                {PLATFORMS.map((platform) => (
                  <option key={platform} value={platform}>{platform}</option>
                ))}
              </select>
              <input type="month" className="input" style={{ minWidth: 160 }} value={filters.month} onChange={(e) => setFilters((f) => ({ ...f, month: e.target.value }))} aria-label="Filtrar por mês" />
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>
              <Icon name="plus" size={16} /> Registrar royalties
            </button>
          </div>

          <p className="small muted" style={{ margin: 0 }}>
            Os valores são lançados manualmente pelo administrador com base nos relatórios oficiais de cada plataforma. Nenhuma plataforma de streaming está conectada automaticamente.
          </p>
        </>
      ) : (
        <p className="small muted" style={{ margin: 0 }}>
          Seus repasses são lançados pelo administrador da PICAPAU CDs. Em caso de dúvida sobre um valor, entre em contato pelo suporte da plataforma.
        </p>
      )}

      {entries.length === 0 ? (
        <EmptyState title="Nenhum royalty registrado">
          {admin ? 'Use o botão “Registrar royalties” para lançar receitas de um artista.' : 'Assim que o administrador lançar receitas das suas músicas, elas aparecerão aqui.'}
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Mês</th>
                {admin ? <th>Artista</th> : null}
                <th>Plataforma</th>
                <th>Lançamento</th>
                <th>Execuções</th>
                <th>Bruto</th>
                <th>Repasse</th>
                <th>Status</th>
                {admin ? <th>Ações</th> : null}
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{monthLabel(entry.reference_month)}</td>
                  {admin ? <td>{entry.artist_name}</td> : null}
                  <td>{entry.platform}</td>
                  <td>{entry.album_title || '—'}</td>
                  <td className="mono">{num(entry.streams)}</td>
                  <td className="mono">{brl(entry.gross_amount)}</td>
                  <td className="mono"><strong>{brl(entry.artist_amount)}</strong></td>
                  <td>
                    <span className={`badge ${entry.status === 'pago' ? 'badge-paid' : 'badge-pending'}`}>
                      {entry.status === 'pago' ? 'Pago' : 'A pagar'}
                    </span>
                  </td>
                  {admin ? (
                    <td>
                      <div className="cell-actions">
                        {entry.status !== 'pago' ? (
                          <button type="button" className="btn btn-success btn-sm" onClick={() => markPaid(entry)}>Pagar</button>
                        ) : null}
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => removeEntry(entry)}>Excluir</button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {admin && entries.some((entry) => entry.status === 'pago') ? (
        <p className="small muted" style={{ margin: 0 }}>
          Último repasse quitado em {formatDate(entries.filter((entry) => entry.paid_at).map((entry) => entry.paid_at).sort().pop())}.
        </p>
      ) : null}

      {open ? (
        <Modal title="Registrar royalties" subtitle="Informe a receita bruta da plataforma e o percentual que cabe ao artista. O valor do repasse é calculado automaticamente." onClose={() => setOpen(false)}>
          <form onSubmit={createEntry} className="stack">
            <div className="form-grid">
              <div className="field">
                <label htmlFor="ry-artist">Artista</label>
                <select id="ry-artist" className="input" required value={form.artist_id} onChange={(e) => setForm((prev) => ({ ...prev, artist_id: e.target.value, album_id: '' }))}>
                  <option value="">Selecione</option>
                  {(options?.artists || []).map((artist) => (
                    <option key={artist.id} value={artist.id}>{artist.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ry-album">Lançamento (opcional)</label>
                <select id="ry-album" className="input" value={form.album_id} onChange={set('album_id')} disabled={!form.artist_id}>
                  <option value="">Todos / não vinculado</option>
                  {albumsForArtist.map((album) => (
                    <option key={album.id} value={album.id}>{album.title} ({album.status})</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ry-platform">Plataforma</label>
                <select id="ry-platform" className="input" value={form.platform} onChange={set('platform')}>
                  {PLATFORMS.map((platform) => (
                    <option key={platform} value={platform}>{platform}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ry-month">Mês de referência</label>
                <input id="ry-month" className="input" type="month" required value={form.reference_month} onChange={set('reference_month')} />
              </div>
              <div className="field">
                <label htmlFor="ry-streams">Execuções</label>
                <input id="ry-streams" className="input" type="number" min="0" step="1" value={form.streams} onChange={set('streams')} placeholder="0" />
              </div>
              <div className="field">
                <label htmlFor="ry-gross">Receita bruta (R$)</label>
                <input id="ry-gross" className="input" type="number" min="0" step="0.01" required value={form.gross_amount} onChange={set('gross_amount')} placeholder="0,00" />
              </div>
              <div className="field">
                <label htmlFor="ry-rate">Percentual do artista (%)</label>
                <input id="ry-rate" className="input" type="number" min="0" max="100" step="0.1" value={form.artist_rate} onChange={set('artist_rate')} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="ry-notes">Observações</label>
              <input id="ry-notes" className="input" maxLength={500} value={form.notes} onChange={set('notes')} placeholder="Ex.: relatório oficial de fevereiro" />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancelar</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? <span className="spinner" /> : <Icon name="plus" size={16} />} Registrar
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
