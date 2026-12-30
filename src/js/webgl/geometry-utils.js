/**
 * Vemaro 2027 — Shared Procedural Geometry Helpers & Cleanup Utilities
 * Uses beveled RoundedBoxGeometry so every industrial surface catches studio light
 * cleanly — no raw un-beveled primitive blocks.
 */

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/**
 * Simple geometry cache factory scoped to an experience/model instance so
 * geometries can be safely reused and cleanly disposed together on teardown.
 */
export function createGeometryCache() {
  const cache = new Map();

  function getOrCreate(key, factory) {
    if (cache.has(key)) return cache.get(key);
    const geom = factory();
    cache.set(key, geom);
    return geom;
  }

  return {
    roundedBox(w, h, d, radius = 0.04, segments = 3) {
      const clampedRadius = Math.min(radius, Math.min(w, h, d) * 0.48);
      const key = `rb:${w.toFixed(4)}:${h.toFixed(4)}:${d.toFixed(4)}:${clampedRadius.toFixed(4)}:${segments}`;
      return getOrCreate(key, () => new RoundedBoxGeometry(w, h, d, segments, clampedRadius));
    },

    beveledPlate(w, d, thickness = 0.08, radius = 0.08, segments = 2) {
      const key = `bp:${w.toFixed(4)}:${d.toFixed(4)}:${thickness.toFixed(4)}:${radius.toFixed(4)}:${segments}`;
      return getOrCreate(key, () => createBeveledPlateGeometry(w, d, thickness, radius, segments));
    },

    cylinder(rTop, rBottom, height, radialSegments = 20) {
      const key = `cy:${rTop.toFixed(4)}:${rBottom.toFixed(4)}:${height.toFixed(4)}:${radialSegments}`;
      return getOrCreate(key, () => new THREE.CylinderGeometry(rTop, rBottom, height, radialSegments));
    },

    capsule(radius, height, capSegments = 6, radialSegments = 14) {
      const key = `ca:${radius.toFixed(4)}:${height.toFixed(4)}:${capSegments}:${radialSegments}`;
      return getOrCreate(key, () => new THREE.CapsuleGeometry(radius, height, capSegments, radialSegments));
    },

    register(key, geometry) {
      cache.set(key, geometry);
      return geometry;
    },

    dispose() {
      for (const geom of cache.values()) {
        geom.dispose();
      }
      cache.clear();
    },
  };
}

/**
 * Standalone RoundedBoxGeometry helper.
 * @param {number} w
 * @param {number} h
 * @param {number} d
 * @param {number} [radius=0.04]
 * @param {number} [segments=3]
 * @returns {RoundedBoxGeometry}
 */
export function createRoundedBox(w, h, d, radius = 0.04, segments = 3) {
  const clamped = Math.min(radius, Math.min(w, h, d) * 0.48);
  return new RoundedBoxGeometry(w, h, d, segments, clamped);
}

/**
 * Creates a rounded flat horizontal plate (centered on X/Z, resting cleanly from y = 0 to y = thickness).
 * Built with ExtrudeGeometry + smooth bevels for crisp architectural slab edges.
 */
export function createBeveledPlateGeometry(width, depth, thickness = 0.12, cornerRadius = 0.18, curveSegments = 6) {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(cornerRadius, hw * 0.9, hd * 0.9);
  const bevel = Math.min(thickness * 0.22, 0.045);

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const extrudeDepth = Math.max(0.005, thickness - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments,
  });

  // Rotate so extrusion lies along +Y and rest bottom on y = 0
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a beveled horizontal plate mesh.
 */
export function createBeveledPlate(width, depth, thickness, material, options = {}) {
  const { cornerRadius = 0.14, curveSegments = 6, castShadow = true, receiveShadow = true } = options;
  const geo = createBeveledPlateGeometry(width, depth, thickness, cornerRadius, curveSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/**
 * Creates a cylinder mesh with optional shadow configuration.
 */
export function createCylinder(rTop, rBottom, height, material, options = {}) {
  const { radialSegments = 20, castShadow = true, receiveShadow = true } = options;
  const geo = new THREE.CylinderGeometry(rTop, rBottom, height, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/**
 * Helper to create a rounded box mesh resting cleanly on a local Y position (bottom at baseY).
 */
export function makeRoundedMesh(w, h, d, material, options = {}) {
  const {
    radius = 0.035,
    segments = 2,
    castShadow = true,
    receiveShadow = true,
    geometry = null,
  } = options;
  const geo = geometry || createRoundedBox(w, h, d, radius, segments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  return mesh;
}

/**
 * Applies castShadow / receiveShadow flags to all meshes inside a group.
 */
export function setShadowFlags(root, castShadow = true, receiveShadow = true) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = castShadow;
      obj.receiveShadow = receiveShadow;
    }
  });
}

/**
 * Marks a static object tree so updateMatrixWorld skips recomputing matrices.
 */
export function freezeStaticMatrices(root) {
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (obj !== root) {
      obj.matrixAutoUpdate = false;
      obj.updateMatrix();
    }
  });
}

/**
 * Safely disposes geometries, materials, and textures owned by an Object3D subtree.
 * Uses Sets to avoid double-disposing shared references.
 */
export function disposeHierarchy(root, { disposeMaterials = true, disposeTextures = true, skipGeometries = null, skipMaterials = null } = {}) {
  if (!root) return;

  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((obj) => {
    if (obj.isMesh || obj.isLine || obj.isPoints) {
      if (obj.geometry && (!skipGeometries || !skipGeometries.has(obj.geometry))) {
        geometries.add(obj.geometry);
      }

      if (disposeMaterials && obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of list) {
          if (!mat || (skipMaterials && skipMaterials.has(mat))) continue;
          materials.add(mat);
          if (disposeTextures) {
            for (const value of Object.values(mat)) {
              if (value && value.isTexture) {
                textures.add(value);
              }
            }
          }
        }
      }

      if (typeof obj.dispose === 'function' && obj.isInstancedMesh) {
        obj.dispose();
      }
    }
  });

  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}
