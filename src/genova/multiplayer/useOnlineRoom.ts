import { useCallback, useState } from 'react';

/**
 * Compatibility adapter for the retired game source.
 * No room codes, network connections or remote game-state handlers remain.
 * The active home page never imports this module.
 */
export interface RoomMember {
  deviceId: string;
  name: string;
}

export type RoomStatus = 'idle' | 'connecting' | 'connected' | 'error';
export type RoomRole = 'host' | 'guest' | null;

export const normalizeRoomCode = (raw: string): string =>
  raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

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
  setSnapshotHandler: (handler: ((snapshot: unknown) => void) | null) => void;
}

const RETIRED_MESSAGE = 'O GENOVA foi descontinuado. O modo online não está mais disponível.';
const EMPTY_MEMBERS: RoomMember[] = [];
const discardSnapshot: OnlineRoom['sendSnapshot'] = () => {};
const discardHandler: OnlineRoom['setSnapshotHandler'] = () => {};

export function useOnlineRoom(): OnlineRoom {
  const [attemptedConnection, setAttemptedConnection] = useState(false);
  const refuseConnection = useCallback(async () => {
    setAttemptedConnection(true);
  }, []);
  const leaveRoom = useCallback(() => setAttemptedConnection(false), []);

  return {
    status: attemptedConnection ? 'error' : 'idle',
    role: null,
    code: null,
    members: EMPTY_MEMBERS,
    deviceId: '',
    errorMessage: attemptedConnection ? RETIRED_MESSAGE : null,
    createRoom: refuseConnection,
    joinRoom: refuseConnection,
    leaveRoom,
    sendSnapshot: discardSnapshot,
    setSnapshotHandler: discardHandler,
  };
}
