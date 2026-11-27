import * as THREE from 'three';

export interface ResilientWebGLResult {
  renderer: THREE.WebGLRenderer | null;
  isSoftwareGl: boolean;
  rendererInfo: string;
  errorReason?: string;
}

const SOFTWARE_GL_REGEX =
  /SwiftShader|llvmpipe|softpipe|Software|Basic Render|Microsoft Basic|Disabled|Mesa OffScreen/i;

/**
 * Inspects an active WebGL2 context to determine whether rendering runs on a
 * CPU/software implementation (SwiftShader, llvmpipe, WARP, etc.).
 * Never allocates a throwaway context.
 */
export function detectSoftwareWebGL(gl: WebGL2RenderingContext): {
  isSoftwareGl: boolean;
  rendererInfo: string;
} {
  try {
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const rawRenderer = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    const rawVendor = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_VENDOR_WEBGL) ?? '')
      : String(gl.getParameter(gl.VENDOR) ?? '');
    const info = [rawVendor, rawRenderer].filter(Boolean).join(' / ') || 'Unknown WebGL2';
    const isSoftwareGl =
      !rawRenderer ||
      SOFTWARE_GL_REGEX.test(rawRenderer) ||
      SOFTWARE_GL_REGEX.test(rawVendor);
    return { isSoftwareGl, rendererInfo: info };
  } catch {
    return { isSoftwareGl: true, rendererInfo: 'Unknown WebGL2' };
  }
}

/**
 * Attempts to create a Three.js WebGLRenderer using progressively safer WebGL2
 * context attributes on fresh canvases so environments with restricted MSAA,
 * sandboxed GPU processes, or software rendering succeed whenever possible.
 *
 * Returns `{ renderer: null }` cleanly (without throwing) when WebGL2 is
 * completely disabled by the browser (e.g., GL_VENDOR = Disabled / BindToCurrentSequence failed).
 */
export function createResilientWebGLRenderer(
  width: number,
  height: number
): ResilientWebGLResult {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {
      renderer: null,
      isSoftwareGl: true,
      rendererInfo: 'No DOM',
      errorReason: 'Ambiente sem DOM disponível.',
    };
  }

  if (typeof WebGL2RenderingContext === 'undefined') {
    return {
      renderer: null,
      isSoftwareGl: true,
      rendererInfo: 'No WebGL2',
      errorReason: 'WebGL2RenderingContext não suportado pelo navegador.',
    };
  }

  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));

  const contextProfiles: Array<{
    label: string;
    attrs: WebGLContextAttributes;
    powerPreference?: WebGLPowerPreference;
  }> = [
    {
      label: 'high-performance-msaa',
      attrs: {
        antialias: true,
        alpha: false,
        depth: true,
        stencil: false,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false,
        preserveDrawingBuffer: false,
      },
      powerPreference: 'high-performance',
    },
    {
      label: 'default-no-msaa',
      attrs: {
        antialias: false,
        alpha: false,
        depth: true,
        stencil: false,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
        preserveDrawingBuffer: false,
      },
      powerPreference: 'default',
    },
    {
      label: 'low-power-minimal',
      attrs: {
        antialias: false,
        alpha: false,
        depth: true,
        stencil: false,
        powerPreference: 'low-power',
        failIfMajorPerformanceCaveat: false,
      },
      powerPreference: 'low-power',
    },
    {
      label: 'bare-default',
      attrs: {
        failIfMajorPerformanceCaveat: false,
      },
    },
  ];

  let lastError = 'Contexto WebGL2 indisponível neste navegador ou iframe.';

  for (const profile of contextProfiles) {
    const canvas = document.createElement('canvas');
    let gl: WebGL2RenderingContext | null = null;

    try {
      const ctx = canvas.getContext('webgl2', profile.attrs);
      if (ctx && !ctx.isContextLost()) {
        gl = ctx;
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      gl = null;
    }

    if (!gl) {
      continue;
    }

    const { isSoftwareGl, rendererInfo } = detectSoftwareWebGL(gl);

    try {
      const renderer = new THREE.WebGLRenderer({
        canvas,
        context: gl,
        antialias: !isSoftwareGl && Boolean(profile.attrs.antialias),
        alpha: false,
        powerPreference: profile.powerPreference ?? 'default',
        failIfMajorPerformanceCaveat: false,
      });

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.setSize(safeWidth, safeHeight);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'block';

      return {
        renderer,
        isSoftwareGl,
        rendererInfo,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      try {
        gl.getExtension('WEBGL_lose_context')?.loseContext();
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  return {
    renderer: null,
    isSoftwareGl: true,
    rendererInfo: 'Unavailable',
    errorReason: lastError,
  };
}

/**
 * Software-WebGL frame pacer using WebGL2 fenceSync + 80ms cooldown so CPU-based
 * WebGL (SwiftShader/llvmpipe) never starves the main thread or crashes the GPU process.
 */
export function createSoftwareFramePacer(renderer: THREE.WebGLRenderer) {
  let timeoutId: number | null = null;
  let disposed = false;

  const cancel = () => {
    disposed = true;
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }
  };

  const afterDraw = (cb: () => void) => {
    if (disposed) return;
    try {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || gl.isContextLost() || typeof gl.fenceSync !== 'function') {
        timeoutId = window.setTimeout(() => {
          timeoutId = null;
          if (!disposed) cb();
        }, 80);
        return;
      }

      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();

      const poll = () => {
        timeoutId = null;
        if (disposed) {
          if (sync) {
            try {
              gl.deleteSync(sync);
            } catch {
              // ignore
            }
          }
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          timeoutId = window.setTimeout(poll, 5);
        } else {
          if (sync) {
            try {
              gl.deleteSync(sync);
            } catch {
              // ignore
            }
          }
          timeoutId = window.setTimeout(() => {
            timeoutId = null;
            if (!disposed) cb();
          }, 80);
        }
      };

      timeoutId = window.setTimeout(poll, 5);
    } catch {
      timeoutId = window.setTimeout(() => {
        timeoutId = null;
        if (!disposed) cb();
      }, 80);
    }
  };

  return { afterDraw, cancel };
}

/**
 * Recursively disposes geometries, materials, and attached textures inside a Three.js
 * Object3D hierarchy to prevent WebGL memory leaks on unmount or scene rebuild.
 */
export function disposeThreeHierarchy(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const meshLike = obj as THREE.Mesh & { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
    if (meshLike.geometry) {
      geometries.add(meshLike.geometry);
    }
    if (meshLike.material) {
      const matList = Array.isArray(meshLike.material) ? meshLike.material : [meshLike.material];
      matList.forEach((mat) => {
        if (!mat) return;
        materials.add(mat);
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) textures.add(std.map);
        if (std.normalMap) textures.add(std.normalMap);
        if (std.roughnessMap) textures.add(std.roughnessMap);
        if (std.metalnessMap) textures.add(std.metalnessMap);
        if (std.emissiveMap) textures.add(std.emissiveMap);
        if (std.alphaMap) textures.add(std.alphaMap);
      });
    }
  });

  textures.forEach((tex) => {
    try {
      tex.dispose();
    } catch {
      // ignore
    }
  });
  materials.forEach((mat) => {
    try {
      mat.dispose();
    } catch {
      // ignore
    }
  });
  geometries.forEach((geo) => {
    try {
      geo.dispose();
    } catch {
      // ignore
    }
  });
}
