import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw } from 'lucide-react';
import {
  CAMERA_PRESETS,
  DEFAULT_CAR_MODELS,
  HYUNDAI_PAINTS,
  getCar3DSpec,
  getPaintOption,
  type CameraAngleId,
} from '../../utils/car3dSpecs';
import { buildHyundaiCarMesh, type BuiltCarHandle } from './buildHyundaiCarMesh';
import { renderCarShowroom2D } from './renderCar2DFallback';

interface HyundaiCar3DViewerProps {
  availableModels?: string[];
  activeModel: string;
  onSelectModel?: (modelName: string) => void;
  heightClass?: string;
  showModelSelector?: boolean;
  headlineBadge?: string;
}

interface SharedWebGLStage {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  envTarget: THREE.WebGLRenderTarget;
  isSoftwareGl: boolean;
  carHandle: BuiltCarHandle | null;
  lost: boolean;
}

let sharedStage: SharedWebGLStage | null = null;

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
  } catch {
    return false;
  }
}

function disposeSharedStage() {
  if (!sharedStage) return;
  try {
    sharedStage.controls.dispose();
    if (sharedStage.carHandle) {
      sharedStage.scene.remove(sharedStage.carHandle.turntableGroup);
      sharedStage.carHandle.dispose();
    }
    sharedStage.envTarget.dispose();
    sharedStage.renderer.dispose();
  } catch {
    // Ignore cleanup failures if context was already lost
  }
  sharedStage = null;
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposeSharedStage();
  });
}

