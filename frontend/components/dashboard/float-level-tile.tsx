"use client"

import { Waves, AlertTriangle } from "lucide-react"

export interface FloatTelemetry {
  id: string
  seq?: number
  f1: number
  f2: number
  f3: number
  f4: number
  levelLabel: string
  depthFt: number
  targetFt: number
  volumeLiters: number
  capacityLiters: number
  sequenceOk: boolean
  faultMessage?: string | null
  rssi?: number | null
  lastUpdated?: string | null
}

interface FloatLevelTileProps {
  floatData: FloatTelemetry | null
  lastFloatTime: number
  currentTime: number
  bwOnline: boolean
  aqiOnline: boolean
  wsConnected: boolean
}

const FLOAT_STAGES = [
  { num: 4, key: "f4" as const, depthFt: 25, volLabel: "200k L" },
  { num: 3, key: "f3" as const, depthFt: 18.75, volLabel: "150k L" },
  { num: 2, key: "f2" as const, depthFt: 12.5, volLabel: "90k L" },
  { num: 1, key: "f1" as const, depthFt: 6.25, volLabel: "60k L" },
]

function formatLitersIndian(liters: number): string {
  if (!Number.isFinite(liters) || liters <= 0) return "0 L"
  return `${Math.round(liters).toLocaleString("en-IN")} L`
}

