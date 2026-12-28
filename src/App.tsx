import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bike,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  FileDown,
  Focus,
  Hand,
  Home,
  Map as MapIcon,
  Menu,
  Navigation2,
  RotateCcw,
  ShoppingBag,
  Skull,
  Smartphone,
  Sparkles,
  Store,
  Sun,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import { ArmoryModal } from './components/ArmoryModal';
import { FullMapModal } from './components/FullMapModal';
import { GameController } from './components/GameController';
import { GamePanels } from './components/GamePanels';
import { GtaPhoneModal } from './components/GtaPhoneModal';
import { MiniMap } from './components/MiniMap';
import { PWAInstallButton } from './components/PWAInstallButton';
import { StreetSellerModal } from './components/StreetSellerModal';
import {
  CULTURAL_EVENTS,
  GTA_MISSIONS,
  JALGAON_PLACES,
  RADIO_STATIONS,
  STREET_SELLERS,
  WEAPONS,
} from './data/jalgaonData';
import { downloadJalgaonGuideDocument } from './utils/downloadGuide';
import { JalgaonAudioEngine } from './game/audio';
import { JalgaonWorld } from './game/JalgaonWorld';
import { JalgaonMultiplayerClient } from './game/multiplayer';
import type {
  ActivePanel,
  ChatMessage,
  CulturalEvent,
  CulturalEventId,
  GtaBanner,
  HudSnapshot,
  InventoryEntry,
  JalgaonPlace,
  KillFeedEntry,
  MarketItem,
  NearbyInteraction,
  PvPMatchState,
  RemotePlayer,
  StreetSeller,
  TimeOfDay,
  VehicleType,
  VoiceSubtitle,
  WeaponId,
} from './types/game';

