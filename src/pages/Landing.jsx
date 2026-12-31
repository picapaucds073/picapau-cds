import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, brl, num, formatDate, TYPE_LABEL } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { BrandMark, Icon } from '../components/Icon.jsx';
import { CoverArt, EmptyState } from '../components/Ui.jsx';

const FEATURES = [
  { icon: 'upload', title: 'Uploads de áudio e capa', text: 'Envie MP3, WAV, FLAC, M4A ou OGG e capas em JPG, PNG ou WEBP com validação de formato e tamanho.' },
  { icon: 'disc', title: 'Gestão de lançamentos', text: 'Organize singles, EPs e álbuns em rascunho, envie para análise e acompanhe o parecer do administrador.' },
  { icon: 'music', title: 'Catálogo de músicas', text: 'Cada lançamento tem suas faixas numeradas, com duração, marcação de conteúdo explícito e player de prévia.' },
  { icon: 'wallet', title: 'Controle de royalties', text: 'Registre receita bruta por plataforma e mês; o sistema calcula o repasse do artista e controla o que já foi pago.' },
  { icon: 'chart', title: 'Relatórios e indicadores', text: 'Painéis com execuções, receita, valores pagos e pendentes, além de rankings de artistas e faixas.' },
  { icon: 'plug', title: 'Integrações preparadas', text: 'Conectores para Spotify, Deezer e Apple Music já estruturados, prontos para autorização oficial futura.' },
];

const STEPS = [
  { title: 'Crie sua conta', text: 'Cadastro gratuito no portal de artistas, com acesso imediato à área exclusiva.' },
  { title: 'Monte o lançamento', text: 'Defina título, tipo, gênero e data; envie a capa e as faixas com arquivo de áudio.' },
  { title: 'Envie para análise', text: 'O administrador da PICAPAU CDs revisa o material e aprova ou rejeita com parecer.' },
  { title: 'Acompanhe royalties', text: 'Após aprovado, o lançamento entra no catálogo e os repasses passam a ser registrados no painel.' },
];

