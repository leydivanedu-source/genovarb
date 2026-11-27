import { describe, expect, it } from 'vitest';
import { assignSeats, reassignDepartedSeats } from '@/genova/multiplayer/seats';

const members = [
  { deviceId: 'host', name: 'Ana' },
  { deviceId: 'b', name: 'Bia' },
];

describe('online seats', () => {
  it('gives each player to a device in join order, extra players to the host', () => {
    expect(assignSeats([1, 2, 3], members)).toEqual({ 1: 'host', 2: 'b', 3: 'host' });
  });

  it('hands a departed device’s players to the host', () => {
    expect(reassignDepartedSeats({ 1: 'host', 2: 'b' }, [members[0]!])).toEqual({ 1: 'host', 2: 'host' });
  });
});
