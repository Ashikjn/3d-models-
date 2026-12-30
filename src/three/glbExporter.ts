import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { triggerBlobDownload } from './mp4Exporter';
import type { CharacterRig } from './characterRig';
import type { CowAndCalfController } from './cowAndCalfRig';
import type { BearController } from './bearRig';
import type { RaccoonController } from './raccoonRig';
import type { FishPackController } from './fishRig';
import type { TigerController } from './tigerRig';
import type { TigerCubController } from './tigerCubRig';
import type { GoatController } from './goatRig';
import type { HilsaController } from './hilsaRig';
import type { BdFishCollectionController } from './bdFishCollectionRig';
import type { DragonFarmController } from './dragonFruitFarmRig';
import type { AppleDateFarmController } from './appleDateFarmRig';
import type { HydroponicRooftopController } from './hydroponicRooftopRig';
import type { MachaGoatFarmController } from './machaGoatFarmRig';
import type { RooftopPigeonFarmController } from './rooftopPigeonFarmRig';
import type { BdFishSpeciesId, WardrobeConfig } from '../types/studio';

function exportCharacterModel(
  rig: CharacterRig,
  wardrobe: WardrobeConfig,
  clips: THREE.AnimationClip[],
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevMode = wardrobe.shadingMode;
    const prevOutline = wardrobe.showOutline;
    const prevVisible = rig.root.visible;

    rig.root.visible = true;
    // GLTFExporter only exports MeshStandardMaterial / MeshBasicMaterial (not MeshToonMaterial).
    // Temporarily switch to PBR clay mode so all colors and painted CanvasTextures export cleanly.
    rig.applyWardrobe({
      ...wardrobe,
      shadingMode: 'clay',
      showOutline: false,
    });

    const exporter = new GLTFExporter();
    exporter.parse(
      rig.root,
      (result) => {
        rig.applyWardrobe({
          ...wardrobe,
          shadingMode: prevMode,
          showOutline: prevOutline,
        });
        rig.root.visible = prevVisible;

        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        rig.applyWardrobe({
          ...wardrobe,
          shadingMode: prevMode,
          showOutline: prevOutline,
        });
        rig.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        animations: clips,
        onlyVisible: true,
      }
    );
  });
}

export function exportCharacterGLB(
  rig: CharacterRig,
  wardrobe: WardrobeConfig,
  clips: THREE.AnimationClip[],
  filename = 'flatcast-character-rig.glb'
): Promise<void> {
  return exportCharacterModel(rig, wardrobe, clips, true, filename);
}

export function exportCharacterJSON(
  rig: CharacterRig,
  wardrobe: WardrobeConfig,
  clips: THREE.AnimationClip[],
  filename = 'flatcast-character-rig.json'
): Promise<void> {
  return exportCharacterModel(rig, wardrobe, clips, false, filename);
}

