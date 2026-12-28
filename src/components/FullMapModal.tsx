import { useEffect, useMemo, useState } from 'react';
import { Navigation, Search, X } from 'lucide-react';
import {
  CULTURAL_EVENTS,
  ENTERABLE_BUILDINGS,
  JALGAON_PLACES,
  MEHRUN_LAKE_CENTER,
  RAIL_Z,
  ROAD_X,
  ROAD_Z,
} from '../data/jalgaonData';
import type { CulturalEventId, JalgaonPlace, PlaceCategory, RemotePlayer } from '../types/game';

interface FullMapModalProps {
  playerX: number;
  playerZ: number;
  remotePlayers: RemotePlayer[];
  discoveredIds: Set<string>;
  activeEventId: CulturalEventId;
  onSelectPlace: (place: JalgaonPlace, mode: 'teleport' | 'waypoint') => void;
  onEnterBuilding?: (placeId: string) => void;
  onClose: () => void;
}

const CATEGORIES: Array<{ id: 'all' | PlaceCategory; label: string }> = [
  { id: 'all', label: `All (${JALGAON_PLACES.length})` },
  { id: 'market', label: 'Markets' },
  { id: 'transit', label: 'Transit' },
  { id: 'heritage', label: 'Temples & Heritage' },
  { id: 'lake_park', label: 'Lakes & Parks' },
  { id: 'civic', label: 'Civic & Colleges' },
  { id: 'neighborhood', label: 'Colonies' },
];

const SPAN = 460;
const MAP_W = 640;
const MAP_H = 540;

const toX = (x: number) => ((x + SPAN) / (SPAN * 2)) * MAP_W;
const toY = (z: number) => ((z + SPAN) / (SPAN * 2)) * MAP_H;

