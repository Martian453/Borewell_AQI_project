"use client"

import { Waves, AlertTriangle, ArrowUpRight, ArrowDownRight } from "lucide-react"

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
  peakVolumeLiters?: number
  inflowLiters?: number
  outflowLiters?: number
  cycleAbsorbedLiters?: number
  rechargeRateLph?: number
  trendDirection?: string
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

const RECHARGE_STAGES = [
  { num: 4, key: "f4" as const, volume: 200000, volLabel: "2,00,000 L" },
  { num: 3, key: "f3" as const, volume: 150000, volLabel: "1,50,000 L" },
  { num: 2, key: "f2" as const, volume: 90000,  volLabel: "90,000 L" },
  { num: 1, key: "f1" as const, volume: 60000,  volLabel: "60,000 L" },
]

function formatLitersIndian(liters: number): string {
  if (!Number.isFinite(liters) || liters <= 0) return "0 L"
  return `${Math.round(liters).toLocaleString("en-IN")} L`
}

function formatCompactIndian(liters: number): string {
  if (!Number.isFinite(liters) || liters <= 0) return "0 L"
  if (liters >= 100000) {
    const lakhs = liters / 100000
    return `${Number.isInteger(lakhs) ? lakhs.toFixed(0) : lakhs.toFixed(2).replace(/0$/, "")}L L`
  }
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
  const isWellOnline = wsConnected && ageSec !== null && ageSec < 150
  const isStale = floatData !== null && (ageSec === null || ageSec >= 150)

  const f1 = floatData?.f1 ? 1 : 0
  const f2 = floatData?.f2 ? 1 : 0
  const f3 = floatData?.f3 ? 1 : 0
  const f4 = floatData?.f4 ? 1 : 0
  const bitsBottomUp = [f1, f2, f3, f4]

  // Detect out-of-sequence dry stage below an active stage
  const highestWetBottomIdx = bitsBottomUp.lastIndexOf(1)
  const faultBottomIdx = highestWetBottomIdx > 0
    ? bitsBottomUp.findIndex((b, idx) => idx < highestWetBottomIdx && b === 0)
    : -1

  const sequenceOk = floatData ? (floatData.sequenceOk && faultBottomIdx === -1) : true
  const faultText = floatData && !sequenceOk
    ? `Stage ${faultBottomIdx + 1} check needed`
    : null

  const currentVol = floatData && sequenceOk ? (floatData.volumeLiters ?? 0) : 0
  const capacityVol = floatData?.capacityLiters || 200000
  const peakVol = floatData?.peakVolumeLiters ?? currentVol
  const inflowVol = floatData?.inflowLiters ?? currentVol
  const outflowVol = floatData?.outflowLiters ?? Math.max(0, peakVol - currentVol)
  const rateLph = floatData?.rechargeRateLph ?? 0
  const trend = floatData?.trendDirection || "STEADY"

  const isFull = Boolean(floatData && sequenceOk && f4 === 1)
  const isRecharging = Boolean(floatData && sequenceOk && trend === "RECHARGING")
  const isFilling = Boolean(floatData && sequenceOk && trend === "FILLING")

  const statusBadgeText = !floatData
    ? "AWAITING"
    : !sequenceOk
      ? "CHECK"
      : isStale
        ? "STALE"
        : isFull
          ? "FULL"
          : isRecharging
            ? "RECHARGING"
            : isFilling
              ? "FILLING"
              : "LIVE"

  const nodeChips = [
    { label: "BW-NODE-01", online: bwOnline },
    { label: "AQI-NODE-01", online: aqiOnline },
    { label: "WELL-NODE-01", online: isWellOnline },
  ]

  return (
    <div className="dash-tile relative flex h-full flex-col rounded-2xl bg-[rgba(8,15,38,0.45)] border border-white/[0.11] shadow-[inset_0_1px_1px_rgba(255,255,255,0.22)] p-3 overflow-hidden">
      {/* Header */}
      <div className="mb-2 flex items-center justify-between border-b border-white/5 pb-1.5 shrink-0 gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Waves className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-cyan-400 truncate">
            Recharge Monitor
          </h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {floatData?.rssi != null && (
            <span className="text-[9px] font-mono text-slate-400 hidden sm:inline tabular-nums">
              {floatData.rssi} dBm
            </span>
          )}
          {ageSec !== null && (
            <span className="text-[9px] font-mono text-slate-400 tabular-nums">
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
                    : isRecharging
                      ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
                      : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
            }`}
          >
            {statusBadgeText}
          </span>
        </div>
      </div>

      {/* Main 2-Column Body: Before/After Recharge Metrics | 4 Stage Rows */}
      <div className={`flex-1 min-h-0 flex items-stretch gap-3 transition-opacity ${isStale ? "opacity-75" : "opacity-100"}`}>
        {/* Left: Inflow / Outflow (Before -> After) & Current Volume */}
        <div className="w-[46%] shrink-0 flex flex-col justify-between gap-1.5 min-w-0">
          {/* Current Well Storage */}
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[8px] uppercase tracking-[0.14em] text-slate-400 font-semibold">
                Current Storage
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider text-cyan-400">
                {!floatData ? "—" : !sequenceOk ? "FAULT" : floatData.levelLabel}
              </span>
            </div>
            <div className={`text-lg xl:text-xl font-bold leading-tight tracking-tight tabular-nums mt-0.5 ${
              !sequenceOk ? "text-amber-400" : isFull ? "text-emerald-400" : "text-white"
            }`}>
              {!floatData ? "— L" : !sequenceOk ? "Check" : formatLitersIndian(currentVol)}
            </div>
            {!sequenceOk && (
              <div className="inline-flex items-center gap-1 text-[9px] text-amber-400 mt-0.5">
                <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">{faultText}</span>
              </div>
            )}
          </div>

          {/* Before / After: Inflow vs Outflow (Absorbed) */}
          <div className="grid grid-cols-2 gap-1.5 flex-1 min-h-0">
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] px-2 py-1.5 flex flex-col justify-center">
              <div className="flex items-center gap-0.5 text-[8px] font-semibold uppercase tracking-wider text-emerald-400">
                <ArrowUpRight className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">Inflow</span>
              </div>
              <div className="text-[12px] xl:text-[13px] font-bold text-white tabular-nums truncate mt-0.5">
                {floatData ? formatCompactIndian(inflowVol) : "—"}
              </div>
              <div className="text-[8px] text-slate-400 truncate">
                Peak {floatData ? formatCompactIndian(peakVol) : "—"}
              </div>
            </div>

            <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/[0.05] px-2 py-1.5 flex flex-col justify-center">
              <div className="flex items-center gap-0.5 text-[8px] font-semibold uppercase tracking-wider text-cyan-400">
                <ArrowDownRight className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">Outflow</span>
              </div>
              <div className="text-[12px] xl:text-[13px] font-bold text-white tabular-nums truncate mt-0.5">
                {floatData ? formatCompactIndian(outflowVol) : "—"}
              </div>
              <div className="text-[8px] text-slate-400 truncate">
                {rateLph > 0 ? `${formatCompactIndian(rateLph)}/hr` : "Absorbed"}
              </div>
            </div>
          </div>
        </div>

        {/* Right: 4 Recharge Stages (Stage 4 -> Stage 1, Litres only, no tank bar) */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
          {RECHARGE_STAGES.map((stage) => {
            const val = floatData ? (floatData[stage.key] ? 1 : 0) : null
            const isFaultCell = !sequenceOk && faultBottomIdx === stage.num - 1
            const isActive = val === 1
            const wasAbsorbed = Boolean(floatData && sequenceOk && !isActive && peakVol >= stage.volume)

            return (
              <div
                key={stage.num}
                className={`flex items-center justify-between rounded-md border px-2 py-1 text-[10px] transition-colors ${
                  isFaultCell
                    ? "border-amber-500/60 bg-amber-500/10"
                    : isActive
                      ? "border-cyan-500/35 bg-cyan-500/[0.09]"
                      : wasAbsorbed
                        ? "border-emerald-500/25 bg-emerald-500/[0.04]"
                        : "border-white/5 bg-white/[0.02]"
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                      val === null
                        ? "bg-slate-600"
                        : isFaultCell
                          ? "bg-amber-400"
                          : isActive
                            ? "bg-cyan-400"
                            : wasAbsorbed
                              ? "bg-emerald-400"
                              : "bg-slate-600"
                    }`}
                  />
                  <span className="font-semibold text-white shrink-0">
                    {stage.num === 1 ? "Recharge · Stage 1" : `Stage ${stage.num}`}
                  </span>
                </div>

                <span className="text-[9px] text-slate-300 font-mono tabular-nums px-1 shrink-0">
                  {stage.volLabel}
                </span>

                <span
                  className={`font-bold uppercase tracking-wider text-[8px] shrink-0 ${
                    val === null
                      ? "text-slate-500"
                      : isFaultCell
                        ? "text-amber-400"
                        : isActive
                          ? "text-cyan-400"
                          : wasAbsorbed
                            ? "text-emerald-400"
                            : "text-slate-500"
                  }`}
                >
                  {val === null ? "—" : isFaultCell ? "CHECK" : isActive ? "FILLED" : wasAbsorbed ? "ABSORBED" : "—"}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Footer: Node Online Chips (WELL-NODE-01) + Well Capacity */}
      <div className="mt-2 pt-1.5 border-t border-white/5 flex flex-wrap items-center justify-between gap-1.5 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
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
        <span className="text-[8px] font-mono text-slate-400 tabular-nums hidden sm:inline">
          Cap: {formatLitersIndian(capacityVol)}
        </span>
      </div>
    </div>
  )
}
