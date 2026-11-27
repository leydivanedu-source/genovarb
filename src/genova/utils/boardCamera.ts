// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import * as THREE from 'three';
import { CameraViewMode } from '../types/game';

// Camera safety & zoom constants (single source of truth across buttons, wheel, and pinch)
export const CAMERA_FOV_DEG = 45;
export const MIN_CAMERA_PHI = 0.06;
export const MAX_CAMERA_PHI = Math.PI / 2.3; // ~78.26° polar angle — prevents grazing/clipping into tiles
export const MIN_CAMERA_WORLD_Y = 2.2; // Guarantees camera never passes through or below the board
export const ZOOM_BUTTON_FACTOR = 0.85; // Smooth, clearly perceptible ~15% radius step per tap (~17.6% visual scale change)
export const ZOOM_LIMIT_EPSILON = 0.15;

/**
 * Real geometric center of the 40-tile GENOVA board.
 * - Outer perimeter tiles span [-19.7, +19.7] in X and Z (center = 0, 0).
 * - Base pedestal 44x44 spans [-22.0, +22.0] in X and Z (center = 0, 0).
 * - Center circular medallion (radius 4.6) and courtyard axes are centered at (0, 0).
 *
 * Locking board orbit target strictly to (0, 0, 0) guarantees rotational invariance:
 * projected board center stays at NDC (0, 0), radial distance stays constant, and
 * apparent scale of central elements stays stable across all 360° horizontal angles.
 */
export const BOARD_GEOMETRIC_CENTER: Readonly<{ x: number; y: number; z: number }> = Object.freeze({
  x: 0,
  y: 0,
  z: 0,
});

// Outer perimeter bounds of the 40-tile board (tile edges ±19.7, base pedestal ±22.0)
export const BOARD_FIT_TILE_POINTS: readonly [number, number, number][] = [
  [-19.7, 0, -19.7],
  [-19.7, 0.7, -19.7],
  [19.7, 0, -19.7],
  [19.7, 0.7, -19.7],
  [-19.7, 0, 19.7],
  [-19.7, 0.7, 19.7],
  [19.7, 0, 19.7],
  [19.7, 0.7, 19.7],
  [0, 0.65, -19.5],
  [0, 0.65, 19.5],
  [-19.5, 0.65, 0],
  [19.5, 0.65, 0],
];

export const BOARD_FIT_BASE_POINTS: readonly [number, number, number][] = [
  [-22.0, -0.1, -22.0],
  [22.0, -0.1, -22.0],
  [-22.0, -0.1, 22.0],
  [22.0, -0.1, 22.0],
];

export interface CameraSphericalState {
  radius: number;
  theta: number;
  phi: number;
}

export interface CameraTargetState {
  x: number;
  y: number;
  z: number;
}

export interface BoardFramingResult {
  radius: number;
  theta: number;
  phi: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}

// Reusable scratch objects for frustum-based responsive board framing (zero runtime GC)
const _fitCamera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, 1, 0.1, 1000);
const _fitPoint = new THREE.Vector3();
const _cameraPosScratch = new THREE.Vector3();

/**
 * Clamps polar angle `phi` so the camera stays within [MIN_CAMERA_PHI, MAX_CAMERA_PHI]
 * AND never drops below MIN_CAMERA_WORLD_Y — preserving the exact spherical `radius`
 * instead of distorting `y` independently (which would alter radial distance).
 */
export function clampCameraPhi(phi: number, radius: number, targetY: number): number {
  const safeRadius = Math.max(0.001, radius);
  const minCosPhi = (MIN_CAMERA_WORLD_Y - targetY) / safeRadius;
  const maxPhiByHeight =
    minCosPhi >= 1
      ? MIN_CAMERA_PHI
      : minCosPhi <= -1
      ? MAX_CAMERA_PHI
      : Math.acos(minCosPhi);
  const upperPhi = Math.max(MIN_CAMERA_PHI, Math.min(MAX_CAMERA_PHI, maxPhiByHeight));
  return Math.max(MIN_CAMERA_PHI, Math.min(upperPhi, phi));
}

/**
 * Computes exact Cartesian camera position on the orbit sphere around `target`.
 * Guarantees `||pos - target|| === spherical.radius` for every azimuth angle `theta`.
 */
export function computeSphericalCameraPosition(
  spherical: CameraSphericalState,
  target: CameraTargetState,
  out: THREE.Vector3 = _cameraPosScratch
): THREE.Vector3 {
  const safePhi = clampCameraPhi(spherical.phi, spherical.radius, target.y);
  const sinPhi = Math.sin(safePhi);
  const cosPhi = Math.cos(safePhi);

  out.set(
    target.x + spherical.radius * sinPhi * Math.sin(spherical.theta),
    target.y + spherical.radius * cosPhi,
    target.z + spherical.radius * sinPhi * Math.cos(spherical.theta)
  );
  return out;
}

