// @ts-nocheck -- imported GENOVA code written for a looser tsconfig (no noUncheckedIndexedAccess); behaviour verified in the browser.
import React, { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import genovaLogoAsset from '@/assets/genova-logo.png.asset.json';
import * as THREE from 'three';
import { BOARD_TILES } from '../constants/boardData';
import { BoardTile, CameraViewMode, DiceResult, Player } from '../types/game';
import { getChallengeCardForTile } from '../constants/challengeCards';
import { CompanyOwnershipState, CompanyPlacementsState } from '../types/company';
import { getCompanyForTile } from '../constants/companies';
import { isBrokerageTile, getBrokerageForTile } from '../constants/brokerages';
import { resolvePawnVisualState, PawnVisualState } from '../constants/needs';
import { formatCurrencyCents } from '../utils/currency';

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
import {
  createResilientWebGLRenderer,
  createSoftwareFramePacer,
  disposeThreeHierarchy,
} from '../utils/webglSupport';
import { BoardCanvasFallback3D } from './BoardCanvasFallback3D';

export interface Board3DZoomState {
  canZoomIn: boolean;
  canZoomOut: boolean;
}

export interface Board3DHandle {
  zoomIn: () => void;
  zoomOut: () => void;
}

interface Board3DProps {
  players: Player[];
  activePlayerId: number;
  cameraView: CameraViewMode;
  cameraPresetTick?: number;
  diceResult: DiceResult | null;
  isRolling: boolean;
  isMoving: boolean;
  tiles?: BoardTile[];
  onTileClick?: (tileId: string) => void;
  companyPlacements?: CompanyPlacementsState;
  companyOwnership?: CompanyOwnershipState;
  onZoomStateChange?: (state: Board3DZoomState) => void;
}

// Shared calm palette and sector accent helpers imported from ../utils/boardVisuals

// Helper para quebra inteligente de linhas e ajuste dinâmico de fonte preservando nomes completos
function fitAndWrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  baseFontSize: number,
  fontFamily: string
): { lines: string[]; fontSize: number; lineHeight: number } {
  const words = text.split(' ');
  let fontSize = baseFontSize;

  while (fontSize >= 18) {
    ctx.font = `bold ${fontSize}px ${fontFamily}`;
    const lines: string[] = [];
    let currentLine = words[0];
    let wordTooWide = false;

    for (let i = 0; i < words.length; i++) {
      if (ctx.measureText(words[i]).width > maxWidth) {
        wordTooWide = true;
        break;
      }
    }

    if (!wordTooWide) {
      for (let i = 1; i < words.length; i++) {
        const testLine = `${currentLine} ${words[i]}`;
        if (ctx.measureText(testLine).width <= maxWidth) {
          currentLine = testLine;
        } else {
          lines.push(currentLine);
          currentLine = words[i];
        }
      }
      lines.push(currentLine);

      if (lines.length <= 3) {
        return {
          lines,
          fontSize,
          lineHeight: Math.round(fontSize * 1.25),
        };
      }
    }

    fontSize -= 2;
  }

  // Fallback seguro
  return {
    lines: [text],
    fontSize: 18,
    lineHeight: 22,
  };
}

// Generate canvas texture for tile face with high resolution (512x512), matte slate palette, and calm sector strips
function createTileTexture(
  tile: BoardTile,
  companyPlacements?: CompanyPlacementsState,
  companyOwnership?: CompanyOwnershipState,
  players?: Player[],
  maxAnisotropy: number = 8
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const isBranch = tile.side.startsWith('branch');
  const sectorAccent = resolveCalmSectorAccent(tile);

  // 1. Matte slate-blue surface (#293748 reference across all tiles)
  ctx.fillStyle = GENOVA_CALM_PALETTE.tileSurfaceHex;
  ctx.fillRect(0, 0, 512, 512);

  // Consulta se existe empresa alocada nesta casa ou se é uma corretora de valores
  const isBrokerage = isBrokerageTile(tile.id);
  const brokerageInfo = isBrokerage ? getBrokerageForTile(tile.id) : null;
  const company = companyPlacements ? getCompanyForTile(tile.id, companyPlacements) : null;
  const ownerId = company && companyOwnership ? companyOwnership[company.id] : null;
  const ownerPlayer =
    ownerId !== null && ownerId !== undefined && players
      ? players.find((p) => p.id === ownerId) || null
      : null;

  // 2. Minimalist Top Sector Accent Strip on unified #293748 surface
  const topStripHeight = tile.isCorner ? 14 : 12;
  const headerBandHeight = tile.isCorner ? 56 : isBranch ? 48 : 50;

  ctx.fillStyle = sectorAccent;
  ctx.fillRect(6, 6, 500, topStripHeight);

  // Indicador discreto na faixa superior quando há proprietário ou corretora
  if (ownerPlayer) {
    ctx.fillStyle = ownerPlayer.color.hex;
    ctx.fillRect(6, 6 + topStripHeight - 4, 500, 4);
  } else if (isBrokerage && brokerageInfo) {
    ctx.fillStyle = GENOVA_CALM_PALETTE.highlightBlueHex;
    ctx.fillRect(6, 6 + topStripHeight - 3, 500, 3);
  }

  // Subtle divider line below header area (#526174)
  ctx.fillStyle = 'rgba(82, 97, 116, 0.55)';
  ctx.fillRect(16, 6 + topStripHeight + headerBandHeight, 480, 1.5);

  // 3. Clean Outer Tile Border (#526174 reference border; or owner accent border when owned)
  ctx.strokeStyle = ownerPlayer ? ownerPlayer.color.hex : GENOVA_CALM_PALETTE.dividerHex;
  ctx.lineWidth = ownerPlayer ? 8 : 6;
  ctx.strokeRect(3, 3, 506, 506);

  const headerTextY = 6 + topStripHeight + headerBandHeight / 2;

  // 4. Tile ID / Index badge
  ctx.fillStyle = GENOVA_CALM_PALETTE.highlightBlueHex;
  ctx.font = 'bold 24px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    tile.isCorner || isBranch ? tile.id : `#${tile.id}`,
    488,
    headerTextY
  );

  // 5. Category / Sector / Owner label
  ctx.fillStyle = ownerPlayer
    ? ownerPlayer.color.hex
    : isBrokerage
    ? GENOVA_CALM_PALETTE.highlightBlueHex
    : '#CBD5E1';
  ctx.font = 'bold 19px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const tagLabel = isBrokerage
    ? 'MESA DE NEGOCIAÇÃO'
    : ownerPlayer
    ? `DONO: ${ownerPlayer.name.toUpperCase()}`
    : company
    ? `${company.sector.toUpperCase()} · ${formatCurrencyCents(company.basePrice)}`
    : tile.isFork
    ? 'BIFURCAÇÃO'
    : tile.category.toUpperCase();
  ctx.fillText(tagLabel, 22, headerTextY);

  // 6. Tile Title: Nome completo da empresa, corretora ou casa
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (tile.id === '0') {
    ctx.fillStyle = GENOVA_CALM_PALETTE.sectorTealHex;
    ctx.font = 'bold 56px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('PARTIDA', 256, 214);
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('INÍCIO DO CICLO', 256, 270);
    ctx.fillStyle = GENOVA_CALM_PALETTE.sectorTealHex;
    ctx.beginPath();
    ctx.moveTo(222, 316);
    ctx.lineTo(290, 316);
    ctx.lineTo(256, 362);
    ctx.fill();
  } else if (tile.id === '30') {
    // Identidade visual do Hospital Central da GENOVA (Casa Especial #30) em tons suaves
    ctx.fillStyle = GENOVA_CALM_PALETTE.hospitalCoralHex;
    ctx.fillRect(238, 114, 36, 88);
    ctx.fillRect(212, 140, 88, 36);
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    ctx.strokeRect(212, 140, 88, 36);
    ctx.strokeRect(238, 114, 36, 88);

    ctx.fillStyle = '#F1F5F9';
    ctx.font = 'bold 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('HOSPITAL CENTRAL', 256, 258);

    ctx.fillStyle = GENOVA_CALM_PALETTE.sectorTealHex;
    ctx.font = 'bold 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('DA GENOVA', 256, 296);

    ctx.fillStyle = '#E5B4B4';
    ctx.font = 'bold 19px "JetBrains Mono", monospace';
    ctx.fillText('INTERNAÇÃO & REABILITAÇÃO', 256, 436);
  } else {
    // Nome preferencial: Nome da corretora se for corretora, empresa se presente, senão nome da casa
    const displayName = brokerageInfo ? brokerageInfo.name : company ? company.name : tile.name;
    const baseFontSize = tile.isCorner ? 37 : isBranch ? 29 : 33;
    const { lines, fontSize, lineHeight } = fitAndWrapText(
      ctx,
      displayName,
      432,
      baseFontSize,
      '"Plus Jakarta Sans", sans-serif'
    );

    const centerY = 242;
    const totalTextHeight = lines.length * lineHeight;
    const startY = centerY - totalTextHeight / 2 + lineHeight / 2;

    ctx.fillStyle = '#F1F5F9';
    ctx.font = `bold ${fontSize}px "Plus Jakarta Sans", sans-serif`;

    lines.forEach((line, idx) => {
      ctx.fillText(line, 256, startY + idx * lineHeight);
    });

    // Subtle footer divider line
    ctx.fillStyle = 'rgba(82, 97, 116, 0.45)';
    ctx.fillRect(28, 392, 456, 1.5);

    // Subtitle / Indicator no rodapé com cores suaves
    const hasCard = getChallengeCardForTile(tile.id) !== null;

    if (isBrokerage) {
      ctx.font = 'bold 19px "JetBrains Mono", monospace';
      ctx.fillStyle = GENOVA_CALM_PALETTE.highlightBlueHex;
      ctx.fillText('REVENDA P2P & RECOMPRA (-20%)', 256, hasCard ? 422 : 442);

      if (hasCard) {
        ctx.font = 'bold 17px "JetBrains Mono", monospace';
        ctx.fillStyle = GENOVA_CALM_PALETTE.sectorPurpleHex;
        ctx.fillText('DESAFIO CASE', 256, 460);
      }
    } else if (company) {
      if (ownerPlayer) {
        ctx.font = 'bold 19px "JetBrains Mono", monospace';
        ctx.fillStyle = ownerPlayer.color.hex;
        ctx.fillText(`PROPRIETÁRIO: ${ownerPlayer.name.toUpperCase()}`, 256, hasCard ? 422 : 442);
      } else {
        ctx.font = 'bold 19px "JetBrains Mono", monospace';
        ctx.fillStyle =
          company.tier === 'premium'
            ? GENOVA_CALM_PALETTE.sectorGoldHex
            : company.tier === 'intermediate'
            ? GENOVA_CALM_PALETTE.sectorBlueHex
            : GENOVA_CALM_PALETTE.sectorTealHex;
        const tierLabel =
          company.tier === 'premium'
            ? 'PREMIUM · §1.000,00'
            : company.tier === 'intermediate'
            ? 'INTERMEDIÁRIA · §600,00'
            : 'ECONÔMICA · §150,00';
        ctx.fillText(`DISPONÍVEL: ${formatCurrencyCents(company.basePrice)} (${tierLabel})`, 256, hasCard ? 422 : 442);
      }

      if (hasCard) {
        ctx.font = 'bold 17px "JetBrains Mono", monospace';
        ctx.fillStyle = GENOVA_CALM_PALETTE.sectorPurpleHex;
        ctx.fillText('DESAFIO CASE', 256, 460);
      }
    } else {
      ctx.font = 'bold 20px "JetBrains Mono", monospace';
      if (tile.isFork) {
        ctx.fillStyle = GENOVA_CALM_PALETTE.sectorGoldHex;
        ctx.fillText('ESCOLHA DE ROTA', 256, 442);
      } else if (isBranch) {
        ctx.fillStyle = '#94A3B8';
        const branchLabel = tile.districtName ? tile.districtName.toUpperCase() : 'RAMIFICAÇÃO';
        ctx.fillText(branchLabel.slice(0, 22), 256, 442);
      } else if (hasCard) {
        ctx.fillStyle = GENOVA_CALM_PALETTE.sectorPurpleHex;
        ctx.fillText('DESAFIO CASE', 256, 442);
      } else {
        ctx.fillStyle = '#7E90A6';
        ctx.fillText('GENOVA CASE', 256, 442);
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
  return texture;
}

// Generate die face textures (1 to 6) with matte slate-blue styling matching the board center
function createDieMaterials(): THREE.MeshStandardMaterial[] {
  const materials: THREE.MeshStandardMaterial[] = [];
  const facePipPositions: Record<number, [number, number][]> = {
    1: [[128, 128]],
    2: [
      [70, 70],
      [186, 186],
    ],
    3: [
      [70, 70],
      [128, 128],
      [186, 186],
    ],
    4: [
      [70, 70],
      [186, 70],
      [70, 186],
      [186, 186],
    ],
    5: [
      [70, 70],
      [186, 70],
      [128, 128],
      [70, 186],
      [186, 186],
    ],
    6: [
      [70, 60],
      [186, 60],
      [70, 128],
      [186, 128],
      [70, 196],
      [186, 196],
    ],
  };

  const faceNumbers = [1, 6, 2, 5, 3, 4];

  faceNumbers.forEach((num) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Matte slate die face base
    ctx.fillStyle = GENOVA_CALM_PALETTE.boardBaseHex;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = GENOVA_CALM_PALETTE.highlightBlueHex;
    ctx.lineWidth = 7;
    ctx.strokeRect(8, 8, 240, 240);

    // Inner matte panel
    ctx.fillStyle = GENOVA_CALM_PALETTE.tileSurfaceHex;
    ctx.fillRect(14, 14, 228, 228);

    // Pips (soft ice-blue & off-white)
    const pips = facePipPositions[num] || [];
    pips.forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 21, 0, Math.PI * 2);
      ctx.fillStyle = '#E2E8F0';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = GENOVA_CALM_PALETTE.highlightBlueHex;
      ctx.stroke();
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    materials.push(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.72,
        metalness: 0.06,
      })
    );
  });

  return materials;
}