const TIMES: TimeOfDay[] = ['morning', 'afternoon', 'sunset', 'night'];
const MISSIONS_STORAGE_KEY = 'jalgaon_completed_missions';
const WEAPONS_STORAGE_KEY = 'jalgaon_owned_weapons';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<JalgaonWorld | null>(null);
  const audioRef = useRef<JalgaonAudioEngine | null>(null);
  const mpRef = useRef<JalgaonMultiplayerClient | null>(null);

  const urlRoom = new URLSearchParams(window.location.search).get('room') || 'JALGAON-MAIN';

  const [entered, setEntered] = useState(false);
  const [playerName, setPlayerName] = useState('Aarav');
  const [roomCode, setRoomCode] = useState(urlRoom.toUpperCase());

  const [hud, setHud] = useState<HudSnapshot>({
    x: 0,
    z: -205,
    rotY: Math.PI,
    speedKmh: 0,
    vehicle: 'walk',
    nearestPlace: JALGAON_PLACES.find((p) => p.id === 'railway-station') || JALGAON_PLACES[0],
    nearbyInteraction: null,
    distanceToTarget: null,
    targetPlaceName: null,
    targetAngleDeg: null,
    energy: 100,
    health: 100,
    armor: 50,
    vehicleHealth: 100,
    wantedLevel: 0,
    wantedEvading: false,
    radarBlips: [],
    activeMission: null,
    radioStation: 'off',
    cameraPreset: 'third',
    isCrouching: false,
    equippedWeapon: 'fists',
    ammo: 0,
    isScoped: false,
    civilianDefeats: 0,
    chaseTimerSec: 0,
    currentInterior: null,
    currentInteriorTitle: null,
    activeFriendsCount: 0,
  });

  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [gtaBanner, setGtaBanner] = useState<GtaBanner | null>(null);
  const [activeSeller, setActiveSeller] = useState<StreetSeller | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<'third' | 'first'>('third');
  const [handZoomed, setHandZoomed] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('afternoon');
  const [muted, setMuted] = useState(false);
  const [activeEventId, setActiveEventId] = useState<CulturalEventId>('ganesh_chaturthi');
  const [wallet, setWallet] = useState(2500);
  const [inventory, setInventory] = useState<InventoryEntry[]>([]);
  const [discoveredIds, setDiscoveredIds] = useState<Set<string>>(new Set(['railway-station']));
  const [claimedEvents, setClaimedEvents] = useState<Set<string>>(new Set());
  const [ownedWeapons, setOwnedWeapons] = useState<WeaponId[]>(() => {
    try {
      const raw = window.localStorage.getItem(WEAPONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WeaponId[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.includes('fists') ? parsed : ['fists', ...parsed];
        }
      }
    } catch {
      // ignore storage errors
    }
    return ['fists'];
  });
  const [completedMissionIds, setCompletedMissionIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(MISSIONS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as string[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });
  const [dailyEventText, setDailyEventText] = useState<string | null>(null);

  const [subtitle, setSubtitle] = useState<VoiceSubtitle | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [mpConnected, setMpConnected] = useState(false);
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayer[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [matchState, setMatchState] = useState<PvPMatchState | null>(null);
  const [killFeed, setKillFeed] = useState<KillFeedEntry[]>([]);
  const [pvpDeadInfo, setPvpDeadInfo] = useState<{
    killerName: string;
    weapon: WeaponId;
    reviveAt: number;
  } | null>(null);
  const [pvpReviveSec, setPvpReviveSec] = useState(0);
  const [pvpWinner, setPvpWinner] = useState<PvPMatchState | null>(null);
  const [pvpFreeGuns, setPvpFreeGuns] = useState(false);

  const pvpFreeGunsRef = useRef(false);
  const ownedWeaponsRef = useRef<WeaponId[]>(ownedWeapons);
  useEffect(() => {
    pvpFreeGunsRef.current = pvpFreeGuns || Boolean(matchState?.active);
  }, [pvpFreeGuns, matchState?.active]);
  useEffect(() => {
    ownedWeaponsRef.current = ownedWeapons;
  }, [ownedWeapons]);

  const nextMissionId =
    GTA_MISSIONS.find((m) => !completedMissionIds.includes(m.id))?.id ?? null;

  const autoMissionTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => setToast(msg), []);

  const unlockAllGunsFree = useCallback(() => {
    const allIds = WEAPONS.map((w) => w.id);
    setOwnedWeapons(allIds);
    setPvpFreeGuns(true);
    worldRef.current?.unlockAllWeaponsForPvp();
    showToast('All 12 weapons unlocked free with ammo!');
  }, [showToast]);

  useEffect(() => {
    if (!pvpDeadInfo) {
      setPvpReviveSec(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((pvpDeadInfo.reviveAt - Date.now()) / 1000));
      setPvpReviveSec(rem);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => clearInterval(id);
  }, [pvpDeadInfo]);

  useEffect(() => {
    if (killFeed.length === 0) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setKillFeed((prev) => prev.filter((k) => now - k.timestamp < 7500));
    }, 1000);
    return () => clearInterval(id);
  }, [killFeed.length]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MISSIONS_STORAGE_KEY, JSON.stringify(completedMissionIds));
    } catch {
      // ignore storage errors
    }
  }, [completedMissionIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WEAPONS_STORAGE_KEY, JSON.stringify(ownedWeapons));
    } catch {
      // ignore storage errors
    }
  }, [ownedWeapons]);

  useEffect(() => {
    if (!gtaBanner) return;
    const t = window.setTimeout(() => setGtaBanner(null), gtaBanner.tone === 'district' ? 2400 : 3200);
    return () => clearTimeout(t);
  }, [gtaBanner]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!subtitle) return;
    const t = window.setTimeout(() => setSubtitle(null), 5800);
    return () => clearTimeout(t);
  }, [subtitle]);

  useEffect(() => {
    if (!mountRef.current) return;

    const audio = new JalgaonAudioEngine();
    audioRef.current = audio;

    const mp = new JalgaonMultiplayerClient({
      onConnected: (room, _selfId, players, eventId, history, match) => {
        setRoomCode(room);
        setRemotePlayers(players);
        setChatMessages(history);
        worldRef.current?.syncRemotePlayers(players);
        if (CULTURAL_EVENTS.some((e) => e.id === eventId)) {
          setActiveEventId(eventId as CulturalEventId);
          worldRef.current?.setActiveEvent(eventId as CulturalEventId);
        }
        if (match) {
          setMatchState(match);
          if (match.active) {
            setOwnedWeapons(WEAPONS.map((w) => w.id));
            setPvpFreeGuns(true);
            worldRef.current?.unlockAllWeaponsForPvp();
          }
        }
      },
      onPlayerJoined: (player) => {
        setRemotePlayers((prev) => (prev.some((p) => p.id === player.id) ? prev : [...prev, player]));
        worldRef.current?.upsertRemotePlayer(player);
      },
      onPlayerUpdated: (player) => {
        setRemotePlayers((prev) => prev.map((p) => (p.id === player.id ? player : p)));
        worldRef.current?.upsertRemotePlayer(player);
      },
      onPlayerLeft: (id) => {
        setRemotePlayers((prev) => prev.filter((p) => p.id !== id));
        worldRef.current?.removeRemotePlayer(id);
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) => [...prev.slice(-39), msg]);
        if (msg.marathi && !msg.isSystem) {
          setSubtitle({
            id: Date.now(),
            speaker: msg.playerName,
            marathi: msg.marathi,
            english: msg.text,
            source: 'friend',
          });
        }
      },
      onEventChanged: (eventId, by) => {
        if (CULTURAL_EVENTS.some((e) => e.id === eventId)) {
          setActiveEventId(eventId as CulturalEventId);
          worldRef.current?.setActiveEvent(eventId as CulturalEventId);
          const ev = CULTURAL_EVENTS.find((e) => e.id === eventId);
          if (ev) showToast(`${by} switched festival to ${ev.name}`);
        }
      },
      onMatchState: (match) => {
        setMatchState(match);
        if (match.active) {
          setPvpWinner(null);
          setOwnedWeapons(WEAPONS.map((w) => w.id));
          setPvpFreeGuns(true);
          worldRef.current?.unlockAllWeaponsForPvp();
        }
      },
      onMatchWinner: (match) => {
        setMatchState(match);
        setPvpWinner(match);
        setPvpDeadInfo(null);
        setGtaBanner({
          title: `${match.winnerName || 'Winner'} Wins!`,
          subtitle: `Round ${match.roundNumber} · First to ${match.targetKills} kills`,
          tone: 'passed',
        });
      },
      onPvpHit: (data) => {
        if (data.targetId === mp.getPlayerId()) {
          worldRef.current?.applyPvpHealthUpdate(data.hp);
          showToast(`Hit by ${data.shooterName} (${data.weapon.toUpperCase()}) · -${data.damage} HP`);
        }
      },
      onPvpKill: (entry) => {
        setKillFeed((prev) => [...prev.slice(-2), entry]);
        const myId = mp.getPlayerId();
        if (entry.victimId === myId) {
          setPvpDeadInfo({
            killerName: entry.killerName,
            weapon: entry.weapon,
            reviveAt: Date.now() + 4000,
          });
          setGtaBanner({
            title: 'Eliminated',
            subtitle: `${entry.killerName} · ${entry.weapon.toUpperCase()}`,
            tone: 'wasted',
          });
        } else if (entry.killerId === myId) {
          setGtaBanner({
            title: '+1 Kill',
            subtitle: `${entry.victimName} · ${entry.killerKills}/${entry.targetKills}`,
            tone: 'passed',
          });
        }
      },
      onPvpRevive: (playerId) => {
        if (playerId === mp.getPlayerId()) {
          setPvpDeadInfo(null);
          worldRef.current?.reviveForPvp();
          showToast('Revived! Back in the fight');
        }
      },
      onPvpReviveAll: () => {
        setPvpDeadInfo(null);
        setPvpWinner(null);
        worldRef.current?.reviveForPvp();
      },
      onPvpTracer: (d) => {
        if (d.shooterId === mp.getPlayerId()) return;
        worldRef.current?.spawnExternalTracer(
          d.x1,
          d.z1,
          d.x2,
          d.z2,
          d.weapon === 'sniper' ? 0x38bdf8 : 0xfef08a
        );
      },
      onStatusChange: (ok) => setMpConnected(ok),
    });
    mpRef.current = mp;

    const world = new JalgaonWorld(
      mountRef.current,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onVoiceSubtitle: (sub) => setSubtitle(sub),
        onPlaceDiscovered: (place) => {
          setDiscoveredIds((prev) => {
            if (prev.has(place.id)) return prev;
            const next = new Set(prev);
            next.add(place.id);
            setWallet((w) => w + 50);
            showToast(`${place.name} (+₹50)`);
            return next;
          });
        },
        onPlayerMove: (x, z, rotY, speed, vehicle, placeName, weapon) => {
          mp.sendMove(x, z, rotY, speed, vehicle, placeName, weapon);
        },
        onPvpShot: (targetId, weapon, hitX, hitZ) => {
          mp.sendShoot(targetId, weapon, hitX, hitZ);
        },
        onWeaponChange: (weapon) => {
          mp.sendWeapon(weapon);
        },
        onInteractRequest: (interaction: NearbyInteraction) => {
          if (interaction.type === 'street_seller' && interaction.sellerId) {
            const seller = STREET_SELLERS.find((s) => s.id === interaction.sellerId);
            if (seller) {
              setActiveSeller(seller);
              setSubtitle({
                id: Date.now(),
                speaker: seller.sellerName,
                marathi: seller.callMarathi,
                english: seller.callEnglish,
                source: 'vendor',
              });
              void audioRef.current?.speakMarathi(seller.callMarathi, { priority: true, voice: 'Kore' });
              return;
            }
          }
          if (interaction.type === 'gun_shop') setActivePanel('armory');
          else if (interaction.type === 'vehicle_station') setActivePanel('station');
          else if (interaction.type === 'vendor' || interaction.type === 'shop_stall') setActivePanel('market');
          else if (interaction.type === 'event') setActivePanel('events');
          else if (interaction.placeId) {
            const place = JALGAON_PLACES.find((p) => p.id === interaction.placeId);
            if (place) worldRef.current?.emitVoiceForPlace(place);
          }
        },
        onCashChange: (delta, reason) => {
          setWallet((w) => Math.max(0, w + delta));
          showToast(reason);
        },
        onBanner: (banner) => {
          setGtaBanner(banner);
        },
        onMissionPassed: (missionId) => {
          setCompletedMissionIds((prev) => {
            const nextList = prev.includes(missionId) ? prev : [...prev, missionId];
            const upcoming = GTA_MISSIONS.find((m) => !nextList.includes(m.id));
            if (upcoming) {
              if (autoMissionTimerRef.current) {
                window.clearTimeout(autoMissionTimerRef.current);
              }
              autoMissionTimerRef.current = window.setTimeout(() => {
                worldRef.current?.startMission(upcoming.id);
                showToast(`Next Mission: ${upcoming.title}`);
              }, 3500);
            }
            return nextList;
          });
        },
        onDailyEvent: (text) => {
          setDailyEventText(text);
        },
      },
      audio
    );
    worldRef.current = world;

    const handleGlobalKey = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'm') setActivePanel((p) => (p === 'map' ? null : 'map'));
      if (k === 'b') setActivePanel((p) => (p === 'inventory' ? null : 'inventory'));
      if (k === 'p') setPhoneOpen((o) => !o);
      if (k === 'v') {
        const preset = worldRef.current?.cycleCameraPreset();
        if (preset) {
          setCameraMode(preset === 'first' ? 'first' : 'third');
          showToast(preset === 'first' ? '360° Hand View' : preset === 'far' ? 'Wide Chase View' : '3rd-Person Close');
        }
      }
      if (k === 'r') {
        worldRef.current?.resetFirstPersonLook();
        showToast('View recentered');
      }
      if (k === 'escape') {
        setActivePanel(null);
        setActiveSeller(null);
        setMenuOpen(false);
        setPhoneOpen(false);
      }
      const hotkeys: Record<string, WeaponId> = {
        '1': 'pistol',
        '2': 'deagle',
        '3': 'uzi',
        '4': 'smg',
        '5': 'shotgun',
        '6': 'ak47',
        '7': 'm4a1',
        '8': 'scar',
        '9': 'sniper',
        '0': 'lmg',
      };
      const hkWeapon = hotkeys[k];
      if (hkWeapon) {
        const spec = WEAPONS.find((w) => w.id === hkWeapon);
        if (spec) {
          if (pvpFreeGunsRef.current) {
            worldRef.current?.grantWeapon(hkWeapon, spec.ammoPerBuy);
            showToast(`Equipped ${spec.name}`);
          } else if (ownedWeaponsRef.current.includes(hkWeapon)) {
            worldRef.current?.setWeapon(hkWeapon);
            showToast(`Equipped ${spec.name}`);
          } else {
            showToast(`Unlock ${spec.name} in Armory or start PvP`);
          }
        }
      }
    };
    window.addEventListener('keydown', handleGlobalKey);

    return () => {
      if (autoMissionTimerRef.current) {
        window.clearTimeout(autoMissionTimerRef.current);
      }
      window.removeEventListener('keydown', handleGlobalKey);
      world.dispose();
      mp.dispose();
      audio.dispose();
    };
  }, [showToast]);

  const handleEnterCity = () => {
    audioRef.current?.unlock();
    audioRef.current?.playTempleBell();
    setEntered(true);
    mpRef.current?.connect(playerName, roomCode);
    const welcomeMarathi = 'नमस्कार! सोन्याचं शहर जळगावमध्ये तुमचं स्वागत आहे!';
    setSubtitle({
      id: Date.now(),
      speaker: 'Jalgaon Live',
      marathi: welcomeMarathi,
      english: 'Namaskar! Welcome to Jalgaon — drag anywhere for 360° look!',
      source: 'station',
    });
    void audioRef.current?.speakMarathi(welcomeMarathi, { priority: true, voice: 'Puck' });
  };

  const handleToggleCamera = () => {
    const next = worldRef.current?.toggleCameraMode();
    if (next) {
      setCameraMode(next);
      showToast(next === 'first' ? '360° Hand View (drag to look · R to reset)' : '3rd-Person Man View');
    }
  };

  const handleResetView = () => {
    worldRef.current?.resetFirstPersonLook();
    showToast('View recentered');
  };

  const handleToggleHandZoom = () => {
    const z = worldRef.current?.toggleHandZoom();
    if (typeof z === 'boolean') {
      setHandZoomed(z);
      showToast(z ? 'Close-up zoom (1.5×)' : 'Wide hand view (1×)');
    }
  };

  const handleBuyAndEat = (item: MarketItem) => {
    if (wallet < item.price) return;
    setWallet((w) => w - item.price);
    worldRef.current?.boostEnergy(item.energyBoost || 30);
    worldRef.current?.triggerHandGesture('buy');
    audioRef.current?.playPurchaseChime();
    showToast(`Enjoyed ${item.name} (+${item.energyBoost || 30} energy)`);
    setSubtitle({
      id: Date.now(),
      speaker: `${item.placeName} Seller`,
      marathi: item.vendorCallMarathi,
      english: item.vendorCallEnglish,
      source: 'vendor',
    });
    void audioRef.current?.speakMarathi(item.vendorCallMarathi, { priority: true, voice: 'Kore' });
  };

  const handleSelectPlace = (place: JalgaonPlace, mode: 'teleport' | 'waypoint') => {
    if (mode === 'teleport') {
      worldRef.current?.teleportToPlace(place);
      showToast(`Arrived at ${place.name}`);
    } else {
      worldRef.current?.setWaypoint(place);
      showToast(`GPS pin set to ${place.name}`);
    }
  };

  const handleBuyItem = (item: MarketItem) => {
    if (wallet < item.price) return;
    setWallet((w) => w - item.price);
    setInventory((prev) => {
      const idx = prev.findIndex((e) => e.item.id === item.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [...prev, { item, quantity: 1 }];
    });
    audioRef.current?.playPurchaseChime();
    setSubtitle({
      id: Date.now(),
      speaker: `${item.placeName} Vendor`,
      marathi: item.vendorCallMarathi,
      english: item.vendorCallEnglish,
      source: 'vendor',
    });
    void audioRef.current?.speakMarathi(item.vendorCallMarathi, { priority: true, voice: 'Kore' });
  };

  const handleUseFood = (item: MarketItem) => {
    worldRef.current?.boostEnergy(item.energyBoost || 25);
    setInventory((prev) =>
      prev
        .map((e) => (e.item.id === item.id ? { ...e, quantity: e.quantity - 1 } : e))
        .filter((e) => e.quantity > 0)
    );
    audioRef.current?.playPurchaseChime();
  };

  const handleSelectEvent = (ev: CulturalEvent, travel: boolean) => {
    setActiveEventId(ev.id);
    worldRef.current?.setActiveEvent(ev.id);
    mpRef.current?.sendEventChange(ev.id);
    audioRef.current?.playTempleBell();
    if (travel) {
      const place = JALGAON_PLACES.find((p) => p.id === ev.locationId);
      if (place) worldRef.current?.teleportToPlace(place);
    }
    setSubtitle({
      id: Date.now(),
      speaker: ev.name,
      marathi: ev.announcementMarathi,
      english: ev.announcementEnglish,
      source: 'event',
    });
    void audioRef.current?.speakMarathi(ev.announcementMarathi, { priority: true, voice: 'Charon' });
  };

  const handleClaimEventReward = (ev: CulturalEvent) => {
    if (claimedEvents.has(ev.id)) return;
    setClaimedEvents((prev) => new Set(prev).add(ev.id));
    setWallet((w) => w + ev.rewardRupees);
    audioRef.current?.playPurchaseChime();
    showToast(`Received ${ev.specialItem} (+₹${ev.rewardRupees})`);
  };

  const handleCycleTime = () => {
    const next = TIMES[(TIMES.indexOf(timeOfDay) + 1) % TIMES.length];
    setTimeOfDay(next);
    worldRef.current?.setTimeOfDay(next);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioRef.current?.setMuted(next);
  };

  const handleSelectVehicle = (v: VehicleType) => {
    worldRef.current?.setVehicle(v);
    audioRef.current?.unlock();
    if (v !== 'walk') audioRef.current?.playHorn(v);
  };

  const handleCopyInvite = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    showToast(`Invite copied · ${roomCode}`);
  };

  const handleBuyWeapon = (id: WeaponId) => {
    const spec = WEAPONS.find((w) => w.id === id);
    if (!spec) return;
    if (pvpFreeGuns || matchState?.active) {
      setOwnedWeapons((prev) => (prev.includes(id) ? prev : [...prev, id]));
      worldRef.current?.grantWeapon(id, spec.ammoPerBuy);
      showToast(`Equipped ${spec.name} (PvP Free)`);
      return;
    }
    if (ownedWeapons.includes(id)) {
      worldRef.current?.setWeapon(id);
      showToast(`Equipped ${spec.name}`);
      return;
    }
    if (wallet < spec.price) {
      showToast('Not enough cash');
      return;
    }
    setWallet((w) => w - spec.price);
    setOwnedWeapons((prev) => (prev.includes(id) ? prev : [...prev, id]));
    worldRef.current?.grantWeapon(id, spec.ammoPerBuy);
    audioRef.current?.playPurchaseChime();
    showToast(`Bought & equipped ${spec.name}${spec.ammoPerBuy > 0 ? ` (+${spec.ammoPerBuy} ammo)` : ''}`);
  };

  const handleEquipWeapon = (id: WeaponId) => {
    const spec = WEAPONS.find((w) => w.id === id);
    if (!spec) return;
    if (pvpFreeGuns || matchState?.active) {
      worldRef.current?.grantWeapon(id, spec.ammoPerBuy);
      showToast(`Equipped ${spec.name}`);
      return;
    }
    if (!ownedWeapons.includes(id)) return;
    worldRef.current?.setWeapon(id);
    showToast(`Equipped ${spec.name}`);
  };

  const handleStartPvpMatch = (targetKills: 5 | 10) => {
    mpRef.current?.sendStartMatch(targetKills);
    setOwnedWeapons(WEAPONS.map((w) => w.id));
    setPvpFreeGuns(true);
    setPvpWinner(null);
    setPvpDeadInfo(null);
    worldRef.current?.unlockAllWeaponsForPvp();
    worldRef.current?.reviveForPvp();
    showToast(`Started ${targetKills}-Kill Round! All guns unlocked`);
  };

  const handleManualRevive = () => {
    mpRef.current?.sendRevive();
    worldRef.current?.reviveForPvp();
    setPvpDeadInfo(null);
    showToast('Revived!');
  };

  const handleBuyArmor = () => {
    if (wallet < 200) {
      showToast('Need ₹200 for Kevlar Armor');
      return;
    }
    setWallet((w) => w - 200);
    worldRef.current?.addArmor(100);
    audioRef.current?.playPurchaseChime();
    showToast('Kevlar Armor filled (+100)');
  };

  const handleBuyAmmo = () => {
    if (wallet < 120) {
      showToast('Need ₹120 for Ammo Pack');
      return;
    }
    setWallet((w) => w - 120);
    worldRef.current?.addAmmo(60);
    audioRef.current?.playPurchaseChime();
    showToast('Ammo Pack added (+60 rounds)');
  };

  const formatCountdown = (sec: number) => {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#12151a]">
      {/* Unobstructed Full-Viewport 3D Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle Center Aim Dot in 360° Hand View */}
      {entered && cameraMode === 'first' && !hud.isScoped && !activePanel && (
        <div className="fixed inset-0 z-10 pointer-events-none flex items-center justify-center">
          <div className="relative flex items-center justify-center opacity-75">
            <Crosshair className="w-5 h-5 text-amber-200/60" />
            <div className="absolute w-1.5 h-1.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
          </div>
        </div>
      )}

      {/* Tactical Gun Scope / ADS Reticle Overlay (Zero backdrop-blur over WebGL) */}
      {entered && hud.isScoped && !activePanel && !phoneOpen && (
        <div className="fixed inset-0 z-15 pointer-events-none flex items-center justify-center select-none">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at center, rgba(0,0,0,0) 27%, rgba(3,7,18,0.88) 46%, rgba(0,0,0,0.97) 75%)',
            }}
          />
          <svg
            viewBox="0 0 360 360"
            className="relative w-[min(78vmin,420px)] h-[min(78vmin,420px)]"
            aria-hidden="true"
          >
            <circle cx="180" cy="180" r="158" fill="none" stroke="rgba(56,189,248,0.65)" strokeWidth="2.5" />
            <circle cx="180" cy="180" r="148" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
            {/* Precision crosshair axes */}
            <line x1="22" y1="180" x2="152" y2="180" stroke="rgba(226,232,240,0.92)" strokeWidth="1.5" />
            <line x1="208" y1="180" x2="338" y2="180" stroke="rgba(226,232,240,0.92)" strokeWidth="1.5" />
            <line x1="180" y1="22" x2="180" y2="152" stroke="rgba(226,232,240,0.92)" strokeWidth="1.5" />
            <line x1="180" y1="208" x2="180" y2="338" stroke="rgba(226,232,240,0.92)" strokeWidth="1.5" />
            {/* Stadia range tick marks */}
            {[110, 130, 230, 250].map((t) => (
              <line key={`hx-${t}`} x1={t} y1="175" x2={t} y2="185" stroke="rgba(56,189,248,0.85)" strokeWidth="1.3" />
            ))}
            {[110, 130, 230, 250].map((t) => (
              <line key={`vy-${t}`} x1="175" y1={t} x2="185" y2={t} stroke="rgba(56,189,248,0.85)" strokeWidth="1.3" />
            ))}
            <circle cx="180" cy="180" r="18" fill="none" stroke="rgba(56,189,248,0.55)" strokeWidth="1" />
            <circle cx="180" cy="180" r="3" fill="#ef4444" />
          </svg>
          <div className="fixed bottom-28 left-1/2 -translate-x-1/2 flex items-center gap-3 px-3.5 py-1.5 rounded-xl bg-black/80 border border-sky-400/50 text-[11px] font-mono-num text-sky-200 pointer-events-auto">
            <span className="font-bold text-white uppercase">{WEAPONS.find((w) => w.id === hud.equippedWeapon)?.name || hud.equippedWeapon}</span>
            <span>{WEAPONS.find((w) => w.id === hud.equippedWeapon)?.scopeZoomLabel || '2.0×'}</span>
            <span className="text-amber-300">{hud.ammo} RDS</span>
            <button
              type="button"
              onClick={() => worldRef.current?.setScoped(false)}
              className="px-2 py-0.5 rounded bg-sky-500/25 border border-sky-400/50 text-white hover:bg-sky-500/40 cursor-pointer text-[10px]"
            >
              Exit Scope
            </button>
          </div>
        </div>
      )}

      {/* TOP-LEFT: Tactile 3D+++ Beveled Instrument Bar */}
      {entered && (
        <div className="fixed top-4 left-4 z-20 flex flex-col gap-2">
          <div
            className="flex items-center gap-2 rounded-2xl px-2.5 py-2"
            style={{
              background: 'linear-gradient(180deg, #252f3e 0%, #141a24 58%, #0c1016 100%)',
              border: '1.5px solid rgba(255, 255, 255, 0.22)',
              boxShadow:
                '0 4px 0 rgba(7, 10, 15, 0.92), 0 12px 24px rgba(0, 0, 0, 0.58), inset 0 1px 1px rgba(255, 255, 255, 0.28)',
            }}
          >
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="p-1.5 rounded-xl text-zinc-200 hover:text-white cursor-pointer transition-transform active:translate-y-[1px]"
              style={{
                background: 'linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.03) 100%)',
                border: '1px solid rgba(255,255,255,0.16)',
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.2)',
              }}
              aria-label="Open menu"
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>

            <div className="min-w-0 pr-2.5 border-r border-white/12">
              <div className="text-xs font-semibold text-white leading-tight truncate max-w-[165px]">
                {hud.nearestPlace.name}
              </div>
              <div className="text-[10px] text-amber-300 font-mono-num leading-tight mt-0.5">
                ₹{wallet.toLocaleString('en-IN')} · {remotePlayers.length + 1} online
                {hud.distanceToTarget !== null ? ` · ${hud.distanceToTarget}m` : ''}
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleCamera}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap cursor-pointer text-white transition-transform active:translate-y-[1px]"
              style={
                cameraMode === 'first'
                  ? {
                      background: 'linear-gradient(180deg, #f59e0b 0%, #c2410c 100%)',
                      border: '1px solid rgba(254, 243, 199, 0.72)',
                      boxShadow: '0 2px 0 #7c2d12, inset 0 1px 1px rgba(255,255,255,0.45)',
                    }
                  : {
                      background: 'linear-gradient(180deg, #334155 0%, #1e293b 100%)',
                      border: '1px solid rgba(203, 213, 225, 0.28)',
                      boxShadow: '0 2px 0 #0f172a, inset 0 1px 1px rgba(255,255,255,0.22)',
                    }
              }
              title="Toggle 360° Hand View (V)"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{cameraMode === 'first' ? 'Hand 360°' : '3rd View'}</span>
            </button>

            {cameraMode === 'first' && (
              <button
                type="button"
                onClick={handleResetView}
                className="p-1.5 rounded-xl text-amber-200 hover:text-white cursor-pointer transition-transform active:translate-y-[1px]"
                style={{
                  background: 'linear-gradient(180deg, #334155 0%, #1e293b 100%)',
                  border: '1px solid rgba(251, 191, 36, 0.35)',
                  boxShadow: '0 2px 0 #0f172a, inset 0 1px 1px rgba(255,255,255,0.2)',
                }}
                title="Reset look angle (R)"
                aria-label="Reset camera view"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Enhanced 3D+++ Hand-View Control Bar (only in 360° Hand View) */}
          {cameraMode === 'first' && !activePanel && !activeSeller && !menuOpen && (
            <div
              className="flex items-center gap-1.5 rounded-2xl px-2 py-1.5 w-fit"
              style={{
                background: 'linear-gradient(180deg, #1f2837 0%, #11161f 100%)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                boxShadow:
                  '0 3px 0 rgba(7, 10, 15, 0.9), 0 10px 18px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255,255,255,0.2)',
              }}
            >
              <HandCtrlBtn
                icon={ChevronLeft}
                label="Left"
                title="Look left"
                onClick={() => worldRef.current?.nudgeFirstPersonLook(0.45)}
              />
              <HandCtrlBtn
                icon={ChevronRight}
                label="Right"
                title="Look right"
                onClick={() => worldRef.current?.nudgeFirstPersonLook(-0.45)}
              />
              <HandCtrlBtn
                icon={ZoomIn}
                label={handZoomed ? '1.5×' : '1×'}
                title="Toggle close-up zoom"
                active={handZoomed}
                onClick={handleToggleHandZoom}
              />
              <HandCtrlBtn
                icon={Hand}
                label="Wave"
                title="Wave / reach hand"
                onClick={() => {
                  worldRef.current?.triggerHandGesture('wave');
                  showToast('Waved hello!');
                }}
              />
              {hud.equippedWeapon !== 'fists' && hud.equippedWeapon !== 'baton' && (
                <HandCtrlBtn
                  icon={Focus}
                  label={hud.isScoped ? 'Unscope' : 'Scope'}
                  title="Toggle Gun Scope (Z / Right-Click)"
                  active={hud.isScoped}
                  onClick={() => worldRef.current?.toggleScope()}
                />
              )}
            </div>
          )}

          {/* 3D+++ Collapsible Menu Drawer */}
          {menuOpen && (
            <div
              className="w-56 rounded-2xl p-1.5 flex flex-col gap-0.5"
              style={{
                background: 'linear-gradient(180deg, #1f2735 0%, #11161f 100%)',
                border: '1.5px solid rgba(255, 255, 255, 0.2)',
                boxShadow:
                  '0 5px 0 rgba(7, 10, 15, 0.94), 0 16px 32px rgba(0, 0, 0, 0.66), inset 0 1px 1px rgba(255, 255, 255, 0.24)',
              }}
            >
              <MenuItem icon={Smartphone} label="GTA Phone (P)" onClick={() => { setPhoneOpen(true); setMenuOpen(false); }} />
              <MenuItem
                icon={Home}
                label="Enter My Mansion (Wagh Nagar)"
                onClick={() => {
                  worldRef.current?.enterBuilding('wagh-nagar-mansion');
                  setMenuOpen(false);
                }}
              />
              <MenuItem icon={Crosshair} label="Armory (Gun Shop)" onClick={() => { setActivePanel('armory'); setMenuOpen(false); }} />
              <MenuItem icon={MapIcon} label={`Full Map (${JALGAON_PLACES.length} Places)`} onClick={() => { setActivePanel('map'); setMenuOpen(false); }} />
              <MenuItem icon={Store} label="Market & Street Food" onClick={() => { setActivePanel('market'); setMenuOpen(false); }} />
              <MenuItem icon={Bike} label="Vehicle Garage" onClick={() => { setActivePanel('station'); setMenuOpen(false); }} />
              <MenuItem icon={Sparkles} label="Cultural Events" onClick={() => { setActivePanel('events'); setMenuOpen(false); }} />
              <MenuItem icon={Users} label={`Friends (${remotePlayers.length + 1})`} onClick={() => { setActivePanel('friends'); setMenuOpen(false); }} />
              <MenuItem icon={ShoppingBag} label={`Bag (${inventory.reduce((s, i) => s + i.quantity, 0)})`} onClick={() => { setActivePanel('inventory'); setMenuOpen(false); }} />
              <div className="my-1 border-t border-white/10" />
              <MenuItem icon={Sun} label={`Time: ${timeOfDay[0].toUpperCase() + timeOfDay.slice(1)}`} onClick={handleCycleTime} />
              <MenuItem icon={muted ? VolumeX : Volume2} label={muted ? 'Audio: Muted' : 'Audio: On'} onClick={handleToggleMute} />
              <div className="my-1 border-t border-white/10" />
              <MenuItem
                icon={FileDown}
                label="Download Guide (PDF/Doc)"
                onClick={() => {
                  downloadJalgaonGuideDocument();
                  showToast('Downloaded Jalgaon-Live-Guide.html');
                  setMenuOpen(false);
                }}
              />
              <PWAInstallButton variant="menu" onInstalledToast={showToast} />
              <div className="mt-1 pt-1.5 border-t border-white/10 px-3 pb-1 text-[10px] text-zinc-400 text-center">
                © 2026 Created by Om Shivrame
              </div>
            </div>
          )}

          {/* Active Interior Status & Quick Exit */}
          {hud.currentInterior && !menuOpen && (
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl w-fit text-[11px] font-semibold text-white"
              style={{
                background: 'linear-gradient(180deg, #1f2937 0%, #111827 100%)',
                border: '1px solid rgba(251, 191, 36, 0.55)',
                boxShadow: '0 3px 0 rgba(7, 10, 15, 0.9), 0 8px 16px rgba(0, 0, 0, 0.5)',
              }}
            >
              <span className="text-amber-300 truncate max-w-[165px]">
                Inside: {hud.currentInteriorTitle || hud.currentInterior}
              </span>
              <button
                type="button"
                onClick={() => worldRef.current?.exitBuilding()}
                className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 hover:bg-amber-500/35 cursor-pointer text-[10px]"
              >
                Exit
              </button>
            </div>
          )}

          {/* Daily City Life Event Ticker */}
          {dailyEventText && !menuOpen && !activePanel && (
            <div
              className="px-2.5 py-1 rounded-xl w-fit max-w-[260px] text-[10px] text-sky-200 leading-tight pointer-events-none select-none"
              style={{
                backgroundColor: 'rgba(12, 18, 28, 0.84)',
                border: '1px solid rgba(56, 189, 248, 0.35)',
              }}
            >
              <span className="font-bold text-sky-300 uppercase tracking-wide mr-1">City Live:</span>
              <span className="truncate">{dailyEventText}</span>
            </div>
          )}

          {/* Squad / KO Counter Badges */}
          {(hud.activeFriendsCount > 0 || hud.civilianDefeats > 0) && !menuOpen && (
            <div className="flex items-center gap-1.5 pointer-events-none select-none">
              {hud.activeFriendsCount > 0 && (
                <div
                  className="px-2 py-0.5 rounded-lg text-[10px] font-semibold text-teal-200"
                  style={{
                    backgroundColor: 'rgba(13, 44, 48, 0.88)',
                    border: '1px solid rgba(45, 212, 191, 0.5)',
                  }}
                >
                  Squad: {hud.activeFriendsCount}
                </div>
              )}
              {hud.civilianDefeats > 0 && (
                <div
                  className="px-2 py-0.5 rounded-lg text-[10px] font-mono-num font-semibold text-orange-200"
                  style={{
                    backgroundColor: 'rgba(67, 20, 7, 0.86)',
                    border: '1px solid rgba(251, 146, 60, 0.5)',
                  }}
                >
                  KO {hud.civilianDefeats % 3}/3{hud.chaseTimerSec > 0 ? ' · MANHUNT' : ''}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TOP-RIGHT: Compact Interactive Minimap, 5-Star Wanted Level & Corner Credit */}
      {entered && (
        <>
          <MiniMap
            playerX={hud.x}
            playerZ={hud.z}
            playerRotY={hud.rotY}
            remotePlayers={remotePlayers}
            radarBlips={hud.radarBlips}
            activeEventId={activeEventId}
            discoveredCount={discoveredIds.size}
            onOpenFullMap={() => setActivePanel('map')}
          />

          <div className="fixed top-[176px] right-4 z-10 flex flex-col items-end gap-1 pointer-events-none select-none">
            {hud.wantedLevel > 0 && (
              <div
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-sm font-bold tracking-wider"
                style={{
                  backgroundColor: hud.wantedEvading ? 'rgba(30, 58, 138, 0.85)' : 'rgba(127, 29, 29, 0.88)',
                  border: hud.wantedEvading ? '1px solid rgba(147, 197, 253, 0.7)' : '1px solid rgba(252, 165, 165, 0.75)',
                }}
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <span key={star} className={star <= hud.wantedLevel ? 'text-amber-300' : 'text-zinc-700'}>
                    ★
                  </span>
                ))}
                {hud.chaseTimerSec > 0 && (
                  <span className="text-[10px] font-mono-num text-white bg-black/40 px-1.5 py-0.5 rounded ml-1">
                    {formatCountdown(hud.chaseTimerSec)}
                  </span>
                )}
                {hud.wantedEvading && (
                  <span className="text-[9px] uppercase text-sky-200 ml-1">Evading</span>
                )}
              </div>
            )}

            <div
              className="px-2 py-0.5 rounded-lg text-[9.5px] font-medium text-zinc-200/90 tracking-wide"
              style={{
                backgroundColor: 'rgba(14, 17, 23, 0.72)',
                border: '1px solid rgba(255, 255, 255, 0.14)',
              }}
            >
              © Created by <span className="text-amber-300 font-semibold">Om Shivrame</span>
            </div>

            {hud.radioStation !== 'off' && (
              <div
                className="px-2 py-0.5 rounded-lg text-[9.5px] font-semibold text-emerald-300"
                style={{ backgroundColor: 'rgba(10, 14, 20, 0.78)', border: '1px solid rgba(52,211,153,0.35)' }}
              >
                ♫ {RADIO_STATIONS.find((s) => s.id === hud.radioStation)?.name}
              </div>
            )}

            {killFeed.length > 0 && (
              <div className="flex flex-col items-end gap-1 mt-1">
                {killFeed.slice(-3).map((k) => (
                  <div
                    key={k.id}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold text-white"
                    style={{
                      backgroundColor: 'rgba(15, 23, 42, 0.88)',
                      border: '1px solid rgba(251, 146, 60, 0.55)',
                    }}
                  >
                    <span className="text-amber-300">{k.killerName}</span>
                    <span className="text-[9px] uppercase px-1 rounded bg-red-500/30 text-red-200">
                      {k.weapon}
                    </span>
                    <span className="text-zinc-200">{k.victimName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* TOP-CENTER: Live Multiplayer PvP Scoreboard Strip */}
      {entered && !activePanel && !phoneOpen && (matchState?.active || remotePlayers.length > 0) && (
        <div
          className="fixed left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 px-3 py-1.5 rounded-2xl text-[10.5px] max-w-[92vw]"
          style={{
            top: hud.targetPlaceName ? 128 : subtitle ? 76 : 14,
            backgroundColor: 'rgba(11, 15, 23, 0.9)',
            border: matchState?.active
              ? '1.5px solid rgba(248, 113, 113, 0.7)'
              : '1px solid rgba(255, 255, 255, 0.18)',
          }}
        >
          {matchState?.active ? (
            <>
              <span className="font-bold text-red-300 uppercase tracking-wide shrink-0">
                R{matchState.roundNumber} · {matchState.targetKills}K
              </span>
              <div className="flex items-center gap-2 overflow-x-auto">
                {matchState.scoreboard.slice(0, 3).map((s, idx) => (
                  <span
                    key={s.id}
                    className={`font-mono-num shrink-0 ${
                      idx === 0 ? 'text-amber-300 font-bold' : 'text-zinc-200'
                    }`}
                  >
                    {s.name}: {s.kills}/{matchState.targetKills}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('armory')}
                className="px-2 py-0.5 rounded-lg bg-amber-500/25 border border-amber-400/55 text-amber-200 hover:bg-amber-500/40 cursor-pointer shrink-0 font-semibold"
              >
                Guns
              </button>
            </>
          ) : (
            <>
              <span className="text-zinc-200 font-semibold shrink-0">
                PvP ({remotePlayers.length + 1})
              </span>
              <button
                type="button"
                onClick={() => handleStartPvpMatch(5)}
                className="px-2 py-0.5 rounded-lg bg-red-500/25 border border-red-400/55 text-red-200 hover:bg-red-500/40 cursor-pointer font-semibold shrink-0"
              >
                5-Kill Round
              </button>
              <button
                type="button"
                onClick={() => handleStartPvpMatch(10)}
                className="px-2 py-0.5 rounded-lg bg-orange-500/25 border border-orange-400/55 text-orange-200 hover:bg-orange-500/40 cursor-pointer font-semibold shrink-0"
              >
                10-Kill Round
              </button>
              <button
                type="button"
                onClick={() => setActivePanel('armory')}
                className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/45 text-amber-200 hover:bg-amber-500/35 cursor-pointer font-semibold shrink-0"
              >
                12 Guns
              </button>
            </>
          )}
        </div>
      )}

      {/* CINEMATIC GTA 5 BANNER (Mission Passed / Wasted / Busted / District Name) */}
      {entered && gtaBanner && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-30 pointer-events-none select-none text-center px-6 py-2.5 rounded-2xl"
          style={{
            background:
              gtaBanner.tone === 'wasted' || gtaBanner.tone === 'busted'
                ? 'rgba(127, 29, 29, 0.92)'
                : gtaBanner.tone === 'passed'
                ? 'rgba(20, 83, 45, 0.92)'
                : gtaBanner.tone === 'wanted'
                ? 'rgba(30, 58, 138, 0.92)'
                : 'rgba(14, 17, 23, 0.85)',
            border:
              gtaBanner.tone === 'passed'
                ? '1.5px solid rgba(134,239,172,0.75)'
                : gtaBanner.tone === 'wasted' || gtaBanner.tone === 'busted'
                ? '1.5px solid rgba(252,165,165,0.85)'
                : '1.5px solid rgba(251,191,36,0.65)',
          }}
        >
          <div className="font-display text-lg sm:text-xl font-bold tracking-wide text-white uppercase">
            {gtaBanner.title}
          </div>
          <div className="text-[11px] font-medium text-amber-200 mt-0.5">{gtaBanner.subtitle}</div>
        </div>
      )}

      {/* TOP-CENTER: Quiet 3D+++ Marathi Voice Subtitle Strip */}
      {entered && subtitle && !activePanel && (
        <div
          className="fixed top-4 left-1/2 -translate-x-1/2 z-10 hidden md:block max-w-md px-4 py-2 rounded-2xl text-center pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, #242e3d 0%, #11161f 100%)',
            border: '1.5px solid rgba(255, 255, 255, 0.2)',
            boxShadow:
              '0 4px 0 rgba(7, 10, 15, 0.9), 0 12px 24px rgba(0, 0, 0, 0.56), inset 0 1px 1px rgba(255, 255, 255, 0.22)',
          }}
        >
          <div className="text-xs font-marathi text-amber-200 leading-snug">
            {subtitle.marathi}
          </div>
          <div className="text-[11px] text-zinc-300 mt-0.5 truncate">
            {subtitle.speaker}: {subtitle.english}
          </div>
        </div>
      )}

      {/* LIVE 3D+++ NAVIGATION ARROW when Travel Now / Guide Arrows is active */}
      {entered &&
        hud.targetPlaceName &&
        hud.distanceToTarget !== null &&
        hud.targetAngleDeg !== null &&
        !activePanel && (
          <div
            className="fixed left-1/2 -translate-x-1/2 z-20 flex items-center gap-2.5 px-3.5 py-2 rounded-2xl select-none"
            style={{
              top: subtitle ? 76 : 18,
              background: 'linear-gradient(180deg, #273244 0%, #11161f 100%)',
              border: '1.5px solid rgba(251, 191, 36, 0.65)',
              boxShadow:
                '0 4px 0 rgba(7,10,15,0.92), 0 12px 24px rgba(0,0,0,0.6), inset 0 1px 1px rgba(255,255,255,0.28)',
            }}
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
              style={{
                background: 'linear-gradient(180deg, #fbbf24 0%, #ea580c 100%)',
                border: '1px solid rgba(254,243,199,0.75)',
                boxShadow: '0 2px 0 #7c2d12',
              }}
            >
              <Navigation2
                className="w-4 h-4 text-white"
                style={{
                  transform: `rotate(${hud.targetAngleDeg}deg)`,
                  transition: 'transform 110ms linear',
                }}
              />
            </div>
            <div className="min-w-0 leading-tight">
              <div className="text-[11px] font-bold text-white truncate max-w-[160px]">
                {hud.targetPlaceName}
              </div>
              <div className="text-[10px] font-mono-num text-amber-300">
                {hud.distanceToTarget}m away · Follow arrows
              </div>
            </div>
            <button
              type="button"
              onClick={() => worldRef.current?.setWaypoint(null)}
              className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Clear navigation arrows"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

      {/* Quiet Toast Notification */}
      {toast && (
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-xl text-xs font-semibold text-amber-100 pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, #293345 0%, #121720 100%)',
            border: '1px solid rgba(251, 191, 36, 0.52)',
            boxShadow: '0 3px 0 rgba(7, 10, 15, 0.9), 0 10px 20px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255,255,255,0.2)',
          }}
        >
          {toast}
        </div>
      )}

      {/* 3D+++ Floating Contextual Interaction Button */}
      {entered && hud.nearbyInteraction && !activePanel && (
        <button
          type="button"
          onClick={() => worldRef.current?.triggerInteract()}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-2xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-transform active:translate-y-[2px]"
          style={
            hud.nearbyInteraction.type === 'road_vehicle'
              ? {
                  background: 'linear-gradient(180deg, #4ade80 0%, #16a34a 55%, #14532d 100%)',
                  border: '1.5px solid rgba(187, 247, 208, 0.78)',
                  boxShadow:
                    '0 4px 0 #14532d, 0 12px 24px rgba(0,0,0,0.6), inset 0 2px 3px rgba(255,255,255,0.42)',
                }
              : {
                  background: 'linear-gradient(180deg, #fbbf24 0%, #ea580c 55%, #9a3412 100%)',
                  border: '1.5px solid rgba(254, 243, 199, 0.82)',
                  boxShadow:
                    '0 4px 0 #7c2d12, 0 12px 24px rgba(0,0,0,0.6), inset 0 2px 3px rgba(255,255,255,0.46)',
                }
          }
        >
          {hud.nearbyInteraction.actionLabel} · {hud.nearbyInteraction.title}
        </button>
      )}

      {/* Clean Left Joystick & Right 3D+++ Action Pad */}
      {entered && !activePanel && !phoneOpen && (
        <GameController
          vehicle={hud.vehicle}
          speedKmh={hud.speedKmh}
          energy={hud.energy}
          health={hud.health}
          armor={hud.armor}
          equippedWeapon={hud.equippedWeapon}
          ammo={hud.ammo}
          isScoped={hud.isScoped}
          nearbyInteraction={hud.nearbyInteraction}
          onJoystickMove={(x, y) => worldRef.current?.setTouchInput(x, y)}
          onSprintChange={(active) => worldRef.current?.setSprintInput(active)}
          onGasChange={(active) => {
            audioRef.current?.unlock();
            worldRef.current?.setGasInput(active);
          }}
          onToggleVehicle={() => {
            audioRef.current?.unlock();
            const next = worldRef.current?.cycleVehicle();
            if (next) {
              const msg =
                next === 'walk'
                  ? 'On foot'
                  : next === 'bike'
                  ? 'Riding bike'
                  : next === 'auto'
                  ? 'Driving auto'
                  : next === 'sports'
                  ? 'Driving GT Sports Car'
                  : next === 'police'
                  ? 'Driving Police SUV'
                  : 'Driving car';
              showToast(msg);
            }
          }}
          onInteract={() => {
            audioRef.current?.unlock();
            worldRef.current?.triggerInteract();
          }}
          onHorn={() => {
            audioRef.current?.unlock();
            worldRef.current?.triggerHorn();
          }}
          onJump={() => {
            audioRef.current?.unlock();
            worldRef.current?.triggerJump();
          }}
          onPunch={() => {
            audioRef.current?.unlock();
            worldRef.current?.triggerPunch();
          }}
          onToggleScope={() => {
            audioRef.current?.unlock();
            worldRef.current?.toggleScope();
          }}
          onOpenPhone={() => {
            audioRef.current?.unlock();
            setPhoneOpen(true);
          }}
        />
      )}

      {/* GTA 5 Smartphone Modal */}
      {phoneOpen && (
        <GtaPhoneModal
          wallet={wallet}
          wantedLevel={hud.wantedLevel}
          activeMission={hud.activeMission}
          completedMissionIds={completedMissionIds}
          nextMissionId={nextMissionId}
          radioStation={hud.radioStation}
          vehicle={hud.vehicle}
          onStartMission={(id) => worldRef.current?.startMission(id)}
          onCancelMission={() => worldRef.current?.cancelMission()}
          onSpawnVehicle={(v) => {
            handleSelectVehicle(v);
            showToast(`Called ${v.toUpperCase()}!`);
          }}
          onSetRadio={(st) => {
            worldRef.current?.setRadioStation(st);
            showToast(st === 'off' ? 'Radio Off' : `Tuned: ${RADIO_STATIONS.find((r) => r.id === st)?.name}`);
          }}
          onBribePolice={() => {
            if (wallet < 300 || hud.wantedLevel === 0) return;
            setWallet((w) => w - 300);
            worldRef.current?.clearWanted();
            showToast('Wanted Stars cleared (-₹300)');
          }}
          onRepairHeal={() => {
            if (wallet < 150) return;
            setWallet((w) => w - 150);
            worldRef.current?.repairAndHeal();
          }}
          onCycleTime={handleCycleTime}
          onTravelPlace={(pl) => {
            worldRef.current?.teleportToPlace(pl);
            showToast(`Arrived at ${pl.name}`);
          }}
          onEnterBuilding={(placeId) => {
            worldRef.current?.enterBuilding(placeId);
          }}
          onOpenFullMap={() => setActivePanel('map')}
          onOpenArmory={() => setActivePanel('armory')}
          onClose={() => setPhoneOpen(false)}
        />
      )}

      {/* Jalgaon Tactical Armory (Gun Shop) Modal */}
      {activePanel === 'armory' && (
        <ArmoryModal
          wallet={wallet}
          ownedWeapons={ownedWeapons}
          equippedWeapon={hud.equippedWeapon}
          ammo={hud.ammo}
          armor={hud.armor}
          pvpModeActive={pvpFreeGuns || Boolean(matchState?.active)}
          onUnlockAllForPvp={unlockAllGunsFree}
          onBuyWeapon={handleBuyWeapon}
          onEquipWeapon={handleEquipWeapon}
          onBuyArmor={handleBuyArmor}
          onBuyAmmo={handleBuyAmmo}
          onClose={() => setActivePanel(null)}
        />
      )}

      {/* Full Map Modal (70 Real Jalgaon Places) */}
      {activePanel === 'map' && (
        <FullMapModal
          playerX={hud.x}
          playerZ={hud.z}
          remotePlayers={remotePlayers}
          discoveredIds={discoveredIds}
          activeEventId={activeEventId}
          onSelectPlace={handleSelectPlace}
          onEnterBuilding={(placeId) => {
            worldRef.current?.enterBuilding(placeId);
          }}
          onClose={() => setActivePanel(null)}
        />
      )}

      {/* Secondary Panels */}
      <GamePanels
        activePanel={activePanel}
        onClose={() => setActivePanel(null)}
        wallet={wallet}
        inventory={inventory}
        activeEventId={activeEventId}
        vehicle={hud.vehicle}
        connected={mpConnected}
        roomCode={roomCode}
        playerName={playerName}
        remotePlayers={remotePlayers}
        chatMessages={chatMessages}
        onBuyItem={handleBuyItem}
        onUseFood={handleUseFood}
        onSelectEvent={handleSelectEvent}
        onClaimEventReward={handleClaimEventReward}
        claimedEvents={claimedEvents}
        onSelectVehicle={handleSelectVehicle}
        onSpeakSample={(speaker, marathi, english) => {
          setSubtitle({ id: Date.now(), speaker, marathi, english, source: 'vendor' });
          void audioRef.current?.speakMarathi(marathi, { priority: true });
        }}
        onSendChat={(text, marathi) => mpRef.current?.sendChat(text, marathi)}
        onJoinRoom={(name, room) => {
          const cleanName = name.trim() || 'Traveler';
          const cleanRoom = room.trim().toUpperCase() || 'JALGAON-MAIN';
          setPlayerName(cleanName);
          setRoomCode(cleanRoom);
          mpRef.current?.connect(cleanName, cleanRoom);
          showToast(`Joined ${cleanRoom}`);
        }}
        onCopyInvite={handleCopyInvite}
        matchState={matchState}
        onStartPvpMatch={handleStartPvpMatch}
        onOpenArmory={() => setActivePanel('armory')}
      />

      {/* PvP Eliminated / Revive Overlay */}
      {entered && pvpDeadInfo && !pvpWinner && (
        <div className="fixed inset-0 z-35 flex items-center justify-center p-4 bg-black/70">
          <div
            className="w-full max-w-xs rounded-2xl p-5 text-center"
            style={{
              background: 'linear-gradient(180deg, #3b1313 0%, #170a0a 100%)',
              border: '1.5px solid rgba(248, 113, 113, 0.75)',
            }}
          >
            <Skull className="w-10 h-10 text-red-400 mx-auto mb-2" />
            <div className="font-display text-2xl font-bold text-white uppercase">Eliminated</div>
            <p className="text-xs text-red-200 mt-1">
              Killed by <span className="font-bold text-white">{pvpDeadInfo.killerName}</span> ({pvpDeadInfo.weapon.toUpperCase()})
            </p>
            <p className="text-[11px] font-mono-num text-amber-300 mt-2">
              Auto-reviving in {pvpReviveSec}s...
            </p>
            <button
              type="button"
              onClick={handleManualRevive}
              className="w-full mt-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
              style={{
                background: 'linear-gradient(180deg, #22c55e 0%, #15803d 100%)',
                border: '1px solid rgba(187, 247, 208, 0.75)',
              }}
            >
              Revive Now
            </button>
          </div>
        </div>
      )}

      {/* PvP Match Winner Overlay */}
      {entered && pvpWinner && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/78">
          <div
            className="w-full max-w-md rounded-2xl p-5 text-center"
            style={{
              background: 'linear-gradient(180deg, #272210 0%, #0f1218 100%)',
              border: '1.5px solid rgba(251, 191, 36, 0.8)',
            }}
          >
            <Trophy className="w-11 h-11 text-amber-300 mx-auto mb-2" />
            <div className="text-[11px] uppercase tracking-widest text-amber-300 font-bold">
              Round {pvpWinner.roundNumber} Complete · First to {pvpWinner.targetKills} Kills
            </div>
            <div className="font-display text-2xl font-bold text-white mt-1">
              {pvpWinner.winnerName || 'Champion'} Wins!
            </div>

            <div className="mt-4 rounded-xl bg-black/50 border border-white/15 overflow-hidden text-left">
              <div className="grid grid-cols-[28px_1fr_52px_48px] px-3 py-1.5 text-[10px] uppercase text-zinc-400 border-b border-white/10">
                <span>#</span>
                <span>Player</span>
                <span className="text-right">Kills</span>
                <span className="text-right">Deaths</span>
              </div>
              {pvpWinner.scoreboard.map((s, idx) => (
                <div
                  key={s.id}
                  className={`grid grid-cols-[28px_1fr_52px_48px] px-3 py-1.5 text-xs ${
                    idx === 0 ? 'text-amber-200 font-bold bg-amber-500/10' : 'text-zinc-200'
                  }`}
                >
                  <span>{idx + 1}</span>
                  <span className="truncate">{s.name}</span>
                  <span className="text-right font-mono-num">{s.kills}</span>
                  <span className="text-right font-mono-num text-zinc-400">{s.deaths}</span>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 mt-4">
              <button
                type="button"
                onClick={() => handleStartPvpMatch(5)}
                className="py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{
                  background: 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)',
                  border: '1px solid rgba(254, 202, 202, 0.7)',
                }}
              >
                Play 5-Kill Round
              </button>
              <button
                type="button"
                onClick={() => handleStartPvpMatch(10)}
                className="py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer"
                style={{
                  background: 'linear-gradient(180deg, #f59e0b 0%, #c2410c 100%)',
                  border: '1px solid rgba(254, 243, 199, 0.75)',
                }}
              >
                Play 10-Kill Round
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPvpWinner(null)}
              className="w-full mt-2 py-2 rounded-xl text-xs font-semibold text-zinc-200 bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer"
            >
              Continue Free Roam
            </button>
          </div>
        </div>
      )}

      {/* Direct Street Seller Buy & Purchase Quick Modal */}
      {activeSeller && (
        <StreetSellerModal
          seller={activeSeller}
          wallet={wallet}
          inventory={inventory}
          onBuy={(item) => {
            handleBuyItem(item);
            worldRef.current?.triggerHandGesture('buy');
            showToast(`Purchased ${item.name}`);
          }}
          onBuyAndEat={handleBuyAndEat}
          onHearCall={() => {
            setSubtitle({
              id: Date.now(),
              speaker: activeSeller.sellerName,
              marathi: activeSeller.callMarathi,
              english: activeSeller.callEnglish,
              source: 'vendor',
            });
            void audioRef.current?.speakMarathi(activeSeller.callMarathi, { priority: true, voice: 'Kore' });
          }}
          onOpenFullMarket={() => {
            setActiveSeller(null);
            setActivePanel('market');
          }}
          onClose={() => setActiveSeller(null)}
        />
      )}

      {/* 3D+++ Entry Screen over the Live 3D City */}
      {!entered && (
        <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/42">
          <div
            className="w-full max-w-sm rounded-3xl p-6 text-center"
            style={{
              background: 'linear-gradient(165deg, #253042 0%, #131922 52%, #0a0e14 100%)',
              border: '1.5px solid rgba(255, 255, 255, 0.24)',
              boxShadow:
                '0 7px 0 rgba(7, 10, 15, 0.95), 0 24px 48px rgba(0, 0, 0, 0.72), inset 0 1px 2px rgba(255, 255, 255, 0.34)',
            }}
          >
            <div className="text-xs text-amber-400 font-marathi mb-1">
              जळगाव, महाराष्ट्र
            </div>
            <h1 className="font-display text-3xl font-bold text-white tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
              Jalgaon Live
            </h1>
            <p className="text-xs text-zinc-300 mt-2 leading-relaxed">
              70 real places including your Wagh Nagar Mansion, Ramanand Nagar, Gun Shops, Hospitals, Schools, Sky-Metro, Drones & Multiplayer · Balanced GTA chases, missions & 360° hand view.
            </p>

            <div className="grid grid-cols-2 gap-2.5 mt-4 text-left">
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Name</label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  maxLength={22}
                  className="w-full px-3 py-2 text-sm rounded-xl text-white focus:outline-none focus:border-amber-400"
                  style={{
                    background: '#0b0f15',
                    border: '1px solid rgba(255,255,255,0.16)',
                    boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.68)',
                  }}
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-400 block mb-1">Room</label>
                <input
                  type="text"
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  maxLength={18}
                  className="w-full px-3 py-2 text-sm rounded-xl text-amber-300 font-mono-num focus:outline-none focus:border-amber-400"
                  style={{
                    background: '#0b0f15',
                    border: '1px solid rgba(255,255,255,0.16)',
                    boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.68)',
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleEnterCity}
              className="w-full mt-5 py-3 rounded-2xl text-white font-bold text-sm cursor-pointer transition-transform active:translate-y-[2px]"
              style={{
                background: 'linear-gradient(180deg, #fbbf24 0%, #ea580c 52%, #9a3412 100%)',
                border: '1.5px solid rgba(254, 243, 199, 0.78)',
                boxShadow:
                  '0 4px 0 #7c2d12, 0 12px 24px rgba(0, 0, 0, 0.56), inset 0 2px 3px rgba(255, 255, 255, 0.48)',
              }}
            >
              Enter Jalgaon
            </button>

            <div className="grid grid-cols-2 gap-2 mt-3">
              <PWAInstallButton variant="primary" onInstalledToast={showToast} />
              <button
                type="button"
                onClick={() => {
                  downloadJalgaonGuideDocument();
                  showToast('Downloaded Jalgaon-Live-Guide.html');
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-zinc-100 cursor-pointer transition-transform active:translate-y-[1px]"
                style={{
                  background: 'linear-gradient(180deg, #334155 0%, #1e293b 100%)',
                  border: '1px solid rgba(203,213,225,0.34)',
                  boxShadow: '0 3px 0 #0f172a, inset 0 1px 1px rgba(255,255,255,0.2)',
                }}
              >
                <FileDown className="w-3.5 h-3.5 text-amber-300" />
                <span>Guide Doc</span>
              </button>
            </div>

            <p className="mt-4 pt-3 border-t border-white/10 text-[11px] text-zinc-400">
              © 2026 <span className="text-amber-300 font-semibold">Created by Om Shivrame</span>. All rights reserved.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/10 transition-colors text-left cursor-pointer"
    >
      <Icon className="w-4 h-4 text-amber-400 shrink-0" />
      <span className="truncate">{label}</span>
    </button>
  );
}

function HandCtrlBtn({
  icon: Icon,
  label,
  title,
  active,
  onClick,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  title: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className="flex items-center gap-1 px-2 py-1 rounded-xl text-[10.5px] font-semibold text-white cursor-pointer transition-transform active:translate-y-[1px]"
      style={
        active
          ? {
              background: 'linear-gradient(180deg, #f59e0b 0%, #c2410c 100%)',
              border: '1px solid rgba(254,243,199,0.72)',
              boxShadow: '0 2px 0 #7c2d12',
            }
          : {
              background: 'linear-gradient(180deg, #2d3849 0%, #171e29 100%)',
              border: '1px solid rgba(255,255,255,0.16)',
              boxShadow: '0 2px 0 #0b0e14',
            }
      }
    >
      <Icon className="w-3.5 h-3.5 text-amber-300" />
      <span>{label}</span>
    </button>
  );
}
