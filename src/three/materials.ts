import * as THREE from 'three';
import type { ShadingMode, WardrobeConfig } from '../types/studio';

function createToonGradientTexture(): THREE.DataTexture {
  // 4-step flat-vector cel shading ramp: soft shadow, midtone, bright flat fill, subtle rim
  const data = new Uint8Array([152, 206, 242, 255]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createCheekBlushTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  grad.addColorStop(0, 'rgba(225, 75, 65, 0.42)');
  grad.addColorStop(0.65, 'rgba(225, 75, 65, 0.16)');
  grad.addColorStop(1, 'rgba(225, 75, 65, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFabricWeaveRoughnessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d4d4d4';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#c0c0c0';
  for (let y = 0; y < 128; y += 4) {
    ctx.fillRect(0, y, 128, 1);
  }
  for (let x = 0; x < 128; x += 4) {
    ctx.fillRect(x, 0, 1, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}

export interface MaterialSlot {
  toon: THREE.MeshToonMaterial;
  clay: THREE.MeshStandardMaterial;
  meshes: THREE.Mesh[];
}

export class CharacterMaterialLibrary {
  public readonly gradientMap: THREE.DataTexture;
  public readonly cheekTexture: THREE.CanvasTexture;
  public readonly weaveTexture: THREE.CanvasTexture;
  public readonly shirtTexture: THREE.CanvasTexture;
  public readonly pantsTexture: THREE.CanvasTexture;
  public readonly gamchaTexture: THREE.CanvasTexture;
  private readonly shirtCanvas: HTMLCanvasElement;
  private readonly shirtCtx: CanvasRenderingContext2D;
  private readonly pantsCanvas: HTMLCanvasElement;
  private readonly pantsCtx: CanvasRenderingContext2D;

  public readonly skin: MaterialSlot;
  public readonly skinShadow: MaterialSlot;
  public readonly swimShorts: MaterialSlot;
  public readonly hair: MaterialSlot;
  public readonly shirt: MaterialSlot;
  public readonly topPrimary: MaterialSlot;
  public readonly topAccent: MaterialSlot;
  public readonly pants: MaterialSlot;
  public readonly belt: MaterialSlot;
  public readonly shoeAccent: MaterialSlot;
  public readonly shoeSole: MaterialSlot;
  public readonly darkFeature: MaterialSlot;
  public readonly whiteFeature: MaterialSlot;
  public readonly tongue: MaterialSlot;
  public readonly hardHatYellow: MaterialSlot;
  public readonly hardHatWhite: MaterialSlot;
  public readonly capAccent: MaterialSlot;
  public readonly hairTie: MaterialSlot;
  public readonly gamcha: MaterialSlot;
  public readonly metalTrim: THREE.MeshStandardMaterial;
  public readonly lensMaterial: THREE.MeshPhysicalMaterial;
  public readonly frameMaterial: THREE.MeshStandardMaterial;
  public readonly outlineMaterial: THREE.MeshBasicMaterial;
  public readonly skinnedOutlineMaterial: THREE.MeshBasicMaterial;
  public readonly cheekMaterial: THREE.MeshBasicMaterial;

  private readonly allSlots: MaterialSlot[] = [];
  private currentMode: ShadingMode = 'toon';

  constructor(initial: WardrobeConfig, maxAnisotropy: number) {
    this.gradientMap = createToonGradientTexture();
    this.cheekTexture = createCheekBlushTexture();
    this.cheekTexture.anisotropy = maxAnisotropy;
    this.weaveTexture = createFabricWeaveRoughnessTexture();
    this.weaveTexture.anisotropy = maxAnisotropy;

    this.shirtCanvas = document.createElement('canvas');
    this.shirtCanvas.width = 1024;
    this.shirtCanvas.height = 1024;
    this.shirtCtx = this.shirtCanvas.getContext('2d')!;
    this.shirtTexture = new THREE.CanvasTexture(this.shirtCanvas);
    this.shirtTexture.colorSpace = THREE.SRGBColorSpace;
    this.shirtTexture.anisotropy = maxAnisotropy;
    this.shirtTexture.wrapS = THREE.RepeatWrapping;
    this.shirtTexture.wrapT = THREE.ClampToEdgeWrapping;

    this.pantsCanvas = document.createElement('canvas');
    this.pantsCanvas.width = 512;
    this.pantsCanvas.height = 512;
    this.pantsCtx = this.pantsCanvas.getContext('2d')!;
    this.pantsTexture = new THREE.CanvasTexture(this.pantsCanvas);
    this.pantsTexture.colorSpace = THREE.SRGBColorSpace;
    this.pantsTexture.anisotropy = maxAnisotropy;
    this.pantsTexture.wrapS = THREE.RepeatWrapping;
    this.pantsTexture.wrapT = THREE.ClampToEdgeWrapping;

    this.gamchaTexture = this.createGamchaTexture(maxAnisotropy);

    this.skin = this.makeSlot(initial.skinColor, 0.72, 0.0, false);
    this.skinShadow = this.makeSlot(this.shadeHex(initial.skinColor, -0.14), 0.76, 0.0, false);
    this.swimShorts = this.makeSlot('#24476E', 0.82, 0.0, true);
    this.hair = this.makeSlot(initial.hairColor, 0.85, 0.02, false);
    this.shirt = this.makeTexturedSlot(this.shirtTexture, 0.86, 0.0);
    this.topPrimary = this.makeSlot(initial.topColor, 0.86, 0.0, true);
    this.topAccent = this.makeSlot(initial.topAccentColor, 0.84, 0.0, true);
    this.pants = this.makeTexturedSlot(this.pantsTexture, 0.9, 0.0);
    this.belt = this.makeSlot(initial.beltColor, 0.45, 0.12, false);
    this.shoeAccent = this.makeSlot(initial.shoeColor, 0.58, 0.04, false);
    this.shoeSole = this.makeSlot('#F6F5F0', 0.62, 0.0, false);
    this.darkFeature = this.makeSlot('#1A2130', 0.45, 0.05, false);
    this.whiteFeature = this.makeSlot('#FFFFFF', 0.35, 0.0, false);
    this.tongue = this.makeSlot('#E25B5B', 0.5, 0.0, false);
    this.hardHatYellow = this.makeSlot('#FACC15', 0.28, 0.06, false);
    this.hardHatWhite = this.makeSlot('#F8FAFC', 0.26, 0.06, false);
    this.capAccent = this.makeSlot('#2563EB', 0.8, 0.0, true);
    this.hairTie = this.makeSlot('#F43F5E', 0.55, 0.0, false);
    this.gamcha = this.makeTexturedSlot(this.gamchaTexture, 0.88, 0.0);

    this.metalTrim = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#D4AF37'),
      roughness: 0.24,
      metalness: 0.86,
    });

    this.frameMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1E2430'),
      roughness: 0.28,
      metalness: 0.35,
    });

    this.lensMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E8F4F8'),
      roughness: 0.08,
      metalness: 0.0,
      transparent: true,
      opacity: 0.28,
      clearcoat: 1.0,
    });

    this.outlineMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#151C2C'),
      side: THREE.BackSide,
    });

    this.skinnedOutlineMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#151C2C'),
      side: THREE.BackSide,
    });
    this.skinnedOutlineMaterial.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed += normalize( normal ) * 0.0055;`
      );
    };

    this.cheekMaterial = new THREE.MeshBasicMaterial({
      map: this.cheekTexture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.applyWardrobe(initial);
  }

  private createGamchaTexture(maxAniso: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    // Classic Bangladeshi red-and-cream checkered cotton gamcha
    ctx.fillStyle = '#C83E37';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = '#F7EFE0';
    for (let i = 0; i < 256; i += 32) {
      ctx.fillRect(i, 0, 12, 256);
      ctx.fillRect(0, i, 256, 12);
    }
    ctx.fillStyle = '#2B5D4A';
    for (let i = 16; i < 256; i += 64) {
      ctx.fillRect(i, 0, 4, 256);
      ctx.fillRect(0, i, 256, 4);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 4);
    tex.anisotropy = Math.max(1, maxAniso);
    tex.needsUpdate = true;
    return tex;
  }

  private shadeHex(hex: string, amount: number): string {
    const c = new THREE.Color(hex);
    c.offsetHSL(0, 0.04, amount);
    return `#${c.getHexString()}`;
  }

  private makeSlot(
    hex: string,
    roughness: number,
    metalness: number,
    useWeave: boolean
  ): MaterialSlot {
    const color = new THREE.Color(hex);
    const toon = new THREE.MeshToonMaterial({
      color,
      gradientMap: this.gradientMap,
    });
    const clay = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      roughnessMap: useWeave ? this.weaveTexture : null,
    });
    const slot: MaterialSlot = { toon, clay, meshes: [] };
    this.allSlots.push(slot);
    return slot;
  }

  private makeTexturedSlot(
    map: THREE.Texture,
    roughness: number,
    metalness: number
  ): MaterialSlot {
    const toon = new THREE.MeshToonMaterial({
      color: new THREE.Color('#FFFFFF'),
      map,
      gradientMap: this.gradientMap,
    });
    const clay = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#FFFFFF'),
      map,
      roughness,
      metalness,
      roughnessMap: this.weaveTexture,
    });
    const slot: MaterialSlot = { toon, clay, meshes: [] };
    this.allSlots.push(slot);
    return slot;
  }

  public bind(mesh: THREE.Mesh, slot: MaterialSlot): THREE.Mesh {
    if (!slot.meshes.includes(mesh)) {
      slot.meshes.push(mesh);
    }
    mesh.material = this.currentMode === 'toon' ? slot.toon : slot.clay;
    return mesh;
  }

  public reassignMeshSlot(mesh: THREE.Mesh, oldSlot: MaterialSlot, newSlot: MaterialSlot): void {
    const idx = oldSlot.meshes.indexOf(mesh);
    if (idx !== -1) oldSlot.meshes.splice(idx, 1);
    this.bind(mesh, newSlot);
  }

  private paintShirtTexture(cfg: WardrobeConfig): void {
    const ctx = this.shirtCtx;
    const W = 1024;
    const H = 1024;
    const cx = W / 2;

    // Full canvas maps cleanly to the removable shirt (y = 0.915..1.35)
    ctx.fillStyle = cfg.topColor;
    ctx.fillRect(0, 0, W, H);

    if (cfg.outfitStyle === 'colorblock-hoodie') {
      ctx.fillStyle = cfg.topAccentColor;
      ctx.fillRect(0, 0, W, 310);

      // Ribbed waist hem
      ctx.fillStyle = cfg.topAccentColor;
      ctx.fillRect(0, H - 70, W, 70);

      // Clean kangaroo pocket
      ctx.fillStyle = cfg.topAccentColor;
      ctx.beginPath();
      ctx.roundRect(cx - 115, H - 290, 230, 175, 24);
      ctx.fill();
      ctx.strokeStyle = 'rgba(21, 28, 44, 0.22)';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Hoodie drawstrings
      ctx.strokeStyle = cfg.topAccentColor;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 42, 85);
        ctx.lineTo(cx + s * 48, 375);
        ctx.stroke();

        ctx.fillStyle = '#D4AF37';
        ctx.fillRect(cx + s * 48 - 7, 370, 14, 34);
      }
    } else if (cfg.outfitStyle === 'varsity-jacket') {
      ctx.fillStyle = cfg.topAccentColor;
      ctx.fillRect(0, H - 72, W, 72);
      ctx.fillStyle = cfg.topColor;
      ctx.fillRect(0, H - 44, W, 14);

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(cx - 64, 0);
      ctx.lineTo(cx + 64, 0);
      ctx.lineTo(cx + 22, 185);
      ctx.lineTo(cx - 22, 185);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = cfg.topAccentColor;
      ctx.fillRect(cx - 22, 175, 44, H - 247);

      ctx.fillStyle = '#FFFFFF';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(cx, 240 + i * 165, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(21, 28, 44, 0.25)';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    } else if (cfg.outfitStyle === 'overshirt-tee') {
      ctx.fillStyle = cfg.topAccentColor;
      ctx.fillRect(cx - 92, 0, 184, H);

      ctx.strokeStyle = 'rgba(21, 28, 44, 0.18)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, 16, 62, 0.15, Math.PI - 0.15);
      ctx.stroke();

      for (const s of [-1, 1]) {
        ctx.fillStyle = this.shadeHex(cfg.topColor, -0.05);
        ctx.beginPath();
        ctx.moveTo(cx + s * 92, 0);
        ctx.lineTo(cx + s * 150, 105);
        ctx.lineTo(cx + s * 92, 195);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.roundRect(cx + s * 160 - 52, 300, 104, 140, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(21, 28, 44, 0.2)';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    } else if (cfg.outfitStyle === 'studio-crewneck') {
      ctx.fillStyle = cfg.topAccentColor;
      ctx.fillRect(0, H - 70, W, 70);
      ctx.fillRect(0, 0, W, 82);

      ctx.beginPath();
      ctx.roundRect(cx + 88, 300, 96, 132, 14);
      ctx.fill();
    } else if (cfg.outfitStyle === 'engineer-jacket') {
      // Crisp collar + open white inner tee triangle
      ctx.fillStyle = cfg.topAccentColor;
      ctx.beginPath();
      ctx.moveTo(cx - 88, 0);
      ctx.lineTo(cx + 88, 0);
      ctx.lineTo(cx + 38, 225);
      ctx.lineTo(cx - 38, 225);
      ctx.closePath();
      ctx.fill();

      // Center jacket zip placket
      ctx.fillStyle = this.shadeHex(cfg.topColor, -0.1);
      ctx.fillRect(cx - 12, 215, 24, H - 215);

      // Lanyard & ID badge on wearer's right chest
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx - 82, 0);
      ctx.lineTo(cx - 110, 320);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(cx - 148, 315, 76, 108, 10);
      ctx.fill();
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#0D9488';
      ctx.fillRect(cx - 134, 336, 48, 30);
      ctx.fillStyle = '#64748B';
      ctx.fillRect(cx - 134, 380, 48, 8);
      ctx.fillRect(cx - 134, 398, 34, 8);

      // Pocket + scale pen details on wearer's left chest
      ctx.fillStyle = this.shadeHex(cfg.topColor, -0.06);
      ctx.beginPath();
      ctx.roundRect(cx + 76, 280, 108, 130, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(21, 28, 44, 0.25)';
      ctx.lineWidth = 5;
      ctx.stroke();
      // Pen & ruler clips
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(cx + 100, 220, 12, 66);
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(cx + 124, 210, 14, 76);

      // Lower jacket hem
      ctx.fillStyle = this.shadeHex(cfg.topColor, -0.08);
      ctx.fillRect(0, H - 56, W, 56);
    } else if (cfg.outfitStyle === 'construction-vest') {
      // Under-tee sleeves/shoulder top band in topAccentColor (charcoal/dark work tee)
      ctx.fillStyle = cfg.topAccentColor;
      ctx.fillRect(0, 0, W, 95);
      // Center V-neck under-tee opening
      ctx.beginPath();
      ctx.moveTo(cx - 95, 0);
      ctx.lineTo(cx + 95, 0);
      ctx.lineTo(cx + 42, 235);
      ctx.lineTo(cx - 42, 235);
      ctx.closePath();
      ctx.fill();

      // Side under-arm dark tee panels so vest looks like a distinct sleeveless vest
      ctx.fillRect(0, 0, 195, H);
      ctx.fillRect(W - 195, 0, 195, H);

      // Neon-lime + silver reflective safety strips across chest & torso
      for (const bandY of [470, 740]) {
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(195, bandY - 22, W - 390, 68);
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(195, bandY - 8, W - 390, 40);
      }

      // Vertical shoulder reflective strips
      for (const sx of [cx - 175, cx + 125]) {
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(sx, 75, 50, 395);
        ctx.fillStyle = '#F1F5F9';
        ctx.fillRect(sx + 10, 75, 30, 395);
      }

      // Front heavy-duty zipper
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cx - 10, 230, 20, H - 230);

      // Utility lower pockets
      for (const px of [cx - 180, cx + 65]) {
        ctx.fillStyle = this.shadeHex(cfg.topColor, -0.07);
        ctx.beginPath();
        ctx.roundRect(px, 600, 115, 110, 10);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    } else if (cfg.outfitStyle === 'woman-blazer') {
      // Crisp scoop-neck cream blouse underneath blazer
      ctx.fillStyle = cfg.topAccentColor;
      ctx.beginPath();
      ctx.moveTo(cx - 110, 0);
      ctx.lineTo(cx + 110, 0);
      ctx.lineTo(cx + 68, 420);
      ctx.lineTo(cx - 68, 420);
      ctx.closePath();
      ctx.fill();

      // Tailored blazer lapels
      for (const s of [-1, 1]) {
        ctx.fillStyle = this.shadeHex(cfg.topColor, 0.06);
        ctx.beginPath();
        ctx.moveTo(cx + s * 110, 0);
        ctx.lineTo(cx + s * 165, 165);
        ctx.lineTo(cx + s * 64, 410);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(21, 28, 44, 0.16)';
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // Clean blazer center line + 2 gold buttons
      ctx.strokeStyle = 'rgba(21, 28, 44, 0.22)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, 415);
      ctx.lineTo(cx, H);
      ctx.stroke();

      ctx.fillStyle = '#D4AF37';
      for (const by of [530, 690]) {
        ctx.beginPath();
        ctx.arc(cx + 22, by, 14, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.outfitStyle === 'girl-overalls') {
      // Overall denim bib + shoulder straps in topAccentColor over bright topColor shirt
      ctx.fillStyle = cfg.topAccentColor;
      // Front bib
      ctx.beginPath();
      ctx.roundRect(cx - 155, 290, 310, H - 290, 18);
      ctx.fill();
      // Left & right overall straps
      ctx.fillRect(cx - 155, 0, 56, 320);
      ctx.fillRect(cx + 99, 0, 56, 320);

      // Cute chest pocket on bib
      ctx.fillStyle = this.shadeHex(cfg.topAccentColor, 0.06);
      ctx.beginPath();
      ctx.roundRect(cx - 72, 370, 144, 130, 16);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 5;
      ctx.stroke();

      // Brass overall strap buttons
      ctx.fillStyle = '#FBBF24';
      for (const bx of [cx - 127, cx + 127]) {
        ctx.beginPath();
        ctx.arc(bx, 318, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (cfg.outfitStyle === 'elder-cardigan') {
      // Crisp collared under-shirt + subtle vest/cardigan V-opening
      ctx.fillStyle = cfg.topAccentColor;
      ctx.beginPath();
      ctx.moveTo(cx - 96, 0);
      ctx.lineTo(cx + 96, 0);
      ctx.lineTo(cx + 46, 330);
      ctx.lineTo(cx, 415);
      ctx.lineTo(cx - 46, 330);
      ctx.closePath();
      ctx.fill();

      // Knit cardigan ribbed border & buttons
      ctx.fillStyle = this.shadeHex(cfg.topColor, -0.07);
      ctx.fillRect(cx - 20, 405, 40, H - 405);
      ctx.fillRect(0, H - 64, W, 64);

      ctx.fillStyle = '#4A3222';
      for (const by of [470, 600, 730, 860]) {
        ctx.beginPath();
        ctx.arc(cx, by, 13, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cozy patch pockets
      for (const px of [cx - 200, cx + 82]) {
        ctx.fillStyle = this.shadeHex(cfg.topColor, -0.04);
        ctx.beginPath();
        ctx.roundRect(px, 660, 118, 135, 16);
        ctx.fill();
        ctx.strokeStyle = 'rgba(21, 28, 44, 0.16)';
        ctx.lineWidth = 4;
        ctx.stroke();
      }
    } else if (cfg.outfitStyle === 'village-panjabi') {
      // Classic Bangladeshi cotton Panjabi / Kurta with embroidered mandarin collar & placket
      ctx.fillStyle = cfg.topAccentColor;
      ctx.fillRect(0, 0, W, 62);
      ctx.fillStyle = this.shadeHex(cfg.topAccentColor, 0.12);
      ctx.fillRect(cx - 26, 0, 52, 420);

      // Subtle traditional trim lines beside placket
      ctx.strokeStyle = cfg.topAccentColor;
      ctx.lineWidth = 6;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 36, 40);
        ctx.lineTo(cx + s * 36, 430);
        ctx.stroke();
      }
      // Small wooden kurta buttons
      ctx.fillStyle = '#5C3A21';
      for (const by of [145, 225, 305, 385]) {
        ctx.beginPath();
        ctx.arc(cx, by, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      // Clean bottom woven hem stripe
      ctx.fillStyle = cfg.topAccentColor;
      ctx.fillRect(0, H - 46, W, 18);
      // Soft cotton pocket detail on wearer's left chest
      ctx.strokeStyle = 'rgba(30, 111, 107, 0.32)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(cx + 88, 305, 104, 126, 12);
      ctx.stroke();
    }

    this.shirtTexture.needsUpdate = true;
  }

  private paintPantsTexture(cfg: WardrobeConfig): void {
    const ctx = this.pantsCtx;
    const W = 512;
    const H = 512;
    const cx = W / 2;

    // Upper portion (y 0..256) maps to pelvis/hips; lower portion (y 256..512) maps to trouser legs
    ctx.fillStyle = cfg.pantsColor;
    ctx.fillRect(0, 0, W, H);

    if (cfg.outfitStyle === 'village-panjabi') {
      // Authentic Bangladeshi checkered lungi weave (balanced across full wrap skirt v = 0..1)
      ctx.fillStyle = this.shadeHex(cfg.pantsColor, 0.14);
      for (let x = 0; x < W; x += 64) {
        ctx.fillRect(x, 0, 22, H);
      }
      ctx.fillStyle = this.shadeHex(cfg.pantsColor, -0.1);
      for (let y = 0; y < H; y += 64) {
        ctx.fillRect(0, y, W, 18);
      }
      // Fine cream woven cross-stripes
      ctx.fillStyle = 'rgba(247, 239, 224, 0.8)';
      for (let x = 0; x < W; x += 64) {
        ctx.fillRect(x + 28, 0, 5, H);
      }
      for (let y = 0; y < H; y += 64) {
        ctx.fillRect(0, y + 26, W, 4);
      }
      // Subtle crimson accent threads
      ctx.fillStyle = 'rgba(200, 62, 55, 0.72)';
      for (let y = 48; y < H; y += 128) {
        ctx.fillRect(0, y, W, 3);
      }
      // Rolled waist tuck band (top of canvas = v ~ 1.0)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.fillRect(0, 0, W, 24);
      // Iconic clean lower ankle border (bottom of canvas = v ~ 0.0)
      ctx.fillStyle = '#15364E';
      ctx.fillRect(0, H - 52, W, 52);
      ctx.fillStyle = '#F7EFE0';
      ctx.fillRect(0, H - 40, W, 10);
      ctx.fillStyle = '#C83E37';
      ctx.fillRect(0, H - 22, W, 9);
      this.pantsTexture.needsUpdate = true;
      return;
    }

    // Waistband seam + belt loops on upper pants
    ctx.fillStyle = this.shadeHex(cfg.pantsColor, -0.06);
    ctx.fillRect(0, 0, W, 56);

    ctx.fillStyle = this.shadeHex(cfg.pantsColor, 0.05);
    for (const lx of [cx - 95, cx + 95, 48, W - 48]) {
      ctx.fillRect(lx - 6, 4, 12, 52);
    }

    // Front pocket curve stitching
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 56, 60);
      ctx.quadraticCurveTo(cx + s * 68, 125, cx + s * 102, 142);
      ctx.stroke();
    }

    // Fly stitch line
    ctx.beginPath();
    ctx.moveTo(cx, 56);
    ctx.lineTo(cx, 150);
    ctx.stroke();

    // Subtle rolled cuff line at bottom of leg region
    ctx.fillStyle = this.shadeHex(cfg.pantsColor, 0.08);
    ctx.fillRect(0, H - 36, W, 36);

    this.pantsTexture.needsUpdate = true;
  }

  public applyWardrobe(cfg: WardrobeConfig): void {
    this.setSlotColor(this.skin, cfg.skinColor);
    this.setSlotColor(this.skinShadow, this.shadeHex(cfg.skinColor, -0.14));
    this.setSlotColor(this.hair, cfg.hairColor);
    this.setSlotColor(this.topPrimary, cfg.topColor);
    this.setSlotColor(this.topAccent, cfg.topAccentColor);
    this.setSlotColor(this.belt, cfg.beltColor);
    this.setSlotColor(this.shoeAccent, cfg.shoeColor);

    this.paintShirtTexture(cfg);
    this.paintPantsTexture(cfg);

    if (this.currentMode !== cfg.shadingMode) {
      this.currentMode = cfg.shadingMode;
      for (const slot of this.allSlots) {
        const mat = this.currentMode === 'toon' ? slot.toon : slot.clay;
        for (const mesh of slot.meshes) {
          mesh.material = mat;
        }
      }
    }
  }

  private setSlotColor(slot: MaterialSlot, hex: string): void {
    slot.toon.color.set(hex);
    slot.clay.color.set(hex);
  }

  public dispose(): void {
    this.gradientMap.dispose();
    this.cheekTexture.dispose();
    this.weaveTexture.dispose();
    this.shirtTexture.dispose();
    this.pantsTexture.dispose();
    this.gamchaTexture.dispose();
    for (const slot of this.allSlots) {
      slot.toon.dispose();
      slot.clay.dispose();
    }
    this.metalTrim.dispose();
    this.frameMaterial.dispose();
    this.lensMaterial.dispose();
    this.outlineMaterial.dispose();
    this.skinnedOutlineMaterial.dispose();
    this.cheekMaterial.dispose();
  }
}
