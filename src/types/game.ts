export type PlaceCategory =
  | 'market'
  | 'transit'
  | 'heritage'
  | 'lake_park'
  | 'civic'
  | 'neighborhood';

export type BuildingStyle =
  | 'bazaar'
  | 'station'
  | 'temple'
  | 'mall'
  | 'chowk'
  | 'college'
  | 'hospital'
  | 'lake'
  | 'garden'
  | 'residential'
  | 'office'
  | 'gate'
  | 'museum';

export type VehicleType = 'walk' | 'bike' | 'car' | 'auto' | 'sports' | 'police';

export type WeaponId =
  | 'fists'
  | 'baton'
  | 'pistol'
  | 'deagle'
  | 'uzi'
  | 'smg'
  | 'shotgun'
  | 'ak47'
  | 'm4a1'
  | 'scar'
  | 'sniper'
  | 'lmg';

export type WeaponCategory = 'melee' | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'sniper' | 'heavy';

export type InteriorId = 'mansion' | 'gunshop' | 'hospital' | 'school' | 'police' | 'mall';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  marathi: string;
  category: WeaponCategory;
  price: number;
  damage: number;
  range: number;
  cooldownMs: number;
  pellets?: number;
  scopeFov?: number;
  scopeZoomLabel?: string;
  ammoPerBuy: number;
  description: string;
  accent: string;
}

export interface InteriorDef {
  placeId: string;
  interiorId: InteriorId;
  title: string;
  marathi: string;
  halfW: number;
  halfD: number;
  height: number;
}

export interface FriendNpcDef {
  id: string;
  name: string;
  marathi: string;
  role: string;
  x: number;
  z: number;
  shirtColor: string;
  isFemale?: boolean;
  greetingMarathi: string;
  greetingEnglish: string;
}

export interface DailyCityEvent {
  title: string;
  marathi: string;
  placeId: string;
}

export type RadioStationId = 'off' | 'khandesh' | 'bazaar' | 'mehrun' | 'highway';

export type CameraPreset = 'third' | 'far' | 'first';

export type TimeOfDay = 'morning' | 'afternoon' | 'sunset' | 'night';

export type CulturalEventId =
  | 'ganesh_chaturthi'
  | 'gudi_padwa'
  | 'bahinabai_utsav'
  | 'diwali_deepotsav'
  | 'shiv_jayanti';

export interface JalgaonPlace {
  id: string;
  name: string;
  marathi: string;
  category: PlaceCategory;
  style: BuildingStyle;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  color: string;
  accentColor: string;
  description: string;
  hasVehicleStation?: boolean;
  vehicleTypes?: Array<'bike' | 'car' | 'auto' | 'sports' | 'police'>;
  voiceLine?: {
    marathi: string;
    english: string;
    speaker: string;
  };
}

export type ItemCategory = 'street_food' | 'market_good' | 'clothing' | 'souvenir';

export interface MarketItem {
  id: string;
  name: string;
  marathi: string;
  category: ItemCategory;
  price: number;
  placeId: string;
  placeName: string;
  description: string;
  energyBoost?: number;
  vendorCallMarathi: string;
  vendorCallEnglish: string;
}

export interface CulturalEvent {
  id: CulturalEventId;
  name: string;
  marathi: string;
  season: string;
  locationId: string;
  locationName: string;
  x: number;
  z: number;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  announcementMarathi: string;
  announcementEnglish: string;
  specialItem: string;
  rewardRupees: number;
}

export interface RemotePlayer {
  id: string;
  name: string;
  room: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  vehicle: VehicleType;
  weapon?: WeaponId;
  hp?: number;
  isDead?: boolean;
  kills?: number;
  deaths?: number;
  shirtAccent: string;
  placeName: string;
  lastUpdated: number;
}

export interface PvPScoreEntry {
  id: string;
  name: string;
  kills: number;
  deaths: number;
  weapon: WeaponId;
  hp: number;
  isDead: boolean;
}

