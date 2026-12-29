import React from 'react'

export type DeviceKind = 'linux-server' | 'macos' | 'windows' | 'workstation'

export function inferDeviceKind(os?: string, host?: string, gpuName?: string): DeviceKind {
  const hay = `${os ?? ''} ${host ?? ''} ${gpuName ?? ''}`.toLowerCase()

  if (hay.includes('darwin') || hay.includes('mac') || hay.includes('apple') || hay.includes('m1') || hay.includes('m2') || hay.includes('m3') || hay.includes('m4')) {
    return 'macos'
  }

  if (hay.includes('win')) {
    return 'windows'
  }

  if (hay.includes('linux') || hay.includes('ubuntu') || hay.includes('debian') || hay.includes('rhel') || hay.includes('server') || hay.includes('rack')) {
    return 'linux-server'
  }

  return 'workstation'
}

function statusAccent(status: string): string {
  switch (status.toUpperCase()) {
    case 'READY':
      return '#2b948b'
    case 'BUSY':
      return '#f59e0b'
    case 'DRAINING':
      return '#38bdf8'
    default:
      return '#65666e'
  }
}

/**
 * Crisp inline SVG computer illustrations styled after Windows Bluetooth & Devices
 * cards, tuned for Frictioneer's obsidian dark chrome.
 */
export const DeviceIllustration: React.FC<{
  className?: string
  kind: DeviceKind
  status?: string
}> = ({ className = 'h-16 w-20', kind, status = 'READY' }) => {
  const led = statusAccent(status)

  if (kind === 'macos') {
    return (
      <svg className={className} fill="none" viewBox="0 0 96 72" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="macBody" x1="0" x2="96" y1="0" y2="72">
            <stop offset="0%" stopColor="#34373e" />
            <stop offset="100%" stopColor="#1b1c21" />
          </linearGradient>
        </defs>
        {/* Display / MacBook top */}
        <rect fill="url(#macBody)" height="38" rx="6" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" width="58" x="19" y="10" />
        <rect fill="#0e1014" height="30" rx="3" width="50" x="23" y="14" />
        {/* Subtle Apple Silicon glow */}
        <circle cx="48" cy="29" fill={led} fillOpacity="0.18" r="9" />
        <circle cx="48" cy="29" fill={led} fillOpacity="0.7" r="3" />
        {/* Base */}
        <path d="M10 50C10 48.8954 10.8954 48 12 48H84C85.1046 48 86 48.8954 86 50V52C86 54.7614 83.7614 57 81 57H15C12.2386 57 10 54.7614 10 52V50Z" fill="#2a2d34" stroke="rgba(255,255,255,0.14)" strokeWidth="1.1" />
        <rect fill="#111216" height="2" rx="1" width="16" x="40" y="48" />
        {/* Status LED */}
        <circle cx="76" cy="52.5" fill={led} r="2" />
      </svg>
    )
  }

  if (kind === 'linux-server') {
    return (
      <svg className={className} fill="none" viewBox="0 0 96 72" xmlns="http://www.w3.org/2000/svg">
        {/* Top 1U blade */}
        <rect fill="#1b1c20" height="16" rx="3" stroke="rgba(255,255,255,0.14)" strokeWidth="1.1" width="72" x="12" y="12" />
        <rect fill="#2c2e35" height="6" rx="1" width="10" x="18" y="17" />
        <rect fill="#2c2e35" height="6" rx="1" width="10" x="31" y="17" />
        <rect fill="#2c2e35" height="6" rx="1" width="10" x="44" y="17" />
        <circle cx="74" cy="20" fill={led} r="2.2" />
        {/* Mid 1U blade */}
        <rect fill="#191a1e" height="16" rx="3" stroke="rgba(255,255,255,0.14)" strokeWidth="1.1" width="72" x="12" y="31" />
        <rect fill="#2a2c33" height="6" rx="1" width="10" x="18" y="36" />
        <rect fill="#2a2c33" height="6" rx="1" width="10" x="31" y="36" />
        <rect fill="#2a2c33" height="6" rx="1" width="10" x="44" y="36" />
        <circle cx="67" cy="39" fill={led} fillOpacity="0.6" r="1.8" />
        <circle cx="74" cy="39" fill={led} r="2.2" />
        {/* Bottom 1U blade */}
        <rect fill="#17181b" height="12" rx="3" stroke="rgba(255,255,255,0.11)" strokeWidth="1.1" width="72" x="12" y="50" />
        <line stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" x1="18" x2="54" y1="56" y2="56" />
        <circle cx="74" cy="56" fill={led} fillOpacity="0.45" r="1.8" />
      </svg>
    )
  }

  if (kind === 'windows') {
    return (
      <svg className={className} fill="none" viewBox="0 0 96 72" xmlns="http://www.w3.org/2000/svg">
        {/* Monitor */}
        <rect fill="#1a1b20" height="36" rx="4" stroke="rgba(255,255,255,0.15)" strokeWidth="1.2" width="48" x="10" y="13" />
        <rect fill="#0e0f12" height="28" rx="2" width="42" x="13" y="17" />
        {/* Windows 4-pane hint */}
        <rect fill={led} fillOpacity="0.45" height="6" rx="1" width="6" x="27" y="24" />
        <rect fill={led} fillOpacity="0.45" height="6" rx="1" width="6" x="35" y="24" />
        <rect fill={led} fillOpacity="0.45" height="6" rx="1" width="6" x="27" y="32" />
        <rect fill={led} fillOpacity="0.45" height="6" rx="1" width="6" x="35" y="32" />
        {/* Stand */}
        <rect fill="#2c2e36" height="8" width="6" x="31" y="49" />
        <rect fill="#2c2e36" height="3" rx="1.5" width="24" x="22" y="56" />
        {/* GPU Tower */}
        <rect fill="#1c1d22" height="49" rx="4" stroke="rgba(255,255,255,0.16)" strokeWidth="1.2" width="24" x="63" y="10" />
        <circle cx="75" cy="24" fill="#101114" r="6" stroke={led} strokeOpacity="0.7" strokeWidth="1.2" />
        <circle cx="75" cy="39" fill="#101114" r="6" stroke={led} strokeOpacity="0.45" strokeWidth="1.2" />
        <rect fill={led} height="2" rx="1" width="10" x="70" y="51" />
      </svg>
    )
  }

  // Generic workstation laptop
  return (
    <svg className={className} fill="none" viewBox="0 0 96 72" xmlns="http://www.w3.org/2000/svg">
      <rect fill="#1d1e23" height="36" rx="4" stroke="rgba(255,255,255,0.15)" strokeWidth="1.2" width="56" x="20" y="13" />
      <rect fill="#0f1014" height="28" rx="2" width="48" x="24" y="17" />
      <line stroke={led} strokeLinecap="round" strokeOpacity="0.75" strokeWidth="2" x1="34" x2="62" y1="31" y2="31" />
      <path d="M12 51H84L80 57H16L12 51Z" fill="#282a31" stroke="rgba(255,255,255,0.12)" strokeWidth="1.1" />
      <circle cx="75" cy="54" fill={led} r="1.8" />
    </svg>
  )
}
