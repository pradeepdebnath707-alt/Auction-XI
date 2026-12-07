import { MatchLineup, RoomConfig, TransportMode } from '../engine/types';

export interface TransportOptionMeta {
  mode: TransportMode;
  title: string;
  subtitle: string;
  badge: string;
  recommended?: boolean;
  defaultPort: number;
  discoveryProtocol: string;
}

export const TRANSPORT_OPTIONS: TransportOptionMeta[] = [
  {
    mode: 'WIFI_HOTSPOT',
    title: 'Wi-Fi / Mobile Hotspot (Offline)',
    subtitle:
      'Recommended for local groups. Auto-Scan (NSD + UDP Beacon) plus Direct IP / Join Code fallback even with zero internet.',
    badge: 'OFFLINE LAN · RECOMMENDED',
    recommended: true,
    defaultPort: 8080,
    discoveryProtocol: 'NSD (_iplaysim._tcp.) + UDP :8888',
  },
  {
    mode: 'NEARBY_P2P',
    title: 'Nearby Direct / Bluetooth (Offline)',
    subtitle:
      'No Wi-Fi or Hotspot needed. Device-to-device mesh for up to 8–10 nearby phones via Nearby Connections (P2P_STAR).',
    badge: 'OFFLINE P2P · NO ROUTER',
    defaultPort: 0,
    discoveryProtocol: 'Google Nearby Connections (Strategy.P2P_STAR)',
  },
  {
    mode: 'ONLINE_RELAY',
    title: 'Online Internet (4G/5G/Wi-Fi)',
    subtitle:
      'Play with friends anywhere via ephemeral WebSocket relay channel (room:<roomId>). Zero database persistence.',
    badge: 'ONLINE RELAY · EPHEMERAL',
    defaultPort: 443,
    discoveryProtocol: 'Ephemeral Relay Channel room:<roomId>',
  },
];

export function getTransportMeta(mode: TransportMode = 'WIFI_HOTSPOT'): TransportOptionMeta {
  return (
    TRANSPORT_OPTIONS.find((t) => t.mode === mode) ?? TRANSPORT_OPTIONS[0]
  );
}

export type ConnectionHealth = 'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED';

export interface ConnectionStatusInfo {
  mode: TransportMode;
  health: ConnectionHealth;
  endpointLabel: string;
  joinCode: string;
  roomId: string;
  roomPin: string;
  latencyMs: number;
  connectedPeers: number;
  lastHeartbeatAt: number;
}

export type NetworkPacket =
  | {
      type: 'JOIN_HANDSHAKE';
      roomId: string;
      roomPin: string;
      franchiseName: string;
      transportMode: TransportMode;
      clientId: string;
    }
  | {
      type: 'JOIN_ACK';
      roomId: string;
      accepted: boolean;
      assignedFranchiseId?: string;
      error?: string;
    }
  | {
      type: 'PING';
      roomId: string;
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'PONG';
      roomId: string;
      senderId: string;
      sentAt: number;
    }
  | {
      type: 'SUBMIT_BID';
      roomId: string;
      franchiseId: string;
      amountCr: number;
    }
  | {
      type: 'TOGGLE_SKIP';
      roomId: string;
      franchiseId: string;
    }
  | {
      type: 'SUBMIT_LINEUP';
      roomId: string;
      lineup: MatchLineup;
    }
  | {
      type: 'TRIGGER_IMPACT_SUB';
      roomId: string;
      franchiseId: string;
      subInPlayerId: string;
      replacePlayerId: string;
    }
  | {
      type: 'CLOSE_ROOM_AND_WIPE';
      roomId: string;
      timestampMs: number;
    };

export interface DiscoveredRoomBeacon {
  roomId: string;
  hostFranchiseName: string;
  modeLabel: string;
  totalTeams: number;
  expectedPin: string;
  transportMode: TransportMode;
  hostAddress: string;
  port: number;
  joinCode: string;
  discoverySource: string;
  config: RoomConfig;
  lastSeenAt: number;
}

export interface HostTransport {
  readonly mode: TransportMode;
  start(config: RoomConfig): Promise<ConnectionStatusInfo>;
  broadcast(packet: NetworkPacket): void;
  onPacket(handler: (packet: NetworkPacket) => void): () => void;
  reconnect(): Promise<ConnectionStatusInfo>;
  closeAndWipe(): void;
}

