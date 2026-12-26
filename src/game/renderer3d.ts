import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOUNDARY_RX,
  BOUNDARY_RY,
  BOWLER_CREASE_Y,
  BOWLER_STUMPS_Y,
  INNER_CIRCLE_RADIUS,
  PITCH_HALF_LENGTH,
  PITCH_HALF_WIDTH,
  STRIKER_CREASE_Y,
  STRIKER_STUMPS_Y,
  STUMP_HALF_WIDTH,
  STUMP_HEIGHT,
  TEAMS,
} from './constants';
import { getWorldTeamById } from './careerWorld';
import type { CricketEngine } from './engine';
import type { CameraViewMode, MatchWeather, PitchCondition } from './types';

// Reusable module-scope math objects (zero GC churn per frame)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _pitchPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _planeHit = new THREE.Vector3();
const _colorTmp = new THREE.Color();

// Engine -> Three.js right-handed Y-up coordinate mapping:
//   threeX = engineX (-X = off/left, +X = leg/right)
//   threeY = engineZ (height UP)
//   threeZ = -engineY (striker = +10.06 near camera, bowler = -10.06 down pitch)
function engToThree(ex: number, ey: number, ez: number, out: THREE.Vector3): THREE.Vector3 {
  return out.set(ex, ez, -ey);
}

interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  jerseyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  padLeft: THREE.Mesh;
  padRight: THREE.Mesh;
  legLeft: THREE.Group;
  legRight: THREE.Group;
  armLeft: THREE.Group;
  armRight: THREE.Group;
  batPivot: THREE.Group;
  batGroup: THREE.Group;
  helmetMesh: THREE.Mesh;
  capMesh: THREE.Mesh;
  shadow: THREE.Mesh;
}

interface StumpRig {
  group: THREE.Group;
  stumps: THREE.Mesh[];
  bails: THREE.Mesh[];
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Mesa Offscreen|ANGLE.*SwiftShader/i.test(rendererStr);
  } catch {
    return false;
  }
}

export class CricketRenderer3D {
  public readonly container: HTMLElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly isSoftwareGl: boolean;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly envTexture: THREE.Texture;

  // Lights & sky
  private readonly keyLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly skyMat: THREE.MeshBasicMaterial;
  private skyCanvasTex: THREE.CanvasTexture | null = null;
  private readonly fog: THREE.FogExp2;
  private lastWeather: MatchWeather | null = null;
  private lastPitch: PitchCondition | null = null;
  private lastJumbotronKey = '';

  // Dynamic stadium pieces
  private readonly outfieldMat: THREE.MeshStandardMaterial;
  private readonly pitchMat: THREE.MeshStandardMaterial;
  private readonly boundaryRopeMat: THREE.MeshStandardMaterial;
  private readonly lampMats: THREE.MeshBasicMaterial[] = [];
  private readonly lampBeams: THREE.Mesh[] = [];
  private readonly crowdMesh: THREE.InstancedMesh;
  private readonly crowdBaseY: Float32Array;
  private readonly crowdPhase: Float32Array;
  private readonly crowdBaseMatrix: THREE.Matrix4[] = [];
  private readonly crowdCount = 1350;

  // Jumbotron
  private readonly jumbotronCanvas: HTMLCanvasElement;
  private readonly jumbotronCtx: CanvasRenderingContext2D;
  private readonly jumbotronTex: THREE.CanvasTexture;

  // Stumps
  private readonly strikerStumps: StumpRig;
  private readonly bowlerStumps: StumpRig;
  private readonly flyingStumpMeshes: THREE.Mesh[] = [];
  private readonly flyingBailMeshes: THREE.Mesh[] = [];

  // Actors
  private readonly strikerRig: PlayerRig;
  private readonly nonStrikerRig: PlayerRig;
  private readonly bowlerRig: PlayerRig;
  private readonly wkRig: PlayerRig;
  private readonly umpireRig: PlayerRig;
  private readonly fielderRigs: PlayerRig[] = [];

  // Ball & trajectory read
  private readonly ballMesh: THREE.Mesh;
  private readonly ballShadow: THREE.Mesh;
  private readonly trailGeo: THREE.BufferGeometry;
  private readonly trailPositions: Float32Array;
  private readonly trailMat: THREE.LineBasicMaterial;
  private readonly trailLine: THREE.Line;
  private readonly maxTrailPts = 28;

  private readonly arcGeo: THREE.BufferGeometry;
  private readonly arcPositions: Float32Array;
  private readonly arcMat: THREE.LineDashedMaterial;
  private readonly arcLine: THREE.Line;
  private readonly cutArrowGeo: THREE.BufferGeometry;
  private readonly cutArrowPositions: Float32Array;
  private readonly cutArrowMat: THREE.LineBasicMaterial;
  private readonly cutArrowLine: THREE.Line;

  private readonly lengthBandMesh: THREE.Mesh;
  private readonly lengthBandMat: THREE.MeshBasicMaterial;
  private readonly bounceRingGroup: THREE.Group;
  private readonly bounceOuterMat: THREE.MeshBasicMaterial;
  private readonly bounceInnerMat: THREE.MeshBasicMaterial;
  private readonly bowlTargetGroup: THREE.Group;
  private readonly bowlTargetMat: THREE.MeshBasicMaterial;

  // Particles
  private readonly particleGeo: THREE.BufferGeometry;
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly maxParticles = 180;

  // Camera smoothing state
  private readonly camCurrentPos = new THREE.Vector3(0, 4.2, 16.5);
  private readonly camCurrentLook = new THREE.Vector3(0, 0.85, -6);
  private camInitialized = false;
  private currentFov = 50;

  // Reusable texture/disposal registry
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly textures: THREE.Texture[] = [];

