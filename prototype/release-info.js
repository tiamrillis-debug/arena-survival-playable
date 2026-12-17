const FALLBACK_TEXT = 'DESENVOLVIMENTO · SEM PUBLICAÇÃO';

function setReleaseText(text) {
  for (const element of document.querySelectorAll('[data-release-info]')) {
    element.textContent = text;
  }
}

export async function loadReleaseInfo() {
  try {
    const url = new URL('./build-info.json', import.meta.url);
    url.searchParams.set('refresh', String(Date.now()));
    const response = await fetch(url, {cache: 'no-store'});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const info = await response.json();
    const version = String(info.version ?? '');
    const build = String(info.build ?? '');
    const commit = String(info.commit ?? '');
    const publishedAt = new Date(info.publishedAt);
    if (!/^\d+\.\d+\.\d+$/.test(version) || !/^\d+$/.test(build) || !/^[a-f\d]{7,40}$/i.test(commit) || !Number.isFinite(publishedAt.getTime())) {
      throw new Error('Metadados de publicação inválidos');
    }

    const formatted = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    }).format(publishedAt);
    const label = `VERSÃO ${version} · BUILD #${build} · ${commit.slice(0, 7)}\nPUBLICADA ${formatted} (BRASÍLIA)`;
    setReleaseText(label);
    document.title = `ARENA SURVIVAL — Arquipélago de Várzea v${version}`;
    return info;
  } catch {
    setReleaseText(FALLBACK_TEXT);
    return null;
  }
}
