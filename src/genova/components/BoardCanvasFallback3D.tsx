// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BOARD_TILES } from '../constants/boardData';
import { BoardTile, CameraViewMode, DiceResult, Player } from '../types/game';
import { CompanyOwnershipState, CompanyPlacementsState } from '../types/company';
import { getCompanyForTile } from '../constants/companies';
import { isBrokerageTile, getBrokerageForTile } from '../constants/brokerages';
import { resolvePawnVisualState, PawnVisualState } from '../constants/needs';
import {
  CAMERA_FOV_DEG,
  ZOOM_BUTTON_FACTOR,
  ZOOM_LIMIT_EPSILON,
  BOARD_GEOMETRIC_CENTER,
  clampCameraPhi,
  applySphericalCameraPose,
  computeBoardFraming,
  getZoomLimits,
} from '../utils/boardCamera';
import {
  GENOVA_CALM_PALETTE,
  DieRollAnimState,
  resolveCalmSectorAccent,
  getTargetDieQuaternion,
} from '../utils/boardVisuals';
import type { Board3DHandle, Board3DZoomState } from './Board3D';

export interface BoardCanvasFallback3DProps {
  players: Player[];
  activePlayerId: number;
  cameraView: CameraViewMode;
  cameraPresetTick?: number;
  diceResult: DiceResult | null;
  isRolling: boolean;
  isMoving: boolean;
  tiles?: BoardTile[];
  companyPlacements?: CompanyPlacementsState;
  companyOwnership?: CompanyOwnershipState;
  onZoomStateChange?: (state: Board3DZoomState) => void;
}

interface ScreenPoint {
  x: number;
  y: number;
  depth: number;
  visible: boolean;
}

interface PawnRuntimeState {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotZ: number;
  scaleXZ: number;
  scaleY: number;
  haloOpacity: number;
}

interface DieFaceDef {
  value: number;
  normal: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
}

