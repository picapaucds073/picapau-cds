import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, num } from '../api.js';
import { EmptyState, StatusBadge, TrackRow } from '../components/Ui.jsx';

export default function ArtistTracks() {
  const [tracks, setTracks] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/albums/tracks')
      .then((data) => setTracks(data.tracks))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="alert alert-error">{error}</p>;
  if (!tracks) return <div className="loading-screen"><div className="spinner" /></div>;

  return (
    <div className="stack">
      <p className="muted" style={{ margin: 0 }}>
        {num(tracks.length)} música(s) cadastrada(s) nos seus lançamentos. Para enviar ou remover faixas, abra o lançamento correspondente.
      </p>

      {tracks.length === 0 ? (
        <EmptyState title="Nenhuma música cadastrada">
          Abra um lançamento em <Link to="/app/lancamentos">Lançamentos</Link> e envie o primeiro arquivo de áudio.
        </EmptyState>
      ) : (
        <div className="card">
          {tracks.map((track) => (
            <div key={track.id} className="list-row" style={{ alignItems: 'center' }}>
              <TrackRow track={track} editable={false} />
              <div className="list-side" style={{ display: 'grid', gap: 6, justifyItems: 'end' }}>
                <Link to={`/app/lancamentos/${track.album_id}`} className="small">
                  {track.album_title}
                </Link>
                <StatusBadge status={track.album_status} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