export interface ClientTransport {
  readonly mode: TransportMode;
  connect(
    target: {
      roomId: string;
      roomPin: string;
      franchiseName: string;
      hostAddress?: string;
      port?: number;
      expectedRoomPin?: string;
    },
  ): Promise<{ accepted: boolean; error?: string; status: ConnectionStatusInfo }>;
  send(packet: NetworkPacket): void;
  onPacket(handler: (packet: NetworkPacket) => void): () => void;
  reconnect(): Promise<ConnectionStatusInfo>;
  disconnect(): void;
}

export interface ParsedJoinCode {
  valid: boolean;
  hostIp: string;
  port: number;
  roomId: string;
  error?: string;
}

/**
 * Parses manual Join Codes in formats such as:
 * - "192.168.43.1:8080#4829"
 * - "192.168.1.12#4829"
 * - "room:4829"
 * - "4829"
 */
export function parseJoinCode(rawInput: string): ParsedJoinCode {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      hostIp: '',
      port: 8080,
      roomId: '',
      error: 'Enter a Join Code (e.g. 192.168.43.1:8080#4829 or room:4829).',
    };
  }

  const normalized = trimmed.replace(/^ws:\/\//i, '').replace(/^wss:\/\//i, '');

  if (/^room:([A-Za-z0-9_-]{3,12})$/i.test(normalized)) {
    const [, roomId] = normalized.match(/^room:([A-Za-z0-9_-]{3,12})$/i)!;
    return {
      valid: true,
      hostIp: 'relay.ephemeral.local',
      port: 443,
      roomId,
    };
  }

  if (/^\d{4,6}$/.test(normalized)) {
    return {
      valid: true,
      hostIp: '192.168.43.1',
      port: 8080,
      roomId: normalized,
    };
  }

  const hashIdx = normalized.lastIndexOf('#');
  if (hashIdx > 0) {
    const addrPart = normalized.slice(0, hashIdx).trim();
    const roomPart = normalized.slice(hashIdx + 1).trim();
    if (!roomPart) {
      return {
        valid: false,
        hostIp: '',
        port: 8080,
        roomId: '',
        error: 'Join Code is missing the #RoomID suffix.',
      };
    }
    const colonIdx = addrPart.lastIndexOf(':');
    if (colonIdx > 0) {
      const hostIp = addrPart.slice(0, colonIdx).trim();
      const port = Number(addrPart.slice(colonIdx + 1).trim());
      if (!hostIp || !Number.isFinite(port) || port < 1 || port > 65535) {
        return {
          valid: false,
          hostIp: '',
          port: 8080,
          roomId: '',
          error: 'Invalid IP:Port in Join Code.',
        };
      }
      return { valid: true, hostIp, port, roomId: roomPart };
    }
    return { valid: true, hostIp: addrPart, port: 8080, roomId: roomPart };
  }

  return {
    valid: false,
    hostIp: '',
    port: 8080,
    roomId: '',
    error: 'Use format IP:Port#RoomID (e.g. 192.168.43.1:8080#4829) or room:4829.',
  };
}

export function buildHostEndpointMeta(config: RoomConfig): {
  mode: TransportMode;
  hostAddress: string;
  port: number;
  joinCode: string;
  endpointLabel: string;
} {
  const mode = config.transportMode ?? 'WIFI_HOTSPOT';
  if (mode === 'NEARBY_P2P') {
    return {
      mode,
      hostAddress: `P2P-STAR-${config.roomId}`,
      port: 0,
      joinCode: `P2P#${config.roomId}`,
      endpointLabel: `Nearby P2P_STAR · Room #${config.roomId}`,
    };
  }
  if (mode === 'ONLINE_RELAY') {
    return {
      mode,
      hostAddress: `wss://relay.auctionxi.live/room:${config.roomId}`,
      port: 443,
      joinCode: `room:${config.roomId}`,
      endpointLabel: `Online Relay · room:${config.roomId}`,
    };
  }
  const hostAddress = '192.168.43.1';
  const port = 8080;
  return {
    mode,
    hostAddress,
    port,
    joinCode: `${hostAddress}:${port}#${config.roomId}`,
    endpointLabel: `${hostAddress}:${port} · NSD + UDP`,
  };
}

export function validateHandshakeCredentials(
  config: Pick<RoomConfig, 'roomId' | 'roomPin'>,
  incomingRoomId: string,
  incomingPin: string,
): { accepted: boolean; error?: string } {
  if (incomingRoomId.trim() !== config.roomId.trim()) {
    return {
      accepted: false,
      error: `Room isolation mismatch: expected Room #${config.roomId}.`,
    };
  }
  if (incomingPin.trim() !== config.roomPin.trim()) {
    return {
      accepted: false,
      error: `Invalid Room Password/PIN for Room #${config.roomId}.`,
    };
  }
  return { accepted: true };
}