/**
 * Positions `camera` on the orbit sphere centered strictly on `target` and aims at `target`.
 * Never mutates `camera.fov` or `camera.aspect`.
 */
export function applySphericalCameraPose(
  camera: THREE.PerspectiveCamera,
  spherical: CameraSphericalState,
  target: CameraTargetState
): void {
  computeSphericalCameraPosition(spherical, target, camera.position);
  camera.lookAt(target.x, target.y, target.z);
  camera.updateMatrixWorld();
}

/**
 * Computes responsive camera framing (radius, initial azimuth/polar angles) for the
 * exact rendering area between the top HUD and bottom HUD (`rawAspect = stageW / stageH`).
 *
 * CRITICAL INVARIANT:
 * In `isometric` and `topdown` modes, the camera target is ALWAYS fixed at the exact
 * geometric center of the board (0, 0, 0). Never offsets targetX/targetZ in world space,
 * ensuring the board center remains pinned to the exact center of the rendering stage
 * and apparent scale remains invariant across all 360° horizontal rotations.
 */
export function computeBoardFraming(mode: CameraViewMode, rawAspect: number): BoardFramingResult {
  const aspect = Math.max(0.38, Math.min(3.2, rawAspect || 1));

  if (mode === 'follow') {
    const radius = aspect >= 1.25 ? 12.5 : aspect >= 0.85 ? 14.0 : 15.8;
    return {
      radius,
      theta: Math.PI / 4,
      phi: Math.PI / 3.3,
      targetX: 0,
      targetY: 0.45,
      targetZ: 0,
    };
  }

  let theta: number;
  let phi: number;

  if (mode === 'topdown') {
    // Visão aérea / mapa tático completo (Norte no topo, Sul embaixo)
    theta = 0;
    phi = 0.08;
  } else {
    // Visão 3D Isométrica: adapta suavemente ângulo e elevação em telas retrato estreitas
    // para ampliar a presença visual do tabuleiro sem recortar nenhuma extremidade
    const t = Math.max(0, Math.min(1, (aspect - 0.62) / (1.05 - 0.62)));
    const smoothT = t * t * (3 - 2 * t);
    theta = 0.34 + (Math.PI / 4 - 0.34) * smoothT;
    phi = 0.62 + (0.85 - 0.62) * smoothT;
  }

  const targetX = BOARD_GEOMETRIC_CENTER.x;
  const targetY = BOARD_GEOMETRIC_CENTER.y;
  const targetZ = BOARD_GEOMETRIC_CENTER.z;

  // Tight, balanced margins keeping all tiles AND outer base pedestal inside the stage viewport
  const tileFillX = 0.91;
  const tileFillY = 0.88;
  const baseFillX = 0.985;
  const baseFillY = 0.96;

  _fitCamera.fov = CAMERA_FOV_DEG;
  _fitCamera.aspect = aspect;
  _fitCamera.updateProjectionMatrix();

  let lo = 22;
  let hi = 240;

  for (let iter = 0; iter < 24; iter++) {
    const mid = (lo + hi) * 0.5;
    applySphericalCameraPose(
      _fitCamera,
      { radius: mid, theta, phi },
      { x: targetX, y: targetY, z: targetZ }
    );

    let fits = true;
    for (let i = 0; i < BOARD_FIT_TILE_POINTS.length; i++) {
      const pt = BOARD_FIT_TILE_POINTS[i];
      _fitPoint.set(pt[0], pt[1], pt[2]).project(_fitCamera);
      if (Math.abs(_fitPoint.x) > tileFillX || Math.abs(_fitPoint.y) > tileFillY) {
        fits = false;
        break;
      }
    }
    if (fits) {
      for (let i = 0; i < BOARD_FIT_BASE_POINTS.length; i++) {
        const pt = BOARD_FIT_BASE_POINTS[i];
        _fitPoint.set(pt[0], pt[1], pt[2]).project(_fitCamera);
        if (Math.abs(_fitPoint.x) > baseFillX || Math.abs(_fitPoint.y) > baseFillY) {
          fits = false;
          break;
        }
      }
    }
    if (fits) {
      hi = mid;
    } else {
      lo = mid;
    }
  }

  return {
    radius: hi,
    theta,
    phi,
    targetX,
    targetY,
    targetZ,
  };
}

export function getZoomLimits(
  mode: CameraViewMode,
  defaultRadius: number
): { minRadius: number; maxRadius: number } {
  if (mode === 'follow') {
    return {
      minRadius: 7.5,
      maxRadius: Math.max(28, defaultRadius * 1.9),
    };
  }
  return {
    minRadius: 22,
    maxRadius: Math.min(260, Math.max(82, defaultRadius * 1.35)),
  };
}
