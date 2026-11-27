import * as THREE from 'three';
import { BoardTile } from '../types/game';

// Paleta de concentração GENOVA (tons frios, foscos e pouco saturados para partidas prolongadas)
export const GENOVA_CALM_PALETTE = {
  outerBgHex: '#080E18',
  outerBgThree: 0x080e18,
  boardBaseHex: '#192534',
  boardBaseThree: 0x192534,
  courtyardThree: 0x192534,
  tileSurfaceHex: '#293748',
  tileSurfaceThree: 0x293748,
  tileCornerHex: '#293748',
  tileBranchHex: '#293748',
  tileHeaderBgHex: '#293748',
  tileSideThree: 0x293748,
  dividerHex: '#526174',
  dividerThree: 0x526174,
  highlightBlueHex: '#87CEEB',
  highlightBlueThree: 0x87ceeb,
  sectorTealHex: '#4FBFA8',
  sectorBlueHex: '#429DD1',
  sectorGoldHex: '#D9AC60',
  sectorPurpleHex: '#9676C3',
  hospitalCoralHex: '#D96B6B',
} as const;

/**
 * Converte cores vibrantes originais das casas/setores para a paleta suave e pouco saturada
 * sem alterar os dados lógicos das 40 casas.
 */
export function resolveCalmSectorAccent(tile: BoardTile): string {
  if (tile.id === '0') return GENOVA_CALM_PALETTE.sectorTealHex;
  if (tile.id === '30') return GENOVA_CALM_PALETTE.hospitalCoralHex;

  const district = (tile.districtId || '').toLowerCase();
  if (district.includes('tech')) return GENOVA_CALM_PALETTE.sectorBlueHex;
  if (district.includes('finance')) return GENOVA_CALM_PALETTE.sectorGoldHex;
  if (district.includes('market')) return GENOVA_CALM_PALETTE.sectorPurpleHex;
  if (district.includes('governance')) return GENOVA_CALM_PALETTE.sectorTealHex;

  const raw = (tile.accentColor || '').toLowerCase();
  if (raw === '#10b981' || raw === '#34d399' || raw === '#059669') {
    return GENOVA_CALM_PALETTE.sectorTealHex;
  }
  if (raw === '#f59e0b' || raw === '#fbbf24' || raw === '#fb923c') {
    return GENOVA_CALM_PALETTE.sectorGoldHex;
  }
  if (raw === '#8b5cf6' || raw === '#a78bfa' || raw === '#c084fc' || raw === '#f472b6') {
    return GENOVA_CALM_PALETTE.sectorPurpleHex;
  }
  return GENOVA_CALM_PALETTE.sectorBlueHex;
}

export interface DieRollAnimState {
  active: boolean;
  startTime: number;
  duration: number;
  apexY: number;
  velX: number;
  velY: number;
  velZ: number;
  driftX: number;
  driftZ: number;
  baseX: number;
  baseZ: number;
  targetQuat: THREE.Quaternion;
}

const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpYawQuat = new THREE.Quaternion();
const _tmpBaseQuat = new THREE.Quaternion();
const _upAxis = new THREE.Vector3(0, 1, 0);

/**
 * Computes the target resting quaternion so the die's face `value` (1..6) points straight up (+Y)
 * with an organic horizontal yaw angle.
 */
export function getTargetDieQuaternion(
  value: number,
  yaw: number,
  outQuat: THREE.Quaternion
): THREE.Quaternion {
  switch (value) {
    case 1:
      _tmpEuler.set(0, 0, Math.PI / 2);
      break;
    case 6:
      _tmpEuler.set(0, 0, -Math.PI / 2);
      break;
    case 2:
      _tmpEuler.set(0, 0, 0);
      break;
    case 5:
      _tmpEuler.set(Math.PI, 0, 0);
      break;
    case 3:
      _tmpEuler.set(-Math.PI / 2, 0, 0);
      break;
    case 4:
      _tmpEuler.set(Math.PI / 2, 0, 0);
      break;
    default:
      _tmpEuler.set(0, 0, 0);
  }
  _tmpBaseQuat.setFromEuler(_tmpEuler);
  _tmpYawQuat.setFromAxisAngle(_upAxis, yaw);
  outQuat.copy(_tmpYawQuat).multiply(_tmpBaseQuat);
  return outQuat;
}
