import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '@/genova/App';

const room = vi.hoisted(() => ({
  snapshot: null as Record<string, any> | null,
  receive: null as ((snapshot: unknown) => void) | null,
  zoomIn: vi.fn(),
}));

vi.mock('@/genova/multiplayer/useOnlineRoom', () => ({
  normalizeRoomCode: (code: string) => code,
  useOnlineRoom: () => ({
    status: 'connected', role: 'host', code: 'ABC123', deviceId: 'host', errorMessage: null,
    members: [{ deviceId: 'host', name: 'Ana' }, { deviceId: 'guest', name: 'Bia' }],
    createRoom: vi.fn(), joinRoom: vi.fn(), leaveRoom: vi.fn(),
    sendSnapshot: (snapshot: Record<string, any>) => { room.snapshot = snapshot; },
    setSnapshotHandler: (handler: ((snapshot: unknown) => void) | null) => { room.receive = handler; },
  }),
}));
vi.mock('@/genova/components/OpeningVideoSplash', async (importOriginal) => ({ ...(await importOriginal<object>()), OpeningVideoSplash: () => null }));
vi.mock('@/genova/components/Board3D', async () => {
  const React = await import('react');
  return { Board3D: React.forwardRef((_props, ref) => {
    React.useImperativeHandle(ref, () => ({ zoomIn: room.zoomIn, zoomOut: vi.fn() }));
    return <canvas aria-label="Tabuleiro" />;
  }) };
});
vi.mock('@/genova/components/CardResultModal', () => ({
  CardResultModal: () => <button>Continuar resultado</button>,
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); room.snapshot = null; room.receive = null; });

function startMatch() {
  render(<App />);
  const newMatchButton = screen.getAllByRole('button', { name: /Nova partida/i })[0];
  if (!newMatchButton) throw new Error('Menu indisponível');
  fireEvent.click(newMatchButton);
  fireEvent.click(screen.getByRole('button', { name: /Começar o Jogo/i }));
  const snapshot = room.snapshot;
  const receive = room.receive;
  if (!snapshot || !receive) throw new Error('A partida não publicou seu estado');
  return { snapshot, receive };
}

describe('Online spectator turns', () => {
  it('keeps the same board and zoom available while another player acts', () => {
    const { snapshot, receive } = startMatch();
    const board = screen.getByLabelText('Tabuleiro');
    act(() => receive({ ...snapshot, activePlayerIndex: 1, currentTurn: 2 }));
    expect(screen.getByLabelText('Tabuleiro')).toBe(board);
    fireEvent.click(screen.getByRole('button', { name: /Aproximar/i }));
    expect(room.zoomIn).toHaveBeenCalledOnce();
  });

  it('removes turn actions while waiting and restores them on the local turn', () => {
    const { snapshot, receive } = startMatch();
    act(() => receive({ ...snapshot, activePlayerIndex: 1, currentTurn: 2 }));
    expect(screen.queryByRole('button', { name: /Jogar os Dados/i })).toBeNull();
    act(() => receive({ ...snapshot, activePlayerIndex: 0, currentTurn: 3 }));
    expect(screen.getByRole('button', { name: /Jogar os Dados/i })).toBeEnabled();
  });

  it('only renders the active player’s result choice on the controlling device', () => {
    const { snapshot, receive } = startMatch();
    const pending = { ...snapshot, pendingCardResult: { playerId: 2 } };
    act(() => receive({ ...pending, activePlayerIndex: 1, currentTurn: 2 }));
    expect(screen.queryByRole('button', { name: 'Continuar resultado' })).toBeNull();
    act(() => receive({ ...pending, activePlayerIndex: 0, currentTurn: 3 }));
    expect(screen.getByRole('button', { name: 'Continuar resultado' })).toBeEnabled();
  });
});