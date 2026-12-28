import { Map as MapIcon } from 'lucide-react';
import {
  CULTURAL_EVENTS,
  JALGAON_PLACES,
  MEHRUN_LAKE_CENTER,
  RAIL_Z,
  ROAD_X,
  ROAD_Z,
} from '../data/jalgaonData';
import type { CulturalEventId, RadarBlip, RemotePlayer } from '../types/game';

interface MiniMapProps {
  playerX: number;
  playerZ: number;
  playerRotY: number;
  remotePlayers: RemotePlayer[];
  radarBlips: RadarBlip[];
  activeEventId: CulturalEventId;
  discoveredCount: number;
  onOpenFullMap: () => void;
}

const WORLD_SPAN = 460;
const SIZE = 148;
const toSvg = (v: number) => ((v + WORLD_SPAN) / (WORLD_SPAN * 2)) * SIZE;

export function MiniMap({
  playerX,
  playerZ,
  playerRotY,
  remotePlayers,
  radarBlips,
  activeEventId,
  discoveredCount,
  onOpenFullMap,
}: MiniMapProps) {
  const activeEvent = CULTURAL_EVENTS.find((e) => e.id === activeEventId);
  const px = toSvg(playerX);
  const pz = toSvg(playerZ);
  const headingDeg = (-playerRotY * 180) / Math.PI + 180;

  return (
    <button
      type="button"
      onClick={onOpenFullMap}
      title="Open full Jalgaon map (M)"
      className="fixed top-4 right-4 z-20 rounded-2xl overflow-hidden cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 transition-transform active:translate-y-[1px]"
      style={{
        width: 156,
        background: 'linear-gradient(160deg, #27303f 0%, #141922 54%, #0b0e14 100%)',
        border: '1.5px solid rgba(255, 255, 255, 0.24)',
        boxShadow:
          '0 5px 0 rgba(7, 10, 15, 0.94), 0 14px 28px rgba(0, 0, 0, 0.62), inset 0 1px 1px rgba(255, 255, 255, 0.34)',
      }}
    >
      <div className="p-1 pb-0">
        <div
          className="relative rounded-xl overflow-hidden"
          style={{
            border: '1px solid rgba(255,255,255,0.14)',
            boxShadow: 'inset 0 3px 10px rgba(0,0,0,0.72)',
          }}
        >
          <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-[144px] h-[122px] block bg-[#18202a]">
            <ellipse
              cx={toSvg(MEHRUN_LAKE_CENTER.x)}
              cy={toSvg(MEHRUN_LAKE_CENTER.z)}
              rx={(MEHRUN_LAKE_CENTER.rx / (WORLD_SPAN * 2)) * SIZE}
              ry={(MEHRUN_LAKE_CENTER.rz / (WORLD_SPAN * 2)) * SIZE}
              fill="#1e6f9f"
              opacity={0.9}
            />
            {ROAD_X.map((rx) => (
              <line key={`rx-${rx}`} x1={toSvg(rx)} y1={0} x2={toSvg(rx)} y2={SIZE} stroke="#475569" strokeWidth={2.2} />
            ))}
            {ROAD_Z.map((rz) => (
              <line key={`rz-${rz}`} x1={0} y1={toSvg(rz)} x2={SIZE} y2={toSvg(rz)} stroke="#475569" strokeWidth={2.2} />
            ))}
            <line
              x1={0}
              y1={toSvg(RAIL_Z)}
              x2={SIZE}
              y2={toSvg(RAIL_Z)}
              stroke="#f59e0b"
              strokeWidth={1.8}
              strokeDasharray="4 3"
            />
            {JALGAON_PLACES.map((p) => (
              <circle
                key={p.id}
                cx={toSvg(p.x)}
                cy={toSvg(p.z)}
                r={p.id === 'railway-station' || p.id === 'golani-market' || p.id === 'bj-market' || p.id === 'phule-market' ? 2.5 : 1.3}
                fill={p.category === 'market' ? '#fb923c' : p.category === 'lake_park' ? '#34d399' : '#e2e8f0'}
              />
            ))}
            {activeEvent && (
              <circle cx={toSvg(activeEvent.x)} cy={toSvg(activeEvent.z)} r={5} fill="none" stroke="#f97316" strokeWidth={1.5} />
            )}
            {radarBlips.map((b, i) => (
              <circle
                key={`blip-${b.kind}-${i}`}
                cx={toSvg(b.x)}
                cy={toSvg(b.z)}
                r={
                  b.kind === 'mission'
                    ? 4.2
                    : b.kind === 'mansion'
                    ? 3.8
                    : b.kind === 'police' || b.kind === 'gunshop'
                    ? 3.1
                    : b.kind === 'garage' || b.kind === 'hospital'
                    ? 2.8
                    : 2.3
                }
                fill={
                  b.kind === 'police'
                    ? '#ef4444'
                    : b.kind === 'mission'
                    ? '#facc15'
                    : b.kind === 'mansion'
                    ? '#fbbf24'
                    : b.kind === 'gunshop'
                    ? '#f97316'
                    : b.kind === 'hospital'
                    ? '#10b981'
                    : b.kind === 'friend'
                    ? '#2dd4bf'
                    : b.kind === 'garage'
                    ? '#38bdf8'
                    : '#22c55e'
                }
                stroke="#0f172a"
                strokeWidth={0.8}
              />
            ))}
            {remotePlayers.map((rp) => (
              <circle key={rp.id} cx={toSvg(rp.x)} cy={toSvg(rp.z)} r={2.8} fill="#38bdf8" stroke="#0f172a" strokeWidth={0.8} />
            ))}
            <g transform={`translate(${px}, ${pz}) rotate(${headingDeg})`}>
              <polygon points="0,-6 4.4,4.8 0,2 -4.4,4.8" fill="#ffffff" stroke="#d97706" strokeWidth={1} />
            </g>
          </svg>
          {/* Subtle glass corner gloss without backdrop-filter */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 26%, transparent 52%)',
            }}
          />
        </div>
      </div>

      <div className="flex items-center justify-between px-2.5 py-1.5 text-[10px] text-amber-200 font-semibold tracking-wide">
        <span className="flex items-center gap-1">
          <MapIcon className="w-3 h-3 text-amber-400" /> Map
        </span>
        <span className="font-mono-num text-zinc-300">{discoveredCount}/{JALGAON_PLACES.length}</span>
      </div>
    </button>
  );
}
