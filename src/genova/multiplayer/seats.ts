import type { RoomMember } from './useOnlineRoom';

/** Jogador i fica com o aparelho i (ordem de entrada na sala); sobras ficam com o anfitrião. */
export function assignSeats(playerIds: number[], members: RoomMember[]): Record<number, string> {
  const owners: Record<number, string> = {};
  const host = members[0];
  if (!host) return owners;
  playerIds.forEach((id, i) => {
    owners[id] = (members[i] ?? host).deviceId;
  });
  return owners;
}

/** Quem saiu da sala tem seus jogadores passados para o anfitrião. */
export function reassignDepartedSeats(
  owners: Record<number, string>,
  members: RoomMember[]
): Record<number, string> {
  const host = members[0];
  if (!host) return owners;
  const present = new Set(members.map((m) => m.deviceId));
  let changed = false;
  const next: Record<number, string> = {};
  for (const [id, owner] of Object.entries(owners)) {
    if (present.has(owner)) next[Number(id)] = owner;
    else { next[Number(id)] = host.deviceId; changed = true; }
  }
  return changed ? next : owners;
}