export interface PvPMatchState {
  active: boolean;
  roundNumber: number;
  targetKills: 5 | 10;
  winnerId: string | null;
  winnerName: string | null;
  scoreboard: PvPScoreEntry[];
}

export interface KillFeedEntry {
  id: string;
  killerName: string;
  victimName: string;
  weapon: WeaponId;
  killerKills: number;
  targetKills: number;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  marathi?: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface VoiceSubtitle {
  speaker: string;
  marathi: string;
  english: string;
  id: number;
  source: 'vendor' | 'npc' | 'station' | 'event' | 'friend';
}

export interface InventoryEntry {
  item: MarketItem;
  quantity: number;
}

export interface StreetSeller {
  id: string;
  sellerName: string;
  stallTitle: string;
  marathi: string;
  x: number;
  z: number;
  rotY: number;
  kind: 'cart' | 'umbrella' | 'crate';
  awningColor: string;
  outfitColor: string;
  isFemale?: boolean;
  produceType: 'food' | 'banana' | 'veg' | 'chai' | 'flower' | 'spices' | 'cloth' | 'chappal' | 'gold' | 'juice';
  callMarathi: string;
  callEnglish: string;
  itemIds: string[];
}

export interface NearbyInteraction {
  type:
    | 'place'
    | 'vendor'
    | 'vehicle_station'
    | 'event'
    | 'road_vehicle'
    | 'shop_stall'
    | 'street_seller'
    | 'mission_start'
    | 'garage'
    | 'gun_shop'
    | 'enter_building'
    | 'exit_building'
    | 'friend_npc'
    | 'hospital_heal'
    | 'mansion_bed';
  title: string;
  marathi: string;
  actionLabel: string;
  placeId?: string;
  sellerId?: string;
  missionId?: string;
  interiorId?: InteriorId;
  friendId?: string;
  vehicleOptions?: Array<'bike' | 'car' | 'auto' | 'sports' | 'police'>;
  vehicleType?: VehicleType;
  eventId?: CulturalEventId;
}

export interface GtaMission {
  id: string;
  title: string;
  marathi: string;
  giver: string;
  category: 'taxi' | 'delivery' | 'race' | 'heist' | 'escape';
  description: string;
  reward: number;
  wantedOnStart?: number;
  checkpoints: string[]; // placeIds in order
}

export interface ActiveMissionState {
  missionId: string;
  title: string;
  checkpointIndex: number;
  totalCheckpoints: number;
  targetPlaceName: string;
  reward: number;
}

export interface RadarBlip {
  x: number;
  z: number;
  kind: 'police' | 'mission' | 'cash' | 'garage' | 'gunshop' | 'mansion' | 'friend' | 'hospital' | 'school';
}

export interface GtaBanner {
  title: string;
  subtitle: string;
  tone: 'passed' | 'wasted' | 'busted' | 'district' | 'wanted' | 'event' | 'friend';
}

export interface HudSnapshot {
  x: number;
  z: number;
  rotY: number;
  speedKmh: number;
  vehicle: VehicleType;
  nearestPlace: JalgaonPlace;
  nearbyInteraction: NearbyInteraction | null;
  distanceToTarget: number | null;
  targetPlaceName: string | null;
  targetAngleDeg: number | null;
  energy: number;
  health: number;
  armor: number;
  vehicleHealth: number;
  wantedLevel: number; // 0 to 5
  wantedEvading: boolean;
  radarBlips: RadarBlip[];
  activeMission: ActiveMissionState | null;
  radioStation: RadioStationId;
  cameraPreset: CameraPreset;
  isCrouching: boolean;
  equippedWeapon: WeaponId;
  ammo: number;
  isScoped: boolean;
  civilianDefeats: number;
  chaseTimerSec: number;
  currentInterior: InteriorId | null;
  currentInteriorTitle: string | null;
  activeFriendsCount: number;
}

export type ActivePanel =
  | null
  | 'map'
  | 'market'
  | 'events'
  | 'friends'
  | 'inventory'
  | 'station'
  | 'armory';