  constructor(container: HTMLElement) {
    this.container = container;

    // Create renderer safely with software-GL check
    const tempCanvas = document.createElement('canvas');
    const tempGl =
      tempCanvas.getContext('webgl2', { powerPreference: 'high-performance' }) ||
      tempCanvas.getContext('webgl');
    this.isSoftwareGl = tempGl ? detectSoftwareGl(tempGl) : false;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const w = Math.max(320, container.clientWidth || window.innerWidth);
    const h = Math.max(320, container.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x0c1b29, 0.0022);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(50, w / h, 0.2, 460);

    // Subtle studio environment reflection map via RoomEnvironment (no black/flat metals)
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.5;

    // Sky dome
    const skyGeo = new THREE.SphereGeometry(280, 24, 16);
    this.skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
    const skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(skyDome);
    this.disposables.push(skyGeo, this.skyMat);

    // Outdoor three-point / stadium lighting
    this.hemiLight = new THREE.HemisphereLight(0x9bd0ff, 0x1d4d2c, 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4dd, 2.0);
    this.keyLight.position.set(28, 46, 26);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.camera.left = -46;
      this.keyLight.shadow.camera.right = 46;
      this.keyLight.shadow.camera.top = 46;
      this.keyLight.shadow.camera.bottom = -46;
      this.keyLight.shadow.camera.near = 5;
      this.keyLight.shadow.camera.far = 140;
      this.keyLight.shadow.bias = -0.0003;
      this.keyLight.shadow.normalBias = 0.03;
    }
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x7cc4ff, 0.65);
    this.rimLight.position.set(-34, 24, -36);
    this.scene.add(this.rimLight);

    // Extended natural surrounding terrain (zero floating arena void)
    const groundOuterGeo = new THREE.CircleGeometry(280, 48);
    const groundOuterMat = new THREE.MeshStandardMaterial({
      color: 0x12321d,
      roughness: 0.96,
      metalness: 0.0,
    });
    const groundOuter = new THREE.Mesh(groundOuterGeo, groundOuterMat);
    groundOuter.rotation.x = -Math.PI / 2;
    groundOuter.position.y = -0.08;
    groundOuter.receiveShadow = true;
    this.scene.add(groundOuter);
    this.disposables.push(groundOuterGeo, groundOuterMat);

    // Rolling distant horizon hills / skyline silhouette
    this.buildOuterParkland();

    // Lush manicured oval cricket outfield
    const outfieldTex = this.createOutfieldTexture();
    const outfieldGeo = new THREE.CircleGeometry(1, 64);
    this.outfieldMat = new THREE.MeshStandardMaterial({
      map: outfieldTex,
      roughness: 0.88,
      metalness: 0.0,
    });
    const outfield = new THREE.Mesh(outfieldGeo, this.outfieldMat);
    outfield.rotation.x = -Math.PI / 2;
    outfield.scale.set(BOUNDARY_RX + 6.5, BOUNDARY_RY + 6.5, 1);
    outfield.position.y = 0;
    outfield.receiveShadow = true;
    this.scene.add(outfield);
    this.disposables.push(outfieldGeo, this.outfieldMat);

    // 30-yard dashed inner fielding circle line
    this.buildInnerCircle();

    // Raised beveled clay pitch strip with chalk creases
    const pitchTex = this.createPitchTexture();
    const pitchGeo = new THREE.BoxGeometry(PITCH_HALF_WIDTH * 2.08, 0.035, PITCH_HALF_LENGTH * 2 + 4.4);
    this.pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: 0.9,
      metalness: 0.0,
    });
    const pitchMesh = new THREE.Mesh(pitchGeo, this.pitchMat);
    pitchMesh.position.set(0, 0.008, 0);
    pitchMesh.receiveShadow = true;
    this.scene.add(pitchMesh);
    this.disposables.push(pitchGeo, this.pitchMat);

    // Beveled boundary cushion rope & glowing LED advertising boards
    this.boundaryRopeMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.42,
      metalness: 0.08,
      emissive: 0x0a2540,
      emissiveIntensity: 0.15,
    });
    this.buildBoundaryAndAds();

    // Grand Double-Deck Stadium Bowl, Roof Canopy, Floodlight Pylons & Sightscreens
    this.buildStadiumBowl();
    this.buildSightscreens();
    this.buildFloodlightTowers();

    // Giant 3D LED Jumbotron behind bowler end
    this.jumbotronCanvas = document.createElement('canvas');
    this.jumbotronCanvas.width = 512;
    this.jumbotronCanvas.height = 192;
    this.jumbotronCtx = this.jumbotronCanvas.getContext('2d')!;
    this.jumbotronTex = new THREE.CanvasTexture(this.jumbotronCanvas);
    this.jumbotronTex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(this.jumbotronTex);
    this.buildJumbotron();

    // Instanced crowd around lower and upper tiers
    const crowdData = this.buildInstancedCrowd();
    this.crowdMesh = crowdData.mesh;
    this.crowdBaseY = crowdData.baseY;
    this.crowdPhase = crowdData.phase;

    // 3D Stumps & Bails
    this.strikerStumps = this.buildStumpSet(STRIKER_STUMPS_Y);
    this.bowlerStumps = this.buildStumpSet(BOWLER_STUMPS_Y);
    this.buildFlyingStumpPool();

    // Composite articulated 3D players
    this.strikerRig = this.createPlayerRig(true, true);
    this.nonStrikerRig = this.createPlayerRig(true, false);
    this.bowlerRig = this.createPlayerRig(false, false);
    this.wkRig = this.createPlayerRig(false, false);
    this.umpireRig = this.createUmpireRig();
    for (let i = 0; i < 9; i++) {
      this.fielderRigs.push(this.createPlayerRig(false, false));
    }

    // 3D Cricket Ball with leather seam texture + contact shadow
    const ballTex = this.createBallTexture();
    const ballGeo = new THREE.SphereGeometry(0.115, 16, 12);
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTex,
      roughness: 0.24,
      metalness: 0.08,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.castShadow = !this.isSoftwareGl;
    this.ballMesh.visible = false;
    this.scene.add(this.ballMesh);
    this.disposables.push(ballGeo, ballMat);

    const bShadowGeo = new THREE.CircleGeometry(0.19, 14);
    const bShadowMat = new THREE.MeshBasicMaterial({
      color: 0x030806,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.ballShadow = new THREE.Mesh(bShadowGeo, bShadowMat);
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.032;
    this.ballShadow.visible = false;
    this.scene.add(this.ballShadow);
    this.disposables.push(bShadowGeo, bShadowMat);

    // 3D Ball Flight Trail
    this.trailPositions = new Float32Array(this.maxTrailPts * 3);
    this.trailGeo = new THREE.BufferGeometry();
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    this.trailMat = new THREE.LineBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.78,
    });
    this.trailLine = new THREE.Line(this.trailGeo, this.trailMat);
    this.trailLine.frustumCulled = false;
    this.scene.add(this.trailLine);
    this.disposables.push(this.trailGeo, this.trailMat);

    // 3D Predictive Curved Trajectory Arc (release -> bounce) for reading line/length/swing
    this.arcPositions = new Float32Array(32 * 3);
    this.arcGeo = new THREE.BufferGeometry();
    this.arcGeo.setAttribute('position', new THREE.BufferAttribute(this.arcPositions, 3));
    this.arcMat = new THREE.LineDashedMaterial({
      color: 0x38bdf8,
      dashSize: 0.45,
      gapSize: 0.25,
      transparent: true,
      opacity: 0.75,
    });
    this.arcLine = new THREE.Line(this.arcGeo, this.arcMat);
    this.arcLine.frustumCulled = false;
    this.arcLine.visible = false;
    this.scene.add(this.arcLine);
    this.disposables.push(this.arcGeo, this.arcMat);

    // 3D Post-Bounce Cut / Swing Arrow (shows ball turn/cut direction off pitch!)
    this.cutArrowPositions = new Float32Array(4 * 3);
    this.cutArrowGeo = new THREE.BufferGeometry();
    this.cutArrowGeo.setAttribute('position', new THREE.BufferAttribute(this.cutArrowPositions, 3));
    this.cutArrowMat = new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.92,
    });
    this.cutArrowLine = new THREE.Line(this.cutArrowGeo, this.cutArrowMat);
    this.cutArrowLine.frustumCulled = false;
    this.cutArrowLine.visible = false;
    this.scene.add(this.cutArrowLine);
    this.disposables.push(this.cutArrowGeo, this.cutArrowMat);

    // 3D Length Zone Strip painted subtly across pitch
    const bandGeo = new THREE.PlaneGeometry(PITCH_HALF_WIDTH * 1.92, 1.45);
    this.lengthBandMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    this.lengthBandMesh = new THREE.Mesh(bandGeo, this.lengthBandMat);
    this.lengthBandMesh.rotation.x = -Math.PI / 2;
    this.lengthBandMesh.position.y = 0.032;
    this.lengthBandMesh.visible = false;
    this.scene.add(this.lengthBandMesh);
    this.disposables.push(bandGeo, this.lengthBandMat);

    // 3D Pulsing Concentric Bounce Marker Ring
    this.bounceRingGroup = new THREE.Group();
    const bOutGeo = new THREE.RingGeometry(0.32, 0.44, 28);
    this.bounceOuterMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bOut = new THREE.Mesh(bOutGeo, this.bounceOuterMat);
    bOut.rotation.x = -Math.PI / 2;
    const bInGeo = new THREE.CircleGeometry(0.14, 18);
    this.bounceInnerMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const bIn = new THREE.Mesh(bInGeo, this.bounceInnerMat);
    bIn.rotation.x = -Math.PI / 2;
    bIn.position.y = 0.005;
    this.bounceRingGroup.add(bOut, bIn);
    this.bounceRingGroup.position.y = 0.038;
    this.bounceRingGroup.visible = false;
    this.scene.add(this.bounceRingGroup);
    this.disposables.push(bOutGeo, this.bounceOuterMat, bInGeo, this.bounceInnerMat);

    // 3D Bowling Aim Bullseye Target (when user bowls)
    this.bowlTargetGroup = new THREE.Group();
    const tGeo = new THREE.RingGeometry(0.28, 0.48, 28);
    this.bowlTargetMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const tRing = new THREE.Mesh(tGeo, this.bowlTargetMat);
    tRing.rotation.x = -Math.PI / 2;
    const tDotGeo = new THREE.CircleGeometry(0.12, 16);
    const tDotMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, depthWrite: false });
    const tDot = new THREE.Mesh(tDotGeo, tDotMat);
    tDot.rotation.x = -Math.PI / 2;
    tDot.position.y = 0.005;
    this.bowlTargetGroup.add(tRing, tDot);
    this.bowlTargetGroup.position.y = 0.04;
    this.bowlTargetGroup.visible = false;
    this.scene.add(this.bowlTargetGroup);
    this.disposables.push(tGeo, this.bowlTargetMat, tDotGeo, tDotMat);

    // 3D Instanced Particle Pool (sparks, dust puffs, fireworks!)
    this.particleGeo = new THREE.OctahedronGeometry(0.16, 0);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(this.particleGeo, pMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.count = 0;
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    this.disposables.push(this.particleGeo, pMat);

    // Initial atmosphere
    this.applyWeather('NIGHT');
  }

  public resize(width: number, height: number) {
    const w = Math.max(320, width);
    const h = Math.max(320, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
  }

  /**
   * Software-WebGL-safe frame pacing callback (never queues ahead on SwiftShader).
   */
  public afterDraw(cb: () => void): () => void {
    if (!this.isSoftwareGl) {
      const id = window.requestAnimationFrame(cb);
      return () => window.cancelAnimationFrame(id);
    }
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    let cancelled = false;
    let timer = 0;
    const finish = () => {
      if (cancelled) return;
      cancelled = true;
      window.clearTimeout(timer);
      cb();
    };
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (cancelled) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        if (sync) {
          const status = gl.clientWaitSync(sync, 0, 0);
          if (status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED || status === gl.WAIT_FAILED) {
            gl.deleteSync(sync);
            finish();
            return;
          }
        }
        timer = window.setTimeout(poll, 8);
      };
      timer = window.setTimeout(poll, 4);
      window.setTimeout(() => {
        if (sync && !cancelled) gl.deleteSync(sync);
        finish();
      }, 80);
    } else {
      timer = window.setTimeout(finish, 32);
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }

  public screenToPitchWorld(
    clientX: number,
    clientY: number,
    _width: number,
    _height: number,
    _engine: CricketEngine
  ): { x: number; y: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    _ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    if (_raycaster.ray.intersectPlane(_pitchPlane, _planeHit)) {
      const ex = THREE.MathUtils.clamp(_planeHit.x, -PITCH_HALF_WIDTH - 0.9, PITCH_HALF_WIDTH + 0.9);
      const ey = THREE.MathUtils.clamp(-_planeHit.z, STRIKER_STUMPS_Y + 0.5, BOWLER_CREASE_Y - 2.0);
      return { x: ex, y: ey };
    }
    return { x: 0, y: -4.8 };
  }

  // -------------------- Procedural Textures --------------------

  private createOutfieldTexture(): THREE.CanvasTexture {
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const cx = size / 2;
    const cy = size / 2;

    // Base rich stadium emerald turf
    ctx.fillStyle = '#1d6f3b';
    ctx.fillRect(0, 0, size, size);

    // Classic mowed radial & cross stripes
    const stripes = 18;
    const stripeW = size / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 148, 76, 0.42)' : 'rgba(18, 78, 41, 0.34)';
      ctx.fillRect(i * stripeW, 0, stripeW, size);
    }
    // Subtle checkerboard mow pass
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, i * stripeW, size, stripeW);
    }

    // Concentric lush brightness ring around pitch
    const grad = ctx.createRadialGradient(cx, cy, size * 0.06, cx, cy, size * 0.49);
    grad.addColorStop(0, 'rgba(72, 187, 108, 0.25)');
    grad.addColorStop(0.6, 'rgba(22, 101, 52, 0.0)');
    grad.addColorStop(1, 'rgba(5, 38, 19, 0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle grass grain
    for (let i = 0; i < 6000; i++) {
      const gx = Math.random() * size;
      const gy = Math.random() * size;
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(gx, gy, 2, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.textures.push(tex);
    return tex;
  }

  private createPitchTexture(): THREE.CanvasTexture {
    const w = 256;
    const h = 1024;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#d3be94';
    ctx.fillRect(0, 0, w, h);

    // Natural clay & dry grass mottling
    for (let i = 0; i < 4200; i++) {
      const px = Math.random() * w;
      const py = Math.random() * h;
      const alpha = Math.random() * 0.14;
      ctx.fillStyle = i % 3 === 0 ? `rgba(120, 96, 58, ${alpha})` : `rgba(245, 232, 196, ${alpha})`;
      ctx.fillRect(px, py, 3, 2 + Math.random() * 3);
    }

    // Subtle bowler/batter wear footmarks near creases
    const drawFootmark = (y: number, dir: number) => {
      const g = ctx.createRadialGradient(w * 0.5 + dir * 24, y, 4, w * 0.5 + dir * 24, y, 56);
      g.addColorStop(0, 'rgba(92, 72, 42, 0.36)');
      g.addColorStop(1, 'rgba(92, 72, 42, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 60, w, 120);
    };
    drawFootmark(h * 0.14, 1);
    drawFootmark(h * 0.86, -1);

    // Crisp white chalk lines (popping creases, bowling creases, return creases)
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 6;
    const drawCreaseSet = (stumpY: number, dir: number) => {
      const popY = stumpY + dir * 56;
      // Bowling crease
      ctx.beginPath();
      ctx.moveTo(w * 0.12, stumpY);
      ctx.lineTo(w * 0.88, stumpY);
      ctx.stroke();
      // Popping crease
      ctx.beginPath();
      ctx.moveTo(w * 0.02, popY);
      ctx.lineTo(w * 0.98, popY);
      ctx.stroke();
      // Return creases
      ctx.beginPath();
      ctx.moveTo(w * 0.12, stumpY - dir * 32);
      ctx.lineTo(w * 0.12, popY);
      ctx.moveTo(w * 0.88, stumpY - dir * 32);
      ctx.lineTo(w * 0.88, popY);
      ctx.stroke();
    };
    drawCreaseSet(h * 0.09, 1);
    drawCreaseSet(h * 0.91, -1);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.textures.push(tex);
    return tex;
  }

  private createBallTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#991b1b');
    grad.addColorStop(0.5, '#dc2626');
    grad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    // Double stitched white cricket seam
    ctx.strokeStyle = '#fefce8';
    ctx.lineWidth = 4;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(0, 60);
    ctx.lineTo(256, 60);
    ctx.moveTo(0, 68);
    ctx.lineTo(256, 68);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    return tex;
  }

  private createAdRibbonTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const panels = [
      { bg: '#0f172a', fg: '#f59e0b', text: 'PITCH KINGS 3D' },
      { bg: '#065f46', fg: '#ffffff', text: 'WORLD CRICKET' },
      { bg: '#1e3a8a', fg: '#38bdf8', text: 'LIVE BROADCAST' },
      { bg: '#7f1d1d', fg: '#fde047', text: 'CHAMPIONS CUP' },
    ];
    const pw = c.width / panels.length;
    panels.forEach((p, idx) => {
      ctx.fillStyle = p.bg;
      ctx.fillRect(idx * pw, 0, pw, 64);
      ctx.fillStyle = p.fg;
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.text, idx * pw + pw / 2, 33);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(6, 1);
    this.textures.push(tex);
    return tex;
  }

  private createSkyTexture(weather: MatchWeather): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    if (weather === 'DAY') {
      g.addColorStop(0, '#1e5b9c');
      g.addColorStop(0.55, '#68b2e8');
      g.addColorStop(0.88, '#c7e5f7');
      g.addColorStop(1, '#dcecd9');
    } else if (weather === 'GOLDEN') {
      g.addColorStop(0, '#1b2754');
      g.addColorStop(0.45, '#594a7a');
      g.addColorStop(0.76, '#d97736');
      g.addColorStop(1, '#f5c07d');
    } else {
      g.addColorStop(0, '#040a14');
      g.addColorStop(0.52, '#0a192f');
      g.addColorStop(0.84, '#132d46');
      g.addColorStop(1, '#1a3a52');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    if (weather === 'NIGHT') {
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.65})`;
        const r = Math.random() < 0.8 ? 1 : 1.8;
        ctx.fillRect(Math.random() * 512, Math.random() * 145, r, r);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private applyWeather(weather: MatchWeather) {
    if (this.lastWeather === weather) return;
    this.lastWeather = weather;

    if (this.skyCanvasTex) this.skyCanvasTex.dispose();
    this.skyCanvasTex = this.createSkyTexture(weather);
    this.skyMat.map = this.skyCanvasTex;
    this.skyMat.needsUpdate = true;

    if (weather === 'DAY') {
      this.fog.color.setHex(0xb8dcf0);
      this.fog.density = 0.0018;
      this.keyLight.color.setHex(0xfffbe8);
      this.keyLight.intensity = 2.45;
      this.keyLight.position.set(36, 52, 22);
      this.hemiLight.color.setHex(0x93d5ff);
      this.hemiLight.groundColor.setHex(0x285e36);
      this.hemiLight.intensity = 0.9;
      this.rimLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.06;
    } else if (weather === 'GOLDEN') {
      this.fog.color.setHex(0xd4966a);
      this.fog.density = 0.0022;
      this.keyLight.color.setHex(0xffbe7b);
      this.keyLight.intensity = 2.3;
      this.keyLight.position.set(44, 24, -18);
      this.hemiLight.color.setHex(0xffb584);
      this.hemiLight.groundColor.setHex(0x283a24);
      this.hemiLight.intensity = 0.72;
      this.rimLight.color.setHex(0x88b4ff);
      this.rimLight.intensity = 0.7;
      this.renderer.toneMappingExposure = 1.1;
    } else {
      this.fog.color.setHex(0x0d1f30);
      this.fog.density = 0.0024;
      this.keyLight.color.setHex(0xeaf4ff);
      this.keyLight.intensity = 2.05;
      this.keyLight.position.set(28, 46, 26);
      this.hemiLight.color.setHex(0x6ba6db);
      this.hemiLight.groundColor.setHex(0x163822);
      this.hemiLight.intensity = 0.65;
      this.rimLight.color.setHex(0x99d1ff);
      this.rimLight.intensity = 0.95;
      this.renderer.toneMappingExposure = 1.14;
    }

    const showLights = weather !== 'DAY';
    for (const m of this.lampMats) {
      m.color.setHex(weather === 'DAY' ? 0xcbd5e1 : 0xfffef0);
    }
    for (const b of this.lampBeams) {
      b.visible = showLights;
    }
  }

  private applyPitchCondition(cond: PitchCondition) {
    if (this.lastPitch === cond) return;
    this.lastPitch = cond;
    if (cond === 'GREEN') this.pitchMat.color.setHex(0xcbe0b8);
    else if (cond === 'SPIN') this.pitchMat.color.setHex(0xe8cfa2);
    else if (cond === 'BOUNCY') this.pitchMat.color.setHex(0xe5dbc8);
    else this.pitchMat.color.setHex(0xf2e4c9);
  }

  // -------------------- Stadium Geometry --------------------

  private buildInnerCircle() {
    const segs = 72;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * INNER_CIRCLE_RADIUS, 0.024, Math.sin(a) * INNER_CIRCLE_RADIUS));
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = new THREE.LineDashedMaterial({
      color: 0xffffff,
      dashSize: 1.5,
      gapSize: 1.3,
      transparent: true,
      opacity: 0.72,
    });
    const ring = new THREE.Line(g, m);
    ring.computeLineDistances();
    this.scene.add(ring);
    this.disposables.push(g, m);
  }

  private buildBoundaryAndAds() {
    // Boundary rope cushion (beveled torus-like closed curve)
    const segs = 80;
    const ropePts: THREE.Vector3[] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      ropePts.push(new THREE.Vector3(Math.cos(a) * BOUNDARY_RX, 0.14, Math.sin(a) * BOUNDARY_RY));
    }
    const ropeCurve = new THREE.CatmullRomCurve3(ropePts, true);
    const ropeGeo = new THREE.TubeGeometry(ropeCurve, 96, 0.18, 6, true);
    const ropeMesh = new THREE.Mesh(ropeGeo, this.boundaryRopeMat);
    this.scene.add(ropeMesh);
    this.disposables.push(ropeGeo, this.boundaryRopeMat);

    // Glowing LED Perimeter Advertising Wall just outside rope
    const adTex = this.createAdRibbonTexture();
    const adRx = BOUNDARY_RX + 4.4;
    const adRy = BOUNDARY_RY + 4.4;
    const adGeo = new THREE.CylinderGeometry(1, 1, 1.55, 72, 1, true);
    const adMat = new THREE.MeshStandardMaterial({
      map: adTex,
      emissiveMap: adTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.1,
      side: THREE.BackSide,
    });
    const adWall = new THREE.Mesh(adGeo, adMat);
    adWall.scale.set(adRx, 1, adRy);
    adWall.position.y = 0.78;
    this.scene.add(adWall);
    this.disposables.push(adGeo, adMat);
  }

  private buildStadiumBowl() {
    const bowlMatLower = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82, metalness: 0.1, side: THREE.DoubleSide });
    const bowlMatUpper = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.15, side: THREE.DoubleSide });
    const fasciaMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.85,
      transparent: true,
      opacity: 0.78,
      side: THREE.BackSide,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.32, side: THREE.DoubleSide });
    const trussMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.7 });

    const sX = (BOUNDARY_RX + 6.5) / 60;
    const sZ = (BOUNDARY_RY + 6.5) / 60;

    // Lower curved seating deck
    const lowerGeo = new THREE.CylinderGeometry(74, 62, 11.5, 64, 1, true);
    const lowerBowl = new THREE.Mesh(lowerGeo, bowlMatLower);
    lowerBowl.scale.set(sX, 1, sZ);
    lowerBowl.position.y = 5.8;
    this.scene.add(lowerBowl);

    // Mid hospitality glass corporate boxes ring
    const glassGeo = new THREE.CylinderGeometry(75.2, 74.2, 3.2, 64, 1, true);
    const glassRing = new THREE.Mesh(glassGeo, glassMat);
    glassRing.scale.set(sX, 1, sZ);
    glassRing.position.y = 13.0;
    this.scene.add(glassRing);

    // Fascia band separating decks
    const fasciaGeo = new THREE.TorusGeometry(74.8, 0.45, 8, 64);
    const fascia = new THREE.Mesh(fasciaGeo, fasciaMat);
    fascia.rotation.x = Math.PI / 2;
    fascia.scale.set(sX, sZ, 1);
    fascia.position.y = 11.6;
    this.scene.add(fascia);

    // Upper curved grandstand deck
    const upperGeo = new THREE.CylinderGeometry(86, 75, 11.0, 64, 1, true);
    const upperBowl = new THREE.Mesh(upperGeo, bowlMatUpper);
    upperBowl.scale.set(sX, 1, sZ);
    upperBowl.position.y = 20.0;
    this.scene.add(upperBowl);

    // Sweeping cantilevered stadium roof ring
    const roofGeo = new THREE.RingGeometry(64, 88, 64);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.rotation.x = Math.PI / 2;
    roof.scale.set(sX, sZ, 1);
    roof.position.y = 26.2;
    this.scene.add(roof);

    // Outer stadium facade wall so camera views from high angles look architectural
    const outerWallGeo = new THREE.CylinderGeometry(88, 86, 26, 48, 1, true);
    const outerWallMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75, metalness: 0.2, side: THREE.FrontSide });
    const outerWall = new THREE.Mesh(outerWallGeo, outerWallMat);
    outerWall.scale.set(sX, 1, sZ);
    outerWall.position.y = 13.0;
    this.scene.add(outerWall);

    // Radial steel roof trusses (24 pillars)
    const trussGeo = new THREE.BoxGeometry(0.6, 0.9, 24);
    const pillarGeo = new THREE.CylinderGeometry(0.55, 0.75, 26, 8);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const truss = new THREE.Mesh(trussGeo, trussMat);
      truss.position.set(Math.cos(a) * 76 * sX, 25.8, Math.sin(a) * 76 * sZ);
      truss.rotation.y = -a + Math.PI / 2;
      this.scene.add(truss);

      const pillar = new THREE.Mesh(pillarGeo, trussMat);
      pillar.position.set(Math.cos(a) * 86.5 * sX, 13, Math.sin(a) * 86.5 * sZ);
      this.scene.add(pillar);
    }

    this.disposables.push(
      bowlMatLower,
      bowlMatUpper,
      fasciaMat,
      glassMat,
      roofMat,
      trussMat,
      lowerGeo,
      glassGeo,
      fasciaGeo,
      upperGeo,
      roofGeo,
      outerWallGeo,
      outerWallMat,
      trussGeo,
      pillarGeo
    );
  }

  private buildSightscreens() {
    const screenGeo = new THREE.BoxGeometry(11.5, 5.4, 0.35);
    const screenMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.55, metalness: 0.05 });
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.65 });
    const frameGeo = new THREE.BoxGeometry(12.0, 0.4, 0.55);

    const place = (z: number) => {
      const g = new THREE.Group();
      const s = new THREE.Mesh(screenGeo, screenMat);
      s.position.y = 3.0;
      const f = new THREE.Mesh(frameGeo, frameMat);
      f.position.y = 0.25;
      g.add(s, f);
      g.position.set(0, 0, z);
      this.scene.add(g);
    };
    place(-(BOUNDARY_RY + 2.8));
    place(BOUNDARY_RY + 2.8);
    this.disposables.push(screenGeo, screenMat, frameGeo, frameMat);
  }

  private buildFloodlightTowers() {
    const poleGeo = new THREE.CylinderGeometry(0.65, 1.35, 42, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.72 });
    const frameGeo = new THREE.BoxGeometry(10.5, 6.2, 1.1);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 });
    const lampGeo = new THREE.PlaneGeometry(9.4, 5.2);
    const beamGeo = new THREE.ConeGeometry(16, 48, 12, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const angles = [Math.PI * 0.22, Math.PI * 0.78, Math.PI * 1.22, Math.PI * 1.78];
    for (const a of angles) {
      const rx = (BOUNDARY_RX + 24) * Math.cos(a);
      const rz = (BOUNDARY_RY + 24) * Math.sin(a);
      const tower = new THREE.Group();
      tower.position.set(rx, 0, rz);
      tower.lookAt(0, 0, 0);

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 21;
      tower.add(pole);

      const head = new THREE.Group();
      head.position.set(0, 42.5, 0);
      head.rotation.x = 0.36;
      const frame = new THREE.Mesh(frameGeo, frameMat);
      head.add(frame);

      const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffef0 });
      this.lampMats.push(lampMat);
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.z = 0.6;
      head.add(lamp);

      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set(0, 0, 24);
      beam.rotation.x = -Math.PI / 2;
      head.add(beam);
      this.lampBeams.push(beam);

      tower.add(head);
      this.scene.add(tower);
      this.disposables.push(lampMat);
    }
    this.disposables.push(poleGeo, poleMat, frameGeo, frameMat, lampGeo, beamGeo, beamMat);
  }

  private buildJumbotron() {
    const housingGeo = new THREE.BoxGeometry(24.5, 9.6, 1.4);
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.65 });
    const screenGeo = new THREE.PlaneGeometry(23.2, 8.6);
    const screenMat = new THREE.MeshBasicMaterial({ map: this.jumbotronTex });

    const group = new THREE.Group();
    const housing = new THREE.Mesh(housingGeo, housingMat);
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.z = 0.72;
    group.add(housing, screen);
    group.position.set(0, 31.2, -(BOUNDARY_RY + 18));
    this.scene.add(group);
    this.disposables.push(housingGeo, housingMat, screenGeo, screenMat);
  }

  private updateJumbotron(engine: CricketEngine) {
    const key = `${engine.runs}/${engine.wickets}/${engine.legalBalls}/${engine.playerTeamId}/${engine.opponentTeamId}/${engine.lastCallout}`;
    if (key === this.lastJumbotronKey) return;
    this.lastJumbotronKey = key;

    const ctx = this.jumbotronCtx;
    const batTeam = engine.role === 'BAT' ? TEAMS[engine.playerTeamId] : TEAMS[engine.opponentTeamId];
    const bowlTeam = engine.role === 'BAT' ? TEAMS[engine.opponentTeamId] : TEAMS[engine.playerTeamId];

    ctx.fillStyle = '#071422';
    ctx.fillRect(0, 0, 512, 192);
    ctx.fillStyle = batTeam.primary;
    ctx.fillRect(0, 0, 512, 18);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 174, 512, 18);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${batTeam.shortName} vs ${bowlTeam.shortName}`, 28, 66);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 78px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${engine.runs}/${engine.wickets}`, 484, 118);

    const ov = `${Math.floor(engine.legalBalls / 6)}.${engine.legalBalls % 6}`;
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`OVERS ${ov}`, 28, 128);

    if (engine.lastCallout && (engine.phase === 'BALL_RESULT' || engine.phase === 'WICKET_ANIM')) {
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(engine.lastCallout, 28, 162);
    }

    this.jumbotronTex.needsUpdate = true;
  }

  private buildOuterParkland() {
    const count = 48;
    const crownGeo = new THREE.ConeGeometry(4.2, 11, 7);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x164e2b, roughness: 0.92, metalness: 0.0 });
    const trees = new THREE.InstancedMesh(crownGeo, crownMat, count);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.sin(i * 1.7) * 0.06;
      const dist = 112 + (i % 4) * 14 + Math.random() * 6;
      const s = 0.78 + (i % 5) * 0.14;
      _dummy.position.set(Math.cos(a) * dist * 1.08, 5.2 * s, Math.sin(a) * dist);
      _dummy.scale.set(s, s * (0.9 + (i % 3) * 0.15), s);
      _dummy.rotation.y = i * 1.1;
      _dummy.updateMatrix();
      trees.setMatrixAt(i, _dummy.matrix);
      _colorTmp.setHSL(0.36 + (i % 5) * 0.012, 0.45, 0.18 + (i % 4) * 0.03);
      trees.setColorAt(i, _colorTmp);
    }
    trees.instanceMatrix.needsUpdate = true;
    if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
    trees.computeBoundingSphere();
    this.scene.add(trees);
    this.disposables.push(crownGeo, crownMat);
  }

  private buildInstancedCrowd(): { mesh: THREE.InstancedMesh; baseY: Float32Array; phase: Float32Array } {
    const geo = new THREE.BoxGeometry(0.95, 1.45, 0.65);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.0 });
    const mesh = new THREE.InstancedMesh(geo, mat, this.crowdCount);
    const baseY = new Float32Array(this.crowdCount);
    const phase = new Float32Array(this.crowdCount);
    const sX = (BOUNDARY_RX + 6.5) / 60;
    const sZ = (BOUNDARY_RY + 6.5) / 60;

    const palette = [0xef4444, 0xf59e0b, 0x38bdf8, 0x22c55e, 0xe2e8f0, 0xa855f7, 0xfb923c, 0x06b6d4];
    for (let i = 0; i < this.crowdCount; i++) {
      const upper = i >= 700;
      const tierFrac = upper ? ((i - 700) % 5) / 4 : (i % 5) / 4;
      const angle = ((i * 2.39996) % (Math.PI * 2));
      const r = upper ? 76 + tierFrac * 8.2 : 63.2 + tierFrac * 9.5;
      const y = upper ? 15.8 + tierFrac * 7.8 : 2.1 + tierFrac * 7.6;
      const x = Math.cos(angle) * r * sX;
      const z = Math.sin(angle) * r * sZ;
      _dummy.position.set(x, y, z);
      _dummy.lookAt(0, y, 0);
      const scale = 0.88 + (i % 3) * 0.1;
      _dummy.scale.set(scale, scale, scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      this.crowdBaseMatrix.push(_dummy.matrix.clone());
      baseY[i] = y;
      phase[i] = angle * 2 + (i % 7) * 0.6;
      _colorTmp.setHex(palette[(i * 7 + Math.floor(angle * 3)) % palette.length]);
      mesh.setColorAt(i, _colorTmp);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.scene.add(mesh);
    this.disposables.push(geo, mat);
    return { mesh, baseY, phase };
  }

  // -------------------- Stumps --------------------

  private buildStumpSet(engineY: number): StumpRig {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xedd6a2, roughness: 0.45, metalness: 0.05 });
    const stumpGeo = new THREE.CylinderGeometry(0.032, 0.035, STUMP_HEIGHT, 10);
    const bailGeo = new THREE.CylinderGeometry(0.018, 0.018, STUMP_HALF_WIDTH * 0.92, 8);
    const stumps: THREE.Mesh[] = [];
    const bails: THREE.Mesh[] = [];
    const offsets = [-STUMP_HALF_WIDTH * 0.82, 0, STUMP_HALF_WIDTH * 0.82];
    for (const ox of offsets) {
      const s = new THREE.Mesh(stumpGeo, woodMat);
      s.position.set(ox, STUMP_HEIGHT * 0.5, 0);
      s.castShadow = !this.isSoftwareGl;
      group.add(s);
      stumps.push(s);
    }
    for (const ox of [-STUMP_HALF_WIDTH * 0.41, STUMP_HALF_WIDTH * 0.41]) {
      const b = new THREE.Mesh(bailGeo, woodMat);
      b.rotation.z = Math.PI / 2;
      b.position.set(ox, STUMP_HEIGHT + 0.025, 0);
      group.add(b);
      bails.push(b);
    }
    group.position.set(0, 0.02, -engineY);
    this.scene.add(group);
    this.disposables.push(woodMat, stumpGeo, bailGeo);
    return { group, stumps, bails };
  }

  private buildFlyingStumpPool() {
    const mat = new THREE.MeshStandardMaterial({ color: 0xf5deb3, roughness: 0.42 });
    const sGeo = new THREE.CylinderGeometry(0.032, 0.035, STUMP_HEIGHT, 8);
    const bGeo = new THREE.CylinderGeometry(0.018, 0.018, STUMP_HALF_WIDTH * 0.9, 6);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(sGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.flyingStumpMeshes.push(m);
    }
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(bGeo, mat);
      m.visible = false;
      this.scene.add(m);
      this.flyingBailMeshes.push(m);
    }
    this.disposables.push(mat, sGeo, bGeo);
  }

  // -------------------- Articulated Composite 3D Players --------------------

  private createPlayerRig(withPads: boolean, withBat: boolean): PlayerRig {
    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    const jerseyMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.65, metalness: 0.05 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.6, metalness: 0.08 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.25, metalness: 0.35 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xb97a56, roughness: 0.72, metalness: 0.02 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.48, metalness: 0.04 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xe6c792, roughness: 0.42, metalness: 0.04 });
    const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.26), jerseyMat);
    torso.position.y = 1.18;
    torso.castShadow = !this.isSoftwareGl;
    body.add(torso);

    // Chest sash / stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.11, 0.27), accentMat);
    stripe.position.y = 1.24;
    body.add(stripe);

    // Pelvis / Trousers waist
    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.24), jerseyMat);
    waist.position.y = 0.84;
    body.add(waist);

    // Head + Helmet/Visor or Cap
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), skinMat);
    head.position.y = 1.66;
    head.castShadow = !this.isSoftwareGl;
    body.add(head);

    const helmetMesh = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), helmetMat);
    helmetMesh.position.y = 1.68;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.12), helmetMat);
    visor.position.set(0, -0.02, -0.14);
    helmetMesh.add(visor);
    body.add(helmetMesh);

    const capMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.16, 0.1, 12), accentMat);
    capMesh.position.y = 1.73;
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.14), accentMat);
    capBrim.position.set(0, -0.03, -0.14);
    capMesh.add(capBrim);
    capMesh.visible = !withPads;
    helmetMesh.visible = withPads;
    body.add(capMesh);

    // Legs
    const makeLeg = (ox: number) => {
      const g = new THREE.Group();
      g.position.set(ox, 0.78, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.072, 0.72, 8), jerseyMat);
      leg.position.y = -0.36;
      leg.castShadow = !this.isSoftwareGl;
      g.add(leg);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.24), shoeMat);
      shoe.position.set(0, -0.73, -0.04);
      g.add(shoe);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.48, 0.11), padMat);
      pad.position.set(0, -0.42, -0.08);
      pad.visible = withPads;
      g.add(pad);
      return { g, pad };
    };
    const lLeg = makeLeg(-0.12);
    const rLeg = makeLeg(0.12);
    body.add(lLeg.g, rLeg.g);

    // Arms
    const makeArm = (ox: number) => {
      const g = new THREE.Group();
      g.position.set(ox, 1.42, 0);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, 0.3, 8), jerseyMat);
      sleeve.position.y = -0.14;
      g.add(sleeve);
      const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.28, 8), skinMat);
      fore.position.y = -0.38;
      g.add(fore);
      const glove = new THREE.Mesh(new THREE.SphereGeometry(0.062, 8, 8), withPads ? padMat : skinMat);
      glove.position.y = -0.53;
      g.add(glove);
      return g;
    };
    const armLeft = makeArm(-0.3);
    const armRight = makeArm(0.3);
    body.add(armLeft, armRight);

    // Willow Cricket Bat (attached to batter hand pivot)
    const batPivot = new THREE.Group();
    batPivot.position.set(0.16, 1.02, -0.2);
    const batGroup = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 8), gripMat);
    handle.position.y = -0.16;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.66, 0.055), woodMat);
    blade.position.y = -0.62;
    blade.castShadow = !this.isSoftwareGl;
    batGroup.add(handle, blade);
    batPivot.add(batGroup);
    batPivot.visible = withBat;
    body.add(batPivot);

    // Grounded contact shadow ellipse
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x030c07,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.028;
    root.add(shadow);

    this.scene.add(root);
    this.disposables.push(jerseyMat, accentMat, helmetMat, skinMat, padMat, shoeMat, woodMat, gripMat, shadowMat);

    return {
      root,
      body,
      jerseyMat,
      accentMat,
      helmetMat,
      skinMat,
      padLeft: lLeg.pad,
      padRight: rLeg.pad,
      legLeft: lLeg.g,
      legRight: rLeg.g,
      armLeft,
      armRight,
      batPivot,
      batGroup,
      helmetMesh,
      capMesh,
      shadow,
    };
  }

  private createUmpireRig(): PlayerRig {
    const rig = this.createPlayerRig(false, false);
    rig.jerseyMat.color.setHex(0xf8fafc);
    rig.accentMat.color.setHex(0x0f172a);
    rig.helmetMesh.visible = false;
    rig.capMesh.visible = true;
    const hatBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.025, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 })
    );
    hatBrim.position.y = 1.74;
    rig.body.add(hatBrim);
    return rig;
  }

  private applyTeamColors(rig: PlayerRig, primary: string, secondary: string, helmet: string, skin: string) {
    rig.jerseyMat.color.set(primary);
    rig.accentMat.color.set(secondary);
    rig.helmetMat.color.set(helmet);
    rig.skinMat.color.set(skin);
  }

  // -------------------- Render Frame --------------------

  public render(engine: CricketEngine, dt: number) {
    const wTeam = engine.isCareerMatch && engine.activeWorldPlayerTeamId ? getWorldTeamById(engine.activeWorldPlayerTeamId) : null;
    const oTeam = engine.isCareerMatch && engine.activeWorldOppTeamId ? getWorldTeamById(engine.activeWorldOppTeamId) : null;
    const pCol = wTeam
      ? { primary: wTeam.primary, secondary: wTeam.secondary, helmet: wTeam.helmet, skin: TEAMS[engine.playerTeamId].skin }
      : {
          primary: TEAMS[engine.playerTeamId].primary,
          secondary: TEAMS[engine.playerTeamId].secondary,
          helmet: TEAMS[engine.playerTeamId].helmet,
          skin: TEAMS[engine.playerTeamId].skin,
        };
    const oCol = oTeam
      ? { primary: oTeam.primary, secondary: oTeam.secondary, helmet: oTeam.helmet, skin: TEAMS[engine.opponentTeamId].skin }
      : {
          primary: TEAMS[engine.opponentTeamId].primary,
          secondary: TEAMS[engine.opponentTeamId].secondary,
          helmet: TEAMS[engine.opponentTeamId].helmet,
          skin: TEAMS[engine.opponentTeamId].skin,
        };

    const batCol = engine.role === 'BAT' ? pCol : oCol;
    const bowlCol = engine.role === 'BAT' ? oCol : pCol;

    // 1. Atmosphere & pitch wear
    this.applyWeather(engine.matchWeather);
    this.applyPitchCondition(engine.matchPitch);
    this.updateJumbotron(engine);

    // Subtle boundary rope flash on fours/sixes
    if (engine.boundaryRingFlash > 0.02) {
      this.boundaryRopeMat.emissive.setHex(0xf59e0b);
      this.boundaryRopeMat.emissiveIntensity = 0.2 + engine.boundaryRingFlash * 2.2;
    } else {
      this.boundaryRopeMat.emissive.setHex(0x0a2540);
      this.boundaryRopeMat.emissiveIntensity = 0.14;
    }

    // 2. Crowd wave animation driven by excitement
    const t = engine.worldTime;
    const amp = 0.05 + engine.crowdExcitement * 0.42;
    const stepIdx = this.isSoftwareGl ? 3 : 1; // keep software GL super crisp
    for (let i = 0; i < this.crowdCount; i += stepIdx) {
      const m = this.crowdBaseMatrix[i];
      const bob = Math.abs(Math.sin(t * (2.6 + engine.crowdExcitement * 4.5) + this.crowdPhase[i])) * amp;
      m.elements[13] = this.crowdBaseY[i] + bob;
      this.crowdMesh.setMatrixAt(i, m);
    }
    this.crowdMesh.instanceMatrix.needsUpdate = true;

    // 3. Stumps & flying wickets
    this.strikerStumps.group.visible = engine.strikerStumpsIntact;
    for (let i = 0; i < this.flyingStumpMeshes.length; i++) {
      this.flyingStumpMeshes[i].visible = false;
    }
    for (let i = 0; i < this.flyingBailMeshes.length; i++) {
      this.flyingBailMeshes[i].visible = false;
    }
    if (!engine.strikerStumpsIntact && engine.flyingStumps.length > 0) {
      let si = 0;
      let bi = 0;
      for (const fs of engine.flyingStumps) {
        const mesh = fs.isBail ? this.flyingBailMeshes[bi++] : this.flyingStumpMeshes[si++];
        if (!mesh) continue;
        mesh.visible = true;
        engToThree(fs.x, fs.y, fs.z, mesh.position);
        mesh.rotation.set(fs.angle * 0.85, fs.angle * 0.5, fs.angle);
      }
    }
    void this.bowlerStumps;

    // 4. Striker pose & bat swing biomechanics
    this.applyTeamColors(this.strikerRig, batCol.primary, batCol.secondary, batCol.helmet, batCol.skin);
    const striker = engine.getActiveStriker();
    const isLhb = striker?.hand === 'LHB';
    const handSign = isLhb ? -1 : 1;
    const swapT = engine.runnersSwapping ? engine.batterRunProgress : 0;
    const sEngY = THREE.MathUtils.lerp(STRIKER_CREASE_Y + engine.batterStrideY * 0.65, BOWLER_CREASE_Y, swapT);
    const sEngX = engine.batterShiftX;
    engToThree(sEngX, sEngY, 0, this.strikerRig.root.position);
    this.strikerRig.root.rotation.y = isLhb ? -0.35 : 0.35; // face bowler down -Z

    const aimYaw = -engine.aimAngle * 0.55;
    if (engine.swingActive) {
      const p = 1 - Math.max(0, engine.swingTimer / 0.36);
      const arc = Math.sin(p * Math.PI);
      this.strikerRig.batPivot.rotation.set(
        -0.55 + p * 2.15,
        aimYaw + handSign * (-0.5 + p * 0.9),
        handSign * (0.28 + arc * 0.6)
      );
      this.strikerRig.armRight.rotation.x = -0.7 - arc * 1.15;
      this.strikerRig.armLeft.rotation.x = -0.55 - arc * 0.95;
      this.strikerRig.body.rotation.x = 0.08 + arc * 0.14;
    } else {
      const lift = engine.batterBacklift;
      this.strikerRig.batPivot.rotation.set(-0.2 - lift * 0.65, handSign * 0.2, handSign * 0.22);
      this.strikerRig.armRight.rotation.x = -0.25 - lift * 0.55;
      this.strikerRig.armLeft.rotation.x = -0.2 - lift * 0.45;
      this.strikerRig.body.rotation.x = 0.06;
    }
    const runSwing = engine.runnersSwapping ? Math.sin(t * 16) * 0.65 : 0;
    this.strikerRig.legLeft.rotation.x = runSwing;
    this.strikerRig.legRight.rotation.x = -runSwing;

    // 5. Non-striker
    this.applyTeamColors(this.nonStrikerRig, batCol.primary, batCol.secondary, batCol.helmet, batCol.skin);
    const nsEngY = THREE.MathUtils.lerp(BOWLER_CREASE_Y - 0.3, STRIKER_CREASE_Y, swapT);
    engToThree(-0.85, nsEngY, 0, this.nonStrikerRig.root.position);
    this.nonStrikerRig.root.rotation.y = Math.PI;
    this.nonStrikerRig.legLeft.rotation.x = -runSwing;
    this.nonStrikerRig.legRight.rotation.x = runSwing;

    // 6. Bowler run-up, gather leap & wheel-mill arm
    this.applyTeamColors(this.bowlerRig, bowlCol.primary, bowlCol.secondary, bowlCol.helmet, bowlCol.skin);
    engToThree(engine.bowlerPos.x, engine.bowlerPos.y, 0, this.bowlerRig.root.position);
    this.bowlerRig.body.position.y = engine.bowlerLeapZ;
    this.bowlerRig.root.rotation.y = Math.PI; // face striker (+Z)
    const isRunning = engine.phase === 'RUN_UP' || (engine.bowlerFollowThrough > 0 && engine.bowlerFollowThrough < 0.95);
    const bCycle = isRunning ? Math.sin(engine.bowlerRunCycle) * 0.72 : 0;
    this.bowlerRig.legLeft.rotation.x = bCycle;
    this.bowlerRig.legRight.rotation.x = -bCycle;
    this.bowlerRig.armRight.rotation.x = isRunning ? -engine.bowlerArmAngle : -0.15;
    this.bowlerRig.armLeft.rotation.x = -bCycle * 0.6;
    this.bowlerRig.shadow.scale.setScalar(Math.max(0.55, 1 - engine.bowlerLeapZ * 0.35));

    // 7. Wicket Keeper (crouching behind striker stumps)
    this.applyTeamColors(this.wkRig, bowlCol.primary, bowlCol.secondary, bowlCol.helmet, bowlCol.skin);
    this.wkRig.helmetMesh.visible = true;
    this.wkRig.capMesh.visible = false;
    this.wkRig.padLeft.visible = true;
    this.wkRig.padRight.visible = true;
    engToThree(0, STRIKER_STUMPS_Y - 2.35, 0, this.wkRig.root.position);
    this.wkRig.root.rotation.y = 0; // face bowler (-Z)
    this.wkRig.body.position.y = -0.16;
    this.wkRig.body.rotation.x = 0.24;

    // 8. Umpire (signals SIX / FOUR / OUT / WIDE / NO BALL!)
    engToThree(0.45, BOWLER_STUMPS_Y + 2.5, 0, this.umpireRig.root.position);
    this.umpireRig.root.rotation.y = Math.PI;
    const sig = engine.umpireSignal.kind;
    if (sig === 'SIX') {
      this.umpireRig.armLeft.rotation.set(0, 0, -2.75);
      this.umpireRig.armRight.rotation.set(0, 0, 2.75);
    } else if (sig === 'FOUR') {
      this.umpireRig.armRight.rotation.set(0, 0, 1.55 + Math.sin(t * 14) * 0.35);
      this.umpireRig.armLeft.rotation.set(0, 0, 0);
    } else if (sig === 'OUT') {
      this.umpireRig.armRight.rotation.set(-0.2, 0, 2.85);
      this.umpireRig.armLeft.rotation.set(0, 0, 0);
    } else if (sig === 'WIDE') {
      this.umpireRig.armLeft.rotation.set(0, 0, -1.55);
      this.umpireRig.armRight.rotation.set(0, 0, 1.55);
    } else {
      this.umpireRig.armLeft.rotation.set(0, 0, 0);
      this.umpireRig.armRight.rotation.set(0, 0, 0);
    }

    // 9. Active 9 Outfielders
    for (let i = 0; i < this.fielderRigs.length; i++) {
      const f = engine.fielders[i];
      const rig = this.fielderRigs[i];
      if (!f) {
        rig.root.visible = false;
        continue;
      }
      rig.root.visible = true;
      this.applyTeamColors(rig, bowlCol.primary, bowlCol.secondary, bowlCol.helmet, bowlCol.skin);
      engToThree(f.x, f.y, 0, rig.root.position);
      const speed = Math.hypot(f.vx, f.vy);
      if (speed > 0.4) {
        rig.root.rotation.y = Math.atan2(f.vx, -f.vy) + Math.PI;
      } else {
        rig.root.rotation.y = Math.atan2(-f.x, f.y) + Math.PI;
      }
      if (f.diving) {
        rig.body.rotation.x = 1.25;
        rig.body.position.y = -0.35;
      } else if (f.sliding) {
        rig.body.rotation.x = -0.75;
        rig.body.position.y = -0.38;
      } else {
        rig.body.rotation.x = speed > 1.2 ? 0.16 : 0;
        rig.body.position.y = 0;
      }
      const fc = speed > 0.5 ? Math.sin(f.runCycle) * 0.65 : 0;
      rig.legLeft.rotation.x = fc;
      rig.legRight.rotation.x = -fc;
      rig.armRight.rotation.x = f.throwing ? -2.2 : -fc * 0.6;
      rig.armLeft.rotation.x = fc * 0.6;
    }

    // 10. Ball, shadow & dynamic trail ribbon
    this.ballMesh.visible = engine.ballVisible;
    this.ballShadow.visible = engine.ballVisible;
    if (engine.ballVisible) {
      engToThree(engine.ballPos.x, engine.ballPos.y, Math.max(0.09, engine.ballPos.z), this.ballMesh.position);
      this.ballMesh.rotation.set(engine.ballSpinAngle * 1.4, engine.ballSpinAngle * 0.6, engine.ballSpinAngle * 0.4);
      this.ballShadow.position.set(engine.ballPos.x, 0.032, -engine.ballPos.y);
      const shScale = Math.max(0.45, 1.15 - engine.ballPos.z * 0.08);
      this.ballShadow.scale.setScalar(shScale);
    }

    // Update trail line buffer in place
    const trail = engine.ballTrail;
    const tCount = Math.min(this.maxTrailPts, trail.length);
    for (let i = 0; i < tCount; i++) {
      const pt = trail[trail.length - tCount + i];
      this.trailPositions[i * 3] = pt.x;
      this.trailPositions[i * 3 + 1] = Math.max(0.05, pt.z);
      this.trailPositions[i * 3 + 2] = -pt.y;
    }
    this.trailGeo.setDrawRange(0, tCount);
    this.trailGeo.attributes.position.needsUpdate = true;
    this.trailMat.color.set(engine.activeDelivery?.color || '#fef08a');
    this.trailLine.visible = tCount >= 2;

    // 11. Crystal-Clear 3D Swing / Cut / Length Trajectory Arc & Bounce Ring
    const showDeliveryRead =
      engine.role === 'BAT' &&
      Boolean(engine.activeDelivery) &&
      (engine.phase === 'PRE_DELIVERY' || engine.phase === 'RUN_UP' || engine.phase === 'BALL_IN_FLIGHT');

    if (showDeliveryRead && engine.activeDelivery) {
      const d = engine.activeDelivery;
      const col = new THREE.Color(d.color || '#38bdf8');
      this.lengthBandMesh.visible = true;
      this.lengthBandMesh.position.set(0, 0.032, -d.targetY);
      this.lengthBandMat.color.copy(col);

      this.bounceRingGroup.visible = true;
      this.bounceRingGroup.position.set(d.targetX, 0.038, -d.targetY);
      const pulse = 1 + Math.sin(t * 9) * 0.16;
      this.bounceRingGroup.scale.setScalar(pulse);
      this.bounceOuterMat.color.copy(col);

      // Curved 3D Bezier arc showing swing in the air!
      const startX = 0.55;
      const startZ = -BOWLER_CREASE_Y;
      const startY = d.releaseZ;
      const endX = d.targetX;
      const endZ = -d.targetY;
      const endY = 0.08;
      // Control point shifts sideways proportional to swingAccel so swing/inswing reads instantly!
      const midX = (startX + endX) * 0.5 - d.swingAccel * 0.24;
      const midZ = (startZ + endZ) * 0.5;
      const midY = Math.max(startY * 0.72, 1.35);

      const segs = 32;
      for (let i = 0; i < segs; i++) {
        const u = i / (segs - 1);
        const inv = 1 - u;
        const bx = inv * inv * startX + 2 * inv * u * midX + u * u * endX;
        const by = inv * inv * startY + 2 * inv * u * midY + u * u * endY;
        const bz = inv * inv * startZ + 2 * inv * u * midZ + u * u * endZ;
        this.arcPositions[i * 3] = bx;
        this.arcPositions[i * 3 + 1] = by;
        this.arcPositions[i * 3 + 2] = bz;
      }
      this.arcGeo.attributes.position.needsUpdate = true;
      this.arcLine.computeLineDistances();
      this.arcMat.color.copy(col);
      this.arcLine.visible = true;

      // Post-bounce Cut / Spin turn arrow
      const cutShift = d.spinTurn * 0.55;
      const arrEndX = endX + cutShift;
      const arrEndZ = endZ + 3.2;
      const wingX = cutShift === 0 ? 0.18 : Math.sign(cutShift) * 0.22;
      this.cutArrowPositions[0] = endX;
      this.cutArrowPositions[1] = 0.08;
      this.cutArrowPositions[2] = endZ;
      this.cutArrowPositions[3] = arrEndX;
      this.cutArrowPositions[4] = 0.22;
      this.cutArrowPositions[5] = arrEndZ;
      this.cutArrowPositions[6] = arrEndX - wingX;
      this.cutArrowPositions[7] = 0.18;
      this.cutArrowPositions[8] = arrEndZ - 0.55;
      this.cutArrowPositions[9] = arrEndX + wingX * 0.85;
      this.cutArrowPositions[10] = 0.18;
      this.cutArrowPositions[11] = arrEndZ - 0.45;
      this.cutArrowGeo.attributes.position.needsUpdate = true;
      this.cutArrowMat.color.copy(col);
      this.cutArrowLine.visible = Math.abs(d.spinTurn) > 0.25 || d.kind.includes('CUTTER') || d.kind.includes('SPIN');
    } else {
      this.lengthBandMesh.visible = false;
      this.bounceRingGroup.visible = false;
      this.arcLine.visible = false;
      this.cutArrowLine.visible = false;
    }

    // 12. 3D Bowling Aim Bullseye Target (when bowling)
    const showBowlTarget =
      engine.role === 'BOWL' && (engine.phase === 'BOWL_AIM' || engine.phase === 'BOWL_RELEASE');
    this.bowlTargetGroup.visible = showBowlTarget;
    if (showBowlTarget) {
      this.bowlTargetGroup.position.set(engine.bowlAimX, 0.04, -engine.bowlAimY);
      const bp = 1 + Math.sin(t * 7) * 0.12;
      this.bowlTargetGroup.scale.setScalar(bp);
    }

    // 13. 3D Instanced Particles
    let pCount = 0;
    for (let i = 0; i < engine.particles.length && pCount < this.maxParticles; i++) {
      const p = engine.particles[i];
      if (!p.active) continue;
      const ratio = Math.max(0.05, p.life / p.maxLife);
      _dummy.position.set(p.x, Math.max(0.05, p.z), -p.y);
      _dummy.scale.setScalar(p.size * 6.5 * ratio);
      _dummy.rotation.set(t * 4 + i, t * 3, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(pCount, _dummy.matrix);
      _colorTmp.set(p.color);
      this.particleMesh.setColorAt(pCount, _colorTmp);
      pCount++;
    }
    this.particleMesh.count = pCount;
    if (pCount > 0) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    // 14. Smooth Multi-Mode Broadcast Camera
    this.updateCamera(engine, dt);

    // Render frame
    this.renderer.render(this.scene, this.camera);
  }

  private getPresetCamera(mode: CameraViewMode, posOut: THREE.Vector3, lookOut: THREE.Vector3): number {
    switch (mode) {
      case 'TELECAST':
        posOut.set(0, 8.9, 24.4);
        lookOut.set(0, 0.45, -2.5);
        return 46;
      case 'TV':
        posOut.set(17.8, 5.8, 5.4);
        lookOut.set(0, 0.72, 0.8);
        return 44;
      case 'BOWLER':
        posOut.set(0.95, 3.25, -15.6);
        lookOut.set(0, 0.82, 9.2);
        return 50;
      case 'BATTER':
      default:
        posOut.set(0, 4.05, 16.5);
        lookOut.set(0, 0.88, -5.8);
        return 49;
    }
  }

  private updateCamera(engine: CricketEngine, dt: number) {
    let desiredFov = 50;
    if (engine.screen === 'TITLE') {
      // Sweeping grand stadium cinematic orbit showcasing the full 3D bowl!
      const orbitA = engine.worldTime * 0.14;
      _targetPos.set(Math.sin(orbitA) * 34, 15.5 + Math.sin(orbitA * 0.7) * 2.2, Math.cos(orbitA) * 38);
      _targetLook.set(0, 1.5, 0);
      desiredFov = 52;
    } else if (engine.phase === 'BALL_HIT' && engine.swingPower !== 'DEFEND') {
      // Smooth dynamic elevated outfield tracking camera following soaring ball!
      const bx = engine.ballPos.x;
      const bz = -engine.ballPos.y;
      const by = Math.max(0, engine.ballPos.z);
      _targetPos.set(bx * 0.34, 9.5 + Math.min(8, by * 0.42), 20.5 + bz * 0.25);
      _targetLook.set(bx * 0.72, Math.max(0.8, by * 0.45), bz * 0.72);
      desiredFov = 52;
    } else if (engine.role === 'BOWL' && (engine.phase === 'BOWL_AIM' || engine.phase === 'BOWL_RELEASE')) {
      desiredFov = this.getPresetCamera('BOWLER', _targetPos, _targetLook);
    } else {
      desiredFov = this.getPresetCamera(engine.cameraMode, _targetPos, _targetLook);
    }

    // Subtle screen-shake impulse on FOUR/SIX/WICKET
    if (engine.shakeTime > 0 && engine.shakeIntensity > 0) {
      const s = engine.shakeIntensity * 0.04;
      _targetPos.x += (Math.random() - 0.5) * s;
      _targetPos.y += (Math.random() - 0.5) * s * 0.7;
    }

    if (!this.camInitialized) {
      this.camCurrentPos.copy(_targetPos);
      this.camCurrentLook.copy(_targetLook);
      this.currentFov = desiredFov;
      this.camInitialized = true;
    } else {
      const lambda = engine.screen === 'TITLE' ? 2.5 : engine.phase === 'BALL_HIT' ? 4.2 : 6.0;
      this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, _targetPos.x, lambda, dt);
      this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, _targetPos.y, lambda, dt);
      this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, _targetPos.z, lambda, dt);
      this.camCurrentLook.x = THREE.MathUtils.damp(this.camCurrentLook.x, _targetLook.x, lambda, dt);
      this.camCurrentLook.y = THREE.MathUtils.damp(this.camCurrentLook.y, _targetLook.y, lambda, dt);
      this.camCurrentLook.z = THREE.MathUtils.damp(this.camCurrentLook.z, _targetLook.z, lambda, dt);
      this.currentFov = THREE.MathUtils.damp(this.currentFov, desiredFov, 5, dt);
    }

    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(_vA.copy(this.camCurrentLook));
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
    void _vB;
  }

  public dispose() {
    for (const t of this.textures) t.dispose();
    if (this.skyCanvasTex) this.skyCanvasTex.dispose();
    this.envTexture.dispose();
    this.pmrem.dispose();
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
