// The bird's own shadow, thrown by the light that throws all the others.
// It used to be a hatched patch laid on the ground ahead of the bird, whichever way the light of the town came from, and kept from
// running over an edge. Now it is a real shadow: in every picture the bird alone is drawn once more as the light sees it, into a small
// picture of distances, and every painted surface looks up in it whether the bird stands between it and the light (the end of the
// shadows in FRAG, src/paper.js). So it lies where the town's own shadows say it must, as long as they are and the same way; a bird
// on a fence has part of its shadow on the rail and the rest on the ground below; it falls on walls, on water and on people; its
// wings beat in it. It is drawn by the hand that draws the others: pencil hatching in the sketch, a cool wash in colour.
// The light is the one that throws the town's shadows: from where the sun is drawn (uLight, set in src/shade.js).
import * as THREE from 'three';
import { shared } from './paper.js';

const SIZE = 256, HALF = 0.56, BACK = 1.2, FAR = 30;      // the picture's width in points; half its width in metres (the bird with its wings out); how far towards the light it begins, and how far beyond the bird the shadow is looked for
const FADE = [7, 19];      // the shadow thins out when the bird is this far from what it falls on (metres along the light), and is gone at the second

export function createCast(renderer, bird) {
  const rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  const depth = rt.depthTexture = new THREE.DepthTexture(SIZE, SIZE, THREE.UnsignedShortType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); cam.matrixAutoUpdate = false;
  const L = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const K = shared.uCastK.value, M = shared.uCastM.value; let on = 0;
  renderer.domElement.addEventListener('webglcontextrestored', () => { K.x = 0; });
  return {
    // once a picture, before the town is drawn. p: where the bird is; shown: whether it is in the picture at all; dt for easing
    update(p, shown, dt) {
      on += ((shown ? 1 : 0) - on) * (shown ? 1 - Math.exp(-12 * dt) : 1);
      if (on < 0.01) { K.x = 0; return; }
      // the light: from where the sun is drawn, by day as in the evening (src/shade.js)
      const sun = shared.uSun.value; L.copy(shared.uLight.value).normalize();
      X.crossVectors(UP, L).normalize(); Y.crossVectors(L, X);
      const bx = p.x * X.x + p.y * X.y + p.z * X.z, by = p.x * Y.x + p.y * Y.y + p.z * Y.z, bz = p.x * L.x + p.y * L.y + p.z * L.z;
      cam.left = bx - HALF; cam.right = bx + HALF; cam.top = by + HALF; cam.bottom = by - HALF; cam.near = -(bz + BACK); cam.far = -(bz - FAR); cam.updateProjectionMatrix();
      cam.matrix.makeBasis(X, Y, L); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrix).invert();
      // only its painted skin throws the shadow (its ink outline is a shell a little larger than itself)
      const parts = bird.root.children.filter((c) => c.isMesh), seen = parts.map((c) => c.visible); parts.forEach((c, i) => { c.visible = i === 0 && seen[0]; });
      shared.uCast.value = null;      // (the bird's own paint knows this picture too: it must not be looked at while it is being drawn)
      const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(bird.root, cam); renderer.setRenderTarget(was); renderer.autoClear = auto;
      parts.forEach((c, i) => { c.visible = seen[i]; });
      M.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse); shared.uCast.value = depth;
      // x: how strong; y: the bird's own place in the depth (what is nearer to the light than that is never in its shadow); z: metres for one unit of depth; w: how soft its edge is at the bird
      K.set(on, (BACK - 0.12) / (BACK + FAR), BACK + FAR, 0.006);
      shared.uCastF.value.set(FADE[0], FADE[1]);
    },
    dispose() { rt.dispose(); depth.dispose(); },
  };
}
