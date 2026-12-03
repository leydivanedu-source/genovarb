import { useCallback, useEffect, useRef, useState } from 'react';
import type { DataConnection, Peer as PeerType } from 'peerjs';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

/**
 * Salas online por código (WebRTC ponto a ponto via PeerJS).
 * Topologia estrela: o anfitrião recebe as conexões e retransmite tudo.
 * O servidor público do PeerJS só apresenta os aparelhos; as jogadas vão direto entre eles.
 * Caminho duplo: o anfitrião também escuta um canal do servidor (Lovable Cloud Realtime).
 * Se a conexão direta não abrir (redes de escola/empresa), o convidado entra pelo servidor.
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
const RELAY_PREFIX = 'genova-rb-sala-';
const DIRECT_ATTEMPT_MS = 8_000;
const RELAY_JOIN_MS = 10_000;

type RelayPayload = { fromHost: boolean; from: string; to?: string; msg: WireMessage };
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
  const relayChannelRef = useRef<RealtimeChannel | null>(null);
  const relayMembersRef = useRef<Map<string, RoomMember>>(new Map());
  const guestTransportRef = useRef<'peer' | 'relay' | null>(null);

  const updateMembers = (next: RoomMember[]) => {
    membersRef.current = next;
    setMembers(next);
  };

  const teardown = useCallback(() => {
    if (connectionTimeoutRef.current !== null) {
      clearTimeout(connectionTimeoutRef.current);
      connectionTimeoutRef.current = null;
    }
    for (const { conn } of guestConnsRef.current.values()) {
      try { conn.close(); } catch { /* ignore */ }
    }
    guestConnsRef.current.clear();
    try { hostConnRef.current?.close(); } catch { /* ignore */ }
    hostConnRef.current = null;
    try { peerRef.current?.destroy(); } catch { /* ignore */ }
    peerRef.current = null;
    if (relayChannelRef.current) {
      void supabase.removeChannel(relayChannelRef.current);
      relayChannelRef.current = null;
    }
    relayMembersRef.current.clear();
    guestTransportRef.current = null;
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

  const sendRelay = (payload: RelayPayload) => {
    void relayChannelRef.current?.send({ type: 'broadcast', event: 'm', payload });
  };

  const broadcastFromHost = (msg: WireMessage, exceptPeer?: string) => {
    for (const [peerId, { conn, member }] of guestConnsRef.current.entries()) {
      if (peerId === exceptPeer || !member || !conn.open) continue;
      conn.send(msg);
    }
    if (relayMembersRef.current.size > 0) sendRelay({ fromHost: true, from: deviceId, msg });
  };

  type GuestSource = { kind: 'peer'; conn: DataConnection } | { kind: 'relay'; deviceId: string };

  /** Mensagens dos convidados chegam aqui, seja pela conexão direta ou pelo servidor. */
  const hostHandle = (msg: WireMessage, source: GuestSource) => {
    if (msg.type === 'hello') {
      const member = { deviceId: msg.deviceId, name: msg.name };
      if (source.kind === 'peer') guestConnsRef.current.set(source.conn.peer, { conn: source.conn, member });
      else relayMembersRef.current.set(member.deviceId, member);
      const next = [...membersRef.current.filter((m) => m.deviceId !== member.deviceId), member];
      publishLobby(next);
      if (latestSnapshotRef.current) {
        const snap: WireMessage = { type: 'snapshot', ...latestSnapshotRef.current };
        if (source.kind === 'peer') source.conn.send(snap);
        else sendRelay({ fromHost: true, from: deviceId, to: member.deviceId, msg: snap });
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
    let relayReady = false;
    const markReady = () => {
      if (connectionTimeoutRef.current !== null) {
        clearTimeout(connectionTimeoutRef.current);
        connectionTimeoutRef.current = null;
      }
      if (membersRef.current.length > 0) return;
      setRole('host');
      setCode(roomCode);
      setStatus('connected');
      updateMembers([{ deviceId, name }]);
    };
    connectionTimeoutRef.current = setTimeout(() => {
      if (peerRef.current === peer && !directReady && !relayReady) {
        fail('O serviço de conexão não respondeu. Verifique sua internet e tente de novo.');
      }
    }, 20_000);

    // Caminho pelo servidor: sempre aberto, para quem não consegue a conexão direta.
    const channel = supabase.channel(RELAY_PREFIX + roomCode, {
      config: { broadcast: { self: false }, presence: { key: 'host' } },
    });
    relayChannelRef.current = channel;
    channel.on('broadcast', { event: 'm' }, ({ payload }) => {
      const p = payload as RelayPayload;
      if (!p || p.fromHost) return;
      hostHandle(p.msg, { kind: 'relay', deviceId: p.from });
    });
    channel.on('presence', { event: 'leave' }, ({ key }) => {
      if (!key || !relayMembersRef.current.has(key)) return;
      relayMembersRef.current.delete(key);
      publishLobby(membersRef.current.filter((m) => m.deviceId !== key));
    });
    channel.subscribe((st) => {
      if (relayChannelRef.current !== channel) return;
      if (st === 'SUBSCRIBED') {
        relayReady = true;
        markReady();
      } else if ((st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') && !relayReady) {
        console.warn('[GENOVA online] Canal do servidor indisponível:', st);
      }
    });

    peer.on('open', () => {
      directReady = true;
      markReady();
    });

    peer.on('connection', (conn) => {
      guestConnsRef.current.set(conn.peer, { conn, member: null });
      conn.on('data', (raw) => hostHandle(raw as WireMessage, { kind: 'peer', conn }));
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
      // Conexão direta bloqueada: a sala segue só pelo servidor.
      if (peerRef.current === peer && relayChannelRef.current) {
        console.warn('[GENOVA online] Conexão direta indisponível; usando o servidor.', err?.type);
        try { peer.destroy(); } catch { /* ignore */ }
        if (relayReady) return;
        setTimeout(() => { if (peerRef.current === peer && !relayReady) fail('Não foi possível criar a sala. Verifique sua internet e tente de novo.'); }, 10_000);
        return;
      }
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

    // Plano B: entrar pelo servidor quando a conexão direta não abre.
    const useRelay = () => {
      if (settled || peerRef.current !== peer) return;
      settled = true;
      if (connectionTimeoutRef.current !== null) clearTimeout(connectionTimeoutRef.current);
      try { hostConnRef.current?.close(); } catch { /* ignore */ }
      hostConnRef.current = null;
      guestTransportRef.current = 'relay';
      const channel = supabase.channel(RELAY_PREFIX + roomCode, {
        config: { broadcast: { self: false }, presence: { key: deviceId } },
      });
      relayChannelRef.current = channel;
      let joined = false;
      channel.on('broadcast', { event: 'm' }, ({ payload }) => {
        const p = payload as RelayPayload;
        if (!p?.fromHost || (p.to && p.to !== deviceId)) return;
        if (!joined && p.msg.type === 'lobby' && p.msg.members.some((m) => m.deviceId === deviceId)) {
          joined = true;
          if (connectionTimeoutRef.current !== null) {
            clearTimeout(connectionTimeoutRef.current);
            connectionTimeoutRef.current = null;
          }
          setRole('guest');
          setCode(roomCode);
          setStatus('connected');
        }
        handleFromHost(p.msg);
      });
      channel.on('presence', { event: 'leave' }, ({ key }) => {
        if (key === 'host' && joined && relayChannelRef.current === channel) fail('A conexão com a sala caiu. Entre de novo com o código.');
      });
      channel.subscribe((st) => {
        if (relayChannelRef.current !== channel) return;
        if (st === 'SUBSCRIBED') {
          void channel.track({ deviceId });
          sendRelay({ fromHost: false, from: deviceId, msg: { type: 'hello', deviceId, name } });
        } else if ((st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') && !joined) {
          fail('Não foi possível entrar na sala. Verifique sua internet e tente de novo.');
        }
      });
      connectionTimeoutRef.current = setTimeout(() => {
        if (relayChannelRef.current === channel && !joined) fail('Sala não encontrada. Confira o código.');
      }, RELAY_JOIN_MS);
    };

    connectionTimeoutRef.current = setTimeout(useRelay, DIRECT_ATTEMPT_MS);

    peer.on('open', () => {
      if (settled) return;
      const conn = peer.connect(PEER_PREFIX + roomCode, { reliable: true });
      hostConnRef.current = conn;
      conn.on('open', () => {
        if (settled) { try { conn.close(); } catch { /* ignore */ } return; }
        settled = true;
        guestTransportRef.current = 'peer';
        if (connectionTimeoutRef.current !== null) {
          clearTimeout(connectionTimeoutRef.current);
          connectionTimeoutRef.current = null;
        }
        conn.send({ type: 'hello', deviceId, name });
        setRole('guest');
        setCode(roomCode);
        setStatus('connected');
      });
      conn.on('data', (raw) => {
        if (guestTransportRef.current === 'peer') handleFromHost(raw as WireMessage);
      });
      conn.on('error', (err) => {
        console.warn('[GENOVA online] Erro no canal com o anfitrião:', err);
        if (!settled) useRelay();
        else if (guestTransportRef.current === 'peer' && peerRef.current === peer) fail('Não foi possível abrir a conexão com a sala. Tente de novo.');
      });
      conn.on('close', () => {
        if (guestTransportRef.current === 'peer' && peerRef.current === peer) fail('A conexão com a sala caiu. Entre de novo com o código.');
      });
    });

    peer.on('error', (err: { type?: string }) => {
      if (!settled) { useRelay(); return; }
      if (guestTransportRef.current === 'peer') fail('Não foi possível entrar na sala. Verifique sua internet e tente de novo.');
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
    } else if (guestTransportRef.current === 'relay') {
      sendRelay({ fromHost: false, from: deviceId, msg: { type: 'snapshot', version: 0, snapshot } });
    } else if (hostConnRef.current?.open) {
      // A versão oficial será atribuída pelo anfitrião ao retransmitir.
      hostConnRef.current.send({ type: 'snapshot', version: 0, snapshot } satisfies WireMessage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId]);

  const setSnapshotHandler = useCallback((handler: ((snapshot: unknown) => void) | null) => {
    snapshotHandlerRef.current = handler;
  }, []);

  return {
    status, role, code, members, deviceId, errorMessage,
    createRoom: (name) => createRoom(name),
    joinRoom, leaveRoom, sendSnapshot, setSnapshotHandler,
  };
}
