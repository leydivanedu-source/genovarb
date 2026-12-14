import { useCallback, useEffect, useRef, useState } from 'react';
import type { DataConnection, Peer as PeerType } from 'peerjs';

/**
 * Salas online por código (WebRTC ponto a ponto via PeerJS).
 * Topologia estrela: o anfitrião recebe as conexões e retransmite tudo.
 * O servidor público do PeerJS só apresenta os aparelhos; as jogadas vão direto entre eles.
 * Não há retransmissão pelo backend: redes que bloqueiam WebRTC podem impedir a conexão.
 */

export interface RoomMember {
  deviceId: string;
  name: string;
}

export type RoomStatus = 'idle' | 'connecting' | 'connected' | 'error';
export type RoomRole = 'host' | 'guest' | null;

type WireMessage =
  | { type: 'hello'; deviceId: string; name: string }
  | { type: 'lobby'; members: RoomMember[] }
  | { type: 'snapshot'; version: number; snapshot: unknown }
  | { type: 'closed' };

const PEER_PREFIX = 'genova-rb-sala-';
const ROOM_CREATE_TIMEOUT_MS = 20_000;
const ROOM_JOIN_TIMEOUT_MS = 15_000;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const generateRoomCode = (): string => {
  let code = '';
  for (let i = 0; i < 6; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return code;
};

export const normalizeRoomCode = (raw: string): string =>
  raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

const getDeviceId = (): string => {
  try {
    const existing = window.sessionStorage.getItem('genova-device-id');
    if (existing) return existing;
    const id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    window.sessionStorage.setItem('genova-device-id', id);
    return id;
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
};

export interface OnlineRoom {
  status: RoomStatus;
  role: RoomRole;
  code: string | null;
  members: RoomMember[];
  deviceId: string;
  errorMessage: string | null;
  createRoom: (name: string) => Promise<void>;
  joinRoom: (code: string, name: string) => Promise<void>;
  leaveRoom: () => void;
  sendSnapshot: (snapshot: unknown) => void;
  /** Registrado pelo jogo para receber o estado vindo dos outros aparelhos. */
  setSnapshotHandler: (handler: ((snapshot: unknown) => void) | null) => void;
}

export function useOnlineRoom(): OnlineRoom {
  const [status, setStatus] = useState<RoomStatus>('idle');
  const [role, setRole] = useState<RoomRole>(null);
  const [code, setCode] = useState<string | null>(null);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deviceId] = useState<string>(() => getDeviceId());

  const peerRef = useRef<PeerType | null>(null);
  const roleRef = useRef<RoomRole>(null);
  const hostConnRef = useRef<DataConnection | null>(null);
  const guestConnsRef = useRef<Map<string, { conn: DataConnection; member: RoomMember | null }>>(new Map());
  const membersRef = useRef<RoomMember[]>([]);
  const versionRef = useRef<number>(0);
  const latestSnapshotRef = useRef<{ version: number; snapshot: unknown } | null>(null);
  const snapshotHandlerRef = useRef<((snapshot: unknown) => void) | null>(null);
  const connectionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateMembers = (next: RoomMember[]) => {
    membersRef.current = next;
    setMembers(next);
  };

  const clearConnectionTimeout = () => {
    if (connectionTimeoutRef.current !== null) {
      clearTimeout(connectionTimeoutRef.current);
      connectionTimeoutRef.current = null;
    }
  };

  const teardown = useCallback(() => {
    clearConnectionTimeout();
    for (const { conn } of guestConnsRef.current.values()) {
      try { conn.close(); } catch { /* ignore */ }
    }
    guestConnsRef.current.clear();
    try { hostConnRef.current?.close(); } catch { /* ignore */ }
    hostConnRef.current = null;
    try { peerRef.current?.destroy(); } catch { /* ignore */ }
    peerRef.current = null;
    roleRef.current = null;
    versionRef.current = 0;
    latestSnapshotRef.current = null;
  }, []);

  useEffect(() => () => teardown(), [teardown]);

  const deliverSnapshot = (version: number, snapshot: unknown): boolean => {
    if (version <= versionRef.current) return false;
    versionRef.current = version;
    latestSnapshotRef.current = { version, snapshot };
    snapshotHandlerRef.current?.(snapshot);
    return true;
  };

  const broadcastFromHost = (msg: WireMessage, exceptPeer?: string) => {
    for (const [peerId, { conn, member }] of guestConnsRef.current.entries()) {
      if (peerId === exceptPeer || !member || !conn.open) continue;
      conn.send(msg);
    }
  };

  const hostHandle = (msg: WireMessage, conn: DataConnection) => {
    if (msg.type === 'hello') {
      const member = { deviceId: msg.deviceId, name: msg.name };
      guestConnsRef.current.set(conn.peer, { conn, member });
      const next = [...membersRef.current.filter((m) => m.deviceId !== member.deviceId), member];
      publishLobby(next);
      if (latestSnapshotRef.current) {
        conn.send({ type: 'snapshot', ...latestSnapshotRef.current } satisfies WireMessage);
      }
    } else if (msg.type === 'snapshot') {
      // O anfitrião numera todas as versões. Um convidado envia o estado da
      // sua jogada com versão 0; aceitar esse número literal faria a jogada
      // ser descartada sempre que coincidisse com a versão atual da sala.
      const version = versionRef.current + 1;
      versionRef.current = version;
      latestSnapshotRef.current = { version, snapshot: msg.snapshot };
      snapshotHandlerRef.current?.(msg.snapshot);
      // Inclui quem enviou: assim o aparelho recebe a versão oficial e
      // mantém a mesma sequência dos demais sem retransmitir em eco.
      broadcastFromHost({ type: 'snapshot', version, snapshot: msg.snapshot });
    }
  };

  const publishLobby = (next: RoomMember[]) => {
    updateMembers(next);
    broadcastFromHost({ type: 'lobby', members: next });
  };

  const fail = (message: string) => {
    teardown();
    setStatus('error');
    setRole(null);
    setCode(null);
    updateMembers([]);
    setErrorMessage(message);
  };

  const createRoom = useCallback(async (name: string, attempt = 0): Promise<void> => {
    teardown();
    setErrorMessage(null);
    setStatus('connecting');
    const { default: Peer } = await import('peerjs');
    const roomCode = generateRoomCode();
    const peer = new Peer(PEER_PREFIX + roomCode);
    peerRef.current = peer;
    roleRef.current = 'host';
    let directReady = false;

    connectionTimeoutRef.current = setTimeout(() => {
      if (peerRef.current === peer && !directReady) {
        fail('O serviço de conexão não respondeu. Verifique sua internet e tente de novo.');
      }
    }, ROOM_CREATE_TIMEOUT_MS);

    peer.on('open', () => {
      directReady = true;
      clearConnectionTimeout();
      setRole('host');
      setCode(roomCode);
      setStatus('connected');
      updateMembers([{ deviceId, name }]);
    });

    peer.on('connection', (conn) => {
      guestConnsRef.current.set(conn.peer, { conn, member: null });
      conn.on('data', (raw) => hostHandle(raw as WireMessage, conn));
      conn.on('close', () => {
        const entry = guestConnsRef.current.get(conn.peer);
        guestConnsRef.current.delete(conn.peer);
        if (entry?.member) {
          publishLobby(membersRef.current.filter((m) => m.deviceId !== entry.member!.deviceId));
        }
      });
    });

    peer.on('error', (err: { type?: string }) => {
      if (err?.type === 'unavailable-id' && attempt < 3) {
        void createRoom(name, attempt + 1);
        return;
      }
      if (roleRef.current === 'host' && peerRef.current === peer && peer.open && err?.type !== 'network') return;
      fail('Não foi possível criar a sala. Verifique sua internet e tente de novo.');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId, teardown]);

  const joinRoom = useCallback(async (rawCode: string, name: string): Promise<void> => {
    const roomCode = normalizeRoomCode(rawCode);
    if (roomCode.length !== 6) {
      setStatus('error');
      setErrorMessage('O código da sala tem 6 letras ou números.');
      return;
    }
    teardown();
    setErrorMessage(null);
    setStatus('connecting');
    const { default: Peer } = await import('peerjs');
    const peer = new Peer();
    peerRef.current = peer;
    roleRef.current = 'guest';
    let settled = false;

    const handleFromHost = (msg: WireMessage) => {
      if (msg.type === 'lobby') updateMembers(msg.members);
      else if (msg.type === 'snapshot') deliverSnapshot(msg.version, msg.snapshot);
      else if (msg.type === 'closed') fail('O anfitrião encerrou a sala.');
    };

    connectionTimeoutRef.current = setTimeout(() => {
      if (peerRef.current === peer && !settled) {
        fail('Não foi possível abrir a conexão direta com a sala. Tente de novo.');
      }
    }, ROOM_JOIN_TIMEOUT_MS);

    peer.on('open', () => {
      if (settled || peerRef.current !== peer) return;
      const conn = peer.connect(PEER_PREFIX + roomCode, { reliable: true });
      hostConnRef.current = conn;
      conn.on('open', () => {
        if (settled || peerRef.current !== peer) { try { conn.close(); } catch { /* ignore */ } return; }
        settled = true;
        clearConnectionTimeout();
        conn.send({ type: 'hello', deviceId, name });
        setRole('guest');
        setCode(roomCode);
        setStatus('connected');
      });
      conn.on('data', (raw) => {
        if (settled && hostConnRef.current === conn) handleFromHost(raw as WireMessage);
      });
      conn.on('error', (err) => {
        console.warn('[GENOVA online] Erro no canal com o anfitrião:', err);
        if (peerRef.current === peer) fail('Não foi possível abrir a conexão direta com a sala. Tente de novo.');
      });
      conn.on('close', () => {
        if (settled && peerRef.current === peer) fail('A conexão com a sala caiu. Entre de novo com o código.');
      });
    });

    peer.on('error', (err: { type?: string }) => {
      if (peerRef.current !== peer) return;
      if (!settled && err?.type === 'peer-unavailable') {
        fail('Sala não encontrada. Confira o código e tente de novo.');
        return;
      }
      fail('Não foi possível entrar na sala. Verifique sua internet e tente de novo.');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId, teardown]);

  const leaveRoom = useCallback(() => {
    if (roleRef.current === 'host') broadcastFromHost({ type: 'closed' });
    teardown();
    setStatus('idle');
    setRole(null);
    setCode(null);
    updateMembers([]);
    setErrorMessage(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teardown]);

  const sendSnapshot = useCallback((snapshot: unknown) => {
    if (roleRef.current === 'host') {
      const version = versionRef.current + 1;
      versionRef.current = version;
      latestSnapshotRef.current = { version, snapshot };
      broadcastFromHost({ type: 'snapshot', version, snapshot });
    } else if (hostConnRef.current?.open) {
      // A versão oficial será atribuída pelo anfitrião ao retransmitir.
      hostConnRef.current.send({ type: 'snapshot', version: 0, snapshot } satisfies WireMessage);
    }
  }, []);

  const setSnapshotHandler = useCallback((handler: ((snapshot: unknown) => void) | null) => {
    snapshotHandlerRef.current = handler;
  }, []);

  return {
    status, role, code, members, deviceId, errorMessage,
    createRoom: (name) => createRoom(name),
    joinRoom, leaveRoom, sendSnapshot, setSnapshotHandler,
  };
}
