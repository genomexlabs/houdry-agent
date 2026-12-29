import {
  Activity,
  Check,
  Copy,
  Cpu,
  HardDrive,
  Laptop,
  Plus,
  RefreshCw,
  Router,
  Server,
  Sparkles,
  Wifi,
  X
} from 'lucide-react'
import React, { useCallback, useEffect, useState } from 'react'

import { DeviceIllustration, inferDeviceKind } from './device-art'

interface FabricGPU {
  index?: number
  id?: string
  memory_total_bytes?: number
  memory_used_bytes?: number
  name?: string
  temperature_c?: number
  utilization_gpu_percent?: number
  vendor?: string
}

interface FabricModel {
  loaded?: boolean
  name?: string
  parameter_size?: string
  runtime?: string
  size_bytes?: number
  state?: string
  tag?: string
}

interface FabricNodeHost {
  arch?: string
  hostname?: string
  os?: string
}

interface FabricNode {
  current_job_id?: string
  gpus?: FabricGPU[]
  host?: FabricNodeHost | string
  inventory?: {
    gpus?: FabricGPU[]
    host?: FabricNodeHost
  }
  last_heartbeat?: string
  last_seen?: string
  models?: FabricModel[]
  node_id: string
  remote_ip?: string
  resources?: {
    available_vram_bytes?: number
    dynamic?: {
      active_jobs?: number
      gpus?: Array<{ id?: string; memory_available_bytes?: number; utilization_gpu_percent?: number }>
    }
    static?: {
      arch?: string
      cpu_cores?: number
      gpus?: FabricGPU[]
    }
    total_vram_bytes?: number
  }
  runtimes?: string[]
  status: string
}

interface ClusterPayload {
  nodes?: FabricNode[]
  summary?: {
    available_vram_bytes?: number
    gpus?: number
    nodes?: number
    queued_jobs?: number
    ready_nodes?: number
  }
}

interface RoutePreview {
  deferred?: boolean
  message?: string
  profile?: {
    capabilities?: string[]
    complexity?: string
    hints?: string[]
    modality?: string
    score?: number
  }
  selected?: {
    entry?: { name?: string; tag?: string }
    host?: string
    node_id?: string
    reasons?: string[]
    score?: number
  }
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) {
    return '—'
  }

  const gb = bytes / (1024 * 1024 * 1024)

  return gb >= 1 ? `${gb.toFixed(1)} GB` : `${Math.round(bytes / (1024 * 1024))} MB`
}

function statusPillClasses(status: string): string {
  switch (status.toUpperCase()) {
    case 'READY':
      return 'border-[#2b948b]/40 bg-[#2b948b]/15 text-[#5eead4]'
    case 'BUSY':
      return 'border-amber-500/40 bg-amber-500/15 text-amber-300'
    case 'DRAINING':
      return 'border-sky-500/40 bg-sky-500/15 text-sky-300'
    default:
      return 'border-white/10 bg-white/5 text-[#9898a0]'
  }
}

const DEFAULT_FABRIC_ORIGIN = 'https://127.0.0.1:18080'

const SAMPLE_PROMPTS = [
  'Analyze API 650 corrosion inspection report and flag out-of-spec thickness readings',
  'Say hi in one sentence',
  'Write a Python function to verify relief valve PSV sizing tolerances'
]