export function FloatLevelTile({
  floatData,
  lastFloatTime,
  currentTime,
  bwOnline,
  aqiOnline,
  wsConnected,
}: FloatLevelTileProps) {
  const ageSec = lastFloatTime > 0 ? Math.max(0, Math.floor((currentTime - lastFloatTime) / 1000)) : null
  const isFloatOnline = wsConnected && ageSec !== null && ageSec < 150
  const isStale = floatData !== null && (ageSec === null || ageSec >= 150)

  const f1 = floatData?.f1 ? 1 : 0
  const f2 = floatData?.f2 ? 1 : 0
  const f3 = floatData?.f3 ? 1 : 0
  const f4 = floatData?.f4 ? 1 : 0
  const bitsBottomUp = [f1, f2, f3, f4]

  // Detect out-of-sequence dry float below a wet float
  const highestWetBottomIdx = bitsBottomUp.lastIndexOf(1)
  const faultBottomIdx = highestWetBottomIdx > 0
    ? bitsBottomUp.findIndex((b, idx) => idx < highestWetBottomIdx && b === 0)
    : -1

  const sequenceOk = floatData ? (floatData.sequenceOk && faultBottomIdx === -1) : true
  const faultText = floatData && !sequenceOk
    ? (floatData.faultMessage || `Float ${faultBottomIdx + 1} dry below a wet float`)
    : null

  const activeCount = f1 + f2 + f3 + f4
  const fillSteps = !floatData
    ? 0
    : !sequenceOk
      ? Math.max(1, bitsBottomUp.findIndex(b => b === 0) === -1 ? 0 : bitsBottomUp.findIndex(b => b === 0))
      : highestWetBottomIdx + 1
  const fillPercent = (fillSteps / 4) * 100

  const isFull = Boolean(floatData && sequenceOk && f4 === 1)
  const isEmpty = Boolean(floatData && sequenceOk && activeCount === 0)

  const depthHeadline = !floatData
    ? "— ft"
    : !sequenceOk
      ? "Unsure"
      : isFull
        ? "25.0 ft"
        : isEmpty
          ? "< 6.25 ft"
          : `${floatData.depthFt}+ ft`

  const volumeSummary = !floatData
    ? "Awaiting LoRa packet"
    : !sequenceOk
      ? faultText || "Check float wiring"
      : `${formatLitersIndian(floatData.volumeLiters)} / ${formatLitersIndian(floatData.capacityLiters || 200000)}`

  const statusSubtext = !floatData
    ? "Target 25 ft · 2,00,000 L"
    : !sequenceOk
      ? "Sequence fault detected"
      : isFull
        ? "100% · At target"
        : isEmpty
          ? "0% · Below stage 1"
          : `${Math.round((fillSteps / 4) * 100)}% of target · ${floatData.levelLabel}`

  const nodeChips = [
    { label: "BW-NODE-01", online: bwOnline },
    { label: "AQI-NODE-01", online: aqiOnline },
    { label: "FLOAT-NODE", online: isFloatOnline },
  ]

  return (
    <div className="dash-tile relative flex h-full flex-col rounded-2xl bg-[rgba(8,15,38,0.45)] border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.22)] p-3 overflow-hidden">
      {/* Header */}
      <div className="mb-2 flex items-center justify-between border-b border-white/5 pb-1.5 shrink-0 gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Waves className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-cyan-400 truncate">
            Water Level · Floats
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {floatData?.rssi != null && (
            <span className="text-[9px] font-mono text-slate-400 hidden sm:inline">
              {floatData.rssi} dBm
            </span>
          )}
          {ageSec !== null && (
            <span className="text-[9px] font-mono text-slate-400">
              {ageSec < 60 ? `${ageSec}s` : `${Math.floor(ageSec / 60)}m`} ago
            </span>
          )}
          <span
            className={`px-1.5 py-0.5 rounded-full border text-[8px] font-bold uppercase tracking-wider ${
              !floatData
                ? "bg-slate-800/80 text-slate-400 border-slate-700"
                : !sequenceOk
                  ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                  : isStale
                    ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
            }`}
          >
            {!floatData ? "AWAITING" : !sequenceOk ? "CHECK" : isStale ? "STALE" : "LIVE"}
          </span>
        </div>
      </div>

      {/* Main 3-Column Body: Tank Column | Readout | 4 Stacked Floats */}
      <div className={`flex-1 min-h-0 flex items-stretch gap-3 transition-opacity ${isStale ? "opacity-75" : "opacity-100"}`}>
        {/* Left: Vertical 4-step tank indicator */}
        <div className="w-11 shrink-0 rounded-xl border border-white/10 bg-slate-950/60 relative overflow-hidden flex flex-col justify-end">
          {/* 3 internal divider lines for 4 equal stages */}
          <div className="absolute inset-0 pointer-events-none flex flex-col justify-evenly z-10">
            <div className="border-t border-dashed border-white/15 w-full" />
            <div className="border-t border-dashed border-white/15 w-full" />
            <div className="border-t border-dashed border-white/15 w-full" />
          </div>
          {/* Water fill bar */}
          <div
            className={`w-full transition-all duration-700 ${
              !sequenceOk
                ? "bg-gradient-to-t from-amber-600/70 to-amber-400/50"
                : isFull
                  ? "bg-gradient-to-t from-emerald-600/80 to-cyan-400/70"
                  : "bg-gradient-to-t from-cyan-700/80 to-cyan-400/70"
            }`}
            style={{ height: `${fillPercent}%` }}
          />
        </div>

        {/* Middle: Confirmed Level + Estimated Volume */}
        <div className="flex flex-col justify-center min-w-[96px] max-w-[138px] shrink-0">
          <span className="text-[9px] uppercase tracking-[0.14em] text-slate-400 font-semibold">
            Current Level
          </span>
          <div className={`text-xl xl:text-2xl font-bold leading-tight tracking-tight ${
            !sequenceOk ? "text-amber-400" : isFull ? "text-emerald-400" : "text-white"
          }`}>
            {depthHeadline}
          </div>
          <div className="text-[10px] font-semibold text-cyan-300 truncate mt-0.5">
            {!sequenceOk ? (
              <span className="inline-flex items-center gap-1 text-amber-400">
                <AlertTriangle className="h-3 w-3 shrink-0" />
                <span className="truncate">{faultText}</span>
              </span>
            ) : (
              volumeSummary
            )}
          </div>
          <div className="text-[9px] text-slate-400 mt-0.5 truncate">
            {statusSubtext}
          </div>
        </div>

        {/* Right: 4 Stacked Float Switches (Top F4 -> Bottom F1) */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
          {FLOAT_STAGES.map((stage) => {
            const val = floatData ? (floatData[stage.key] ? 1 : 0) : null
            const isFaultCell = !sequenceOk && faultBottomIdx === stage.num - 1
            const isWet = val === 1

            return (
              <div
                key={stage.num}
                className={`flex items-center justify-between rounded-lg border px-2 py-1 text-[10px] transition-colors ${
                  isFaultCell
                    ? "border-amber-500/60 bg-amber-500/10"
                    : isWet
                      ? "border-cyan-500/30 bg-cyan-500/[0.08]"
                      : "border-white/5 bg-white/[0.02]"
                }`}
              >
                <span className="font-semibold text-white shrink-0">F{stage.num}</span>
                <span className="text-[9px] text-slate-400 font-mono truncate px-1">
                  {stage.depthFt}ft · {stage.volLabel}
                </span>
                <span
                  className={`font-bold uppercase tracking-wider text-[9px] shrink-0 ${
                    val === null
                      ? "text-slate-500"
                      : isFaultCell
                        ? "text-amber-400"
                        : isWet
                          ? "text-cyan-400"
                          : "text-slate-500"
                  }`}
                >
                  {val === null ? "—" : isFaultCell ? "CHECK" : isWet ? "WET" : "DRY"}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Footer: Compact Node Online Chips (preserves Sensor Status visibility) */}
      <div className="mt-2 pt-1.5 border-t border-white/5 flex flex-wrap items-center gap-1.5 shrink-0">
        {nodeChips.map((chip) => (
          <div
            key={chip.label}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[8px] font-bold uppercase tracking-wider ${
              chip.online
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
                : "bg-red-500/10 text-red-400 border-red-500/25"
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${chip.online ? "bg-emerald-400" : "bg-red-400"}`} />
            {chip.label}
          </div>
        ))}
      </div>
    </div>
  )
}
