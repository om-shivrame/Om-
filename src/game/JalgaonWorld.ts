import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CITY_FRIENDS,
  CULTURAL_EVENTS,
  DAILY_CITY_EVENTS,
  ENTERABLE_BUILDINGS,
  GTA_MISSIONS,
  JALGAON_PLACES,
  MEHRUN_LAKE_CENTER,
  RAIL_Z,
  ROAD_X,
  ROAD_Z,
  STREET_AMBIENT_VOICES,
  STREET_SELLERS,
  WEAPONS,
  WORLD_LIMIT,
} from '../data/jalgaonData';
import type {
  ActiveMissionState,
  CameraPreset,
  CulturalEventId,
  GtaBanner,
  GtaMission,
  HudSnapshot,
  InteriorDef,
  JalgaonPlace,
  NearbyInteraction,
  RadarBlip,
  RadioStationId,
  RemotePlayer,
  StreetSeller,
  TimeOfDay,
  VehicleType,
  VoiceSubtitle,
  WeaponId,
} from '../types/game';
import { JalgaonAudioEngine } from './audio';
import { type BuiltInterior, buildInteriorRoom } from './interiors';
import {
  type CharacterRig,
  type FirstPersonHandsRig,
  type IndianOutfitKind,
  type StreetSellerRig,
  configureTreeMaterials,
  createAutoRickshaw,
  createCar,
  createCashPickup,
  createElectricPole,
  createFirstPersonHands,
  createFloatingNameSprite,
  createIndianNpc,
  createIndianTrain,
  createMessyStreetCluster,
  createMotorcycle,
  createPlayerCharacter,
  createPoliceCar,
  createPoliceHelicopter,
  createRooftopClutter,
  createSportsCar,
  createStBus,
  createStreetSellerStall,
  createTree,
  createVehicleStationPad,
  createWeaponMesh,
} from './models';
import {
  createAwningTexture,
  createBarkTexture,
  createClockFaceTexture,
  createContactShadowTexture,
  createCorrugatedTinTexture,
  createFacadeTexture,
  createFlexBoardTexture,
  createGroundTexture,
  createLeafClusterTexture,
  createPaverTexture,
  createRangoliTexture,
  createRoadTexture,
  createSignboardTexture,
  createTarpaulinTexture,
  createUnfinishedBrickTexture,
} from './textures';

interface TrafficActor {
  id: string;
  mesh: THREE.Group;
  type: VehicleType;
  axis: 'x' | 'z';
  laneCoord: number;
  dir: 1 | -1;
  pos: number;
  speed: number;
  baseSpeed: number;
  parked: boolean;
}

interface RoadFoodStall {
  x: number;
  z: number;
  mr: string;
  en: string;
}

interface NpcActor {
  rig: CharacterRig;
  anchorX: number;
  anchorZ: number;
  radius: number;
  angle: number;
  speed: number;
  walkPhase: number;
  outfit: IndianOutfitKind;
  hp: number;
  downed: boolean;
  respawnTimer: number;
}

interface SolidBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface SolidCircle {
  x: number;
  z: number;
  r: number;
}

interface RemoteActor {
  rig: CharacterRig;
  weaponMeshes: Map<WeaponId, THREE.Group>;
  vehicleMesh: THREE.Group | null;
  vehicleType: VehicleType;
  weapon: WeaponId;
  isDead: boolean;
  targetX: number;
  targetZ: number;
  targetRotY: number;
  speed: number;
  walkPhase: number;
  name: string;
}

export interface WorldCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onVoiceSubtitle: (subtitle: VoiceSubtitle) => void;
  onPlaceDiscovered: (place: JalgaonPlace) => void;
  onPlayerMove: (
    x: number,
    z: number,
    rotY: number,
    speed: number,
    vehicle: VehicleType,
    placeName: string,
    weapon?: WeaponId
  ) => void;
  onInteractRequest: (interaction: NearbyInteraction) => void;
  onCashChange?: (delta: number, reason: string) => void;
  onBanner?: (banner: GtaBanner) => void;
  onMissionPassed?: (missionId: string, title: string, reward: number) => void;
  onDailyEvent?: (text: string) => void;
  onPvpShot?: (targetId: string, weapon: WeaponId, hitX: number, hitZ: number) => void;
  onWeaponChange?: (weapon: WeaponId) => void;
}

const _vec3 = new THREE.Vector3();
const _targetCam = new THREE.Vector3();

export class JalgaonWorld {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private shadowTex: THREE.Texture;
  private rangoliTex: THREE.Texture;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;

  private playerRoot = new THREE.Group();
  private playerRig: CharacterRig;
  private playerBikeMesh: THREE.Group;
  private playerCarMesh: THREE.Group;
  private playerAutoMesh: THREE.Group;
  private playerSportsMesh: THREE.Group;
  private playerPoliceMesh: THREE.Group;

  private px = 0;
  private py = 0;
  private pVelY = 0;
  private pz = -205; // Start right outside Jalgaon Junction Railway Station!
  private pRotY = Math.PI; // Facing south toward Nehru Chowk, B.J. & Golani Market
  private pSpeed = 0;
  private vehicle: VehicleType = 'walk';
  private walkPhase = 0;
  private energy = 100;
  private health = 100;
  private armor = 50;
  private vehicleHealth = 100;
  private wantedLevel = 0;
  private wantedEvadeTimer = 0;
  private wantedEvading = false;
  private lastCrimeTime = 0;
  private lastImpactTime = 0;
  private punchTimer = 0;
  private isCrouching = false;
  private cameraShake = 0;
  private radioStation: RadioStationId = 'off';

  private activeMission: GtaMission | null = null;
  private missionCheckpointIdx = 0;
  private lastDistrictId = 'railway-station';

  private policeUnits: Array<{
    mesh: THREE.Group;
    x: number;
    z: number;
    rotY: number;
    patrolX: number;
    patrolZ: number;
    patrolAngle: number;
    speed: number;
    hp: number;
    respawnTimer: number;
    fireCooldown: number;
  }> = [];
  private policeChopper: THREE.Group;
  private pickups: Array<{
    mesh: THREE.Group;
    x: number;
    z: number;
    kind: 'cash' | 'armor' | 'health';
    amount: number;
    respawnTimer: number;
  }> = [];

  // Weapons, combat & 3-elimination 2-minute chase state
  private equippedWeapon: WeaponId = 'fists';
  private ownedWeapons = new Set<WeaponId>(['fists']);
  private ammo = 0;
  private isScoped = false;
  private muzzleFlashTimer = 0;
  private tpWeaponMeshes = new Map<WeaponId, THREE.Group>();
  private fpWeaponMeshes = new Map<WeaponId, THREE.Group>();
  private lastFireTime = 0;
  private civilianDefeats = 0;
  private chaseTimerSec = 0;
  private tracers: Array<{ line: THREE.Line; life: number }> = [];

  // Enterable 3D interiors
  private interiorGroup = new THREE.Group();
  private activeInterior: {
    def: InteriorDef;
    built: BuiltInterior;
    returnX: number;
    returnZ: number;
    returnRotY: number;
  } | null = null;
  private hiddenOutdoor: THREE.Object3D[] = [];
  private savedOutdoorBg: THREE.Color | null = null;
  private savedOutdoorFog: THREE.Fog | THREE.FogExp2 | null = null;
  private enterDoorRings: THREE.Mesh[] = [];

  // AI Friend Companions squad
  private friends: Array<{
    def: (typeof CITY_FRIENDS)[number];
    rig: CharacterRig;
    x: number;
    z: number;
    rotY: number;
    walkPhase: number;
    following: boolean;
  }> = [];

  // Smart-city Tech: Elevated Sky-Metro & Autonomous Drones
  private skyMetro: THREE.Group | null = null;
  private skyMetroX = -320;
  private drones: Array<{
    mesh: THREE.Group;
    cx: number;
    cz: number;
    r: number;
    angle: number;
    y: number;
    speed: number;
  }> = [];
  private currentTimeOfDay: TimeOfDay = 'afternoon';
  private lastDailyEventTime = 0;
  private dailyEventIdx = 0;

  private camYaw = 0;
  private camPitch = 0.28;
  private camTargetYaw = 0;
  private camTargetPitch = 0.28;
  private camDist = 9.5;
  private cameraMode: 'third' | 'first' = 'third';
  private cameraPreset: CameraPreset = 'third';
  private fpHands: FirstPersonHandsRig;
  private fpYaw = Math.PI;
  private fpPitch = 0;
  private fpTargetYaw = Math.PI;
  private fpTargetPitch = 0;
  private lastFpDragTime = 0;
  private fpZoomed = false;
  private fpTargetFov = 72;
  private fpGestureTimer = 0;
  private fpGestureKind: 'buy' | 'wave' = 'buy';
  private isDragging = false;
  private lookPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private keys = new Set<string>();
  private touchMove = { x: 0, y: 0 };
  private touchSprint = false;
  private touchGas = false;
  private touchBrake = false;
  private bodyRoll = 0;

  private skyMaterial: THREE.ShaderMaterial;
  private streetLampMats: THREE.MeshStandardMaterial[] = [];
  private headlightBeams: THREE.Mesh[] = [];
  private dustParticles: Array<{ mesh: THREE.Mesh; life: number; vx: number; vy: number; vz: number }> = [];
  private dustSpawnTimer = 0;

  private npcs: NpcActor[] = [];
  private traffic: TrafficActor[] = [];
  private foodStalls: RoadFoodStall[] = [];
  private sellerRigs: Array<{ seller: StreetSeller; rig: StreetSellerRig }> = [];
  private activeBoardedVehicle: TrafficActor | null = null;
  private pickupRing: THREE.Mesh;
  private lakeBoat: THREE.Group | null = null;
  private remotePlayers = new Map<string, RemoteActor>();
  private trainGroup: THREE.Group;
  private trainZ = RAIL_Z;
  private trainX = -320;
  private trainPauseTimer = 0;
  private trainHornPlayed = false;

  private waypointBeam: THREE.Group;
  private guideArrows: THREE.Group[] = [];
  private sunDustPoints: THREE.Points;
  private targetPlace: JalgaonPlace | null = null;
  private festivalGroup: THREE.Group;
  private diyaLights: THREE.Mesh[] = [];
  private lakeWater: THREE.Mesh | null = null;
  private activeEventId: CulturalEventId = 'ganesh_chaturthi';

  private discoveredIds = new Set<string>();
  private visitedVoiceCooldown = new Map<string, number>();
  private lastAmbientVoiceTime = 0;
  private lastCrowdMurmurTime = 0;
  private lastRandomHornTime = 0;
  private lastHudEmit = 0;
  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;
  private subtitleSeq = 1;

  // Spatial-hashed solid world collision system (buildings, poles, trees, stalls, clutter)
  private readonly cellSize = 24;
  private solidBoxes: SolidBox[] = [];
  private solidCircles: SolidCircle[] = [];
  private boxGrid = new Map<string, number[]>();
  private circleGrid = new Map<string, number[]>();

  public audio: JalgaonAudioEngine;
  private callbacks: WorldCallbacks;

  constructor(container: HTMLElement, callbacks: WorldCallbacks, audio: JalgaonAudioEngine) {
    this.container = container;
    this.callbacks = callbacks;
    this.audio = audio;

    // Detect software WebGL strictly for rendering cost tuning (same scene content)
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xd9e8f5);
    this.fog = new THREE.FogExp2(0xeadcc7, 0.0022);
    this.scene.fog = this.fog;