export const DevicesView: React.FC = () => {
  const [fabricUrl, setFabricUrl] = useState(DEFAULT_FABRIC_ORIGIN)
  const [cluster, setCluster] = useState<ClusterPayload | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [activeOsTab, setActiveOsTab] = useState<'linux' | 'macos' | 'windows'>('windows')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [testPrompt, setTestPrompt] = useState(SAMPLE_PROMPTS[0] ?? '')
  const [routeResult, setRouteResult] = useState<RoutePreview | null>(null)
  const [routing, setRouting] = useState(false)

  const apiBaseFor = useCallback((rawOrigin: string) => {
    const clean = rawOrigin.replace(/\/+$/, '').replace(/\/v1$/, '')

    if (import.meta.env.DEV && clean === 'https://127.0.0.1:18080') {
      return '/__houdry_fabric'
    }

    return clean
  }, [])

  const fetchCluster = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const base = apiBaseFor(fabricUrl)
      const res = await fetch(`${base}/v1/cluster`, {
        signal: AbortSignal.timeout(4000)
      })

      if (!res.ok) {
        throw new Error(`Control plane returned ${res.status}`)
      }

      const data = (await res.json()) as ClusterPayload
      setCluster(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Houdry fabric')
    } finally {
      setLoading(false)
    }
  }, [apiBaseFor, fabricUrl])

  useEffect(() => {
    void fetchCluster()
    const timer = window.setInterval(() => void fetchCluster(), 8000)

    return () => window.clearInterval(timer)
  }, [fetchCluster])

  const copyCommand = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId(null), 1600)
    } catch {
      // ignore clipboard errors
    }
  }

  const runRouteTest = async () => {
    if (!testPrompt.trim()) {
      return
    }

    setRouting(true)
    setRouteResult(null)

    try {
      const base = apiBaseFor(fabricUrl)
      const res = await fetch(`${base}/v1/route`, {
        body: JSON.stringify({ prompt: testPrompt }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
        signal: AbortSignal.timeout(6000)
      })

      if (!res.ok) {
        throw new Error(`Router returned ${res.status}`)
      }

      setRouteResult((await res.json()) as RoutePreview)
    } catch (err) {
      setRouteResult({ message: err instanceof Error ? err.message : 'Route test failed' })
    } finally {
      setRouting(false)
    }
  }

  const nodes = cluster?.nodes ?? []
  const summary = cluster?.summary
  const originClean = fabricUrl.replace(/\/+$/, '').replace(/\/v1$/, '')

  const joinCommands: Record<'linux' | 'macos' | 'windows', { cmd: string; label: string; note: string }> = {
    windows: {
      cmd: `npx houdry-join --server ${originClean}`,
      label: 'One command (Windows, macOS & Linux)',
      note: 'Auto-downloads the right Houdry binary directly from your control plane, detects NVIDIA/AMD GPUs, and registers this PC. Omit --server on the same WiFi for auto-discovery.'
    },
    macos: {
      cmd: `npx houdry-join --server ${originClean}`,
      label: 'One command (macOS Apple Silicon & Intel)',
      note: 'Auto-downloads the darwin binary, reports Apple Silicon unified memory (70% usable VRAM), and keeps this Mac READY.'
    },
    linux: {
      cmd: `npx houdry-join --server ${originClean}`,
      label: 'One command (Linux Server)',
      note: 'Auto-downloads the linux binary, detects NVIDIA/AMD GPUs, and joins over mTLS with zero shell piping.'
    }
  }

  return (
    <div className="dither-canvas-bg flex h-full min-h-0 flex-1 flex-col overflow-y-auto bg-[#131314] text-[#ececef]">
      <div className="relative z-10 mx-auto w-full max-w-6xl space-y-6 px-6 py-7">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <Laptop className="h-5 w-5 text-[#2b948b]" />
              <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#ececef]">Connected Devices</h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2b948b]/30 bg-[#2b948b]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#5eead4]">
                <Wifi className="h-3 w-3" />
                LAN Discovery Active
              </span>
            </div>
            <p className="text-[13px] text-[#9898a0]">
              Manage Windows, macOS, and Linux GPU machines orchestrated by your private Houdry fabric.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              aria-label="Control plane URL"
              className="h-8 w-56 rounded-[8px] border border-white/[0.08] bg-[#17181a] px-3 font-mono text-[12px] text-[#ececef] outline-none transition-colors focus:border-[#2b948b]"
              onChange={e => setFabricUrl(e.target.value)}
              placeholder="https://127.0.0.1:18080"
              value={fabricUrl}
            />
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-white/[0.08] bg-[#18191b] px-3 text-[12px] font-medium text-[#ececef] transition-colors hover:bg-[#202124]"
              onClick={() => void fetchCluster()}
              type="button"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-[#2b948b] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[#34a89e]"
              onClick={() => setShowAddModal(true)}
              type="button"
            >
              <Plus className="h-3.5 w-3.5" />
              Add device
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-[12px] border border-white/[0.07] bg-[#18191b]/90 p-3.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#9898a0]">
              <span>Connected PCs</span>
              <Laptop className="h-3.5 w-3.5 text-[#2b948b]" />
            </div>
            <div className="mt-1.5 text-[22px] font-semibold tracking-tight">{summary?.nodes ?? nodes.length}</div>
            <div className="text-[11px] text-[#65666e]">{summary?.ready_nodes ?? 0} ready for inference</div>
          </div>

          <div className="rounded-[12px] border border-white/[0.07] bg-[#18191b]/90 p-3.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#9898a0]">
              <span>Total GPUs</span>
              <Cpu className="h-3.5 w-3.5 text-[#2b948b]" />
            </div>
            <div className="mt-1.5 text-[22px] font-semibold tracking-tight">{summary?.gpus ?? 0}</div>
            <div className="text-[11px] text-[#65666e]">NVIDIA / AMD / Apple Silicon</div>
          </div>

          <div className="rounded-[12px] border border-white/[0.07] bg-[#18191b]/90 p-3.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#9898a0]">
              <span>Available VRAM</span>
              <HardDrive className="h-3.5 w-3.5 text-[#2b948b]" />
            </div>
            <div className="mt-1.5 text-[22px] font-semibold tracking-tight">{formatBytes(summary?.available_vram_bytes)}</div>
            <div className="text-[11px] text-[#65666e]">Pooled across READY nodes</div>
          </div>

          <div className="rounded-[12px] border border-white/[0.07] bg-[#18191b]/90 p-3.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#9898a0]">
              <span>Queued Jobs</span>
              <Activity className="h-3.5 w-3.5 text-[#2b948b]" />
            </div>
            <div className="mt-1.5 text-[22px] font-semibold tracking-tight">{summary?.queued_jobs ?? 0}</div>
            <div className="text-[11px] text-[#65666e]">Ollama orchestration active</div>
          </div>
        </div>

        {error && (
          <div className="rounded-[10px] border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-[12.5px] text-amber-200">
            Could not reach <span className="font-mono">{originClean}/v1/cluster</span> ({error}). Start{' '}
            <span className="font-mono">houdry serve</span> on your control plane or connect a device below.
          </div>
        )}

        {/* Windows Bluetooth-style Devices Grid */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {nodes.map(node => {
            const gpuList = node.gpus ?? node.inventory?.gpus ?? node.resources?.static?.gpus ?? []
            const gpu = gpuList[0]
            const hostObj = typeof node.host === 'object' && node.host !== null ? node.host : node.inventory?.host
            const os = hostObj?.os ?? ''
            const arch = hostObj?.arch ?? node.resources?.static?.arch ?? ''
            const hostname =
              hostObj?.hostname || (typeof node.host === 'string' ? node.host : '') || node.remote_ip || node.node_id
            const kind = inferDeviceKind(os, hostname, gpu?.name)
            const totalVram =
              node.resources?.total_vram_bytes ||
              gpuList.reduce((acc, g) => acc + (g.memory_total_bytes ?? 0), 0)
            const dynGpus = node.resources?.dynamic?.gpus ?? []
            const availVram =
              node.resources?.available_vram_bytes ??
              (dynGpus.length > 0
                ? dynGpus.reduce((acc, g) => acc + (g.memory_available_bytes ?? 0), 0)
                : totalVram)
            const usedPct =
              totalVram > 0 ? Math.min(100, Math.max(0, Math.round(((totalVram - availVram) / totalVram) * 100))) : 0

            return (
              <div
                className="group flex flex-col justify-between rounded-[14px] border border-white/[0.075] bg-[#18191b] p-4 transition-all hover:border-white/[0.15] hover:bg-[#1d1e22]"
                key={node.node_id}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-[10px] border border-white/[0.06] bg-[#131314]">
                      <DeviceIllustration kind={kind} status={node.status} />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-medium text-[#ececef]">{hostname}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11.5px] text-[#9898a0]">
                        <span>{os || 'unknown os'}</span>
                        {arch && <span className="text-[#65666e]">• {arch}</span>}
                      </div>
                      <div className="mt-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${statusPillClasses(node.status)}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {node.status}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5 border-t border-white/[0.06] pt-3">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="truncate text-[#9898a0]">{gpu?.name || 'CPU / Ollama host'}</span>
                    <span className="shrink-0 font-mono text-[11px] text-[#ececef]">{formatBytes(totalVram)}</span>
                  </div>

                  {totalVram > 0 && (
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#131314]">
                      <div
                        className="h-full rounded-full bg-[#2b948b] transition-all"
                        style={{ width: `${Math.max(8, usedPct)}%` }}
                      />
                    </div>
                  )}

                  {node.models && node.models.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {node.models.slice(0, 4).map(m => (
                        <span
                          className={`rounded-[6px] border px-1.5 py-0.5 font-mono text-[10.5px] ${
                            m.loaded || m.state?.toUpperCase() === 'LOADED'
                              ? 'border-[#2b948b]/40 bg-[#2b948b]/15 text-[#5eead4]'
                              : 'border-white/[0.07] bg-[#131314] text-[#9898a0]'
                          }`}
                          key={`${m.name}:${m.tag ?? ''}`}
                        >
                          {m.name}
                          {m.tag ? `:${m.tag}` : ''}
                        </span>
                      ))}
                      {node.models.length > 4 && (
                        <span className="px-1 py-0.5 text-[10.5px] text-[#65666e]">+{node.models.length - 4} more</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )
          })}

          {/* Windows Bluetooth-style "Add device" tile */}
          <button
            className="flex min-h-[178px] flex-col items-center justify-center gap-2.5 rounded-[14px] border border-dashed border-white/[0.14] bg-[#18191b]/50 p-4 text-center transition-all hover:border-[#2b948b]/60 hover:bg-[#18191b]"
            onClick={() => setShowAddModal(true)}
            type="button"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/[0.1] bg-[#131314] text-[#2b948b]">
              <Plus className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[13.5px] font-medium text-[#ececef]">Connect a new PC or server</div>
              <div className="mt-0.5 text-[11.5px] text-[#9898a0]">Windows, macOS (Apple Silicon), or Linux</div>
            </div>
          </button>
        </div>

        {/* Live Model Routing Tester */}
        <div className="rounded-[14px] border border-white/[0.075] bg-[#18191b] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Router className="h-4 w-4 text-[#2b948b]" />
              <h2 className="text-[14px] font-semibold text-[#ececef]">Model Routing Preview</h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.map((sample, idx) => (
                <button
                  className="rounded-full border border-white/[0.07] bg-[#131314] px-2.5 py-1 text-[11px] text-[#9898a0] transition-colors hover:border-[#2b948b]/40 hover:text-[#ececef]"
                  key={idx}
                  onClick={() => setTestPrompt(sample)}
                  type="button"
                >
                  {idx === 0 ? 'Refinery / API 650' : idx === 1 ? 'Quick chat' : 'Engineering code'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 flex gap-2">
            <input
              className="h-9 flex-1 rounded-[8px] border border-white/[0.08] bg-[#131314] px-3 text-[13px] text-[#ececef] outline-none transition-colors focus:border-[#2b948b]"
              onChange={e => setTestPrompt(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  void runRouteTest()
                }
              }}
              placeholder="Type a prompt to see how Houdry selects the best Ollama model & GPU node..."
              value={testPrompt}
            />
            <button
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] bg-[#2b948b] px-4 text-[12.5px] font-medium text-white transition-colors hover:bg-[#34a89e] disabled:opacity-50"
              disabled={routing}
              onClick={() => void runRouteTest()}
              type="button"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {routing ? 'Routing…' : 'Test Route'}
            </button>
          </div>

          {routeResult && (
            <div className="mt-3 space-y-2 rounded-[10px] border border-white/[0.06] bg-[#131314] p-3.5 text-[12px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[#ececef]">{routeResult.message || 'Route evaluated'}</span>
                {routeResult.profile && (
                  <span className="rounded-full border border-[#2b948b]/30 bg-[#2b948b]/10 px-2 py-0.5 font-mono text-[10.5px] text-[#5eead4]">
                    {routeResult.profile.modality} • {routeResult.profile.complexity} (score {routeResult.profile.score})
                  </span>
                )}
              </div>
              {routeResult.profile?.hints && routeResult.profile.hints.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {routeResult.profile.hints.map((hint, i) => (
                    <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[11px] text-[#9898a0]" key={i}>
                      {hint}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Add Device Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-[16px] border border-white/[0.1] bg-[#18191b] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[16px] font-semibold text-[#ececef]">Connect a New Device</h2>
                <p className="mt-1 text-[12.5px] text-[#9898a0]">
                  Run this on any Windows, macOS, or Linux machine to join your private GPU cluster.
                </p>
              </div>
              <button
                className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#9898a0] transition-colors hover:bg-white/[0.08] hover:text-white"
                onClick={() => setShowAddModal(false)}
                type="button"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex gap-2 border-b border-white/[0.07] pb-3">
              {(
                [
                  { icon: <Laptop className="h-3.5 w-3.5" />, id: 'windows', label: 'Windows' },
                  { icon: <Cpu className="h-3.5 w-3.5" />, id: 'macos', label: 'macOS' },
                  { icon: <Server className="h-3.5 w-3.5" />, id: 'linux', label: 'Linux Server' }
                ] as const
              ).map(tab => (
                <button
                  className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    activeOsTab === tab.id
                      ? 'bg-[#2b948b]/20 text-[#5eead4] border border-[#2b948b]/40'
                      : 'border border-transparent text-[#9898a0] hover:bg-white/[0.05] hover:text-[#ececef]'
                  }`}
                  key={tab.id}
                  onClick={() => setActiveOsTab(tab.id)}
                  type="button"
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#ececef]">{joinCommands[activeOsTab].label}</span>
                <button
                  className="inline-flex items-center gap-1 rounded-[6px] border border-white/[0.08] bg-[#131314] px-2.5 py-1 text-[11px] text-[#ececef] hover:bg-[#202124]"
                  onClick={() => void copyCommand(activeOsTab, joinCommands[activeOsTab].cmd)}
                  type="button"
                >
                  {copiedId === activeOsTab ? <Check className="h-3 w-3 text-[#5eead4]" /> : <Copy className="h-3 w-3" />}
                  {copiedId === activeOsTab ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="overflow-x-auto rounded-[10px] border border-white/[0.07] bg-[#0a0a0b] p-3.5 font-mono text-[11.5px] leading-relaxed text-[#ececef]">
                {joinCommands[activeOsTab].cmd}
              </pre>
              <p className="text-[12px] text-[#9898a0]">{joinCommands[activeOsTab].note}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