export default function Landing() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    api
      .get('/public/overview')
      .then(setOverview)
      .catch((err) => setError(err.message));
  }, []);

  const stats = overview?.stats || { artists: 0, releases: 0, tracks: 0, streams: 0 };
  const catalog = overview?.catalog || [];
  const artists = overview?.artists || [];
  const platforms = overview?.platforms || [];
  const dashboardPath = user?.role === 'admin' ? '/admin' : '/app';

  return (
    <div className="site">
      <header className="site-header">
        <nav className="nav" aria-label="Navegação do site">
          <Link to="/" className="brand">
            <BrandMark />
            <span>
              PICAPAU<small>CDs · música digital</small>
            </span>
          </Link>
          <div className={`nav-links${menuOpen ? ' open' : ''}`} onClick={() => setMenuOpen(false)}>
            <a href="#recursos">Recursos</a>
            <a href="#catalogo">Catálogo</a>
            <a href="#artistas">Artistas</a>
            <a href="#plataformas">Plataformas</a>
          </div>
          <div className="nav-actions">
            {user ? (
              <Link className="btn btn-primary" to={dashboardPath}>
                Acessar painel
              </Link>
            ) : (
              <>
                <Link className="btn btn-ghost" to="/entrar">
                  Entrar
                </Link>
                <Link className="btn btn-primary" to="/cadastro">
                  Criar conta
                </Link>
              </>
            )}
            <button
              type="button"
              className="menu-toggle"
              aria-label="Abrir menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
            >
              ☰
            </button>
          </div>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-inner">
            <div>
              <span className="eyebrow">
                <Icon name="sparkle" size={14} /> Distribuição musical digital
              </span>
              <h1>
                Sua música pronta para <span>o mundo inteiro</span>
              </h1>
              <p className="hero-lead">
                A PICAPAU CDs é a plataforma completa para artistas independentes e selos: envie seus lançamentos,
                tenha capas e faixas organizadas, acompanhe a aprovação de cada material e controle seus royalties em
                um só lugar.
              </p>
              <div className="hero-actions">
                <Link className="btn btn-primary btn-lg" to={user ? dashboardPath : '/cadastro'}>
                  {user ? 'Ir para meu painel' : 'Cadastrar minha carreira'}
                </Link>
                <a className="btn btn-ghost btn-lg" href="#catalogo">
                  Ver catálogo
                </a>
              </div>
              <div className="hero-stats">
                <div>
                  <strong className="mono">{num(stats.artists)}</strong>
                  <span>artistas ativos</span>
                </div>
                <div>
                  <strong className="mono">{num(stats.releases)}</strong>
                  <span>lançamentos aprovados</span>
                </div>
                <div>
                  <strong className="mono">{num(stats.tracks)}</strong>
                  <span>músicas cadastradas</span>
                </div>
                <div>
                  <strong className="mono">{num(stats.streams)}</strong>
                  <span>execuções registradas</span>
                </div>
              </div>
            </div>

            <div className="hero-visual" aria-hidden="true">
              <div className="deck">
                <div className="deck-head">
                  <span>Painel do artista</span>
                  <span className="badge badge-aprovado">Ao vivo</span>
                </div>
                <div className="deck-art">
                  <Icon name="disc" size={120} />
                </div>
                <div className="wave">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((bar) => (
                    <i key={bar} style={{ animationDelay: `${bar * 0.08}s` }} />
                  ))}
                </div>
                <div className="deck-track">
                  <div>
                    <strong>Novo single</strong>
                    <span>Upload de áudio + capa</span>
                  </div>
                  <span className="badge badge-em_analise">Em análise</span>
                </div>
              </div>
              <div className="deck-float">
                Royalties a receber
                <strong className="mono">{brl(0)}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="recursos">
          <div className="section-inner">
            <div className="section-head">
              <span className="eyebrow">Tudo em um só painel</span>
              <h2>Feito para quem vive de música</h2>
              <p>Ferramentas reais de catálogo, aprovação, finanças e relatórios — sem promessas de integrações que ainda não existem.</p>
            </div>
            <div className="feature-grid">
              {FEATURES.map((feature) => (
                <article className="feature" key={feature.title}>
                  <div className="feature-icon">
                    <Icon name={feature.icon} size={20} />
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section section-alt">
          <div className="section-inner">
            <div className="section-head">
              <span className="eyebrow">Como funciona</span>
              <h2>Do estúdio ao catálogo em quatro passos</h2>
            </div>
            <div className="steps">
              {STEPS.map((step) => (
                <article className="step" key={step.title}>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section" id="catalogo">
          <div className="section-inner">
            <div className="section-head">
              <span className="eyebrow">Catálogo</span>
              <h2>Lançamentos aprovados</h2>
              <p>Somente materiais revisados e aprovados pelo administrador aparecem nesta vitrine.</p>
            </div>
            {error ? <p className="alert alert-error">{error}</p> : null}
            {!overview && !error ? <div className="loading-screen"><div className="spinner" /></div> : null}
            {overview && catalog.length === 0 ? (
              <EmptyState title="Nenhum lançamento aprovado ainda">
                Assim que o primeiro material for aprovado pela curadoria, ele aparece aqui.
              </EmptyState>
            ) : null}
            {catalog.length > 0 ? (
              <div className="catalog-grid">
                {catalog.map((item) => (
                  <article className="release-card" key={item.id}>
                    <CoverArt src={item.cover_url} alt={`Capa de ${item.title}`} className="cover" />
                    <div className="release-body">
                      <h3>{item.title}</h3>
                      <span className="release-meta">
                        {item.artist_name}
                        {item.genre ? ` · ${item.genre}` : ''}
                      </span>
                      <span className="release-meta">
                        {item.release_date ? formatDate(item.release_date) : 'Data a definir'} · {num(item.tracks_count)} faixa(s) ·{' '}
                        {num(item.streams)} execuções
                      </span>
                      <div className="release-tags">
                        <span className="badge badge-aprovado">{TYPE_LABEL[item.type] || item.type}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <section className="section section-alt" id="artistas">
          <div className="section-inner">
            <div className="section-head">
              <span className="eyebrow">Artistas</span>
              <h2>Quem está lançando pela PICAPAU</h2>
            </div>
            {artists.length === 0 ? (
              <EmptyState title="Nenhum artista com lançamento aprovado">Os artistas aparecem aqui quando têm pelo menos um lançamento aprovado.</EmptyState>
            ) : (
              <div className="artist-grid">
                {artists.map((artist) => (
                  <article className="artist-card" key={artist.id}>
                    {artist.photo_url ? (
                      <img className="avatar" src={artist.photo_url} alt={`Foto de ${artist.name}`} />
                    ) : (
                      <span className="avatar">{artist.name.slice(0, 2).toUpperCase()}</span>
                    )}
                    <div>
                      <strong>{artist.name}</strong>
                      <div className="small muted">
                        {artist.genre || 'Música'} · {num(artist.releases)} lançamento(s)
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="section" id="plataformas">
          <div className="section-inner">
            <div className="section-head">
              <span className="eyebrow">Distribuição</span>
              <h2>Integrações preparadas para quando você autorizar</h2>
              <p>
                Nenhuma plataforma está conectada hoje. A PICAPAU CDs já estrutura o catálogo e registra royalties por
                plataforma, mas não envia dados nem exibe métricas externas sem uma autorização oficial.
              </p>
            </div>
            <div className="platform-row">
              {(platforms.length ? platforms : [{ name: 'Spotify' }, { name: 'Deezer' }, { name: 'Apple Music' }]).map((platform) => (
                <article className="platform" key={platform.name}>
                  <div className="platform-head">
                    <span className="platform-name">{platform.name}</span>
                    <span className="badge badge-pending">Aguardando autorização</span>
                  </div>
                  <p>
                    Conector reservado no sistema. O envio de lançamentos e o recebimento de métricas serão ativados
                    apenas após credenciais e contrato oficiais da plataforma.
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="cta-band">
            <div>
              <h2>Pronto para lançar o próximo hit?</h2>
              <p>Cadastre-se gratuitamente, envie seu material e acompanhe cada etapa até a aprovação no painel.</p>
            </div>
            <div className="row">
              <Link className="btn btn-primary btn-lg" to={user ? dashboardPath : '/cadastro'}>
                {user ? 'Abrir meu painel' : 'Criar conta de artista'}
              </Link>
              <Link className="btn btn-ghost btn-lg" to="/entrar">
                Já tenho conta
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner">
          <span>© {new Date().getFullYear()} PICAPAU CDs · Distribuição musical digital</span>
          <span>Catálogo, royalties e relatórios em um único painel</span>
        </div>
      </footer>
    </div>
  );
}
