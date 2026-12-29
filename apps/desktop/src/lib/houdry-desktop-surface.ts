/**
 * Houdry Agent Desktop chrome. Plant / refinery users do not run Telegram /
 * Discord / Slack gateways, consumer pet overlays, public webhooks, or the
 * starmap toy; keep those pages in the tree for tests and older hashes,
 * but never surface them in nav, the command palette, or persisted page tiles.
 */

const HIDDEN_WORKSPACE_PATHS = new Set([
  '/messaging',
  '/starmap',
  '/webhooks',
  '/pet',
  '/pet-overlay',
  '/pet-generate'
])

const HIDDEN_SIDEBAR_NAV_IDS = new Set(['messaging', 'starmap', 'webhooks', 'pet'])

export function isHoudryHiddenWorkspacePath(path: string): boolean {
  const bare = path.split(/[?#]/, 1)[0]?.replace(/\/+$/, '') || '/'

  return HIDDEN_WORKSPACE_PATHS.has(bare)
}

export function isHoudryDesktopSidebarNavId(id: string): boolean {
  return !HIDDEN_SIDEBAR_NAV_IDS.has(id)
}