    // Procedural GTA-style Sky Dome Shader with horizon gradient & sun halo
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x3a7bd5) },
        uHorizonColor: { value: new THREE.Color(0xefe2cb) },
        uSunColor: { value: new THREE.Color(0xfff1c1) },
        uSunDir: { value: new THREE.Vector3(0.45, 0.55, 0.4).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.58));
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 22.0) * 0.42;
          col += vec3(1.0, 0.98, 0.9) * smoothstep(0.9965, 0.9992, sunDot) * 0.95;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(860, 28, 18), this.skyMaterial);
    this.scene.add(skyDome);

    // Studio IBL environment via RoomEnvironment for realistic metallic cars, glass & brass
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      56,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.2,
      1100
    );

    // Balanced warm/cool Maharashtra sunlight rig
    this.hemiLight = new THREE.HemisphereLight(0x9bd0ff, 0x8f6b47, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe5b8, 1.85);
    this.sunLight.position.set(140, 210, 110);
    this.sunLight.castShadow = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 20;
      this.sunLight.shadow.camera.far = 520;
      const d = 140;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xbdd7ff, 0.45);
    this.rimLight.position.set(-140, 90, -140);
    this.scene.add(this.rimLight);

    this.shadowTex = createContactShadowTexture();
    this.rangoliTex = createRangoliTexture();

    // Configure authentic Neem / Banyan / Peepal bark (whitewashed roadside base) & alpha leaf sprays
    configureTreeMaterials(
      createBarkTexture(false, this.maxAnisotropy),
      createBarkTexture(true, this.maxAnisotropy),
      [
        createLeafClusterTexture('#3f6232'),
        createLeafClusterTexture('#4d6f36'),
        createLeafClusterTexture('#34542d'),
        createLeafClusterTexture('#59753c'),
      ]
    );

    // Build real messy Jalgaon city world
    this.buildTerrainAndRoads();
    this.buildRailwayLineAndStation();
    this.buildMehrunLake();
    this.buildAll50Places();
    this.buildInfillShophouses();
    this.buildStreetFoodStalls();
    this.buildMessyRoadsideClutter();
    this.buildVehicleStations();
    this.buildCityTrees();
    this.buildTraffic();
    this.buildCrowds();

    // Player character (realistic man in crisp white shirt & black jeans!) + attachable vehicles
    this.playerRig = createPlayerCharacter(this.shadowTex);
    this.playerRoot.add(this.playerRig.root);

    // First-Person 360° Hand View rig attached directly to camera
    this.fpHands = createFirstPersonHands();
    this.camera.add(this.fpHands.root);
    this.scene.add(this.camera);

    // Populate visible 3D weapons on both 3rd-person right hand and 1st-person right hand
    (
      ['baton', 'pistol', 'deagle', 'uzi', 'smg', 'shotgun', 'ak47', 'm4a1', 'scar', 'sniper', 'lmg'] as const
    ).forEach((wId) => {
      const tpMesh = createWeaponMesh(wId);
      tpMesh.visible = false;
      this.playerRig.weaponMount?.add(tpMesh);
      this.tpWeaponMeshes.set(wId, tpMesh);

      const fpMesh = createWeaponMesh(wId);
      fpMesh.rotation.y = Math.PI; // point straight forward away from camera (-Z)
      fpMesh.scale.setScalar(wId === 'pistol' || wId === 'deagle' ? 1.05 : wId === 'sniper' ? 0.72 : 0.86);
      fpMesh.visible = false;
      this.fpHands.weaponMount.add(fpMesh);
      this.fpWeaponMeshes.set(wId, fpMesh);
    });
    this.syncWeaponVisuals();

    this.playerBikeMesh = createMotorcycle(this.shadowTex, 0xb91c1c);
    this.playerBikeMesh.visible = false;
    this.playerRoot.add(this.playerBikeMesh);

    this.playerCarMesh = createCar(this.shadowTex, 0xf8fafc);
    this.playerCarMesh.visible = false;
    this.playerRoot.add(this.playerCarMesh);

    this.playerAutoMesh = createAutoRickshaw(this.shadowTex);
    this.playerAutoMesh.visible = false;
    this.playerRoot.add(this.playerAutoMesh);

    this.playerSportsMesh = createSportsCar(this.shadowTex, 0xea580c);
    this.playerSportsMesh.visible = false;
    this.playerRoot.add(this.playerSportsMesh);

    this.playerPoliceMesh = createPoliceCar(this.shadowTex);
    this.playerPoliceMesh.visible = false;
    this.playerRoot.add(this.playerPoliceMesh);

    this.policeChopper = createPoliceHelicopter();
    this.policeChopper.visible = false;
    this.scene.add(this.policeChopper);

    this.buildPoliceUnits();
    this.buildPickups();
    this.buildSmartCityTech();
    this.buildFriends();
    this.buildEnterDoorMarkers();
    this.interiorGroup.visible = false;
    this.scene.add(this.interiorGroup);

    // Subtle Headlight Beams for sunset/night GTA driving
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff3b0,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const makeBeam = (x: number, y: number, z: number, len: number, r: number) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 12, 1, true), beamMat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x, y, z + len * 0.5);
      return m;
    };
    const bikeBeam = makeBeam(0, 0.8, 0.9, 10, 1.8);
    const carBeamL = makeBeam(-0.62, 0.55, 2.08, 14, 2.2);
    const carBeamR = makeBeam(0.62, 0.55, 2.08, 14, 2.2);
    const autoBeam = makeBeam(0, 0.55, 1.25, 11, 2.0);
    this.playerBikeMesh.add(bikeBeam);
    this.playerCarMesh.add(carBeamL, carBeamR);
    this.playerAutoMesh.add(autoBeam);
    this.headlightBeams.push(bikeBeam, carBeamL, carBeamR, autoBeam);

    // Pre-allocate small dust/exhaust puffs pool
    const puffGeo = new THREE.SphereGeometry(0.26, 6, 6);
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xd6cfc2,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(puffGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.dustParticles.push({ mesh, life: 0, vx: 0, vy: 0, vz: 0 });
    }

    this.playerRoot.position.set(this.px, 0, this.pz);
    this.playerRoot.rotation.y = this.pRotY;
    this.scene.add(this.playerRoot);

    // Animated Indian Railways Express Train
    this.trainGroup = createIndianTrain();
    this.trainGroup.rotation.y = Math.PI / 2;
    this.trainGroup.position.set(this.trainX, 0.45, this.trainZ);
    this.scene.add(this.trainGroup);

    // Golden Waypoint Beam for GPS navigation
    this.waypointBeam = new THREE.Group();
    const beamMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 2.2, 68, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beamMesh.position.y = 34;
    const beamRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.3, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      })
    );
    beamRing.rotation.x = -Math.PI / 2;
    beamRing.position.y = 0.2;
    this.waypointBeam.add(beamMesh, beamRing);
    this.waypointBeam.visible = false;
    this.scene.add(this.waypointBeam);

    // 3D glowing chevron arrows leading smoothly from the player toward the destination
    const arrowMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const wingGeo = new THREE.PlaneGeometry(0.45, 1.45);
    for (let i = 0; i < 6; i++) {
      const grp = new THREE.Group();
      const left = new THREE.Mesh(wingGeo, arrowMat);
      left.rotation.x = -Math.PI / 2;
      left.rotation.z = -0.58;
      left.position.set(-0.34, 0, 0);
      const right = new THREE.Mesh(wingGeo, arrowMat);
      right.rotation.x = -Math.PI / 2;
      right.rotation.z = 0.58;
      right.position.set(0.34, 0, 0);
      grp.add(left, right);
      grp.visible = false;
      this.scene.add(grp);
      this.guideArrows.push(grp);
    }

    // Subtle atmospheric warm dust motes drifting in Jalgaon sunlight (single draw call)
    const moteCount = 140;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 90;
      motePos[i * 3 + 1] = 0.8 + Math.random() * 14;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      color: 0xfef3c7,
      size: 0.24,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.sunDustPoints = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.sunDustPoints);

    // Subtle ground highlight ring under nearest boardable road bike/auto/car or shop cart
    this.pickupRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.2, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.pickupRing.rotation.x = -Math.PI / 2;
    this.pickupRing.position.y = 0.08;
    this.pickupRing.visible = false;
    this.scene.add(this.pickupRing);

    // Active Cultural Festival Decorations
    this.festivalGroup = new THREE.Group();
    this.scene.add(this.festivalGroup);
    this.rebuildFestivalDecor(this.activeEventId);

    this.setTimeOfDay('afternoon');
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  private addSolidBox(cx: number, cz: number, halfW: number, halfD: number) {
    if (halfW <= 0.05 || halfD <= 0.05) return;
    const minX = cx - halfW;
    const maxX = cx + halfW;
    const minZ = cz - halfD;
    const maxZ = cz + halfD;
    const idx = this.solidBoxes.length;
    this.solidBoxes.push({ minX, maxX, minZ, maxZ });
    const cMinX = Math.floor(minX / this.cellSize);
    const cMaxX = Math.floor(maxX / this.cellSize);
    const cMinZ = Math.floor(minZ / this.cellSize);
    const cMaxZ = Math.floor(maxZ / this.cellSize);
    for (let gx = cMinX; gx <= cMaxX; gx++) {
      for (let gz = cMinZ; gz <= cMaxZ; gz++) {
        const key = `${gx},${gz}`;
        let list = this.boxGrid.get(key);
        if (!list) {
          list = [];
          this.boxGrid.set(key, list);
        }
        list.push(idx);
      }
    }
  }

  private addSolidCircle(x: number, z: number, r: number) {
    if (r <= 0.05) return;
    const idx = this.solidCircles.length;
    this.solidCircles.push({ x, z, r });
    const cMinX = Math.floor((x - r) / this.cellSize);
    const cMaxX = Math.floor((x + r) / this.cellSize);
    const cMinZ = Math.floor((z - r) / this.cellSize);
    const cMaxZ = Math.floor((z + r) / this.cellSize);
    for (let gx = cMinX; gx <= cMaxX; gx++) {
      for (let gz = cMinZ; gz <= cMaxZ; gz++) {
        const key = `${gx},${gz}`;
        let list = this.circleGrid.get(key);
        if (!list) {
          list = [];
          this.circleGrid.set(key, list);
        }
        list.push(idx);
      }
    }
  }

  private isPointInsideSolidBox(x: number, z: number, margin = 0.25): boolean {
    const gx = Math.floor(x / this.cellSize);
    const gz = Math.floor(z / this.cellSize);
    const list = this.boxGrid.get(`${gx},${gz}`);
    if (!list) return false;
    for (let i = 0; i < list.length; i++) {
      const b = this.solidBoxes[list[i]];
      if (x >= b.minX - margin && x <= b.maxX + margin && z >= b.minZ - margin && z <= b.maxZ + margin) {
        return true;
      }
    }
    return false;
  }

  private getEntityRadius(): number {
    switch (this.vehicle) {
      case 'bike':
        return 0.72;
      case 'auto':
        return 1.15;
      case 'sports':
      case 'police':
      case 'car':
        return 1.45;
      default:
        return 0.56;
    }
  }

  private resolveCircleVsBox(
    pos: { x: number; z: number },
    radius: number,
    b: SolidBox
  ): boolean {
    const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
    const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
    const dx = pos.x - closestX;
    const dz = pos.z - closestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq >= radius * radius) return false;

    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = radius - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    } else {
      // Center is deep inside AABB — push out along shallowest axis
      const left = pos.x - b.minX;
      const right = b.maxX - pos.x;
      const top = pos.z - b.minZ;
      const bottom = b.maxZ - pos.z;
      const m = Math.min(left, right, top, bottom);
      if (m === left) pos.x = b.minX - radius;
      else if (m === right) pos.x = b.maxX + radius;
      else if (m === top) pos.z = b.minZ - radius;
      else pos.z = b.maxZ + radius;
    }
    return true;
  }

  private resolveCircleVsCircle(
    pos: { x: number; z: number },
    radius: number,
    cx: number,
    cz: number,
    cr: number
  ): boolean {
    const minDist = radius + cr;
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= minDist * minDist) return false;
    if (distSq > 1e-8) {
      const dist = Math.sqrt(distSq);
      const push = minDist - dist;
      pos.x += (dx / dist) * push;
      pos.z += (dz / dist) * push;
    } else {
      pos.x += minDist;
    }
    return true;
  }

  private resolveWorldCollisions(
    x: number,
    z: number,
    radius: number,
    includeDynamic: boolean
  ): { x: number; z: number; hitSolid: boolean; hitWallHard: boolean } {
    const pos = { x, z };
    let hitSolid = false;
    let hitWallHard = false;

    const minGX = Math.floor((x - radius - 2) / this.cellSize);
    const maxGX = Math.floor((x + radius + 2) / this.cellSize);
    const minGZ = Math.floor((z - radius - 2) / this.cellSize);
    const maxGZ = Math.floor((z + radius + 2) / this.cellSize);

    // 3 relaxation iterations ensure rock-solid corner sliding with zero tunneling
    for (let iter = 0; iter < 3; iter++) {
      let anyHit = false;
      for (let gx = minGX; gx <= maxGX; gx++) {
        for (let gz = minGZ; gz <= maxGZ; gz++) {
          const key = `${gx},${gz}`;
          const bList = this.boxGrid.get(key);
          if (bList) {
            for (let i = 0; i < bList.length; i++) {
              if (this.resolveCircleVsBox(pos, radius, this.solidBoxes[bList[i]])) {
                anyHit = true;
                hitSolid = true;
                hitWallHard = true;
              }
            }
          }
          const cList = this.circleGrid.get(key);
          if (cList) {
            for (let i = 0; i < cList.length; i++) {
              const c = this.solidCircles[cList[i]];
              if (this.resolveCircleVsCircle(pos, radius, c.x, c.z, c.r)) {
                anyHit = true;
                hitSolid = true;
                if (c.r >= 0.85) hitWallHard = true;
              }
            }
          }
        }
      }

      // Smooth radial slide along Mehrun Lake shoreline
      const lx = (pos.x - MEHRUN_LAKE_CENTER.x) / (MEHRUN_LAKE_CENTER.rx - 0.5);
      const lz = (pos.z - MEHRUN_LAKE_CENTER.z) / (MEHRUN_LAKE_CENTER.rz - 0.5);
      const lDist = Math.hypot(lx, lz);
      if (lDist < 0.98) {
        const inv = lDist > 1e-5 ? 0.98 / lDist : 1;
        pos.x = MEHRUN_LAKE_CENTER.x + (lDist > 1e-5 ? lx * inv : 0) * (MEHRUN_LAKE_CENTER.rx - 0.5);
        pos.z = MEHRUN_LAKE_CENTER.z + (lDist > 1e-5 ? lz * inv : -0.98) * (MEHRUN_LAKE_CENTER.rz - 0.5);
        anyHit = true;
        hitSolid = true;
      }

      // Solid moving Express Train along RAIL_Z
      if (
        this.resolveCircleVsBox(pos, radius, {
          minX: this.trainX - 34,
          maxX: this.trainX + 34,
          minZ: RAIL_Z - 2.1,
          maxZ: RAIL_Z + 2.1,
        })
      ) {
        anyHit = true;
        hitSolid = true;
        hitWallHard = true;
      }

      // Solid parked & moving road vehicles + Police SUVs
      if (includeDynamic) {
        for (let i = 0; i < this.traffic.length; i++) {
          const t = this.traffic[i];
          if (!t.mesh.visible) continue;
          const vr = t.type === 'bike' ? 0.75 : t.type === 'auto' ? 1.2 : 1.55;
          if (Math.abs(pos.x - t.mesh.position.x) > 5 || Math.abs(pos.z - t.mesh.position.z) > 5) continue;
          if (this.resolveCircleVsCircle(pos, radius, t.mesh.position.x, t.mesh.position.z, vr)) {
            anyHit = true;
            hitSolid = true;
          }
        }
        for (let i = 0; i < this.policeUnits.length; i++) {
          const cop = this.policeUnits[i];
          if (Math.abs(pos.x - cop.x) > 5 || Math.abs(pos.z - cop.z) > 5) continue;
          if (this.resolveCircleVsCircle(pos, radius, cop.x, cop.z, 1.55)) {
            anyHit = true;
            hitSolid = true;
          }
        }
      }

      if (!anyHit) break;
    }

    pos.x = THREE.MathUtils.clamp(pos.x, -WORLD_LIMIT, WORLD_LIMIT);
    pos.z = THREE.MathUtils.clamp(pos.z, -WORLD_LIMIT, WORLD_LIMIT);
    return { x: pos.x, z: pos.z, hitSolid, hitWallHard };
  }

  private buildTerrainAndRoads() {
    // Extended dusty Khandesh landscape beyond playable perimeter (no floating void edge)
    const groundTex = createGroundTexture(this.maxAnisotropy);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1800, 1800),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.98, metalness: 0.0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Distant dry Satpura / Ajanta hills along horizon
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x7a7460, roughness: 0.98 });
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const dist = 590 + (i % 3) * 80;
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(100 + (i % 4) * 32, 54 + (i % 3) * 26, 7),
        hillMat
      );
      hill.position.set(Math.cos(angle) * dist, 22, Math.sin(angle) * dist);
      this.scene.add(hill);
    }

    // Weathered, cracked & dusty Jalgaon Arterial Roads Grid
    const roadTexNS = createRoadTexture(this.maxAnisotropy);
    roadTexNS.repeat.set(1, 24);
    const roadMatNS = new THREE.MeshStandardMaterial({
      map: roadTexNS,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    const roadTexEW = createRoadTexture(this.maxAnisotropy);
    roadTexEW.rotation = Math.PI / 2;
    roadTexEW.center.set(0.5, 0.5);
    roadTexEW.repeat.set(1, 24);
    const roadMatEW = new THREE.MeshStandardMaterial({
      map: roadTexEW,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    const roadWidth = 14;
    const roadLen = 960;
    const shoulderMat = new THREE.MeshStandardMaterial({
      color: 0x8f7a5a,
      roughness: 0.98,
      metalness: 0.0,
    });

    ROAD_X.forEach((rx) => {
      // Wide dusty unpaved gravel shoulders along both road edges
      const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth + 5.8, roadLen), shoulderMat);
      shoulder.rotation.x = -Math.PI / 2;
      shoulder.position.set(rx, 0.004, 0);
      shoulder.receiveShadow = true;
      this.scene.add(shoulder);

      const road = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth, roadLen), roadMatNS);
      road.rotation.x = -Math.PI / 2;
      road.position.set(rx, 0.02, 0);
      road.receiveShadow = true;
      this.scene.add(road);
    });

    ROAD_Z.forEach((rz) => {
      const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(roadLen, roadWidth + 5.8), shoulderMat);
      shoulder.rotation.x = -Math.PI / 2;
      shoulder.position.set(0, 0.006, rz);
      shoulder.receiveShadow = true;
      this.scene.add(shoulder);

      const road = new THREE.Mesh(new THREE.PlaneGeometry(roadLen, roadWidth), roadMatEW);
      road.rotation.x = -Math.PI / 2;
      road.position.set(0, 0.025, rz);
      road.receiveShadow = true;
      this.scene.add(road);
    });

    // Uneven dusty stained interlocking pavers under market district & central chowk
    const paverTex = createPaverTexture(this.maxAnisotropy);
    const paverMat = new THREE.MeshStandardMaterial({
      map: paverTex,
      roughness: 0.95,
      metalness: 0.0,
    });
    const bazaarPlaza = new THREE.Mesh(new THREE.PlaneGeometry(310, 68), paverMat);
    bazaarPlaza.rotation.x = -Math.PI / 2;
    bazaarPlaza.position.set(30, 0.01, -86);
    bazaarPlaza.receiveShadow = true;
    this.scene.add(bazaarPlaza);

    const centralPlaza = new THREE.Mesh(new THREE.PlaneGeometry(42, 42), paverMat);
    centralPlaza.rotation.x = -Math.PI / 2;
    centralPlaza.position.set(0, 0.014, 0);
    centralPlaza.receiveShadow = true;
    this.scene.add(centralPlaza);

    // Uneven black-and-yellow faded roadside curb blocks along busy central spine
    const curbY = new THREE.MeshStandardMaterial({ color: 0xc29e3a, roughness: 0.94 });
    const curbB = new THREE.MeshStandardMaterial({ color: 0x3b3834, roughness: 0.94 });
    for (let z = -195; z <= 195; z += 4.2) {
      if (Math.abs(z - RAIL_Z) < 18 || Math.abs(z % 120) < 12) continue;
      if (Math.sin(z * 0.43) > 0.72) continue; // realistic broken/missing curb gaps
      [-8.3, 8.3].forEach((ox) => {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.24, 3.6),
          Math.floor(z / 4.2) % 2 === 0 ? curbY : curbB
        );
        block.position.set(ox, 0.12, z);
        this.scene.add(block);
      });
    }

    // Faded scuffed zebra crosswalks + yellow/black concrete speedbreakers
    const stripeMat = new THREE.MeshBasicMaterial({
      color: 0xd6d1c4,
      transparent: true,
      opacity: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const breakerMat = new THREE.MeshStandardMaterial({ color: 0x3f3c38, roughness: 0.94 });
    const breakerStripeMat = new THREE.MeshBasicMaterial({ color: 0xd9b84a });

    const majorChowks: Array<[number, number]> = [
      [0, 0],
      [0, -120],
      [120, -120],
      [120, 0],
      [120, 120],
      [0, 120],
      [-120, 120],
      [-120, 0],
    ];
    majorChowks.forEach(([cx, cz]) => {
      for (let s = -2; s <= 2; s++) {
        const zStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 3.3), stripeMat);
        zStrip.rotation.x = -Math.PI / 2;
        zStrip.position.set(cx + s * 2.1, 0.036, cz + 9.2);
        this.scene.add(zStrip);
        const zStrip2 = zStrip.clone();
        zStrip2.position.z = cz - 9.2;
        this.scene.add(zStrip2);
      }

      // Authentic bumpy Indian asphalt speedbreaker near busy junctions
      const sb = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.14, 0.85), breakerMat);
      sb.position.set(cx, 0.07, cz + 14.5);
      this.scene.add(sb);
      for (let k = -2; k <= 2; k++) {
        const mark = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.15, 0.86), breakerStripeMat);
        mark.position.set(cx + k * 2.4, 0.075, cz + 14.5);
        this.scene.add(mark);
      }
    });

    // Authentic leaning MSEB concrete utility poles + tangled sagging overhead electric & cable TV wires!
    const lampGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
    });
    this.streetLampMats.push(lampGlowMat);

    // Batch ALL sagging overhead electric & cable TV wires into ONE single LineSegments draw call (zero lag!)
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x18181b,
      transparent: true,
      opacity: 0.86,
    });
    const wireVerts: number[] = [];
    const addSaggingWire = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, sag: number) => {
      const steps = 6;
      let px = x1;
      let py = y1;
      let pz = z1;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const droop = Math.sin(t * Math.PI) * sag;
        const nx = x1 + (x2 - x1) * t;
        const ny = y1 + (y2 - y1) * t - droop;
        const nz = z1 + (z2 - z1) * t;
        wireVerts.push(px, py, pz, nx, ny, nz);
        px = nx;
        py = ny;
        pz = nz;
      }
    };

    [-120, 0, 120].forEach((rx) => {
      const prevPole: { x: number; z: number }[] = [];
      for (let z = -220; z <= 220; z += 44) {
        if (Math.abs(z - RAIL_Z) < 22) {
          prevPole.length = 0;
          continue;
        }
        const side = z % 88 === 0 ? 1 : -1;
        const px = rx + side * 8.9;
        const hasTx = rx === 0 && (z === -132 || z === 88);
        const pole = createElectricPole(true, hasTx, lampGlowMat);
        pole.position.set(px, 0, z);
        if (side === 1) pole.rotation.y = Math.PI;
        this.scene.add(pole);
        this.addSolidCircle(px, z, 0.36);

        if (prevPole.length > 0) {
          const last = prevPole[prevPole.length - 1];
          addSaggingWire(last.x - 0.65, 7.05, last.z, px - 0.65, 7.05, z, 0.72);
          addSaggingWire(last.x + 0.65, 7.05, last.z, px + 0.65, 7.05, z, 0.85);
          addSaggingWire(last.x, 6.3, last.z, px, 6.3, z, 1.05);
          if (Math.abs(z) % 88 === 0) {
            addSaggingWire(last.x, 6.15, last.z, rx - side * 12, 5.4, z - 10, 1.25);
          }
        }
        prevPole.push({ x: px, z });
      }
    });

    let prevMarketX: number | null = null;
    for (let x = -180; x <= 180; x += 40) {
      const mz = -111;
      const pole = createElectricPole(x % 80 === 0, x === 40, lampGlowMat);
      pole.position.set(x, 0, mz);
      pole.rotation.y = Math.PI / 2;
      this.scene.add(pole);
      this.addSolidCircle(x, mz, 0.36);
      if (prevMarketX !== null) {
        addSaggingWire(prevMarketX, 7.0, mz, x, 7.0, mz, 0.78);
        addSaggingWire(prevMarketX, 6.25, mz + 0.6, x, 6.25, mz - 0.6, 1.12);
        addSaggingWire(prevMarketX, 5.8, mz, x, 5.5, mz - 9, 1.38);
      }
      prevMarketX = x;
    }

    const batchedWires = new THREE.BufferGeometry();
    batchedWires.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
    this.scene.add(new THREE.LineSegments(batchedWires, wireMat));
  }

  private buildRailwayLineAndStation() {
    // Dusty ballast bed running E-W
    const ballast = new THREE.Mesh(
      new THREE.BoxGeometry(920, 0.32, 16),
      new THREE.MeshStandardMaterial({ color: 0x5c534a, roughness: 0.98 })
    );
    ballast.position.set(0, 0.12, RAIL_Z);
    ballast.receiveShadow = true;
    this.scene.add(ballast);

    // Steel rails
    const railMat = new THREE.MeshStandardMaterial({ color: 0x78716c, metalness: 0.75, roughness: 0.45 });
    [-3.2, -1.5, 1.5, 3.2].forEach((offset) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(920, 0.2, 0.16), railMat);
      rail.position.set(0, 0.36, RAIL_Z + offset);
      this.scene.add(rail);
    });

    // Overhead Railway Electric Traction (OHE) steel portal masts & single batched wire call
    const oheMat = new THREE.MeshStandardMaterial({ color: 0x57534e, metalness: 0.55, roughness: 0.65 });
    const oheWireMat = new THREE.LineBasicMaterial({ color: 0x1c1917 });
    const oheVerts: number[] = [];
    for (let x = -220; x <= 220; x += 48) {
      const mastN = new THREE.Mesh(new THREE.BoxGeometry(0.26, 8.8, 0.26), oheMat);
      mastN.position.set(x, 4.4, RAIL_Z - 7.5);
      const mastS = mastN.clone();
      mastS.position.z = RAIL_Z + 7.5;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 15.6), oheMat);
      beam.position.set(x, 7.6, RAIL_Z);
      this.scene.add(mastN, mastS, beam);
      this.addSolidBox(x, RAIL_Z - 7.5, 0.28, 0.28);
      this.addSolidBox(x, RAIL_Z + 7.5, 0.28, 0.28);

      if (x < 220) {
        oheVerts.push(x, 6.2, RAIL_Z - 2.3, x + 48, 6.2, RAIL_Z - 2.3);
        oheVerts.push(x, 6.2, RAIL_Z + 2.3, x + 48, 6.2, RAIL_Z + 2.3);
      }
    }
    const oheGeo = new THREE.BufferGeometry();
    oheGeo.setAttribute('position', new THREE.Float32BufferAttribute(oheVerts, 3));
    this.scene.add(new THREE.LineSegments(oheGeo, oheWireMat));

    // Platform 1 & 2 sheds (weathered Indian Railways corrugated tin canopy)
    const platMat = new THREE.MeshStandardMaterial({ color: 0xa49684, roughness: 0.94 });
    const plat1 = new THREE.Mesh(new THREE.BoxGeometry(106, 1.05, 9), platMat);
    plat1.position.set(0, 0.5, RAIL_Z + 10);
    plat1.receiveShadow = true;
    this.scene.add(plat1);

    const tinTex = createCorrugatedTinTexture('#6b7280', 1.1, this.maxAnisotropy);
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(96, 0.35, 10.5),
      new THREE.MeshStandardMaterial({ map: tinTex, roughness: 0.78, metalness: 0.35 })
    );
    canopy.position.set(0, 6.2, RAIL_Z + 10);
    canopy.castShadow = true;
    this.scene.add(canopy);

    for (let x = -40; x <= 40; x += 16) {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 5.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x3b6e9c, roughness: 0.62, metalness: 0.25 })
      );
      pillar.position.set(x, 3.4, RAIL_Z + 10);
      this.scene.add(pillar);
      this.addSolidCircle(x, RAIL_Z + 10, 0.34);
    }

    // Authentic Central Railway Jalgaon Junction facade (terracotta-red/cream/royal blue)
    const stationFacadeTex = createFacadeTexture('#efe4ce', '#9f2a22', 'heritage', this.maxAnisotropy);
    const stMain = new THREE.Mesh(
      new THREE.BoxGeometry(44, 9.2, 8.6),
      new THREE.MeshStandardMaterial({ map: stationFacadeTex, roughness: 0.84 })
    );
    stMain.position.set(0, 4.6, RAIL_Z + 18.8);
    stMain.castShadow = true;
    stMain.receiveShadow = true;
    this.scene.add(stMain);
    this.addSolidBox(0, RAIL_Z + 18.8, 22, 4.3);

    // Classic Indian Railways pitched blue-trimmed portico entrance
    const porticoRoof = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.55, 6.2),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 })
    );
    porticoRoof.position.set(0, 5.4, RAIL_Z + 25.0);
    const redBand = new THREE.Mesh(
      new THREE.BoxGeometry(44.4, 1.15, 8.9),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.78 })
    );
    redBand.position.set(0, 9.4, RAIL_Z + 18.8);
    const porticoPillarL = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 5.3, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xe7d9c4, roughness: 0.86 })
    );
    porticoPillarL.position.set(-6.5, 2.65, RAIL_Z + 27.4);
    const porticoPillarR = porticoPillarL.clone();
    porticoPillarR.position.x = 6.5;
    this.scene.add(porticoRoof, redBand, porticoPillarL, porticoPillarR);
    this.addSolidBox(-6.5, RAIL_Z + 27.4, 0.55, 0.55);
    this.addSolidBox(6.5, RAIL_Z + 27.4, 0.55, 0.55);

    // Iconic Indian Railways yellow station signboard
    const stSignTex = createSignboardTexture(
      'जळगाव जंक्शन',
      'JALGAON JUNCTION',
      '#facc15',
      '#111827',
      '#111827',
      this.maxAnisotropy
    );
    const stSign = new THREE.Mesh(
      new THREE.BoxGeometry(11.5, 2.9, 0.3),
      new THREE.MeshStandardMaterial({ map: stSignTex, roughness: 0.52 })
    );
    stSign.position.set(0, 10.6, RAIL_Z + 23.4);
    this.scene.add(stSign);

    // Concrete platform benches & foot overbridge
    const bridgeDeck = new THREE.Mesh(
      new THREE.BoxGeometry(5.5, 0.5, 28),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.45, roughness: 0.62 })
    );
    bridgeDeck.position.set(-22, 7.6, RAIL_Z);
    this.scene.add(bridgeDeck);
  }

  private buildMehrunLake() {
    const { x, z, rx, rz } = MEHRUN_LAKE_CENTER;

    // Surrounding stone promenade rim
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(rx + 6, rx + 8, 0.6, 36),
      new THREE.MeshStandardMaterial({ color: 0xc2b29a, roughness: 0.88 })
    );
    rim.scale.set(1, 1, rz / rx);
    rim.position.set(x, 0.15, z);
    rim.receiveShadow = true;
    this.scene.add(rim);

    // Water surface
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(rx, rx, 0.35, 36),
      new THREE.MeshPhysicalMaterial({
        color: 0x1e6f9f,
        roughness: 0.12,
        metalness: 0.25,
        clearcoat: 0.9,
        clearcoatRoughness: 0.1,
      })
    );
    water.scale.set(1, 1, rz / rx);
    water.position.set(x, 0.34, z);
    this.lakeWater = water;
    this.scene.add(water);

    // Ghat steps facing the city road
    for (let s = 0; s < 4; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(46, 0.26, 2.2),
        new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.85 })
      );
      step.position.set(x, 0.8 - s * 0.16, z - rz - 2 + s * 1.4);
      this.scene.add(step);
    }

    // Promenade lamp posts
    for (let i = -3; i <= 3; i++) {
      const lx = x + i * 18;
      const lz = z - rz - 6;
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.14, 4.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.35 })
      );
      pole.position.set(lx, 2.2, lz);
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 1.0 })
      );
      globe.position.set(lx, 4.5, lz);
      this.scene.add(pole, globe);
      this.addSolidCircle(lx, lz, 0.25);
    }

    // Scenic wooden rowboat & pink lotus clusters floating gently on Mehrun Lake
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.1, 0.55, 5.2),
      new THREE.MeshStandardMaterial({ color: 0x6b3f23, roughness: 0.85 })
    );
    hull.position.y = 0.28;
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.14, 0.6),
      new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.82 })
    );
    bench.position.set(0, 0.52, -0.4);
    boat.add(hull, bench);
    boat.position.set(x + 12, 0.35, z - 6);
    this.lakeBoat = boat;
    this.scene.add(boat);

    const padMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.8 });
    const lotusMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.55 });
    for (let l = 0; l < 10; l++) {
      const ang = (l / 10) * Math.PI * 2;
      const dist = rx * (0.45 + (l % 3) * 0.14);
      const lx = x + Math.cos(ang) * dist;
      const lz = z + Math.sin(ang) * dist * (rz / rx);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 8), padMat);
      pad.position.set(lx, 0.42, lz);
      const flower = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.36, 6), lotusMat);
      flower.position.set(lx, 0.58, lz);
      this.scene.add(pad, flower);
    }
  }

  private buildAll50Places() {
    const awningSaffron = new THREE.MeshStandardMaterial({
      map: createAwningTexture('#c2410c', '#ebe1d0', this.maxAnisotropy),
      roughness: 0.88,
    });
    const awningGreen = new THREE.MeshStandardMaterial({
      map: createAwningTexture('#166534', '#e5ebe4', this.maxAnisotropy),
      roughness: 0.88,
    });
    const awningGold = new THREE.MeshStandardMaterial({
      map: createAwningTexture('#a16207', '#ece5d0', this.maxAnisotropy),
      roughness: 0.88,
    });

    const brickMat = new THREE.MeshStandardMaterial({
      map: createUnfinishedBrickTexture(this.maxAnisotropy),
      roughness: 0.96,
      metalness: 0.0,
    });
    const blueTarpMat = new THREE.MeshStandardMaterial({
      map: createTarpaulinTexture('#1d4ed8', this.maxAnisotropy),
      roughness: 0.82,
    });
    const orangeTarpMat = new THREE.MeshStandardMaterial({
      map: createTarpaulinTexture('#c2410c', this.maxAnisotropy),
      roughness: 0.82,
    });
    const rustedTinMat = new THREE.MeshStandardMaterial({
      map: createCorrugatedTinTexture('#6b7280', 1.25, this.maxAnisotropy),
      roughness: 0.8,
      metalness: 0.25,
    });
    const blueTinMat = new THREE.MeshStandardMaterial({
      map: createCorrugatedTinTexture('#2c5282', 0.8, this.maxAnisotropy),
      roughness: 0.78,
      metalness: 0.28,
    });
    const clockFaceTex = createClockFaceTexture();
    const clockMat = new THREE.MeshStandardMaterial({ map: clockFaceTex, roughness: 0.55 });

    // Authentic local Jalgaon Marathi shop flex banners to clutter markets & streets
    const flexConfigs = [
      ['पाटील किराणा स्टोअर्स', 'WHOLESALE & RETAIL', '#7f1d1d', '#facc15', '#ffffff'],
      ['जय भवानी मोबाईल', 'REPAIR & RECHARGE', '#1e3a8a', '#fb923c', '#ffffff'],
      ['खानदेश ज्वेलर्स', 'PURE 22K GOLD', '#450a0a', '#facc15', '#fef3c7'],
      ['ओम साई मेडिकल', '24 HRS CHEMIST', '#14532d', '#ffffff', '#fde047'],
      ['श्री गणेश हार्डवेअर', 'PIPES & PAINTS', '#c2410c', '#ffffff', '#fef08a'],
      ['बालाजी कलेक्शन', 'SAREE & MENS WEAR', '#4c1d95', '#facc15', '#ffffff'],
      ['आकाश कोचिंग क्लासेस', '11TH · 12TH · JEE', '#facc15', '#b91c1c', '#111827'],
      ['शर्मा ट्रेडर्स', 'AGRO & HARDWARE', '#0c4a6e', '#fbbf24', '#ffffff'],
    ] as const;
    const flexMats = flexConfigs.map(
      ([mr, en, bg, acc, txt]) =>
        new THREE.MeshStandardMaterial({
          map: createFlexBoardTexture(mr, en, bg, acc, txt, this.maxAnisotropy),
          roughness: 0.58,
        })
    );

    const addMessyFlexCluster = (
      parent: THREE.Group,
      w: number,
      d: number,
      seed: number,
      density: number
    ) => {
      for (let f = 0; f < density; f++) {
        const fw = 3.2 + ((seed + f) % 3) * 0.9;
        const fh = 1.2 + ((seed + f) % 2) * 0.45;
        const mat = flexMats[(seed * 3 + f) % flexMats.length];
        const board = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.12), mat);
        const fx = -w * 0.36 + ((f * (w * 0.72)) / Math.max(1, density - 1));
        const fy = 4.2 + ((seed + f) % 3) * 1.45;
        board.position.set(fx, fy, d / 2 + 0.25 + (f % 2) * 0.14);
        board.rotation.z = ((seed + f) % 5 - 2) * 0.028; // slightly crooked real-world hanging!
        parent.add(board);
      }
      // Perpendicular projecting side sign (super classic Jalgaon bazaar look)
      if (density >= 2) {
        const proj = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 2.5), flexMats[(seed + 2) % flexMats.length]);
        proj.position.set(w * 0.44, 5.2, d / 2 + 1.15);
        parent.add(proj);
      }
    };

    JALGAON_PLACES.forEach((place, idx) => {
      if (place.style === 'lake') {
        const signTex = createSignboardTexture(place.marathi, place.name, '#0c4a6e', '#ffffff', '#f59e0b', this.maxAnisotropy);
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(8.5, 2.3, 0.25),
          new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.5 })
        );
        board.position.set(place.x, 4.2, place.z - 22);
        this.scene.add(board);
        return;
      }

      const group = new THREE.Group();
      group.position.set(place.x, 0, place.z);

      if (place.style === 'chowk') {
        // Real Jalgaon Tower Chowk / Shastri Tower style multi-tier clock tower & iron-railed island!
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(5.2, 5.8, 0.55, 16),
          new THREE.MeshStandardMaterial({ color: 0xb2a592, roughness: 0.92 })
        );
        base.position.y = 0.27;
        group.add(base);

        // Weathered yellow/black painted curb ring
        const rail = new THREE.Mesh(
          new THREE.TorusGeometry(4.9, 0.16, 6, 18),
          new THREE.MeshStandardMaterial({ color: 0xc29b38, roughness: 0.85 })
        );
        rail.rotation.x = Math.PI / 2;
        rail.position.y = 0.72;
        group.add(rail);

        const isTower = place.id.includes('tower') || place.id.includes('swatantra') || idx === 0;
        if (isTower) {
          const towerMat = new THREE.MeshStandardMaterial({ color: 0xdccbb2, roughness: 0.9 });
          const trimMat = new THREE.MeshStandardMaterial({ color: 0x8b4c39, roughness: 0.86 });

          const tier1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.2, 4.6), towerMat);
          tier1.position.y = 3.0;
          tier1.castShadow = true;
          const cornice1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.5, 5.2), trimMat);
          cornice1.position.y = 5.7;

          const tier2 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.8, 3.6), towerMat);
          tier2.position.y = 8.2;
          tier2.castShadow = true;
          const cornice2 = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.5, 4.3), trimMat);
          cornice2.position.y = 10.75;

          const belfry = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.2, 3.0), towerMat);
          belfry.position.y = 12.5;
          const dome = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.8, 4), trimMat);
          dome.rotation.y = Math.PI / 4;
          dome.position.y = 15.5;
          group.add(tier1, cornice1, tier2, cornice2, belfry, dome);

          // 4 Vintage Clock Faces facing all directions!
          const faceGeo = new THREE.CircleGeometry(0.95, 16);
          [
            [0, 12.5, 1.54, 0],
            [0, 12.5, -1.54, Math.PI],
            [1.54, 12.5, 0, Math.PI / 2],
            [-1.54, 12.5, 0, -Math.PI / 2],
          ].forEach(([cx, cy, cz, ry]) => {
            const cf = new THREE.Mesh(faceGeo, clockMat);
            cf.position.set(cx, cy, cz);
            cf.rotation.y = ry;
            group.add(cf);
          });
        } else {
          const pedestal = new THREE.Mesh(
            new THREE.CylinderGeometry(1.15, 1.55, 4.2, 10),
            new THREE.MeshStandardMaterial({ color: place.color, roughness: 0.88 })
          );
          pedestal.position.y = 2.4;
          pedestal.castShadow = true;
          group.add(pedestal);
          const finial = new THREE.Mesh(
            new THREE.SphereGeometry(0.82, 12, 10),
            new THREE.MeshStandardMaterial({ color: place.accentColor, metalness: 0.45, roughness: 0.42 })
          );
          finial.position.y = 4.9;
          group.add(finial);
        }
        this.addSolidCircle(place.x, place.z, isTower ? 5.1 : 1.75);
      } else if (place.style === 'garden') {
        // Dusty semi-arid park lawn + compound wall + realistic Neem/Banyan trees
        const lawn = new THREE.Mesh(
          new THREE.BoxGeometry(place.width, 0.16, place.depth),
          new THREE.MeshStandardMaterial({ color: 0x5c7244, roughness: 0.96 })
        );
        lawn.position.y = 0.08;
        lawn.receiveShadow = true;
        group.add(lawn);

        // Low painted brick park boundary curbing
        const wallMat = new THREE.MeshStandardMaterial({ color: 0xc2b29c, roughness: 0.92 });
        const frontW = new THREE.Mesh(new THREE.BoxGeometry(place.width * 0.4, 0.9, 0.5), wallMat);
        frontW.position.set(-place.width * 0.28, 0.45, place.depth / 2);
        const frontW2 = frontW.clone();
        frontW2.position.x = place.width * 0.28;
        group.add(frontW, frontW2);
        this.addSolidBox(place.x - place.width * 0.28, place.z + place.depth / 2, place.width * 0.2, 0.3);
        this.addSolidBox(place.x + place.width * 0.28, place.z + place.depth / 2, place.width * 0.2, 0.3);

        const gazeboBase = new THREE.Mesh(
          new THREE.CylinderGeometry(3.2, 3.6, 0.5, 8),
          new THREE.MeshStandardMaterial({ color: 0xd0c2ae, roughness: 0.88 })
        );
        gazeboBase.position.y = 0.3;
        group.add(gazeboBase);
        this.addSolidCircle(place.x, place.z, 2.9);

        const gazeboRoof = new THREE.Mesh(
          new THREE.ConeGeometry(4.0, 2.2, 8),
          rustedTinMat
        );
        gazeboRoof.position.y = 4.1;
        gazeboRoof.castShadow = true;
        group.add(gazeboRoof);

        for (let t = 0; t < 5; t++) {
          const tree = createTree(idx + t);
          const ang = (t / 5) * Math.PI * 2 + 0.4;
          const tx = Math.cos(ang) * (place.width * 0.35);
          const tz = Math.sin(ang) * (place.depth * 0.35);
          tree.position.set(tx, 0, tz);
          group.add(tree);
          this.addSolidCircle(place.x + tx, place.z + tz, 0.62);
        }
      } else if (place.style === 'temple') {
        // Authentic Maharashtrian Mandir with weathered stone plinth, Nagara Shikhara & marigold look
        const plinth = new THREE.Mesh(
          new THREE.BoxGeometry(place.width, 1.2, place.depth),
          new THREE.MeshStandardMaterial({ color: 0xccb9a0, roughness: 0.92 })
        );
        plinth.position.y = 0.6;
        plinth.receiveShadow = true;
        group.add(plinth);

        const sanctum = new THREE.Mesh(
          new THREE.BoxGeometry(place.width * 0.56, 6.2, place.depth * 0.56),
          new THREE.MeshStandardMaterial({ color: place.color, roughness: 0.84 })
        );
        sanctum.position.y = 4.2;
        sanctum.castShadow = true;
        group.add(sanctum);
        this.addSolidBox(place.x, place.z, place.width * 0.28, place.depth * 0.28);

        for (let tier = 0; tier < 5; tier++) {
          const s = 1 - tier * 0.16;
          const layer = new THREE.Mesh(
            new THREE.BoxGeometry(place.width * 0.5 * s, 1.9, place.depth * 0.5 * s),
            new THREE.MeshStandardMaterial({
              color: tier % 2 === 0 ? place.color : place.accentColor,
              roughness: 0.78,
            })
          );
          layer.position.y = 8.1 + tier * 1.75;
          layer.castShadow = true;
          group.add(layer);
        }

        const kalash = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 14, 12),
          new THREE.MeshStandardMaterial({ color: 0xe6a124, metalness: 0.85, roughness: 0.24 })
        );
        kalash.position.y = 17.5;
        group.add(kalash);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 3.8, 6),
          new THREE.MeshStandardMaterial({ color: 0xc27d16, metalness: 0.75 })
        );
        pole.position.set(1.2, 19.2, 0);
        const flag = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 1.1, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.85 })
        );
        flag.position.set(2.2, 20.4, 0);
        group.add(pole, flag);

        const rangoli = new THREE.Mesh(
          new THREE.PlaneGeometry(6.8, 6.8),
          new THREE.MeshBasicMaterial({ map: this.rangoliTex, transparent: true, depthWrite: false })
        );
        rangoli.rotation.x = -Math.PI / 2;
        rangoli.position.set(0, 1.24, place.depth * 0.36);
        group.add(rangoli);

        // Sacred peepal/banyan beside temple
        const templeTree = createTree(2);
        templeTree.position.set(place.width * 0.45, 0, place.depth * 0.25);
        group.add(templeTree);
        this.addSolidCircle(place.x + place.width * 0.45, place.z + place.depth * 0.25, 0.62);
      } else if (place.style === 'gate') {
        const archMat = new THREE.MeshStandardMaterial({ color: place.color, roughness: 0.88 });
        const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(4.2, place.height, 4.5), archMat);
        leftPillar.position.set(-place.width * 0.35, place.height / 2, 0);
        leftPillar.castShadow = true;
        const rightPillar = leftPillar.clone();
        rightPillar.position.x = place.width * 0.35;
        const beam = new THREE.Mesh(new THREE.BoxGeometry(place.width, 3.8, 4.8), archMat);
        beam.position.set(0, place.height - 1.5, 0);
        beam.castShadow = true;
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(place.width + 1.4, 1.2, 5.4),
          new THREE.MeshStandardMaterial({ color: place.accentColor, roughness: 0.8 })
        );
        crown.position.set(0, place.height + 0.8, 0);
        group.add(leftPillar, rightPillar, beam, crown);
        this.addSolidBox(place.x - place.width * 0.35, place.z, 2.1, 2.25);
        this.addSolidBox(place.x + place.width * 0.35, place.z, 2.1, 2.25);
      } else if (place.id === 'phule-market') {
        // Authentic Mahatma Phule Market: low-rise crowded produce sheds, rusted tin roofs & blue tadpatri tarps!
        const innerMat = new THREE.MeshStandardMaterial({
          map: createFacadeTexture('#b8a58c', '#6e5c48', 'bazaar', this.maxAnisotropy),
          roughness: 0.92,
        });
        const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(place.width * 0.9, 5.2, place.depth * 0.65), innerMat);
        baseBlock.position.set(0, 2.6, -place.depth * 0.14);
        baseBlock.castShadow = true;
        baseBlock.receiveShadow = true;
        group.add(baseBlock);
        this.addSolidBox(place.x, place.z - place.depth * 0.14, place.width * 0.45, place.depth * 0.325);

        // Long sloped corrugated tin market shed over open vendor corridor
        const tinShed = new THREE.Mesh(new THREE.BoxGeometry(place.width + 2.5, 0.32, place.depth * 0.52), rustedTinMat);
        tinShed.position.set(0, 4.8, place.depth * 0.28);
        tinShed.rotation.x = 0.22;
        tinShed.castShadow = true;
        group.add(tinShed);

        // Steel shed support poles + overflowing blue/orange plastic tarps
        for (let sx = -place.width * 0.45; sx <= place.width * 0.45; sx += 7.5) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.4, 6), brickMat);
          post.position.set(sx, 2.2, place.depth * 0.5);
          group.add(post);
          this.addSolidCircle(place.x + sx, place.z + place.depth * 0.5, 0.25);

          const tarp = new THREE.Mesh(
            new THREE.BoxGeometry(5.6, 0.12, 3.8),
            sx > 0 ? blueTarpMat : orangeTarpMat
          );
          tarp.position.set(sx, 3.25, place.depth * 0.6);
          tarp.rotation.x = 0.3;
          group.add(tarp);

          const clutter = createMessyStreetCluster(Math.round(Math.abs(sx)), this.shadowTex);
          clutter.position.set(sx, 0, place.depth * 0.58);
          group.add(clutter);
          this.addSolidCircle(place.x + sx, place.z + place.depth * 0.58, 0.95);
        }
        addMessyFlexCluster(group, place.width, place.depth, idx, 4);
      } else if (place.id === 'golani-market') {
        // Real Golani Market: sprawling multi-wing U-shaped concrete labyrinth with stacked shutters & messy banners!
        const golaniTex = createFacadeTexture('#d5cbb8', '#524b42', 'concrete', this.maxAnisotropy);
        const frontMat = new THREE.MeshStandardMaterial({ map: golaniTex, roughness: 0.9 });
        const mats = [brickMat, brickMat, frontMat, frontMat, frontMat, frontMat];

        const backWing = new THREE.Mesh(new THREE.BoxGeometry(place.width, place.height + 2.5, place.depth * 0.38), mats);
        backWing.position.set(0, (place.height + 2.5) / 2, -place.depth * 0.3);
        backWing.castShadow = true;
        backWing.receiveShadow = true;
        const leftWing = new THREE.Mesh(new THREE.BoxGeometry(place.width * 0.32, place.height, place.depth * 0.72), mats);
        leftWing.position.set(-place.width * 0.34, place.height / 2, place.depth * 0.14);
        leftWing.castShadow = true;
        const rightWing = new THREE.Mesh(new THREE.BoxGeometry(place.width * 0.32, place.height - 1.5, place.depth * 0.72), mats);
        rightWing.position.set(place.width * 0.34, (place.height - 1.5) / 2, place.depth * 0.14);
        rightWing.castShadow = true;
        group.add(backWing, leftWing, rightWing);
        this.addSolidBox(place.x, place.z - place.depth * 0.3, place.width * 0.5, place.depth * 0.19);
        this.addSolidBox(place.x - place.width * 0.34, place.z + place.depth * 0.14, place.width * 0.16, place.depth * 0.36);
        this.addSolidBox(place.x + place.width * 0.34, place.z + place.depth * 0.14, place.width * 0.16, place.depth * 0.36);

        // Overhanging tin sheds & blue tarp awnings lining the courtyard edge
        const tinL = new THREE.Mesh(new THREE.BoxGeometry(place.width * 0.34, 0.25, 3.8), blueTinMat);
        tinL.position.set(-place.width * 0.34, 3.8, place.depth * 0.56);
        tinL.rotation.x = 0.25;
        const tinR = new THREE.Mesh(new THREE.BoxGeometry(place.width * 0.34, 0.25, 3.8), rustedTinMat);
        tinR.position.set(place.width * 0.34, 3.8, place.depth * 0.56);
        tinR.rotation.x = 0.25;
        group.add(tinL, tinR);

        group.add(createRooftopClutter(place.width * 0.85, place.depth * 0.36, place.height + 2.5, idx));
        addMessyFlexCluster(group, place.width, place.depth, idx, 6);
      } else {
        // B.J. Market, Saraf Bazar, Khandesh Central, Colleges, Hospitals, Residential & Offices
        // Use weathered concrete/bazaar front & back with UNFINISHED RED-BRICK side walls!
        const facadeStyle =
          place.style === 'mall'
            ? 'modern'
            : place.style === 'bazaar'
            ? 'bazaar'
            : idx % 2 === 0
            ? 'concrete'
            : 'heritage';
        const facadeTex = createFacadeTexture(
          place.color,
          place.accentColor,
          facadeStyle,
          this.maxAnisotropy
        );
        const frontMat = new THREE.MeshStandardMaterial({
          map: facadeTex,
          roughness: facadeStyle === 'modern' ? 0.34 : 0.9,
          metalness: facadeStyle === 'modern' ? 0.42 : 0.02,
        });

        // Mix unfinished brick side walls on bazaar/residential/office buildings for real Jalgaon grit
        const sideMat = facadeStyle === 'modern' ? frontMat : brickMat;
        const multiMats = [sideMat, sideMat, new THREE.MeshStandardMaterial({ color: 0x7c766d, roughness: 0.95 }), sideMat, frontMat, frontMat];

        const building = new THREE.Mesh(
          new THREE.BoxGeometry(place.width, place.height, place.depth),
          multiMats
        );
        building.position.y = place.height / 2;
        building.castShadow = true;
        building.receiveShadow = true;
        group.add(building);
        this.addSolidBox(place.x, place.z, place.width * 0.5, place.depth * 0.5);

        // Weathered parapet
        const parapet = new THREE.Mesh(
          new THREE.BoxGeometry(place.width + 0.6, 1.0, place.depth + 0.6),
          new THREE.MeshStandardMaterial({ color: facadeStyle === 'modern' ? place.accentColor : 0x8f8578, roughness: 0.9 })
        );
        parapet.position.y = place.height + 0.45;
        group.add(parapet);

        // Concrete weather shades (chhajja) protruding across upper facade
        if (facadeStyle !== 'modern' && place.height >= 9) {
          const chhajja = new THREE.Mesh(
            new THREE.BoxGeometry(place.width * 0.96, 0.28, 1.35),
            new THREE.MeshStandardMaterial({ color: 0x9c9286, roughness: 0.94 })
          );
          chhajja.position.set(0, place.height * 0.56, place.depth / 2 + 0.55);
          group.add(chhajja);
        }

        // Authentic messy rooftop clutter: Sintex tanks, brick mumty cabin, DTH dish, hoarding frame
        if (place.width > 14 && place.depth > 12) {
          group.add(createRooftopClutter(place.width, place.depth, place.height, idx));
        }

        // Chaotic corrugated tin sheds, tarps & overlapping Marathi flex boards on markets & shops
        if (place.style === 'bazaar' || place.id === 'bj-market' || place.id === 'saraf-bazar') {
          const awningMat =
            idx % 5 === 0
              ? blueTinMat
              : idx % 5 === 1
              ? rustedTinMat
              : idx % 5 === 2
              ? awningSaffron
              : idx % 5 === 3
              ? awningGold
              : awningGreen;
          const awning = new THREE.Mesh(
            new THREE.BoxGeometry(place.width * 0.96, 0.22, 3.6),
            awningMat
          );
          awning.position.set(0, 3.75, place.depth / 2 + 1.55);
          awning.rotation.x = 0.26;
          awning.castShadow = true;
          group.add(awning);

          // Side crooked blue/orange plastic tarp extension (tadpatri)
          if (idx % 2 === 0) {
            const tarp = new THREE.Mesh(
              new THREE.BoxGeometry(place.width * 0.4, 0.14, 2.8),
              idx % 4 === 0 ? blueTarpMat : orangeTarpMat
            );
            tarp.position.set(-place.width * 0.26, 3.25, place.depth / 2 + 2.35);
            tarp.rotation.x = 0.34;
            group.add(tarp);
          }

          addMessyFlexCluster(group, place.width, place.depth, idx, place.id === 'bj-market' || place.id === 'saraf-bazar' ? 5 : 3);
        } else if (place.style !== 'mall') {
          // Occasional faded banner on regular commercial/college/office buildings
          addMessyFlexCluster(group, place.width, place.depth, idx, 2);
        } else {
          // Big faded billboard frame next to Khandesh Central Mall
          const bill = new THREE.Mesh(new THREE.BoxGeometry(place.width * 0.55, 4.2, 0.3), flexMats[2]);
          bill.position.set(place.width * 0.15, place.height + 2.5, place.depth / 2 + 0.35);
          group.add(bill);
        }
      }

      // Landmark bilingual Marathi + English signboard for every place (except station)
      if (place.id !== 'railway-station') {
        const signTex = createSignboardTexture(
          place.marathi,
          place.name,
          place.style === 'mall' ? '#0c4a6e' : '#1f1b18',
          '#fffbeb',
          place.accentColor,
          this.maxAnisotropy
        );
        const signW = Math.min(12.5, Math.max(6.2, place.width * 0.44));
        const signH = signW * 0.3;
        const signBoard = new THREE.Mesh(
          new THREE.BoxGeometry(signW, signH, 0.24),
          new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.52 })
        );
        const signY =
          place.style === 'chowk' || place.style === 'garden'
            ? place.id.includes('tower') || place.id.includes('swatantra') || idx === 0
              ? 6.4
              : 5.8
            : place.height + 2.35;
        signBoard.position.set(0, signY, place.depth * 0.48);
        group.add(signBoard);
      }

      this.scene.add(group);
    });
  }

  /**
   * Dense messy infill shophouses, unfinished brick buildings & narrow concrete apartments
   * filling empty gaps along Jalgaon roads so the city looks genuinely crowded & lived-in!
   */
  private buildInfillShophouses() {
    const palettes = [
      ['#d6c7b0', '#695f54'],
      ['#cbb79b', '#7c4d3a'],
      ['#b9c2c9', '#4f5d6b'],
      ['#d9c09a', '#8c6b3f'],
      ['#c9bfb2', '#57534e'],
      ['#d8d1c5', '#52616e'],
    ];
    const facadeMats = palettes.map(
      ([b, a], i) =>
        new THREE.MeshStandardMaterial({
          map: createFacadeTexture(b, a, i % 2 === 0 ? 'bazaar' : 'concrete', this.maxAnisotropy),
          roughness: 0.92,
        })
    );
    const brickMat = new THREE.MeshStandardMaterial({
      map: createUnfinishedBrickTexture(this.maxAnisotropy),
      roughness: 0.97,
    });
    const tinMat = new THREE.MeshStandardMaterial({
      map: createCorrugatedTinTexture('#64748b', 1.2, this.maxAnisotropy),
      roughness: 0.82,
      metalness: 0.25,
    });

    const isClear = (x: number, z: number, hw: number, hd: number) => {
      if (Math.abs(z - RAIL_Z) < 28 + hd) return false;
      if (
        Math.hypot(
          (x - MEHRUN_LAKE_CENTER.x) / (MEHRUN_LAKE_CENTER.rx + hw + 14),
          (z - MEHRUN_LAKE_CENTER.z) / (MEHRUN_LAKE_CENTER.rz + hd + 14)
        ) < 1.05
      ) {
        return false;
      }
      if (ROAD_X.some((rx) => Math.abs(x - rx) < 12 + hw)) return false;
      if (ROAD_Z.some((rz) => Math.abs(z - rz) < 12 + hd)) return false;
      return !JALGAON_PLACES.some(
        (p) => Math.abs(x - p.x) < p.width * 0.56 + hw + 4 && Math.abs(z - p.z) < p.depth * 0.56 + hd + 4
      );
    };

    let seed = 1;
    for (let x = -390; x <= 390; x += 30) {
      for (let z = -230; z <= 350; z += 32) {
        seed++;
        if (seed % 3 === 0) continue;
        const jx = x + ((seed * 17) % 10) - 5;
        const jz = z + ((seed * 23) % 10) - 5;
        const w = 11 + (seed % 4) * 2.5;
        const d = 10 + ((seed * 3) % 3) * 2.5;
        if (!isClear(jx, jz, w / 2, d / 2)) continue;

        const h = 6.2 + (seed % 4) * 3.1;
        const fMat = facadeMats[seed % facadeMats.length];
        const mats = [brickMat, brickMat, brickMat, brickMat, fMat, fMat];

        const house = new THREE.Group();
        house.position.set(jx, 0, jz);
        if (seed % 2 === 0) house.rotation.y = Math.PI / 2;

        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
        body.position.y = h / 2;
        body.receiveShadow = true;
        house.add(body);

        // Occasional tin lean-to shop overhang
        if (seed % 2 === 0) {
          const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.2, 2.5), tinMat);
          awning.position.set(0, 3.3, d / 2 + 1.15);
          awning.rotation.x = 0.25;
          house.add(awning);
        }

        // Sintex water tank on half of the shophouses
        if (seed % 2 === 1) {
          const tank = new THREE.Mesh(
            new THREE.CylinderGeometry(0.75, 0.75, 1.35, 8),
            new THREE.MeshStandardMaterial({ color: seed % 4 === 1 ? 0x171717 : 0x0f766e, roughness: 0.65 })
          );
          tank.position.set(w * 0.2, h + 0.68, -d * 0.15);
          house.add(tank);
        }

        this.scene.add(house);
        const rot90 = seed % 2 === 0;
        this.addSolidBox(jx, jz, (rot90 ? d : w) * 0.5, (rot90 ? w : d) * 0.5);
      }
    }
  }

  /**
   * Grounded messy Jalgaon roadside props: gunny sacks, vegetable crates, blue drums,
   * parked dusty bikes/scooters, municipal bins, concrete rubble & plastic tea stools.
   */
  private buildMessyRoadsideClutter() {
    let idx = 0;
    // Dense bazaar & market clutter
    for (let x = -140; x <= 140; x += 18) {
      if (ROAD_X.some((rx) => Math.abs(x - rx) < 10)) continue;
      [-110.2, -129.8, -68].forEach((z) => {
        const px = x + ((idx * 7) % 5) - 2;
        const prop = createMessyStreetCluster(idx++, this.shadowTex);
        prop.position.set(px, 0, z);
        prop.rotation.y = (idx * 0.9) % (Math.PI * 2);
        this.scene.add(prop);
        this.addSolidCircle(px, z, 1.05);
      });
    }
    // Scattered Station Road & Central Spine clutter
    for (let z = -210; z <= 190; z += 26) {
      if (Math.abs(z - RAIL_Z) < 16 || Math.abs(z % 120) < 14) continue;
      const side = idx % 2 === 0 ? 1 : -1;
      const px = side * 9.8;
      const prop = createMessyStreetCluster(idx++, this.shadowTex);
      prop.position.set(px, 0, z);
      prop.rotation.y = side > 0 ? Math.PI : 0;
      this.scene.add(prop);
      this.addSolidCircle(px, z, 1.05);
    }
  }

  private buildStreetFoodStalls() {
    this.foodStalls = STREET_SELLERS.map((s) => ({
      x: s.x,
      z: s.z,
      mr: s.marathi,
      en: s.stallTitle,
    }));
    this.sellerRigs = [];

    STREET_SELLERS.forEach((s, idx) => {
      const rig = createStreetSellerStall(
        {
          sellerName: s.sellerName,
          stallTitle: s.stallTitle,
          marathi: s.marathi,
          kind: s.kind,
          awningColor: s.awningColor,
          outfitColor: s.outfitColor,
          isFemale: s.isFemale,
          produceType: s.produceType,
        },
        idx + 1,
        this.maxAnisotropy,
        this.shadowTex
      );
      rig.root.position.set(s.x, 0, s.z);
      rig.root.rotation.y = s.rotY;
      this.scene.add(rig.root);
      this.sellerRigs.push({ seller: s, rig });
      const cosR = Math.abs(Math.cos(s.rotY));
      const sinR = Math.abs(Math.sin(s.rotY));
      const halfW = 1.4 * cosR + 0.85 * sinR;
      const halfD = 1.4 * sinR + 0.85 * cosR;
      this.addSolidBox(s.x, s.z, halfW, halfD);
    });
  }

  private buildVehicleStations() {
    JALGAON_PLACES.forEach((place) => {
      if (!place.hasVehicleStation || !place.vehicleTypes) return;
      const pad = createVehicleStationPad(place.vehicleTypes, this.maxAnisotropy, this.shadowTex);
      // Place station pad cleanly adjacent to each landmark
      const offsetZ = place.id === 'railway-station' ? 22 : place.id === 'mehrun-lake' ? -24 : place.depth / 2 + 7;
      pad.position.set(place.x + (place.id === 'railway-station' ? -24 : 0), 0, place.z + offsetZ);
      this.scene.add(pad);
    });
  }

  private buildCityTrees() {
    // Organic irregular Neem, Banyan, Peepal & Jalgaon Banana clumps lining streets & outskirts
    const treePositions: Array<[number, number]> = [];
    for (let coord = -320; coord <= 320; coord += 32) {
      ROAD_X.forEach((rx) => {
        if (Math.abs(coord) % 120 > 16) {
          treePositions.push([rx + 11.4, coord + ((coord * 3) % 7)]);
          treePositions.push([rx - 11.4, coord - ((coord * 5) % 6)]);
        }
      });
    }
    // Extra banana clumps near Mehrun Lake & Phule Market edges
    treePositions.push(
      [-86, -42],
      [-94, -46],
      [-158, 224],
      [-164, 240],
      [-82, 228],
      [-76, 250]
    );

    treePositions.forEach(([x, z], idx) => {
      if (Math.abs(z - RAIL_Z) < 18) return;
      if (
        Math.hypot(
          (x - MEHRUN_LAKE_CENTER.x) / MEHRUN_LAKE_CENTER.rx,
          (z - MEHRUN_LAKE_CENTER.z) / MEHRUN_LAKE_CENTER.rz
        ) < 1.15
      ) {
        return;
      }
      const blocked = JALGAON_PLACES.some(
        (p) => Math.abs(x - p.x) < p.width * 0.58 && Math.abs(z - p.z) < p.depth * 0.58
      );
      if (blocked) return;
      const tree = createTree(idx);
      tree.position.set(x, 0, z);
      tree.rotation.y = (idx * 1.7) % (Math.PI * 2);
      const scale = 0.88 + (idx % 4) * 0.1;
      tree.scale.setScalar(scale);
      this.scene.add(tree);
      this.addSolidCircle(x, z, 0.58 * scale);
    });
  }

  private buildTraffic() {
    const carColors = [0xf8fafc, 0x334155, 0xb91c1c, 0x0284c7, 0xd97706, 0x166534];
    const bikeColors = [0xdc2626, 0x111827, 0x1d4ed8, 0x0f766e];

    for (let i = 0; i < 24; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = i % 4 < 2 ? 1 : -1;
      const lanes = axis === 'x' ? ROAD_Z : ROAD_X;
      const baseRoad = lanes[i % lanes.length];
      const laneCoord = baseRoad + (dir === 1 ? 3.2 : -3.2);
      const pos = -320 + ((i * 53) % 640);

      let mesh: THREE.Group;
      let speed = 10;
      let type: VehicleType = 'car';
      const pick = i % 5;
      if (pick === 0 || pick === 4) {
        mesh = createAutoRickshaw(this.shadowTex);
        speed = 9.0 + (i % 3);
        type = 'auto';
      } else if (pick === 1) {
        mesh = createMotorcycle(this.shadowTex, bikeColors[i % bikeColors.length]);
        speed = 12.5 + (i % 3);
        type = 'bike';
      } else if (pick === 2) {
        mesh = createStBus(this.shadowTex);
        speed = 7.5 + (i % 2);
        type = 'car';
      } else {
        mesh = createCar(this.shadowTex, carColors[i % carColors.length]);
        speed = 11 + (i % 3) * 1.4;
        type = 'car';
      }

      if (axis === 'x') {
        mesh.position.set(pos, 0, laneCoord);
        mesh.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      } else {
        mesh.position.set(laneCoord, 0, pos);
        mesh.rotation.y = dir === 1 ? 0 : Math.PI;
      }

      this.scene.add(mesh);
      this.traffic.push({
        id: `t-${i}`,
        mesh,
        type,
        axis,
        laneCoord,
        dir,
        pos,
        speed,
        baseSpeed: speed,
        parked: false,
      });
    }

    // Parked bikes, autos, cars, SPORTS CARS & POLICE SUV right on the road (GTA-style!)
    const parkedSpots: Array<{ x: number; z: number; rot: number; type: 'bike' | 'auto' | 'car' | 'sports' | 'police' }> = [
      { x: 6, z: -202, rot: Math.PI * 0.7, type: 'bike' },
      { x: -7, z: -198, rot: Math.PI * 0.1, type: 'auto' },
      { x: 10, z: -186, rot: 0, type: 'car' },
      { x: 14, z: -196, rot: Math.PI, type: 'sports' },
      { x: 8, z: -115, rot: Math.PI / 2, type: 'auto' },
      { x: 24, z: -112, rot: -Math.PI / 2, type: 'bike' },
      { x: 84, z: -112, rot: Math.PI / 2, type: 'bike' },
      { x: 96, z: -112, rot: Math.PI / 2, type: 'auto' },
      { x: -86, z: -112, rot: 0, type: 'auto' },
      { x: -78, z: -112, rot: 0.3, type: 'bike' },
      { x: -76, z: -16, rot: Math.PI / 2, type: 'police' },
      { x: 7, z: -12, rot: Math.PI, type: 'bike' },
      { x: -9, z: 8, rot: 0, type: 'auto' },
      { x: 78, z: 112, rot: Math.PI / 2, type: 'auto' },
      { x: -116, z: 226, rot: 0.5, type: 'bike' },
      { x: -124, z: 224, rot: -0.4, type: 'car' },
      { x: -306, z: -64, rot: Math.PI / 2, type: 'sports' },
      { x: -310, z: 12, rot: 0, type: 'bike' },
      { x: -332, z: -36, rot: Math.PI / 2, type: 'sports' },
      { x: 382, z: 266, rot: Math.PI / 2, type: 'sports' },
      { x: 274, z: 268, rot: 0.2, type: 'car' },
    ];
    parkedSpots.forEach((ps, i) => {
      const mesh =
        ps.type === 'bike'
          ? createMotorcycle(this.shadowTex, bikeColors[i % bikeColors.length])
          : ps.type === 'auto'
          ? createAutoRickshaw(this.shadowTex)
          : ps.type === 'sports'
          ? createSportsCar(this.shadowTex, i % 2 === 0 ? 0xea580c : 0xdc2626)
          : ps.type === 'police'
          ? createPoliceCar(this.shadowTex)
          : createCar(this.shadowTex, carColors[i % carColors.length]);
      mesh.position.set(ps.x, 0, ps.z);
      mesh.rotation.y = ps.rot;
      this.scene.add(mesh);
      this.traffic.push({
        id: `p-${i}`,
        mesh,
        type: ps.type,
        axis: 'x',
        laneCoord: ps.z,
        dir: 1,
        pos: ps.x,
        speed: 0,
        baseSpeed: 0,
        parked: true,
      });
    });
  }

  private buildCrowds() {
    const outfits: IndianOutfitKind[] = [
      'nauvari_saree',
      'salwar_kameez',
      'kurta_pajama',
      'dhoti_kurta',
    ];

    // Dense crowds around key hubs (Golani, B.J., Phule, Station, Mehrun, Temples, ST Stand)
    const hubs = [
      { x: 92, z: -68, count: 10, r: 16 }, // Golani Market
      { x: 28, z: -68, count: 10, r: 16 }, // B.J. Market
      { x: -90, z: -68, count: 9, r: 16 }, // Phule Market
      { x: 0, z: -214, count: 10, r: 18 }, // Railway Station
      { x: 84, z: 108, count: 7, r: 15 }, // ST Stand
      { x: -120, z: 244, count: 8, r: 18 }, // Mehrun Lake
      { x: 36, z: 22, count: 6, r: 14 }, // Icchapurti Ganesh
      { x: 150, z: -18, count: 5, r: 13 }, // Saraf Bazar
      { x: 0, z: 0, count: 6, r: 14 }, // Swatantra Chowk
    ];

    let seed = 1;
    hubs.forEach((hub) => {
      for (let i = 0; i < hub.count; i++) {
        const outfit = outfits[(seed + i) % outfits.length];
        const rig = createIndianNpc(outfit, seed, this.shadowTex);
        const angle = (i / hub.count) * Math.PI * 2;
        const radius = 5 + (i % 4) * (hub.r / 4);
        rig.root.position.set(
          hub.x + Math.cos(angle) * radius,
          0,
          hub.z + Math.sin(angle) * radius
        );
        this.scene.add(rig.root);
        this.npcs.push({
          rig,
          anchorX: hub.x,
          anchorZ: hub.z,
          radius,
          angle,
          speed: 0.25 + ((seed * 17) % 10) * 0.035,
          walkPhase: seed * 1.3,
          outfit,
          hp: 100,
          downed: false,
          respawnTimer: 0,
        });
        seed++;
      }
    });
  }

  private buildPoliceUnits() {
    const patrols = [
      { x: -72, z: 0 },
      { x: 120, z: -120 },
      { x: -240, z: 0 },
    ];
    patrols.forEach((pt, idx) => {
      const mesh = createPoliceCar(this.shadowTex);
      mesh.position.set(pt.x, 0, pt.z);
      this.scene.add(mesh);
      this.policeUnits.push({
        mesh,
        x: pt.x,
        z: pt.z,
        rotY: idx * 1.4,
        patrolX: pt.x,
        patrolZ: pt.z,
        patrolAngle: idx * 2.1,
        speed: 10,
        hp: 140,
        respawnTimer: 0,
        fireCooldown: 1.5,
      });
    });
  }

  private buildSmartCityTech() {
    // 1. Sleek Elevated Jalgaon Smart Sky-Metro Viaduct & Glowing Glass Pod (runs E-W at z = -120)
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.6 });
    const railGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(820, 1.0, 4.6), deckMat);
    deck.position.set(0, 15.2, -120);
    const stripN = new THREE.Mesh(new THREE.BoxGeometry(820, 0.22, 0.22), railGlowMat);
    stripN.position.set(0, 15.65, -117.7);
    const stripS = stripN.clone();
    stripS.position.z = -122.3;
    this.scene.add(deck, stripN, stripS);

    for (let x = -360; x <= 360; x += 60) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 15.2, 8), deckMat);
      col.position.set(x + 14, 7.6, -129.5);
      this.scene.add(col);
      this.addSolidCircle(x + 14, -129.5, 1.15);
    }

    const metro = new THREE.Group();
    const mBody = new THREE.Mesh(
      new THREE.BoxGeometry(22, 2.9, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.55, roughness: 0.2 })
    );
    mBody.position.y = 1.65;
    const mGlass = new THREE.Mesh(
      new THREE.BoxGeometry(21.4, 1.25, 3.3),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, emissive: 0x0284c7, emissiveIntensity: 0.75, roughness: 0.1 })
    );
    mGlass.position.y = 1.95;
    const mBand = new THREE.Mesh(new THREE.BoxGeometry(22.1, 0.3, 3.32), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    mBand.position.y = 0.75;
    metro.add(mBody, mGlass, mBand);
    metro.position.set(this.skyMetroX, 15.6, -120);
    this.skyMetro = metro;
    this.scene.add(metro);

    // 2. Autonomous Delivery Drones cruising over key smart-city hubs
    const droneCenters = [
      { cx: -392, cz: 48, r: 22, y: 21, speed: 0.55 }, // Wagh Nagar Mansion
      { cx: 0, cz: 0, r: 30, y: 24, speed: 0.42 }, // Swatantra Chowk
      { cx: 206, cz: 92, r: 28, y: 22, speed: 0.48 }, // Khandesh Central Mall
      { cx: 392, cz: 286, r: 26, y: 20, speed: 0.6 }, // MIDC Tech Depot
      { cx: 92, cz: -86, r: 26, y: 23, speed: 0.46 }, // Golani Market
    ];
    droneCenters.forEach((dc, idx) => {
      const d = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.35, 1.1),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.75, roughness: 0.25 })
      );
      const led = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 6, 6),
        new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0x38bdf8 : 0x4ade80 })
      );
      led.position.y = -0.22;
      d.add(body, led);
      for (const [rx, rz] of [
        [-0.75, -0.75],
        [0.75, -0.75],
        [-0.75, 0.75],
        [0.75, 0.75],
      ]) {
        const rotor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.04, 8),
          new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.7 })
        );
        rotor.position.set(rx, 0.2, rz);
        d.add(rotor);
      }
      this.scene.add(d);
      this.drones.push({ mesh: d, ...dc, angle: idx * 1.25 });
    });

    // 3. Futuristic Smart-City LED Info Kiosks near major junctions
    const kioskMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.6, roughness: 0.25 });
    const screenMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });
    [
      [14, -186],
      [-14, 16],
      [-374, 58], // Outside Wagh Nagar Mansion!
      [186, 86],
      [355, 270],
    ].forEach(([kx, kz]) => {
      const k = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.2, 0.38), kioskMat);
      base.position.y = 1.6;
      const scr = new THREE.Mesh(new THREE.BoxGeometry(0.88, 2.0, 0.42), screenMat);
      scr.position.y = 1.9;
      k.add(base, scr);
      k.position.set(kx, 0, kz);
      this.scene.add(k);
      this.addSolidCircle(kx, kz, 0.65);
    });
  }

  private buildFriends() {
    CITY_FRIENDS.forEach((f, idx) => {
      const outfit: IndianOutfitKind = f.isFemale ? 'salwar_kameez' : idx % 2 === 0 ? 'kurta_pajama' : 'dhoti_kurta';
      const rig = createIndianNpc(outfit, idx + 41, this.shadowTex);
      // Add subtle teal glowing halo under friends so you spot them easily!
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.58, 0.72, 18),
        new THREE.MeshBasicMaterial({ color: 0x2dd4bf, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
      );
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.06;
      rig.root.add(halo);
      rig.root.position.set(f.x, 0, f.z);
      this.scene.add(rig.root);
      this.friends.push({
        def: f,
        rig,
        x: f.x,
        z: f.z,
        rotY: 0,
        walkPhase: idx * 0.9,
        following: false,
      });
    });
  }

  private buildEnterDoorMarkers() {
    ENTERABLE_BUILDINGS.forEach((def) => {
      const place = JALGAON_PLACES.find((p) => p.id === def.placeId);
      if (!place) return;
      const dz = place.depth / 2 + 2.4;
      const color =
        def.interiorId === 'gunshop'
          ? 0xf97316
          : def.interiorId === 'mansion'
          ? 0xfbbf24
          : def.interiorId === 'hospital'
          ? 0x10b981
          : def.interiorId === 'police'
          ? 0x3b82f6
          : 0x38bdf8;
      const hex = `#${color.toString(16).padStart(6, '0')}`;

      // Glowing floor entry ring
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.75, 2.45, 28),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(place.x, 0.1, place.z + dz);
      this.scene.add(ring);
      this.enterDoorRings.push(ring);

      // Tall unmistakable 3D glowing doorway portal arch + floating label
      const arch = new THREE.Group();
      const pillarMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 });
      const pillarGeo = new THREE.BoxGeometry(0.28, 4.4, 0.28);
      const leftP = new THREE.Mesh(pillarGeo, pillarMat);
      leftP.position.set(-2.05, 2.2, 0);
      const rightP = new THREE.Mesh(pillarGeo, pillarMat);
      rightP.position.set(2.05, 2.2, 0);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.36, 0.32), pillarMat);
      topBar.position.set(0, 4.45, 0);
      const curtain = new THREE.Mesh(
        new THREE.PlaneGeometry(3.8, 4.2),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
      );
      curtain.position.set(0, 2.1, 0);

      const labelText =
        def.interiorId === 'mansion'
          ? 'ENTER MANSION'
          : def.interiorId === 'gunshop'
          ? 'ENTER GUN SHOP'
          : def.interiorId === 'hospital'
          ? 'ENTER HOSPITAL'
          : def.interiorId === 'school'
          ? 'ENTER SCHOOL'
          : def.interiorId === 'police'
          ? 'ENTER POLICE HQ'
          : 'ENTER MALL';
      const sprite = createFloatingNameSprite(labelText, hex);
      sprite.position.set(0, 5.5, 0);
      sprite.scale.set(5.4, 1.35, 1);

      arch.add(leftP, rightP, topBar, curtain, sprite);
      arch.position.set(place.x, 0, place.z + place.depth / 2 + 1.0);
      this.scene.add(arch);
    });
  }

  private buildPickups() {
    const spots: Array<{ x: number; z: number; kind: 'cash' | 'armor' | 'health'; amount: number }> = [
      { x: 18, z: -182, kind: 'cash', amount: 150 },
      { x: -306, z: -90, kind: 'cash', amount: 250 }, // Ramanand Nagar
      { x: -318, z: 12, kind: 'armor', amount: 50 }, // Wagh Nagar
      { x: -378, z: -148, kind: 'cash', amount: 300 }, // Pimprala
      { x: 266, z: -190, kind: 'cash', amount: 250 }, // Tambapura
      { x: 104, z: -80, kind: 'cash', amount: 200 }, // Golani
      { x: 162, z: -26, kind: 'cash', amount: 350 }, // Saraf Bazar
      { x: -120, z: 238, kind: 'health', amount: 50 }, // Mehrun Lake
      { x: 378, z: 268, kind: 'cash', amount: 500 }, // MIDC Jalgaon
      { x: -272, z: 272, kind: 'cash', amount: 220 }, // Dadawadi
      { x: 24, z: 14, kind: 'armor', amount: 45 }, // Swatantra Chowk
      { x: 196, z: 76, kind: 'cash', amount: 300 }, // Khandesh Central
      { x: -212, z: 78, kind: 'health', amount: 60 }, // Civil Hospital
      { x: -332, z: -24, kind: 'armor', amount: 100 }, // Safehouse Garage
    ];
    spots.forEach((s) => {
      const mesh = createCashPickup(s.kind);
      mesh.position.set(s.x, 0, s.z);
      this.scene.add(mesh);
      this.pickups.push({ mesh, ...s, respawnTimer: 0 });
    });
  }

  public setActiveEvent(eventId: CulturalEventId) {
    this.activeEventId = eventId;
    this.rebuildFestivalDecor(eventId);
  }

  private rebuildFestivalDecor(eventId: CulturalEventId) {
    while (this.festivalGroup.children.length > 0) {
      const child = this.festivalGroup.children.pop()!;
      this.festivalGroup.remove(child);
    }
    this.diyaLights = [];

    const event = CULTURAL_EVENTS.find((e) => e.id === eventId) || CULTURAL_EVENTS[0];
    this.festivalGroup.position.set(event.x, 0, event.z);

    // Grand Festival Pandal Archway
    const archMat = new THREE.MeshStandardMaterial({ color: event.primaryColor, roughness: 0.55 });
    const goldMat = new THREE.MeshStandardMaterial({
      color: event.secondaryColor,
      emissive: event.secondaryColor,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });

    const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 11, 10), archMat);
    pL.position.set(-10, 5.5, 18);
    const pR = pL.clone();
    pR.position.x = 10;
    const topArch = new THREE.Mesh(new THREE.BoxGeometry(22, 1.8, 1.6), archMat);
    topArch.position.set(0, 11, 18);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(23, 0.55, 2.0), goldMat);
    trim.position.set(0, 12.1, 18);
    this.festivalGroup.add(pL, pR, topArch, trim);

    // Glowing marigold torans & festive banner
    const bannerTex = createSignboardTexture(
      event.marathi,
      event.name,
      event.primaryColor,
      '#fffbeb',
      '#facc15',
      this.maxAnisotropy
    );
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(16, 3.0, 0.28),
      new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.4 })
    );
    banner.position.set(0, 10.6, 18.95);
    this.festivalGroup.add(banner);

    // Large ceremonial Rangoli mandala
    const rangoli = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshBasicMaterial({ map: this.rangoliTex, transparent: true, depthWrite: false })
    );
    rangoli.rotation.x = -Math.PI / 2;
    rangoli.position.set(0, 0.14, 24);
    this.festivalGroup.add(rangoli);

    // Ring of glowing clay diyas / festival lamps
    const diyaMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
    });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const diya = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), diyaMat);
      diya.position.set(Math.cos(ang) * 14, 0.35, 20 + Math.sin(ang) * 11);
      this.festivalGroup.add(diya);
      this.diyaLights.push(diya);
    }

    // Extra floating Diwali diyas on Mehrun Lake if Deepotsav
    if (eventId === 'diwali_deepotsav') {
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2;
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), diyaMat);
        lamp.position.set(
          Math.cos(ang) * (20 + (i % 4) * 10),
          0.62,
          26 + Math.sin(ang) * (14 + (i % 3) * 8)
        );
        this.festivalGroup.add(lamp);
        this.diyaLights.push(lamp);
      }
    }
  }

  public setTimeOfDay(mode: TimeOfDay) {
    this.currentTimeOfDay = mode;
    let lampEmissive = 0.4;
    let beamOpacity = 0.0;

    if (mode === 'morning') {
      this.scene.background = new THREE.Color(0xdccfbc);
      this.fog.color.setHex(0xe2d4bf);
      this.fog.density = 0.0029;
      this.sunLight.color.setHex(0xffe9c2);
      this.sunLight.intensity = 1.65;
      this.sunLight.position.set(160, 140, 90);
      this.hemiLight.color.setHex(0xcbd6de);
      this.hemiLight.groundColor.setHex(0x886d4f);
      this.hemiLight.intensity = 0.78;
      this.skyMaterial.uniforms.uTopColor.value.setHex(0x6e95b8);
      this.skyMaterial.uniforms.uHorizonColor.value.setHex(0xe9dac2);
      this.skyMaterial.uniforms.uSunColor.value.setHex(0xfff1c4);
      this.skyMaterial.uniforms.uSunDir.value.set(0.6, 0.45, 0.35).normalize();
    } else if (mode === 'afternoon') {
      this.scene.background = new THREE.Color(0xd7d4c8);
      this.fog.color.setHex(0xdfd0b7);
      this.fog.density = 0.0032;
      this.sunLight.color.setHex(0xffe0aa);
      this.sunLight.intensity = 1.85;
      this.sunLight.position.set(120, 220, 110);
      this.hemiLight.color.setHex(0xbfd0dc);
      this.hemiLight.groundColor.setHex(0x8e6f4a);
      this.hemiLight.intensity = 0.74;
      this.skyMaterial.uniforms.uTopColor.value.setHex(0x5b8ab5);
      this.skyMaterial.uniforms.uHorizonColor.value.setHex(0xe4d5bc);
      this.skyMaterial.uniforms.uSunColor.value.setHex(0xffeab3);
      this.skyMaterial.uniforms.uSunDir.value.set(0.38, 0.65, 0.36).normalize();
    } else if (mode === 'sunset') {
      this.scene.background = new THREE.Color(0xf2b583);
      this.fog.color.setHex(0xe8a87c);
      this.fog.density = 0.003;
      this.sunLight.color.setHex(0xff9b52);
      this.sunLight.intensity = 1.65;
      this.sunLight.position.set(-220, 62, 120);
      this.hemiLight.color.setHex(0xffcfa3);
      this.hemiLight.groundColor.setHex(0x5d4037);
      this.hemiLight.intensity = 0.62;
      this.skyMaterial.uniforms.uTopColor.value.setHex(0x4a3b6b);
      this.skyMaterial.uniforms.uHorizonColor.value.setHex(0xf49d64);
      this.skyMaterial.uniforms.uSunColor.value.setHex(0xffcf70);
      this.skyMaterial.uniforms.uSunDir.value.set(-0.78, 0.16, 0.42).normalize();
      lampEmissive = 1.8;
      beamOpacity = 0.12;
    } else {
      this.scene.background = new THREE.Color(0x131b2b);
      this.fog.color.setHex(0x162033);
      this.fog.density = 0.0034;
      this.sunLight.color.setHex(0x8bb4e8);
      this.sunLight.intensity = 0.62;
      this.sunLight.position.set(-100, 180, -80);
      this.hemiLight.color.setHex(0x3a527a);
      this.hemiLight.groundColor.setHex(0x1e1916);
      this.hemiLight.intensity = 0.46;
      this.skyMaterial.uniforms.uTopColor.value.setHex(0x0b1021);
      this.skyMaterial.uniforms.uHorizonColor.value.setHex(0x1e2c4a);
      this.skyMaterial.uniforms.uSunColor.value.setHex(0xbad4ff);
      this.skyMaterial.uniforms.uSunDir.value.set(-0.4, 0.52, -0.35).normalize();
      lampEmissive = 2.6;
      beamOpacity = 0.22;
    }

    this.streetLampMats.forEach((m) => {
      m.emissiveIntensity = lampEmissive;
    });
    this.headlightBeams.forEach((b) => {
      const mat = b.material as THREE.MeshBasicMaterial;
      mat.opacity = beamOpacity;
    });
  }

  private syncFpCockpitVisibility() {
    const isFp = this.cameraMode === 'first';
    this.fpHands.root.visible = isFp;
    this.fpHands.steeringBar.visible = isFp && this.vehicle !== 'walk';
    this.fpHands.bikeCockpit.visible = isFp && this.vehicle === 'bike';
    this.fpHands.autoCockpit.visible = isFp && this.vehicle === 'auto';
    this.fpHands.carCockpit.visible = isFp && this.vehicle === 'car';
  }

  public setVehicle(v: VehicleType) {
    // If exiting a road vehicle we boarded, park it right here on the road!
    if (v === 'walk' && this.activeBoardedVehicle) {
      this.activeBoardedVehicle.mesh.visible = true;
      this.activeBoardedVehicle.mesh.position.set(this.px, 0, this.pz);
      this.activeBoardedVehicle.mesh.rotation.y = this.pRotY;
      this.activeBoardedVehicle.parked = true;
      this.activeBoardedVehicle.speed = 0;
      this.activeBoardedVehicle = null;
      // Step slightly to the left of parked bike/auto/car
      this.px += Math.cos(this.pRotY) * 1.8;
      this.pz -= Math.sin(this.pRotY) * 1.8;
    }

    this.vehicle = v;
    const isFp = this.cameraMode === 'first';
    this.playerRig.root.visible = !isFp && v === 'walk';
    this.playerBikeMesh.visible = !isFp && v === 'bike';
    this.playerCarMesh.visible = !isFp && v === 'car';
    this.playerAutoMesh.visible = !isFp && v === 'auto';
    this.playerSportsMesh.visible = !isFp && v === 'sports';
    this.playerPoliceMesh.visible = !isFp && v === 'police';
    this.syncFpCockpitVisibility();
    if (v !== 'walk') this.isScoped = false;
    this.syncWeaponVisuals();
    if (v === 'car' || v === 'sports' || v === 'police') this.camDist = this.cameraPreset === 'far' ? 19 : 13.8;
    else if (v === 'bike' || v === 'auto') this.camDist = this.cameraPreset === 'far' ? 15.5 : 11.0;
    else this.camDist = this.cameraPreset === 'far' ? 13.5 : 9.0;
    this.vehicleHealth = 100;
    this.pSpeed = 0;
  }

  public setCameraMode(mode: 'third' | 'first') {
    this.cameraMode = mode;
    this.cameraPreset = mode === 'first' ? 'first' : 'third';
    const isFp = mode === 'first';
    if (isFp) {
      this.fpYaw = this.pRotY;
      this.fpTargetYaw = this.pRotY;
      this.fpPitch = 0;
      this.fpTargetPitch = 0;
    }
    this.syncFpCockpitVisibility();
    this.syncWeaponVisuals();
    this.playerRig.root.visible = !isFp && this.vehicle === 'walk';
    this.playerBikeMesh.visible = !isFp && this.vehicle === 'bike';
    this.playerCarMesh.visible = !isFp && this.vehicle === 'car';
    this.playerAutoMesh.visible = !isFp && this.vehicle === 'auto';
    this.playerSportsMesh.visible = !isFp && this.vehicle === 'sports';
    this.playerPoliceMesh.visible = !isFp && this.vehicle === 'police';
  }

  public cycleCameraPreset(): CameraPreset {
    if (this.cameraPreset === 'third') {
      this.cameraPreset = 'far';
      this.cameraMode = 'third';
      this.camDist = this.vehicle === 'walk' ? 14 : 18.5;
      this.setCameraMode('third');
      this.cameraPreset = 'far';
      return 'far';
    }
    if (this.cameraPreset === 'far') {
      this.setCameraMode('first');
      return 'first';
    }
    this.setCameraMode('third');
    return 'third';
  }

  public resetFirstPersonLook() {
    this.fpTargetYaw = this.pRotY;
    this.fpTargetPitch = 0;
    this.camTargetYaw = 0;
    this.camTargetPitch = 0.28;
  }

  public nudgeFirstPersonLook(dyaw: number, dpitch = 0) {
    if (this.cameraMode === 'first') {
      this.fpTargetYaw += dyaw;
      this.fpTargetPitch = THREE.MathUtils.clamp(this.fpTargetPitch + dpitch, -1.18, 1.18);
      this.lastFpDragTime = performance.now();
    } else {
      this.camTargetYaw += dyaw;
      this.camTargetPitch = THREE.MathUtils.clamp(this.camTargetPitch + dpitch, -0.08, 1.24);
    }
  }

  public toggleHandZoom(): boolean {
    this.fpZoomed = !this.fpZoomed;
    this.fpTargetFov = this.fpZoomed ? 48 : 72;
    return this.fpZoomed;
  }

  public triggerHandGesture(kind: 'buy' | 'wave' = 'buy') {
    this.fpGestureKind = kind;
    this.fpGestureTimer = kind === 'wave' ? 0.95 : 0.65;
  }

  public toggleCameraMode(): 'third' | 'first' {
    const next = this.cameraMode === 'third' ? 'first' : 'third';
    this.setCameraMode(next);
    return next;
  }

  private findNearestRoadVehicle(maxDist: number): TrafficActor | null {
    let best: TrafficActor | null = null;
    let bestDist = maxDist;
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      if (!t.mesh.visible) continue;
      const d = Math.hypot(this.px - t.mesh.position.x, this.pz - t.mesh.position.z);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    return best;
  }

  public boardNearestRoadVehicle(): VehicleType | null {
    const target = this.findNearestRoadVehicle(8.5);
    if (!target) return null;
    const wasMoving = !target.parked || target.type === 'police';
    target.mesh.visible = false;
    this.activeBoardedVehicle = target;
    this.px = target.mesh.position.x;
    this.pz = target.mesh.position.z;
    this.pRotY = target.mesh.rotation.y;
    this.fpTargetYaw = this.pRotY;
    this.fpYaw = this.pRotY;
    this.setVehicle(target.type);
    this.audio.playHorn(target.type);
    if (wasMoving) {
      this.addWanted(target.type === 'police' ? 2 : 1, target.type === 'police' ? 'Stole Police SUV!' : 'Carjacking!');
    }
    return target.type;
  }

  public teleportToPlace(place: JalgaonPlace) {
    const offsetZ =
      place.style === 'lake'
        ? -28
        : place.id === 'railway-station'
        ? 28
        : place.depth / 2 + 12;
    const safe = this.resolveWorldCollisions(place.x, place.z + offsetZ, this.getEntityRadius(), false);
    this.px = safe.x;
    this.pz = safe.z;
    this.pRotY = Math.PI;
    this.fpTargetYaw = Math.PI;
    this.fpYaw = Math.PI;
    this.pSpeed = 0;
    this.playerRoot.position.set(this.px, 0, this.pz);
    this.playerRoot.rotation.y = this.pRotY;
    this.setWaypoint(place);
    this.emitVoiceForPlace(place);
  }

  public setWaypoint(place: JalgaonPlace | null) {
    this.targetPlace = place;
    if (place) {
      this.waypointBeam.position.set(place.x, 0, place.z);
      this.waypointBeam.visible = true;
    } else {
      this.waypointBeam.visible = false;
    }
  }

  public boostEnergy(amount: number) {
    this.energy = Math.min(100, this.energy + amount);
  }

  public setTouchInput(x: number, y: number) {
    this.touchMove.x = THREE.MathUtils.clamp(x, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(y, -1, 1);
  }

  public setSprintInput(active: boolean) {
    this.touchSprint = active;
  }

  public setGasInput(active: boolean) {
    this.touchGas = active;
  }

  public setBrakeInput(active: boolean) {
    this.touchBrake = active;
  }

  public cycleVehicle(): VehicleType {
    // If walking near a real bike/auto/car/sports/police on the road, hijack THAT exact vehicle GTA-style!
    if (this.vehicle === 'walk') {
      const boarded = this.boardNearestRoadVehicle();
      if (boarded) return boarded;
    }
    const order: VehicleType[] = ['walk', 'bike', 'auto', 'car', 'sports', 'police'];
    const next = order[(order.indexOf(this.vehicle) + 1) % order.length];
    this.setVehicle(next);
    if (next !== 'walk') this.audio.playHorn(next);
    return next;
  }

  public addWanted(stars: number, reason?: string) {
    const now = performance.now();
    if (now - this.lastCrimeTime < 2200 && stars <= 1) return;
    this.lastCrimeTime = now;
    const prev = this.wantedLevel;
    this.wantedLevel = Math.min(5, this.wantedLevel + stars);
    this.wantedEvadeTimer = 14 + this.wantedLevel * 4;
    this.wantedEvading = false;
    if (this.wantedLevel > prev && reason) {
      this.callbacks.onBanner?.({
        title: `★`.repeat(this.wantedLevel) + ` WANTED`,
        subtitle: reason,
        tone: 'wanted',
      });
    }
  }

  public clearWanted() {
    this.wantedLevel = 0;
    this.wantedEvadeTimer = 0;
    this.wantedEvading = false;
    this.audio.updatePoliceSiren(false);
    this.policeChopper.visible = false;
  }

  public repairAndHeal() {
    this.health = 100;
    this.armor = 100;
    this.energy = 100;
    this.vehicleHealth = 100;
    this.audio.playPurchaseChime();
    this.callbacks.onBanner?.({
      title: 'REPAIRED & FULL ARMOR',
      subtitle: 'Pay-n-Spray service complete',
      tone: 'passed',
    });
  }

  public triggerJump() {
    if (this.vehicle === 'walk' && this.py <= 0.01) {
      this.pVelY = 9.2;
      this.isCrouching = false;
      this.audio.playJump();
    }
  }

  public toggleCrouch() {
    if (this.vehicle === 'walk') {
      this.isCrouching = !this.isCrouching;
    }
  }

  private isRangedWeapon(id: WeaponId = this.equippedWeapon): boolean {
    return id !== 'fists' && id !== 'baton';
  }

  private syncWeaponVisuals() {
    const showWeapon = this.vehicle === 'walk' && this.equippedWeapon !== 'fists';
    this.tpWeaponMeshes.forEach((mesh, id) => {
      mesh.visible = showWeapon && id === this.equippedWeapon && this.cameraMode !== 'first';
    });
    this.fpWeaponMeshes.forEach((mesh, id) => {
      mesh.visible = showWeapon && id === this.equippedWeapon && this.cameraMode === 'first' && !this.isScoped;
    });
    // Hide first-person hands slightly during scoped glass overlay so lens stays razor crisp
    this.fpHands.leftHand.visible = !this.isScoped || this.vehicle !== 'walk';
    this.fpHands.rightHand.visible = !this.isScoped || this.vehicle !== 'walk';
  }

  public setScoped(active: boolean) {
    if (active && (!this.isRangedWeapon() || this.vehicle !== 'walk')) {
      this.isScoped = false;
    } else {
      this.isScoped = active;
    }
    this.syncWeaponVisuals();
  }

  public toggleScope(): boolean {
    this.setScoped(!this.isScoped);
    return this.isScoped;
  }

  public setWeapon(id: WeaponId) {
    if (!this.ownedWeapons.has(id)) return;
    this.equippedWeapon = id;
    if (!this.isRangedWeapon(id)) this.isScoped = false;
    this.syncWeaponVisuals();
    this.callbacks.onWeaponChange?.(id);
  }

  public grantWeapon(id: WeaponId, ammoAdd: number) {
    this.ownedWeapons.add(id);
    this.equippedWeapon = id;
    if (ammoAdd > 0) this.ammo += ammoAdd;
    if (!this.isRangedWeapon(id)) this.isScoped = false;
    this.syncWeaponVisuals();
    this.callbacks.onWeaponChange?.(id);
  }

  public unlockAllWeaponsForPvp() {
    WEAPONS.forEach((w) => this.ownedWeapons.add(w.id));
    this.ammo = Math.max(this.ammo, 240);
    if (this.equippedWeapon === 'fists') {
      this.equippedWeapon = 'ak47';
    }
    this.syncWeaponVisuals();
    this.callbacks.onWeaponChange?.(this.equippedWeapon);
  }

  public spawnExternalTracer(x1: number, z1: number, x2: number, z2: number, color = 0xfef08a) {
    this.spawnTracer(x1, 1.38, z1, x2, 1.25, z2, color);
  }

  public applyPvpHealthUpdate(hp: number) {
    this.health = Math.max(0, Math.min(100, hp));
    this.cameraShake = Math.max(this.cameraShake, 0.45);
  }

  public reviveForPvp() {
    const arenaSpots = [
      { x: 0, z: -165 },
      { x: 64, z: -72 },
      { x: -64, z: -72 },
      { x: 112, z: 18 },
      { x: -112, z: 18 },
      { x: 0, z: 48 },
      { x: -250, z: 48 },
      { x: 186, z: 86 },
    ];
    const spot = arenaSpots[Math.floor(Math.random() * arenaSpots.length)];
    const safe = this.resolveWorldCollisions(spot.x, spot.z, this.getEntityRadius(), false);
    this.exitBuilding();
    this.setVehicle('walk');
    this.px = safe.x;
    this.pz = safe.z;
    this.pSpeed = 0;
    this.health = 100;
    this.armor = 100;
    this.energy = 100;
    this.ammo = Math.max(this.ammo, 180);
    this.isScoped = false;
    this.syncWeaponVisuals();
    this.playerRoot.position.set(this.px, 0, this.pz);
  }

  public addAmmo(amount: number) {
    this.ammo += amount;
  }

  public addArmor(amount: number) {
    this.armor = Math.min(100, this.armor + amount);
  }

  private spawnTracer(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x1, y1, z1),
      new THREE.Vector3(x2, y2, z2),
    ]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.14 });
  }

  private triggerThreeKillChase() {
    this.chaseTimerSec = 120; // Full 2-minute active police chase!
    this.wantedLevel = Math.max(this.wantedLevel, 3);
    this.wantedEvadeTimer = 120;
    this.wantedEvading = false;
    this.callbacks.onBanner?.({
      title: '3★ POLICE MANHUNT (2:00)',
      subtitle: '3 people defeated! Survive or escape for 2 minutes!',
      tone: 'wanted',
    });
  }

  public triggerAttack() {
    const now = performance.now();
    const spec = WEAPONS.find((w) => w.id === this.equippedWeapon) || WEAPONS[0];
    if (now - this.lastFireTime < spec.cooldownMs) return;

    const isRanged = this.isRangedWeapon(spec.id);
    if (isRanged && this.ammo <= 0) {
      this.callbacks.onBanner?.({
        title: 'OUT OF AMMO',
        subtitle: 'Visit Armory (Gun Shop) or press Q with fists',
        tone: 'wanted',
      });
      this.equippedWeapon = 'fists';
      this.isScoped = false;
      this.syncWeaponVisuals();
      this.callbacks.onWeaponChange?.('fists');
      return;
    }

    this.lastFireTime = now;
    if (isRanged) {
      this.ammo = Math.max(0, this.ammo - 1);
      this.muzzleFlashTimer = 0.065;
    }
    this.punchTimer = 0.24;
    this.triggerHandGesture('buy');
    this.audio.playGunshot(spec.id);
    if (isRanged) {
      const baseShake =
        spec.id === 'sniper' ? 0.6 : spec.id === 'shotgun' || spec.id === 'deagle' ? 0.48 : spec.id === 'ak47' || spec.id === 'lmg' ? 0.24 : 0.16;
      this.cameraShake = Math.max(this.cameraShake, this.isScoped ? baseShake * 0.55 : baseShake);
    }

    const viewYaw = this.cameraMode === 'first' ? this.fpYaw : this.pRotY;
    const dirX = Math.sin(viewYaw);
    const dirZ = Math.cos(viewYaw);
    const effectiveRange = isRanged && this.isScoped ? spec.range * 1.4 : spec.range;
    const endX = this.px + dirX * effectiveRange;
    const endZ = this.pz + dirZ * effectiveRange;

    if (isRanged) {
      this.spawnTracer(
        this.px + dirX * 0.65,
        1.38 + this.py,
        this.pz + dirZ * 0.65,
        endX,
        1.25,
        endZ,
        spec.id === 'sniper' ? 0x38bdf8 : spec.id === 'shotgun' ? 0xfbbf24 : 0xfef08a
      );
    }

    if (this.activeInterior) return;

    let hitSomething = false;
    const minDot = this.isScoped
      ? spec.id === 'shotgun'
        ? 0.86
        : spec.id === 'sniper'
        ? 0.965
        : 0.94
      : spec.id === 'shotgun'
      ? 0.72
      : 0.88;

    // 1. Check REMOTE MULTIPLAYER FRIENDS (Real-time Server-Authoritative PvP!)
    let hitRemoteId = '';
    let hitRemoteX = endX;
    let hitRemoteZ = endZ;
    let bestRemoteDist = Infinity;
    for (const [remoteId, actor] of this.remotePlayers.entries()) {
      if (actor.isDead) continue;
      const dx = actor.rig.root.position.x - this.px;
      const dz = actor.rig.root.position.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > effectiveRange) continue;
      if (isRanged) {
        const dot = (dx * dirX + dz * dirZ) / Math.max(0.01, dist);
        if (dot < (this.isScoped ? Math.min(0.95, minDot) : 0.86)) continue;
      }
      if (dist < bestRemoteDist) {
        bestRemoteDist = dist;
        hitRemoteId = remoteId;
        hitRemoteX = actor.rig.root.position.x;
        hitRemoteZ = actor.rig.root.position.z;
      }
    }
    if (hitRemoteId) {
      hitSomething = true;
      this.audio.playHitConfirm();
      this.callbacks.onPvpShot?.(hitRemoteId, spec.id, hitRemoteX, hitRemoteZ);
    } else if (isRanged) {
      this.callbacks.onPvpShot?.('', spec.id, endX, endZ);
    }

    // 2. Check NPC targets along forward cone / line
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (n.downed) continue;
      const dx = n.rig.root.position.x - this.px;
      const dz = n.rig.root.position.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > effectiveRange) continue;
      if (isRanged) {
        const dot = (dx * dirX + dz * dirZ) / Math.max(0.01, dist);
        if (dot < minDot) continue;
      }
      n.hp -= spec.damage * (spec.pellets ? 1.5 : 1) * (this.isScoped ? 1.25 : 1);
      hitSomething = true;
      this.audio.playHitConfirm();
      if (n.hp <= 0) {
        n.downed = true;
        n.respawnTimer = 35;
        n.rig.root.rotation.x = Math.PI / 2;
        n.rig.root.position.y = 0.22;
        this.civilianDefeats++;
        this.callbacks.onCashChange?.(75, 'Dropped ₹75');
        if (this.civilianDefeats % 3 === 0) {
          this.triggerThreeKillChase();
        } else if (this.wantedLevel === 0) {
          this.addWanted(1, `Wanted! (${this.civilianDefeats % 3}/3 alert)`);
        }
      }
      if (!spec.pellets || spec.pellets === 1) break;
    }

    // Check Police SUV / officer targets
    for (let i = 0; i < this.policeUnits.length; i++) {
      const cop = this.policeUnits[i];
      if (cop.respawnTimer > 0) continue;
      const dx = cop.x - this.px;
      const dz = cop.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > Math.max(spec.range, 5)) continue;
      if (isRanged) {
        const dot = (dx * dirX + dz * dirZ) / Math.max(0.01, dist);
        if (dot < 0.8) continue;
      }
      cop.hp -= spec.damage;
      hitSomething = true;
      this.audio.playHitConfirm();
      this.addWanted(2, 'Attacked Police Unit!');
      if (cop.hp <= 0) {
        cop.mesh.visible = false;
        cop.respawnTimer = 28;
        this.callbacks.onCashChange?.(200, 'Police Unit Disabled (+₹200)');
        this.callbacks.onBanner?.({ title: 'UNIT DISABLED', subtitle: '+₹200 bonus', tone: 'passed' });
      }
      break;
    }

    if (hitSomething && !isRanged) {
      this.cameraShake = Math.max(this.cameraShake, 0.28);
    }
  }

  public triggerPunch() {
    this.triggerAttack();
  }

  public enterBuilding(placeId: string): boolean {
    if (this.activeInterior) {
      if (this.activeInterior.def.placeId === placeId) return true;
      this.exitBuilding();
    }
    const def = ENTERABLE_BUILDINGS.find((b) => b.placeId === placeId);
    const place = JALGAON_PLACES.find((p) => p.id === placeId);
    if (!def || !place) return false;

    this.setVehicle('walk');
    const built = buildInteriorRoom(def, this.maxAnisotropy, this.shadowTex);
    while (this.interiorGroup.children.length > 0) {
      this.interiorGroup.remove(this.interiorGroup.children.pop()!);
    }
    this.interiorGroup.add(built.group);

    // Remember outdoor doorway coordinates if entered quickly from Phone/Map/Menu
    const distToDoor = Math.hypot(this.px - place.x, this.pz - (place.z + place.depth / 2 + 2.4));
    const returnX = distToDoor < 24 ? this.px : place.x;
    const returnZ = distToDoor < 24 ? this.pz : place.z + place.depth / 2 + 4.4;
    const returnRotY = distToDoor < 24 ? this.pRotY : 0;

    // Save outdoor sky/fog so rooms feel properly enclosed and richly lit
    this.savedOutdoorBg = this.scene.background instanceof THREE.Color ? this.scene.background.clone() : null;
    this.savedOutdoorFog = this.scene.fog;
    this.scene.background = new THREE.Color(def.interiorId === 'mansion' ? 0x1c1917 : 0x111827);
    this.scene.fog = null;

    // Hide outer city cleanly for crisp 60 FPS inside the building
    this.hiddenOutdoor = [];
    this.scene.children.forEach((child) => {
      if (
        child !== this.camera &&
        child !== this.playerRoot &&
        child !== this.interiorGroup &&
        child !== this.sunLight &&
        child !== this.sunLight.target &&
        child !== this.hemiLight &&
        child !== this.rimLight &&
        child.visible
      ) {
        child.visible = false;
        this.hiddenOutdoor.push(child);
      }
    });
    this.interiorGroup.visible = true;
    this.activeInterior = {
      def,
      built,
      returnX,
      returnZ,
      returnRotY,
    };
    this.px = built.spawnX;
    this.pz = built.spawnZ;
    this.pRotY = Math.PI;
    this.fpYaw = Math.PI;
    this.fpTargetYaw = Math.PI;
    this.camYaw = 0;
    this.camTargetYaw = 0;
    this.camPitch = 0.24;
    this.camTargetPitch = 0.24;
    this.pSpeed = 0;
    this.playerRoot.position.set(this.px, 0, this.pz);

    // Snap camera immediately inside the room so there's zero fly-through behind walls
    if (this.cameraMode !== 'first') {
      this.camera.position.set(
        THREE.MathUtils.clamp(this.px, -def.halfW + 1.0, def.halfW - 1.0),
        Math.min(def.height - 1.1, 3.2),
        THREE.MathUtils.clamp(this.pz + 4.4, -def.halfD + 1.0, def.halfD - 1.0)
      );
      this.camera.lookAt(this.px, 1.5, this.pz - 5);
    }

    this.audio.playDoorChime();
    this.callbacks.onBanner?.({
      title: def.title,
      subtitle: def.marathi,
      tone: 'district',
    });
    return true;
  }

  public exitBuilding(): boolean {
    if (!this.activeInterior) return false;
    const { returnX, returnZ, returnRotY } = this.activeInterior;
    this.interiorGroup.visible = false;
    while (this.interiorGroup.children.length > 0) {
      this.interiorGroup.remove(this.interiorGroup.children.pop()!);
    }
    this.hiddenOutdoor.forEach((obj) => {
      obj.visible = true;
    });
    this.hiddenOutdoor = [];
    if (this.savedOutdoorBg) {
      this.scene.background = this.savedOutdoorBg;
      this.savedOutdoorBg = null;
    }
    if (this.savedOutdoorFog) {
      this.scene.fog = this.savedOutdoorFog;
      this.savedOutdoorFog = null;
    }
    this.activeInterior = null;

    this.px = returnX;
    this.pz = returnZ;
    this.pRotY = returnRotY;
    this.pSpeed = 0;
    this.playerRoot.position.set(this.px, 0, this.pz);
    this.audio.playDoorChime();
    return true;
  }

  public setRadioStation(station: RadioStationId) {
    this.radioStation = station;
    this.audio.setRadioStation(station);
  }

  public cycleRadio(): RadioStationId {
    const order: RadioStationId[] = ['khandesh', 'bazaar', 'mehrun', 'highway', 'off'];
    const next = order[(order.indexOf(this.radioStation) + 1) % order.length];
    this.setRadioStation(next);
    return next;
  }

  public startMission(missionId: string) {
    const mission = GTA_MISSIONS.find((m) => m.id === missionId);
    if (!mission) return;
    this.activeMission = mission;
    this.missionCheckpointIdx = 0;
    const cpPlace = JALGAON_PLACES.find((p) => p.id === mission.checkpoints[0]);
    if (cpPlace) this.setWaypoint(cpPlace);
    if (mission.wantedOnStart) {
      this.addWanted(mission.wantedOnStart, `Police alerted — ${mission.title}`);
    }
    this.callbacks.onBanner?.({
      title: mission.title,
      subtitle: `Head to ${cpPlace?.name || 'checkpoint'} · Reward ₹${mission.reward}`,
      tone: 'district',
    });
  }

  public cancelMission() {
    this.activeMission = null;
    this.missionCheckpointIdx = 0;
    this.setWaypoint(null);
  }

  public respawnPlayer(busted: boolean) {
    this.clearWanted();
    this.health = 100;
    this.vehicleHealth = 100;
    this.pSpeed = 0;
    this.setVehicle('walk');
    const spot = busted
      ? JALGAON_PLACES.find((p) => p.id === 'city-kotwali-police')
      : JALGAON_PLACES.find((p) => p.id === 'civil-hospital');
    if (spot) {
      const safe = this.resolveWorldCollisions(spot.x, spot.z + spot.depth / 2 + 12, 0.6, false);
      this.px = safe.x;
      this.pz = safe.z;
      this.pRotY = Math.PI;
    }
    this.callbacks.onCashChange?.(-200, busted ? 'Police Bail Fine' : 'Hospital Fee');
    this.callbacks.onBanner?.({
      title: busted ? 'BUSTED' : 'WASTED',
      subtitle: busted ? 'Released at City Kotwali (-₹200)' : 'Recovered at Civil Hospital (-₹200)',
      tone: busted ? 'busted' : 'wasted',
    });
    if (busted && this.activeMission) this.cancelMission();
  }

  public triggerInteract() {
    const interaction = this.computeNearbyInteraction();
    if (!interaction) {
      this.triggerHandGesture('wave');
      return;
    }
    this.triggerHandGesture('buy');
    if (interaction.type === 'road_vehicle') {
      this.boardNearestRoadVehicle();
      return;
    }
    if (interaction.type === 'enter_building' && interaction.placeId) {
      this.enterBuilding(interaction.placeId);
      return;
    }
    if (interaction.type === 'exit_building') {
      this.exitBuilding();
      return;
    }
    if (interaction.type === 'hospital_heal') {
      this.health = 100;
      this.armor = 100;
      this.audio.playCashPickup();
      this.callbacks.onCashChange?.(-100, 'Civil Hospital Full Treatment');
      this.callbacks.onBanner?.({ title: 'FULL HEALTH', subtitle: 'Discharged at 100% HP & Armor', tone: 'passed' });
      return;
    }
    if (interaction.type === 'mansion_bed') {
      this.health = 100;
      this.armor = 100;
      this.energy = 100;
      this.clearWanted();
      this.audio.playMissionPassed();
      this.callbacks.onBanner?.({ title: 'HOME SWEET HOME', subtitle: 'Healed, Saved & Stars Cleared!', tone: 'passed' });
      return;
    }
    if (interaction.type === 'friend_npc' && interaction.friendId) {
      const f = this.friends.find((fr) => fr.def.id === interaction.friendId);
      if (f) {
        f.following = !f.following;
        this.audio.playCashPickup();
        this.callbacks.onBanner?.({
          title: f.following ? `${f.def.name} JOINED!` : `${f.def.name} STAYING`,
          subtitle: f.following ? f.def.greetingEnglish : 'Will wait here for you',
          tone: 'friend',
        });
        this.callbacks.onVoiceSubtitle({
          id: this.subtitleSeq++,
          speaker: f.def.name,
          marathi: f.def.greetingMarathi,
          english: f.def.greetingEnglish,
          source: 'friend',
        });
      }
      return;
    }
    if (interaction.type === 'garage') {
      this.repairAndHeal();
      this.clearWanted();
      return;
    }
    this.callbacks.onInteractRequest(interaction);
  }

  public triggerHorn() {
    this.audio.playHorn(this.vehicle === 'walk' ? 'auto' : this.vehicle);
  }

  public syncRemotePlayers(players: RemotePlayer[]) {
    const ids = new Set(players.map((p) => p.id));
    for (const [id, actor] of this.remotePlayers.entries()) {
      if (!ids.has(id)) {
        this.scene.remove(actor.rig.root);
        if (actor.vehicleMesh) this.scene.remove(actor.vehicleMesh);
        this.remotePlayers.delete(id);
      }
    }
    players.forEach((p) => this.upsertRemotePlayer(p));
  }

  public upsertRemotePlayer(p: RemotePlayer) {
    let actor = this.remotePlayers.get(p.id);
    if (!actor) {
      const rig = createPlayerCharacter(this.shadowTex, p.name);
      const weaponMeshes = new Map<WeaponId, THREE.Group>();
      (
        ['baton', 'pistol', 'deagle', 'uzi', 'smg', 'shotgun', 'ak47', 'm4a1', 'scar', 'sniper', 'lmg'] as const
      ).forEach((wId) => {
        const wm = createWeaponMesh(wId);
        wm.visible = false;
        rig.weaponMount?.add(wm);
        weaponMeshes.set(wId, wm);
      });
      rig.root.position.set(p.x, 0, p.z);
      this.scene.add(rig.root);
      actor = {
        rig,
        weaponMeshes,
        vehicleMesh: null,
        vehicleType: 'walk',
        weapon: p.weapon || 'fists',
        isDead: Boolean(p.isDead),
        targetX: p.x,
        targetZ: p.z,
        targetRotY: p.rotY,
        speed: p.speed,
        walkPhase: 0,
        name: p.name,
      };
      this.remotePlayers.set(p.id, actor);
    }

    actor.targetX = p.x;
    actor.targetZ = p.z;
    actor.targetRotY = p.rotY;
    actor.speed = p.speed;
    if (p.weapon) actor.weapon = p.weapon;
    if (typeof p.isDead === 'boolean') actor.isDead = p.isDead;

    // Show equipped weapon in remote friend's right hand & aiming stance!
    actor.weaponMeshes.forEach((m, id) => {
      m.visible = !actor!.isDead && p.vehicle === 'walk' && id === actor!.weapon;
    });
    if (actor.isDead) {
      actor.rig.root.rotation.x = Math.PI / 2;
      actor.rig.root.position.y = 0.25;
    } else {
      actor.rig.root.rotation.x = 0;
      actor.rig.root.position.y = 0;
      actor.rig.rightArm.rotation.x =
        actor.weapon !== 'fists' && actor.weapon !== 'baton' ? -1.46 : actor.weapon === 'baton' ? -0.58 : 0;
    }

    if (actor.vehicleType !== p.vehicle) {
      if (actor.vehicleMesh) {
        this.scene.remove(actor.vehicleMesh);
        actor.vehicleMesh = null;
      }
      actor.vehicleType = p.vehicle;
      if (p.vehicle === 'bike') {
        actor.vehicleMesh = createMotorcycle(this.shadowTex, 0x0284c7);
      } else if (p.vehicle === 'car') {
        actor.vehicleMesh = createCar(this.shadowTex, 0xd97706);
      } else if (p.vehicle === 'auto') {
        actor.vehicleMesh = createAutoRickshaw(this.shadowTex);
      } else if (p.vehicle === 'sports') {
        actor.vehicleMesh = createSportsCar(this.shadowTex, 0x2563eb);
      } else if (p.vehicle === 'police') {
        actor.vehicleMesh = createPoliceCar(this.shadowTex);
      }
      if (actor.vehicleMesh) {
        actor.vehicleMesh.position.set(p.x, 0, p.z);
        this.scene.add(actor.vehicleMesh);
      }
      actor.rig.root.visible = p.vehicle === 'walk';
    }
  }

  public removeRemotePlayer(id: string) {
    const actor = this.remotePlayers.get(id);
    if (!actor) return;
    this.scene.remove(actor.rig.root);
    if (actor.vehicleMesh) this.scene.remove(actor.vehicleMesh);
    this.remotePlayers.delete(id);
  }

  public emitVoiceForPlace(place: JalgaonPlace) {
    if (!place.voiceLine) return;
    const now = Date.now();
    const last = this.visitedVoiceCooldown.get(place.id) || 0;
    if (now - last < 22000) return;
    this.visitedVoiceCooldown.set(place.id, now);

    const sub: VoiceSubtitle = {
      id: this.subtitleSeq++,
      speaker: place.voiceLine.speaker,
      marathi: place.voiceLine.marathi,
      english: place.voiceLine.english,
      source: place.id === 'railway-station' ? 'station' : 'vendor',
    };
    this.callbacks.onVoiceSubtitle(sub);
    void this.audio.speakMarathi(place.voiceLine.marathi, {
      voice: place.category === 'heritage' ? 'Charon' : 'Puck',
    });
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    const el = this.renderer.domElement;
    // Prevent browser scroll/pinch/pull-to-refresh from hijacking or jamming free-look drags
    el.style.touchAction = 'none';
    el.style.userSelect = 'none';
    el.style.cursor = 'grab';
    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    window.addEventListener('blur', this.handlePointerCancelAll);
    el.addEventListener('wheel', this.handleWheel, { passive: true });
    el.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
    if (this.isRangedWeapon() && this.vehicle === 'walk') {
      this.toggleScope();
    }
  };

  private handleResize = () => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (
      document.activeElement?.tagName === 'INPUT' ||
      document.activeElement?.tagName === 'TEXTAREA'
    ) {
      return;
    }
    const key = e.key.toLowerCase();
    this.keys.add(key);

    if (key === 'h') {
      this.triggerHorn();
    } else if (key === 'e') {
      this.triggerInteract();
    } else if (key === 'f') {
      this.cycleVehicle();
    } else if (key === ' ') {
      e.preventDefault();
      this.triggerJump();
    } else if (key === 'q' || key === 'g') {
      this.triggerAttack();
    } else if (key === 'z') {
      if (this.isRangedWeapon() && this.vehicle === 'walk') {
        this.toggleScope();
      }
    } else if (key === 'control') {
      this.toggleCrouch();
    } else if (key === 'n') {
      this.cycleRadio();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private handlePointerDown = (e: PointerEvent) => {
    // Only claim the first non-UI canvas pointer for camera free-look so multi-touch joystick never fights it
    if (this.lookPointerId !== null) return;
    this.lookPointerId = e.pointerId;
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.renderer.domElement.style.cursor = 'grabbing';
    try {
      this.renderer.domElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic pointers
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.isDragging || e.pointerId !== this.lookPointerId) return;
    let dx = e.clientX - this.lastPointerX;
    let dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    // Guard against erratic jump spikes when a pointer re-enters
    if (Math.abs(dx) > 140 || Math.abs(dy) > 140) return;
    dx = THREE.MathUtils.clamp(dx, -90, 90);
    dy = THREE.MathUtils.clamp(dy, -90, 90);

    if (this.cameraMode === 'first') {
      // True silky 360° free look from the man's eyes/hands
      this.fpTargetYaw -= dx * 0.0068;
      this.fpTargetPitch = THREE.MathUtils.clamp(this.fpTargetPitch - dy * 0.0056, -1.18, 1.18);
      this.lastFpDragTime = performance.now();
    } else {
      // Free 360° orbit camera in 3rd-person view
      this.camTargetYaw -= dx * 0.0074;
      this.camTargetPitch = THREE.MathUtils.clamp(this.camTargetPitch + dy * 0.0058, -0.08, 1.24);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.lookPointerId !== null && e.pointerId !== this.lookPointerId) return;
    this.handlePointerCancelAll();
  };

  private handlePointerCancelAll = () => {
    this.isDragging = false;
    this.lookPointerId = null;
    this.renderer.domElement.style.cursor = 'grab';
  };

  private handleWheel = (e: WheelEvent) => {
    this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.008, 6.5, 28);
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private findNearestPlace(): { place: JalgaonPlace; dist: number } {
    let best = JALGAON_PLACES[0];
    let bestDist = Infinity;
    for (let i = 0; i < JALGAON_PLACES.length; i++) {
      const p = JALGAON_PLACES[i];
      const d = Math.hypot(this.px - p.x, this.pz - p.z);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return { place: best, dist: bestDist };
  }

  private computeNearbyInteraction(): NearbyInteraction | null {
    // Inside a big building interior
    if (this.activeInterior) {
      this.pickupRing.visible = false;
      const spots = this.activeInterior.built.spots;
      for (let i = 0; i < spots.length; i++) {
        const sp = spots[i];
        if (Math.hypot(this.px - sp.x, this.pz - sp.z) < sp.radius) {
          return {
            type: sp.type,
            title: sp.title,
            marathi: sp.marathi,
            actionLabel: sp.actionLabel,
          };
        }
      }
      return null;
    }

    // 0. Enterable Big Buildings (Wagh Nagar Mansion, Gun Shops, Hospital, School, Police HQ, Mall)
    for (let i = 0; i < ENTERABLE_BUILDINGS.length; i++) {
      const def = ENTERABLE_BUILDINGS[i];
      const pl = JALGAON_PLACES.find((p) => p.id === def.placeId);
      if (!pl) continue;
      const doorZ = pl.z + pl.depth / 2 + 2.4;
      if (Math.hypot(this.px - pl.x, this.pz - doorZ) < 9.8) {
        return {
          type: 'enter_building',
          title: def.title,
          marathi: def.marathi,
          actionLabel: `Enter ${def.interiorId === 'mansion' ? 'House' : def.interiorId === 'gunshop' ? 'Gun Shop' : 'Building'} (E)`,
          placeId: pl.id,
          interiorId: def.interiorId,
        };
      }
    }

    // 0b. AI Friend Companions (Invite / Dismiss)
    for (let i = 0; i < this.friends.length; i++) {
      const fr = this.friends[i];
      if (Math.hypot(this.px - fr.x, this.pz - fr.z) < 5.5) {
        return {
          type: 'friend_npc',
          title: `${fr.def.name} · ${fr.def.role}`,
          marathi: fr.def.marathi,
          actionLabel: fr.following ? 'Dismiss Friend (E)' : 'Invite to Squad (E)',
          friendId: fr.def.id,
        };
      }
    }

    // 1. Highest priority GTA-style: Board any nearby bike, auto-rickshaw, or car right on the road!
    if (this.vehicle === 'walk') {
      const roadVeh = this.findNearestRoadVehicle(8.2);
      if (roadVeh) {
        const label =
          roadVeh.type === 'bike'
            ? 'Ride Bike (E / F)'
            : roadVeh.type === 'auto'
            ? 'Board Auto (E / F)'
            : 'Drive Car (E / F)';
        const name =
          roadVeh.type === 'bike'
            ? 'Road Bike'
            : roadVeh.type === 'auto'
            ? 'Auto Rickshaw'
            : 'Road Car';
        this.pickupRing.position.set(roadVeh.mesh.position.x, 0.08, roadVeh.mesh.position.z);
        this.pickupRing.visible = true;
        return {
          type: 'road_vehicle',
          title: name,
          marathi: roadVeh.type === 'auto' ? 'रिक्षामध्ये बसा' : roadVeh.type === 'bike' ? 'बाईक चालवा' : 'कार चालवा',
          actionLabel: label,
          vehicleType: roadVeh.type,
        };
      }
    }

    // 2. Direct roadside street sellers (buy & purchase directly from hawkers/carts!)
    let bestSeller: StreetSeller | null = null;
    let bestSellerDist = 10.5;
    for (let i = 0; i < this.sellerRigs.length; i++) {
      const s = this.sellerRigs[i].seller;
      const d = Math.hypot(this.px - s.x, this.pz - s.z);
      if (d < bestSellerDist) {
        bestSellerDist = d;
        bestSeller = s;
      }
    }
    if (bestSeller) {
      this.pickupRing.position.set(bestSeller.x, 0.08, bestSeller.z);
      this.pickupRing.visible = true;
      return {
        type: 'street_seller',
        title: `${bestSeller.sellerName} · ${bestSeller.stallTitle}`,
        marathi: bestSeller.marathi,
        actionLabel: 'Buy & Purchase (E)',
        sellerId: bestSeller.id,
      };
    }

    this.pickupRing.visible = false;

    // 3. Festival pandal
    const activeEvent = CULTURAL_EVENTS.find((ev) => ev.id === this.activeEventId);
    if (activeEvent && Math.hypot(this.px - activeEvent.x, this.pz - activeEvent.z) < 34) {
      return {
        type: 'event',
        title: activeEvent.name,
        marathi: activeEvent.marathi,
        actionLabel: 'Join Festival (E)',
        eventId: activeEvent.id,
      };
    }

    // 4. Safehouse Garage, Vehicle Stations & Market Shops
    const { place, dist } = this.findNearestPlace();
    if (place.id === 'safehouse-garage' && dist < 26) {
      return {
        type: 'garage',
        title: 'Ramanand Safehouse Garage',
        marathi: 'रिपेअर + आर्मर + क्लिअर वॉन्टेड',
        actionLabel: 'Repair & Clear Stars (E)',
        placeId: place.id,
      };
    }
    if (place.hasVehicleStation && dist < 38) {
      return {
        type: 'vehicle_station',
        title: `${place.name} Vehicle Station`,
        marathi: 'वाहन स्थानक · बाईक / कार / रिक्षा',
        actionLabel: 'Get Vehicle (E)',
        placeId: place.id,
        vehicleOptions: place.vehicleTypes,
      };
    }
    if (place.category === 'market' && dist < 34) {
      return {
        type: 'vendor',
        title: place.name,
        marathi: place.marathi,
        actionLabel: 'Shop Market & Food (E)',
        placeId: place.id,
      };
    }
    if (dist < 28) {
      return {
        type: 'place',
        title: place.name,
        marathi: place.marathi,
        actionLabel: 'Explore & Hear Voice (E)',
        placeId: place.id,
      };
    }
    return null;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 60);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private update(dt: number) {
    // 1. GTA-Style Player Movement & Driving Physics
    let fwd = 0;
    let turn = 0;
    if (this.keys.has('w') || this.keys.has('arrowup') || this.touchGas) fwd += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown') || this.touchBrake) fwd -= 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) turn += 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) turn -= 1;

    // Combine analog virtual joystick cleanly with keyboard / pedals
    if (Math.abs(this.touchMove.y) > 0.08 && !this.touchGas && !this.touchBrake) {
      fwd = this.touchMove.y;
    }
    if (Math.abs(this.touchMove.x) > 0.08) {
      turn = -this.touchMove.x;
    }

    const isSprint = this.keys.has('shift') || this.touchSprint;
    const isDrift = this.keys.has('c') && this.vehicle !== 'walk' && Math.abs(this.pSpeed) > 12;
    const maxSpeed =
      this.vehicle === 'walk'
        ? this.isCrouching
          ? 4.6
          : isSprint && this.energy > 5
          ? 14.5
          : 7.8
        : this.vehicle === 'bike'
        ? isSprint
          ? 42
          : 32
        : this.vehicle === 'auto'
        ? isSprint
          ? 28
          : 23
        : this.vehicle === 'sports'
        ? isSprint
          ? 62
          : 48
        : this.vehicle === 'police'
        ? isSprint
          ? 52
          : 42
        : isSprint
        ? 46
        : 36;

    const targetSpeed = THREE.MathUtils.clamp(fwd, -1, 1) * maxSpeed * (isDrift ? 0.88 : 1);
    this.pSpeed = THREE.MathUtils.damp(
      this.pSpeed,
      targetSpeed,
      this.vehicle === 'walk' ? 10 : isDrift ? 2.4 : 4.8,
      dt
    );

    if (Math.abs(turn) > 0.01) {
      const turnRate =
        this.vehicle === 'walk'
          ? 3.2
          : (isDrift ? 3.4 : 2.35) * Math.max(0.45, Math.min(1, Math.abs(this.pSpeed) / 9 + 0.35));
      this.pRotY += turn * turnRate * dt * (fwd < -0.15 ? -1 : 1);
    }

    // Vertical Jump & Gravity Physics
    if (this.py > 0 || this.pVelY !== 0) {
      this.pVelY -= 24 * dt;
      this.py += this.pVelY * dt;
      if (this.py <= 0) {
        this.py = 0;
        this.pVelY = 0;
      }
    }

    // Subtle vehicle lean / body roll on turns like GTA
    const targetRoll =
      this.vehicle === 'bike'
        ? turn * -0.26 * Math.min(1, Math.abs(this.pSpeed) / 14)
        : this.vehicle !== 'walk'
        ? turn * (isDrift ? 0.11 : 0.06) * Math.min(1, Math.abs(this.pSpeed) / 18)
        : 0;
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 7, dt);

    // Sub-stepped solid collision resolution against ALL buildings, poles, trees, stalls, clutter, lake, train & vehicles
    const moveX = Math.sin(this.pRotY) * this.pSpeed * dt;
    const moveZ = Math.cos(this.pRotY) * this.pSpeed * dt;
    if (this.activeInterior) {
      const { halfW, halfD } = this.activeInterior.def;
      this.px = THREE.MathUtils.clamp(this.px + moveX, -halfW + 1.0, halfW - 1.0);
      this.pz = THREE.MathUtils.clamp(this.pz + moveZ, -halfD + 1.0, halfD - 1.0);
    } else {
      const moveDist = Math.hypot(moveX, moveZ);
      const subSteps = Math.max(1, Math.min(6, Math.ceil(moveDist / 1.0)));
      const stepX = moveX / subSteps;
      const stepZ = moveZ / subSteps;
      const radius = this.getEntityRadius();
      let hitWallHard = false;
      let cx = this.px;
      let cz = this.pz;
      for (let s = 0; s < subSteps; s++) {
        const res = this.resolveWorldCollisions(cx + stepX, cz + stepZ, radius, true);
        cx = res.x;
        cz = res.z;
        if (res.hitWallHard) hitWallHard = true;
      }
      const movedActual = Math.hypot(cx - this.px, cz - this.pz);
      this.px = cx;
      this.pz = cz;

      // Realistic bounce/thud when ramming a solid building wall at high speed in a vehicle
      if (hitWallHard && this.vehicle !== 'walk' && Math.abs(this.pSpeed) > 15 && moveDist > 0.05 && movedActual < moveDist * 0.55) {
        const nowI = performance.now();
        if (nowI - this.lastImpactTime > 750) {
          this.lastImpactTime = nowI;
          this.audio.playImpactThud(Math.min(1.4, Math.abs(this.pSpeed) / 26));
          this.cameraShake = Math.max(this.cameraShake, 0.72);
          this.vehicleHealth = Math.max(15, this.vehicleHealth - 6);
        }
        this.pSpeed *= 0.35;
      } else if (hitWallHard && this.vehicle === 'walk' && moveDist > 0.05 && movedActual < moveDist * 0.25) {
        this.pSpeed *= 0.3;
      }
    }

    const crouchScale = this.vehicle === 'walk' && this.isCrouching ? 0.72 : 1;
    this.playerRoot.position.set(this.px, this.py, this.pz);
    this.playerRoot.rotation.y = this.pRotY;
    this.playerRig.bodyGroup.scale.y = THREE.MathUtils.damp(this.playerRig.bodyGroup.scale.y, crouchScale, 12, dt);
    this.playerBikeMesh.rotation.z = this.bodyRoll;
    this.playerCarMesh.rotation.z = this.bodyRoll;
    this.playerAutoMesh.rotation.z = this.bodyRoll;
    this.playerSportsMesh.rotation.z = this.bodyRoll;
    this.playerPoliceMesh.rotation.z = this.bodyRoll;

    // Flash red/blue lightbar if player drives Police SUV
    if (this.vehicle === 'police') {
      const flash = Math.floor(performance.now() * 0.008) % 2 === 0;
      const rMat = this.playerPoliceMesh.userData.redLightMat as THREE.MeshStandardMaterial | undefined;
      const bMat = this.playerPoliceMesh.userData.blueLightMat as THREE.MeshStandardMaterial | undefined;
      if (rMat && bMat) {
        rMat.emissiveIntensity = flash ? 2.6 : 0.25;
        bMat.emissiveIntensity = flash ? 0.25 : 2.6;
      }
    }

    // Decay muzzle flash on both 3rd-person and 1st-person gun barrels
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    }
    const flashOn = this.muzzleFlashTimer > 0;
    const activeTp = this.tpWeaponMeshes.get(this.equippedWeapon);
    if (activeTp) {
      const f = activeTp.getObjectByName('muzzleFlash');
      if (f) f.visible = flashOn && activeTp.visible;
    }
    const activeFp = this.fpWeaponMeshes.get(this.equippedWeapon);
    if (activeFp) {
      const f = activeFp.getObjectByName('muzzleFlash');
      if (f) f.visible = flashOn && activeFp.visible;
    }

    if (this.punchTimer > 0) {
      this.punchTimer = Math.max(0, this.punchTimer - dt);
      const pSwing = Math.sin((this.punchTimer / 0.32) * Math.PI);
      if (this.isRangedWeapon()) {
        this.playerRig.rightArm.rotation.x = -1.48 - pSwing * 0.28;
      } else {
        this.playerRig.rightArm.rotation.x = -pSwing * 1.45;
      }
    }

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
    }

    // Spawn subtle road dust / exhaust puffs when driving fast
    if (this.vehicle !== 'walk' && Math.abs(this.pSpeed) > 10) {
      this.dustSpawnTimer -= dt;
      if (this.dustSpawnTimer <= 0) {
        this.dustSpawnTimer = 0.07;
        const slot = this.dustParticles.find((d) => d.life <= 0);
        if (slot) {
          slot.life = 0.55;
          slot.mesh.visible = true;
          const back = this.vehicle === 'car' ? 2.2 : 1.1;
          slot.mesh.position.set(
            this.px - Math.sin(this.pRotY) * back + (Math.random() - 0.5) * 0.5,
            0.25,
            this.pz - Math.cos(this.pRotY) * back + (Math.random() - 0.5) * 0.5
          );
          slot.vx = (Math.random() - 0.5) * 1.2;
          slot.vy = 0.9 + Math.random() * 0.7;
          slot.vz = (Math.random() - 0.5) * 1.2;
          slot.mesh.scale.setScalar(0.6);
        }
      }
    }
    for (let i = 0; i < this.dustParticles.length; i++) {
      const d = this.dustParticles[i];
      if (d.life <= 0) continue;
      d.life -= dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.scale.addScalar(dt * 1.4);
      const mat = d.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, d.life * 0.45);
      if (d.life <= 0) d.mesh.visible = false;
    }

    // Subtle energy use/regen when sprinting / nitro boost
    if (isSprint && Math.abs(this.pSpeed) > 8) {
      this.energy = Math.max(0, this.energy - dt * (this.vehicle === 'walk' ? 6 : 12));
    } else {
      this.energy = Math.min(100, this.energy + dt * 4);
    }

    // Articulated walking animation
    if (this.vehicle === 'walk') {
      const speedRatio = Math.abs(this.pSpeed) / 7.2;
      if (speedRatio > 0.08) {
        this.walkPhase += dt * (7.5 + speedRatio * 5.5);
        const swing = Math.sin(this.walkPhase) * 0.55 * Math.min(1.2, speedRatio);
        this.playerRig.leftLeg.rotation.x = swing;
        this.playerRig.rightLeg.rotation.x = -swing;
        this.playerRig.leftArm.rotation.x = -swing * 0.78;
        this.playerRig.rightArm.rotation.x = swing * 0.78;
        this.playerRig.bodyGroup.position.y = Math.abs(Math.sin(this.walkPhase * 2)) * 0.06;
      } else {
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, 0, 10, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, 0, 10, dt);
        this.playerRig.leftArm.rotation.x = THREE.MathUtils.damp(this.playerRig.leftArm.rotation.x, 0, 10, dt);
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, 0, 10, dt);
        this.playerRig.bodyGroup.position.y = THREE.MathUtils.damp(this.playerRig.bodyGroup.position.y, 0, 10, dt);
      }
      // Keep right arm raised forward in a realistic GTA aiming stance whenever holding a weapon
      if (this.equippedWeapon !== 'fists' && this.punchTimer <= 0) {
        const aimAngle = this.isRangedWeapon() ? -1.46 : -0.58;
        this.playerRig.rightArm.rotation.x = THREE.MathUtils.damp(this.playerRig.rightArm.rotation.x, aimAngle, 14, dt);
      }
    }

    // 2. Smooth 3rd-person Chase Camera OR Ultra-Comfortable Damped 360° Hand View
    if (this.cameraMode === 'first') {
      const eyeBase = this.vehicle === 'walk' ? (this.isCrouching ? 1.2 : 1.72) : this.vehicle === 'car' || this.vehicle === 'sports' ? 1.32 : 1.56;
      const moveBob = Math.abs(this.pSpeed) > 0.6 && this.py === 0 ? Math.sin(this.walkPhase * 2) * (this.vehicle === 'walk' ? 0.025 : 0.01) : 0;
      const shake = this.cameraShake * (Math.random() - 0.5) * 0.35;
      this.camera.position.set(this.px + shake, eyeBase + this.py + moveBob + shake * 0.4, this.pz);

      // Smooth steering sync only when NOT dragging so you can look freely in any direction
      if (Math.abs(turn) > 0.01 && !this.isDragging) {
        this.fpTargetYaw += turn * 2.1 * dt;
      }

      // Snappy, zero-lag free look damping
      this.fpYaw = THREE.MathUtils.damp(this.fpYaw, this.fpTargetYaw, 20, dt);
      this.fpPitch = THREE.MathUtils.damp(this.fpPitch, this.fpTargetPitch, 20, dt);

      // Gimbal-free YXZ rotation order (never wobbles or jams looking up/down)
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.fpYaw + Math.PI;
      this.camera.rotation.x = this.fpPitch;
      this.camera.rotation.z = this.bodyRoll * (this.vehicle === 'bike' ? 0.32 : 0.14);

      // Only gently align character body when walking & not actively freelooking
      if (this.vehicle === 'walk' && !this.isDragging) {
        this.pRotY = THREE.MathUtils.damp(this.pRotY, this.fpYaw, 10, dt);
      }

      // Update hand gesture timer (reach forward to buy or wave hello)
      if (this.fpGestureTimer > 0) {
        this.fpGestureTimer = Math.max(0, this.fpGestureTimer - dt);
      }
      const gestAmt = this.fpGestureTimer > 0 ? Math.sin(Math.min(1, this.fpGestureTimer / 0.65) * Math.PI) : 0;
      const breath = Math.sin(performance.now() * 0.0022) * 0.008;

      // Comfortable hand animation, sprint pump, gestures & per-vehicle cockpit steering
      const speedNorm = Math.min(1.3, Math.abs(this.pSpeed) / 9);
      if (this.vehicle === 'walk') {
        const sw = Math.sin(this.walkPhase) * 0.032 * speedNorm;
        const lift = Math.abs(sw) * 0.65;
        this.fpHands.leftHand.position.set(-0.36, -0.32 + lift + breath, -0.44 + sw);
        this.fpHands.leftHand.rotation.set(0.16 + sw * 1.4, 0.24, -0.1);

        if (this.equippedWeapon !== 'fists') {
          const recoil = this.punchTimer > 0 ? Math.sin((this.punchTimer / 0.28) * Math.PI) : 0;
          const kickZ = recoil * (this.equippedWeapon === 'shotgun' ? 0.14 : 0.08);
          const kickRotX = recoil * (this.equippedWeapon === 'shotgun' ? 0.24 : 0.14);
          if (this.isRangedWeapon()) {
            this.fpHands.rightHand.position.set(0.26, -0.25 + lift * 0.4 + breath * 0.5, -0.44 + kickZ);
            this.fpHands.rightHand.rotation.set(0.08 + kickRotX, -0.06, 0.02);
          } else {
            this.fpHands.rightHand.position.set(0.32, -0.29 + lift * 0.5 + breath, -0.46 - recoil * 0.16);
            this.fpHands.rightHand.rotation.set(0.25 + recoil * 0.45, -0.18, 0.08);
          }
        } else if (gestAmt > 0.01) {
          if (this.fpGestureKind === 'wave') {
            const waveSway = Math.sin(performance.now() * 0.018) * 0.22;
            this.fpHands.rightHand.position.set(0.28 + waveSway * 0.15, -0.14 + gestAmt * 0.1, -0.52 - gestAmt * 0.12);
            this.fpHands.rightHand.rotation.set(0.35 + gestAmt * 0.35, -0.1, 0.15 + waveSway);
          } else {
            this.fpHands.rightHand.position.set(0.3 - gestAmt * 0.08, -0.26 + gestAmt * 0.1, -0.44 - gestAmt * 0.22);
            this.fpHands.rightHand.rotation.set(0.16 + gestAmt * 0.3, -0.2 + gestAmt * 0.12, 0.1);
          }
        } else {
          this.fpHands.rightHand.position.set(0.36, -0.32 + lift + breath, -0.44 - sw);
          this.fpHands.rightHand.rotation.set(0.16 - sw * 1.4, -0.24, 0.1);
        }
        this.fpHands.steeringBar.rotation.z = 0;
      } else if (this.vehicle === 'car') {
        this.fpHands.leftHand.position.set(-0.22, -0.29 + breath * 0.4, -0.52);
        this.fpHands.rightHand.position.set(0.22, -0.29 + breath * 0.4, -0.52);
        this.fpHands.leftHand.rotation.set(0.16, 0.24, -0.1 - turn * 0.16);
        this.fpHands.rightHand.rotation.set(0.16, -0.24, 0.1 - turn * 0.16);
        this.fpHands.steeringWheel.rotation.z = THREE.MathUtils.damp(
          this.fpHands.steeringWheel.rotation.z,
          turn * 0.72,
          9,
          dt
        );
        this.fpHands.steeringBar.rotation.z = 0;
      } else {
        this.fpHands.leftHand.position.set(-0.33, -0.27 + breath * 0.4, -0.56);
        this.fpHands.rightHand.position.set(0.33, -0.27 + breath * 0.4, -0.56);
        this.fpHands.leftHand.rotation.set(0.16, 0.24, -0.1 - turn * 0.12);
        this.fpHands.rightHand.rotation.set(0.16, -0.24, 0.1 - turn * 0.12);
        this.fpHands.steeringBar.rotation.z = THREE.MathUtils.damp(
          this.fpHands.steeringBar.rotation.z,
          turn * 0.15,
          9,
          dt
        );
      }
    } else {
      // Smooth, snappy 360° free orbit camera with zero lag/jamming
      this.camYaw = THREE.MathUtils.damp(this.camYaw, this.camTargetYaw, 20, dt);
      this.camPitch = THREE.MathUtils.damp(this.camPitch, this.camTargetPitch, 20, dt);

      if (this.isScoped && this.isRangedWeapon() && this.vehicle === 'walk') {
        // Over-the-shoulder Tactical ADS / Scope camera directly along aim line!
        const aimYaw = this.pRotY;
        const aimX = Math.sin(aimYaw);
        const aimZ = Math.cos(aimYaw);
        const rightX = Math.cos(aimYaw);
        const rightZ = -Math.sin(aimYaw);
        const eyeY = 1.66 + this.py;
        _targetCam.set(this.px + rightX * 0.42 - aimX * 1.35, eyeY + 0.1, this.pz + rightZ * 0.42 - aimZ * 1.35);
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetCam.x, 18, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetCam.y, 18, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetCam.z, 18, dt);
        _vec3.set(this.px + aimX * 26, eyeY - Math.sin(this.camPitch) * 6, this.pz + aimZ * 26);
        this.camera.lookAt(_vec3);
      } else {
        const behindAngle = this.pRotY + this.camYaw + Math.PI;
        const desiredDist = this.activeInterior ? Math.min(this.camDist, 5.4) : this.camDist;
        const horizDist = Math.cos(this.camPitch) * desiredDist;
        const targetY = this.vehicle === 'walk' ? 1.85 : 1.5;
        const camHeight = Math.max(0.95, Math.sin(this.camPitch) * desiredDist + targetY + 0.55);

        let camDistResolved = horizDist;
        const dxC = Math.sin(behindAngle);
        const dzC = Math.cos(behindAngle);
        if (!this.activeInterior) {
          for (let step = 1.6; step <= horizDist; step += 0.9) {
            if (this.isPointInsideSolidBox(this.px + dxC * step, this.pz + dzC * step, 0.45)) {
              camDistResolved = Math.max(1.8, step - 0.55);
              break;
            }
          }
        }

        _targetCam.set(
          this.px + dxC * camDistResolved,
          camHeight,
          this.pz + dzC * camDistResolved
        );
        // Clamp camera strictly inside interior room walls so it NEVER clips outside!
        if (this.activeInterior) {
          const { halfW, halfD, height } = this.activeInterior.def;
          _targetCam.x = THREE.MathUtils.clamp(_targetCam.x, -halfW + 0.9, halfW - 0.9);
          _targetCam.y = THREE.MathUtils.clamp(_targetCam.y, 1.0, height - 0.85);
          _targetCam.z = THREE.MathUtils.clamp(_targetCam.z, -halfD + 0.9, halfD - 0.9);
        }
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _targetCam.x, 18, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _targetCam.y, 18, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _targetCam.z, 18, dt);

        _vec3.set(this.px, targetY, this.pz);
        this.camera.lookAt(_vec3);
      }
    }

    // Single authoritative FOV update including crisp Tactical Gun Scope zoom!
    const speedBoostFov = Math.min(8, Math.abs(this.pSpeed) * 0.2);
    const currentSpec = WEAPONS.find((w) => w.id === this.equippedWeapon);
    const scopeFov = currentSpec?.scopeFov ?? 32;
    const desiredFov = this.isScoped && this.isRangedWeapon() && this.vehicle === 'walk'
      ? scopeFov
      : (this.cameraMode === 'first' ? this.fpTargetFov : 62) +
        (this.fpZoomed && this.cameraMode === 'first' ? 0 : speedBoostFov);
    if (Math.abs(this.camera.fov - desiredFov) > 0.15) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }

    // Follow shadow frustum around player
    if (!this.isSoftwareGl) {
      this.sunLight.target.position.set(this.px, 0, this.pz);
      this.sunLight.position.set(this.px + 120, 210, this.pz + 110);
    }

    // 3. Moving Traffic Vehicles + GTA high-speed ramming / collision impact
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      if (!t.mesh.visible) continue;
      const distToPlayer = Math.hypot(this.px - t.mesh.position.x, this.pz - t.mesh.position.z);
      if (this.vehicle !== 'walk' && Math.abs(this.pSpeed) > 15 && distToPlayer < 3.45) {
        const nowI = performance.now();
        if (nowI - this.lastImpactTime > 900) {
          this.lastImpactTime = nowI;
          this.audio.playImpactThud(Math.min(1.5, Math.abs(this.pSpeed) / 25));
          this.cameraShake = 0.9;
          this.vehicleHealth = Math.max(15, this.vehicleHealth - 10);
          this.pSpeed *= 0.45;
          this.addWanted(1, 'Reckless Driving!');
        }
      }
      if (t.parked) continue;
      const goalSpeed = this.vehicle === 'walk' && distToPlayer < 10 ? 1.8 : t.baseSpeed;
      t.speed = THREE.MathUtils.damp(t.speed, goalSpeed, 5, dt);
      t.pos += t.dir * t.speed * dt;
      if (t.pos > 420) t.pos = -420;
      if (t.pos < -420) t.pos = 420;
      if (t.axis === 'x') {
        t.mesh.position.x = t.pos;
      } else {
        t.mesh.position.z = t.pos;
      }
    }

    // 3b. Active Maharashtra Police AI Patrol / Chase & Helicopter!
    const nowSecGta = performance.now() * 0.001;
    let closestCopDist = Infinity;
    for (let i = 0; i < this.policeUnits.length; i++) {
      const cop = this.policeUnits[i];
      const flash = Math.floor(nowSecGta * 8 + i) % 2 === 0;
      const rMat = cop.mesh.userData.redLightMat as THREE.MeshStandardMaterial | undefined;
      const bMat = cop.mesh.userData.blueLightMat as THREE.MeshStandardMaterial | undefined;
      if (cop.respawnTimer > 0) {
        cop.respawnTimer -= dt;
        if (cop.respawnTimer <= 0) {
          cop.hp = 140;
          cop.x = cop.patrolX;
          cop.z = cop.patrolZ;
          cop.mesh.visible = true;
        }
        continue;
      }

      if (rMat && bMat) {
        const activeLights = this.wantedLevel > 0;
        rMat.emissiveIntensity = activeLights ? (flash ? 2.8 : 0.25) : 0.35;
        bMat.emissiveIntensity = activeLights ? (flash ? 0.25 : 2.8) : 0.35;
      }

      const dCop = Math.hypot(this.px - cop.x, this.pz - cop.z);
      if (dCop < closestCopDist) closestCopDist = dCop;

      if (!this.activeInterior && this.wantedLevel > 0) {
        const targetAng = Math.atan2(this.px - cop.x, this.pz - cop.z);
        cop.rotY = targetAng;
        // Balanced fair chase speed — you can actually outrun them on bikes/sports cars!
        const chaseSpd = Math.min(21, 8.5 + this.wantedLevel * 2.5);
        cop.x += Math.sin(cop.rotY) * chaseSpd * dt;
        cop.z += Math.cos(cop.rotY) * chaseSpd * dt;

        // Police shoot back when in range (can defeat player!)
        cop.fireCooldown -= dt;
        if (dCop < 36 && cop.fireCooldown <= 0) {
          cop.fireCooldown = Math.max(0.75, 1.85 - this.wantedLevel * 0.2);
          this.spawnTracer(cop.x, 1.5, cop.z, this.px + (Math.random() - 0.5) * 0.6, 1.2, this.pz + (Math.random() - 0.5) * 0.6, 0xef4444);
          this.audio.playGunshot('pistol');
          this.damagePlayer(5 + this.wantedLevel * 2.2);
          this.cameraShake = Math.max(this.cameraShake, 0.25);
        }

        if (dCop < 3.1 && this.vehicle === 'walk') {
          this.respawnPlayer(true);
          break;
        }
      } else if (!this.activeInterior) {
        cop.patrolAngle += dt * 0.14;
        const nx = cop.patrolX + Math.cos(cop.patrolAngle) * 44;
        const nz = cop.patrolZ + Math.sin(cop.patrolAngle) * 44;
        cop.rotY = Math.atan2(nx - cop.x, nz - cop.z);
        cop.x = nx;
        cop.z = nz;
      }
      const copRes = this.resolveWorldCollisions(cop.x, cop.z, 1.85, false);
      cop.x = copRes.x;
      cop.z = copRes.z;
      cop.mesh.position.set(cop.x, 0, cop.z);
      cop.mesh.rotation.y = cop.rotY;
    }

    // Animate weapon tracers fade-out
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      (tr.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, tr.life * 7);
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Police Helicopter spawns at 4–5 Wanted Stars!
    if (!this.activeInterior && this.wantedLevel >= 4) {
      this.policeChopper.visible = true;
      const hx = this.px + Math.cos(nowSecGta * 0.55) * 28;
      const hz = this.pz + Math.sin(nowSecGta * 0.55) * 28;
      this.policeChopper.position.set(hx, 34, hz);
      this.policeChopper.rotation.y = Math.atan2(this.px - hx, this.pz - hz);
      const rotor = this.policeChopper.userData.rotor as THREE.Group | undefined;
      if (rotor) rotor.rotation.y += dt * 24;
    } else {
      this.policeChopper.visible = false;
    }

    // Wanted Star evasion countdown + explicit 2-minute 3-KO chase timer
    if (this.chaseTimerSec > 0) {
      this.chaseTimerSec = Math.max(0, this.chaseTimerSec - dt);
      this.wantedEvading = false;
      this.audio.updatePoliceSiren(!this.activeInterior, Math.max(0.22, 1 - closestCopDist / 90));
      if (this.chaseTimerSec <= 0) {
        this.clearWanted();
        this.callbacks.onBanner?.({
          title: '2:00 SURVIVED!',
          subtitle: 'You survived the Jalgaon Police Manhunt!',
          tone: 'passed',
        });
      }
    } else if (this.wantedLevel > 0) {
      this.audio.updatePoliceSiren(!this.activeInterior, Math.max(0.2, 1 - closestCopDist / 90));
      if (closestCopDist > 64 || this.activeInterior) {
        this.wantedEvading = true;
        this.wantedEvadeTimer -= dt;
        if (this.wantedEvadeTimer <= 0) {
          this.clearWanted();
          this.callbacks.onBanner?.({
            title: 'ESCAPED!',
            subtitle: 'You lost the Jalgaon Police',
            tone: 'passed',
          });
        }
      } else {
        this.wantedEvading = false;
        this.wantedEvadeTimer = 10 + this.wantedLevel * 3;
      }
    } else {
      this.audio.updatePoliceSiren(false);
    }

    // 3c. Collectible Rotating Cash / Armor / Health Pickups
    for (let i = 0; i < this.pickups.length; i++) {
      const p = this.pickups[i];
      if (p.respawnTimer > 0) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) p.mesh.visible = true;
        continue;
      }
      const spin = p.mesh.userData.spinMesh as THREE.Mesh | undefined;
      if (spin) {
        spin.rotation.y += dt * 2.2;
        spin.position.y = 1.1 + Math.sin(nowSecGta * 3 + i) * 0.16;
      }
      if (Math.hypot(this.px - p.x, this.pz - p.z) < 2.8) {
        p.mesh.visible = false;
        p.respawnTimer = 55;
        this.audio.playCashPickup();
        if (p.kind === 'cash') {
          this.callbacks.onCashChange?.(p.amount, `Found ₹${p.amount} cash!`);
        } else if (p.kind === 'armor') {
          this.armor = Math.min(100, this.armor + p.amount);
          this.callbacks.onBanner?.({ title: '+ARMOR', subtitle: `Armor at ${Math.round(this.armor)}%`, tone: 'district' });
        } else {
          this.health = Math.min(100, this.health + p.amount);
          this.callbacks.onBanner?.({ title: '+HEALTH', subtitle: `Health at ${Math.round(this.health)}%`, tone: 'district' });
        }
      }
    }

    // 3d. Active Mission Checkpoint Check
    if (this.activeMission) {
      const cpId = this.activeMission.checkpoints[this.missionCheckpointIdx];
      const cpPlace = JALGAON_PLACES.find((pl) => pl.id === cpId);
      if (cpPlace && Math.hypot(this.px - cpPlace.x, this.pz - cpPlace.z) < 24) {
        if (this.missionCheckpointIdx + 1 < this.activeMission.checkpoints.length) {
          this.missionCheckpointIdx++;
          const nextPlace = JALGAON_PLACES.find((pl) => pl.id === this.activeMission!.checkpoints[this.missionCheckpointIdx]);
          if (nextPlace) this.setWaypoint(nextPlace);
          this.audio.playCashPickup();
          this.callbacks.onBanner?.({
            title: 'CHECKPOINT REACHED',
            subtitle: `Next: ${nextPlace?.name || ''}`,
            tone: 'district',
          });
        } else {
          const reward = this.activeMission.reward;
          const mTitle = this.activeMission.title;
          const mId = this.activeMission.id;
          this.activeMission = null;
          this.missionCheckpointIdx = 0;
          this.setWaypoint(null);
          this.audio.playMissionPassed();
          this.callbacks.onCashChange?.(reward, `Mission Passed: ${mTitle}`);
          this.callbacks.onBanner?.({
            title: 'MISSION PASSED!',
            subtitle: `${mTitle} · +₹${reward}`,
            tone: 'passed',
          });
          this.callbacks.onMissionPassed?.(mId, mTitle, reward);
        }
      }
    }

    // Clamp player cleanly inside room walls if inside a building interior
    if (this.activeInterior) {
      const { halfW, halfD } = this.activeInterior.def;
      this.px = THREE.MathUtils.clamp(this.px, -halfW + 1.0, halfW - 1.0);
      this.pz = THREE.MathUtils.clamp(this.pz, -halfD + 1.0, halfD - 1.0);
      this.playerRoot.position.set(this.px, this.py, this.pz);
    }

    // Animate Smart-City Sky-Metro gliding above Jalgaon
    if (this.skyMetro && !this.activeInterior) {
      this.skyMetroX += 24 * dt;
      if (this.skyMetroX > 420) this.skyMetroX = -420;
      this.skyMetro.position.x = this.skyMetroX;
    }

    // Animate Autonomous Delivery Drones
    if (!this.activeInterior) {
      for (let i = 0; i < this.drones.length; i++) {
        const dr = this.drones[i];
        dr.angle += dr.speed * dt;
        dr.mesh.position.set(
          dr.cx + Math.cos(dr.angle) * dr.r,
          dr.y + Math.sin(nowSecGta * 2.5 + i) * 0.7,
          dr.cz + Math.sin(dr.angle) * dr.r
        );
        dr.mesh.rotation.y = -dr.angle;
      }

      // Animate AI Friend Companions following the player squad!
      let followSlot = 0;
      for (let i = 0; i < this.friends.length; i++) {
        const fr = this.friends[i];
        if (!fr.following) continue;
        followSlot++;
        const offsetAng = this.pRotY + Math.PI + (followSlot - 1.5) * 0.55;
        const targetX = this.px + Math.sin(offsetAng) * 3.2;
        const targetZ = this.pz + Math.cos(offsetAng) * 3.2;
        const dx = targetX - fr.x;
        const dz = targetZ - fr.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1.2) {
          const stepSpd = Math.min(28, dist * 3.2 + 4);
          fr.x += (dx / dist) * stepSpd * dt;
          fr.z += (dz / dist) * stepSpd * dt;
          fr.rotY = Math.atan2(dx, dz);
          fr.walkPhase += dt * 8.5;
          const sw = Math.sin(fr.walkPhase) * 0.45;
          fr.rig.leftLeg.rotation.x = sw;
          fr.rig.rightLeg.rotation.x = -sw;
        }
        fr.rig.root.position.set(fr.x, 0, fr.z);
        fr.rig.root.rotation.y = fr.rotY;
      }
    }

    // Gentle bobbing Mehrun Lake rowboat
    if (this.lakeBoat) {
      const s = performance.now() * 0.0012;
      this.lakeBoat.position.y = 0.36 + Math.sin(s) * 0.04;
      this.lakeBoat.rotation.z = Math.sin(s * 0.7) * 0.03;
    }

    // 4. Animated Moving Indian NPCs (with downed KO / respawn support)
    for (let i = 0; i < this.npcs.length; i++) {
      const n = this.npcs[i];
      if (n.downed) {
        n.respawnTimer -= dt;
        if (n.respawnTimer <= 0) {
          n.downed = false;
          n.hp = 100;
          n.rig.root.rotation.x = 0;
          n.rig.root.position.y = 0;
        }
        continue;
      }
      n.angle += n.speed * dt;
      n.walkPhase += dt * 6.5;
      const nx = n.anchorX + Math.cos(n.angle) * n.radius;
      const nz = n.anchorZ + Math.sin(n.angle) * n.radius;
      n.rig.root.position.set(nx, 0, nz);
      n.rig.root.rotation.y = -n.angle;
      const s = Math.sin(n.walkPhase) * 0.42;
      n.rig.leftLeg.rotation.x = s;
      n.rig.rightLeg.rotation.x = -s;
      n.rig.leftArm.rotation.x = -s * 0.6;
      n.rig.rightArm.rotation.x = s * 0.6;
    }

    // 5. Animated Indian Railways Express Train arriving at Jalgaon Junction
    if (this.trainPauseTimer > 0) {
      this.trainPauseTimer -= dt;
    } else {
      this.trainX += 26 * dt;
      if (this.trainX > -28 && this.trainX < -24 && !this.trainHornPlayed) {
        this.trainHornPlayed = true;
        if (Math.hypot(this.px, this.pz - RAIL_Z) < 160) {
          this.audio.playTrainHorn();
        }
      }
      if (Math.abs(this.trainX - 8) < 1.2 && this.trainHornPlayed) {
        this.trainPauseTimer = 7;
        this.trainHornPlayed = false;
      }
      if (this.trainX > 460) {
        this.trainX = -460;
        this.trainHornPlayed = false;
      }
    }
    this.trainGroup.position.x = this.trainX;

    // 6. Smooth Remote Multiplayer Players
    for (const actor of this.remotePlayers.values()) {
      const currX = actor.vehicleMesh ? actor.vehicleMesh.position.x : actor.rig.root.position.x;
      const currZ = actor.vehicleMesh ? actor.vehicleMesh.position.z : actor.rig.root.position.z;
      const nextRX = THREE.MathUtils.damp(currX, actor.targetX, 7, dt);
      const nextRZ = THREE.MathUtils.damp(currZ, actor.targetZ, 7, dt);
      const rot = actor.targetRotY;
      if (actor.vehicleMesh) {
        actor.vehicleMesh.position.set(nextRX, 0, nextRZ);
        actor.vehicleMesh.rotation.y = rot;
      } else {
        actor.rig.root.position.set(nextRX, 0, nextRZ);
        actor.rig.root.rotation.y = rot;
        if (actor.speed > 0.5) {
          actor.walkPhase += dt * 9;
          const sw = Math.sin(actor.walkPhase) * 0.45;
          actor.rig.leftLeg.rotation.x = sw;
          actor.rig.rightLeg.rotation.x = -sw;
        }
      }
    }

    // 7. Gentle festival lamp twinkle, lake shimmer & animated street sellers waving
    const nowSec = performance.now() * 0.001;
    if (this.lakeWater) {
      this.lakeWater.position.y = 0.34 + Math.sin(nowSec * 1.4) * 0.03;
    }
    for (let i = 0; i < this.sellerRigs.length; i++) {
      const { rig } = this.sellerRigs[i];
      const wave = Math.sin(nowSec * 3.1 + rig.basePhase);
      rig.sellerArm.rotation.z = -0.38 - Math.abs(wave) * 0.42;
      rig.sellerArm.rotation.x = -0.95 + wave * 0.18;
      rig.sellerHead.rotation.y = Math.sin(nowSec * 1.2 + rig.basePhase) * 0.24;
    }
    if (this.pickupRing.visible) {
      const pulse = 1 + Math.sin(nowSec * 4.5) * 0.06;
      this.pickupRing.scale.set(pulse, pulse, 1);
    }
    for (let i = 0; i < this.diyaLights.length; i++) {
      this.diyaLights[i].scale.setScalar(0.92 + Math.sin(nowSec * 4 + i) * 0.14);
    }
    if (this.waypointBeam.visible && this.targetPlace) {
      this.waypointBeam.rotation.y += dt * 0.6;
      const dxT = this.targetPlace.x - this.px;
      const dzT = this.targetPlace.z - this.pz;
      const distT = Math.hypot(dxT, dzT);
      const angT = Math.atan2(dxT, dzT);

      // Update glowing 3D chevron road arrows rippling ahead toward the target
      const ripple = (nowSec * 4.5) % 1;
      for (let i = 0; i < this.guideArrows.length; i++) {
        const arrow = this.guideArrows[i];
        const stepDist = 4.2 + (i + ripple) * 3.8;
        if (stepDist < distT - 5) {
          arrow.visible = true;
          arrow.position.set(
            this.px + Math.sin(angT) * stepDist,
            0.35 + Math.sin(nowSec * 3.5 - i * 0.7) * 0.08,
            this.pz + Math.cos(angT) * stepDist
          );
          arrow.rotation.y = angT;
        } else {
          arrow.visible = false;
        }
      }

      if (distT < 12) {
        this.setWaypoint(null);
      }
    } else {
      for (let i = 0; i < this.guideArrows.length; i++) {
        this.guideArrows[i].visible = false;
      }
    }

    // Drift golden dust motes subtly around player for rich atmospheric depth
    this.sunDustPoints.position.set(
      this.px + Math.sin(nowSec * 0.22) * 2.5,
      Math.sin(nowSec * 0.35) * 0.45,
      this.pz + Math.cos(nowSec * 0.18) * 2.5
    );

    // 8. Audio, Landmark Discovery & HUD Updates (throttled ~10 Hz)
    const now = performance.now();
    if (now - this.lastHudEmit > 110) {
      this.lastHudEmit = now;
      const { place, dist } = this.findNearestPlace();
      const speedKmh = Math.abs(this.pSpeed) * 2.4;
      const activeEvent = CULTURAL_EVENTS.find((ev) => ev.id === this.activeEventId);
      const nearFestival = Boolean(
        activeEvent && Math.hypot(this.px - activeEvent.x, this.pz - activeEvent.z) < 62
      );
      const inBusyArea =
        nearFestival ||
        ((place.category === 'market' || place.category === 'transit') && dist < 58);

      this.audio.updateVehicleAndAmbience(
        this.vehicle,
        speedKmh,
        inBusyArea,
        nearFestival
      );

      // Occasional soft Indian crowd murmur in busy markets / stations / festivals
      if (inBusyArea && now - this.lastCrowdMurmurTime > 12500 + Math.random() * 6500) {
        this.lastCrowdMurmurTime = now;
        this.audio.playCrowdMurmur(nearFestival ? 1.15 : 0.85);
      }

      // Occasional distant passing vehicle horn (auto / bike / car)
      if (now - this.lastRandomHornTime > 8500 + Math.random() * 6500) {
        this.lastRandomHornTime = now;
        const nearVeh = this.traffic.find(
          (t) => !t.parked && Math.hypot(this.px - t.mesh.position.x, this.pz - t.mesh.position.z) < 55
        );
        if (nearVeh) {
          this.audio.playDistantHorn(nearVeh.type);
        }
      }

      if (dist < 36 && !this.discoveredIds.has(place.id)) {
        this.discoveredIds.add(place.id);
        this.callbacks.onPlaceDiscovered(place);
        this.emitVoiceForPlace(place);
      }

      // District arrival banner (GTA 5 neighborhood reveal when driving into Ramanand Nagar, Wagh Nagar, etc.)
      if (place.id !== this.lastDistrictId && dist < 42) {
        this.lastDistrictId = place.id;
        this.callbacks.onBanner?.({
          title: place.name,
          subtitle: place.marathi,
          tone: 'district',
        });
      }

      // Periodic ambient Marathi street voices while exploring
      if (now - this.lastAmbientVoiceTime > 24000) {
        this.lastAmbientVoiceTime = now;
        const pick = STREET_AMBIENT_VOICES[Math.floor(Math.random() * STREET_AMBIENT_VOICES.length)];
        this.callbacks.onVoiceSubtitle({
          id: this.subtitleSeq++,
          speaker: pick.speaker,
          marathi: pick.marathi,
          english: pick.english,
          source: 'npc',
        });
        void this.audio.speakMarathi(pick.marathi, { pitch: 0.96 + Math.random() * 0.16 });
      }

      const interaction = this.computeNearbyInteraction();
      const distTarget = this.targetPlace
        ? Math.round(Math.hypot(this.px - this.targetPlace.x, this.pz - this.targetPlace.z))
        : null;

      let targetAngleDeg: number | null = null;
      if (this.targetPlace) {
        const viewYaw = this.cameraMode === 'first' ? this.fpYaw : this.pRotY + this.camYaw;
        const worldAng = Math.atan2(this.targetPlace.x - this.px, this.targetPlace.z - this.pz);
        const rel = worldAng - viewYaw;
        // Convert to screen-space CSS rotation where 0° = straight ahead (up arrow)
        targetAngleDeg = Math.round((-rel * 180) / Math.PI);
      }

      // Daily City Life ticker cycling events for current time of day
      if (now - this.lastDailyEventTime > 26000) {
        this.lastDailyEventTime = now;
        const list = DAILY_CITY_EVENTS[this.currentTimeOfDay];
        const ev = list[this.dailyEventIdx % list.length];
        this.dailyEventIdx++;
        this.callbacks.onDailyEvent?.(`${ev.title} · ${ev.marathi}`);
      }

      const radarBlips: RadarBlip[] = [];
      for (let i = 0; i < this.policeUnits.length; i++) {
        if (this.policeUnits[i].respawnTimer <= 0) {
          radarBlips.push({ x: this.policeUnits[i].x, z: this.policeUnits[i].z, kind: 'police' });
        }
      }
      if (this.targetPlace) {
        radarBlips.push({ x: this.targetPlace.x, z: this.targetPlace.z, kind: 'mission' });
      }
      const garage = JALGAON_PLACES.find((pl) => pl.id === 'safehouse-garage');
      if (garage) radarBlips.push({ x: garage.x, z: garage.z, kind: 'garage' });
      const mansion = JALGAON_PLACES.find((pl) => pl.id === 'wagh-nagar-mansion');
      if (mansion) radarBlips.push({ x: mansion.x, z: mansion.z, kind: 'mansion' });
      const hosp = JALGAON_PLACES.find((pl) => pl.id === 'civil-hospital');
      if (hosp) radarBlips.push({ x: hosp.x, z: hosp.z, kind: 'hospital' });
      ['golani-armory', 'wagh-armory', 'midc-armory'].forEach((gid) => {
        const g = JALGAON_PLACES.find((pl) => pl.id === gid);
        if (g) radarBlips.push({ x: g.x, z: g.z, kind: 'gunshop' });
      });
      this.friends.forEach((fr) => {
        radarBlips.push({ x: fr.x, z: fr.z, kind: 'friend' });
      });
      for (let i = 0; i < this.pickups.length; i++) {
        const pk = this.pickups[i];
        if (pk.respawnTimer <= 0 && pk.kind === 'cash') {
          radarBlips.push({ x: pk.x, z: pk.z, kind: 'cash' });
        }
      }

      const activeMissionState: ActiveMissionState | null = this.activeMission
        ? {
            missionId: this.activeMission.id,
            title: this.activeMission.title,
            checkpointIndex: this.missionCheckpointIdx,
            totalCheckpoints: this.activeMission.checkpoints.length,
            targetPlaceName:
              JALGAON_PLACES.find((pl) => pl.id === this.activeMission!.checkpoints[this.missionCheckpointIdx])?.name ||
              '',
            reward: this.activeMission.reward,
          }
        : null;

      this.callbacks.onHudUpdate({
        x: this.activeInterior ? this.activeInterior.returnX : this.px,
        z: this.activeInterior ? this.activeInterior.returnZ : this.pz,
        rotY: this.pRotY,
        speedKmh: Math.round(speedKmh),
        vehicle: this.vehicle,
        nearestPlace: place,
        nearbyInteraction: interaction,
        distanceToTarget: distTarget,
        targetPlaceName: this.targetPlace ? this.targetPlace.name : null,
        targetAngleDeg,
        energy: Math.round(this.energy),
        health: Math.round(this.health),
        armor: Math.round(this.armor),
        vehicleHealth: Math.round(this.vehicleHealth),
        wantedLevel: this.wantedLevel,
        wantedEvading: this.wantedEvading,
        radarBlips,
        activeMission: activeMissionState,
        radioStation: this.radioStation,
        cameraPreset: this.cameraPreset,
        isCrouching: this.isCrouching,
        equippedWeapon: this.equippedWeapon,
        ammo: this.ammo,
        isScoped: this.isScoped,
        civilianDefeats: this.civilianDefeats,
        chaseTimerSec: Math.ceil(this.chaseTimerSec),
        currentInterior: this.activeInterior ? this.activeInterior.def.interiorId : null,
        currentInteriorTitle: this.activeInterior ? this.activeInterior.def.title : null,
        activeFriendsCount: this.friends.filter((fr) => fr.following).length,
      });

      this.callbacks.onPlayerMove(
        this.px,
        this.pz,
        this.pRotY,
        speedKmh,
        this.vehicle,
        place.name,
        this.equippedWeapon
      );
    }
  }

  private damagePlayer(amount: number) {
    if (this.armor > 0) {
      const absorbed = Math.min(this.armor, amount);
      this.armor -= absorbed;
      amount -= absorbed;
    }
    this.health = Math.max(0, this.health - amount);
    if (this.health <= 0) {
      this.respawnPlayer(false);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    window.removeEventListener('blur', this.handlePointerCancelAll);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
