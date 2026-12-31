/**
 * Camada de integração com plataformas de streaming.
 *
 * Nenhuma integração está conectada nesta versão. Os conectores existem apenas
 * como preparação para uma futura autorização oficial (OAuth/parceria) — nada
 * aqui simula envios, métricas ou catálogo externo. Quando as credenciais
 * oficiais forem configuradas em variáveis de ambiente, `configured` passa a
 * ser true, mas `connected` continua false até que o fluxo OAuth autorizado
 * seja implementado em `connect()`.
 */
export const PLATFORMS = [
  {
    key: 'spotify',
    name: 'Spotify',
    requiredEnv: ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET'],
    description: 'Envio de lançamentos e leitura de streams via Spotify for Artists (parceria/API oficial).',
  },
  {
    key: 'deezer',
    name: 'Deezer',
    requiredEnv: ['DEEZER_APP_ID', 'DEEZER_APP_SECRET'],
    description: 'Distribuição e relatórios via Deezer for Creators (API oficial autorizada).',
  },
  {
    key: 'applemusic',
    name: 'Apple Music',
    requiredEnv: ['APPLE_MUSIC_KEY_ID', 'APPLE_MUSIC_TEAM_ID', 'APPLE_MUSIC_PRIVATE_KEY'],
    description: 'Entrega via Apple Music/iTunes Store Provider API com chave privada autorizada.',
  },
];

export function providerStatus() {
  return PLATFORMS.map((platform) => {
    const configured = platform.requiredEnv.every((key) => Boolean(process.env[key]));
    return {
      key: platform.key,
      name: platform.name,
      description: platform.description,
      requiredEnv: platform.requiredEnv,
      configured,
      connected: false,
      status: configured ? 'aguardando_conexao' : 'nao_configurado',
      message: configured
        ? 'Credenciais detectadas, mas a autorização oficial ainda não foi concluída.'
        : 'Integração não conectada. Configure as credenciais oficiais para habilitar a autorização futura.',
    };
  });
}

/**
 * Ponto único para futura conexão autorizada. Retorna explicitamente que a
 * integração não está disponível em vez de fabricar resultados.
 */
export async function dispatchRelease() {
  return {
    delivered: false,
    status: 'aguardando_conexao',
    message: 'Envio automático para plataformas externas não está habilitado: aguardando integração autorizada.',
  };
}