export function FullMapModal({
  playerX,
  playerZ,
  remotePlayers,
  discoveredIds,
  activeEventId,
  onSelectPlace,
  onEnterBuilding,
  onClose,
}: FullMapModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | PlaceCategory>('all');
  const [selected, setSelected] = useState<JalgaonPlace>(JALGAON_PLACES[0]);

  const activeEvent = CULTURAL_EVENTS.find((e) => e.id === activeEventId);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return JALGAON_PLACES.filter((p) => {
      // When actively searching, search across ALL 50 places so category tabs never hide matches
      if (!q && category !== 'all' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.marathi.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.replace('_', ' ').toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const matchedIds = useMemo(() => new Set(filtered.map((p) => p.id)), [filtered]);
  const isSearching = query.trim().length > 0;

  // Automatically highlight the top search result on the map so the user sees it immediately
  useEffect(() => {
    if (isSearching && filtered.length > 0 && !matchedIds.has(selected.id)) {
      setSelected(filtered[0]);
    }
  }, [isSearching, filtered, matchedIds, selected.id]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4 bg-black/75">
      <div
        className="w-full max-w-6xl h-[90vh] flex flex-col rounded-2xl overflow-hidden"
        style={{
          background: 'linear-gradient(165deg, #1b2330 0%, #10141c 100%)',
          border: '1.5px solid rgba(255,255,255,0.2)',
          boxShadow: '0 24px 48px rgba(0,0,0,0.75)',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-white/10 shrink-0">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-semibold text-white">
              Jalgaon City Map
            </h2>
            <p className="text-[11px] sm:text-xs text-zinc-400">
              {JALGAON_PLACES.length} real landmarks · {discoveredIds.size} explored · Includes Ramanand Nagar, Wagh Nagar, Pimprala & MIDC
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close map"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap items-center gap-2.5 px-4 sm:px-5 py-2.5 border-b border-white/10 bg-[#171b22] shrink-0">
          <div className="relative flex-1 min-w-[210px]">
            <Search className="w-4 h-4 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Golani, B.J., Phule, Railway, Mehrun..."
              autoComplete="off"
              className="w-full pl-9 pr-9 py-2 text-sm rounded-xl bg-[#0d1117] border border-white/20 text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            {isSearching && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-1 overflow-x-auto max-w-full">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategory(c.id);
                  if (isSearching) setQuery('');
                }}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  !isSearching && category === c.id
                    ? 'bg-amber-600 text-white'
                    : 'text-zinc-300 hover:bg-white/10'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-mono-num text-amber-300 shrink-0">
            {filtered.length} shown
          </span>
        </div>

        {/* Body: Responsive grid ensuring BOTH map & search list are always visible */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1fr_340px] grid-rows-[minmax(210px,45%)_1fr] lg:grid-rows-1 min-h-0 overflow-hidden">
          {/* Interactive City SVG Map */}
          <div className="relative bg-[#191f26] overflow-hidden flex items-center justify-center p-2.5 sm:p-3 min-h-[200px]">
            <svg
              viewBox={`0 0 ${MAP_W} ${MAP_H}`}
              className="w-full h-full max-h-[560px] rounded-xl bg-[#1d242d] border border-white/10"
            >
              {/* Mehrun Lake */}
              <ellipse
                cx={toX(MEHRUN_LAKE_CENTER.x)}
                cy={toY(MEHRUN_LAKE_CENTER.z)}
                rx={(MEHRUN_LAKE_CENTER.rx / (SPAN * 2)) * MAP_W}
                ry={(MEHRUN_LAKE_CENTER.rz / (SPAN * 2)) * MAP_H}
                fill="#1d6fa3"
                opacity={0.78}
              />
              <text
                x={toX(MEHRUN_LAKE_CENTER.x)}
                y={toY(MEHRUN_LAKE_CENTER.z) + 4}
                textAnchor="middle"
                fill="#e0f2fe"
                fontSize={11}
                fontWeight={600}
              >
                Mehrun Lake
              </text>

              {/* Arterial Roads */}
              {ROAD_X.map((rx) => (
                <line
                  key={`mx-${rx}`}
                  x1={toX(rx)}
                  y1={0}
                  x2={toX(rx)}
                  y2={MAP_H}
                  stroke="#3b4656"
                  strokeWidth={6}
                />
              ))}
              {ROAD_Z.map((rz) => (
                <line
                  key={`mz-${rz}`}
                  x1={0}
                  y1={toY(rz)}
                  x2={MAP_W}
                  y2={toY(rz)}
                  stroke="#3b4656"
                  strokeWidth={6}
                />
              ))}

              {/* Route guide line from player to selected place */}
              <line
                x1={toX(playerX)}
                y1={toY(playerZ)}
                x2={toX(selected.x)}
                y2={toY(selected.z)}
                stroke="#fbbf24"
                strokeWidth={2.2}
                strokeDasharray="6 5"
                opacity={0.78}
              />

              {/* Railway Line */}
              <line
                x1={0}
                y1={toY(RAIL_Z)}
                x2={MAP_W}
                y2={toY(RAIL_Z)}
                stroke="#f59e0b"
                strokeWidth={3.5}
                strokeDasharray="8 6"
              />
              <text
                x={MAP_W - 14}
                y={toY(RAIL_Z) - 8}
                textAnchor="end"
                fill="#fcd34d"
                fontSize={10}
                fontWeight={600}
              >
                Central Railway Line (Jalgaon Jn)
              </text>

              {/* Active Festival Halo */}
              {activeEvent && (
                <circle
                  cx={toX(activeEvent.x)}
                  cy={toY(activeEvent.z)}
                  r={18}
                  fill="rgba(234,88,12,0.22)"
                  stroke="#f97316"
                  strokeWidth={2}
                />
              )}

              {/* All 50 Place Pins (matching pins shine brightly, non-matches dim when searching) */}
              {JALGAON_PLACES.map((p) => {
                const isMatch = matchedIds.has(p.id);
                const isSelected = selected.id === p.id;
                const fill =
                  p.id === 'railway-station'
                    ? '#facc15'
                    : p.category === 'market'
                    ? '#fb923c'
                    : p.category === 'heritage'
                    ? '#fbbf24'
                    : p.category === 'lake_park'
                    ? '#34d399'
                    : '#93c5fd';
                const showLabel =
                  isSelected ||
                  (isSearching && isMatch && filtered.length <= 12) ||
                  (!isSearching &&
                    (p.id === 'golani-market' ||
                      p.id === 'bj-market' ||
                      p.id === 'phule-market' ||
                      p.id === 'railway-station' ||
                      p.id === 'st-bus-stand' ||
                      p.id === 'swatantra-chowk' ||
                      p.id === 'saraf-bazar' ||
                      p.id === 'mj-college'));

                return (
                  <g
                    key={p.id}
                    onClick={() => setSelected(p)}
                    className="cursor-pointer"
                    opacity={isSearching && !isMatch && !isSelected ? 0.22 : 1}
                  >
                    {isSelected && (
                      <circle
                        cx={toX(p.x)}
                        cy={toY(p.z)}
                        r={15}
                        fill="rgba(251,191,36,0.26)"
                        stroke="#fbbf24"
                        strokeWidth={2}
                      />
                    )}
                    <circle
                      cx={toX(p.x)}
                      cy={toY(p.z)}
                      r={isSelected ? 8.5 : isSearching && isMatch ? 7 : 5}
                      fill={isSelected ? '#f97316' : fill}
                      stroke={isSelected ? '#ffffff' : '#0f172a'}
                      strokeWidth={isSelected ? 2.6 : 1.2}
                    />
                    {showLabel && (
                      <text
                        x={toX(p.x)}
                        y={toY(p.z) - 11}
                        textAnchor="middle"
                        fill={isSelected ? '#fef08a' : '#f1f5f9'}
                        fontSize={isSelected ? 12 : 10}
                        fontWeight={isSelected || (isSearching && isMatch) ? 700 : 500}
                        stroke="#0f172a"
                        strokeWidth={2.5}
                        paintOrder="stroke"
                      >
                        {p.name.replace(' Railway Station', '')}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Friends */}
              {remotePlayers.map((rp) => (
                <g key={rp.id}>
                  <circle
                    cx={toX(rp.x)}
                    cy={toY(rp.z)}
                    r={6}
                    fill="#38bdf8"
                    stroke="#0f172a"
                    strokeWidth={1.5}
                  />
                  <text
                    x={toX(rp.x)}
                    y={toY(rp.z) + 15}
                    textAnchor="middle"
                    fill="#7dd3fc"
                    fontSize={9}
                  >
                    {rp.name}
                  </text>
                </g>
              ))}

              {/* Self */}
              <circle
                cx={toX(playerX)}
                cy={toY(playerZ)}
                r={7}
                fill="#ffffff"
                stroke="#ea580c"
                strokeWidth={2.5}
              />
            </svg>
          </div>

          {/* Right Place Directory & Detail (Guaranteed visible on mobile & desktop!) */}
          <div className="flex flex-col border-t lg:border-t-0 lg:border-l border-white/10 bg-[#11151b] min-h-0 overflow-hidden">
            {/* Selected Place Card */}
            <div className="p-3.5 sm:p-4 border-b border-white/10 shrink-0 bg-[#141922]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs text-amber-400 font-marathi truncate">{selected.marathi}</div>
                  <h3 className="font-display text-base sm:text-lg font-semibold text-white truncate">
                    {selected.name}
                  </h3>
                </div>
                <span className="text-[10.5px] font-mono-num text-zinc-400 shrink-0">
                  {Math.round(Math.hypot(selected.x - playerX, selected.z - playerZ))}m
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">
                {selected.category.replace('_', ' ')}
                {selected.hasVehicleStation ? ' · Bike/Car Station' : ''}
                {discoveredIds.has(selected.id) ? ' · Visited' : ''}
              </div>
              <p className="text-xs text-zinc-300 leading-snug mt-1.5 line-clamp-2">
                {selected.description}
              </p>
              <div className="flex items-center gap-2 mt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectPlace(selected, 'teleport');
                    onClose();
                  }}
                  className="flex-1 px-3 py-2 text-xs font-bold rounded-xl bg-amber-600 hover:bg-amber-500 text-white cursor-pointer transition-colors"
                >
                  Travel Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectPlace(selected, 'waypoint');
                    onClose();
                  }}
                  className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-amber-500/40 text-amber-200 hover:bg-amber-600/20 cursor-pointer transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Guide Arrows</span>
                </button>
              </div>
              {onEnterBuilding && ENTERABLE_BUILDINGS.some((b) => b.placeId === selected.id) && (
                <button
                  type="button"
                  onClick={() => {
                    onEnterBuilding(selected.id);
                    onClose();
                  }}
                  className="w-full mt-2 px-3 py-2 text-xs font-bold rounded-xl bg-amber-500/25 border border-amber-400/60 text-amber-200 hover:bg-amber-500/35 cursor-pointer transition-colors"
                >
                  Enter Interior Now ({selected.id === 'wagh-nagar-mansion' ? 'My Mansion' : 'Inside Building'})
                </button>
              )}
            </div>

            {/* Scrollable List of Matching Places */}
            <div className="flex-1 overflow-y-auto hud-scroll divide-y divide-white/5 min-h-0">
              {filtered.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-400">
                  No places found for <strong className="text-white">“{query}”</strong>.
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setCategory('all');
                    }}
                    className="block mx-auto mt-2 px-3 py-1 rounded-lg bg-amber-600/25 text-amber-300 hover:bg-amber-600/40 cursor-pointer"
                  >
                    Show All {JALGAON_PLACES.length} Places
                  </button>
                </div>
              ) : (
                filtered.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => setSelected(p)}
                    className={`w-full px-4 py-2.5 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      selected.id === p.id ? 'bg-amber-600/22' : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-white truncate">{p.name}</span>
                        {discoveredIds.has(p.id) && (
                          <span className="text-[9.5px] text-emerald-400 shrink-0">Visited</span>
                        )}
                      </div>
                      <div className="text-[11px] text-amber-200/80 font-marathi truncate">
                        {p.marathi}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPlace(p, 'teleport');
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded-lg text-[10.5px] font-bold bg-amber-600/85 hover:bg-amber-500 text-white shrink-0 cursor-pointer"
                    >
                      Go
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
