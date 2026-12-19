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
  rechargeGainLiters?: number
  prevLevelLabel?: string | null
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
  { num: 4, key: "f4" as const, volume: 200000, rangeLabel: "200k+ L" },
  { num: 3, key: "f3" as const, volume: 150000, rangeLabel: "150k – 200k L" },
  { num: 2, key: "f2" as const, volume: 90000,  rangeLabel: "90k – 150k L" },
  { num: 1, key: "f1" as const, volume: 60000,  rangeLabel: "60k – 90k L" },
]

function formatCurrentStageRange(highestStageNum: number): string {
  if (highestStageNum >= 4) return "200k+ L"
  if (highestStageNum === 3) return "150k – 200k L"
  if (highestStageNum === 2) return "90k – 150k L"
  if (highestStageNum === 1) return "60k – 90k L"
  return "0 L"
}

function formatLitersIndian(liters: number): string {
  if (!Number.isFinite(liters) || liters <= 0) return "0 L"
  return `${Math.round(liters).toLocaleString("en-IN")} L`
}

function formatCompactIndian(liters: number): string {
  if (!Number.isFinite(liters) || liters <= 0) return "0 L"
  if (liters >= 100000) {
    return `${Math.round(liters / 1000)}k L`
  }
  return `${Math.round(liters).toLocaleString("en-IN")} L`
}

