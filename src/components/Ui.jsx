import { useEffect } from 'react';
import { STATUS_LABEL, TYPE_LABEL, brl, num, monthLabel, formatDuration } from '../api.js';
import { Icon } from './Icon.jsx';

export function StatusBadge({ status }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status] || status}</span>;
}

export function TypeBadge({ type }) {
  return <span className="badge badge-rascunho">{TYPE_LABEL[type] || type}</span>;
}

export function StatCard({ label, value, hint, icon }) {
  return (
    <div className="stat-card">
      {icon ? (
        <span
          className="feature-icon"
          style={{ width: 34, height: 34, borderRadius: 10, marginBottom: 12, position: 'relative', zIndex: 1 }}
        >
          <Icon name={icon} size={16} />
        </span>
      ) : null}
      <span>{label}</span>
      <strong className="mono">{value}</strong>
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

export function EmptyState({ title, children }) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      {children ? <span>{children}</span> : null}
    </div>
  );
}

export function Modal({ title, subtitle, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal-card" style={wide ? { width: 'min(100%, 720px)' } : undefined}>
        <h3>{title}</h3>
        {subtitle ? <p>{subtitle}</p> : null}
        {children}
      </div>
    </div>
  );
}

export function CoverArt({ src, alt, className = 'cover', iconSize = 42 }) {
  if (src) return <img className={className} src={src} alt={alt || 'Capa do lançamento'} loading="lazy" />;
  return (
    <div className={className === 'cover' ? 'cover-fallback' : className} aria-hidden="true">
      <Icon name="music" size={iconSize} />
    </div>
  );
}

export function BarChart({ data, valueKey = 'amount', labelKey = 'month', format = brl, soft = false }) {
  const values = data.map((row) => Number(row[valueKey]) || 0);
  const max = Math.max(...values, 1);
  if (!data.length) {
    return <EmptyState title="Sem dados no período">Os gráficos aparecem quando houver royalties ou streams registrados.</EmptyState>;
  }
  return (
    <div className="bars">
      {data.map((row) => {
        const value = Number(row[valueKey]) || 0;
        const height = Math.max(4, Math.round((value / max) * 100));
        return (
          <div className="bar-col" key={row[labelKey]}>
            <span className="bar-value mono">{format === num ? num(value) : format(value)}</span>
            <div
              className={`bar${soft ? ' soft' : ''}`}
              style={{ height: `${height}%` }}
              title={`${monthLabel(row[labelKey])}: ${format(value)}`}
            />
            <small>{monthLabel(row[labelKey])}</small>
          </div>
        );
      })}
    </div>
  );
}

export function TrackRow({ track, editable, onDelete, onRename, showArtist }) {
  return (
    <div className="track-item">
      <span className="track-num">{track.track_number}</span>
      <div className="list-main">
        <strong>{track.title}</strong>
        <span className="small muted">
          {formatDuration(track.duration)} · {num(track.plays)} execuções
          {showArtist ? ` · ${track.artist_name}` : ''}
          {track.explicit ? ' · Explícita' : ''}
        </span>
      </div>
      {track.audio_url ? <audio controls preload="none" src={track.audio_url} /> : <span className="badge badge-rejeitado">Sem áudio</span>}
      {editable ? (
        <div className="cell-actions">
          {onRename ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onRename(track)}>
              Renomear
            </button>
          ) : null}
          {onDelete ? (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => onDelete(track)}>
              Remover
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