function getOrCreateSharedStage(
  width: number,
  height: number,
  onLost: () => void
): SharedWebGLStage | null {
  if (sharedStage && !sharedStage.lost) {
    const gl = sharedStage.renderer.getContext();
    if (!gl.isContextLost()) {
      return sharedStage;
    }
    disposeSharedStage();
  }

  const canvas = document.createElement('canvas');
  canvas.style.display = 'block';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.setAttribute('data-testid', 'hyundai-3d-canvas');

  let contextLostEarly = false;
  const onEarlyContextLost = (e: Event) => {
    e.preventDefault();
    contextLostEarly = true;
    if (sharedStage && sharedStage.canvas === canvas) {
      sharedStage.lost = true;
    }
    onLost();
  };
  canvas.addEventListener('webglcontextlost', onEarlyContextLost, false);
  canvas.addEventListener('webglcontextcreationerror', (e) => e.preventDefault(), false);

  // Acquire WebGL2 context directly first so Three.js never throws/logs if WebGL is blocked
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'default',
      failIfMajorPerformanceCaveat: false,
    }) as WebGL2RenderingContext | null;
  } catch {
    gl = null;
  }

  if (!gl || gl.isContextLost() || contextLostEarly) {
    canvas.removeEventListener('webglcontextlost', onEarlyContextLost, false);
    return null;
  }

  const isSoftwareGl = detectSoftwareGl(gl);

  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'default',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#081120');
    scene.fog = new THREE.Fog('#081120', 10, 22);

    const roomEnv = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();
    roomEnv.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    const heroPreset = CAMERA_PRESETS[0];
    camera.position.set(...heroPreset.position);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(...heroPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 3.4;
    controls.maxDistance = 9.2;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.update();

    const hemiLight = new THREE.HemisphereLight('#bfd9ff', '#0b1322', 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#fff8ed', 2.4);
    keyLight.position.set(5.5, 8.2, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -4.5;
      keyLight.shadow.camera.right = 4.5;
      keyLight.shadow.camera.top = 4.5;
      keyLight.shadow.camera.bottom = -4.5;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#60a5fa', 1.65);
    rimLight.position.set(-5.8, 3.6, -5.2);
    scene.add(rimLight);

    sharedStage = {
      canvas,
      renderer,
      scene,
      camera,
      controls,
      envTarget,
      isSoftwareGl,
      carHandle: null,
      lost: false,
    };

    return sharedStage;
  } catch {
    canvas.removeEventListener('webglcontextlost', onEarlyContextLost, false);
    return null;
  }
}

export function HyundaiCar3DViewer({
  availableModels,
  activeModel,
  onSelectModel,
  heightClass = 'h-[380px] sm:h-[440px]',
  showModelSelector = true,
  headlineBadge,
}: HyundaiCar3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<SharedWebGLStage | null>(null);
  const requestRenderRef = useRef<() => void>(() => {});
  const autoRotateRef = useRef(false);

  const spec = useMemo(() => getCar3DSpec(activeModel), [activeModel]);
  const [paintId, setPaintId] = useState<string>(spec.defaultPaintId);
  const [cameraAngle, setCameraAngle] = useState<CameraAngleId>('hero');
  const [isRotating, setIsRotating] = useState<boolean>(false);
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(false);
  const [use2DFallback, setUse2DFallback] = useState<boolean>(false);

  // Fallback 2D orbit state (used only if WebGL context is blocked by the host browser)
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackPoseRef = useRef({ yaw: 0.72, pitch: 0.24, zoom: 1 });
  const dragStateRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const modelChoices = useMemo(() => {
    if (availableModels && availableModels.length > 0) return availableModels;
    return DEFAULT_CAR_MODELS.map((m) => m.displayName);
  }, [availableModels]);

  useEffect(() => {
    setPaintId(spec.defaultPaintId);
  }, [spec.id, spec.defaultPaintId]);

  useEffect(() => {
    autoRotateRef.current = isRotating;
    if (stageRef.current && !stageRef.current.isSoftwareGl) {
      stageRef.current.controls.autoRotate = isRotating;
      stageRef.current.controls.autoRotateSpeed = 1.6;
    }
    requestRenderRef.current();
  }, [isRotating]);

  // Mount singleton WebGL stage or smoothly activate 2D projected showroom fallback
  useEffect(() => {
    const container = mountRef.current;
    if (!container || use2DFallback) return;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 260);

    const stage = getOrCreateSharedStage(width, height, () => {
      setUse2DFallback(true);
    });

    if (!stage) {
      setUse2DFallback(true);
      return;
    }

    stageRef.current = stage;
    container.innerHTML = '';
    container.appendChild(stage.canvas);
    stage.camera.aspect = width / height;
    stage.camera.updateProjectionMatrix();
    stage.renderer.setSize(width, height, false);

    let disposed = false;
    let framePending = false;
    let swTimer: number | null = null;
    const gl = stage.renderer.getContext();

    const afterDraw = (next: () => void) => {
      if (disposed) return;
      if (!stage.isSoftwareGl) {
        requestAnimationFrame(next);
        return;
      }
      if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (sync) {
          const poll = () => {
            if (disposed) {
              gl.deleteSync(sync);
              return;
            }
            const status = gl.clientWaitSync(sync, 0, 0);
            if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
              gl.deleteSync(sync);
              swTimer = window.setTimeout(next, 75);
            } else {
              swTimer = window.setTimeout(poll, 16);
            }
          };
          swTimer = window.setTimeout(poll, 16);
          return;
        }
      }
      swTimer = window.setTimeout(next, 80);
    };

    const drawFrame = () => {
      framePending = false;
      if (disposed || stage.lost || gl.isContextLost()) return;

      if (autoRotateRef.current) {
        if (stage.isSoftwareGl && stage.carHandle) {
          stage.carHandle.carGroup.rotation.y += 0.032;
        } else {
          stage.controls.update();
        }
      } else if (!stage.isSoftwareGl) {
        stage.controls.update();
      }

      stage.renderer.render(stage.scene, stage.camera);

      if (autoRotateRef.current) {
        framePending = true;
        afterDraw(drawFrame);
      }
    };

    const requestRender = () => {
      if (disposed || framePending) return;
      framePending = true;
      requestAnimationFrame(drawFrame);
    };
    requestRenderRef.current = requestRender;

    const handleControlsChange = () => {
      requestRender();
    };
    stage.controls.addEventListener('change', handleControlsChange);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed || stage.lost) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 280);
      const h = Math.max(Math.floor(entry.contentRect.height), 220);
      stage.camera.aspect = w / h;
      stage.camera.updateProjectionMatrix();
      stage.renderer.setSize(w, h, false);
      requestRender();
    });
    resizeObserver.observe(container);

    requestRender();

    return () => {
      disposed = true;
      if (swTimer !== null) window.clearTimeout(swTimer);
      resizeObserver.disconnect();
      stage.controls.removeEventListener('change', handleControlsChange);
      if (stage.canvas.parentNode === container) {
        container.removeChild(stage.canvas);
      }
      stageRef.current = null;
    };
  }, [use2DFallback]);

  // Rebuild 3D vehicle silhouette on the active WebGL stage when model changes
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || use2DFallback) return;

    if (stage.carHandle) {
      stage.scene.remove(stage.carHandle.turntableGroup);
      stage.carHandle.dispose();
      stage.carHandle = null;
    }

    const paint = getPaintOption(spec.defaultPaintId);
    const built = buildHyundaiCarMesh(spec, paint, stage.isSoftwareGl);
    built.carGroup.rotation.y = 0.08;
    stage.scene.add(built.turntableGroup);
    stage.carHandle = built;
    requestRenderRef.current();
  }, [spec, use2DFallback]);

  // Apply paint finish instantly when swatch changes
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !stage.carHandle || use2DFallback) return;
    const paint = getPaintOption(paintId);
    for (const mat of stage.carHandle.paintMaterials) {
      mat.color.set(paint.hex);
      mat.metalness = paint.metalness;
      mat.roughness = paint.roughness;
      mat.clearcoat = paint.clearcoat;
      mat.needsUpdate = true;
    }
    requestRenderRef.current();
  }, [paintId, use2DFallback]);

  // 2D Projected Canvas rendering loop (only active when WebGL is blocked/unavailable)
  const draw2D = useCallback(() => {
    const canvas = fallbackCanvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(parent.clientWidth, 320);
    const h = Math.max(parent.clientHeight, 260);
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderCarShowroom2D(
      ctx,
      w,
      h,
      spec,
      getPaintOption(paintId),
      fallbackPoseRef.current.yaw,
      fallbackPoseRef.current.pitch,
      fallbackPoseRef.current.zoom
    );
  }, [spec, paintId]);

  useEffect(() => {
    if (!use2DFallback) return;
    draw2D();
    const canvas = fallbackCanvasRef.current;
    const parent = canvas?.parentElement;
    const ro = parent ? new ResizeObserver(() => draw2D()) : null;
    if (parent && ro) ro.observe(parent);

    let rafId = 0;
    const spinTick = () => {
      if (isRotating) {
        fallbackPoseRef.current.yaw += 0.014;
        draw2D();
        rafId = requestAnimationFrame(spinTick);
      }
    };
    if (isRotating) {
      rafId = requestAnimationFrame(spinTick);
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [use2DFallback, isRotating, draw2D]);

  const applyCameraPreset = useCallback(
    (angleId: CameraAngleId) => {
      const preset = CAMERA_PRESETS.find((p) => p.id === angleId) || CAMERA_PRESETS[0];
      setCameraAngle(preset.id);

      if (use2DFallback) {
        if (angleId === 'hero') fallbackPoseRef.current = { yaw: 0.72, pitch: 0.24, zoom: 1 };
        else if (angleId === 'side') fallbackPoseRef.current = { yaw: 1.56, pitch: 0.12, zoom: 1 };
        else if (angleId === 'front') fallbackPoseRef.current = { yaw: 0.04, pitch: 0.14, zoom: 1.05 };
        else if (angleId === 'rear') fallbackPoseRef.current = { yaw: Math.PI - 0.04, pitch: 0.16, zoom: 1.05 };
        draw2D();
        return;
      }

      const stage = stageRef.current;
      if (stage) {
        stage.camera.position.set(...preset.position);
        stage.controls.target.set(...preset.target);
        stage.controls.update();
        if (stage.carHandle) {
          stage.carHandle.carGroup.rotation.y = 0.04;
        }
        requestRenderRef.current();
      }
    },
    [use2DFallback, draw2D]
  );

  const currentPaint = getPaintOption(paintId);

  return (
    <div
      className={`relative w-full ${heightClass} rounded-xl overflow-hidden bg-[#081120] border border-slate-800/80 select-none`}
    >
      {/* Dedicated Canvas Container (WebGL primary or resilient 2D 3D-projected stage) */}
      {use2DFallback ? (
        <div className="w-full h-full">
          <canvas
            ref={fallbackCanvasRef}
            data-testid="hyundai-3d-canvas"
            className="w-full h-full block cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              dragStateRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragStateRef.current.active) return;
              const dx = e.clientX - dragStateRef.current.lastX;
              const dy = e.clientY - dragStateRef.current.lastY;
              dragStateRef.current.lastX = e.clientX;
              dragStateRef.current.lastY = e.clientY;
              fallbackPoseRef.current.yaw += dx * 0.01;
              fallbackPoseRef.current.pitch = Math.max(
                0.04,
                Math.min(0.65, fallbackPoseRef.current.pitch + dy * 0.006)
              );
              draw2D();
            }}
            onPointerUp={(e) => {
              dragStateRef.current.active = false;
              e.currentTarget.releasePointerCapture(e.pointerId);
            }}
          />
        </div>
      ) : (
        <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      )}

      {/* Minimal Top-Left Vehicle Identity Overlay (zero blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 right-4 flex items-start justify-between gap-3">
        <div className="rounded-lg bg-[#0b172c]/90 border border-slate-700/80 px-3.5 py-2.5 text-white">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              {headlineBadge || spec.tagline}
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-bold tracking-tight mt-0.5">
            {spec.displayName}
          </h3>
          <p className="text-[11px] text-slate-300 mt-0.5">
            Finish: {currentPaint.name} · Drag to orbit{use2DFallback ? '' : ' · Scroll to zoom'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setControlsCollapsed((prev) => !prev)}
          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-lg bg-[#0b172c]/92 hover:bg-[#132545] border border-slate-700/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          )}
        </button>
      </div>

      {/* Single Consolidated Bottom Showroom Dock */}
      {!controlsCollapsed && (
        <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-[#0b172c]/92 border border-slate-700/80 px-3 py-2 text-white flex flex-wrap items-center justify-between gap-2">
          {/* Model Switcher */}
          {showModelSelector && (
            <div className="flex items-center gap-1 shrink-0">
              {modelChoices.map((modelName) => {
                const isSelected =
                  modelName.toLowerCase() === spec.displayName.toLowerCase();
                return (
                  <button
                    key={modelName}
                    type="button"
                    onClick={() => onSelectModel?.(modelName)}
                    className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#0057B8] text-white'
                        : 'bg-slate-800/85 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    {modelName.replace('Hyundai ', '')}
                  </button>
                );
              })}
            </div>
          )}

          {/* Exterior Paint Swatches */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden 2xl:inline text-[11px] font-medium text-slate-400">Exterior</span>
            <div className="flex items-center gap-1.5">
              {HYUNDAI_PAINTS.map((swatch) => {
                const active = swatch.id === paintId;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    onClick={() => setPaintId(swatch.id)}
                    title={swatch.name}
                    aria-label={`Select ${swatch.name} exterior finish`}
                    style={{ backgroundColor: swatch.swatchHex }}
                    className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                      active
                        ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-[#0b172c] scale-110'
                        : 'border border-white/30 hover:scale-105'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Camera Angles & Turntable */}
          <div className="flex items-center gap-1 shrink-0">
            {CAMERA_PRESETS.map((preset) => {
              const active = cameraAngle === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyCameraPreset(preset.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-slate-900'
                      : 'bg-slate-800/85 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setIsRotating((prev) => !prev)}
              aria-label={isRotating ? 'Pause turntable rotation' : 'Spin turntable'}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                isRotating
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-800/85 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {isRotating ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              <span>{isRotating ? 'Spinning' : 'Spin'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setIsRotating(false);
                applyCameraPreset('hero');
              }}
              title="Reset 3D view"
              aria-label="Reset 3D view"
              className="p-1 rounded-md bg-slate-800/85 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