// Reusable math objects for Zero-GC in animation loop
const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _deltaQuat = new THREE.Quaternion();

function createDiceShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.75)');
  grad.addColorStop(0.4, 'rgba(0, 0, 0, 0.45)');
  grad.addColorStop(0.8, 'rgba(0, 0, 0, 0.15)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

// DieRollAnimState imported from ../utils/boardVisuals

// Gera textura facial/expressiva adaptativa para a esfera superior do peão de acordo com o estado de necessidades
function createPawnExpressionTexture(visualState: PawnVisualState): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  // Base da cabeça do peão
  ctx.fillStyle =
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
      : '#ffffff';
  ctx.fillRect(0, 0, 256, 128);

  ctx.strokeStyle = '#0f172a';
  ctx.fillStyle = '#0f172a';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawFaceAt = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);

    if (visualState === 'sleepy') {
      // Olhos fechados e bocejo
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-14, -4, 7, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, -4, 7, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      // Boca em bocejo (oval aberta)
      ctx.fillStyle = '#4c1d95';
      ctx.beginPath();
      ctx.ellipse(0, 12, 7, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (visualState === 'fatigued') {
      // Olhos semicerrados cansados e boca arqueada
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-21, -6);
      ctx.lineTo(-7, -3);
      ctx.moveTo(7, -3);
      ctx.lineTo(21, -6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 15, 8, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    } else if (visualState === 'hungry') {
      // Expressão faminta com olhos expressivos e boca ondulada
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.arc(-13, -5, 4.5, 0, Math.PI * 2);
      ctx.arc(13, -5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9a3412';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(-5, 11, 5, 0, Math.PI);
      ctx.arc(5, 11, 5, Math.PI, Math.PI * 2);
      ctx.stroke();
    } else if (visualState === 'health_critical') {
      // Expressão debilitada (olhos em X e linha abatida)
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-18, -10);
      ctx.lineTo(-8, 0);
      ctx.moveTo(-8, -10);
      ctx.lineTo(-18, 0);
      ctx.moveTo(8, -10);
      ctx.lineTo(18, 0);
      ctx.moveTo(18, -10);
      ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 15, 9, 1.1 * Math.PI, 1.9 * Math.PI);
      ctx.stroke();
    } else if (visualState === 'hospitalized') {
      // Em recuperação no hospital: olhos serenos fechados e cruz médica na testa
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-3, -22, 6, 14);
      ctx.fillRect(-7, -18, 14, 6);
      ctx.strokeStyle = '#065f46';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(-13, -2, 6, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(13, -2, 6, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 10, 7, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    } else if (visualState === 'happy') {
      // Felicidade elevada: olhos alegres e sorriso amplo
      ctx.strokeStyle = '#065f46';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-13, -5, 6, 1.1 * Math.PI, 1.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(13, -5, 6, 1.1 * Math.PI, 1.9 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 6, 10, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
    } else {
      // Normal: olhos nítidos e sorriso leve
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-12, -5, 4, 0, Math.PI * 2);
      ctx.arc(12, -5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 6, 7, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    ctx.restore();
  };

  // Repete em 2 quadrantes horizontais da esfera para visibilidade em qualquer ângulo de câmera
  drawFaceAt(64, 64);
  drawFaceAt(192, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export const Board3D = forwardRef<Board3DHandle, Board3DProps>(({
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
}, ref) => {
  const [renderMode, setRenderMode] = useState<'webgl' | 'canvas3d'>('webgl');
  const fallbackBoardRef = useRef<Board3DHandle | null>(null);
  const isSoftwareGlRef = useRef<boolean>(false);
  const maxAnisotropyRef = useRef<number>(8);
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const pawnsRef = useRef<Map<number, THREE.Group>>(new Map());
  const pawnPostureGroupsRef = useRef<Map<number, THREE.Group>>(new Map());
  const pawnBodyMeshesRef = useRef<Map<number, THREE.Mesh>>(new Map());
  const pawnHeadMeshesRef = useRef<Map<number, THREE.Mesh>>(new Map());
  const pawnVisualStateCacheRef = useRef<Map<number, PawnVisualState>>(new Map());
  const pawnHaloMatsRef = useRef<Map<number, THREE.MeshBasicMaterial>>(new Map());
  const pawnPrevTileIdRef = useRef<Map<number, string>>(new Map());
  const tileMeshesRef = useRef<Map<string, THREE.Mesh>>(new Map());
  const tileTopMaterialsRef = useRef<Map<string, THREE.MeshStandardMaterial>>(new Map());
  const tileBaseYRef = useRef<Map<string, number>>(new Map());
  const highlightRingRef = useRef<THREE.Mesh | null>(null);
  const highlightRingTargetRef = useRef<{ x: number; y: number; z: number; initialized: boolean }>({
    x: 0,
    y: 0.52,
    z: 0,
    initialized: false,
  });
  const activeTileFrameRef = useRef<THREE.Mesh | null>(null);
  const activeTileFrameTargetRef = useRef<{ x: number; y: number; z: number; span: number; initialized: boolean }>({
    x: 0,
    y: 0.52,
    z: 0,
    span: 3.0,
    initialized: false,
  });
  const arrivalFrameMeshRef = useRef<THREE.Mesh | null>(null);
  const tileArrivalAnimRef = useRef<{
    tileId: string;
    startTime: number;
    duration: number;
    baseSpan: number;
    topY: number;
    tileX: number;
    tileZ: number;
    accentColor: THREE.Color;
  } | null>(null);
  const prevIsMovingRef = useRef<boolean>(isMoving);

  const die1MeshRef = useRef<THREE.Mesh | null>(null);
  const die2MeshRef = useRef<THREE.Mesh | null>(null);
  const die1ShadowRef = useRef<THREE.Mesh | null>(null);
  const die2ShadowRef = useRef<THREE.Mesh | null>(null);
  const die1AnimRef = useRef<DieRollAnimState | null>(null);
  const die2AnimRef = useRef<DieRollAnimState | null>(null);

  // Latest props refs for texture initialization without tearing down scene
  const playersRef = useRef<Player[]>(players);
  playersRef.current = players;
  const companyOwnershipRef = useRef<CompanyOwnershipState | undefined>(companyOwnership);
  companyOwnershipRef.current = companyOwnership;
  const cameraViewRef = useRef<CameraViewMode>(cameraView);
  cameraViewRef.current = cameraView;
  const activePlayerIdRef = useRef<number>(activePlayerId);
  activePlayerIdRef.current = activePlayerId;
  const onZoomStateChangeRef = useRef<((state: Board3DZoomState) => void) | undefined>(onZoomStateChange);
  onZoomStateChangeRef.current = onZoomStateChange;

  // Active tiles data
  const activeTiles = useMemo(() => (tiles && tiles.length > 0 ? tiles : BOARD_TILES), [tiles]);
  const activeTilesMap = useMemo(
    () => new Map<string, BoardTile>(activeTiles.map((t) => [t.id, t])),
    [activeTiles]
  );

  // Smooth pawn hopping animation state: start/target coordinates, easing and hop apex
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

  // Subtle pawn landing / arrival settle animation state
  const pawnSettleStateRef = useRef<
    Map<
      number,
      {
        startTime: number;
        duration: number;
        intensity: number;
      }
    >
  >(new Map());

  // Spherical camera orbit state (current and damped target) + 3D LookAt target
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
  const lookAtRef = useRef<{ x: number; y: number; z: number }>({
    x: BOARD_GEOMETRIC_CENTER.x,
    y: BOARD_GEOMETRIC_CENTER.y,
    z: BOARD_GEOMETRIC_CENTER.z,
  });
  const lookAtTargetRef = useRef<{ x: number; y: number; z: number }>({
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

  const emitZoomState = useCallback((radius: number, mode: CameraViewMode = cameraViewRef.current) => {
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
  }, []);

  const setZoomRadiusTarget = useCallback(
    (nextRadius: number, applyImmediately: boolean = false) => {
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
      // Ensure an interrupted touch/mouse gesture can never block button-driven zoom damping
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
      zoomIn: () => {
        if (renderMode === 'canvas3d') {
          fallbackBoardRef.current?.zoomIn();
          return;
        }
        stepZoom('in');
      },
      zoomOut: () => {
        if (renderMode === 'canvas3d') {
          fallbackBoardRef.current?.zoomOut();
          return;
        }
        stepZoom('out');
      },
    }),
    [renderMode, stepZoom]
  );

  const applyCameraPresetTargets = (
    mode: CameraViewMode,
    aspect: number,
    snapImmediately: boolean = false
  ) => {
    userOrbitedInFollowRef.current = false;
    userZoomFactorRef.current = 1;

    const framing = computeBoardFraming(mode, aspect);
    defaultRadiusRef.current = framing.radius;

    if (mode === 'follow') {
      // Foco dinâmico de perto no peão do jogador ativo
      const activePawn = pawnsRef.current.get(activePlayerIdRef.current);
      const activePlayer =
        playersRef.current.find((p) => p.id === activePlayerIdRef.current) || playersRef.current[0];
      const fallbackTile = activePlayer
        ? activeTilesMap.get(activePlayer.positionTileId) || activeTiles[0]
        : activeTiles[0];

      const px = activePawn ? activePawn.position.x : fallbackTile.x;
      const py = activePawn ? activePawn.position.y : (fallbackTile.y || 0) + 0.5;
      const pz = activePawn ? activePawn.position.z : fallbackTile.z;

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
  };

  const updateCameraPosition = () => {
    if (!cameraRef.current || !containerRef.current) return;
    applySphericalCameraPose(cameraRef.current, sphericalRef.current, lookAtRef.current);
  };

  // Main Three.js Scene Setup (depends only on board topology and company placements, never torn down on pawn steps)
  useEffect(() => {
    if (renderMode !== 'webgl') return;
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(
      1,
      container.clientWidth || container.getBoundingClientRect().width || window.innerWidth || 800
    );
    const height = Math.max(
      1,
      container.clientHeight || container.getBoundingClientRect().height || window.innerHeight || 600
    );
    const aspect = width / Math.max(1, height);

    const webglInit = createResilientWebGLRenderer(width, height);
    if (!webglInit.renderer) {
      console.warn(
        '[GENOVA Board3D] Contexto WebGL indisponível neste ambiente; ativando renderizador 3D Canvas 2D.',
        webglInit.errorReason || webglInit.rendererInfo
      );
      setRenderMode('canvas3d');
      return;
    }

    const renderer = webglInit.renderer;
    const isSoftwareGl = webglInit.isSoftwareGl;
    isSoftwareGlRef.current = isSoftwareGl;
    maxAnisotropyRef.current = isSoftwareGl
      ? 1
      : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    rendererRef.current = renderer;

    // Reset maps for new scene instance
    pawnsRef.current.clear();
    pawnPostureGroupsRef.current.clear();
    pawnBodyMeshesRef.current.clear();
    pawnHeadMeshesRef.current.clear();
    pawnVisualStateCacheRef.current.clear();
    pawnHaloMatsRef.current.clear();
    pawnPrevTileIdRef.current.clear();
    pawnMotionStateRef.current.clear();
    pawnSettleStateRef.current.clear();
    tileMeshesRef.current.clear();
    tileTopMaterialsRef.current.clear();
    tileBaseYRef.current.clear();
    highlightRingTargetRef.current.initialized = false;
    activeTileFrameTargetRef.current.initialized = false;
    tileArrivalAnimRef.current = null;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(GENOVA_CALM_PALETTE.outerBgThree);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV_DEG, aspect, 0.1, 1000);
    cameraRef.current = camera;

    applyCameraPresetTargets(cameraViewRef.current, aspect, true);
    updateCameraPosition();

    container.appendChild(renderer.domElement);

    // Lighting Setup: Iluminação ambiente suave e equilibrada, sem reflexos intensos ou pontos neon
    const ambientLight = new THREE.AmbientLight(0xdbeafe, 1.05);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xe2e8f0, GENOVA_CALM_PALETTE.outerBgThree, 0.45);
    hemiLight.position.set(0, 40, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xf8fafc, 1.05);
    dirLight.position.set(22, 46, 22);
    dirLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      dirLight.shadow.mapSize.width = 2048;
      dirLight.shadow.mapSize.height = 2048;
      dirLight.shadow.camera.near = 0.5;
      dirLight.shadow.camera.far = 160;
      dirLight.shadow.camera.left = -30;
      dirLight.shadow.camera.right = 30;
      dirLight.shadow.camera.top = 30;
      dirLight.shadow.camera.bottom = -30;
      dirLight.shadow.bias = -0.0005;
    }
    scene.add(dirLight);

    // Board Base Platform: Outer pedestal 44x44 in matte slate-navy (#192534)
    const basePlateGeo = new THREE.BoxGeometry(44.0, 1.2, 44.0);
    const basePlateMat = new THREE.MeshStandardMaterial({
      color: GENOVA_CALM_PALETTE.boardBaseThree,
      roughness: 0.92,
      metalness: 0.04,
    });
    const basePlate = new THREE.Mesh(basePlateGeo, basePlateMat);
    basePlate.position.y = -0.7;
    basePlate.receiveShadow = true;
    scene.add(basePlate);

    // Subtle 3D edge outline on the board base (#526174)
    const baseEdgesGeo = new THREE.EdgesGeometry(basePlateGeo);
    const baseEdgesMat = new THREE.LineBasicMaterial({
      color: GENOVA_CALM_PALETTE.dividerThree,
      transparent: true,
      opacity: 0.38,
    });
    const baseEdges = new THREE.LineSegments(baseEdgesGeo, baseEdgesMat);
    basePlate.add(baseEdges);

    // Subtle Outer Perimeter Rim (#526174 discrete frame around board base)
    const baseRimGeo = new THREE.RingGeometry(30.6, 30.85, 4);
    baseRimGeo.rotateZ(Math.PI / 4);
    baseRimGeo.rotateX(-Math.PI / 2);
    const baseRimMat = new THREE.MeshBasicMaterial({
      color: GENOVA_CALM_PALETTE.dividerThree,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const baseRim = new THREE.Mesh(baseRimGeo, baseRimMat);
    baseRim.position.y = -0.09;
    scene.add(baseRim);

    // Inner Courtyard Arena 31.5x31.5 (unified #192534 matte surface)
    const arenaGeo = new THREE.BoxGeometry(31.5, 0.15, 31.5);
    const arenaMat = new THREE.MeshStandardMaterial({
      color: GENOVA_CALM_PALETTE.boardBaseThree,
      roughness: 0.92,
      metalness: 0.04,
    });
    const arenaMesh = new THREE.Mesh(arenaGeo, arenaMat);
    arenaMesh.position.y = -0.08;
    arenaMesh.receiveShadow = true;
    scene.add(arenaMesh);

    // Minimalist Courtyard Axis Lines (replaces dense 24x24 grid with 2 discrete structural lines)
    const axisLineMat = new THREE.MeshBasicMaterial({
      color: GENOVA_CALM_PALETTE.dividerThree,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const axisLineH = new THREE.Mesh(new THREE.PlaneGeometry(29.5, 0.07), axisLineMat);
    axisLineH.rotation.x = -Math.PI / 2;
    axisLineH.position.y = 0.005;
    scene.add(axisLineH);

    const axisLineV = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 29.5), axisLineMat);
    axisLineV.rotation.x = -Math.PI / 2;
    axisLineV.position.y = 0.005;
    scene.add(axisLineV);

    // Visual Path Connectors for Alternative Branches (matte #192534 base with #526174 border)
    activeTiles.forEach((tile) => {
      tile.nextTileIds.forEach((nextId) => {
        const nextTile = activeTilesMap.get(nextId);
        if (!nextTile) return;

        const isAltEdge = tile.side.startsWith('branch') || nextTile.side.startsWith('branch');
        if (isAltEdge) {
          const dx = nextTile.x - tile.x;
          const dz = nextTile.z - tile.z;
          const length = Math.hypot(dx, dz);
          const midX = (tile.x + nextTile.x) / 2;
          const midZ = (tile.z + nextTile.z) / 2;
          const angle = Math.atan2(dz, dx);

          const stripGeo = new THREE.BoxGeometry(length, 0.04, 1.15);
          const stripMat = new THREE.MeshStandardMaterial({
            color: GENOVA_CALM_PALETTE.boardBaseThree,
            roughness: 0.92,
            metalness: 0.04,
          });
          const strip = new THREE.Mesh(stripGeo, stripMat);
          strip.position.set(midX, -0.04, midZ);
          strip.rotation.y = -angle;
          strip.receiveShadow = true;
          scene.add(strip);
        }
      });
    });

    // Minimalist Circular Center Medallion (unified #192534 base with #526174 border + golden GENOVA emblem)
    const logoPlateGeo = new THREE.CylinderGeometry(4.6, 4.6, 0.14, 48);
    const logoCanvas = document.createElement('canvas');
    logoCanvas.width = 1024;
    logoCanvas.height = 1024;
    const lctx = logoCanvas.getContext('2d')!;
    lctx.imageSmoothingEnabled = true;
    lctx.imageSmoothingQuality = 'high';

    const drawCenterMedallion = (emblemImg?: HTMLImageElement) => {
      lctx.clearRect(0, 0, 1024, 1024);
      lctx.fillStyle = GENOVA_CALM_PALETTE.boardBaseHex;
      lctx.fillRect(0, 0, 1024, 1024);

      // Outer subtle ring
      lctx.beginPath();
      lctx.arc(512, 512, 476, 0, Math.PI * 2);
      lctx.strokeStyle = GENOVA_CALM_PALETTE.dividerHex;
      lctx.lineWidth = 10;
      lctx.stroke();

      // Inner subtle accent ring
      lctx.beginPath();
      lctx.arc(512, 512, 440, 0, Math.PI * 2);
      lctx.strokeStyle = 'rgba(135, 206, 235, 0.32)';
      lctx.lineWidth = 5;
      lctx.stroke();

      if (emblemImg && emblemImg.naturalWidth > 0 && emblemImg.naturalHeight > 0) {
        const targetWidth = 520;
        const targetHeight = targetWidth * (emblemImg.naturalHeight / emblemImg.naturalWidth);
        const drawX = (1024 - targetWidth) / 2;
        const drawY = 452 - targetHeight / 2;

        lctx.save();
        lctx.shadowColor = 'rgba(135, 206, 235, 0.28)';
        lctx.shadowBlur = 24;
        lctx.drawImage(emblemImg, drawX, drawY, targetWidth, targetHeight);
        lctx.restore();
      }

      lctx.fillStyle = GENOVA_CALM_PALETTE.highlightBlueHex;
      lctx.font = 'bold 64px "Plus Jakarta Sans", sans-serif';
      lctx.textAlign = 'center';
      lctx.textBaseline = 'middle';
      lctx.fillText('GENOVA', 512, 824);
    };

    drawCenterMedallion();

    const logoTex = new THREE.CanvasTexture(logoCanvas);
    logoTex.colorSpace = THREE.SRGBColorSpace;
    logoTex.generateMipmaps = true;
    logoTex.minFilter = THREE.LinearMipmapLinearFilter;
    logoTex.magFilter = THREE.LinearFilter;
    logoTex.anisotropy = maxAnisotropyRef.current;

    let isCenterMedallionDisposed = false;
    const centerEmblemImg = new Image();
    centerEmblemImg.onload = () => {
      if (isCenterMedallionDisposed) return;
      drawCenterMedallion(centerEmblemImg);
      logoTex.needsUpdate = true;
    };
    centerEmblemImg.src = genovaLogoAsset.url;

    const logoSideMat = new THREE.MeshStandardMaterial({
      color: GENOVA_CALM_PALETTE.boardBaseThree,
      roughness: 0.9,
      metalness: 0.04,
    });
    const logoTopMat = new THREE.MeshStandardMaterial({
      map: logoTex,
      roughness: 0.85,
      metalness: 0.06,
    });
    const logoPlate = new THREE.Mesh(logoPlateGeo, [logoSideMat, logoTopMat, logoSideMat]);
    logoPlate.position.set(0, 0.02, 0);
    logoPlate.rotation.y = Math.PI / 2;
    logoPlate.receiveShadow = true;
    scene.add(logoPlate);

    // Shared 3D edge outline material for tile borders (#526174)
    const tileEdgeMat = new THREE.LineBasicMaterial({
      color: GENOVA_CALM_PALETTE.dividerThree,
      transparent: true,
      opacity: 0.55,
    });

    // Build the 3D Tiles along the track and branches (unified #293748 surface & sides with #526174 borders)
    activeTiles.forEach((tile) => {
      const isBranch = tile.side.startsWith('branch');
      const tileWidth = tile.isCorner ? 3.4 : isBranch ? 2.0 : 3.0;
      const tileLength = tile.isCorner ? 3.4 : isBranch ? 2.0 : 3.0;
      const tileHeight = tile.isCorner ? 0.65 : isBranch ? 0.42 : 0.5;

      const tileGeo = new THREE.BoxGeometry(tileWidth, tileHeight, tileLength);
      const topTex = createTileTexture(
        tile,
        companyPlacements,
        companyOwnershipRef.current,
        playersRef.current,
        maxAnisotropyRef.current
      );

      const sideMat = new THREE.MeshStandardMaterial({
        color: GENOVA_CALM_PALETTE.tileSurfaceThree,
        roughness: 0.9,
        metalness: 0.04,
      });
      const topMat = new THREE.MeshStandardMaterial({
        map: topTex,
        roughness: 0.9,
        metalness: 0.04,
      });

      const materials = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
      const tileMesh = new THREE.Mesh(tileGeo, materials);
      const elevation = (tile.y || 0) + tileHeight / 2;
      tileMesh.position.set(tile.x, elevation, tile.z);
      tileMesh.castShadow = true;
      tileMesh.receiveShadow = true;
      tileMesh.userData = { tileId: tile.id };

      // Fine 3D border lines along the tile edges (#526174)
      const tileEdges = new THREE.LineSegments(new THREE.EdgesGeometry(tileGeo), tileEdgeMat);
      tileMesh.add(tileEdges);

      scene.add(tileMesh);
      tileMeshesRef.current.set(tile.id, tileMesh);
      tileTopMaterialsRef.current.set(tile.id, topMat);
      tileBaseYRef.current.set(tile.id, elevation);

      // Emblema 3D de Cruz Médica na borda da Casa #30 (Hospital Central da GENOVA) com acabamento fosco suave
      if (tile.id === '30') {
        const crossGroup = new THREE.Group();
        const crossMat = new THREE.MeshStandardMaterial({
          color: 0xd96b6b,
          emissive: 0x4a1c1c,
          emissiveIntensity: 0.14,
          roughness: 0.78,
          metalness: 0.05,
        });
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.72), crossMat);
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.24), crossMat);
        crossGroup.add(vBar);
        crossGroup.add(hBar);
        crossGroup.position.set(-1.12, tileHeight / 2 + 0.06, -1.12);
        tileMesh.add(crossGroup);
      }
    });

    // Active Player Highlight Ring (flat horizontal indicator parallel to the board surface at pawn base)
    const ringGeo = new THREE.RingGeometry(0.68, 0.92, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: GENOVA_CALM_PALETTE.highlightBlueThree,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const highlightRing = new THREE.Mesh(ringGeo, ringMat);
    highlightRing.position.y = 0.52;
    highlightRing.rotation.set(0, 0, 0);
    highlightRing.scale.set(1, 1, 1);
    scene.add(highlightRing);
    highlightRingRef.current = highlightRing;

    // Active Player Current Tile Border Frame (static horizontal frame around the active player's tile, as in the reference)
    const activeTileGeo = new THREE.RingGeometry(0.67, 0.72, 4);
    activeTileGeo.rotateZ(Math.PI / 4);
    activeTileGeo.rotateX(-Math.PI / 2);
    const activeTileMat = new THREE.MeshBasicMaterial({
      color: GENOVA_CALM_PALETTE.highlightBlueThree,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const activeTileFrame = new THREE.Mesh(activeTileGeo, activeTileMat);
    activeTileFrame.position.y = 0.52;
    activeTileFrame.rotation.set(0, 0, 0);
    scene.add(activeTileFrame);
    activeTileFrameRef.current = activeTileFrame;

    // Discreet Reached-Tile Arrival Frame Highlight (temporary feedback only on arrival)
    const arrivalGeo = new THREE.RingGeometry(0.58, 0.68, 4);
    arrivalGeo.rotateZ(Math.PI / 4);
    arrivalGeo.rotateX(-Math.PI / 2);
    const arrivalMat = new THREE.MeshBasicMaterial({
      color: GENOVA_CALM_PALETTE.highlightBlueThree,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const arrivalFrameMesh = new THREE.Mesh(arrivalGeo, arrivalMat);
    arrivalFrameMesh.visible = false;
    scene.add(arrivalFrameMesh);
    arrivalFrameMeshRef.current = arrivalFrameMesh;

    // 3D Dice in Center Arena
    const diceGroup = new THREE.Group();
    diceGroup.position.set(0, 0.14, -0.45); // Centered over the circular medallion above the GENOVA label
    scene.add(diceGroup);

    // Contact shadows on the table
    const shadowTex = createDiceShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(1.85, 1.85);
    shadowGeo.rotateX(-Math.PI / 2);

    const shadowMat1 = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const shadow1 = new THREE.Mesh(shadowGeo, shadowMat1);
    shadow1.position.set(-1.45, 0.02, 0);
    diceGroup.add(shadow1);
    die1ShadowRef.current = shadow1;

    const shadowMat2 = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const shadow2 = new THREE.Mesh(shadowGeo, shadowMat2);
    shadow2.position.set(1.45, 0.02, 0);
    diceGroup.add(shadow2);
    die2ShadowRef.current = shadow2;

    const dieMaterials = createDieMaterials();
    const dieGeo = new THREE.BoxGeometry(1.4, 1.4, 1.4);

    const die1 = new THREE.Mesh(dieGeo, dieMaterials);
    die1.position.set(-1.45, 0.70, 0);
    die1.castShadow = true;
    die1.receiveShadow = true;
    diceGroup.add(die1);
    die1MeshRef.current = die1;

    const die2 = new THREE.Mesh(dieGeo, dieMaterials);
    die2.position.set(1.45, 0.70, 0);
    die2.castShadow = true;
    die2.receiveShadow = true;
    diceGroup.add(die2);
    die2MeshRef.current = die2;

    // Initial resting rotation if diceResult is present
    if (diceResult) {
      const q1 = new THREE.Quaternion();
      const q2 = new THREE.Quaternion();
      getTargetDieQuaternion(diceResult.die1, 0.2, q1);
      getTargetDieQuaternion(diceResult.die2, -0.2, q2);
      die1.quaternion.copy(q1);
      die2.quaternion.copy(q2);
    }

    // Animation Loop (monotonic performance.now() timing + software-WebGL afterDraw pacing)
    let animationFrameId = 0;
    let isDisposed = false;
    const softwarePacer = isSoftwareGl ? createSoftwareFramePacer(renderer) : null;
    const animStartTime = performance.now();
    let lastFrameTime = animStartTime;

    const animate = () => {
      if (isDisposed) return;
      const now = performance.now();
      const delta = Math.min(0.06, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      const elapsedTime = (now - animStartTime) / 1000;

      // 1. Smooth sequential pawn hop animation with natural acceleration & deceleration (easeInOutCubic)
      pawnMotionStateRef.current.forEach((state, playerId) => {
        const pawnGroup = pawnsRef.current.get(playerId);
        if (!pawnGroup) return;

        const rawProgress = Math.min(1, (now - state.startTime) / state.duration);
        if (rawProgress < 1) {
          // Cubic ease-in-out for natural acceleration and deceleration
          const ease =
            rawProgress < 0.5
              ? 4 * rawProgress * rawProgress * rawProgress
              : 1 - Math.pow(-2 * rawProgress + 2, 3) / 2;

          const sinArc = Math.sin(ease * Math.PI);
          const hopHeight = state.hopApex * sinArc;
          const currentX = state.startX + (state.targetX - state.startX) * ease;
          const currentZ = state.startZ + (state.targetZ - state.startZ) * ease;
          const currentY = state.startY + (state.targetY - state.startY) * ease + hopHeight;
          pawnGroup.position.set(currentX, currentY, currentZ);

          if (state.isTileStep) {
            // Subtle directional lean and vertical stretch during the hop
            const dx = state.targetX - state.startX;
            const dz = state.targetZ - state.startZ;
            const dist = Math.hypot(dx, dz) || 1;
            const tiltAmount = Math.sin(rawProgress * Math.PI * 2) * 0.11;
            pawnGroup.rotation.z = -(dx / dist) * tiltAmount;
            pawnGroup.rotation.x = (dz / dist) * tiltAmount;

            const stretch = 1 + 0.07 * sinArc;
            const squashXZ = 1 - 0.035 * sinArc;
            pawnGroup.scale.set(squashXZ, stretch, squashXZ);
          }
        } else {
          pawnGroup.position.set(state.targetX, state.targetY, state.targetZ);
          pawnGroup.rotation.set(0, 0, 0);
          pawnGroup.scale.set(1, 1, 1);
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

      // 2. Pawn arrival / landing settle animation (compression & soft rebound)
      pawnSettleStateRef.current.forEach((settle, playerId) => {
        const pawnGroup = pawnsRef.current.get(playerId);
        const haloMat = pawnHaloMatsRef.current.get(playerId);
        if (!pawnGroup) {
          pawnSettleStateRef.current.delete(playerId);
          return;
        }
        // Do not override scale if another step hop already started
        if (pawnMotionStateRef.current.has(playerId)) {
          pawnSettleStateRef.current.delete(playerId);
          return;
        }

        const p = Math.min(1, (now - settle.startTime) / settle.duration);
        if (p < 1) {
          // Damped sine wave: gentle compression followed by soft rebound
          const wave = Math.sin(p * Math.PI * 2) * (1 - p) * settle.intensity;
          const scaleY = 1 - 0.14 * wave;
          const scaleXZ = 1 + 0.08 * wave;
          pawnGroup.scale.set(scaleXZ, scaleY, scaleXZ);

          if (haloMat) {
            const baseOpacity = playerId === activePlayerIdRef.current ? 0.72 : 0.24;
            haloMat.opacity = baseOpacity + 0.24 * Math.sin(p * Math.PI) * settle.intensity;
          }
        } else {
          pawnGroup.scale.set(1, 1, 1);
          if (haloMat) {
            haloMat.opacity = playerId === activePlayerIdRef.current ? 0.72 : 0.24;
          }
          pawnSettleStateRef.current.delete(playerId);
        }
      });

      // 2b. Animações adaptativas de postura e expressão dos peões conforme as 5 necessidades e internação
      // Opera no subgrupo de postura (postureGroup) sem alterar a velocidade lógica nem interromper saltos
      playersRef.current.forEach((player) => {
        const postureGroup = pawnPostureGroupsRef.current.get(player.id);
        const bodyMesh = pawnBodyMeshesRef.current.get(player.id);
        const headMesh = pawnHeadMeshesRef.current.get(player.id);
        const haloMat = pawnHaloMatsRef.current.get(player.id);
        if (!postureGroup || !bodyMesh || !headMesh) return;

        const visualState = resolvePawnVisualState(player);
        const prevVisualState = pawnVisualStateCacheRef.current.get(player.id);

        if (prevVisualState !== visualState) {
          pawnVisualStateCacheRef.current.set(player.id, visualState);
          const headMat = headMesh.material as THREE.MeshStandardMaterial;
          const oldMap = headMat.map;
          headMat.map = createPawnExpressionTexture(visualState);
          headMat.needsUpdate = true;
          if (oldMap) oldMap.dispose();
        }

        const isHopping = pawnMotionStateRef.current.has(player.id);
        const phase = elapsedTime + player.id * 1.3;

        if (isHopping) {
          // Durante o deslocamento entre casas, preserva a trajetória limpa do salto
          postureGroup.position.set(0, 0, 0);
          postureGroup.rotation.set(0, 0, 0);
          postureGroup.scale.set(1, 1, 1);
          bodyMesh.scale.set(1, 1, 1);
          headMesh.position.set(0, 0.54, 0);
          headMesh.scale.set(1, 1, 1);
          return;
        }

        if (visualState === 'hospitalized') {
          // Internação: personagem permanece em recuperação serena no Hospital Central (#30)
          postureGroup.position.set(0, -0.03, 0);
          postureGroup.rotation.set(-0.34, 0, 0.04 * Math.sin(phase * 1.4));
          const breath = 0.94 + 0.04 * Math.sin(phase * 2.0);
          postureGroup.scale.set(1, breath, 1);
          bodyMesh.scale.set(1, 1, 1);
          headMesh.position.set(0, 0.52, 0);
          headMesh.scale.set(1, 1, 1);
          if (haloMat) {
            haloMat.opacity = 0.55 + 0.3 * Math.sin(phase * 3.0);
          }
        } else if (visualState === 'health_critical') {
          // Saúde crítica: expressão e postura debilitadas com tremor leve
          postureGroup.position.set(0, -0.04, 0);
          postureGroup.rotation.set(
            0.32 + 0.04 * Math.sin(phase * 3.5),
            0,
            0.12 * Math.sin(phase * 2.2)
          );
          postureGroup.scale.set(1.03, 0.88, 1.03);
          bodyMesh.scale.set(1, 1, 1);
          headMesh.position.set(0, 0.51, 0.04);
          headMesh.scale.set(1, 1, 1);
        } else if (visualState === 'sleepy') {
          // Sono: bocejos periódicos e cabeceios com olhos fechados
          const yawnWave = Math.max(0, Math.sin(phase * 1.6));
          const nodAngle = 0.16 + 0.24 * Math.pow(yawnWave, 2);
          postureGroup.position.set(0, -0.02 * yawnWave, 0);
          postureGroup.rotation.set(nodAngle, 0, 0.05 * Math.sin(phase * 0.9));
          postureGroup.scale.set(1, 1 - 0.05 * yawnWave, 1);
          bodyMesh.scale.set(1, 1, 1);
          // Escala vertical na cabeça simulando bocejo profundo
          headMesh.position.set(0, 0.54, 0.03 * yawnWave);
          headMesh.scale.set(1 - 0.04 * yawnWave, 1 + 0.12 * yawnWave, 1);
        } else if (visualState === 'fatigued') {
          // Cansaço: postura curvada e movimentos cansados/pesados
          const heavyBreath = Math.sin(phase * 1.5);
          postureGroup.position.set(0, -0.03, 0);
          postureGroup.rotation.set(0.28 + 0.05 * heavyBreath, 0, 0.04 * Math.cos(phase * 1.5));
          postureGroup.scale.set(1.05, 0.90 + 0.03 * heavyBreath, 1.05);
          bodyMesh.scale.set(1, 1, 1);
          headMesh.position.set(0, 0.51, 0.04);
          headMesh.scale.set(1, 1, 1);
        } else if (visualState === 'hungry') {
          // Fome: personagem demonstra fome (contração abdominal e inclinação inquieta)
          const hungerPulse = Math.sin(phase * 4.2);
          postureGroup.position.set(0, 0, 0);
          postureGroup.rotation.set(
            0.16 + 0.07 * Math.abs(hungerPulse),
            0.18 * Math.sin(phase * 2.1),
            0
          );
          postureGroup.scale.set(1, 1, 1);
          const waistPinch = 0.90 + 0.08 * hungerPulse;
          bodyMesh.scale.set(waistPinch, 1.02, waistPinch);
          headMesh.position.set(0, 0.54, 0);
          headMesh.scale.set(1, 1, 1);
        } else if (visualState === 'happy') {
          // Felicidade elevada: postura mais animada e vibrante
          const happyBounce = Math.abs(Math.sin(phase * 4.2)) * 0.075;
          postureGroup.position.set(0, happyBounce, 0);
          postureGroup.rotation.set(-0.05, 0.15 * Math.sin(phase * 2.1), 0.07 * Math.sin(phase * 4.2));
          postureGroup.scale.set(1, 1.03, 1);
          bodyMesh.scale.set(1, 1, 1);
          headMesh.position.set(0, 0.55, 0);
          headMesh.scale.set(1, 1, 1);
        } else {
          // Normal: postura equilibrada com respiração sutil
          postureGroup.position.set(0, 0.012 * Math.sin(phase * 2.0), 0);
          postureGroup.rotation.set(0, 0, 0);
          postureGroup.scale.set(1, 1, 1);
          bodyMesh.scale.set(1, 1, 1);
          headMesh.position.set(0, 0.54, 0);
          headMesh.scale.set(1, 1, 1);
        }
      });

      // 3. Discreet visual highlight on the reached tile (arrival feedback)
      if (tileArrivalAnimRef.current && arrivalFrameMeshRef.current) {
        const anim = tileArrivalAnimRef.current;
        const p = Math.min(1, (now - anim.startTime) / anim.duration);
        const frameMesh = arrivalFrameMeshRef.current;
        const frameMat = frameMesh.material as THREE.MeshBasicMaterial;
        const tileMesh = tileMeshesRef.current.get(anim.tileId);
        const topMat = tileTopMaterialsRef.current.get(anim.tileId);
        const baseY = tileBaseYRef.current.get(anim.tileId);

        if (p < 1) {
          frameMesh.visible = true;
          const easeOut = 1 - Math.pow(1 - p, 3);
          const spanScale = anim.baseSpan * (0.86 + 0.22 * easeOut);
          frameMesh.scale.set(spanScale, 1, spanScale);

          // Smooth fade in (0 -> 0.25) and fade out (0.25 -> 1.0)
          const alpha = p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75;
          frameMat.opacity = 0.72 * Math.max(0, alpha);
          frameMat.color.copy(anim.accentColor);

          const lift = 0.045 * Math.sin(p * Math.PI);
          frameMesh.position.set(anim.tileX, anim.topY + lift + 0.016, anim.tileZ);

          if (tileMesh && baseY !== undefined) {
            tileMesh.position.y = baseY + lift;
          }
          if (topMat) {
            topMat.emissive.copy(anim.accentColor);
            topMat.emissiveIntensity = 0.22 * Math.sin(p * Math.PI);
          }
        } else {
          frameMesh.visible = false;
          frameMat.opacity = 0;
          if (tileMesh && baseY !== undefined) {
            tileMesh.position.y = baseY;
          }
          if (topMat) {
            topMat.emissiveIntensity = 0;
          }
          tileArrivalAnimRef.current = null;
        }
      }

      // 4. Active Player Highlight Ring & Active Tile Frame smooth position tracking (strictly horizontal, no rotation or oscillation)
      if (highlightRingRef.current) {
        const activePawn = pawnsRef.current.get(activePlayerIdRef.current);
        const ringTarget = highlightRingTargetRef.current;
        const targetX = activePawn ? activePawn.position.x : ringTarget.x;
        const targetZ = activePawn ? activePawn.position.z : ringTarget.z;
        const targetY = ringTarget.y;

        highlightRingRef.current.position.x = THREE.MathUtils.damp(
          highlightRingRef.current.position.x,
          targetX,
          14,
          delta
        );
        highlightRingRef.current.position.z = THREE.MathUtils.damp(
          highlightRingRef.current.position.z,
          targetZ,
          14,
          delta
        );
        highlightRingRef.current.position.y = THREE.MathUtils.damp(
          highlightRingRef.current.position.y,
          targetY,
          14,
          delta
        );

        highlightRingRef.current.rotation.set(0, 0, 0);
        highlightRingRef.current.scale.set(1, 1, 1);
      }

      if (activeTileFrameRef.current && activeTileFrameTargetRef.current.initialized) {
        const frameTarget = activeTileFrameTargetRef.current;
        activeTileFrameRef.current.position.x = THREE.MathUtils.damp(
          activeTileFrameRef.current.position.x,
          frameTarget.x,
          14,
          delta
        );
        activeTileFrameRef.current.position.z = THREE.MathUtils.damp(
          activeTileFrameRef.current.position.z,
          frameTarget.z,
          14,
          delta
        );
        activeTileFrameRef.current.position.y = THREE.MathUtils.damp(
          activeTileFrameRef.current.position.y,
          frameTarget.y,
          14,
          delta
        );
        activeTileFrameRef.current.rotation.set(0, 0, 0);
        activeTileFrameRef.current.scale.set(frameTarget.span, 1, frameTarget.span);
      }

      // 5. Smooth camera preset & follow-mode damping (orbit center strictly locked to board center or active pawn)
      if (cameraViewRef.current === 'follow') {
        const activePawn = pawnsRef.current.get(activePlayerIdRef.current);
        if (activePawn) {
          lookAtTargetRef.current.x = activePawn.position.x;
          lookAtTargetRef.current.y = activePawn.position.y + 0.45;
          lookAtTargetRef.current.z = activePawn.position.z;
        }
      } else {
        lookAtTargetRef.current.x = BOARD_GEOMETRIC_CENTER.x;
        lookAtTargetRef.current.y = BOARD_GEOMETRIC_CENTER.y;
        lookAtTargetRef.current.z = BOARD_GEOMETRIC_CENTER.z;
      }

      const lookCur = lookAtRef.current;
      const lookTgt = lookAtTargetRef.current;
      const diffLX = Math.abs(lookCur.x - lookTgt.x);
      const diffLY = Math.abs(lookCur.y - lookTgt.y);
      const diffLZ = Math.abs(lookCur.z - lookTgt.z);
      let cameraNeedsUpdate = false;

      if (diffLX > 0.001 || diffLY > 0.001 || diffLZ > 0.001) {
        lookCur.x = THREE.MathUtils.damp(lookCur.x, lookTgt.x, 14, delta);
        lookCur.y = THREE.MathUtils.damp(lookCur.y, lookTgt.y, 14, delta);
        lookCur.z = THREE.MathUtils.damp(lookCur.z, lookTgt.z, 14, delta);
        if (Math.abs(lookCur.x - lookTgt.x) <= 0.001) lookCur.x = lookTgt.x;
        if (Math.abs(lookCur.y - lookTgt.y) <= 0.001) lookCur.y = lookTgt.y;
        if (Math.abs(lookCur.z - lookTgt.z) <= 0.001) lookCur.z = lookTgt.z;
        cameraNeedsUpdate = true;
      }

      if (!isDraggingRef.current && pinchDistRef.current === null) {
        const cur = sphericalRef.current;
        const tgt = sphericalTargetRef.current;

        // Shortest-angle normalization so theta never spins 360° across the -PI / +PI boundary
        let deltaTheta = (tgt.theta - cur.theta) % (Math.PI * 2);
        if (deltaTheta > Math.PI) deltaTheta -= Math.PI * 2;
        if (deltaTheta < -Math.PI) deltaTheta -= Math.PI * 2;
        const shortestTargetTheta = cur.theta + deltaTheta;

        const diffR = Math.abs(cur.radius - tgt.radius);
        const diffT = Math.abs(deltaTheta);
        const diffP = Math.abs(cur.phi - tgt.phi);

        if (diffR > 0.005 || diffT > 0.001 || diffP > 0.001) {
          cur.radius = THREE.MathUtils.damp(cur.radius, tgt.radius, 12, delta);
          cur.theta = THREE.MathUtils.damp(cur.theta, shortestTargetTheta, 12, delta);
          cur.phi = THREE.MathUtils.damp(cur.phi, tgt.phi, 12, delta);
          if (Math.abs(cur.radius - tgt.radius) <= 0.005) cur.radius = tgt.radius;
          if (Math.abs(cur.theta - shortestTargetTheta) <= 0.001) cur.theta = shortestTargetTheta;
          if (Math.abs(cur.phi - tgt.phi) <= 0.001) cur.phi = tgt.phi;
          cameraNeedsUpdate = true;
        }
      }

      if (cameraNeedsUpdate) {
        updateCameraPosition();
      }

      // Physics: 3D jumping, randomized multi-axis tumbling, landing bounces, and dynamic shadows
      const updateDieAnimation = (
        mesh: THREE.Mesh | null,
        shadow: THREE.Mesh | null,
        anim: DieRollAnimState | null
      ) => {
        if (!mesh) return;
        if (!anim || !anim.active) return;

        const elapsed = now - anim.startTime;
        const p = Math.min(1, elapsed / anim.duration);
        const restingY = 0.70;

        if (p < 0.70) {
          // FASE 1: SALTO ALTO E GIRO LIVRE MULTI-EIXOS EM 3D (0% a 70%)
          const flightProgress = p / 0.70;
          const jumpHeight = anim.apexY * Math.sin(flightProgress * Math.PI);
          mesh.position.y = restingY + jumpHeight;

          const driftCurve = Math.sin(flightProgress * Math.PI);
          mesh.position.x = anim.baseX + anim.driftX * driftCurve;
          mesh.position.z = anim.baseZ + anim.driftZ * driftCurve;

          // Rotação física contínua nos 3 eixos aleatórios
          _tmpEuler.set(
            anim.velX * delta,
            anim.velY * delta,
            anim.velZ * delta,
            'XYZ'
          );
          _deltaQuat.setFromEuler(_tmpEuler);
          mesh.quaternion.multiply(_deltaQuat);

          // Sombra dinâmica amplia e suaviza conforme o dado sobe
          if (shadow) {
            const hFactor = Math.min(1, jumpHeight / 4.8);
            const scale = 1.0 + hFactor * 1.35;
            shadow.scale.set(scale, scale, scale);
            (shadow.material as THREE.MeshBasicMaterial).opacity = 0.65 * (1.0 - hFactor * 0.72);
            shadow.position.x = mesh.position.x;
            shadow.position.z = mesh.position.z;
          }
        } else if (p < 0.86) {
          // FASE 2: IMPACTO NA MESA E 1º QUIQUE COM ALINHAMENTO POR SLERP (70% a 86%)
          const bounceProgress = (p - 0.70) / 0.16;
          const bounceHeight = 0.75 * Math.sin(bounceProgress * Math.PI);
          mesh.position.y = restingY + bounceHeight;

          const returnFactor = 1 - bounceProgress;
          mesh.position.x = anim.baseX + anim.driftX * 0.22 * returnFactor;
          mesh.position.z = anim.baseZ + anim.driftZ * 0.22 * returnFactor;

          // Alinha suavemente em direção à face sorteada
          mesh.quaternion.slerp(anim.targetQuat, 0.24);

          if (shadow) {
            const scale = 1.0 + (bounceHeight / 0.75) * 0.35;
            shadow.scale.set(scale, scale, scale);
            (shadow.material as THREE.MeshBasicMaterial).opacity = 0.55 + (1 - bounceProgress) * 0.1;
            shadow.position.x = mesh.position.x;
            shadow.position.z = mesh.position.z;
          }
        } else if (p < 1.0) {
          // FASE 3: 2º MICRO-QUIQUE E ACOMODAÇÃO FINAL (86% a 100%)
          const settleProgress = (p - 0.86) / 0.14;
          const microBounce = 0.20 * Math.sin(settleProgress * Math.PI);
          mesh.position.y = restingY + microBounce;
          mesh.position.x = anim.baseX;
          mesh.position.z = anim.baseZ;

          // Fixa firmemente na orientação alvo
          mesh.quaternion.slerp(anim.targetQuat, 0.40);

          if (shadow) {
            shadow.scale.set(1.0, 1.0, 1.0);
            (shadow.material as THREE.MeshBasicMaterial).opacity = 0.65;
            shadow.position.x = anim.baseX;
            shadow.position.z = anim.baseZ;
          }
        } else {
          // FASE 4: IMÓVEL SOBRE A MESA NA POSIÇÃO EXATA
          mesh.position.set(anim.baseX, restingY, anim.baseZ);
          mesh.quaternion.copy(anim.targetQuat);
          if (shadow) {
            shadow.scale.set(1.0, 1.0, 1.0);
            (shadow.material as THREE.MeshBasicMaterial).opacity = 0.65;
            shadow.position.x = anim.baseX;
            shadow.position.z = anim.baseZ;
          }
          anim.active = false;
        }
      };

      updateDieAnimation(die1MeshRef.current, die1ShadowRef.current, die1AnimRef.current);
      updateDieAnimation(die2MeshRef.current, die2ShadowRef.current, die2AnimRef.current);

      try {
        renderer.render(scene, camera);
      } catch (renderErr) {
        console.warn('[GENOVA Board3D] Falha durante renderização WebGL; alternando para Canvas 3D.', renderErr);
        isDisposed = true;
        setRenderMode('canvas3d');
        return;
      }

      if (isSoftwareGl && softwarePacer) {
        softwarePacer.afterDraw(animate);
      } else {
        animationFrameId = requestAnimationFrame(animate);
      }
    };

    animate();

    // Container Resize Handler using exclusively the rendering stage between top HUD and bottom HUD
    let lastMeasuredWidth = width;
    let lastMeasuredHeight = height;
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      if (w <= 0 || h <= 0) return;
      if (w === lastMeasuredWidth && h === lastMeasuredHeight) return;
      lastMeasuredWidth = w;
      lastMeasuredHeight = h;
      const newAspect = w / Math.max(1, h);

      cameraRef.current.aspect = newAspect;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setPixelRatio(
        isSoftwareGlRef.current ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      rendererRef.current.setSize(w, h);

      const mode = cameraViewRef.current;
      const framing = computeBoardFraming(mode, newAspect);
      defaultRadiusRef.current = framing.radius;

      // Keep user's relative zoom ratio clamped within safe bounds for the new viewport
      const { minRadius, maxRadius } = getZoomLimits(mode, framing.radius);
      const nextRadius = Math.max(minRadius, Math.min(maxRadius, framing.radius * userZoomFactorRef.current));
      sphericalRef.current.radius = nextRadius;
      sphericalTargetRef.current.radius = nextRadius;

      if (mode !== 'follow') {
        // Orbit center is ALWAYS locked to the exact geometric center of the board
        lookAtRef.current = {
          x: BOARD_GEOMETRIC_CENTER.x,
          y: BOARD_GEOMETRIC_CENTER.y,
          z: BOARD_GEOMETRIC_CENTER.z,
        };
        lookAtTargetRef.current = {
          x: BOARD_GEOMETRIC_CENTER.x,
          y: BOARD_GEOMETRIC_CENTER.y,
          z: BOARD_GEOMETRIC_CENTER.z,
        };

        // Update adaptive framing angles only if user hasn't manually orbited
        if (!userOrbitedInFollowRef.current) {
          sphericalRef.current.theta = framing.theta;
          sphericalRef.current.phi = framing.phi;
          sphericalTargetRef.current.theta = framing.theta;
          sphericalTargetRef.current.phi = framing.phi;
        }
      }

      emitZoomState(nextRadius, mode);
      updateCameraPosition();
    };

    window.addEventListener('resize', handleResize);
    const visualViewport = typeof window !== 'undefined' ? window.visualViewport : null;
    visualViewport?.addEventListener('resize', handleResize);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            handleResize();
          })
        : null;
    if (resizeObserver) {
      resizeObserver.observe(container);
    }

    // Mouse Interaction (Pure Spherical Orbit — zero pan, constant radial distance during rotation)
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      isDraggingRef.current = true;
      // Stop any in-flight preset rotation/tilt damping so manual drag takes clean control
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

      updateCameraPosition();
      previousPointerPositionRef.current = { x: e.clientX, y: e.clientY };
    };

    const onMouseUp = () => {
      isDraggingRef.current = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      // Normalize mouse wheel and trackpad pinch (ctrlKey) into gentle smooth steps on the 3D camera
      const modeScale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 120 : 1;
      const normalizedDelta = Math.max(-140, Math.min(140, e.deltaY * modeScale));
      const sensitivity = e.ctrlKey ? 0.0045 : 0.0014;
      const factor = Math.exp(normalizedDelta * sensitivity);
      setZoomRadiusTarget(sphericalTargetRef.current.radius * factor, false);
    };

    // Mobile Touch Gestures strictly isolated to the 3D board canvas (zero pan, constant radius on 1-finger orbit)
    const onTouchStart = (e: TouchEvent) => {
      if (e.cancelable) {
        e.preventDefault();
      }
      if (e.touches.length === 1) {
        isDraggingRef.current = true;
        pinchDistRef.current = null;
        sphericalTargetRef.current.theta = sphericalRef.current.theta;
        sphericalTargetRef.current.phi = sphericalRef.current.phi;
        previousPointerPositionRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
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
      if (e.cancelable) {
        e.preventDefault();
      }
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

        updateCameraPosition();
        previousPointerPositionRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else if (e.touches.length === 2 && pinchDistRef.current !== null) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (dist > 4 && pinchDistRef.current > 4) {
          // Proportional pinch zoom with per-frame spike guard for smooth, uniform feel
          const rawRatio = Math.max(0.75, Math.min(1.35, pinchDistRef.current / dist));
          const dampedRatio = 1 + (rawRatio - 1) * 0.85;
          setZoomRadiusTarget(sphericalRef.current.radius * dampedRatio, true);
          updateCameraPosition();
        }
        pinchDistRef.current = dist;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        // Transition smoothly from 2-finger pinch back to 1-finger orbit without camera jump
        pinchDistRef.current = null;
        isDraggingRef.current = true;
        sphericalTargetRef.current.radius = sphericalRef.current.radius;
        sphericalTargetRef.current.theta = sphericalRef.current.theta;
        sphericalTargetRef.current.phi = sphericalRef.current.phi;
        previousPointerPositionRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      } else {
        isDraggingRef.current = false;
        pinchDistRef.current = null;
      }
    };

    const onTouchCancel = () => {
      isDraggingRef.current = false;
      pinchDistRef.current = null;
    };

    // Safari iOS fires gesture* events on pinch; scope preventDefault strictly to the 3D canvas
    const onSafariGesture = (e: Event) => {
      if (e.cancelable) {
        e.preventDefault();
      }
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      isDisposed = true;
      cancelAnimationFrame(animationFrameId);
      softwarePacer?.cancel();
      console.warn('[GENOVA Board3D] Contexto WebGL perdido; alternando para renderizador 3D Canvas 2D.');
      setRenderMode('canvas3d');
    };

    const dom = renderer.domElement;
    dom.style.touchAction = 'none';
    dom.addEventListener('webglcontextlost', onContextLost, false);
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onMouseUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    dom.addEventListener('touchstart', onTouchStart, { passive: false });
    dom.addEventListener('touchmove', onTouchMove, { passive: false });
    dom.addEventListener('touchend', onTouchEnd, { passive: true });
    dom.addEventListener('touchcancel', onTouchCancel, { passive: true });
    dom.addEventListener('gesturestart', onSafariGesture, { passive: false });
    dom.addEventListener('gesturechange', onSafariGesture, { passive: false });
    dom.addEventListener('gestureend', onSafariGesture, { passive: false });

    return () => {
      isDisposed = true;
      isCenterMedallionDisposed = true;
      cancelAnimationFrame(animationFrameId);
      softwarePacer?.cancel();
      window.removeEventListener('resize', handleResize);
      visualViewport?.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      dom.removeEventListener('webglcontextlost', onContextLost, false);
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onMouseUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchstart', onTouchStart);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      dom.removeEventListener('touchcancel', onTouchCancel);
      dom.removeEventListener('gesturestart', onSafariGesture);
      dom.removeEventListener('gesturechange', onSafariGesture);
      dom.removeEventListener('gestureend', onSafariGesture);
      disposeThreeHierarchy(scene);
      if (container.contains(dom)) {
        container.removeChild(dom);
      }
      renderer.dispose();
      rendererRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      die1MeshRef.current = null;
      die2MeshRef.current = null;
      die1ShadowRef.current = null;
      die2ShadowRef.current = null;
      highlightRingRef.current = null;
      activeTileFrameRef.current = null;
      arrivalFrameMeshRef.current = null;
      tileTopMaterialsRef.current.clear();
    };
  }, [activeTiles, companyPlacements, renderMode]);

  // Update tile top textures in-place only when company ownership or player identity changes (never on pawn movement)
  const playerIdentityKey = useMemo(
    () => players.map((p) => `${p.id}:${p.name}:${p.color.hex}`).join('|'),
    [players]
  );

  useEffect(() => {
    if (renderMode !== 'webgl' || tileTopMaterialsRef.current.size === 0) return;
    activeTiles.forEach((tile) => {
      const topMat = tileTopMaterialsRef.current.get(tile.id);
      if (!topMat) return;
      const oldMap = topMat.map;
      const newTex = createTileTexture(
        tile,
        companyPlacements,
        companyOwnership,
        playersRef.current,
        maxAnisotropyRef.current
      );
      topMat.map = newTex;
      topMat.needsUpdate = true;
      if (oldMap) {
        oldMap.dispose();
      }
    });
  }, [companyOwnership, playerIdentityKey, activeTiles, companyPlacements, renderMode]);

  // Sync Camera View Mode presets with smooth target damping (also re-triggers when clicking the active preset button)
  // Does not reset manual zoom when only activePlayerId changes (follow mode tracks the active pawn automatically)
  useEffect(() => {
    if (!cameraRef.current || !containerRef.current) return;
    const aspect = containerRef.current.clientWidth / Math.max(1, containerRef.current.clientHeight);
    applyCameraPresetTargets(cameraView, aspect, false);
  }, [cameraView, cameraPresetTick, activeTilesMap, activeTiles]);

  // Trigger pawn arrival settle animation & discreet reached-tile highlight when movement finishes
  useEffect(() => {
    const wasMoving = prevIsMovingRef.current;
    prevIsMovingRef.current = isMoving;

    if (wasMoving && !isMoving) {
      const activePlayer = players.find((p) => p.id === activePlayerId);
      if (activePlayer) {
        const now = performance.now();
        // 1. Pawn arrival settle animation
        pawnSettleStateRef.current.set(activePlayer.id, {
          startTime: now,
          duration: 380,
          intensity: 1.0,
        });

        // 2. Discreet visual highlight on the reached tile
        const tile = activeTilesMap.get(activePlayer.positionTileId) || activeTiles[0];
        if (tile) {
          const isBranch = tile.side.startsWith('branch');
          const tileSpan = tile.isCorner ? 3.4 : isBranch ? 2.0 : 3.0;
          const tileHeight = tile.isCorner ? 0.65 : isBranch ? 0.42 : 0.5;
          const topY = (tile.y || 0) + tileHeight;

          tileArrivalAnimRef.current = {
            tileId: tile.id,
            startTime: now,
            duration: 860,
            baseSpan: tileSpan,
            topY,
            tileX: tile.x,
            tileZ: tile.z,
            accentColor: new THREE.Color(resolveCalmSectorAccent(tile) || activePlayer.color.hex),
          };
        }
      }
    }
  }, [isMoving, players, activePlayerId, activeTilesMap, activeTiles]);

  // Create or update geometric player pawns and trigger smooth step transitions
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    const playersByTileId = new Map<string, Player[]>();
    players.forEach((p) => {
      const list = playersByTileId.get(p.positionTileId) || [];
      list.push(p);
      playersByTileId.set(p.positionTileId, list);
    });

    const now = performance.now();

    players.forEach((player) => {
      let pawnGroup = pawnsRef.current.get(player.id);
      let isInitialCreation = false;

      if (!pawnGroup) {
        isInitialCreation = true;
        pawnGroup = new THREE.Group();

        // Base rim (matte slate finish)
        const rimGeo = new THREE.CylinderGeometry(0.42, 0.46, 0.14, 24);
        const rimMat = new THREE.MeshStandardMaterial({
          color: 0x293748,
          metalness: 0.25,
          roughness: 0.65,
        });
        const rimMesh = new THREE.Mesh(rimGeo, rimMat);
        rimMesh.position.y = 0.07;
        rimMesh.castShadow = true;
        pawnGroup.add(rimMesh);

        // Subgrupo de postura adaptativa (corpo e cabeça expressiva)
        const postureGroup = new THREE.Group();
        pawnGroup.add(postureGroup);

        // Colored body disc (low-reflection satin finish)
        const bodyGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.38, 24);
        const bodyMat = new THREE.MeshStandardMaterial({
          color: new THREE.Color(player.color.hex),
          roughness: 0.55,
          metalness: 0.15,
        });
        const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
        bodyMesh.position.y = 0.3;
        bodyMesh.castShadow = true;
        postureGroup.add(bodyMesh);

        // Top jewel / head with adaptive expression texture
        const initVisualState = resolvePawnVisualState(player);
        const topGeo = new THREE.SphereGeometry(0.18, 20, 20);
        const topMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: createPawnExpressionTexture(initVisualState),
          roughness: 0.45,
          metalness: 0.1,
        });
        const topMesh = new THREE.Mesh(topGeo, topMat);
        topMesh.position.y = 0.54;
        postureGroup.add(topMesh);

        // Bottom base halo ring
        const haloGeo = new THREE.RingGeometry(0.24, 0.52, 24);
        haloGeo.rotateX(-Math.PI / 2);
        const haloMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(player.color.hex),
          transparent: true,
          opacity: player.id === activePlayerId ? 0.72 : 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const haloMesh = new THREE.Mesh(haloGeo, haloMat);
        haloMesh.position.y = 0.02;
        pawnGroup.add(haloMesh);

        scene.add(pawnGroup);
        pawnsRef.current.set(player.id, pawnGroup);
        pawnPostureGroupsRef.current.set(player.id, postureGroup);
        pawnBodyMeshesRef.current.set(player.id, bodyMesh);
        pawnHeadMeshesRef.current.set(player.id, topMesh);
        pawnVisualStateCacheRef.current.set(player.id, initVisualState);
        pawnHaloMatsRef.current.set(player.id, haloMat);
      }

      // Dim non-active players' base halo so the active player has unmistakable visual priority
      const existingHaloMat = pawnHaloMatsRef.current.get(player.id);
      if (existingHaloMat && !pawnSettleStateRef.current.has(player.id)) {
        existingHaloMat.opacity = player.id === activePlayerId ? 0.72 : 0.24;
      }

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

      const prevTileId = pawnPrevTileIdRef.current.get(player.id);
      const isTileStep = prevTileId !== undefined && prevTileId !== player.positionTileId;
      pawnPrevTileIdRef.current.set(player.id, player.positionTileId);

      if (isInitialCreation) {
        pawnGroup.position.set(targetX, targetY, targetZ);
      } else {
        // Avoid interrupting an active motion if its destination is already this exact coordinate
        const existingMotion = pawnMotionStateRef.current.get(player.id);
        if (
          existingMotion &&
          Math.hypot(targetX - existingMotion.targetX, targetZ - existingMotion.targetZ) < 0.01 &&
          Math.abs(targetY - existingMotion.targetY) < 0.01
        ) {
          return;
        }

        const currentPawnPos = pawnGroup.position;
        const dist = Math.hypot(targetX - currentPawnPos.x, targetZ - currentPawnPos.z);
        const yDiff = Math.abs(targetY - currentPawnPos.y);

        if (dist > 0.02 || yDiff > 0.02) {
          pawnMotionStateRef.current.set(player.id, {
            startX: currentPawnPos.x,
            startY: currentPawnPos.y,
            startZ: currentPawnPos.z,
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

    // Cleanup removed pawns
    const playerIds = new Set(players.map((p) => p.id));
    pawnsRef.current.forEach((group, id) => {
      if (!playerIds.has(id)) {
        scene.remove(group);
        pawnsRef.current.delete(id);
        pawnPostureGroupsRef.current.delete(id);
        pawnBodyMeshesRef.current.delete(id);
        pawnHeadMeshesRef.current.delete(id);
        pawnVisualStateCacheRef.current.delete(id);
        pawnHaloMatsRef.current.delete(id);
        pawnPrevTileIdRef.current.delete(id);
        pawnMotionStateRef.current.delete(id);
        pawnSettleStateRef.current.delete(id);
      }
    });

    // Update target for active player highlight ring & active tile frame (flat on board surface)
    const activePlayer = players.find((p) => p.id === activePlayerId);
    if (activePlayer && highlightRingRef.current) {
      const tile = activeTilesMap.get(activePlayer.positionTileId) || activeTiles[0];
      const isBranch = tile.side.startsWith('branch');
      const baseTileHeight = tile.isCorner ? 0.68 : isBranch ? 0.45 : 0.53;
      const ringY = (tile.y || 0) + baseTileHeight;
      const activePawn = pawnsRef.current.get(activePlayer.id);
      const ringX = activePawn ? activePawn.position.x : tile.x;
      const ringZ = activePawn ? activePawn.position.z : tile.z;

      if (!highlightRingTargetRef.current.initialized) {
        highlightRingRef.current.position.set(ringX, ringY, ringZ);
        highlightRingTargetRef.current = { x: ringX, y: ringY, z: ringZ, initialized: true };
      } else {
        highlightRingTargetRef.current.x = ringX;
        highlightRingTargetRef.current.y = ringY;
        highlightRingTargetRef.current.z = ringZ;
      }

      (highlightRingRef.current.material as THREE.MeshBasicMaterial).color.set(activePlayer.color.hex);

      if (activeTileFrameRef.current) {
        const tileSpan = tile.isCorner ? 3.44 : isBranch ? 2.04 : 3.04;
        const frameY = (tile.y || 0) + (tile.isCorner ? 0.665 : isBranch ? 0.435 : 0.515);
        if (!activeTileFrameTargetRef.current.initialized) {
          activeTileFrameRef.current.position.set(tile.x, frameY, tile.z);
          activeTileFrameRef.current.scale.set(tileSpan, 1, tileSpan);
          activeTileFrameTargetRef.current = {
            x: tile.x,
            y: frameY,
            z: tile.z,
            span: tileSpan,
            initialized: true,
          };
        } else {
          activeTileFrameTargetRef.current.x = tile.x;
          activeTileFrameTargetRef.current.y = frameY;
          activeTileFrameTargetRef.current.z = tile.z;
          activeTileFrameTargetRef.current.span = tileSpan;
        }
        (activeTileFrameRef.current.material as THREE.MeshBasicMaterial).color.set(
          resolveCalmSectorAccent(tile) || GENOVA_CALM_PALETTE.highlightBlueHex
        );
      }
    }
  }, [players, activePlayerId, activeTilesMap, activeTiles]);

  // Trigger 3D jumping, randomized multi-axis spin, and landing animation for dice
  useEffect(() => {
    if (isRolling) {
      const target1 = diceResult?.die1 || Math.floor(Math.random() * 6) + 1;
      const target2 = diceResult?.die2 || Math.floor(Math.random() * 6) + 1;

      // Die 1: completely randomized spin directions and speeds
      // Randomized signs: clockwise vs counter-clockwise, tumbling forward vs backward, tilting sideways
      const s1X = Math.random() < 0.5 ? -1 : 1;
      const s1Y = Math.random() < 0.5 ? -1 : 1;
      const s1Z = Math.random() < 0.5 ? -1 : 1;
      const q1 = new THREE.Quaternion();
      const yaw1 = (Math.random() - 0.5) * 0.7; // slight organic tilt
      getTargetDieQuaternion(target1, yaw1, q1);

      die1AnimRef.current = {
        active: true,
        startTime: performance.now(),
        duration: 1180,
        apexY: 4.4 + Math.random() * 0.9, // leaps 4.4 to 5.3 units into the air!
        velX: (16 + Math.random() * 16) * s1X,
        velY: (14 + Math.random() * 18) * s1Y,
        velZ: (12 + Math.random() * 16) * s1Z,
        driftX: (Math.random() - 0.5) * 1.3,
        driftZ: (Math.random() - 0.5) * 1.3,
        baseX: -1.45,
        baseZ: 0,
        targetQuat: q1,
      };

      // Die 2: independent randomized signs, speed profiles, and trajectory
      // Crucial: die 1 and die 2 never spin along the same axes or in unison!
      const s2X = Math.random() < 0.5 ? -1 : 1;
      const s2Y = Math.random() < 0.5 ? -1 : 1;
      const s2Z = Math.random() < 0.5 ? -1 : 1;
      const q2 = new THREE.Quaternion();
      const yaw2 = (Math.random() - 0.5) * 0.7;
      getTargetDieQuaternion(target2, yaw2, q2);

      die2AnimRef.current = {
        active: true,
        startTime: performance.now(),
        duration: 1180,
        apexY: 4.2 + Math.random() * 0.9, // leaps 4.2 to 5.1 units into the air!
        velX: (15 + Math.random() * 18) * s2X,
        velY: (15 + Math.random() * 18) * s2Y,
        velZ: (14 + Math.random() * 16) * s2Z,
        driftX: (Math.random() - 0.5) * 1.3,
        driftZ: (Math.random() - 0.5) * 1.3,
        baseX: 1.45,
        baseZ: 0,
        targetQuat: q2,
      };
    } else if (diceResult) {
      // Resting flush on the table when not rolling
      if (die1MeshRef.current && (!die1AnimRef.current || !die1AnimRef.current.active)) {
        die1MeshRef.current.position.set(-1.45, 0.70, 0);
        const q1 = new THREE.Quaternion();
        getTargetDieQuaternion(diceResult.die1, 0.2, q1);
        die1MeshRef.current.quaternion.copy(q1);
      }
      if (die2MeshRef.current && (!die2AnimRef.current || !die2AnimRef.current.active)) {
        die2MeshRef.current.position.set(1.45, 0.70, 0);
        const q2 = new THREE.Quaternion();
        getTargetDieQuaternion(diceResult.die2, -0.2, q2);
        die2MeshRef.current.quaternion.copy(q2);
      }
    }
  }, [isRolling, diceResult]);

  if (renderMode === 'canvas3d') {
    return (
      <BoardCanvasFallback3D
        ref={fallbackBoardRef}
        players={players}
        activePlayerId={activePlayerId}
        cameraView={cameraView}
        cameraPresetTick={cameraPresetTick}
        diceResult={diceResult}
        isRolling={isRolling}
        isMoving={isMoving}
        tiles={tiles}
        companyPlacements={companyPlacements}
        companyOwnership={companyOwnership}
        onZoomStateChange={onZoomStateChange}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 w-full h-full bg-[#080E18] touch-none cursor-grab active:cursor-grabbing"
    />
  );
});

Board3D.displayName = 'Board3D';
