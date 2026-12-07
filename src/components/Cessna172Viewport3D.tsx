import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AircraftProfile, WBCalculationResult } from '../types/wb';

export type CameraPreset = 'side' | 'front' | 'top' | 'threeQuarter' | 'free';

interface Cessna172Viewport3DProps {
  aircraft: AircraftProfile;
  calc: WBCalculationResult;
  cameraPreset: CameraPreset;
  cameraResetTrigger: number;
  isAnimationPaused: boolean;
  isPropSpinning?: boolean;
  onCameraPresetChange: (preset: CameraPreset) => void;
}

const CAMERA_TARGETS: Record<
  Exclude<CameraPreset, 'free'>,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  side: { pos: [-0.1, 1.45, 11.6], target: [-0.1, 1.05, 0] },
  front: { pos: [-11.8, 1.55, 0.01], target: [0.0, 1.05, 0] },
  top: { pos: [-0.1, 14.0, 0.01], target: [-0.1, 0.9, 0] },
  threeQuarter: { pos: [-8.0, 3.6, 8.8], target: [-0.1, 1.0, 0] },
};

const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

/**
 * Generates a high-resolution (2048x1024) seamless Cessna 172 fuselage livery texture:
 * - Glossy white aviation base
 * - Dark Forest Green (#123D2A) & Emerald (#176B45) cheatline stripes
 * - Painted dark-tinted cockpit windshield, side cabin windows, and rear omni-vision window
 * - Cabin door seams, cowling cooling grilles, and tail registration number
 *
 * UV mapping convention for createCessna172FuselageGeometry():
 *   u: 0 (nose x=-3.72) -> 1 (tail x=+3.66)
 *   v: 0.0 (bottom) -> 0.25 (port +Z) -> 0.50 (top) -> 0.75 (starboard -Z) -> 1.0 (bottom)
 */
