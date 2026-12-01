import React, { useEffect, useState } from 'react';
import { Activity, X, Zap } from 'lucide-react';
import type { ChaosEngine, PerfStatsSnapshot } from '../game/ChaosEngine';

interface PerfOverlayProps {
  open: boolean;
  engineRef: React.RefObject<ChaosEngine | null>;
  onToggleAutoScale: () => void;
  onClose: () => void;
}

function formatTriangles(tris: number): string {
  if (tris >= 1_000_000) return `${(tris / 1_000_000).toFixed(2)}M`;
  if (tris >= 1_000) return `${(tris / 1_000).toFixed(1)}k`;
  return String(tris);
}

export const PerfOverlay: React.FC<PerfOverlayProps> = ({
  open,
  engineRef,
  onToggleAutoScale,
  onClose,
}) => {
  const [stats, setStats] = useState<PerfStatsSnapshot | null>(null);

  useEffect(() => {
    if (!open) return;
    const read = () => {
      const next = engineRef.current?.getPerfStats() ?? null;
      setStats(next);
    };
    read();
    const id = window.setInterval(read, 250);
    return () => window.clearInterval(id);
  }, [open, engineRef]);

  if (!open || !stats) return null;

  const fpsColor =
    stats.fps >= 54 ? 'text-emerald-400' : stats.fps >= 35 ? 'text-amber-300' : 'text-rose-400';

  return (
    <div className="fixed top-[max(3rem,calc(env(safe-area-inset-top)+2.5rem))] right-[max(0.5rem,env(safe-area-inset-right))] sm:top-14 sm:right-3 z-40 w-[264px] sm:w-[292px] rounded-xl bg-slate-950/92 border border-white/18 p-2.5 shadow-2xl text-[11px] font-mono-nums text-slate-200 pointer-events-auto select-none">
      <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/12">
        <div className="flex items-center gap-1.5 font-sans font-bold text-xs text-white">
          <Activity className="w-3.5 h-3.5 text-emerald-400" />
          <span>Perf Monitor</span>
          <span className="text-[10px] font-normal text-slate-400">[F3]</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleAutoScale}
            title="Toggle Adaptive Quality Auto-Scale"
            className={`px-1.5 py-0.5 rounded text-[10px] font-sans font-bold flex items-center gap-1 border ${
              stats.autoScaleEnabled
                ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-300'
                : 'bg-slate-800 border-white/15 text-slate-400'
            }`}
          >
            <Zap className="w-2.5 h-2.5" />
            <span>Auto {stats.autoScaleEnabled ? 'On' : 'Off'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Performance Monitor"
            className="w-5 h-5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      <div className="space-y-1.5 leading-tight">
        {/* Frame & Timings */}
        <div className="flex items-center justify-between">
          <span>
            FPS <strong className={`${fpsColor} text-xs`}>{stats.fps}</strong>
          </span>
          <span className="text-slate-300">
            {stats.frameMs.toFixed(1)}ms (P {stats.physicsMs.toFixed(1)} · R {stats.renderMs.toFixed(1)})
          </span>
        </div>

        {/* GPU / Renderer */}
        <div className="flex items-center justify-between text-slate-300">
          <span>
            Draws <strong className="text-white">{stats.drawCalls}</strong>
          </span>
          <span>
            Tris <strong className="text-white">{formatTriangles(stats.triangles)}</strong>
          </span>
          <span>
            Geo/Tex <strong className="text-white">{stats.geometries}/{stats.textures}</strong>
          </span>
        </div>

        {/* Culling & Occlusion */}
        <div className="flex items-center justify-between text-slate-300">
          <span>
            Vis <strong className="text-emerald-300">{stats.activeObjects}</strong>
          </span>
          <span>
            Cull <strong className="text-sky-300">{stats.culledObjects}</strong>
          </span>
          <span>
            Occl <strong className="text-amber-300">{stats.occludedObjects}</strong>
          </span>
        </div>

        {/* Physics & Spatial Grid */}
        <div className="flex items-center justify-between text-slate-300 pt-1 border-t border-white/10">
          <span>
            Bodies <strong className="text-white">{stats.physicsTotalBodies}</strong>
            <span className="text-slate-400"> (D:{stats.physicsDynamicBodies} S:{stats.physicsSleepingBodies})</span>
          </span>
          <span>
            BP <strong className="text-sky-300">{stats.broadPhaseChecks}</strong>
          </span>
        </div>

        {/* Network & Memory */}
        <div className="flex items-center justify-between text-slate-300">
          <span>
            RTT <strong className="text-white">{Math.round(stats.rttMs)}ms</strong>
          </span>
          <span>
            RX <strong className="text-emerald-300">{stats.netRxKbPerSec.toFixed(1)} KB/s</strong>
          </span>
          <span>
            Mem <strong className="text-white">{stats.jsHeapMb !== null ? `${stats.jsHeapMb}MB` : 'N/A'}</strong>
          </span>
        </div>

        {/* Quality & Scale */}
        <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[10px] text-slate-400">
          <span className="capitalize">
            Preset <strong className="text-white">{stats.quality}</strong>
            {stats.effectiveQuality !== stats.quality && (
              <span className="text-amber-300"> &rarr; {stats.effectiveQuality}</span>
            )}
          </span>
          <span>
            Scale <strong className="text-white">{Math.round(stats.renderScale * 100)}%</strong>
          </span>
        </div>
      </div>
    </div>
  );
};
