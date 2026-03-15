import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { PerspectiveCamera, useVideoTexture } from "@react-three/drei";
import { EffectComposer, wrapEffect } from "@react-three/postprocessing";
import { useControls } from "leva";
import { damp } from "maath/easing";
import { Color, Vector2 } from "three";
import { LensEffect, LensMode } from "../shaders/LensEffect";

// Wrap the raw postprocessing Effect class into a React component.
const LensEffectPass = wrapEffect(LensEffect);

// ─── Video plane ─────────────────────────────────────────────────────────────
// Renders a plane mesh textured with the landscape video.
// The plane is sized to maintain the video's natural aspect ratio.

function VideoPlane() {
  const texture = useVideoTexture("/assets/landscape.mp4", {
    loop: true,
    muted: true,
    playsInline: true,
    crossOrigin: "anonymous",
  });

  // Fallback to 16/9 if the video hasn't loaded yet.
  const video = texture.source?.data;
  const aspect = video?.videoWidth && video?.videoHeight
    ? video.videoWidth / video.videoHeight
    : 16 / 9;

  return (
    <mesh>
      <planeGeometry args={[2.5 * aspect, 2.5]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  );
}

// ─── Lens postprocessing ──────────────────────────────────────────────────────
// Reads Leva controls, tracks mouse with exponential damping, and updates the
// custom LensEffect uniform each frame.

const MODE_MAP = { Refract: LensMode.Refract, Pixelate: LensMode.Pixelate };

function LensComposer() {
  const lensRef = useRef(null);
  // Damped mouse position (starts centred).
  const mouse = useRef({ x: 0.5, y: 0.5 });

  const {
    enabled,
    mode,
    lensRadius,
    refraction,
    dispersion,
    edgeTint,
    zoom,
    pixelSize,
  } = useControls("Lens", {
    enabled:    { value: true },
    mode:       { value: "Refract", options: Object.keys(MODE_MAP) },
    lensRadius: { value: 0.12, min: 0.05, max: 0.5,  step: 0.01 },
    refraction: { value: 0.75, min: 0,    max: 2,    step: 0.05 },
    dispersion: { value: 0.5,  min: 0,    max: 1,    step: 0.05 },
    edgeTint:   { value: 0.1,  min: 0,    max: 2,    step: 0.05 },
    zoom:       { value: 1.5,  min: 1,    max: 4,    step: 0.1  },
    pixelSize:  { value: 8,    min: 2,    max: 32,   step: 1    },
  });

  useFrame((state, delta) => {
    const { pointer } = state;
    if (!lensRef.current) return;

    // pointer is in [-1, 1]; convert to [0, 1] for the shader.
    damp(mouse.current, "x", (pointer.x + 1) / 2, 0.2, delta);
    damp(mouse.current, "y", (pointer.y + 1) / 2, 0.2, delta);

    lensRef.current.updateMouse(mouse.current.x, mouse.current.y);

    const uniforms = lensRef.current.uniforms;
    uniforms.get("uLensRadius").value = lensRadius;
    uniforms.get("uRefraction").value = refraction;
    uniforms.get("uDispersion").value = dispersion;
    uniforms.get("uEdgeTint").value   = edgeTint;
    uniforms.get("uZoom").value       = zoom;
    uniforms.get("uMode").value       = MODE_MAP[mode];
    uniforms.get("uPixelSize").value  = pixelSize;
  });

  return (
    <EffectComposer enabled={enabled}>
      <LensEffectPass
        ref={lensRef}
        mouse={new Vector2(0.5, 0.5)}
        lensRadius={lensRadius}
        refraction={refraction}
        dispersion={dispersion}
        edgeColor={new Color(1, 1, 1)}
        edgeTint={edgeTint}
        zoom={zoom}
        mode={MODE_MAP[mode]}
        pixelSize={pixelSize}
      />
    </EffectComposer>
  );
}

// ─── Root scene ───────────────────────────────────────────────────────────────

export default function Scene() {
  return (
    <Canvas
      gl={{ alpha: true }}
      shadows
      dpr={[1, 2]}
      style={{ width: "100%", height: "100%" }}
    >
      <Suspense fallback={null}>
        <color attach="background" args={["#e1e1e1"]} />

        {/* Camera matches original: fov 25, z=10 */}
        <PerspectiveCamera makeDefault position={[0, 0, 10]} fov={25} near={1} far={70} />

        <VideoPlane />
        <LensComposer />
      </Suspense>
    </Canvas>
  );
}
