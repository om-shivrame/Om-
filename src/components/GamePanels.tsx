import { useState } from 'react';
import {
  Bike,
  Car,
  Copy,
  Send,
  ShoppingBag,
  Sparkles,
  Users,
  Utensils,
  Volume2,
  X,
} from 'lucide-react';
import {
  CULTURAL_EVENTS,
  MARKET_ITEMS,
  QUICK_MARATHI_CHAT,
} from '../data/jalgaonData';
import type {
  ActivePanel,
  ChatMessage,
  CulturalEvent,
  CulturalEventId,
  InventoryEntry,
  MarketItem,
  PvPMatchState,
  RemotePlayer,
  VehicleType,
} from '../types/game';

interface GamePanelsProps {
  activePanel: ActivePanel;
  onClose: () => void;
  wallet: number;
  inventory: InventoryEntry[];
  activeEventId: CulturalEventId;
  vehicle: VehicleType;
  connected: boolean;
  roomCode: string;
  playerName: string;
  remotePlayers: RemotePlayer[];
  chatMessages: ChatMessage[];
  onBuyItem: (item: MarketItem) => void;
  onUseFood: (item: MarketItem) => void;
  onSelectEvent: (event: CulturalEvent, travel: boolean) => void;
  onClaimEventReward: (event: CulturalEvent) => void;
  claimedEvents: Set<string>;
  onSelectVehicle: (v: VehicleType) => void;
  onSpeakSample: (speaker: string, marathi: string, english: string) => void;
  onSendChat: (text: string, marathi?: string) => void;
  onJoinRoom: (name: string, room: string) => void;
  onCopyInvite: () => void;
  matchState?: PvPMatchState | null;
  onStartPvpMatch?: (targetKills: 5 | 10) => void;
  onOpenArmory?: () => void;
}