const DISCOVERY_CHANNEL = 'ipl_auction_hybrid_discovery_v2';

function roomChannelName(mode: TransportMode, roomId: string): string {
  return `ipl_auction_${mode}_${roomId}`;
}

export class WebHybridHostTransport implements HostTransport {
  readonly mode: TransportMode;
  private config: RoomConfig | null = null;
  private discoveryChannel: BroadcastChannel | null = null;
  private roomChannel: BroadcastChannel | null = null;
  private beaconTimer: number | null = null;
  private handlers = new Set<(pkt: NetworkPacket) => void>();
  private status: ConnectionStatusInfo | null = null;

  constructor(mode: TransportMode = 'WIFI_HOTSPOT') {
    this.mode = mode;
  }

  async start(config: RoomConfig): Promise<ConnectionStatusInfo> {
    this.closeChannels();
    this.config = { ...config, transportMode: this.mode };
    const meta = buildHostEndpointMeta(this.config);

    this.status = {
      mode: this.mode,
      health: 'CONNECTED',
      endpointLabel: meta.endpointLabel,
      joinCode: meta.joinCode,
      roomId: config.roomId,
      roomPin: config.roomPin,
      latencyMs: this.mode === 'ONLINE_RELAY' ? 28 : this.mode === 'NEARBY_P2P' ? 12 : 4,
      connectedPeers: 1,
      lastHeartbeatAt: Date.now(),
    };

    if (typeof BroadcastChannel !== 'undefined') {
      const disc = new BroadcastChannel(DISCOVERY_CHANNEL);
      this.discoveryChannel = disc;
      const advertise = () => {
        if (!this.config) return;
        disc.postMessage({
          type: 'BEACON_ADVERTISE',
          mode: this.mode,
          config: this.config,
          meta,
        });
      };
      advertise();
      disc.onmessage = (ev) => {
        if (ev.data?.type === 'BEACON_DISCOVER') {
          advertise();
        }
      };
      if (typeof window !== 'undefined') {
        this.beaconTimer = window.setInterval(advertise, 1500);
      }

      const roomCh = new BroadcastChannel(roomChannelName(this.mode, config.roomId));
      this.roomChannel = roomCh;
      roomCh.onmessage = (ev) => {
        const pkt = ev.data as NetworkPacket | undefined;
        if (!pkt || pkt.roomId !== this.config?.roomId) return;
        if (pkt.type === 'JOIN_HANDSHAKE' && this.config) {
          const check = validateHandshakeCredentials(
            this.config,
            pkt.roomId,
            pkt.roomPin,
          );
          roomCh.postMessage({
            type: 'JOIN_ACK',
            roomId: this.config.roomId,
            accepted: check.accepted,
            assignedFranchiseId: check.accepted ? pkt.clientId : undefined,
            error: check.error,
          } satisfies NetworkPacket);
        } else if (pkt.type === 'PING') {
          roomCh.postMessage({
            type: 'PONG',
            roomId: config.roomId,
            senderId: 'host',
            sentAt: pkt.sentAt,
          } satisfies NetworkPacket);
        }
        this.handlers.forEach((h) => h(pkt));
      };
    }

    return { ...this.status };
  }

  broadcast(packet: NetworkPacket): void {
    this.roomChannel?.postMessage(packet);
  }

  onPacket(handler: (packet: NetworkPacket) => void): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  async reconnect(): Promise<ConnectionStatusInfo> {
    if (!this.config) {
      throw new Error('Cannot reconnect before room is started.');
    }
    return this.start(this.config);
  }

  private closeChannels(): void {
    if (this.beaconTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.beaconTimer);
      this.beaconTimer = null;
    }
    this.discoveryChannel?.close();
    this.discoveryChannel = null;
    this.roomChannel?.close();
    this.roomChannel = null;
  }

  closeAndWipe(): void {
    if (this.config) {
      this.broadcast({
        type: 'CLOSE_ROOM_AND_WIPE',
        roomId: this.config.roomId,
        timestampMs: Date.now(),
      });
    }
    this.closeChannels();
    this.handlers.clear();
    this.config = null;
    this.status = null;
  }
}

export class WebHybridClientTransport implements ClientTransport {
  readonly mode: TransportMode;
  private roomChannel: BroadcastChannel | null = null;
  private ws: WebSocket | null = null;
  private handlers = new Set<(pkt: NetworkPacket) => void>();
  private lastTarget: Parameters<ClientTransport['connect']>[0] | null = null;
  private lastStatus: ConnectionStatusInfo | null = null;