function createFuselageTexture(registration: string): THREE.CanvasTexture {
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // White aviation enamel base
  ctx.fillStyle = '#F9FBF9';
  ctx.fillRect(0, 0, W, H);

  // Subtle aircraft skin panel seams
  ctx.strokeStyle = 'rgba(18, 61, 42, 0.08)';
  ctx.lineWidth = 1.5;
  for (let x = 140; x < W - 80; x += 140) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }

  // Helper to map fuselage X (-3.72..3.66) to canvas pixel X
  const xToPx = (x: number) => ((x + 3.72) / (3.66 + 3.72)) * W;

  // Cowling cooling air intake grilles (front nose)
  const drawCowlDetail = (centerY: number) => {
    ctx.fillStyle = '#1D2420';
    ctx.beginPath();
    ctx.roundRect(xToPx(-3.66), centerY - 34, 48, 42, 10);
    ctx.fill();
    ctx.strokeStyle = '#123D2A';
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  drawCowlDetail(H * 0.25);
  drawCowlDetail(H * 0.75);

  // Windshield (wraps across top v=0.50 between x=-2.25 and x=-1.52)
  const wsX1 = xToPx(-2.22);
  const wsX2 = xToPx(-1.52);
  const wsTopY = H * 0.34;
  const wsBotY = H * 0.66;
  ctx.fillStyle = '#16271F';
  ctx.beginPath();
  ctx.moveTo(wsX1, H * 0.40);
  ctx.lineTo(wsX2, wsTopY);
  ctx.lineTo(wsX2 + 12, H * 0.50);
  ctx.lineTo(wsX2, wsBotY);
  ctx.lineTo(wsX1, H * 0.60);
  ctx.quadraticCurveTo(wsX1 - 14, H * 0.50, wsX1, H * 0.40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#252B27';
  ctx.lineWidth = 5;
  ctx.stroke();

  // Center windshield post
  ctx.strokeStyle = '#F9FBF9';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(wsX1, H * 0.50);
  ctx.lineTo(wsX2 + 8, H * 0.50);
  ctx.stroke();

  // Draw side features symmetrically for Port (v=0.25 -> y=256, top is +v) & Starboard (v=0.75 -> y=768, top is -v)
  const drawSideLivery = (sideCenterY: number, towardTopSign: number) => {
    // 1. Primary Dark Forest Green (#123D2A) cheatline
    ctx.fillStyle = '#123D2A';
    ctx.beginPath();
    ctx.moveTo(xToPx(-3.55), sideCenterY - towardTopSign * 14);
    ctx.lineTo(xToPx(-1.90), sideCenterY - towardTopSign * 10);
    ctx.lineTo(xToPx(2.85), sideCenterY + towardTopSign * 18);
    ctx.lineTo(xToPx(3.52), sideCenterY + towardTopSign * 38);
    ctx.lineTo(xToPx(3.52), sideCenterY + towardTopSign * 12);
    ctx.lineTo(xToPx(2.85), sideCenterY - towardTopSign * 6);
    ctx.lineTo(xToPx(-1.90), sideCenterY - towardTopSign * 34);
    ctx.lineTo(xToPx(-3.55), sideCenterY - towardTopSign * 34);
    ctx.closePath();
    ctx.fill();

    // 2. Emerald Green (#176B45) lower accent stripe
    ctx.fillStyle = '#176B45';
    ctx.beginPath();
    ctx.moveTo(xToPx(-3.45), sideCenterY - towardTopSign * 42);
    ctx.lineTo(xToPx(2.90), sideCenterY - towardTopSign * 14);
    ctx.lineTo(xToPx(3.38), sideCenterY - towardTopSign * 4);
    ctx.lineTo(xToPx(2.90), sideCenterY - towardTopSign * 24);
    ctx.lineTo(xToPx(-3.45), sideCenterY - towardTopSign * 52);
    ctx.closePath();
    ctx.fill();

    // 3. Side Cabin Windows (Front Door Window, Rear Side Window, Rear Omni-Vision Window)
    const winColor = '#16271F';
    const frameColor = '#2A362F';

    // Front cockpit side window
    const drawWindowPoly = (pts: [number, number][]) => {
      ctx.fillStyle = winColor;
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = frameColor;
      ctx.lineWidth = 4;
      ctx.stroke();
    };

    // Front side window
    drawWindowPoly([
      [xToPx(-1.46), sideCenterY + towardTopSign * 26],
      [xToPx(-1.26), sideCenterY + towardTopSign * 86],
      [xToPx(-0.76), sideCenterY + towardTopSign * 88],
      [xToPx(-0.76), sideCenterY + towardTopSign * 26],
    ]);

    // Rear passenger window
    drawWindowPoly([
      [xToPx(-0.68), sideCenterY + towardTopSign * 26],
      [xToPx(-0.68), sideCenterY + towardTopSign * 86],
      [xToPx(-0.14), sideCenterY + towardTopSign * 82],
      [xToPx(-0.14), sideCenterY + towardTopSign * 26],
    ]);

    // Rear omni-vision wrap-around window
    drawWindowPoly([
      [xToPx(-0.04), sideCenterY + towardTopSign * 28],
      [xToPx(-0.04), sideCenterY + towardTopSign * 76],
      [xToPx(0.42), sideCenterY + towardTopSign * 56],
      [xToPx(0.42), sideCenterY + towardTopSign * 28],
    ]);

    // Cabin door & baggage door outline seams
    ctx.strokeStyle = 'rgba(18, 61, 42, 0.35)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(xToPx(-1.38), sideCenterY - towardTopSign * 45, xToPx(-0.68) - xToPx(-1.38), towardTopSign * 135, 6);
    ctx.stroke();

    // Registration lettering on rear fuselage
    ctx.save();
    ctx.fillStyle = '#123D2A';
    ctx.font = 'bold 40px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const regX = xToPx(1.55);
    const regY = sideCenterY + towardTopSign * 42;
    ctx.translate(regX, regY);
    if (towardTopSign < 0) {
      // Starboard side UV runs inverted vertically in texture space; flip cleanly so text reads upright
      ctx.scale(1, -1);
    } else {
      ctx.scale(-1, -1);
    }
    ctx.fillText(registration.slice(0, 11), 0, 0);
    ctx.restore();
  };

  // Port (+Z) at v=0.25 (y=256), top (+Y) is toward v=0.50 (+y direction -> towardTopSign = +1)
  drawSideLivery(H * 0.25, 1);
  // Starboard (-Z) at v=0.75 (y=768), top (+Y) is toward v=0.50 (-y direction -> towardTopSign = -1)
  drawSideLivery(H * 0.75, -1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates clean wing top/bottom texture with flap/aileron seams and green tip accent stripes.
 */
function createWingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F9FBF9';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle control surface seams (flaps + ailerons)
  ctx.strokeStyle = 'rgba(18, 61, 42, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(40, 360, 944, 110);

  // Green wing stripe near leading edge
  ctx.fillStyle = '#176B45';
  ctx.fillRect(0, 105, 1024, 24);
  ctx.fillStyle = '#123D2A';
  ctx.fillRect(0, 82, 1024, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createApronTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E6EEE8';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(18, 61, 42, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

/**
 * Watertight lofted Cessna 172 fuselage with outward-facing normals.
 * Nose = -X (-3.72 m), Tail = +X (+3.66 m).
 */
function createCessna172FuselageGeometry(): THREE.BufferGeometry {
  // [x, yCenter, halfWidth, halfHeightTop, halfHeightBottom]
  const sections: [number, number, number, number, number][] = [
    [-3.72, 0.00, 0.19, 0.19, 0.19], // Spinner backplate ring
    [-3.62, -0.02, 0.31, 0.25, 0.28], // Nose bowl
    [-3.25, -0.03, 0.43, 0.30, 0.36], // Forward engine cowl
    [-2.65, -0.02, 0.51, 0.34, 0.42], // Mid cowling
    [-2.22, 0.00, 0.55, 0.36, 0.45], // Firewall / windshield base
    [-1.85, 0.12, 0.57, 0.54, 0.52], // Windshield mid
    [-1.50, 0.20, 0.59, 0.65, 0.61], // Cabin front / roof peak
    [-0.90, 0.21, 0.60, 0.65, 0.62], // Cabin mid (pilot/wing LE)
    [-0.22, 0.20, 0.59, 0.63, 0.61], // Rear seats
    [0.45, 0.16, 0.51, 0.36, 0.52], // Aft rear window step-down
    [1.15, 0.12, 0.42, 0.30, 0.40], // Baggage 1 section
    [2.00, 0.12, 0.30, 0.24, 0.28], // Tailcone forward
    [2.90, 0.14, 0.17, 0.18, 0.18], // Tailcone aft
    [3.58, 0.16, 0.06, 0.11, 0.10], // Tailcone tip
    [3.66, 0.16, 0.005, 0.01, 0.01], // Closed tail end
  ];

  const radialSegs = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < sections.length; s++) {
    const [x, yc, hw, hTop, hBot] = sections[s];
    const u = (x + 3.72) / (3.66 + 3.72);

    for (let r = 0; r <= radialSegs; r++) {
      const v = r / radialSegs;
      // theta = 0 (bottom -Y) -> PI/2 (port +Z) -> PI (top +Y) -> 3PI/2 (starboard -Z) -> 2PI (bottom)
      const theta = v * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Cessna squared-oval cabin cross-section
      const p = 0.84;
      const z = Math.sign(sinT) * Math.pow(Math.abs(sinT), p) * hw;
      const dy = -cosT;
      const hh = dy >= 0 ? hTop : hBot;
      const y = yc + Math.sign(dy) * Math.pow(Math.abs(dy), p) * hh;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let s = 0; s < sections.length - 1; s++) {
    for (let r = 0; r < radialSegs; r++) {
      const a = s * stride + r;
      const b = (s + 1) * stride + r;
      const c = (s + 1) * stride + (r + 1);
      const d = s * stride + (r + 1);
      // Verified outward winding: (b-a) = +X, (d-a) = +theta -> (+X) x (+theta) = outward
      indices.push(a, b, c);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a single continuous, watertight high-wing BufferGeometry spanning from
 * starboard tip (-5.45m) across cabin center (0m) to port tip (+5.45m).
 * Guarantees zero mirroring glitches or inverted normals.
 */
function createContinuousWingGeometry(): THREE.BufferGeometry {
  const spanSamples = [
    -5.46, -5.36, -5.10, -4.20, -3.20, -2.40, -1.20, 0.0,
    1.20, 2.40, 3.20, 4.20, 5.10, 5.36, 5.46,
  ];
  const profileSegs = 28; // around airfoil perimeter

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < spanSamples.length; s++) {
    const z = spanSamples[s];
    const absZ = Math.abs(z);

    // Chord and leading edge offset
    let chord = 1.52;
    let leX = -1.48;
    let thickness = 0.16;

    if (absZ > 2.40) {
      const t = Math.min(1, (absZ - 2.40) / (5.36 - 2.40));
      chord = THREE.MathUtils.lerp(1.52, 1.08, t);
      leX = THREE.MathUtils.lerp(-1.48, -1.36, t);
      thickness = THREE.MathUtils.lerp(0.16, 0.11, t);
    }

    // Rounded wingtip taper
    if (absZ > 5.36) {
      const tipT = (absZ - 5.36) / (5.46 - 5.36);
      const capScale = Math.sqrt(Math.max(0.01, 1 - tipT * tipT));
      chord *= 0.45 + 0.55 * capScale;
      thickness *= capScale;
    }

    // Classic 1.75 deg Cessna wing dihedral
    const dihedralY = 0.80 + absZ * Math.tan(THREE.MathUtils.degToRad(1.75));

    for (let p = 0; p <= profileSegs; p++) {
      // Closed airfoil loop parameterized by angle phi (0 at trailing edge, PI at leading edge)
      const phi = (p / profileSegs) * Math.PI * 2;
      const uChord = 0.5 * (1 + Math.cos(phi)); // 1 at TE -> 0 at LE -> 1 at TE
      const isUpper = Math.sin(phi) >= 0;

      // NACA-style 2412 cambered airfoil thickness & camber distribution
      const yt =
        5 *
        thickness *
        (0.2969 * Math.sqrt(Math.max(0, uChord)) -
          0.126 * uChord -
          0.3516 * uChord * uChord +
          0.2843 * Math.pow(uChord, 3) -
          0.1015 * Math.pow(uChord, 4));
      const camber = 0.025 * chord * Math.sin(Math.PI * uChord);

      const x = leX + uChord * chord;
      const y = dihedralY + camber + (isUpper ? yt : -yt * 0.65);

      positions.push(x, y, z);
      uvs.push((z + 5.46) / 10.92, uChord);
    }
  }

  const stride = profileSegs + 1;
  for (let s = 0; s < spanSamples.length - 1; s++) {
    for (let p = 0; p < profileSegs; p++) {
      const a = s * stride + p;
      const b = (s + 1) * stride + p;
      const c = (s + 1) * stride + (p + 1);
      const d = s * stride + (p + 1);
      // +s moves toward +Z, +p moves from TE(+X) -> Upper(+Y) -> LE(-X) -> Lower(-Y)
      // At top surface (+Y), (+Z) x (-X) = -Y (inward) -> reverse winding to (a, c, b) and (a, d, c)!
      indices.push(a, c, b);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a continuous horizontal tailplane (stabilizer + elevator profile) from -1.72m to +1.72m.
 */
function createHorizontalTailGeometry(): THREE.BufferGeometry {
  const spanSamples = [-1.72, -1.66, -1.45, -0.35, 0.0, 0.35, 1.45, 1.66, 1.72];
  const profileSegs = 20;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < spanSamples.length; s++) {
    const z = spanSamples[s];
    const absZ = Math.abs(z);
    const t = Math.min(1, absZ / 1.66);
    let chord = THREE.MathUtils.lerp(1.02, 0.64, t);
    const leX = THREE.MathUtils.lerp(2.68, 3.04, t);
    let thickness = THREE.MathUtils.lerp(0.085, 0.055, t);

    if (absZ > 1.66) {
      const tipT = (absZ - 1.66) / (1.72 - 1.66);
      const cap = Math.sqrt(Math.max(0.01, 1 - tipT * tipT));
      chord *= 0.4 + 0.6 * cap;
      thickness *= cap;
    }

    for (let p = 0; p <= profileSegs; p++) {
      const phi = (p / profileSegs) * Math.PI * 2;
      const uChord = 0.5 * (1 + Math.cos(phi));
      const signY = Math.sin(phi) >= 0 ? 1 : -1;
      const yt =
        5 *
        thickness *
        (0.2969 * Math.sqrt(Math.max(0, uChord)) -
          0.126 * uChord -
          0.3516 * Math.pow(uChord, 2) +
          0.2843 * Math.pow(uChord, 3) -
          0.1015 * Math.pow(uChord, 4));
      const x = leX + uChord * chord;
      const y = 0.22 + signY * yt;
      positions.push(x, y, z);
      uvs.push((z + 1.72) / 3.44, uChord);
    }
  }

  const stride = profileSegs + 1;
  for (let s = 0; s < spanSamples.length - 1; s++) {
    for (let p = 0; p < profileSegs; p++) {
      const a = s * stride + p;
      const b = (s + 1) * stride + p;
      const c = (s + 1) * stride + (p + 1);
      const d = s * stride + (p + 1);
      indices.push(a, c, b);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a swept Cessna 172 vertical stabilizer + dorsal fin + rudder as a smooth lofted airfoil fin.
 */
function createVerticalTailGeometry(): THREE.BufferGeometry {
  // [y, leX, teX, halfThickness]
  const stations: [number, number, number, number][] = [
    [0.14, 1.55, 3.60, 0.09], // Embedded cleanly in tailcone spine
    [0.34, 2.15, 3.62, 0.065], // Dorsal fillet sweep
    [0.58, 2.52, 3.64, 0.055],
    [1.15, 2.78, 3.63, 0.048],
    [1.72, 3.04, 3.60, 0.040],
    [1.86, 3.12, 3.57, 0.032], // Fin tip base
    [1.92, 3.22, 3.52, 0.012], // Rounded tip cap
  ];
  const profileSegs = 20;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const [y, leX, teX, halfT] = stations[s];
    const chord = teX - leX;
    const v = s / (stations.length - 1);

    for (let p = 0; p <= profileSegs; p++) {
      const phi = (p / profileSegs) * Math.PI * 2;
      const uChord = 0.5 * (1 + Math.cos(phi));
      const signZ = Math.sin(phi) >= 0 ? 1 : -1;
      const yt =
        5 *
        halfT *
        (0.2969 * Math.sqrt(Math.max(0, uChord)) -
          0.126 * uChord -
          0.3516 * uChord * uChord +
          0.2843 * Math.pow(uChord, 3) -
          0.1015 * Math.pow(uChord, 4));
      const x = leX + uChord * chord;
      const z = signZ * yt;
      positions.push(x, y, z);
      uvs.push(uChord, v);
    }
  }

  const stride = profileSegs + 1;
  for (let s = 0; s < stations.length - 1; s++) {
    for (let p = 0; p < profileSegs; p++) {
      const a = s * stride + p;
      const b = (s + 1) * stride + p;
      const c = (s + 1) * stride + (p + 1);
      const d = s * stride + (p + 1);
      // +s moves toward +Y, +p moves TE(+X)->Port(+Z)->LE(-X)->Starboard(-Z)
      // On Port (+Z), (+Y) x (-X) = -Z (inward) -> use (a, c, b) & (a, d, c)? Wait:
      // (+Y) x (c-a) at Port (+Z) where p increases from TE(+X) to LE(-X): d-a = -X, b-a = +Y.
      // (b-a) x (d-a) = (+Y) x (-X) = +Z (OUTWARD on Port!). So (a, b, c) & (a, c, d)!
      indices.push(a, b, c);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a realistic propeller blade texture: dark charcoal satin finish with yellow safety tips.
 */
function createPropellerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Dark charcoal aircraft propeller enamel
  ctx.fillStyle = '#1B201D';
  ctx.fillRect(0, 0, 128, 512);

  // Subtle spanwise composite/anodized sheen
  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, 'rgba(255,255,255,0.03)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.10)');
  grad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 512);

  // Yellow aviation safety tip band (near v = 1 -> top of canvas since CanvasTexture flipY=true -> y near 0)
  ctx.fillStyle = '#E8B84A';
  ctx.fillRect(0, 16, 128, 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a single realistic lofted Cessna 172 McCauley-style aerodynamic propeller blade
 * extending strictly along +Y from root shank (r = 0.04m) to rounded tip (r = 0.94m),
 * with natural spanwise taper and pitch twist around the Y blade axis.
 */
function createPropellerBladeGeometry(): THREE.BufferGeometry {
  // [r (m), chord (m), halfThick (m), twistDeg, roundnessBlend (0=circle shank, 1=airfoil)]
  const stations: [number, number, number, number, number][] = [
    [0.04, 0.068, 0.034, 34, 0.0], // Root shank inside hub
    [0.14, 0.074, 0.032, 33, 0.15], // Exiting spinner skirt
    [0.24, 0.118, 0.025, 30, 0.75], // Root transition
    [0.42, 0.154, 0.020, 25, 1.0], // Max-chord paddle section
    [0.62, 0.146, 0.016, 21, 1.0], // Mid-outer blade
    [0.78, 0.122, 0.012, 18, 1.0], // Outer taper
    [0.88, 0.092, 0.009, 16, 1.0], // Tip approach
    [0.92, 0.056, 0.006, 15, 1.0], // Rounded tip curve
    [0.94, 0.008, 0.002, 15, 0.5], // Closed tip cap
  ];

  const profileSegs = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let s = 0; s < stations.length; s++) {
    const [r, chord, halfThick, twistDeg, blend] = stations[s];
    const v = (r - 0.04) / (0.94 - 0.04);
    const twist = THREE.MathUtils.degToRad(twistDeg);
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    for (let p = 0; p <= profileSegs; p++) {
      const phi = (p / profileSegs) * Math.PI * 2;
      const uChord = 0.5 * (1 + Math.cos(phi));
      const sinP = Math.sin(phi);

      // Circular shank cross-section
      const circZ = Math.cos(phi) * (chord * 0.5);
      const circX = sinP * halfThick;

      // Airfoil cross-section (NACA-like)
      const yt =
        2.6 *
        halfThick *
        (0.2969 * Math.sqrt(Math.max(0, uChord)) -
          0.126 * uChord -
          0.3516 * uChord * uChord +
          0.2843 * Math.pow(uChord, 3) -
          0.1015 * Math.pow(uChord, 4));
      const airZ = (uChord - 0.36) * chord;
      const airX = (sinP >= 0 ? 1 : -0.78) * yt;

      const localX = THREE.MathUtils.lerp(circX, airX, blend);
      const localZ = THREE.MathUtils.lerp(circZ, airZ, blend);

      // Twist around blade span axis (+Y)
      const x = localX * cosT - localZ * sinT;
      const z = localX * sinT + localZ * cosT;

      positions.push(x, r, z);
      uvs.push(uChord, v);
    }
  }

  const stride = profileSegs + 1;
  for (let s = 0; s < stations.length - 1; s++) {
    for (let p = 0; p < profileSegs; p++) {
      const a = s * stride + p;
      const b = (s + 1) * stride + p;
      const c = (s + 1) * stride + (p + 1);
      const d = s * stride + (p + 1);
      // Outward normals: (c-a) x (b-a) = dp(-Z) x ds(+Y) = +X
      indices.push(a, c, b);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export const Cessna172Viewport3D: React.FC<Cessna172Viewport3DProps> = ({
  aircraft,
  calc,
  cameraPreset,
  cameraResetTrigger,
  isAnimationPaused,
  isPropSpinning = false,
  onCameraPresetChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  const targetPitchRadRef = useRef<number>(0);
  const pausedRef = useRef(isAnimationPaused);
  const propSpinRef = useRef(isPropSpinning);
  const cameraPresetRef = useRef<CameraPreset>(cameraPreset);
  const transitionActiveRef = useRef<boolean>(false);
  const fuselageMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const fuselageTexRef = useRef<THREE.CanvasTexture | null>(null);

  // Centralized Pitch State -> Three.js Z-rotation:
  // Nose is at -X, Tail is at +X, +Y is UP, +Z is toward Side-View camera.
  // Aerospace pitch convention in calc.pitchState.angleDeg:
  //   > 0 (TAIL-DOWN / Nose Up)  => negative rotation.z (-degToRad)
  //   < 0 (NOSE-DOWN / Tail Up)  => positive rotation.z (-degToRad)
  useEffect(() => {
    targetPitchRadRef.current = -THREE.MathUtils.degToRad(calc.pitchState.angleDeg);
  }, [calc.pitchState.angleDeg]);

  useEffect(() => {
    pausedRef.current = isAnimationPaused;
  }, [isAnimationPaused]);

  useEffect(() => {
    propSpinRef.current = isPropSpinning;
  }, [isPropSpinning]);

  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
    if (cameraPreset !== 'free') {
      transitionActiveRef.current = true;
    }
  }, [cameraPreset, cameraResetTrigger]);

  // Update fuselage texture when registration changes
  useEffect(() => {
    if (!fuselageMatRef.current) return;
    const newTex = createFuselageTexture(aircraft.registration || 'N172SP');
    if (fuselageTexRef.current) {
      fuselageTexRef.current.dispose();
    }
    fuselageTexRef.current = newTex;
    fuselageMatRef.current.map = newTex;
    fuselageMatRef.current.needsUpdate = true;
  }, [aircraft.registration]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL 3D context could not be initialized in this browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 500;
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#EAF1EC');
    scene.background = skyColor;
    scene.fog = new THREE.Fog(skyColor, 26, 70);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 140);
    camera.position.set(...CAMERA_TARGETS.side.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_TARGETS.side.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 5.0;
    controls.maxDistance = 24.0;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const onControlsStart = () => {
      transitionActiveRef.current = false;
      onCameraPresetChange('free');
    };
    controls.addEventListener('start', onControlsStart);

    // Three-Point Daylight Hangar Rig
    const hemiLight = new THREE.HemisphereLight('#F7FBFF', '#B7CBBF', 0.95);
    hemiLight.position.set(0, 20, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFF6EA', 1.85);
    keyLight.position.set(-8, 14, 11);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 36;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#DFF3E7', 0.65);
    rimLight.position.set(10, 6, -10);
    scene.add(rimLight);

    const disposables: { dispose: () => void }[] = [envRT];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Clean Hangar Ramp Apron Ground
    const apronTex = track(createApronTexture());
    apronTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const apronGeo = track(new THREE.CircleGeometry(40, 64));
    const apronMat = track(
      new THREE.MeshStandardMaterial({
        map: apronTex,
        roughness: 0.9,
        metalness: 0.02,
      }),
    );
    const apronMesh = new THREE.Mesh(apronGeo, apronMat);
    apronMesh.rotation.x = -Math.PI / 2;
    apronMesh.position.y = 0;
    apronMesh.receiveShadow = true;
    scene.add(apronMesh);

    // Subtle Green Ramp Centerline Stripe on Tarmac
    const stripeGeo = track(new THREE.PlaneGeometry(14, 0.12));
    const stripeMat = track(
      new THREE.MeshStandardMaterial({
        color: '#176B45',
        roughness: 0.78,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    const stripeMesh = new THREE.Mesh(stripeGeo, stripeMat);
    stripeMesh.rotation.x = -Math.PI / 2;
    stripeMesh.position.set(0, 0.004, 0);
    stripeMesh.receiveShadow = true;
    scene.add(stripeMesh);

    // Soft Ground Contact Shadow
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const sCtx = shadowCanvas.getContext('2d')!;
    const grad = sCtx.createRadialGradient(128, 128, 12, 128, 128, 120);
    grad.addColorStop(0, 'rgba(18, 42, 30, 0.34)');
    grad.addColorStop(0.55, 'rgba(18, 42, 30, 0.12)');
    grad.addColorStop(1, 'rgba(18, 42, 30, 0)');
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 256, 256);
    const shadowTex = track(new THREE.CanvasTexture(shadowCanvas));
    const contactShadowGeo = track(new THREE.PlaneGeometry(12, 12));
    const contactShadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(-0.2, 0.008, 0);
    scene.add(contactShadow);

    // =========================================================================
    // CESSNA 172 SKYHAWK ASSEMBLY (All Solid, Connected, Watertight Geometry)
    // =========================================================================
    // Longitudinal pivot at main landing gear / CG fulcrum (x = -0.58, y = 0.90)
    const aircraftPivot = new THREE.Group();
    aircraftPivot.position.set(-0.58, 0.90, 0);
    scene.add(aircraftPivot);

    const airframe = new THREE.Group();
    airframe.position.set(0.58, 0.0, 0);
    aircraftPivot.add(airframe);

    // Solid Opaque Aviation Materials
    const fuselageTex = createFuselageTexture(aircraft.registration || 'N172SP');
    fuselageTexRef.current = fuselageTex;
    fuselageTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const wingTex = track(createWingTexture());
    wingTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const fuselageMat = track(
      new THREE.MeshPhysicalMaterial({
        map: fuselageTex,
        roughness: 0.22,
        metalness: 0.06,
        clearcoat: 0.85,
        clearcoatRoughness: 0.14,
      }),
    );
    fuselageMatRef.current = fuselageMat;

    const wingMat = track(
      new THREE.MeshPhysicalMaterial({
        map: wingTex,
        roughness: 0.24,
        metalness: 0.06,
        clearcoat: 0.78,
        clearcoatRoughness: 0.16,
      }),
    );

    const whitePaintMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#F9FBF9',
        roughness: 0.24,
        metalness: 0.06,
        clearcoat: 0.82,
        clearcoatRoughness: 0.15,
      }),
    );

    const forestGreenMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#123D2A',
        roughness: 0.26,
        metalness: 0.1,
        clearcoat: 0.75,
      }),
    );

    const emeraldMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#176B45',
        roughness: 0.28,
        metalness: 0.08,
        clearcoat: 0.7,
      }),
    );

    const chromeMat = track(
      new THREE.MeshStandardMaterial({
        color: '#E6ECE8',
        roughness: 0.16,
        metalness: 0.90,
      }),
    );

    const darkMetalMat = track(
      new THREE.MeshStandardMaterial({
        color: '#232925',
        roughness: 0.40,
        metalness: 0.68,
      }),
    );

    const rubberMat = track(
      new THREE.MeshStandardMaterial({
        color: '#1B1F1C',
        roughness: 0.88,
        metalness: 0.04,
      }),
    );

    // 1. Seamless Lofted Fuselage (includes nose cowling, cabin, windshield & windows)
    const fuselageGeo = track(createCessna172FuselageGeometry());
    const fuselageMesh = new THREE.Mesh(fuselageGeo, fuselageMat);
    fuselageMesh.castShadow = true;
    fuselageMesh.receiveShadow = true;
    airframe.add(fuselageMesh);

    // Lower cowling exhaust pipe (cleanly attached into lower firewall)
    const exhaustGeo = track(new THREE.CylinderGeometry(0.028, 0.032, 0.34, 12));
    const exhaustMesh = new THREE.Mesh(exhaustGeo, chromeMat);
    exhaustMesh.rotation.z = Math.PI * 0.36;
    exhaustMesh.position.set(-2.45, -0.44, 0.14);
    airframe.add(exhaustMesh);

    // 2. Realistic Cessna 172 Two-Blade Propeller, Central Hub & Spinner Assembly
    // Centered on longitudinal centerline (y=0, z=0), attached directly to nose cowling (x=-3.72)
    const propGroup = new THREE.Group();
    propGroup.position.set(-3.72, 0.0, 0);
    airframe.add(propGroup);

    // Spinner backplate flange flush with engine cowling nose ring
    const backplateGeo = track(new THREE.CylinderGeometry(0.194, 0.194, 0.022, 32));
    backplateGeo.rotateZ(Math.PI / 2);
    const backplateMesh = new THREE.Mesh(backplateGeo, chromeMat);
    backplateMesh.position.set(-0.011, 0, 0);
    backplateMesh.castShadow = true;
    propGroup.add(backplateMesh);

    // Central machined propeller hub barrel inside spinner
    const hubGeo = track(new THREE.CylinderGeometry(0.068, 0.068, 0.24, 24));
    const hubMesh = new THREE.Mesh(hubGeo, darkMetalMat);
    hubMesh.position.set(-0.11, 0, 0);
    propGroup.add(hubMesh);

    // Polished aluminum spinner cone attached seamlessly to backplate
    const spinnerPoints = [
      new THREE.Vector2(0.0, 0.42),
      new THREE.Vector2(0.065, 0.34),
      new THREE.Vector2(0.142, 0.19),
      new THREE.Vector2(0.194, 0.0),
      new THREE.Vector2(0.0, 0.0),
    ];
    const spinnerGeo = track(new THREE.LatheGeometry(spinnerPoints, 32));
    spinnerGeo.rotateZ(Math.PI / 2);
    const spinnerMesh = new THREE.Mesh(spinnerGeo, chromeMat);
    spinnerMesh.position.set(-0.015, 0, 0);
    spinnerMesh.castShadow = true;
    propGroup.add(spinnerMesh);

    // Two-Blade Aerodynamic Propeller (180 degrees opposite, perpendicular to X-axis)
    const propTex = track(createPropellerTexture());
    propTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const propBladeMat = track(
      new THREE.MeshPhysicalMaterial({
        map: propTex,
        roughness: 0.32,
        metalness: 0.22,
        clearcoat: 0.45,
        clearcoatRoughness: 0.25,
      }),
    );

    const bladeGeo = track(createPropellerBladeGeometry());

    // Blade 1 extending along +Y (12 o'clock)
    const bladeTop = new THREE.Mesh(bladeGeo, propBladeMat);
    bladeTop.position.set(-0.11, 0, 0);
    bladeTop.castShadow = true;
    propGroup.add(bladeTop);

    // Blade 2 rotated exactly 180 degrees around X spin axis -> extending along -Y (6 o'clock)
    const bladeBottomHolder = new THREE.Group();
    bladeBottomHolder.position.set(-0.11, 0, 0);
    bladeBottomHolder.rotation.x = Math.PI;
    const bladeBottom = new THREE.Mesh(bladeGeo, propBladeMat);
    bladeBottom.castShadow = true;
    bladeBottomHolder.add(bladeBottom);
    propGroup.add(bladeBottomHolder);

    // 3. Continuous High-Mounted Cessna 172 Wings (single seamless watertight mesh)
    const wingGeo = track(createContinuousWingGeometry());
    const wingMesh = new THREE.Mesh(wingGeo, wingMat);
    wingMesh.castShadow = true;
    wingMesh.receiveShadow = true;
    airframe.add(wingMesh);

    // Wingtip Fairing Caps & Navigation Lights (flush onto wingtips at z = ±5.46)
    [-1, 1].forEach((signZ) => {
      const tipPosZ = signZ * 5.42;
      const tipPosY = 0.80 + 5.42 * Math.tan(THREE.MathUtils.degToRad(1.75));
      const tipGeo = track(new THREE.CapsuleGeometry(0.055, 0.72, 6, 14));
      tipGeo.rotateZ(Math.PI / 2);
      const tipMesh = new THREE.Mesh(tipGeo, forestGreenMat);
      tipMesh.position.set(-0.82, tipPosY, tipPosZ);
      tipMesh.castShadow = true;
      airframe.add(tipMesh);

      const navGeo = track(new THREE.SphereGeometry(0.036, 12, 12));
      const navMat = track(
        new THREE.MeshStandardMaterial({
          color: signZ > 0 ? '#D94A4A' : '#25865A',
          emissive: signZ > 0 ? '#D94A4A' : '#25865A',
          emissiveIntensity: 0.45,
          roughness: 0.25,
        }),
      );
      const navMesh = new THREE.Mesh(navGeo, navMat);
      navMesh.position.set(-1.26, tipPosY, signZ * 5.44);
      airframe.add(navMesh);
    });

    // 4. Streamlined Diagonal Wing Lift Struts (embedded cleanly inside fuselage & wing underside)
    [-1, 1].forEach((signZ) => {
      const start = new THREE.Vector3(-0.78, -0.35, signZ * 0.48);
      const end = new THREE.Vector3(-0.88, 0.87, signZ * 2.65);
      const len = start.distanceTo(end);
      const strutGeo = track(new THREE.CylinderGeometry(0.026, 0.028, len, 12));
      strutGeo.scale(1.8, 1.0, 0.75); // aerodynamic oval fairing cross-section
      const strutMesh = new THREE.Mesh(strutGeo, whitePaintMat);
      strutMesh.position.copy(start).add(end).multiplyScalar(0.5);
      strutMesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        end.clone().sub(start).normalize(),
      );
      strutMesh.castShadow = true;
      airframe.add(strutMesh);
    });

    // 5. Swept Vertical Stabilizer, Dorsal Fin & Hinged Rudder
    const vTailGeo = track(createVerticalTailGeometry());
    const vTailMesh = new THREE.Mesh(vTailGeo, whitePaintMat);
    vTailMesh.castShadow = true;
    vTailMesh.receiveShadow = true;
    airframe.add(vTailMesh);

    // Contoured Green Fin Tip Accent (wrapped cleanly at top of vertical fin)
    const finCapGeo = track(new THREE.BoxGeometry(0.38, 0.075, 0.068));
    const finCapMesh = new THREE.Mesh(finCapGeo, forestGreenMat);
    finCapMesh.position.set(3.34, 1.84, 0);
    finCapMesh.rotation.z = -0.06;
    airframe.add(finCapMesh);

    // Rudder trailing edge trim
    const rudderTrimGeo = track(new THREE.BoxGeometry(0.08, 1.18, 0.032));
    const rudderTrimMesh = new THREE.Mesh(rudderTrimGeo, emeraldMat);
    rudderTrimMesh.position.set(3.60, 1.05, 0);
    rudderTrimMesh.rotation.z = 0.03;
    airframe.add(rudderTrimMesh);

    // 6. Continuous Horizontal Stabilizer & Elevator
    const hTailGeo = track(createHorizontalTailGeometry());
    const hTailMesh = new THREE.Mesh(hTailGeo, whitePaintMat);
    hTailMesh.castShadow = true;
    hTailMesh.receiveShadow = true;
    airframe.add(hTailMesh);

    // Elevator trailing accent bar (cleanly seated along trailing edge x = 3.69)
    const elevStripGeo = track(new THREE.BoxGeometry(0.09, 0.028, 3.22));
    const elevStripMesh = new THREE.Mesh(elevStripGeo, emeraldMat);
    elevStripMesh.position.set(3.66, 0.22, 0);
    airframe.add(elevStripMesh);

    // 7. Tricycle Landing Gear (Spring-Steel Main Struts + Nose Oleo + Solid Tires + Wheel Fairings)
    const buildWheelAssembly = (tireRadius: number, tireWidth: number) => {
      const wg = new THREE.Group();

      // Solid rubber tire (cylinder rotated along Z axle + beveled edges)
      const tireGeo = track(new THREE.CylinderGeometry(tireRadius, tireRadius, tireWidth, 24));
      tireGeo.rotateX(Math.PI / 2);
      const tire = new THREE.Mesh(tireGeo, rubberMat);
      tire.castShadow = true;
      wg.add(tire);

      // Brushed alloy hub
      const hubGeo = track(
        new THREE.CylinderGeometry(tireRadius * 0.52, tireRadius * 0.52, tireWidth + 0.014, 18),
      );
      hubGeo.rotateX(Math.PI / 2);
      const hub = new THREE.Mesh(hubGeo, chromeMat);
      wg.add(hub);

      // Streamlined upper wheel fairing (covers top half of tire cleanly without covering axle)
      const pantGeo = track(new THREE.SphereGeometry(tireRadius * 1.16, 18, 14));
      pantGeo.scale(1.65, 0.72, 0.62);
      const pant = new THREE.Mesh(pantGeo, whitePaintMat);
      pant.position.set(0.05, tireRadius * 0.36, 0);
      pant.castShadow = true;
      wg.add(pant);

      return wg;
    };

    // Main Landing Gear (x = -0.58 -> touches y = -0.90, so world y = 0.00!)
    [-1, 1].forEach((signZ) => {
      const top = new THREE.Vector3(-0.60, -0.34, signZ * 0.42);
      const bot = new THREE.Vector3(-0.58, -0.71, signZ * 1.12);
      const len = top.distanceTo(bot);
      const legGeo = track(new THREE.BoxGeometry(0.11, len, 0.036));
      const leg = new THREE.Mesh(legGeo, whitePaintMat);
      leg.position.copy(top).add(bot).multiplyScalar(0.5);
      leg.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, -1, 0),
        bot.clone().sub(top).normalize(),
      );
      leg.castShadow = true;
      airframe.add(leg);

      const wheel = buildWheelAssembly(0.19, 0.13);
      wheel.position.copy(bot);
      airframe.add(wheel);
    });

    // Nose Gear Strut & Wheel (touches y = -0.90, world y = 0.00!)
    const noseTop = new THREE.Vector3(-2.34, -0.32, 0);
    const noseBot = new THREE.Vector3(-2.42, -0.74, 0);
    const noseLen = noseTop.distanceTo(noseBot);
    const noseStrutGeo = track(new THREE.CylinderGeometry(0.036, 0.032, noseLen, 14));
    const noseStrut = new THREE.Mesh(noseStrutGeo, chromeMat);
    noseStrut.position.copy(noseTop).add(noseBot).multiplyScalar(0.5);
    noseStrut.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      noseBot.clone().sub(noseTop).normalize(),
    );
    noseStrut.castShadow = true;
    airframe.add(noseStrut);

    const noseWheel = buildWheelAssembly(0.16, 0.11);
    noseWheel.position.copy(noseBot);
    airframe.add(noseWheel);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);

      if (!pausedRef.current) {
        if (propSpinRef.current) {
          // Optional clockwise-from-cockpit propeller spin around longitudinal nose axis (-X)
          propGroup.rotation.x -= delta * 14.0;
        }

        // Smooth CG-driven longitudinal pitch rotation around main gear pivot
        aircraftPivot.rotation.z = THREE.MathUtils.damp(
          aircraftPivot.rotation.z,
          targetPitchRadRef.current,
          5.2,
          delta,
        );
      } else {
        aircraftPivot.rotation.z = targetPitchRadRef.current;
      }

      // Dynamic tarmac ground-clearance adjustment so nose wheel & tailcone never clip below y=0
      const rotZ = aircraftPivot.rotation.z;
      const mainBottomY = -0.90 * Math.cos(rotZ);
      const noseBottomY = -1.84 * Math.sin(rotZ) - 0.90 * Math.cos(rotZ);
      const tailTipY = 4.24 * Math.sin(rotZ) + 0.16 * Math.cos(rotZ);
      const lowestLocalY = Math.min(mainBottomY, noseBottomY, tailTipY);
      aircraftPivot.position.y = Math.max(0.90, -lowestLocalY + 0.01);

      // Smooth camera preset transition
      const preset = cameraPresetRef.current;
      if (transitionActiveRef.current && preset !== 'free') {
        const cfg = CAMERA_TARGETS[preset];
        _desiredCamPos.set(...cfg.pos);
        _desiredTarget.set(...cfg.target);
        camera.position.lerp(_desiredCamPos, 1 - Math.exp(-6.5 * delta));
        controls.target.lerp(_desiredTarget, 1 - Math.exp(-6.5 * delta));
        if (
          camera.position.distanceTo(_desiredCamPos) < 0.03 &&
          controls.target.distanceTo(_desiredTarget) < 0.03
        ) {
          camera.position.copy(_desiredCamPos);
          controls.target.copy(_desiredTarget);
          transitionActiveRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 500;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposables.forEach((d) => d.dispose());
      if (fuselageTexRef.current) {
        fuselageTexRef.current.dispose();
        fuselageTexRef.current = null;
      }
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#E5F0E8] text-[#123D2A] p-6 text-center">
        <div>
          <p className="font-semibold text-base mb-1">3D Viewport Unavailable</p>
          <p className="text-sm text-[#252B27]/80">{webglError} Switch to 2D Engineering View above.</p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full select-none cursor-grab active:cursor-grabbing" />;
};