// Face orientation matching Three.js BoxGeometry material order [1, 6, 2, 5, 3, 4]
// (+X:1, -X:6, +Y:2, -Y:5, +Z:3, -Z:4) so getTargetDieQuaternion lands exact values on +Y
const DIE_FACES: readonly DieFaceDef[] = [
  { value: 1, normal: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { value: 6, normal: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { value: 2, normal: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { value: 5, normal: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { value: 3, normal: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { value: 4, normal: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
];

const DIE_PIPS: Record<number, readonly [number, number][]> = {
  1: [[0, 0]],
  2: [
    [-0.45, -0.45],
    [0.45, 0.45],
  ],
  3: [
    [-0.45, -0.45],
    [0, 0],
    [0.45, 0.45],
  ],
  4: [
    [-0.45, -0.45],
    [0.45, -0.45],
    [-0.45, 0.45],
    [0.45, 0.45],
  ],
  5: [
    [-0.45, -0.45],
    [0.45, -0.45],
    [0, 0],
    [-0.45, 0.45],
    [0.45, 0.45],
  ],
  6: [
    [-0.45, -0.52],
    [0.45, -0.52],
    [-0.45, 0],
    [0.45, 0],
    [-0.45, 0.52],
    [0.45, 0.52],
  ],
};

// Reusable scratch math objects (zero GC per frame)
const _v3 = new THREE.Vector3();
const _camSpace = new THREE.Vector3();
const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _deltaQuat = new THREE.Quaternion();
const _faceNormal = new THREE.Vector3();
const _faceU = new THREE.Vector3();
const _faceV = new THREE.Vector3();
const _cornerWorld = new THREE.Vector3();
const _lightDir = new THREE.Vector3(0.42, 0.82, 0.38).normalize();
const _camToFace = new THREE.Vector3();

function projectWorld(
  x: number,
  y: number,
  z: number,
  camera: THREE.PerspectiveCamera,
  halfW: number,
  halfH: number
): ScreenPoint {
  _camSpace.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
  const depth = -_camSpace.z;
  if (depth <= 0.15) {
    return { x: 0, y: 0, depth, visible: false };
  }
  _v3.set(x, y, z).project(camera);
  return {
    x: (_v3.x + 1) * halfW,
    y: (1 - _v3.y) * halfH,
    depth,
    visible: true,
  };
}

function drawQuad(
  ctx: CanvasRenderingContext2D,
  pts: ScreenPoint[],
  fillStyle?: string,
  strokeStyle?: string,
  lineWidth = 1
) {
  if (pts.some((p) => !p.visible)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.closePath();
  if (fillStyle) {
    ctx.fillStyle = fillStyle;
    ctx.fill();
  }
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function abbreviateLabel(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const words = text.split(' ');
  if (words.length >= 2 && words[0].length <= maxChars - 2) {
    return `${words[0]} ${words[1].slice(0, Math.max(2, maxChars - words[0].length - 1))}`;
  }
  return `${text.slice(0, Math.max(3, maxChars - 1))}…`;
}

function drawPawnFace2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  visualState: PawnVisualState
) {
  const headBg =
    visualState === 'health_critical'
      ? '#fecdd3'
      : visualState === 'hospitalized'
      ? '#d1fae5'
      : visualState === 'hungry'
      ? '#ffedd5'
      : visualState === 'sleepy'
      ? '#ede9fe'
      : visualState === 'fatigued'
      ? '#fef9c3'
      : '#f8fafc';

  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, headBg);
  grad.addColorStop(1, '#cbd5e1');

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.stroke();

  if (r < 5.5) return;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.1, r * 0.14);

  if (visualState === 'hospitalized') {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-r * 0.1, -r * 0.62, r * 0.2, r * 0.44);
    ctx.fillRect(-r * 0.22, -r * 0.5, r * 0.44, r * 0.2);
    ctx.strokeStyle = '#065f46';
    ctx.beginPath();
    ctx.arc(0, r * 0.18, r * 0.25, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (visualState === 'health_critical') {
    ctx.strokeStyle = '#991b1b';
    const e = r * 0.28;
    const d = r * 0.13;
    ctx.beginPath();
    ctx.moveTo(-e - d, -r * 0.15 - d);
    ctx.lineTo(-e + d, -r * 0.15 + d);
    ctx.moveTo(-e + d, -r * 0.15 - d);
    ctx.lineTo(-e - d, -r * 0.15 + d);
    ctx.moveTo(e - d, -r * 0.15 - d);
    ctx.lineTo(e + d, -r * 0.15 + d);
    ctx.moveTo(e + d, -r * 0.15 - d);
    ctx.lineTo(e - d, -r * 0.15 + d);
    ctx.stroke();
  } else if (visualState === 'sleepy') {
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.12, r * 0.16, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.28, -r * 0.12, r * 0.16, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = '#4c1d95';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.28, r * 0.16, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (visualState === 'happy') {
    ctx.strokeStyle = '#065f46';
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.12, r * 0.14, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(r * 0.28, -r * 0.12, r * 0.14, 1.1 * Math.PI, 1.9 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, r * 0.1, r * 0.28, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-r * 0.28, -r * 0.14, Math.max(1.1, r * 0.11), 0, Math.PI * 2);
    ctx.arc(r * 0.28, -r * 0.14, Math.max(1.1, r * 0.11), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    if (visualState === 'fatigued' || visualState === 'hungry') {
      ctx.arc(0, r * 0.34, r * 0.22, 1.15 * Math.PI, 1.85 * Math.PI);
    } else {
      ctx.arc(0, r * 0.12, r * 0.22, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();
  }

  ctx.restore();
}

export const BoardCanvasFallback3D = forwardRef<Board3DHandle, BoardCanvasFallback3DProps>(
  (
    {
      players,
      activePlayerId,
      cameraView,
      cameraPresetTick = 0,
      diceResult,
      isRolling,
      isMoving,
      tiles,
      companyPlacements,
      companyOwnership,
      onZoomStateChange,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const emblemImgRef = useRef<HTMLImageElement | null>(null);

    const activeTiles = useMemo(() => (tiles && tiles.length > 0 ? tiles : BOARD_TILES), [tiles]);
    const activeTilesMap = useMemo(
      () => new Map<string, BoardTile>(activeTiles.map((t) => [t.id, t])),
      [activeTiles]
    );

    // Live prop refs for animation loop without remounting
    const playersRef = useRef<Player[]>(players);
    playersRef.current = players;
    const activePlayerIdRef = useRef<number>(activePlayerId);
    activePlayerIdRef.current = activePlayerId;
    const cameraViewRef = useRef<CameraViewMode>(cameraView);
    cameraViewRef.current = cameraView;
    const companyPlacementsRef = useRef<CompanyPlacementsState | undefined>(companyPlacements);
    companyPlacementsRef.current = companyPlacements;
    const companyOwnershipRef = useRef<CompanyOwnershipState | undefined>(companyOwnership);
    companyOwnershipRef.current = companyOwnership;
    const activeTilesRef = useRef<BoardTile[]>(activeTiles);
    activeTilesRef.current = activeTiles;
    const activeTilesMapRef = useRef<Map<string, BoardTile>>(activeTilesMap);
    activeTilesMapRef.current = activeTilesMap;
    const onZoomStateChangeRef = useRef<((state: Board3DZoomState) => void) | undefined>(
      onZoomStateChange
    );
    onZoomStateChangeRef.current = onZoomStateChange;

    // Camera spherical orbit & lookAt targets (identical to WebGL Board3D)
    const sphericalRef = useRef({
      radius: 64,
      theta: Math.PI / 4,
      phi: Math.PI / 3.3,
    });
    const sphericalTargetRef = useRef({
      radius: 64,
      theta: Math.PI / 4,
      phi: Math.PI / 3.3,
    });
    const lookAtRef = useRef({
      x: BOARD_GEOMETRIC_CENTER.x,
      y: BOARD_GEOMETRIC_CENTER.y,
      z: BOARD_GEOMETRIC_CENTER.z,
    });
    const lookAtTargetRef = useRef({
      x: BOARD_GEOMETRIC_CENTER.x,
      y: BOARD_GEOMETRIC_CENTER.y,
      z: BOARD_GEOMETRIC_CENTER.z,
    });
    const userOrbitedInFollowRef = useRef(false);
    const isDraggingRef = useRef(false);
    const previousPointerPositionRef = useRef({ x: 0, y: 0 });
    const pinchDistRef = useRef<number | null>(null);
    const defaultRadiusRef = useRef<number>(64);
    const userZoomFactorRef = useRef<number>(1);
    const lastZoomStateRef = useRef<Board3DZoomState>({ canZoomIn: true, canZoomOut: true });

    // Pawn animation & physics states
    const pawnStatesRef = useRef<Map<number, PawnRuntimeState>>(new Map());
    const pawnPrevTileIdRef = useRef<Map<number, string>>(new Map());
    const pawnMotionStateRef = useRef<
      Map<
        number,
        {
          startX: number;
          startY: number;
          startZ: number;
          targetX: number;
          targetY: number;
          targetZ: number;
          startTime: number;
          duration: number;
          hopApex: number;
          isTileStep: boolean;
        }
      >
    >(new Map());
    const pawnSettleStateRef = useRef<
      Map<number, { startTime: number; duration: number; intensity: number }>
    >(new Map());

    const prevIsMovingRef = useRef<boolean>(isMoving);
    const tileArrivalAnimRef = useRef<{
      tileId: string;
      startTime: number;
      duration: number;
      accentHex: string;
    } | null>(null);

    // 3D Dice runtime pose & roll animation
    const die1PoseRef = useRef({
      x: -1.45,
      y: 0.7,
      z: 0,
      quat: getTargetDieQuaternion(1, 0.2, new THREE.Quaternion()),
      shadowScale: 1,
      shadowOpacity: 0.65,
    });
    const die2PoseRef = useRef({
      x: 1.45,
      y: 0.7,
      z: 0,
      quat: getTargetDieQuaternion(6, -0.2, new THREE.Quaternion()),
      shadowScale: 1,
      shadowOpacity: 0.65,
    });
    const die1AnimRef = useRef<DieRollAnimState | null>(null);
    const die2AnimRef = useRef<DieRollAnimState | null>(null);

    const emitZoomState = useCallback(
      (radius: number, mode: CameraViewMode = cameraViewRef.current) => {
        const { minRadius, maxRadius } = getZoomLimits(mode, defaultRadiusRef.current);
        const nextState: Board3DZoomState = {
          canZoomIn: radius > minRadius + ZOOM_LIMIT_EPSILON,
          canZoomOut: radius < maxRadius - ZOOM_LIMIT_EPSILON,
        };
        const prev = lastZoomStateRef.current;
        if (prev.canZoomIn !== nextState.canZoomIn || prev.canZoomOut !== nextState.canZoomOut) {
          lastZoomStateRef.current = nextState;
          onZoomStateChangeRef.current?.(nextState);
        }
      },
      []
    );

    const setZoomRadiusTarget = useCallback(
      (nextRadius: number, applyImmediately = false) => {
        const mode = cameraViewRef.current;
        const { minRadius, maxRadius } = getZoomLimits(mode, defaultRadiusRef.current);
        const clamped = Math.max(minRadius, Math.min(maxRadius, nextRadius));
        sphericalTargetRef.current.radius = clamped;
        if (applyImmediately) {
          sphericalRef.current.radius = clamped;
        }
        userZoomFactorRef.current = clamped / Math.max(1, defaultRadiusRef.current);
        emitZoomState(clamped, mode);
      },
      [emitZoomState]
    );

    const stepZoom = useCallback(
      (direction: 'in' | 'out') => {
        isDraggingRef.current = false;
        pinchDistRef.current = null;
        const baseRadius = sphericalTargetRef.current.radius;
        const factor = direction === 'in' ? ZOOM_BUTTON_FACTOR : 1 / ZOOM_BUTTON_FACTOR;
        setZoomRadiusTarget(baseRadius * factor, false);
      },
      [setZoomRadiusTarget]
    );

    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => stepZoom('in'),
        zoomOut: () => stepZoom('out'),
      }),
      [stepZoom]
    );

    const applyCameraPresetTargets = useCallback(
      (mode: CameraViewMode, aspect: number, snapImmediately = false) => {
        userOrbitedInFollowRef.current = false;
        userZoomFactorRef.current = 1;

        const framing = computeBoardFraming(mode, aspect);
        defaultRadiusRef.current = framing.radius;

        if (mode === 'follow') {
          const activePawn = pawnStatesRef.current.get(activePlayerIdRef.current);
          const activePlayer =
            playersRef.current.find((p) => p.id === activePlayerIdRef.current) ||
            playersRef.current[0];
          const fallbackTile = activePlayer
            ? activeTilesMapRef.current.get(activePlayer.positionTileId) ||
              activeTilesRef.current[0]
            : activeTilesRef.current[0];

          const px = activePawn ? activePawn.x : fallbackTile.x;
          const py = activePawn ? activePawn.y : (fallbackTile.y || 0) + 0.5;
          const pz = activePawn ? activePawn.z : fallbackTile.z;

          sphericalTargetRef.current = {
            radius: framing.radius,
            theta: framing.theta,
            phi: framing.phi,
          };
          lookAtTargetRef.current = {
            x: px,
            y: py + framing.targetY,
            z: pz,
          };
        } else {
          sphericalTargetRef.current = {
            radius: framing.radius,
            theta: framing.theta,
            phi: framing.phi,
          };
          lookAtTargetRef.current = {
            x: BOARD_GEOMETRIC_CENTER.x,
            y: BOARD_GEOMETRIC_CENTER.y,
            z: BOARD_GEOMETRIC_CENTER.z,
          };
        }

        if (snapImmediately) {
          sphericalRef.current = { ...sphericalTargetRef.current };
          lookAtRef.current = { ...lookAtTargetRef.current };
        }

        emitZoomState(sphericalTargetRef.current.radius, mode);
      },
      [emitZoomState]
    );

    // Preload GENOVA center medallion emblem once
    useEffect(() => {
      let cancelled = false;
      const img = new Image();
      img.onload = () => {
        if (!cancelled) {
          emblemImgRef.current = img;
        }
      };
      img.src = '/assets/aistudio/file_000000004528820e94c8d111918371e5_265fcb2f.png';
      return () => {
        cancelled = true;
      };
    }, []);

    // Sync camera presets
    useEffect(() => {
      if (!containerRef.current) return;
      const w = Math.max(1, containerRef.current.clientWidth || window.innerWidth || 800);
      const h = Math.max(1, containerRef.current.clientHeight || window.innerHeight || 600);
      applyCameraPresetTargets(cameraView, w / h, false);
    }, [cameraView, cameraPresetTick, applyCameraPresetTargets]);

    // Trigger arrival highlight when movement finishes
    useEffect(() => {
      const wasMoving = prevIsMovingRef.current;
      prevIsMovingRef.current = isMoving;

      if (wasMoving && !isMoving) {
        const activePlayer = players.find((p) => p.id === activePlayerId);
        if (activePlayer) {
          const now = performance.now();
          pawnSettleStateRef.current.set(activePlayer.id, {
            startTime: now,
            duration: 380,
            intensity: 1.0,
          });
          const tile = activeTilesMap.get(activePlayer.positionTileId) || activeTiles[0];
          if (tile) {
            tileArrivalAnimRef.current = {
              tileId: tile.id,
              startTime: now,
              duration: 860,
              accentHex: resolveCalmSectorAccent(tile) || activePlayer.color.hex,
            };
          }
        }
      }
    }, [isMoving, players, activePlayerId, activeTilesMap, activeTiles]);

    // Update pawn target positions & trigger hopping animations
    useEffect(() => {
      const playersByTileId = new Map<string, Player[]>();
      players.forEach((p) => {
        const list = playersByTileId.get(p.positionTileId) || [];
        list.push(p);
        playersByTileId.set(p.positionTileId, list);
      });

      const now = performance.now();

      players.forEach((player) => {
        const tile = activeTilesMap.get(player.positionTileId) || activeTiles[0];
        const sameTilePlayers = playersByTileId.get(player.positionTileId) || [player];
        const playerIdxOnTile = sameTilePlayers.findIndex((p) => p.id === player.id);

        const isBranch = tile.side.startsWith('branch');
        let offsetX = 0;
        let offsetZ = 0;
        if (sameTilePlayers.length > 1) {
          const radius = isBranch ? 0.38 : 0.48;
          const angle = (playerIdxOnTile / sameTilePlayers.length) * Math.PI * 2;
          offsetX = Math.cos(angle) * radius;
          offsetZ = Math.sin(angle) * radius;
        }

        const baseTileHeight = tile.isCorner ? 0.65 : isBranch ? 0.42 : 0.5;
        const targetX = tile.x + offsetX;
        const targetZ = tile.z + offsetZ;
        const targetY = (tile.y || 0) + baseTileHeight;

        const existingPawn = pawnStatesRef.current.get(player.id);
        const prevTileId = pawnPrevTileIdRef.current.get(player.id);
        const isTileStep = prevTileId !== undefined && prevTileId !== player.positionTileId;
        pawnPrevTileIdRef.current.set(player.id, player.positionTileId);

        if (!existingPawn) {
          pawnStatesRef.current.set(player.id, {
            x: targetX,
            y: targetY,
            z: targetZ,
            rotX: 0,
            rotZ: 0,
            scaleXZ: 1,
            scaleY: 1,
            haloOpacity: player.id === activePlayerId ? 0.72 : 0.24,
          });
        } else {
          existingPawn.haloOpacity = player.id === activePlayerId ? 0.72 : 0.24;
          const existingMotion = pawnMotionStateRef.current.get(player.id);
          if (
            existingMotion &&
            Math.hypot(targetX - existingMotion.targetX, targetZ - existingMotion.targetZ) < 0.01 &&
            Math.abs(targetY - existingMotion.targetY) < 0.01
          ) {
            return;
          }

          const dist = Math.hypot(targetX - existingPawn.x, targetZ - existingPawn.z);
          const yDiff = Math.abs(targetY - existingPawn.y);
          if (dist > 0.02 || yDiff > 0.02) {
            pawnMotionStateRef.current.set(player.id, {
              startX: existingPawn.x,
              startY: existingPawn.y,
              startZ: existingPawn.z,
              targetX,
              targetY,
              targetZ,
              startTime: now,
              duration: isTileStep ? 365 : 240,
              hopApex: isTileStep ? 1.15 : 0.14,
              isTileStep,
            });
          }
        }
      });

      const activeIds = new Set(players.map((p) => p.id));
      pawnStatesRef.current.forEach((_, id) => {
        if (!activeIds.has(id)) {
          pawnStatesRef.current.delete(id);
          pawnPrevTileIdRef.current.delete(id);
          pawnMotionStateRef.current.delete(id);
          pawnSettleStateRef.current.delete(id);
        }
      });
    }, [players, activePlayerId, activeTilesMap, activeTiles]);

    // Trigger 3D dice physics animation
    useEffect(() => {
      if (isRolling) {
        const target1 = diceResult?.die1 || Math.floor(Math.random() * 6) + 1;
        const target2 = diceResult?.die2 || Math.floor(Math.random() * 6) + 1;

        const q1 = new THREE.Quaternion();
        getTargetDieQuaternion(target1, (Math.random() - 0.5) * 0.7, q1);
        die1AnimRef.current = {
          active: true,
          startTime: performance.now(),
          duration: 1180,
          apexY: 4.4 + Math.random() * 0.9,
          velX: (16 + Math.random() * 16) * (Math.random() < 0.5 ? -1 : 1),
          velY: (14 + Math.random() * 18) * (Math.random() < 0.5 ? -1 : 1),
          velZ: (12 + Math.random() * 16) * (Math.random() < 0.5 ? -1 : 1),
          driftX: (Math.random() - 0.5) * 1.3,
          driftZ: (Math.random() - 0.5) * 1.3,
          baseX: -1.45,
          baseZ: 0,
          targetQuat: q1,
        };

        const q2 = new THREE.Quaternion();
        getTargetDieQuaternion(target2, (Math.random() - 0.5) * 0.7, q2);
        die2AnimRef.current = {
          active: true,
          startTime: performance.now(),
          duration: 1180,
          apexY: 4.2 + Math.random() * 0.9,
          velX: (15 + Math.random() * 18) * (Math.random() < 0.5 ? -1 : 1),
          velY: (15 + Math.random() * 18) * (Math.random() < 0.5 ? -1 : 1),
          velZ: (14 + Math.random() * 16) * (Math.random() < 0.5 ? -1 : 1),
          driftX: (Math.random() - 0.5) * 1.3,
          driftZ: (Math.random() - 0.5) * 1.3,
          baseX: 1.45,
          baseZ: 0,
          targetQuat: q2,
        };
      } else if (diceResult) {
        if (!die1AnimRef.current || !die1AnimRef.current.active) {
          die1PoseRef.current.x = -1.45;
          die1PoseRef.current.y = 0.7;
          die1PoseRef.current.z = 0;
          getTargetDieQuaternion(diceResult.die1, 0.2, die1PoseRef.current.quat);
        }
        if (!die2AnimRef.current || !die2AnimRef.current.active) {
          die2PoseRef.current.x = 1.45;
          die2PoseRef.current.y = 0.7;
          die2PoseRef.current.z = 0;
          getTargetDieQuaternion(diceResult.die2, -0.2, die2PoseRef.current.quat);
        }
      }
    }, [isRolling, diceResult]);

    // Main 3D-Projected Canvas 2D Loop & Orbit/Zoom Input Listeners
    useEffect(() => {
      const container = containerRef.current;
      const canvas = canvasRef.current;
      if (!container || !canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let width = Math.max(1, container.clientWidth || window.innerWidth || 800);
      let height = Math.max(1, container.clientHeight || window.innerHeight || 600);
      let dpr = Math.min(window.devicePixelRatio || 1, 2);

      const syncCanvasSize = (w: number, h: number) => {
        width = Math.max(1, Math.round(w));
        height = Math.max(1, Math.round(h));
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
      };

      syncCanvasSize(width, height);

      const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, width / height, 0.1, 1000);
      cameraRef.current = camera;
      applyCameraPresetTargets(cameraViewRef.current, width / height, true);
      applySphericalCameraPose(camera, sphericalRef.current, lookAtRef.current);

      const updateDiePose = (
        pose: typeof die1PoseRef.current,
        anim: DieRollAnimState | null,
        now: number,
        delta: number
      ) => {
        if (!anim || !anim.active) return;
        const p = Math.min(1, (now - anim.startTime) / anim.duration);
        const restingY = 0.7;
        if (p < 0.7) {
          const fp = p / 0.7;
          const jumpHeight = anim.apexY * Math.sin(fp * Math.PI);
          pose.y = restingY + jumpHeight;
          const drift = Math.sin(fp * Math.PI);
          pose.x = anim.baseX + anim.driftX * drift;
          pose.z = anim.baseZ + anim.driftZ * drift;
          _tmpEuler.set(anim.velX * delta, anim.velY * delta, anim.velZ * delta, 'XYZ');
          _deltaQuat.setFromEuler(_tmpEuler);
          pose.quat.multiply(_deltaQuat);
          const hFactor = Math.min(1, jumpHeight / 4.8);
          pose.shadowScale = 1 + hFactor * 1.35;
          pose.shadowOpacity = 0.65 * (1 - hFactor * 0.72);
        } else if (p < 0.86) {
          const bp = (p - 0.7) / 0.16;
          const bounceHeight = 0.75 * Math.sin(bp * Math.PI);
          pose.y = restingY + bounceHeight;
          const rf = 1 - bp;
          pose.x = anim.baseX + anim.driftX * 0.22 * rf;
          pose.z = anim.baseZ + anim.driftZ * 0.22 * rf;
          pose.quat.slerp(anim.targetQuat, 0.24);
          pose.shadowScale = 1 + (bounceHeight / 0.75) * 0.35;
          pose.shadowOpacity = 0.55 + (1 - bp) * 0.1;
        } else if (p < 1) {
          const sp = (p - 0.86) / 0.14;
          pose.y = restingY + 0.2 * Math.sin(sp * Math.PI);
          pose.x = anim.baseX;
          pose.z = anim.baseZ;
          pose.quat.slerp(anim.targetQuat, 0.4);
          pose.shadowScale = 1;
          pose.shadowOpacity = 0.65;
        } else {
          pose.x = anim.baseX;
          pose.y = restingY;
          pose.z = anim.baseZ;
          pose.quat.copy(anim.targetQuat);
          pose.shadowScale = 1;
          pose.shadowOpacity = 0.65;
          anim.active = false;
        }
      };

      const draw3DBox = (
        cx: number,
        bottomY: number,
        cz: number,
        bw: number,
        bh: number,
        bl: number,
        topFill: string,
        sideFillA: string,
        sideFillB: string,
        strokeColor: string,
        strokeWidth: number,
        halfW: number,
        halfH: number
      ): { topCorners: ScreenPoint[]; topCenter: ScreenPoint } => {
        const hw = bw * 0.5;
        const hl = bl * 0.5;
        const topY = bottomY + bh;

        const t0 = projectWorld(cx - hw, topY, cz - hl, camera, halfW, halfH);
        const t1 = projectWorld(cx + hw, topY, cz - hl, camera, halfW, halfH);
        const t2 = projectWorld(cx + hw, topY, cz + hl, camera, halfW, halfH);
        const t3 = projectWorld(cx - hw, topY, cz + hl, camera, halfW, halfH);

        const b0 = projectWorld(cx - hw, bottomY, cz - hl, camera, halfW, halfH);
        const b1 = projectWorld(cx + hw, bottomY, cz - hl, camera, halfW, halfH);
        const b2 = projectWorld(cx + hw, bottomY, cz + hl, camera, halfW, halfH);
        const b3 = projectWorld(cx - hw, bottomY, cz + hl, camera, halfW, halfH);

        // Side faces visible from camera position
        if (camera.position.z > cz + hl * 0.2) {
          drawQuad(ctx, [t3, t2, b2, b3], sideFillA, strokeColor, strokeWidth * 0.7);
        }
        if (camera.position.z < cz - hl * 0.2) {
          drawQuad(ctx, [t1, t0, b0, b1], sideFillA, strokeColor, strokeWidth * 0.7);
        }
        if (camera.position.x > cx + hw * 0.2) {
          drawQuad(ctx, [t2, t1, b1, b2], sideFillB, strokeColor, strokeWidth * 0.7);
        }
        if (camera.position.x < cx - hw * 0.2) {
          drawQuad(ctx, [t0, t3, b3, b0], sideFillB, strokeColor, strokeWidth * 0.7);
        }

        drawQuad(ctx, [t0, t1, t2, t3], topFill, strokeColor, strokeWidth);
        const topCenter = projectWorld(cx, topY, cz, camera, halfW, halfH);
        return { topCorners: [t0, t1, t2, t3], topCenter };
      };

      const draw3DDie = (
        pose: typeof die1PoseRef.current,
        halfW: number,
        halfH: number
      ) => {
        const diceOriginY = 0.14;
        const diceOriginZ = -0.45;
        const wx = pose.x;
        const wy = diceOriginY + pose.y;
        const wz = diceOriginZ + pose.z;

        // Contact shadow on board medallion
        const shadowCenter = projectWorld(wx, 0.16, wz, camera, halfW, halfH);
        const shadowEdge = projectWorld(wx + 0.9 * pose.shadowScale, 0.16, wz, camera, halfW, halfH);
        if (shadowCenter.visible && shadowEdge.visible) {
          const rx = Math.max(4, Math.hypot(shadowEdge.x - shadowCenter.x, shadowEdge.y - shadowCenter.y));
          const ry = rx * Math.max(0.32, Math.cos(sphericalRef.current.phi));
          ctx.save();
          ctx.fillStyle = `rgba(0, 0, 0, ${(pose.shadowOpacity * 0.55).toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(shadowCenter.x, shadowCenter.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        const halfSize = 0.7;
        const visibleFaces: Array<{
          face: DieFaceDef;
          depth: number;
          corners: ScreenPoint[];
          shade: number;
          uVec: THREE.Vector3;
          vVec: THREE.Vector3;
          nVec: THREE.Vector3;
        }> = [];

        for (const face of DIE_FACES) {
          _faceNormal.set(face.normal[0], face.normal[1], face.normal[2]).applyQuaternion(pose.quat);
          const fcx = wx + _faceNormal.x * halfSize;
          const fcy = wy + _faceNormal.y * halfSize;
          const fcz = wz + _faceNormal.z * halfSize;

          _camToFace.set(camera.position.x - fcx, camera.position.y - fcy, camera.position.z - fcz);
          if (_faceNormal.dot(_camToFace) <= 0.01) continue;

          const uVec = new THREE.Vector3(face.u[0], face.u[1], face.u[2]).applyQuaternion(pose.quat);
          const vVec = new THREE.Vector3(face.v[0], face.v[1], face.v[2]).applyQuaternion(pose.quat);
          const nVec = _faceNormal.clone();

          const signs: [number, number][] = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ];
          const corners = signs.map(([su, sv]) => {
            _cornerWorld
              .set(fcx, fcy, fcz)
              .addScaledVector(uVec, su * halfSize)
              .addScaledVector(vVec, sv * halfSize);
            return projectWorld(_cornerWorld.x, _cornerWorld.y, _cornerWorld.z, camera, halfW, halfH);
          });

          if (corners.some((c) => !c.visible)) continue;
          const avgDepth =
            (corners[0].depth + corners[1].depth + corners[2].depth + corners[3].depth) * 0.25;
          const lightDot = Math.max(0.25, Math.min(1, _faceNormal.dot(_lightDir) * 0.55 + 0.55));
          visibleFaces.push({ face, depth: avgDepth, corners, shade: lightDot, uVec, vVec, nVec });
        }

        visibleFaces.sort((a, b) => b.depth - a.depth);

        for (const item of visibleFaces) {
          const r = Math.round(41 * item.shade + 8);
          const g = Math.round(55 * item.shade + 10);
          const b = Math.round(72 * item.shade + 14);
          drawQuad(
            ctx,
            item.corners,
            `rgb(${r}, ${g}, ${b})`,
            GENOVA_CALM_PALETTE.highlightBlueHex,
            1.6
          );

          // Projected 3D pips on the die face
          const pips = DIE_PIPS[item.face.value] || [];
          const faceSpanPx = Math.hypot(
            item.corners[1].x - item.corners[0].x,
            item.corners[1].y - item.corners[0].y
          );
          const pipRadius = Math.max(1.6, Math.min(6, faceSpanPx * 0.095));

          const fcx = wx + item.nVec.x * (halfSize + 0.01);
          const fcy = wy + item.nVec.y * (halfSize + 0.01);
          const fcz = wz + item.nVec.z * (halfSize + 0.01);

          for (const [pu, pv] of pips) {
            _cornerWorld
              .set(fcx, fcy, fcz)
              .addScaledVector(item.uVec, pu * halfSize)
              .addScaledVector(item.vVec, pv * halfSize);
            const sp = projectWorld(_cornerWorld.x, _cornerWorld.y, _cornerWorld.z, camera, halfW, halfH);
            if (!sp.visible) continue;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, pipRadius, 0, Math.PI * 2);
            ctx.fillStyle = '#E2E8F0';
            ctx.fill();
            ctx.strokeStyle = GENOVA_CALM_PALETTE.highlightBlueHex;
            ctx.lineWidth = Math.max(0.7, pipRadius * 0.25);
            ctx.stroke();
          }
        }
      };

      let animFrameId = 0;
      const animStartTime = performance.now();
      let lastFrameTime = animStartTime;

      const renderFrame = () => {
        animFrameId = requestAnimationFrame(renderFrame);
        const now = performance.now();
        const delta = Math.min(0.06, Math.max(0.001, (now - lastFrameTime) / 1000));
        lastFrameTime = now;
        const elapsedTime = (now - animStartTime) / 1000;

        // 1. Update pawn hopping animations
        pawnMotionStateRef.current.forEach((state, playerId) => {
          const pawn = pawnStatesRef.current.get(playerId);
          if (!pawn) return;
          const rawProgress = Math.min(1, (now - state.startTime) / state.duration);
          if (rawProgress < 1) {
            const ease =
              rawProgress < 0.5
                ? 4 * rawProgress * rawProgress * rawProgress
                : 1 - Math.pow(-2 * rawProgress + 2, 3) / 2;
            const sinArc = Math.sin(ease * Math.PI);
            pawn.x = state.startX + (state.targetX - state.startX) * ease;
            pawn.z = state.startZ + (state.targetZ - state.startZ) * ease;
            pawn.y = state.startY + (state.targetY - state.startY) * ease + state.hopApex * sinArc;
            if (state.isTileStep) {
              pawn.scaleY = 1 + 0.08 * sinArc;
              pawn.scaleXZ = 1 - 0.04 * sinArc;
            }
          } else {
            pawn.x = state.targetX;
            pawn.y = state.targetY;
            pawn.z = state.targetZ;
            pawn.scaleXZ = 1;
            pawn.scaleY = 1;
            pawnMotionStateRef.current.delete(playerId);
            if (state.isTileStep && !pawnSettleStateRef.current.has(playerId)) {
              pawnSettleStateRef.current.set(playerId, {
                startTime: now,
                duration: 210,
                intensity: 0.45,
              });
            }
          }
        });

        // 2. Update pawn landing settle animations
        pawnSettleStateRef.current.forEach((settle, playerId) => {
          const pawn = pawnStatesRef.current.get(playerId);
          if (!pawn || pawnMotionStateRef.current.has(playerId)) {
            pawnSettleStateRef.current.delete(playerId);
            return;
          }
          const p = Math.min(1, (now - settle.startTime) / settle.duration);
          if (p < 1) {
            const wave = Math.sin(p * Math.PI * 2) * (1 - p) * settle.intensity;
            pawn.scaleY = 1 - 0.14 * wave;
            pawn.scaleXZ = 1 + 0.08 * wave;
          } else {
            pawn.scaleXZ = 1;
            pawn.scaleY = 1;
            pawnSettleStateRef.current.delete(playerId);
          }
        });

        // 3. Smooth camera damping
        if (cameraViewRef.current === 'follow') {
          const activePawn = pawnStatesRef.current.get(activePlayerIdRef.current);
          if (activePawn) {
            lookAtTargetRef.current.x = activePawn.x;
            lookAtTargetRef.current.y = activePawn.y + 0.45;
            lookAtTargetRef.current.z = activePawn.z;
          }
        } else {
          lookAtTargetRef.current.x = BOARD_GEOMETRIC_CENTER.x;
          lookAtTargetRef.current.y = BOARD_GEOMETRIC_CENTER.y;
          lookAtTargetRef.current.z = BOARD_GEOMETRIC_CENTER.z;
        }

        const lookCur = lookAtRef.current;
        const lookTgt = lookAtTargetRef.current;
        lookCur.x = THREE.MathUtils.damp(lookCur.x, lookTgt.x, 14, delta);
        lookCur.y = THREE.MathUtils.damp(lookCur.y, lookTgt.y, 14, delta);
        lookCur.z = THREE.MathUtils.damp(lookCur.z, lookTgt.z, 14, delta);

        if (!isDraggingRef.current && pinchDistRef.current === null) {
          const cur = sphericalRef.current;
          const tgt = sphericalTargetRef.current;
          let deltaTheta = (tgt.theta - cur.theta) % (Math.PI * 2);
          if (deltaTheta > Math.PI) deltaTheta -= Math.PI * 2;
          if (deltaTheta < -Math.PI) deltaTheta += Math.PI * 2;
          const shortestTargetTheta = cur.theta + deltaTheta;
          cur.radius = THREE.MathUtils.damp(cur.radius, tgt.radius, 12, delta);
          cur.theta = THREE.MathUtils.damp(cur.theta, shortestTargetTheta, 12, delta);
          cur.phi = THREE.MathUtils.damp(cur.phi, tgt.phi, 12, delta);
        }

        applySphericalCameraPose(camera, sphericalRef.current, lookAtRef.current);

        // 4. Update dice physics
        updateDiePose(die1PoseRef.current, die1AnimRef.current, now, delta);
        updateDiePose(die2PoseRef.current, die2AnimRef.current, now, delta);

        // ============================================================
        // RENDER 3D SCENE ONTO 2D CANVAS
        // ============================================================
        ctx.save();
        ctx.scale(dpr, dpr);

        const halfW = width * 0.5;
        const halfH = height * 0.5;

        // Background
        ctx.fillStyle = GENOVA_CALM_PALETTE.outerBgHex;
        ctx.fillRect(0, 0, width, height);

        // Subtle radial ambient glow behind the board
        const bgGrad = ctx.createRadialGradient(
          halfW,
          halfH,
          Math.min(width, height) * 0.08,
          halfW,
          halfH,
          Math.max(width, height) * 0.65
        );
        bgGrad.addColorStop(0, 'rgba(30, 52, 78, 0.32)');
        bgGrad.addColorStop(1, 'rgba(8, 14, 24, 0)');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);

        // A. Board Base Pedestal (44 x 1.2 x 44)
        draw3DBox(
          0,
          -1.3,
          0,
          44,
          1.2,
          44,
          GENOVA_CALM_PALETTE.boardBaseHex,
          '#111B27',
          '#14202F',
          'rgba(82, 97, 116, 0.55)',
          1.2,
          halfW,
          halfH
        );

        // Inner Courtyard Arena (31.5 x 31.5)
        const courtyardPts = [
          projectWorld(-15.75, 0, -15.75, camera, halfW, halfH),
          projectWorld(15.75, 0, -15.75, camera, halfW, halfH),
          projectWorld(15.75, 0, 15.75, camera, halfW, halfH),
          projectWorld(-15.75, 0, 15.75, camera, halfW, halfH),
        ];
        drawQuad(ctx, courtyardPts, '#162230', 'rgba(82, 97, 116, 0.35)', 1);

        // Minimalist Courtyard Axis Lines
        const axisH1 = projectWorld(-14.75, 0.01, 0, camera, halfW, halfH);
        const axisH2 = projectWorld(14.75, 0.01, 0, camera, halfW, halfH);
        const axisV1 = projectWorld(0, 0.01, -14.75, camera, halfW, halfH);
        const axisV2 = projectWorld(0, 0.01, 14.75, camera, halfW, halfH);
        ctx.strokeStyle = 'rgba(82, 97, 116, 0.30)';
        ctx.lineWidth = 1.2;
        if (axisH1.visible && axisH2.visible) {
          ctx.beginPath();
          ctx.moveTo(axisH1.x, axisH1.y);
          ctx.lineTo(axisH2.x, axisH2.y);
          ctx.stroke();
        }
        if (axisV1.visible && axisV2.visible) {
          ctx.beginPath();
          ctx.moveTo(axisV1.x, axisV1.y);
          ctx.lineTo(axisV2.x, axisV2.y);
          ctx.stroke();
        }

        // Alternative branch path connectors
        const tilesList = activeTilesRef.current;
        const tilesMap = activeTilesMapRef.current;
        ctx.strokeStyle = 'rgba(135, 206, 235, 0.25)';
        ctx.lineWidth = 3;
        for (const tile of tilesList) {
          for (const nextId of tile.nextTileIds) {
            const nextTile = tilesMap.get(nextId);
            if (!nextTile) continue;
            if (tile.side.startsWith('branch') || nextTile.side.startsWith('branch')) {
              const p1 = projectWorld(tile.x, 0.04, tile.z, camera, halfW, halfH);
              const p2 = projectWorld(nextTile.x, 0.04, nextTile.z, camera, halfW, halfH);
              if (p1.visible && p2.visible) {
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.stroke();
              }
            }
          }
        }

        // B. Circular Center Medallion (radius 4.6)
        const medallionSegs = 36;
        const outerPoly: ScreenPoint[] = [];
        const innerPoly: ScreenPoint[] = [];
        for (let i = 0; i < medallionSegs; i++) {
          const ang = (i / medallionSegs) * Math.PI * 2;
          outerPoly.push(
            projectWorld(Math.cos(ang) * 4.6, 0.09, Math.sin(ang) * 4.6, camera, halfW, halfH)
          );
          innerPoly.push(
            projectWorld(Math.cos(ang) * 4.2, 0.095, Math.sin(ang) * 4.2, camera, halfW, halfH)
          );
        }
        drawQuad(ctx, outerPoly, GENOVA_CALM_PALETTE.boardBaseHex, GENOVA_CALM_PALETTE.dividerHex, 1.8);
        drawQuad(ctx, innerPoly, undefined, 'rgba(135, 206, 235, 0.35)', 1.2);

        const medCenter = projectWorld(0, 0.1, 0, camera, halfW, halfH);
        const medRight = projectWorld(4.2, 0.1, 0, camera, halfW, halfH);
        if (medCenter.visible && medRight.visible) {
          const medRadiusPx = Math.hypot(medRight.x - medCenter.x, medRight.y - medCenter.y);
          if (emblemImgRef.current && medRadiusPx > 14) {
            const img = emblemImgRef.current;
            const imgW = medRadiusPx * 1.15;
            const imgH = imgW * (img.naturalHeight / Math.max(1, img.naturalWidth));
            ctx.save();
            ctx.globalAlpha = 0.85;
            ctx.drawImage(img, medCenter.x - imgW * 0.5, medCenter.y - imgH * 0.58, imgW, imgH);
            ctx.restore();
          }
          const labelPt = projectWorld(0, 0.11, 2.7, camera, halfW, halfH);
          if (labelPt.visible && medRadiusPx > 18) {
            ctx.fillStyle = GENOVA_CALM_PALETTE.highlightBlueHex;
            ctx.font = `800 ${Math.max(9, Math.min(20, medRadiusPx * 0.24))}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('GENOVA', labelPt.x, labelPt.y);
          }
        }

        // C. 3D Extruded Tiles (depth-sorted back to front)
        const currentPlayers = playersRef.current;
        const activePlayer = currentPlayers.find((p) => p.id === activePlayerIdRef.current);
        const activeTileId = activePlayer?.positionTileId;
        const placements = companyPlacementsRef.current;
        const ownership = companyOwnershipRef.current;

        const arrivalAnim = tileArrivalAnimRef.current;
        let arrivalProgress = 0;
        if (arrivalAnim) {
          arrivalProgress = Math.min(1, (now - arrivalAnim.startTime) / arrivalAnim.duration);
          if (arrivalProgress >= 1) {
            tileArrivalAnimRef.current = null;
          }
        }

        const sortedTiles = tilesList
          .map((tile) => {
            const dx = camera.position.x - tile.x;
            const dy = camera.position.y - (tile.y || 0);
            const dz = camera.position.z - tile.z;
            return { tile, distSq: dx * dx + dy * dy + dz * dz };
          })
          .sort((a, b) => b.distSq - a.distSq);

        for (const { tile } of sortedTiles) {
          const isBranch = tile.side.startsWith('branch');
          const tileW = tile.isCorner ? 3.4 : isBranch ? 2.0 : 3.0;
          const tileL = tileW;
          const tileH = tile.isCorner ? 0.65 : isBranch ? 0.42 : 0.5;
          const isArrivalTile = arrivalAnim && arrivalAnim.tileId === tile.id && arrivalProgress < 1;
          const liftY = isArrivalTile ? 0.12 * Math.sin(arrivalProgress * Math.PI) : 0;
          const baseY = (tile.y || 0) + liftY;
          const topY = baseY + tileH;

          const sectorAccent = resolveCalmSectorAccent(tile);
          const isBrokerage = isBrokerageTile(tile.id);
          const brokerageInfo = isBrokerage ? getBrokerageForTile(tile.id) : null;
          const company = placements ? getCompanyForTile(tile.id, placements) : null;
          const ownerId = company && ownership ? ownership[company.id] : null;
          const ownerPlayer =
            ownerId !== null && ownerId !== undefined
              ? currentPlayers.find((p) => p.id === ownerId) || null
              : null;

          const borderColor = ownerPlayer
            ? ownerPlayer.color.hex
            : tile.id === activeTileId
            ? GENOVA_CALM_PALETTE.highlightBlueHex
            : GENOVA_CALM_PALETTE.dividerHex;
          const borderWidth = ownerPlayer || tile.id === activeTileId ? 2 : 1.1;

          const { topCorners, topCenter } = draw3DBox(
            tile.x,
            baseY,
            tile.z,
            tileW,
            tileH,
            tileL,
            isArrivalTile ? '#32465D' : GENOVA_CALM_PALETTE.tileSurfaceHex,
            '#1B2634',
            '#202D3E',
            borderColor,
            borderWidth,
            halfW,
            halfH
          );

          // Top sector accent strip projected cleanly on tile surface
          const hw = tileW * 0.48;
          const hl = tileL * 0.48;
          const stripDepth = tileL * 0.14;
          const s0 = projectWorld(tile.x - hw, topY + 0.008, tile.z - hl, camera, halfW, halfH);
          const s1 = projectWorld(tile.x + hw, topY + 0.008, tile.z - hl, camera, halfW, halfH);
          const s2 = projectWorld(
            tile.x + hw,
            topY + 0.008,
            tile.z - hl + stripDepth,
            camera,
            halfW,
            halfH
          );
          const s3 = projectWorld(
            tile.x - hw,
            topY + 0.008,
            tile.z - hl + stripDepth,
            camera,
            halfW,
            halfH
          );
          drawQuad(ctx, [s0, s1, s2, s3], sectorAccent);

          // Active tile highlight frame
          if (tile.id === activeTileId) {
            drawQuad(ctx, topCorners, 'rgba(135, 206, 235, 0.12)', GENOVA_CALM_PALETTE.highlightBlueHex, 2.2);
          }

          // Projected screen span of this tile to scale typography crisply
          if (topCenter.visible && topCorners[0].visible && topCorners[1].visible) {
            const tileScreenSpan = Math.min(
              Math.hypot(topCorners[1].x - topCorners[0].x, topCorners[1].y - topCorners[0].y),
              Math.hypot(topCorners[2].x - topCorners[1].x, topCorners[2].y - topCorners[1].y)
            );

            if (tile.id === '30' && tileScreenSpan > 16) {
              // Hospital Central medical cross
              const crossR = Math.max(3.5, Math.min(10, tileScreenSpan * 0.19));
              const thick = Math.max(2, crossR * 0.42);
              ctx.fillStyle = GENOVA_CALM_PALETTE.hospitalCoralHex;
              ctx.fillRect(topCenter.x - thick * 0.5, topCenter.y - crossR, thick, crossR * 2);
              ctx.fillRect(topCenter.x - crossR, topCenter.y - thick * 0.5, crossR * 2, thick);
            } else if (tile.id === '0' && tileScreenSpan > 16) {
              ctx.fillStyle = GENOVA_CALM_PALETTE.sectorTealHex;
              ctx.font = `800 ${Math.max(8, Math.min(14, tileScreenSpan * 0.22))}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('PARTIDA', topCenter.x, topCenter.y);
            } else if (tileScreenSpan >= 18) {
              // Tile ID badge
              ctx.fillStyle = GENOVA_CALM_PALETTE.highlightBlueHex;
              ctx.font = `700 ${Math.max(7, Math.min(11, tileScreenSpan * 0.18))}px "JetBrains Mono", monospace`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              const idText = tile.isCorner || isBranch ? tile.id : `#${tile.id}`;
              ctx.fillText(idText, topCenter.x, topCenter.y - tileScreenSpan * 0.15);

              // Concise title when tile is large enough on screen
              if (tileScreenSpan >= 34) {
                const displayName = brokerageInfo
                  ? brokerageInfo.name
                  : company
                  ? company.name
                  : tile.name;
                const fontSize = Math.max(7.5, Math.min(11, tileScreenSpan * 0.14));
                ctx.fillStyle = '#F1F5F9';
                ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
                ctx.fillText(
                  abbreviateLabel(displayName, tileScreenSpan > 58 ? 14 : 9),
                  topCenter.x,
                  topCenter.y + tileScreenSpan * 0.1
                );
              }
            }
          }
        }

        // D. Depth-sorted foreground actors (Dice + Player Pawns)
        type ActorDrawCmd = { depthSq: number; draw: () => void };
        const actorCmds: ActorDrawCmd[] = [];

        // Dice commands
        const d1DistSq =
          Math.pow(camera.position.x - die1PoseRef.current.x, 2) +
          Math.pow(camera.position.y - (0.14 + die1PoseRef.current.y), 2) +
          Math.pow(camera.position.z - (-0.45 + die1PoseRef.current.z), 2);
        actorCmds.push({
          depthSq: d1DistSq,
          draw: () => draw3DDie(die1PoseRef.current, halfW, halfH),
        });

        const d2DistSq =
          Math.pow(camera.position.x - die2PoseRef.current.x, 2) +
          Math.pow(camera.position.y - (0.14 + die2PoseRef.current.y), 2) +
          Math.pow(camera.position.z - (-0.45 + die2PoseRef.current.z), 2);
        actorCmds.push({
          depthSq: d2DistSq,
          draw: () => draw3DDie(die2PoseRef.current, halfW, halfH),
        });

        // Player Pawns commands
        for (const player of currentPlayers) {
          const pawn = pawnStatesRef.current.get(player.id);
          if (!pawn) continue;

          const distSq =
            Math.pow(camera.position.x - pawn.x, 2) +
            Math.pow(camera.position.y - (pawn.y + 0.35), 2) +
            Math.pow(camera.position.z - pawn.z, 2);

          actorCmds.push({
            depthSq: distSq,
            draw: () => {
              const visualState = resolvePawnVisualState(player);
              const isHopping = pawnMotionStateRef.current.has(player.id);
              const phase = elapsedTime + player.id * 1.3;
              const postureBob = isHopping
                ? 0
                : visualState === 'happy'
                ? Math.abs(Math.sin(phase * 4.2)) * 0.08
                : visualState === 'normal'
                ? 0.015 * Math.sin(phase * 2.0)
                : -0.02;

              const basePt = projectWorld(pawn.x, pawn.y + 0.02, pawn.z, camera, halfW, halfH);
              const topBodyPt = projectWorld(
                pawn.x,
                pawn.y + (0.48 + postureBob) * pawn.scaleY,
                pawn.z,
                camera,
                halfW,
                halfH
              );
              const headPt = projectWorld(
                pawn.x,
                pawn.y + (0.64 + postureBob) * pawn.scaleY,
                pawn.z,
                camera,
                halfW,
                halfH
              );
              const edgePt = projectWorld(
                pawn.x + 0.45 * pawn.scaleXZ,
                pawn.y + 0.02,
                pawn.z,
                camera,
                halfW,
                halfH
              );

              if (!basePt.visible || !headPt.visible || !edgePt.visible) return;
              const baseR = Math.max(5.5, Math.hypot(edgePt.x - basePt.x, edgePt.y - basePt.y));
              const squashY = Math.max(0.38, Math.cos(sphericalRef.current.phi));

              // Active player glowing floor ring
              if (player.id === activePlayerIdRef.current) {
                ctx.save();
                ctx.strokeStyle = player.color.hex;
                ctx.lineWidth = 2.4;
                ctx.globalAlpha = 0.85;
                ctx.beginPath();
                ctx.ellipse(basePt.x, basePt.y, baseR * 1.65, baseR * 1.65 * squashY, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
              }

              // Base halo disc
              ctx.save();
              ctx.fillStyle = player.color.hex;
              ctx.globalAlpha = pawn.haloOpacity * 0.45;
              ctx.beginPath();
              ctx.ellipse(basePt.x, basePt.y, baseR * 1.25, baseR * 1.25 * squashY, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();

              // Dark slate pedestal rim
              ctx.fillStyle = '#293748';
              ctx.strokeStyle = '#0F172A';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.ellipse(basePt.x, basePt.y, baseR * 1.05, baseR * 1.05 * squashY, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              // Colored 3D cylinder body
              const bodyW = baseR * 0.84;
              const bodyGrad = ctx.createLinearGradient(
                basePt.x - bodyW,
                topBodyPt.y,
                basePt.x + bodyW,
                basePt.y
              );
              bodyGrad.addColorStop(0, player.color.hex);
              bodyGrad.addColorStop(1, '#0F172A');

              ctx.fillStyle = player.color.hex;
              ctx.beginPath();
              ctx.moveTo(basePt.x - bodyW, basePt.y);
              ctx.lineTo(topBodyPt.x - bodyW * 0.82, topBodyPt.y);
              ctx.lineTo(topBodyPt.x + bodyW * 0.82, topBodyPt.y);
              ctx.lineTo(basePt.x + bodyW, basePt.y);
              ctx.closePath();
              ctx.fill();

              // Subtle shading overlay on right half of cylinder
              ctx.save();
              ctx.globalAlpha = 0.22;
              ctx.fillStyle = bodyGrad;
              ctx.fill();
              ctx.restore();

              ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
              ctx.lineWidth = 1;
              ctx.stroke();

              // Top cap of body
              ctx.fillStyle = player.color.hex;
              ctx.beginPath();
              ctx.ellipse(
                topBodyPt.x,
                topBodyPt.y,
                bodyW * 0.82,
                bodyW * 0.82 * squashY,
                0,
                0,
                Math.PI * 2
              );
              ctx.fill();

              // Expressive head sphere
              const headR = Math.max(4.5, baseR * 0.62);
              drawPawnFace2D(ctx, headPt.x, headPt.y, headR, visualState);
            },
          });
        }

        actorCmds.sort((a, b) => b.depthSq - a.depthSq);
        for (const cmd of actorCmds) {
          cmd.draw();
        }

        ctx.restore();
      };

      renderFrame();

      // Resize observer + viewport listener
      let lastMeasuredW = width;
      let lastMeasuredH = height;
      const handleResize = () => {
        if (!containerRef.current || !cameraRef.current) return;
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;
        if (w <= 0 || h <= 0) return;
        if (w === lastMeasuredW && h === lastMeasuredH) return;
        lastMeasuredW = w;
        lastMeasuredH = h;
        syncCanvasSize(w, h);

        const newAspect = w / Math.max(1, h);
        cameraRef.current.aspect = newAspect;
        cameraRef.current.updateProjectionMatrix();

        const mode = cameraViewRef.current;
        const framing = computeBoardFraming(mode, newAspect);
        defaultRadiusRef.current = framing.radius;

        const { minRadius, maxRadius } = getZoomLimits(mode, framing.radius);
        const nextRadius = Math.max(
          minRadius,
          Math.min(maxRadius, framing.radius * userZoomFactorRef.current)
        );
        sphericalRef.current.radius = nextRadius;
        sphericalTargetRef.current.radius = nextRadius;

        if (mode !== 'follow') {
          lookAtRef.current = { ...BOARD_GEOMETRIC_CENTER };
          lookAtTargetRef.current = { ...BOARD_GEOMETRIC_CENTER };
          if (!userOrbitedInFollowRef.current) {
            sphericalRef.current.theta = framing.theta;
            sphericalRef.current.phi = framing.phi;
            sphericalTargetRef.current.theta = framing.theta;
            sphericalTargetRef.current.phi = framing.phi;
          }
        }
        emitZoomState(nextRadius, mode);
      };

      window.addEventListener('resize', handleResize);
      const visualViewport = typeof window !== 'undefined' ? window.visualViewport : null;
      visualViewport?.addEventListener('resize', handleResize);
      const resizeObserver =
        typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
      resizeObserver?.observe(container);

      // Orbit & Zoom gestures (identical to WebGL Board3D)
      const onMouseDown = (e: MouseEvent) => {
        if (e.button !== 0) return;
        isDraggingRef.current = true;
        sphericalTargetRef.current.theta = sphericalRef.current.theta;
        sphericalTargetRef.current.phi = sphericalRef.current.phi;
        previousPointerPositionRef.current = { x: e.clientX, y: e.clientY };
      };

      const onMouseMove = (e: MouseEvent) => {
        if (!isDraggingRef.current) return;
        const deltaX = e.clientX - previousPointerPositionRef.current.x;
        const deltaY = e.clientY - previousPointerPositionRef.current.y;
        if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) {
          userOrbitedInFollowRef.current = true;
        }
        sphericalRef.current.theta -= deltaX * 0.007;
        sphericalRef.current.phi = clampCameraPhi(
          sphericalRef.current.phi - deltaY * 0.007,
          sphericalRef.current.radius,
          lookAtRef.current.y
        );
        sphericalTargetRef.current.theta = sphericalRef.current.theta;
        sphericalTargetRef.current.phi = sphericalRef.current.phi;
        previousPointerPositionRef.current = { x: e.clientX, y: e.clientY };
      };

      const onMouseUp = () => {
        isDraggingRef.current = false;
      };

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const modeScale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
        const normalizedDelta = Math.max(-140, Math.min(140, e.deltaY * modeScale));
        const sensitivity = e.ctrlKey ? 0.0045 : 0.0014;
        const factor = Math.exp(normalizedDelta * sensitivity);
        setZoomRadiusTarget(sphericalTargetRef.current.radius * factor, false);
      };

      const onTouchStart = (e: TouchEvent) => {
        if (e.cancelable) e.preventDefault();
        if (e.touches.length === 1) {
          isDraggingRef.current = true;
          pinchDistRef.current = null;
          sphericalTargetRef.current.theta = sphericalRef.current.theta;
          sphericalTargetRef.current.phi = sphericalRef.current.phi;
          previousPointerPositionRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
          };
        } else if (e.touches.length === 2) {
          isDraggingRef.current = false;
          sphericalTargetRef.current.theta = sphericalRef.current.theta;
          sphericalTargetRef.current.phi = sphericalRef.current.phi;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchDistRef.current = Math.hypot(dx, dy);
        } else {
          isDraggingRef.current = false;
          pinchDistRef.current = null;
        }
      };

      const onTouchMove = (e: TouchEvent) => {
        if (e.cancelable) e.preventDefault();
        if (e.touches.length === 1 && isDraggingRef.current) {
          const deltaX = e.touches[0].clientX - previousPointerPositionRef.current.x;
          const deltaY = e.touches[0].clientY - previousPointerPositionRef.current.y;
          if (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1) {
            userOrbitedInFollowRef.current = true;
          }
          sphericalRef.current.theta -= deltaX * 0.008;
          sphericalRef.current.phi = clampCameraPhi(
            sphericalRef.current.phi - deltaY * 0.008,
            sphericalRef.current.radius,
            lookAtRef.current.y
          );
          sphericalTargetRef.current.theta = sphericalRef.current.theta;
          sphericalTargetRef.current.phi = sphericalRef.current.phi;
          previousPointerPositionRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
          };
        } else if (e.touches.length === 2 && pinchDistRef.current !== null) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          if (dist > 4 && pinchDistRef.current > 4) {
            const rawRatio = Math.max(0.75, Math.min(1.35, pinchDistRef.current / dist));
            const dampedRatio = 1 + (rawRatio - 1) * 0.85;
            setZoomRadiusTarget(sphericalRef.current.radius * dampedRatio, true);
          }
          pinchDistRef.current = dist;
        }
      };

      const onTouchEnd = (e: TouchEvent) => {
        if (e.touches.length === 1) {
          pinchDistRef.current = null;
          isDraggingRef.current = true;
          sphericalTargetRef.current.radius = sphericalRef.current.radius;
          sphericalTargetRef.current.theta = sphericalRef.current.theta;
          sphericalTargetRef.current.phi = sphericalRef.current.phi;
          previousPointerPositionRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
          };
        } else {
          isDraggingRef.current = false;
          pinchDistRef.current = null;
        }
      };

      const onTouchCancel = () => {
        isDraggingRef.current = false;
        pinchDistRef.current = null;
      };

      const onSafariGesture = (e: Event) => {
        if (e.cancelable) e.preventDefault();
      };

      canvas.style.touchAction = 'none';
      canvas.addEventListener('mousedown', onMouseDown);
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      window.addEventListener('blur', onMouseUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('touchstart', onTouchStart, { passive: false });
      canvas.addEventListener('touchmove', onTouchMove, { passive: false });
      canvas.addEventListener('touchend', onTouchEnd, { passive: true });
      canvas.addEventListener('touchcancel', onTouchCancel, { passive: true });
      canvas.addEventListener('gesturestart', onSafariGesture, { passive: false });
      canvas.addEventListener('gesturechange', onSafariGesture, { passive: false });
      canvas.addEventListener('gestureend', onSafariGesture, { passive: false });

      return () => {
        cancelAnimationFrame(animFrameId);
        window.removeEventListener('resize', handleResize);
        visualViewport?.removeEventListener('resize', handleResize);
        resizeObserver?.disconnect();
        canvas.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        window.removeEventListener('blur', onMouseUp);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('touchstart', onTouchStart);
        canvas.removeEventListener('touchmove', onTouchMove);
        canvas.removeEventListener('touchend', onTouchEnd);
        canvas.removeEventListener('touchcancel', onTouchCancel);
        canvas.removeEventListener('gesturestart', onSafariGesture);
        canvas.removeEventListener('gesturechange', onSafariGesture);
        canvas.removeEventListener('gestureend', onSafariGesture);
      };
    }, [applyCameraPresetTargets, emitZoomState, setZoomRadiusTarget]);

    return (
      <div
        ref={containerRef}
        className="absolute inset-0 w-full h-full bg-[#080E18] touch-none cursor-grab active:cursor-grabbing"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>
    );
  }
);

BoardCanvasFallback3D.displayName = 'BoardCanvasFallback3D';