export function GamePanels({
  activePanel,
  onClose,
  wallet,
  inventory,
  activeEventId,
  vehicle,
  connected,
  roomCode,
  playerName,
  remotePlayers,
  chatMessages,
  onBuyItem,
  onUseFood,
  onSelectEvent,
  onClaimEventReward,
  claimedEvents,
  onSelectVehicle,
  onSpeakSample,
  onSendChat,
  onJoinRoom,
  onCopyInvite,
  matchState,
  onStartPvpMatch,
  onOpenArmory,
}: GamePanelsProps) {
  const [marketFilter, setMarketFilter] = useState<'all' | MarketItem['category']>('all');
  const [chatInput, setChatInput] = useState('');
  const [roomInput, setRoomInput] = useState(roomCode);
  const [nameInput, setNameInput] = useState(playerName);

  if (!activePanel || activePanel === 'map') return null;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/65">
      <div
        className="w-full max-w-2xl max-h-[82vh] flex flex-col rounded-xl border border-white/15 overflow-hidden"
        style={{ backgroundColor: '#13171d' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-display text-lg font-semibold text-white">
            {activePanel === 'market' && 'Jalgaon Market & Street Food'}
            {activePanel === 'events' && 'Maharashtrian Cultural Events'}
            {activePanel === 'friends' && 'Multiplayer Explorer'}
            {activePanel === 'inventory' && 'Your Bag & Purchases'}
            {activePanel === 'station' && 'Vehicle Station (Bike · Car · Auto)'}
          </h2>
          <div className="flex items-center gap-3">
            {(activePanel === 'market' || activePanel === 'inventory') && (
              <span className="text-sm font-mono-num text-amber-300 font-semibold">
                ₹{wallet.toLocaleString('en-IN')}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* MARKET & STREET FOOD */}
        {activePanel === 'market' && (
          <>
            <div className="flex items-center gap-1.5 px-5 py-2.5 border-b border-white/10 bg-[#171b22] overflow-x-auto">
              {[
                { id: 'all', label: 'All Items' },
                { id: 'street_food', label: 'Street Food' },
                { id: 'clothing', label: 'Outfits & Sarees' },
                { id: 'market_good', label: 'Spices & Produce' },
                { id: 'souvenir', label: 'Gold & Books' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMarketFilter(tab.id as 'all' | MarketItem['category'])}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    marketFilter === tab.id
                      ? 'bg-amber-600 text-white'
                      : 'text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto hud-scroll divide-y divide-white/10">
              {MARKET_ITEMS.filter((i) => marketFilter === 'all' || i.category === marketFilter).map(
                (item) => {
                  const canAfford = wallet >= item.price;
                  return (
                    <div key={item.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-baseline gap-2">
                          <span className="text-sm font-semibold text-white">{item.name}</span>
                          <span className="text-xs text-amber-300 font-marathi">{item.marathi}</span>
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5">
                          {item.placeName}
                          {item.energyBoost ? ` · +${item.energyBoost} Energy` : ''}
                        </div>
                        <p className="text-xs text-zinc-300 mt-1">{item.description}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            onSpeakSample(
                              `${item.placeName} Vendor`,
                              item.vendorCallMarathi,
                              item.vendorCallEnglish
                            )
                          }
                          className="p-2 rounded-lg border border-white/15 text-zinc-300 hover:text-amber-300 hover:border-amber-500/40 cursor-pointer"
                          title="Hear vendor Marathi call"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyItem(item)}
                          className={`px-3.5 py-2 rounded-lg text-xs font-semibold font-mono-num whitespace-nowrap cursor-pointer transition-colors ${
                            canAfford
                              ? 'bg-amber-600 hover:bg-amber-500 text-white'
                              : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          Buy ₹{item.price}
                        </button>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </>
        )}

        {/* CULTURAL EVENTS */}
        {activePanel === 'events' && (
          <div className="flex-1 overflow-y-auto hud-scroll divide-y divide-white/10">
            {CULTURAL_EVENTS.map((ev) => {
              const isActive = activeEventId === ev.id;
              const isClaimed = claimedEvents.has(ev.id);
              return (
                <div key={ev.id} className="p-5 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-amber-400 font-marathi">{ev.marathi}</div>
                      <h3 className="font-display text-base font-semibold text-white">
                        {ev.name}
                      </h3>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {ev.season} · {ev.locationName}
                      </div>
                    </div>
                    {isActive && (
                      <span className="text-[11px] font-medium text-emerald-400 shrink-0">
                        Active in City
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{ev.description}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectEvent(ev, true);
                        onClose();
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
                    >
                      Activate & Visit
                    </button>
                    <button
                      type="button"
                      onClick={() => onSpeakSample(ev.name, ev.announcementMarathi, ev.announcementEnglish)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 text-zinc-200 hover:bg-white/10 text-xs cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Hear Marathi</span>
                    </button>
                    {!isClaimed ? (
                      <button
                        type="button"
                        onClick={() => onClaimEventReward(ev)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 text-amber-300 hover:bg-amber-600/20 text-xs cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Participate (+₹{ev.rewardRupees})</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-zinc-400 px-2">Reward collected</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* VEHICLE STATION */}
        {activePanel === 'station' && (
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                id: 'bike' as VehicleType,
                title: 'Cruiser Motorcycle',
                marathi: 'मोटरसायकल',
                desc: 'Nimble for Golani Market lanes & college rides with punchy bike thump.',
                speed: '72 km/h',
                icon: Bike,
              },
              {
                id: 'car' as VehicleType,
                title: 'City Hatchback Car',
                marathi: 'कार (MH-19)',
                desc: 'Fast highway drive to Airport Road, Jain Hills & Ajanta Chowk.',
                speed: '86 km/h',
                icon: Car,
              },
              {
                id: 'auto' as VehicleType,
                title: 'Yellow-Black Auto',
                marathi: 'ऑटो रिक्षा',
                desc: 'Classic Jalgaon station-to-market rickshaw with authentic horn.',
                speed: '53 km/h',
                icon: Car,
              },
              {
                id: 'sports' as VehicleType,
                title: 'GT Sports Car',
                marathi: 'स्पोर्ट्स कार (MH-19)',
                desc: 'Fastest street racer with GT wing — built for MIDC drifts & Ajanta highway.',
                speed: '148 km/h',
                icon: Car,
              },
              {
                id: 'police' as VehicleType,
                title: 'Police Patrol SUV',
                marathi: 'महाराष्ट्र पोलीस जीप',
                desc: 'Flashing red & blue roof beacon with wailing interceptor siren horn!',
                speed: '124 km/h',
                icon: Car,
              },
              {
                id: 'walk' as VehicleType,
                title: 'Walk on Foot',
                marathi: 'पायी फिरा',
                desc: 'Stroll in your white shirt & black jeans to explore every shop & stall.',
                speed: '17 km/h',
                icon: Users,
              },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = vehicle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onSelectVehicle(opt.id);
                    onClose();
                  }}
                  className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-500 bg-amber-600/20'
                      : 'border-white/15 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <Icon className="w-5 h-5 text-amber-300" />
                    <span className="text-[11px] font-mono-num text-zinc-400">{opt.speed}</span>
                  </div>
                  <div className="font-display font-semibold text-white mt-2">{opt.title}</div>
                  <div className="text-xs text-amber-300 font-marathi">{opt.marathi}</div>
                  <p className="text-xs text-zinc-300 mt-1.5 leading-relaxed">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        )}

        {/* INVENTORY BAG */}
        {activePanel === 'inventory' && (
          <div className="flex-1 overflow-y-auto hud-scroll p-5">
            {inventory.length === 0 ? (
              <div className="text-center py-10 text-zinc-400">
                <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">Your bag is empty.</p>
                <p className="text-xs mt-1">
                  Visit Golani Market, B.J. Market, Phule Market, or street food stalls to buy items.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {inventory.map((entry) => (
                  <div key={entry.item.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-white">
                        {entry.item.name} × {entry.quantity}
                      </div>
                      <div className="text-xs text-amber-300 font-marathi">
                        {entry.item.marathi} · {entry.item.placeName}
                      </div>
                    </div>
                    {entry.item.category === 'street_food' && (
                      <button
                        type="button"
                        onClick={() => onUseFood(entry.item)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium cursor-pointer"
                      >
                        <Utensils className="w-3.5 h-3.5" />
                        <span>Eat (+{entry.item.energyBoost})</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MULTIPLAYER FRIENDS & CHAT */}
        {activePanel === 'friends' && (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Room Join Bar */}
            <div className="px-5 py-3 border-b border-white/10 bg-[#171b22] flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Your name"
                className="px-2.5 py-1.5 text-xs rounded-md bg-[#0f1318] border border-white/15 text-white w-36"
              />
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
                placeholder="ROOM-CODE"
                className="px-2.5 py-1.5 text-xs rounded-md bg-[#0f1318] border border-white/15 text-amber-300 font-mono-num w-36"
              />
              <button
                type="button"
                onClick={() => onJoinRoom(nameInput, roomInput)}
                className="px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
              >
                Switch Room
              </button>
              <button
                type="button"
                onClick={onCopyInvite}
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs rounded-md border border-white/15 text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Link</span>
              </button>
              <span className="text-[11px] text-zinc-400 ml-auto">
                {connected ? `${remotePlayers.length + 1} in room` : 'Connecting...'}
              </span>
            </div>

            {/* Multiplayer PvP Deathmatch Controls (5-Kill / 10-Kill Rounds) */}
            {onStartPvpMatch && (
              <div className="px-5 py-2.5 border-b border-white/10 bg-red-950/25 flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-red-200 uppercase tracking-wide">
                  PvP Arena:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onStartPvpMatch(5);
                    onClose();
                  }}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-md bg-orange-600 hover:bg-orange-500 text-white cursor-pointer"
                >
                  Start 5-Kill Round
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartPvpMatch(10);
                    onClose();
                  }}
                  className="px-2.5 py-1 text-[11px] font-bold rounded-md bg-red-600 hover:bg-red-500 text-white cursor-pointer"
                >
                  Start 10-Kill Round
                </button>
                {onOpenArmory && (
                  <button
                    type="button"
                    onClick={onOpenArmory}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded-md bg-sky-600/30 border border-sky-400/45 text-sky-200 hover:bg-sky-600/45 cursor-pointer ml-auto"
                  >
                    Guns (AK-47 / Sniper)
                  </button>
                )}
              </div>
            )}

            {/* Live Scoreboard */}
            {matchState && matchState.scoreboard.length > 0 && (
              <div className="px-5 py-2 border-b border-white/10 bg-black/25 flex flex-wrap gap-2 text-[11px]">
                {matchState.scoreboard.map((s, idx) => (
                  <div
                    key={s.id}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 border border-white/10"
                  >
                    <span className="text-amber-300 font-bold">#{idx + 1}</span>
                    <span className="text-white font-semibold">{s.name}</span>
                    <span className="font-mono-num text-emerald-300">{s.kills}/{matchState.targetKills} K</span>
                    <span className="font-mono-num text-zinc-400">{s.deaths} D</span>
                    <span className="text-[9.5px] uppercase text-sky-300">{s.weapon}</span>
                    {s.isDead && <span className="text-[9px] text-red-400 font-bold">REVIVING</span>}
                  </div>
                ))}
              </div>
            )}

            {/* Active Players List */}
            {remotePlayers.length > 0 && !matchState?.scoreboard.length && (
              <div className="px-5 py-2 border-b border-white/10 text-xs text-zinc-300 flex flex-wrap gap-x-4 gap-y-1">
                {remotePlayers.map((rp) => (
                  <span key={rp.id}>
                    <strong className="text-sky-300">{rp.name}</strong> · {rp.placeName} ({rp.vehicle})
                  </span>
                ))}
              </div>
            )}

            {/* Chat Log */}
            <div className="flex-1 overflow-y-auto hud-scroll px-5 py-3 space-y-2 min-h-[160px]">
              {chatMessages.length === 0 && (
                <p className="text-xs text-zinc-500 text-center py-8">
                  Share the room link with friends to walk, drive, and chat across Jalgaon together.
                </p>
              )}
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={msg.isSystem ? 'text-[11px] text-zinc-400 italic' : 'text-xs'}
                >
                  {!msg.isSystem && (
                    <span className="font-semibold text-amber-300 mr-1.5">{msg.playerName}:</span>
                  )}
                  <span className="text-zinc-100">{msg.text}</span>
                  {msg.marathi && (
                    <span className="block text-amber-200/80 font-marathi text-[11px] pl-2">
                      {msg.marathi}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Quick Marathi Phrases */}
            <div className="px-5 py-2 border-t border-white/10 flex items-center gap-1.5 overflow-x-auto">
              {QUICK_MARATHI_CHAT.map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => onSendChat(q.label, q.marathi)}
                  className="px-2.5 py-1 text-[11px] rounded-md bg-white/5 hover:bg-amber-600/25 border border-white/10 text-zinc-200 whitespace-nowrap cursor-pointer"
                >
                  {q.label}
                </button>
              ))}
            </div>

            {/* Chat Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                onSendChat(chatInput.trim());
                setChatInput('');
              }}
              className="px-5 py-3 border-t border-white/10 flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Send message to friends in Jalgaon..."
                className="flex-1 px-3 py-2 text-xs rounded-lg bg-[#0f1318] border border-white/15 text-white focus:outline-none focus:border-amber-500"
              />
              <button
                type="submit"
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
