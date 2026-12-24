// Drawing the frame. Every look renders straight to the screen, except the pixel art trial: that is drawn into a
// picture a few times smaller than the screen (no smoothing, outlines one pixel wide) and scaled up with sharp pixels.
import * as THREE from 'three';
import { look, setResolution, stage, upToDate, nearFirst, onStyle } from './paper.js';
import { tend } from './still.js';

const PIX = 1.5;      // screen pixels (CSS) per pixel of the pixel art (fine: the pixels show in the edges and the colour steps, not as big blocks)

const VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const FRAG = /* glsl */`uniform sampler2D tColor; varying vec2 vUv;
void main(){ gl_FragColor = texture2D(tColor, vUv);
  #include <colorspace_fragment>
}`;

export function createDraw(renderer) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { tColor: { value: rt.texture } }, depthTest: false, depthWrite: false }));
  quad.frustumCulled = false;
  const post = new THREE.Scene(); post.add(quad); const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // the town itself first (its parts, the nearest first: src/paper.js), then over it all that the game moves and lights up
  let warm = false; onStyle.push(() => { warm = false; });      // (another look has paints of its own)
  const both = (scene, camera) => {
    upToDate(); tend(scene);      // (what has changed since the last picture: the times of the paint, and where everything is)
    // Before the first picture every kind of paint is handed to the graphics chip at once, also those for what is not drawn yet (a figure that
    // stands still is drawn with the others until it moves). So the chip can prepare them side by side, and none is missing in the middle of a flight
    if (!warm) { warm = true; renderer.compile(stage, camera); renderer.compile(scene, camera); }
    renderer.setOpaqueSort(nearFirst); renderer.render(stage, camera); renderer.setOpaqueSort(null);
    renderer.autoClear = false; renderer.render(scene, camera); renderer.autoClear = true;
  };
  return {
    draw(scene, camera) {
      if (look.style !== 'pixel') { both(scene, camera); return; }
      renderer.setRenderTarget(rt); both(scene, camera);
      renderer.setRenderTarget(null); renderer.render(post, flat);
    },
    // after the usual sizes are set: the pixel art draws at its small size, with outlines about one of its pixels wide
    resize(w, h) {
      if (look.style !== 'pixel') return;
      const lw = Math.max(1, Math.round(w / PIX)), lh = Math.max(1, Math.round(h / PIX));
      rt.setSize(lw, lh); setResolution(w, h, 1, PIX);      // (outlines come out one to two of its pixels wide: thinner ones break up)
    },
  };
}
