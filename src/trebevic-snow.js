// Snowfall for Trebević (one InstancedMesh, one draw call). The mountain is 500 m across and 150 m high, far too much air to fill with
// flakes: so they fall in a box round the camera, and one that leaves the box on one side comes in again on the other. Whoever flies
// through it flies through falling snow everywhere, from the summit down to the river. Hidden until show() is called (after the finale).
import * as THREE from 'three';

export function createTrebevicSnow(scene, { count = 420, half = 70, up = 44, down = 30 } = {}) {
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.15, 0), new THREE.MeshBasicMaterial({ color: '#fbfdff', transparent: true, opacity: 0.9, depthWrite: false }), count);
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  let s = 19840208; const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  const flakes = Array.from({ length: count }, () => ({ x: (rnd() - 0.5) * 2 * half, y: -down + rnd() * (up + down), z: (rnd() - 0.5) * 2 * half, vy: 1.3 + rnd() * 1.5, drift: 0.6 + rnd() * 0.9, phase: rnd() * 6.283, sc: 0.6 + rnd() * 0.9 }));
  const dummy = new THREE.Object3D(), at = new THREE.Vector3(), wrap = (v, c, h) => c + ((((v - c + h) % (2 * h)) + 2 * h) % (2 * h)) - h;
  let on = false, time = 0, much = 0;
  return {
    mesh,
    show() { on = true; mesh.visible = true; },
    // at: where the camera is (the flakes keep to a box round it)
    update(dt, camera) {
      if (!on) return;
      time += dt; much = Math.min(1, much + dt * 0.3); if (camera) at.copy(camera.position);
      for (let i = 0; i < count; i++) {
        const f = flakes[i];
        f.y -= f.vy * dt; f.x += (0.9 + Math.sin(time * 1.1 + f.phase) * f.drift) * dt; f.z += Math.cos(time * 0.85 + f.phase * 1.3) * f.drift * 0.6 * dt;
        f.x = wrap(f.x, at.x, half); f.z = wrap(f.z, at.z, half); f.y = at.y - down + ((((f.y - at.y + down) % (up + down)) + up + down) % (up + down));
        dummy.position.set(f.x, f.y, f.z); dummy.rotation.set(time * 0.7 + f.phase, time * 0.5, f.phase); dummy.scale.setScalar(f.sc * much); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