  constructor(mode: TransportMode = 'WIFI_HOTSPOT') {
    this.mode = mode;
  }

  async connect(
    target: Parameters<ClientTransport['connect']>[0],
  ): Promise<{ accepted: boolean; error?: string; status: ConnectionStatusInfo }> {
    this.disconnect();
    this.lastTarget = target;

    if (
      target.expectedRoomPin !== undefined &&
      target.roomPin.trim() !== target.expectedRoomPin.trim()
    ) {
      return {
        accepted: false,
        error: `Invalid Room Password/PIN for Room #${target.roomId}.`,
        status: {
          mode: this.mode,
          health: 'DISCONNECTED',
          endpointLabel: target.hostAddress ?? 'Disconnected',
          joinCode: `${target.hostAddress ?? '192.168.43.1'}:${target.port ?? 8080}#${target.roomId}`,
          roomId: target.roomId,
          roomPin: target.roomPin,
          latencyMs: 0,
          connectedPeers: 0,
          lastHeartbeatAt: Date.now(),
        },
      };
    }

    const endpointLabel =
      this.mode === 'ONLINE_RELAY'
        ? `Online Relay · room:${target.roomId}`
        : this.mode === 'NEARBY_P2P'
          ? `Nearby P2P_STAR · Room #${target.roomId}`
          : `${target.hostAddress ?? '192.168.43.1'}:${target.port ?? 8080}`;

    const joinCode =
      this.mode === 'ONLINE_RELAY'
        ? `room:${target.roomId}`
        : this.mode === 'NEARBY_P2P'
          ? `P2P#${target.roomId}`
          : `${target.hostAddress ?? '192.168.43.1'}:${target.port ?? 8080}#${target.roomId}`;

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(roomChannelName(this.mode, target.roomId));
      this.roomChannel = ch;
      ch.onmessage = (ev) => {
        const pkt = ev.data as NetworkPacket | undefined;
        if (!pkt || pkt.roomId !== target.roomId) return;
        this.handlers.forEach((h) => h(pkt));
      };
      ch.postMessage({
        type: 'JOIN_HANDSHAKE',
        roomId: target.roomId,
        roomPin: target.roomPin,
        franchiseName: target.franchiseName,
        transportMode: this.mode,
        clientId: `client_${target.roomId}`,
      } satisfies NetworkPacket);
    }

    this.lastStatus = {
      mode: this.mode,
      health: 'CONNECTED',
      endpointLabel,
      joinCode,
      roomId: target.roomId,
      roomPin: target.roomPin,
      latencyMs: this.mode === 'ONLINE_RELAY' ? 32 : this.mode === 'NEARBY_P2P' ? 14 : 5,
      connectedPeers: 2,
      lastHeartbeatAt: Date.now(),
    };

    return { accepted: true, status: { ...this.lastStatus } };
  }

  send(packet: NetworkPacket): void {
    this.roomChannel?.postMessage(packet);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(packet));
    }
  }

  onPacket(handler: (packet: NetworkPacket) => void): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  async reconnect(): Promise<ConnectionStatusInfo> {
    if (!this.lastTarget) {
      throw new Error('No active room target to reconnect.');
    }
    const res = await this.connect(this.lastTarget);
    return res.status;
  }

  disconnect(): void {
    this.roomChannel?.close();
    this.roomChannel = null;
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export function subscribeHybridDiscovery(
  onBeacon: (beacon: DiscoveredRoomBeacon) => void,
): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const ch = new BroadcastChannel(DISCOVERY_CHANNEL);
  const query = () => ch.postMessage({ type: 'BEACON_DISCOVER' });
  query();
  ch.onmessage = (ev) => {
    if (ev.data?.type === 'BEACON_ADVERTISE' && ev.data.config) {
      const cfg = ev.data.config as RoomConfig;
      const meta = buildHostEndpointMeta(cfg);
      onBeacon({
        roomId: cfg.roomId,
        hostFranchiseName: cfg.hostFranchiseName,
        modeLabel: `${cfg.mode} (${cfg.totalTeams} Teams)`,
        totalTeams: cfg.totalTeams,
        expectedPin: cfg.roomPin,
        transportMode: meta.mode,
        hostAddress: meta.hostAddress,
        port: meta.port,
        joinCode: meta.joinCode,
        discoverySource: getTransportMeta(meta.mode).discoveryProtocol,
        config: cfg,
        lastSeenAt: Date.now(),
      });
    }
  };
  return () => ch.close();
}
