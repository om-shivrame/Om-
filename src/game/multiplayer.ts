import type { ChatMessage, KillFeedEntry, PvPMatchState, RemotePlayer, VehicleType, WeaponId } from '../types/game';

export interface MultiplayerCallbacks {
  onConnected: (
    room: string,
    selfId: string,
    players: RemotePlayer[],
    activeEventId: string,
    chatHistory: ChatMessage[],
    match?: PvPMatchState
  ) => void;
  onPlayerJoined: (player: RemotePlayer) => void;
  onPlayerUpdated: (player: RemotePlayer) => void;
  onPlayerLeft: (id: string) => void;
  onChatMessage: (msg: ChatMessage) => void;
  onEventChanged: (eventId: string, by: string) => void;
  onMatchState?: (match: PvPMatchState) => void;
  onMatchWinner?: (match: PvPMatchState) => void;
  onPvpHit?: (data: { shooterId: string; shooterName: string; targetId: string; targetName: string; weapon: WeaponId; damage: number; hp: number }) => void;
  onPvpKill?: (entry: KillFeedEntry & { killerId: string; victimId: string }) => void;
  onPvpRevive?: (playerId: string) => void;
  onPvpReviveAll?: () => void;
  onPvpTracer?: (data: { shooterId: string; x1: number; z1: number; x2: number; z2: number; weapon: WeaponId }) => void;
  onStatusChange: (connected: boolean) => void;
}

export class JalgaonMultiplayerClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private disposed = false;
  private room = 'JALGAON-MAIN';
  private name = 'Jalgaon Explorer';
  private playerId: string;
  private lastSendTime = 0;
  private callbacks: MultiplayerCallbacks;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
    const saved = sessionStorage.getItem('jalgaon_player_id');
    if (saved) {
      this.playerId = saved;
    } else {
      this.playerId = `jlg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem('jalgaon_player_id', this.playerId);
    }
  }

  public getPlayerId(): string {
    return this.playerId;
  }

  public getRoom(): string {
    return this.room;
  }

  public connect(name: string, room: string) {
    this.name = name.trim() || 'Jalgaon Explorer';
    this.room = room.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 18) || 'JALGAON-MAIN';
    this.openSocket();
  }

  private openSocket() {
    if (this.disposed) return;
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.callbacks.onStatusChange(true);
        ws.send(
          JSON.stringify({
            type: 'join',
            id: this.playerId,
            name: this.name,
            room: this.room,
            x: 0,
            z: -210,
            rotY: 0,
            vehicle: 'walk',
            shirtAccent: '#ffffff',
            placeName: 'Jalgaon Junction Railway Station',
          })
        );
      };

      ws.onmessage = (event) => {
        let data: Record<string, unknown>;
        try {
          data = JSON.parse(String(event.data)) as Record<string, unknown>;
        } catch {
          return;
        }
        switch (data.type) {
          case 'room:state':
            this.callbacks.onConnected(
              String(data.room || this.room),
              String(data.selfId || this.playerId),
              Array.isArray(data.players) ? (data.players as RemotePlayer[]) : [],
              String(data.activeEventId || 'ganesh_chaturthi'),
              Array.isArray(data.chatHistory) ? (data.chatHistory as ChatMessage[]) : [],
              data.match ? (data.match as PvPMatchState) : undefined
            );
            break;
          case 'player:joined':
            if (data.player) this.callbacks.onPlayerJoined(data.player as RemotePlayer);
            break;
          case 'player:updated':
            if (data.player) this.callbacks.onPlayerUpdated(data.player as RemotePlayer);
            break;
          case 'player:left':
            if (typeof data.id === 'string') this.callbacks.onPlayerLeft(data.id);
            break;
          case 'chat:message':
            if (data.message) this.callbacks.onChatMessage(data.message as ChatMessage);
            break;
          case 'event:changed':
            if (typeof data.eventId === 'string') {
              this.callbacks.onEventChanged(data.eventId, String(data.by || 'Someone'));
            }
            break;
          case 'match:state':
            if (data.match) this.callbacks.onMatchState?.(data.match as PvPMatchState);
            break;
          case 'match:winner':
            if (data.match) this.callbacks.onMatchWinner?.(data.match as PvPMatchState);
            break;
          case 'pvp:hit':
            this.callbacks.onPvpHit?.({
              shooterId: String(data.shooterId || ''),
              shooterName: String(data.shooterName || 'Friend'),
              targetId: String(data.targetId || ''),
              targetName: String(data.targetName || 'Friend'),
              weapon: (String(data.weapon || 'pistol') as WeaponId),
              damage: Number(data.damage || 0),
              hp: Number(data.hp ?? 100),
            });
            break;
          case 'pvp:kill':
            this.callbacks.onPvpKill?.({
              id: `k-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              killerId: String(data.killerId || ''),
              killerName: String(data.killerName || 'Player'),
              victimId: String(data.victimId || ''),
              victimName: String(data.victimName || 'Player'),
              weapon: (String(data.weapon || 'pistol') as WeaponId),
              killerKills: Number(data.killerKills || 0),
              targetKills: Number(data.targetKills || 5),
              timestamp: Date.now(),
            });
            break;
          case 'pvp:revive':
            if (typeof data.id === 'string') this.callbacks.onPvpRevive?.(data.id);
            break;
          case 'pvp:revive_all':
            this.callbacks.onPvpReviveAll?.();
            break;
          case 'pvp:tracer':
            this.callbacks.onPvpTracer?.({
              shooterId: String(data.shooterId || ''),
              x1: Number(data.x1 || 0),
              z1: Number(data.z1 || 0),
              x2: Number(data.x2 || 0),
              z2: Number(data.z2 || 0),
              weapon: (String(data.weapon || 'pistol') as WeaponId),
            });
            break;
        }
      };

      ws.onclose = () => {
        this.callbacks.onStatusChange(false);
        if (!this.disposed) {
          if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
          this.reconnectTimer = window.setTimeout(() => this.openSocket(), 2800);
        }
      };

      ws.onerror = () => {
        this.callbacks.onStatusChange(false);
      };
    } catch {
      this.callbacks.onStatusChange(false);
    }
  }

  public sendMove(
    x: number,
    z: number,
    rotY: number,
    speed: number,
    vehicle: VehicleType,
    placeName: string,
    weapon?: WeaponId
  ) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const now = performance.now();
    if (now - this.lastSendTime < 90) return;
    this.lastSendTime = now;
    this.ws.send(
      JSON.stringify({
        type: 'move',
        x,
        z,
        rotY,
        speed,
        vehicle,
        weapon,
        placeName,
      })
    );
  }

  public sendWeapon(weapon: WeaponId) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'weapon', weapon }));
  }

  public sendShoot(targetId: string, weapon: WeaponId, hitX: number, hitZ: number) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'shoot', targetId, weapon, hitX, hitZ }));
  }

  public sendStartMatch(targetKills: 5 | 10) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'match:start', targetKills }));
  }

  public sendRevive() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'revive' }));
  }

  public sendChat(text: string, marathi?: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'chat', text, marathi }));
  }

  public sendEventChange(eventId: string) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'event', eventId }));
  }

  public dispose() {
    this.disposed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }
}
