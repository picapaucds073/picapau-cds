import { useEffect, useState } from 'react';
import { api, num } from '../api.js';
import { EmptyState } from '../components/Ui.jsx';
import { Icon } from '../components/Icon.jsx';

const TARGET_LABEL = {
  aguardando_conexao: 'Aguardando conexão',
  enviado: 'Enviado',
  erro: 'Erro',
  pendente: 'Pendente',
};

export default function AdminIntegrations() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/integrations')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="alert alert-error">{error}</p>;
  if (!data) return <div className="loading-screen"><div className="spinner" /></div>;

  const { platforms = [], targets = [] } = data;
  const connected = platforms.filter((platform) => platform.connected).length;

  const totalsByPlatform = {};
  targets.forEach((row) => {
    totalsByPlatform[row.platform] = (totalsByPlatform[row.platform] || 0) + Number(row.total || 0);
  });

  return (
    <div className="stack">
      <div className="alert alert-info">
        <Icon name="plug" size={16} />{' '}
        <span>
          Canais de streaming preparados para uma futura conexão autorizada. Nenhuma distribuição, métrica ou catálogo externo é simulado: os lançamentos aprovados ficam com status <strong>aguardando conexão</strong> até que uma integração oficial seja autorizada.
        </span>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-card-label">Plataformas preparadas</div>
          <div className="stat-card-value">{num(platforms.length)}</div>
          <div className="small muted">Spotify, Deezer e Apple Music</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Integrações conectadas</div>
          <div className="stat-card-value">{num(connected)}</div>
          <div className="small muted">Requer autorização oficial (OAuth/parceria)</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-label">Envios registrados</div>
          <div className="stat-card-value">{num(targets.reduce((sum, row) => sum + Number(row.total || 0), 0))}</div>
          <div className="small muted">Distribuições vinculadas a lançamentos aprovados</div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Plataformas</h2>
        <p className="muted small" style={{ marginTop: 0 }}>
          Para habilitar a autorização futura, cadastre as credenciais oficiais em <strong>Configurações → Variáveis de ambiente</strong> do projeto publicado com os nomes listados abaixo. Mesmo com credenciais presentes, a conexão permanece desabilitada até a implementação do fluxo OAuth autorizado de cada plataforma.
        </p>
        <div className="stack">
          {platforms.map((platform) => (
            <div className="platform" key={platform.key}>
              <div className="platform-head">
                <div>
                  <div className="platform-name">{platform.name}</div>
                  <p className="small muted" style={{ margin: '4px 0 0' }}>{platform.description}</p>
                </div>
                <span className={`badge ${platform.connected ? 'badge-aprovado' : platform.configured ? 'badge-em_analise' : 'badge-rascunho'}`}>
                  {platform.connected ? 'Conectada' : platform.configured ? 'Credenciais configuradas' : 'Não configurada'}
                </span>
              </div>
              <div className="kv">
                {(platform.requiredEnv || []).map((envName) => (
                  <div className="kv-row" key={envName}>
                    <span className="muted">Variável necessária</span>
                    <span className="mono small">{envName}</span>
                  </div>
                ))}
                <div className="kv-row">
                  <span className="muted">Lançamentos vinculados</span>
                  <span className="mono">{num(totalsByPlatform[platform.key] || 0)}</span>
                </div>
              </div>
              <p className="small muted" style={{ margin: '10px 0 0' }}>{platform.message}</p>
              <div className="row" style={{ marginTop: 10 }}>
                <button type="button" className="btn btn-ghost btn-sm" disabled title="Disponível somente após autorização oficial da plataforma">
                  <Icon name="plug" size={16} /> Conectar (aguardando autorização oficial)
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Distribuição dos lançamentos por plataforma</h2>
        {targets.length === 0 ? (
          <EmptyState title="Nenhum lançamento aprovado ainda">
            Ao aprovar um lançamento, ele é marcado como “aguardando conexão” em cada plataforma preparada.
          </EmptyState>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Plataforma</th>
                  <th>Status</th>
                  <th>Lançamentos</th>
                </tr>
              </thead>
              <tbody>
                {targets.map((row) => (
                  <tr key={`${row.platform}-${row.status}`}>
                    <td style={{ textTransform: 'capitalize' }}>{row.platform}</td>
                    <td><span className="badge badge-rascunho">{TARGET_LABEL[row.status] || row.status}</span></td>
                    <td className="mono">{num(row.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
