import { Effect } from "postprocessing";
import { Vector2, Color, Uniform } from "three";

// Extracted verbatim from the minified source at r3f.maximeheckel.com/lens2.
// The shader implements a circular lens with:
//   - chromatic aberration (dispersion)
//   - refractive zoom / distortion
//   - edge glow
//   - optional pixelate mode inside the lens
const fragmentShader = /* glsl */ `
uniform vec2 uMouse;
uniform float uLensRadius;
uniform float uRefraction;
uniform float uDispersion;
uniform vec3 uEdgeColor;
uniform float uEdgeTint;
uniform float uZoom;
uniform int uMode;
uniform float uPixelSize;

float sdCircle(vec2 p, float r) {
  return length(p) - r;
}

vec3 sampleTexture(vec2 uv, vec2 offset, float dispMult) {
  vec2 sampleUV = clamp(uv + offset * dispMult, 0.0, 1.0);

  // Pixelate mode: snap UV to grid
  if (uMode == 1) {
    vec2 normalizedPixelSize = uPixelSize / resolution;
    sampleUV = normalizedPixelSize * floor(sampleUV / normalizedPixelSize);
  }

  return texture2D(inputBuffer, sampleUV).rgb;
}

vec4 refraction(float dist, vec2 lenseUV, vec2 screenUV, vec2 lensCenter) {
  vec2 offset = mix(vec2(0.0), normalize(lenseUV) / dist, length(lenseUV));
  vec2 baseOffset = offset * (uRefraction - 0.5);
  vec2 uv = (screenUV - lensCenter) / mix(1.0, uZoom, 0.5) + lensCenter;

  vec4 col = vec4(0.0, 0.0, 0.0, 1.0);
  // RGB channels offset separately to create chromatic aberration
  col.r = sampleTexture(uv, baseOffset, mix(0.01, 0.008, uDispersion)).r;
  col.g = sampleTexture(uv, baseOffset, mix(0.01, 0.01,  uDispersion)).g;
  col.b = sampleTexture(uv, baseOffset, mix(0.01, 0.012, uDispersion)).b;

  float opacity = smoothstep(0.0, 0.003, -dist);

  // Edge glow: brighter near the circle boundary
  vec3 glow = uEdgeColor / (-dist * 30.0);
  return vec4(col.rgb + glow * uEdgeTint, opacity);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 aspect = vec2(resolution.x / resolution.y, 1.0);
  vec2 lensCenter = uMouse;
  vec2 lenseUV = (uv - lensCenter) * aspect;

  lenseUV /= uLensRadius;

  float dist = sdCircle(lenseUV, 1.0);

  float edgeWidth = fwidth(dist);
  float alpha = smoothstep(edgeWidth, -edgeWidth, dist);

  vec4 col = inputColor;

  // Average 5 refraction samples (center + cardinal neighbours) for smoother
  // gradient and anti-aliasing at the lens boundary.
  float eps = 0.0005;
  vec4 r  = refraction(dist, lenseUV,                    uv, lensCenter);
  vec4 r1 = refraction(dist, lenseUV + vec2(eps,  0.0),  uv, lensCenter);
  vec4 r2 = refraction(dist, lenseUV - vec2(eps,  0.0),  uv, lensCenter);
  vec4 r3 = refraction(dist, lenseUV + vec2(0.0,  eps),  uv, lensCenter);
  vec4 r4 = refraction(dist, lenseUV - vec2(0.0,  eps),  uv, lensCenter);
  vec4 effect = (r + r1 + r2 + r3 + r4) * 0.2;

  outputColor = vec4(mix(col.rgb, effect.rgb, effect.a * alpha), 1.0);
}
`;

export const LensMode = { Refract: 0, Pixelate: 1 };

export class LensEffect extends Effect {
  constructor({
    mouse = new Vector2(0.5, 0.5),
    lensRadius = 0.15,
    refraction = 1,
    dispersion = 0.5,
    edgeColor = new Color(1, 1, 1),
    edgeTint = 0.5,
    zoom = 1.5,
    mode = LensMode.Refract,
    pixelSize = 8,
  } = {}) {
    const uniforms = new Map([
      ["uMouse",      new Uniform(mouse)],
      ["uLensRadius", new Uniform(lensRadius)],
      ["uRefraction", new Uniform(refraction)],
      ["uDispersion", new Uniform(dispersion)],
      ["uEdgeColor",  new Uniform(edgeColor)],
      ["uEdgeTint",   new Uniform(edgeTint)],
      ["uZoom",       new Uniform(zoom)],
      ["uMode",       new Uniform(mode)],
      ["uPixelSize",  new Uniform(pixelSize)],
    ]);

    super("LensEffect", fragmentShader, { uniforms });
    this.uniforms = uniforms;
  }

  /** Call each frame with normalized screen-space mouse coords (0–1 range). */
  updateMouse(x, y) {
    this.uniforms.get("uMouse").value.set(x, y);
  }
}