function formatAgeCompact(ageSec: number): string {
  if (ageSec < 60) return `${ageSec}s ago`
  const mins = Math.floor(ageSec / 60)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

function formatStageName(label?: string | null): string {
  if (!label) return "—"
  const upper = label.toUpperCase().trim()
  if (upper === "FULL") return "Stage 4"
  if (upper === "STAGE 3") return "Stage 3"
  if (upper === "STAGE 2") return "Stage 2"
  if (upper === "STAGE 1") return "Stage 1"
  if (upper === "EMPTY") return "Empty"
  return label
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
  const highestActiveStageNum = highestWetBottomIdx >= 0 ? highestWetBottomIdx + 1 : 0
  const faultBottomIdx = highestWetBottomIdx > 0
    ? bitsBottomUp.findIndex((b, idx) => idx < highestWetBottomIdx && b === 0)
    : -1

  const sequenceOk = floatData ? (floatData.sequenceOk && faultBottomIdx === -1) : true
  const faultText = floatData && !sequenceOk
    ? `Stage ${faultBottomIdx + 1} check needed`
    : null

  const currentVol = floatData && sequenceOk ? (floatData.volumeLiters ?? 0) : 0
  const capacityVol = floatData?.capacityLiters || 200000
  const liveRangeLabel = !floatData
    ? "—"
    : !sequenceOk
      ? "Check"
      : formatCurrentStageRange(highestActiveStageNum)
  const inflowVol = floatData?.inflowLiters ?? currentVol
  const outflowVol = floatData?.outflowLiters ?? 0
  const rateLph = floatData?.rechargeRateLph ?? 0
  const rechargeGain = floatData && sequenceOk ? (floatData.rechargeGainLiters ?? 0) : 0
  const prevLabel = floatData?.prevLevelLabel || null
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
              {formatAgeCompact(ageSec)}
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

      {/* Main 2-Column Body: Recharge Rate + Inflow/Outflow | 4 Stage Rows */}
      <div className={`flex-1 min-h-0 flex items-stretch gap-3 transition-opacity ${isStale ? "opacity-75" : "opacity-100"}`}>
        {/* Left: Recharge Rate + Inflow / Outflow */}
        <div className="w-[46%] shrink-0 flex flex-col justify-between gap-1.5 min-w-0">
          {/* Recharge Rate (Latest stage-up recovery difference & stage context) */}
          <div className="rounded-lg border border-white/[0.08] bg-white/[0.025] px-2.5 py-1.5">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[8px] uppercase tracking-[0.14em] text-slate-400 font-semibold truncate">
                Recharge Rate
              </span>
              <span className="text-[8px] font-bold uppercase tracking-wider text-cyan-400 shrink-0">
                {!floatData ? "—" : !sequenceOk ? "FAULT" : formatStageName(floatData.levelLabel)}
              </span>
            </div>
            <div className={`text-lg xl:text-xl font-bold leading-tight tracking-tight tabular-nums mt-0.5 ${
              !sequenceOk
                ? "text-amber-400"
                : rechargeGain > 0
                  ? "text-emerald-400"
                  : "text-white"
            }`}>
              {!floatData
                ? "— L"
                : !sequenceOk
                  ? "Check"
                  : rechargeGain > 0
                    ? `~+${formatLitersIndian(rechargeGain)}`
                    : "0 L"}
            </div>
            {!sequenceOk ? (
              <div className="inline-flex items-center gap-1 text-[9px] text-amber-400 mt-0.5">
                <AlertTriangle className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">{faultText}</span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-1 text-[8px] text-slate-400 mt-0.5 truncate">
                <span className="truncate">
                  {rechargeGain > 0 && prevLabel
                    ? `${formatStageName(prevLabel)} → ${formatStageName(floatData?.levelLabel)}`
                    : `Live: ${liveRangeLabel}`}
                </span>
                {rateLph > 0 && (
                  <span className="text-cyan-400/90 font-mono shrink-0">
                    ~{formatCompactIndian(rateLph)}/hr
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Before / After: Inflow vs Outflow */}
          <div className="grid grid-cols-2 gap-1.5 flex-1 min-h-0">
            <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.05] px-2 py-1.5 flex flex-col justify-center">
              <div className="flex items-center gap-0.5 text-[8px] font-semibold uppercase tracking-wider text-emerald-400">
                <ArrowUpRight className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">Inflow</span>
              </div>
              <div className="text-[12px] xl:text-[13px] font-bold text-white tabular-nums truncate mt-0.5">
                {floatData ? (inflowVol > 0 ? `~${formatCompactIndian(inflowVol)}` : "0 L") : "—"}
              </div>
              <div className="text-[8px] text-slate-400 truncate">
                Now {liveRangeLabel}
              </div>
            </div>

            <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/[0.05] px-2 py-1.5 flex flex-col justify-center">
              <div className="flex items-center gap-0.5 text-[8px] font-semibold uppercase tracking-wider text-cyan-400">
                <ArrowDownRight className="h-2.5 w-2.5 shrink-0" />
                <span className="truncate">Outflow</span>
              </div>
              <div className="text-[12px] xl:text-[13px] font-bold text-white tabular-nums truncate mt-0.5">
                {floatData ? (outflowVol > 0 ? `~${formatCompactIndian(outflowVol)}` : "0 L") : "—"}
              </div>
              <div className="text-[8px] text-slate-400 truncate">
                Pulled / Absorbed
              </div>
            </div>
          </div>
        </div>

        {/* Right: 4 Stage Pills — Live volume ranges (0 L when dry), strongly highlight current topmost stage */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1">
          {RECHARGE_STAGES.map((stage) => {
            const val = floatData ? (floatData[stage.key] ? 1 : 0) : null
            const isFaultCell = !sequenceOk && faultBottomIdx === stage.num - 1
            const isActive = val === 1
            const isCurrentTopStage = Boolean(floatData && sequenceOk && isActive && stage.num === highestActiveStageNum)
            const liveVolLabel = !floatData ? "—" : isActive ? stage.rangeLabel : "0 L"

            return (
              <div
                key={stage.num}
                className={`grid grid-cols-[minmax(0,1fr)_auto_52px] items-center gap-2 rounded-md border px-2.5 py-1 text-[10px] transition-all ${
                  isFaultCell
                    ? "border-amber-500/60 bg-amber-500/10"
                    : isCurrentTopStage
                      ? "border-cyan-400/75 bg-cyan-500/[0.14] shadow-[0_0_12px_rgba(34,211,238,0.16)]"
                      : isActive
                        ? "border-cyan-500/20 bg-cyan-500/[0.04]"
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
                          : isCurrentTopStage
                            ? "bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.9)]"
                            : isActive
                              ? "bg-cyan-400/50"
                              : "bg-slate-600"
                    }`}
                  />
                  <span className={`font-semibold truncate ${
                    isCurrentTopStage ? "text-white" : isActive ? "text-slate-200" : "text-slate-400"
                  }`}>
                    Stage {stage.num}
                  </span>
                </div>

                <span className={`text-[9.5px] font-mono tabular-nums text-right shrink-0 ${
                  isCurrentTopStage
                    ? "text-white font-semibold"
                    : isActive
                      ? "text-slate-300"
                      : "text-slate-500"
                }`}>
                  {liveVolLabel}
                </span>

                <span
                  className={`font-bold uppercase tracking-wider text-[8px] text-right shrink-0 ${
                    val === null
                      ? "text-slate-500"
                      : isFaultCell
                        ? "text-amber-400"
                        : isCurrentTopStage
                          ? "text-cyan-300"
                          : isActive
                            ? "text-cyan-400/65"
                            : "text-slate-600"
                  }`}
                >
                  {val === null ? "—" : isFaultCell ? "CHECK" : isCurrentTopStage ? "CURRENT" : isActive ? "ACTIVE" : "—"}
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
