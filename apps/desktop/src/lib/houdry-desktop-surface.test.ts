import { describe, expect, it } from 'vitest'

import { isHoudryDesktopSidebarNavId, isHoudryHiddenWorkspacePath } from './houdry-desktop-surface'

describe('houdry desktop chrome', () => {
  it('hides non-refinery bloat workspace pages', () => {
    expect(isHoudryHiddenWorkspacePath('/messaging')).toBe(true)
    expect(isHoudryHiddenWorkspacePath('/messaging/')).toBe(true)
    expect(isHoudryHiddenWorkspacePath('/messaging?platform=telegram')).toBe(true)
    expect(isHoudryHiddenWorkspacePath('/starmap')).toBe(true)
    expect(isHoudryHiddenWorkspacePath('/webhooks')).toBe(true)
    expect(isHoudryHiddenWorkspacePath('/pet')).toBe(true)
    expect(isHoudryHiddenWorkspacePath('/pet-overlay')).toBe(true)
    expect(isHoudryHiddenWorkspacePath('/skills')).toBe(false)
    expect(isHoudryHiddenWorkspacePath('/artifacts')).toBe(false)
    expect(isHoudryHiddenWorkspacePath('/knowledge')).toBe(false)
    expect(isHoudryHiddenWorkspacePath('/devices')).toBe(false)
    expect(isHoudryHiddenWorkspacePath('/')).toBe(false)
  })

  it('drops non-refinery bloat from the sidebar rail', () => {
    expect(isHoudryDesktopSidebarNavId('messaging')).toBe(false)
    expect(isHoudryDesktopSidebarNavId('starmap')).toBe(false)
    expect(isHoudryDesktopSidebarNavId('webhooks')).toBe(false)
    expect(isHoudryDesktopSidebarNavId('pet')).toBe(false)
    expect(isHoudryDesktopSidebarNavId('skills')).toBe(true)
    expect(isHoudryDesktopSidebarNavId('artifacts')).toBe(true)
    expect(isHoudryDesktopSidebarNavId('knowledge')).toBe(true)
    expect(isHoudryDesktopSidebarNavId('devices')).toBe(true)
    expect(isHoudryDesktopSidebarNavId('cron')).toBe(true)
    expect(isHoudryDesktopSidebarNavId('new-session')).toBe(true)
  })
})
