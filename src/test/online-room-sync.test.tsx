import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useOnlineRoom } from '@/genova/multiplayer/useOnlineRoom';

type Handler = (...args: any[]) => void;

const { MockPeer, mockChannel } = vi.hoisted(() => {
  const mockChannel = vi.fn();

  class MockDataConnection {
    readonly peer: string;
    open = false;
    remote: MockDataConnection | null = null;
    private handlers = new Map<string, Handler[]>();

    constructor(peer: string) {
      this.peer = peer;
    }

    on(event: string, handler: Handler) {
      const handlers = this.handlers.get(event) ?? [];
      handlers.push(handler);
      this.handlers.set(event, handlers);
    }

    emit(event: string, ...args: any[]) {
      for (const handler of this.handlers.get(event) ?? []) handler(...args);
    }

    send(data: unknown) {
      const remote = this.remote;
      queueMicrotask(() => remote?.emit('data', data));
    }

    close() {
      if (!this.open) return;
      this.open = false;
      this.emit('close');
      const remote = this.remote;
      if (remote?.open) {
        remote.open = false;
        remote.emit('close');
      }
    }
  }

  class MockPeer {
    static peers = new Map<string, MockPeer>();
    private static nextId = 0;
    readonly id: string;
    open = false;
    private handlers = new Map<string, Handler[]>();

    constructor(id?: string) {
      this.id = id ?? `guest-${++MockPeer.nextId}`;
      queueMicrotask(() => {
        if (MockPeer.peers.has(this.id)) {
          this.emit('error', { type: 'unavailable-id' });
          return;
        }
        MockPeer.peers.set(this.id, this);
        this.open = true;
        this.emit('open', this.id);
      });
    }

    static reset() {
      MockPeer.peers.clear();
      MockPeer.nextId = 0;
    }

    on(event: string, handler: Handler) {
      const handlers = this.handlers.get(event) ?? [];
      handlers.push(handler);
      this.handlers.set(event, handlers);
    }

    emit(event: string, ...args: any[]) {
      for (const handler of this.handlers.get(event) ?? []) handler(...args);
    }

    connect(peerId: string) {
      const local = new MockDataConnection(peerId);
      const remote = new MockDataConnection(this.id);
      local.remote = remote;
      remote.remote = local;
      queueMicrotask(() => {
        const target = MockPeer.peers.get(peerId);
        if (!target) {
          this.emit('error', { type: 'peer-unavailable' });
          return;
        }
        target.emit('connection', remote);
        queueMicrotask(() => {
          local.open = true;
          remote.open = true;
          local.emit('open');
          remote.emit('open');
        });
      });
      return local;
    }

    destroy() {
      this.open = false;
      MockPeer.peers.delete(this.id);
    }
  }

  return { MockPeer, mockChannel };
});

vi.mock('peerjs', () => ({ default: MockPeer }));
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { channel: mockChannel, removeChannel: vi.fn() },
}));

describe('online room synchronization', () => {
  beforeEach(() => {
    MockPeer.reset();
    mockChannel.mockClear();
  });
  afterEach(() => cleanup());

  it('delivers host and guest moves in sequence and shares the lobby', async () => {
    window.sessionStorage.setItem('genova-device-id', 'host-device');
    const host = renderHook(() => useOnlineRoom());
    window.sessionStorage.setItem('genova-device-id', 'guest-device');
    const guest = renderHook(() => useOnlineRoom());

    await act(async () => host.result.current.createRoom('Ana'));
    await waitFor(() => expect(host.result.current.status).toBe('connected'));
    const code = host.result.current.code;
    expect(code).toHaveLength(6);

    await act(async () => guest.result.current.joinRoom(code!, 'Bia'));
    await waitFor(() => expect(guest.result.current.status).toBe('connected'));
    await waitFor(() => expect(host.result.current.members).toHaveLength(2));
    await waitFor(() => expect(guest.result.current.members.map((member) => member.name)).toEqual(['Ana', 'Bia']));

    const hostReceived = vi.fn();
    const guestReceived = vi.fn();
    act(() => {
      host.result.current.setSnapshotHandler(hostReceived);
      guest.result.current.setSnapshotHandler(guestReceived);
    });

    act(() => host.result.current.sendSnapshot({ turn: 1, owner: 'host' }));
    await waitFor(() => expect(guestReceived).toHaveBeenCalledWith({ turn: 1, owner: 'host' }));

    act(() => guest.result.current.sendSnapshot({ turn: 2, owner: 'guest' }));
    await waitFor(() => expect(hostReceived).toHaveBeenCalledWith({ turn: 2, owner: 'guest' }));
    await waitFor(() => expect(guestReceived).toHaveBeenCalledWith({ turn: 2, owner: 'guest' }));

    act(() => host.result.current.sendSnapshot({ turn: 3, owner: 'host' }));
    await waitFor(() => expect(guestReceived).toHaveBeenCalledWith({ turn: 3, owner: 'host' }));
    expect(hostReceived).toHaveBeenCalledTimes(1);
    expect(guestReceived).toHaveBeenCalledTimes(3);
    expect(mockChannel).not.toHaveBeenCalled();
  });

  it('reports a direct-connection failure without activating a server relay', async () => {
    window.sessionStorage.setItem('genova-device-id', 'guest-device');
    const guest = renderHook(() => useOnlineRoom());

    await act(async () => guest.result.current.joinRoom('ABC234', 'Bia'));
    await waitFor(() => expect(guest.result.current.status).toBe('error'));

    expect(guest.result.current.errorMessage).toBe('Sala não encontrada. Confira o código e tente de novo.');
    expect(mockChannel).not.toHaveBeenCalled();
  });
});
