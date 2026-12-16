import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useOnlineRoom } from '@/genova/multiplayer/useOnlineRoom';

const { createPeer, openChannel } = vi.hoisted(() => ({
  createPeer: vi.fn(),
  openChannel: vi.fn(),
}));
vi.mock('peerjs', () => ({ default: createPeer }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { channel: openChannel },
}));

beforeEach(() => {
  createPeer.mockClear();
  openChannel.mockClear();
});
afterEach(() => cleanup());

describe('Retired online-room security', () => {
  it('refuses room creation and joining without generating an access code or opening a connection', async () => {
    const room = renderHook(() => useOnlineRoom());
    await act(async () => room.result.current.createRoom('Ana'));
    expect(room.result.current.status).toBe('error');
    expect(room.result.current.code).toBeNull();
    expect(room.result.current.role).toBeNull();
    expect(room.result.current.members).toEqual([]);

    await act(async () => room.result.current.joinRoom('ABC234', 'Bia'));
    expect(room.result.current.status).toBe('error');
    expect(room.result.current.code).toBeNull();
    expect(createPeer).not.toHaveBeenCalled();
    expect(openChannel).not.toHaveBeenCalled();
  });

  it.each([
    ['company ownership', { companyOwnership: { company1: 'attacker' } }],
    ['player seat assignments', { seatOwners: { player1: 'attacker', player2: 'attacker' } }],
    ['company earnings', { companyOperations: { company1: { cashCents: 999999999 } } }],
    ['medical debt', { players: [{ id: 'attacker', medicalDebt: 0, cash: 999999999 }] }],
  ])('never delivers or transmits a forged snapshot affecting %s', async (_label, snapshot) => {
    const host = renderHook(() => useOnlineRoom());
    const guest = renderHook(() => useOnlineRoom());
    const hostReceived = vi.fn();
    const guestReceived = vi.fn();

    await act(async () => {
      await host.result.current.createRoom('Ana');
      await guest.result.current.joinRoom('ABC234', 'Bia');
    });
    act(() => {
      host.result.current.setSnapshotHandler(hostReceived);
      guest.result.current.setSnapshotHandler(guestReceived);
      guest.result.current.sendSnapshot(snapshot);
      host.result.current.sendSnapshot(snapshot);
    });

    expect(hostReceived).not.toHaveBeenCalled();
    expect(guestReceived).not.toHaveBeenCalled();
    expect(host.result.current.role).toBeNull();
    expect(guest.result.current.role).toBeNull();
    expect(createPeer).not.toHaveBeenCalled();
    expect(openChannel).not.toHaveBeenCalled();
  });
});
