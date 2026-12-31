import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, brl, formatDate, formatDateTime, num, TYPE_LABEL } from '../api.js';
import { CoverArt, Modal, StatusBadge, TrackRow, TypeBadge } from '../components/Ui.jsx';
import { Icon } from '../components/Icon.jsx';

const STATUS_HINT = {
  rascunho: 'Rascunho — envie capa e músicas e depois submeta para análise.',
  em_analise: 'Em análise — aguardando aprovação do administrador.',
  aprovado: 'Aprovado — lançamento liberado no catálogo da plataforma.',
  rejeitado: 'Rejeitado — corrija o necessário e submeta novamente.',
};

export default function ReleaseDetail({ mode = 'artist' }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const isAdmin = mode === 'admin';
  const backTo = isAdmin ? '/admin/lancamentos' : '/app/lancamentos';

  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [trackForm, setTrackForm] = useState({ title: '', explicit: false });
  const [audioFile, setAudioFile] = useState(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [review, setReview] = useState({ decision: '', notes: '' });
  const coverRef = useRef(null);
  const audioRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const result = await api.get(`/albums/${id}`);
      setData(result);
      setForm({
        title: result.album.title || '',
        type: result.album.type || 'single',
        genre: result.album.genre || '',
        release_date: result.album.release_date || '',
        description: result.album.description || '',
      });
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) {
    return error ? (
      <div className="stack">
        <p className="alert alert-error">{error}</p>
        <Link className="btn btn-ghost" to={backTo}>Voltar</Link>
      </div>
    ) : (
      <div className="loading-screen"><div className="spinner" /></div>
    );
  }

  const { album, tracks, targets } = data;
  const editable = !isAdmin && ['rascunho', 'rejeitado'].includes(album.status);
  const reviewable = isAdmin && album.status === 'em_analise';

  const setField = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const run = async (label, action) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
      if (label) setNotice(label);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveInfo = (event) => {
    event.preventDefault();
    run('Informações salvas.', () => api.patch(`/albums/${id}`, form));
  };

  const uploadCover = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setCoverBusy(true);
    setError('');
    setNotice('');
    try {
      const body = new FormData();
      body.append('cover', file);
      await api.form(`/albums/${id}/cover`, body);
      setNotice('Capa atualizada.');
      if (coverRef.current) coverRef.current.value = '';
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setCoverBusy(false);
    }
  };

  const pickAudio = (event) => {
    const file = event.target.files?.[0] || null;
    setAudioFile(file);
    setAudioDuration(0);
    if (!file) return;
    const url = URL.createObjectURL(file);
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const seconds = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0;
      setAudioDuration(seconds);
      URL.revokeObjectURL(url);
    };
    probe.onerror = () => URL.revokeObjectURL(url);
    probe.src = url;
    if (!trackForm.title) {
      setTrackForm((prev) => ({ ...prev, title: file.name.replace(/\.[^.]+$/, '') }));
    }
  };

  const addTrack = async (event) => {
    event.preventDefault();
    if (!audioFile) {
      setError('Selecione um arquivo de áudio para a música.');
      return;
    }
    setUploading(true);
    setError('');
    setNotice('');
    try {
      const body = new FormData();
      body.append('title', trackForm.title || audioFile.name.replace(/\.[^.]+$/, ''));
      body.append('audio', audioFile);
      body.append('duration', String(audioDuration));
      body.append('explicit', trackForm.explicit ? 'true' : 'false');
      await api.form(`/albums/${id}/tracks`, body);
      setTrackForm({ title: '', explicit: false });
      setAudioFile(null);
      setAudioDuration(0);
      if (audioRef.current) audioRef.current.value = '';
      setNotice('Música adicionada ao lançamento.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const renameTrack = async (track) => {
    const title = window.prompt('Novo título da música:', track.title);
    if (!title || title.trim() === track.title) return;
    await run('Música renomeada.', () => api.patch(`/albums/tracks/${track.id}`, { title: title.trim() }));
  };

  const deleteTrack = async (track) => {
    if (!window.confirm(`Remover a música "${track.title}"? O arquivo de áudio será apagado.`)) return;
    await run('Música removida.', () => api.del(`/albums/tracks/${track.id}`));
  };

  const submitRelease = async () => {
    if (!window.confirm('Enviar este lançamento para análise do administrador? Ele ficará bloqueado para edição durante a revisão.')) return;
    await run('Lançamento enviado para análise.', () => api.post(`/albums/${id}/submit`));
  };

  const deleteRelease = async () => {
    if (!window.confirm('Excluir este lançamento, todas as músicas e arquivos enviados? Esta ação não pode ser desfeita.')) return;
    try {
      await api.del(`/albums/${id}`);
      navigate(backTo);
    } catch (err) {
      setError(err.message);
    }
  };

  const sendReview = (decision) => {
    if (decision === 'rejeitar' && !review.notes.trim()) {
      setError('Informe o parecer com o motivo da rejeição.');
      return;
    }
    return run(
      decision === 'aprovar' ? 'Lançamento aprovado.' : 'Lançamento rejeitado.',
      () => api.post(`/admin/releases/${id}/review`, { decision, notes: review.notes }),
    ).then(() => setReview({ decision: '', notes: '' }));
  };

  const totalSeconds = tracks.reduce((sum, track) => sum + (Number(track.duration) || 0), 0);

  return (
    <div className="stack">
      <Link to={backTo} className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }}>
        <Icon name="arrowLeft" size={16} /> Voltar para lançamentos
      </Link>

      {error ? <p className="alert alert-error">{error}</p> : null}
      {notice ? <p className="alert alert-success">{notice}</p> : null}

      {album.review_notes || album.status === 'rejeitado' ? (
        <div className={`alert ${album.status === 'rejeitado' ? 'alert-error' : 'alert-info'}`}>
          <Icon name="shield" size={16} />{' '}
          {album.review_notes ? (
            <>
              <strong>Parecer do administrador:</strong> {album.review_notes}
              {album.reviewed_by ? ` — ${album.reviewed_by}, ${formatDateTime(album.reviewed_at)}` : ''}
            </>
          ) : (
            'Lançamento rejeitado. Corrija os dados e submeta novamente.'
          )}
        </div>
      ) : null}

      <div className="card">
        <div className="release-detail-head">
          <div className="cover-box">
            {album.cover_url ? <img src={album.cover_url} alt={`Capa de ${album.title}`} /> : <Icon name="disc" size={64} style={{ color: 'rgba(255,255,255,0.25)' }} />}
          </div>
          <div className="stack">
            <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'space-between' }}>
              <div>
                <h2 style={{ margin: 0 }}>{album.title}</h2>
                <p className="muted small" style={{ margin: '6px 0 0' }}>
                  {album.artist_name}
                  {album.genre ? ` · ${album.genre}` : ''} · Lançamento: {formatDate(album.release_date)}
                </p>
              </div>
              <div className="pill-row">
                <TypeBadge type={album.type} />
                <StatusBadge status={album.status} />
              </div>
            </div>
            <p className="muted" style={{ margin: 0 }}>{album.description || 'Sem descrição informada.'}</p>
            <p className="small muted" style={{ margin: 0 }}>{STATUS_HINT[album.status]}</p>
            <div className="kv">
              <div className="kv-row"><span className="muted">Faixas</span><span className="mono">{num(tracks.length)}</span></div>
              <div className="kv-row"><span className="muted">Duração total</span><span className="mono">{Math.floor(totalSeconds / 60)}m {totalSeconds % 60}s</span></div>
              <div className="kv-row"><span className="muted">Execuções registradas</span><span className="mono">{num(album.streams)}</span></div>
              {album.submitted_at ? <div className="kv-row"><span className="muted">Enviado para análise</span><span>{formatDateTime(album.submitted_at)}</span></div> : null}
              {album.reviewed_at ? <div className="kv-row"><span className="muted">Revisado em</span><span>{formatDateTime(album.reviewed_at)}</span></div> : null}
            </div>

            {editable ? (
              <div className="upload-zone">
                <strong>Arte da capa</strong>
                <span className="small muted">JPG, PNG ou WEBP até 5 MB. Recomendado: imagem quadrada de 1500×1500 px.</span>
                <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadCover} disabled={coverBusy} />
                {coverBusy ? <span className="small muted">Enviando capa…</span> : null}
              </div>
            ) : null}

            {editable && (album.status === 'rascunho' || album.status === 'rejeitado') ? (
              <div className="row" style={{ flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" onClick={submitRelease} disabled={busy || !tracks.length}>
                  <Icon name="upload" size={16} /> Enviar para análise
                </button>
                <button type="button" className="btn btn-danger" onClick={deleteRelease} disabled={busy}>
                  <Icon name="trash" size={16} /> Excluir lançamento
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {reviewable ? (
        <div className="card">
          <h2 className="card-title">Revisão do lançamento</h2>
          <p className="muted small">Aprove para liberar o lançamento no catálogo ou rejeite informando o motivo ao artista.</p>
          <div className="field">
            <label htmlFor="review-notes">Parecer para o artista</label>
            <textarea
              id="review-notes"
              className="input"
              rows={3}
              maxLength={1000}
              value={review.notes}
              onChange={(e) => setReview((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="Observações sobre áudio, capa, metadados ou motivo da rejeição"
            />
          </div>
          <div className="row" style={{ marginTop: 14, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-success" onClick={() => sendReview('aprovar')} disabled={busy}>
              <Icon name="check" size={16} /> Aprovar lançamento
            </button>
            <button type="button" className="btn btn-danger" onClick={() => sendReview('rejeitar')} disabled={busy}>
              <Icon name="close" size={16} /> Rejeitar lançamento
            </button>
          </div>
        </div>
      ) : null}

      <div className="detail-grid">
        <div className="card">
          <h2 className="card-title">Músicas do lançamento ({num(tracks.length)})</h2>
          {tracks.length === 0 ? (
            <p className="muted small">Nenhuma música adicionada ainda.{editable ? ' Envie um arquivo de áudio abaixo.' : ''}</p>
          ) : (
            tracks.map((track) => (
              <div key={track.id} className="list-row">
                <TrackRow track={track} editable={editable} onDelete={deleteTrack} onRename={renameTrack} />
              </div>
            ))
          )}

          {editable ? (
            <form onSubmit={addTrack} className="upload-zone" style={{ marginTop: 18 }}>
              <strong>Adicionar música</strong>
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="tr-title">Título da música</label>
                  <input id="tr-title" className="input" maxLength={140} value={trackForm.title} onChange={(e) => setTrackForm((prev) => ({ ...prev, title: e.target.value }))} placeholder="Nome da faixa" />
                </div>
                <div className="field">
                  <label htmlFor="tr-audio">Arquivo de áudio</label>
                  <input ref={audioRef} id="tr-audio" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac,.opus" onChange={pickAudio} />
                </div>
              </div>
              {audioFile ? (
                <span className="small muted">
                  {audioFile.name} · {(audioFile.size / (1024 * 1024)).toFixed(2)} MB{audioDuration ? ` · ${Math.floor(audioDuration / 60)}m ${audioDuration % 60}s` : ''}
                </span>
              ) : null}
              <label className="row small">
                <input type="checkbox" checked={trackForm.explicit} onChange={(e) => setTrackForm((prev) => ({ ...prev, explicit: e.target.checked }))} />
                Contém linguagem explícita
              </label>
              <div className="row">
                <button type="submit" className="btn btn-primary" disabled={uploading || !audioFile}>
                  {uploading ? <span className="spinner" /> : <Icon name="upload" size={16} />} Enviar música
                </button>
                <span className="small muted">MP3, WAV, M4A, OGG, FLAC, AAC ou OPUS — até 60 MB.</span>
              </div>
            </form>
          ) : null}
        </div>

        <div className="stack">
          {editable || isAdmin ? (
            <div className="card">
              <h2 className="card-title">Informações do lançamento</h2>
              {editable ? (
                <form onSubmit={saveInfo} className="stack">
                  <div className="field">
                    <label htmlFor="ed-title">Título</label>
                    <input id="ed-title" className="input" required maxLength={120} value={form.title} onChange={setField('title')} />
                  </div>
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="ed-type">Tipo</label>
                      <select id="ed-type" className="input" value={form.type} onChange={setField('type')}>
                        {Object.entries(TYPE_LABEL).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor="ed-genre">Gênero</label>
                      <input id="ed-genre" className="input" maxLength={60} value={form.genre} onChange={setField('genre')} />
                    </div>
                    <div className="field">
                      <label htmlFor="ed-date">Data de lançamento</label>
                      <input id="ed-date" className="input" type="date" value={form.release_date} onChange={setField('release_date')} />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="ed-desc">Descrição</label>
                    <textarea id="ed-desc" className="input" rows={3} maxLength={1200} value={form.description} onChange={setField('description')} />
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <Icon name="check" size={16} /> Salvar informações
                  </button>
                </form>
              ) : (
                <div className="kv">
                  <div className="kv-row"><span className="muted">Tipo</span><span>{TYPE_LABEL[album.type]}</span></div>
                  <div className="kv-row"><span className="muted">Gênero</span><span>{album.genre || '—'}</span></div>
                  <div className="kv-row"><span className="muted">Data</span><span>{formatDate(album.release_date)}</span></div>
                  <div className="kv-row"><span className="muted">Artista</span><span>{album.artist_name}</span></div>
                </div>
              )}
            </div>
          ) : null}

          <div className="card">
            <h2 className="card-title">Distribuição</h2>
            {targets.length === 0 ? (
              <p className="muted small">
                Nenhuma plataforma de streaming conectada. As integrações com Spotify, Deezer e Apple Music estão preparadas para uma futura autorização oficial — veja <Link to={isAdmin ? '/admin/integracoes' : '/app/perfil'}>Integrações</Link>.
              </p>
            ) : (
              <div className="kv">
                {targets.map((target) => (
                  <div className="kv-row" key={target.platform}>
                    <span className="muted" style={{ textTransform: 'capitalize' }}>{target.platform}</span>
                    <span className="badge badge-rascunho">{target.status === 'aguardando_conexao' ? 'Aguardando conexão' : target.status}</span>
                  </div>
                ))}
              </div>
            )}
            {album.status === 'aprovado' ? (
              <p className="small muted" style={{ marginBottom: 0 }}>
                Royalties recebidos pelo artista neste lançamento são registrados manualmente pelo administrador no módulo de royalties.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