function exportWorldRoot(
  worldRoot: THREE.Group,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = worldRoot.visible;
    worldRoot.visible = true;

    const exporter = new GLTFExporter();
    exporter.parse(
      worldRoot,
      (result) => {
        worldRoot.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        worldRoot.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportWorldGLB(
  worldRoot: THREE.Group,
  filename = 'waste-cycle-world.glb'
): Promise<void> {
  return exportWorldRoot(worldRoot, true, filename);
}

export function exportWorldJSON(
  worldRoot: THREE.Group,
  filename = 'waste-cycle-world.json'
): Promise<void> {
  return exportWorldRoot(worldRoot, false, filename);
}

function exportCowModel(
  cowCtrl: CowAndCalfController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = cowCtrl.root.visible;
    cowCtrl.root.visible = true;
    cowCtrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      cowCtrl.root,
      (result) => {
        cowCtrl.setExportPBRMode(false);
        cowCtrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        cowCtrl.setExportPBRMode(false);
        cowCtrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportCowGLB(
  cowCtrl: CowAndCalfController,
  filename = 'flatcast-cattle.glb'
): Promise<void> {
  return exportCowModel(cowCtrl, true, filename);
}

export function exportCowJSON(
  cowCtrl: CowAndCalfController,
  filename = 'flatcast-cattle.json'
): Promise<void> {
  return exportCowModel(cowCtrl, false, filename);
}

function exportBearModel(
  bearCtrl: BearController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = bearCtrl.root.visible;
    bearCtrl.root.visible = true;
    bearCtrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      bearCtrl.root,
      (result) => {
        bearCtrl.setExportPBRMode(false);
        bearCtrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        bearCtrl.setExportPBRMode(false);
        bearCtrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportBearGLB(
  bearCtrl: BearController,
  filename = 'flatcast-bear.glb'
): Promise<void> {
  return exportBearModel(bearCtrl, true, filename);
}

export function exportBearJSON(
  bearCtrl: BearController,
  filename = 'flatcast-bear.json'
): Promise<void> {
  return exportBearModel(bearCtrl, false, filename);
}

function exportRaccoonModel(
  raccoonCtrl: RaccoonController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = raccoonCtrl.root.visible;
    raccoonCtrl.root.visible = true;
    raccoonCtrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      raccoonCtrl.root,
      (result) => {
        raccoonCtrl.setExportPBRMode(false);
        raccoonCtrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        raccoonCtrl.setExportPBRMode(false);
        raccoonCtrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportRaccoonGLB(
  raccoonCtrl: RaccoonController,
  filename = 'flatcast-raccoon.glb'
): Promise<void> {
  return exportRaccoonModel(raccoonCtrl, true, filename);
}

export function exportRaccoonJSON(
  raccoonCtrl: RaccoonController,
  filename = 'flatcast-raccoon.json'
): Promise<void> {
  return exportRaccoonModel(raccoonCtrl, false, filename);
}

function exportFishModel(
  fishCtrl: FishPackController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = fishCtrl.root.visible;
    const target = fishCtrl.getExportRoot();
    fishCtrl.root.visible = true;
    fishCtrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      target,
      (result) => {
        fishCtrl.setExportPBRMode(false);
        fishCtrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        fishCtrl.setExportPBRMode(false);
        fishCtrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportFishGLB(
  fishCtrl: FishPackController,
  filename = 'flatcast-carp-pack.glb'
): Promise<void> {
  return exportFishModel(fishCtrl, true, filename);
}

export function exportFishJSON(
  fishCtrl: FishPackController,
  filename = 'flatcast-carp-pack.json'
): Promise<void> {
  return exportFishModel(fishCtrl, false, filename);
}

function exportTigerModel(
  tigerCtrl: TigerController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = tigerCtrl.root.visible;
    tigerCtrl.root.visible = true;
    tigerCtrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      tigerCtrl.root,
      (result) => {
        tigerCtrl.setExportPBRMode(false);
        tigerCtrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        tigerCtrl.setExportPBRMode(false);
        tigerCtrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportTigerGLB(
  tigerCtrl: TigerController,
  filename = 'flatcast-tiger.glb'
): Promise<void> {
  return exportTigerModel(tigerCtrl, true, filename);
}

export function exportTigerJSON(
  tigerCtrl: TigerController,
  filename = 'flatcast-tiger.json'
): Promise<void> {
  return exportTigerModel(tigerCtrl, false, filename);
}

function exportTigerCubModel(
  cubCtrl: TigerCubController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = cubCtrl.root.visible;
    cubCtrl.root.visible = true;
    cubCtrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      cubCtrl.root,
      (result) => {
        cubCtrl.setExportPBRMode(false);
        cubCtrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        cubCtrl.setExportPBRMode(false);
        cubCtrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportTigerCubGLB(
  cubCtrl: TigerCubController,
  filename = 'flatcast-tiger-cub.glb'
): Promise<void> {
  return exportTigerCubModel(cubCtrl, true, filename);
}

export function exportTigerCubJSON(
  cubCtrl: TigerCubController,
  filename = 'flatcast-tiger-cub.json'
): Promise<void> {
  return exportTigerCubModel(cubCtrl, false, filename);
}

function exportGoatModel(
  goatCtrl: GoatController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = goatCtrl.root.visible;
    goatCtrl.root.visible = true;
    goatCtrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      goatCtrl.root,
      (result) => {
        goatCtrl.setExportPBRMode(false);
        goatCtrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        goatCtrl.setExportPBRMode(false);
        goatCtrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportGoatGLB(
  goatCtrl: GoatController,
  filename = 'flatcast-goat-family.glb'
): Promise<void> {
  return exportGoatModel(goatCtrl, true, filename);
}

export function exportGoatJSON(
  goatCtrl: GoatController,
  filename = 'flatcast-goat-family.json'
): Promise<void> {
  return exportGoatModel(goatCtrl, false, filename);
}

function exportHilsaModel(
  hilsaCtrl: HilsaController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = hilsaCtrl.root.visible;
    hilsaCtrl.root.visible = true;
    hilsaCtrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      hilsaCtrl.root,
      (result) => {
        hilsaCtrl.setExportPBRMode(false);
        hilsaCtrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        hilsaCtrl.setExportPBRMode(false);
        hilsaCtrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportHilsaGLB(
  hilsaCtrl: HilsaController,
  filename = 'flatcast-hilsa-ilish.glb'
): Promise<void> {
  return exportHilsaModel(hilsaCtrl, true, filename);
}

export function exportHilsaJSON(
  hilsaCtrl: HilsaController,
  filename = 'flatcast-hilsa-ilish.json'
): Promise<void> {
  return exportHilsaModel(hilsaCtrl, false, filename);
}

function exportBdFishModel(
  ctrl: BdFishCollectionController,
  binary: boolean,
  filename: string,
  singleSpeciesId?: BdFishSpeciesId
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = ctrl.root.visible;
    const target = ctrl.getExportRoot(singleSpeciesId);
    const prevTargetVisible = target.visible;
    ctrl.root.visible = true;
    target.visible = true;
    ctrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      target,
      (result) => {
        ctrl.setExportPBRMode(false);
        target.visible = prevTargetVisible;
        ctrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        ctrl.setExportPBRMode(false);
        target.visible = prevTargetVisible;
        ctrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportBdFishGLB(
  ctrl: BdFishCollectionController,
  filename = 'flatcast-bd-fish-collection.glb',
  singleSpeciesId?: BdFishSpeciesId
): Promise<void> {
  return exportBdFishModel(ctrl, true, filename, singleSpeciesId);
}

export function exportBdFishJSON(
  ctrl: BdFishCollectionController,
  filename = 'flatcast-bd-fish-collection.json',
  singleSpeciesId?: BdFishSpeciesId
): Promise<void> {
  return exportBdFishModel(ctrl, false, filename, singleSpeciesId);
}

function exportDragonFarmModel(
  ctrl: DragonFarmController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = ctrl.root.visible;
    ctrl.root.visible = true;
    ctrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      ctrl.root,
      (result) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportDragonFarmGLB(
  ctrl: DragonFarmController,
  filename = 'flatcast-dragon-fruit-farm.glb'
): Promise<void> {
  return exportDragonFarmModel(ctrl, true, filename);
}

export function exportDragonFarmJSON(
  ctrl: DragonFarmController,
  filename = 'flatcast-dragon-fruit-farm.json'
): Promise<void> {
  return exportDragonFarmModel(ctrl, false, filename);
}

function exportAppleDateFarmModel(
  ctrl: AppleDateFarmController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = ctrl.root.visible;
    ctrl.root.visible = true;
    ctrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      ctrl.root,
      (result) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportAppleDateFarmGLB(
  ctrl: AppleDateFarmController,
  filename = 'flatcast-apple-date-farm.glb'
): Promise<void> {
  return exportAppleDateFarmModel(ctrl, true, filename);
}

export function exportAppleDateFarmJSON(
  ctrl: AppleDateFarmController,
  filename = 'flatcast-apple-date-farm.json'
): Promise<void> {
  return exportAppleDateFarmModel(ctrl, false, filename);
}

function exportHydroponicRooftopModel(
  ctrl: HydroponicRooftopController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = ctrl.root.visible;
    ctrl.root.visible = true;
    ctrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      ctrl.root,
      (result) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportHydroponicRooftopGLB(
  ctrl: HydroponicRooftopController,
  filename = 'flatcast-hydroponic-rooftop.glb'
): Promise<void> {
  return exportHydroponicRooftopModel(ctrl, true, filename);
}

export function exportHydroponicRooftopJSON(
  ctrl: HydroponicRooftopController,
  filename = 'flatcast-hydroponic-rooftop.json'
): Promise<void> {
  return exportHydroponicRooftopModel(ctrl, false, filename);
}

function exportMachaGoatFarmModel(
  ctrl: MachaGoatFarmController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = ctrl.root.visible;
    ctrl.root.visible = true;
    ctrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      ctrl.root,
      (result) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportMachaGoatFarmGLB(
  ctrl: MachaGoatFarmController,
  filename = 'flatcast-macha-goat-farm.glb'
): Promise<void> {
  return exportMachaGoatFarmModel(ctrl, true, filename);
}

export function exportMachaGoatFarmJSON(
  ctrl: MachaGoatFarmController,
  filename = 'flatcast-macha-goat-farm.json'
): Promise<void> {
  return exportMachaGoatFarmModel(ctrl, false, filename);
}

function exportRooftopPigeonFarmModel(
  ctrl: RooftopPigeonFarmController,
  binary: boolean,
  filename: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    const prevVisible = ctrl.root.visible;
    ctrl.root.visible = true;
    ctrl.setExportPBRMode(true);
    const exporter = new GLTFExporter();
    exporter.parse(
      ctrl.root,
      (result) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        if (result instanceof ArrayBuffer) {
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          triggerBlobDownload(blob, filename);
          resolve();
        } else {
          const json = JSON.stringify(result);
          const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
          triggerBlobDownload(blob, filename);
          resolve();
        }
      },
      (err) => {
        ctrl.setExportPBRMode(false);
        ctrl.root.visible = prevVisible;
        reject(err);
      },
      {
        binary,
        onlyVisible: true,
      }
    );
  });
}

export function exportRooftopPigeonFarmGLB(
  ctrl: RooftopPigeonFarmController,
  filename = 'flatcast-rooftop-pigeon-farm.glb'
): Promise<void> {
  return exportRooftopPigeonFarmModel(ctrl, true, filename);
}

export function exportRooftopPigeonFarmJSON(
  ctrl: RooftopPigeonFarmController,
  filename = 'flatcast-rooftop-pigeon-farm.json'
): Promise<void> {
  return exportRooftopPigeonFarmModel(ctrl, false, filename);
}

