import { useState } from 'react';
import {
  Bike,
  Car,
  CheckCircle2,
  Crosshair,
  Home,
  MapPin,
  Radio,
  Shield,
  Siren,
  Sparkles,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { ENTERABLE_BUILDINGS, GTA_MISSIONS, JALGAON_PLACES, RADIO_STATIONS } from '../data/jalgaonData';
import type { ActiveMissionState, JalgaonPlace, RadioStationId, VehicleType } from '../types/game';

interface GtaPhoneModalProps {
  wallet: number;
  wantedLevel: number;
  activeMission: ActiveMissionState | null;
  completedMissionIds: string[];
  nextMissionId: string | null;
  radioStation: RadioStationId;
  vehicle: VehicleType;
  onStartMission: (missionId: string) => void;
  onCancelMission: () => void;
  onSpawnVehicle: (v: VehicleType) => void;
  onSetRadio: (r: RadioStationId) => void;
  onBribePolice: () => void;
  onRepairHeal: () => void;
  onCycleTime: () => void;
  onTravelPlace: (place: JalgaonPlace) => void;
  onEnterBuilding: (placeId: string) => void;
  onOpenFullMap: () => void;
  onOpenArmory: () => void;
  onClose: () => void;
}

type PhoneTab = 'missions' | 'garage' | 'radio' | 'services';

export function GtaPhoneModal({
  wallet,
  wantedLevel,
  activeMission,
  completedMissionIds,
  nextMissionId,
  radioStation,
  vehicle,
  onStartMission,
  onCancelMission,
  onSpawnVehicle,
  onSetRadio,
  onBribePolice,
  onRepairHeal,
  onCycleTime,
  onTravelPlace,
  onEnterBuilding,
  onOpenFullMap,
  onOpenArmory,
  onClose,
}: GtaPhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>('missions');

  const quickSpots = ['wagh-nagar-mansion', 'golani-armory', 'wagh-nagar', 'ramanand-nagar', 'civil-hospital', 'jalgaon-high-school']
    .map((id) => JALGAON_PLACES.find((p) => p.id === id))
    .filter((p): p is JalgaonPlace => Boolean(p));

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-end p-4 pointer-events-none">
      <div
        className="pointer-events-auto w-[312px] max-h-[82vh] flex flex-col rounded-[2rem] overflow-hidden select-none"
        style={{
          background: 'linear-gradient(180deg, #1e2636 0%, #0d121a 100%)',
          border: '3px solid rgba(255,255,255,0.28)',
          boxShadow:
            '0 10px 0 #070a0f, 0 28px 56px rgba(0,0,0,0.8), inset 0 1px 2px rgba(255,255,255,0.34)',
        }}
      >
        {/* Top Phone Speaker Notch & Status */}
        <div className="flex items-center justify-between px-5 pt-3 pb-2 border-b border-white/10">
          <div className="text-[10px] font-mono-num text-amber-300 font-semibold">
            MH-19 · ₹{wallet.toLocaleString('en-IN')}
          </div>
          <div className="w-12 h-1.5 rounded-full bg-black/60 border border-white/10" />
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-zinc-400 hover:text-white cursor-pointer"
            aria-label="Close phone"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* App Title & Active Stars */}
        <div className="px-4 py-2 flex items-center justify-between bg-black/25 border-b border-white/10">
          <div>
            <div className="text-xs font-bold text-white tracking-tight">Jalgaon Phone</div>
            <div className="text-[10px] text-zinc-400">
              {tab === 'missions'
                ? 'Jobs & Heists'
                : tab === 'garage'
                ? 'Call Vehicle'
                : tab === 'radio'
                ? 'FM Radio'
                : 'City Services'}
            </div>
          </div>
          <div className="flex items-center gap-0.5 text-[11px]">
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} className={n <= wantedLevel ? 'text-red-400' : 'text-zinc-700'}>
                ★
              </span>
            ))}
          </div>
        </div>

        {/* Main Screen Body */}
        <div className="flex-1 overflow-y-auto hud-scroll p-3 space-y-2">
          {tab === 'missions' && (
            <>
              {activeMission && (
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/50">
                  <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                    Active Mission ({activeMission.checkpointIndex + 1}/{activeMission.totalCheckpoints})
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5">{activeMission.title}</div>
                  <div className="text-[10.5px] text-zinc-300 mt-0.5">
                    Go to: <span className="text-amber-200">{activeMission.targetPlaceName}</span> · ₹{activeMission.reward}
                  </div>
                  <button
                    type="button"
                    onClick={onCancelMission}
                    className="mt-2 w-full py-1 rounded-lg text-[10.5px] font-semibold bg-red-600/30 border border-red-400/40 text-red-200 hover:bg-red-600/50 cursor-pointer"
                  >
                    Cancel Mission
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between text-[10px] text-zinc-400 px-1 pb-0.5">
                <span>Completed</span>
                <span className="font-mono-num text-emerald-300 font-bold">
                  {completedMissionIds.length}/{GTA_MISSIONS.length} ✓
                </span>
              </div>

              {GTA_MISSIONS.map((m) => {
                const isRunning = activeMission?.missionId === m.id;
                const isDone = completedMissionIds.includes(m.id);
                const isNext = !isRunning && !isDone && nextMissionId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onStartMission(m.id);
                      onClose();
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                      isRunning
                        ? 'border-amber-400 bg-amber-500/20'
                        : isDone
                        ? 'border-emerald-400/40 bg-emerald-500/10 hover:bg-emerald-500/20'
                        : isNext
                        ? 'border-sky-400/55 bg-sky-500/15 hover:bg-sky-500/25'
                        : 'border-white/10 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
                        <span className={`text-xs font-bold truncate ${isDone ? 'text-emerald-200 line-through decoration-emerald-400/60' : 'text-white'}`}>
                          {m.title}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono-num font-bold shrink-0 flex items-center gap-1">
                        {isNext && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/30 text-sky-200 text-[8.5px]">
                            NEXT
                          </span>
                        )}
                        <span className="text-emerald-300">+₹{m.reward}</span>
                      </span>
                    </div>
                    <div className="text-[10px] text-amber-300/90 font-marathi">{m.marathi}</div>
                    <p className="text-[10px] text-zinc-400 mt-1 leading-snug">{m.description}</p>
                  </button>
                );
              })}
            </>
          )}

          {tab === 'garage' && (
            <>
              <div className="text-[10px] text-zinc-400 px-1">Instant vehicle drop right at your location:</div>
              {[
                { id: 'sports' as VehicleType, name: 'GT Sports Car', sub: 'Fastest · 150 km/h', icon: Car },
                { id: 'police' as VehicleType, name: 'Police Patrol SUV', sub: 'Siren + Red/Blue Lights', icon: Siren },
                { id: 'bike' as VehicleType, name: 'Pulsar-Style Bike', sub: 'Agile for narrow lanes', icon: Bike },
                { id: 'auto' as VehicleType, name: 'Jalgaon Auto Rickshaw', sub: 'Classic yellow-black', icon: Car },
                { id: 'car' as VehicleType, name: 'MH-19 Hatchback', sub: 'Smooth city cruiser', icon: Car },
              ].map((v) => {
                const Icon = v.icon;
                const active = vehicle === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      onSpawnVehicle(v.id);
                      onClose();
                    }}
                    className={`w-full flex items-center gap-3 p-2.5 rounded-xl border text-left cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-500/20'
                        : 'border-white/12 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 text-amber-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{v.name}</div>
                      <div className="text-[10px] text-zinc-400">{v.sub}</div>
                    </div>
                  </button>
                );
              })}
            </>
          )}

          {tab === 'radio' && (
            <>
              <div className="text-[10px] text-zinc-400 px-1">Live procedural city radio:</div>
              {RADIO_STATIONS.map((st) => {
                const active = radioStation === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSetRadio(st.id)}
                    className={`w-full p-2.5 rounded-xl border text-left cursor-pointer ${
                      active
                        ? 'border-emerald-400 bg-emerald-500/20'
                        : 'border-white/12 bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{st.name}</span>
                      {active && <span className="text-[10px] font-bold text-emerald-300">ON</span>}
                    </div>
                    <div className="text-[10px] text-amber-300 font-marathi">{st.marathi}</div>
                    <div className="text-[10px] text-zinc-400 mt-0.5">{st.desc}</div>
                  </button>
                );
              })}
            </>
          )}

          {tab === 'services' && (
            <>
              <button
                type="button"
                onClick={() => {
                  onBribePolice();
                  onClose();
                }}
                disabled={wantedLevel === 0 || wallet < 300}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-red-400/35 bg-red-500/15 hover:bg-red-500/25 disabled:opacity-40 text-left cursor-pointer"
              >
                <Shield className="w-4 h-4 text-red-300 shrink-0" />
                <div className="flex-1">
                  <div className="text-xs font-bold text-white">Clear Wanted Stars</div>
                  <div className="text-[10px] text-zinc-300">Cancel police chase · ₹300</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onRepairHeal();
                  onClose();
                }}
                disabled={wallet < 150}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-sky-400/35 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 text-left cursor-pointer"
              >
                <Wrench className="w-4 h-4 text-sky-300 shrink-0" />
                <div className="flex-1">
                  <div className="text-xs font-bold text-white">Repair & Full Armor</div>
                  <div className="text-[10px] text-zinc-300">100% health, armor & car · ₹150</div>
                </div>
              </button>

              <button
                type="button"
                onClick={onCycleTime}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-left cursor-pointer"
              >
                <Sun className="w-4 h-4 text-amber-300 shrink-0" />
                <div className="flex-1">
                  <div className="text-xs font-bold text-white">Switch Time of Day</div>
                  <div className="text-[10px] text-zinc-300">Morning · Afternoon · Sunset · Night</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenArmory();
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-orange-400/40 bg-orange-500/15 hover:bg-orange-500/25 text-left cursor-pointer"
              >
                <Crosshair className="w-4 h-4 text-orange-300 shrink-0" />
                <div className="flex-1">
                  <div className="text-xs font-bold text-white">Jalgaon Armory (Gun Shop)</div>
                  <div className="text-[10px] text-zinc-300">Buy Pistol, SMG, Shotgun & Armor</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  onEnterBuilding('wagh-nagar-mansion');
                  onClose();
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-amber-400/55 bg-amber-500/20 hover:bg-amber-500/30 text-left cursor-pointer"
              >
                <Home className="w-4 h-4 text-amber-300 shrink-0" />
                <div className="flex-1">
                  <div className="text-xs font-bold text-white">Enter My Wagh Nagar Mansion</div>
                  <div className="text-[10px] text-amber-200">Go straight inside · Bed heal & gear locker</div>
                </div>
              </button>

              <div className="pt-1.5 border-t border-white/10">
                <div className="text-[10px] text-zinc-400 px-1 mb-1.5">Enter Building Interiors</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {ENTERABLE_BUILDINGS.filter((b) => b.placeId !== 'wagh-nagar-mansion').slice(0, 6).map((b) => (
                    <button
                      key={b.placeId}
                      type="button"
                      onClick={() => {
                        onEnterBuilding(b.placeId);
                        onClose();
                      }}
                      className="px-2 py-1.5 rounded-lg bg-sky-500/15 border border-sky-400/30 hover:bg-sky-500/25 text-[10px] font-semibold text-sky-100 truncate cursor-pointer text-left"
                    >
                      ↳ {b.title}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFullMap();
                }}
                className="w-full flex items-center gap-3 p-2.5 rounded-xl border border-amber-400/35 bg-white/5 hover:bg-white/15 text-left cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-amber-300 shrink-0" />
                <div className="flex-1">
                  <div className="text-xs font-bold text-white">Open Full City Map</div>
                  <div className="text-[10px] text-zinc-300">All {JALGAON_PLACES.length} Jalgaon places</div>
                </div>
              </button>

              <div className="pt-2 border-t border-white/10">
                <div className="text-[10px] text-zinc-400 px-1 mb-1.5">Fast Travel Hotspots</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {quickSpots.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        onTravelPlace(pl);
                        onClose();
                      }}
                      className="px-2 py-1.5 rounded-lg bg-white/5 border border-white/10 hover:bg-white/15 text-[10px] font-semibold text-zinc-100 truncate cursor-pointer"
                    >
                      {pl.name.replace(' & Garage', '').replace(' Lake', '')}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Bottom Dock Navigation Apps */}
        <div className="grid grid-cols-4 gap-1 p-2 bg-black/40 border-t border-white/10">
          {[
            { id: 'missions' as PhoneTab, icon: Crosshair, label: 'Jobs' },
            { id: 'garage' as PhoneTab, icon: Car, label: 'Garage' },
            { id: 'radio' as PhoneTab, icon: Radio, label: 'Radio' },
            { id: 'services' as PhoneTab, icon: Sparkles, label: 'Apps' },
          ].map((b) => {
            const Icon = b.icon;
            const active = tab === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setTab(b.id)}
                className={`flex flex-col items-center gap-0.5 py-1.5 rounded-xl cursor-pointer transition-colors ${
                  active ? 'bg-amber-500/25 text-amber-300' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[9px] font-semibold">{b.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
