import React, { useMemo, useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";

function kelvinToColor(kelvin) {
  const temp = kelvin / 100;
  let r, g, b;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  r = Math.min(255, Math.max(0, Math.round(r)));
  g = Math.min(255, Math.max(0, Math.round(g)));
  b = Math.min(255, Math.max(0, Math.round(b)));

  return new THREE.Color(`rgb(${r}, ${g}, ${b})`);
}

export default function SnowScene({ config, onSelectPosition }) {
  const {
    textItems = [],
    particleSize,
    surfaceRoughness,
    snowDensity,
    surfaceBumpiness,
    snowDepth = 0.85,
    rimPush,
    innerHeight,
    edgeClump,
    irregularity,
    lightAngle,
    lightHeight,
    lightIntensity,
    sunContrast,
    shadowLength,
    shadowBlur,
    shadowBlueTint,
    lightColorTemp,
    cameraPitch,
    cameraFov,
    fieldSize,
    skyColor,
    groundColor,
    bgColorTemp,
    cameraZoom,
    toneMapping,
    exposure,
    fogDistance,
  } = config;

  const { camera, gl } = useThree();
  const controlsRef = useRef();

  const maxCarveDepth = useMemo(() => {
    if (!textItems.length) return 0.5;
    return Math.max(...textItems.map((item) => item.carveDepth ?? 0.5));
  }, [textItems]);

  useEffect(() => {
    const toneMapTable = {
      none: THREE.NoToneMapping,
      linear: THREE.LinearToneMapping,
      aces: THREE.ACESFilmicToneMapping,
    };
    gl.toneMapping = toneMapTable[toneMapping] ?? THREE.LinearToneMapping;
    gl.toneMappingExposure = exposure;
  }, [gl, toneMapping, exposure]);

  useEffect(() => {
    camera.fov = cameraFov;
    camera.updateProjectionMatrix();

    const pitchRad = THREE.MathUtils.degToRad(cameraPitch);
    const distance = 11.0 / cameraZoom;
    const y = Math.sin(pitchRad) * distance;
    const z = Math.cos(pitchRad) * distance;

    camera.position.set(0, Math.max(0.8, y), Math.max(0.5, z));
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [camera, cameraPitch, cameraFov, cameraZoom]);

  // 1. 높이 맵 (다중 텍스트 + 줄바꿈 + 개별 깊이 비율 반영)
  const displacementMap = useMemo(() => {
    const size = 1024;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");

    const baseLevel = 175;
    ctx.fillStyle = `rgb(${baseLevel}, ${baseLevel}, ${baseLevel})`;
    ctx.fillRect(0, 0, size, size);

    if (surfaceBumpiness > 0.01) {
      const moundCount = Math.round(70 + snowDensity * 80);
      for (let i = 0; i < moundCount; i++) {
        const x = size * 0.04 + Math.random() * size * 0.92;
        const y = size * 0.04 + Math.random() * size * 0.92;
        const r = 20 + Math.random() * 95;
        const delta = (Math.random() - 0.5) * 32 * surfaceBumpiness;
        const shade = Math.min(255, Math.max(0, Math.round(baseLevel + delta)));
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(${shade}, ${shade}, ${shade}, 0.25)`);
        grad.addColorStop(1, `rgba(${baseLevel}, ${baseLevel}, ${baseLevel}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    textItems.forEach((item) => {
      const rawText = item.text ?? "";
      if (rawText.trim() === "") return;

      const lines = rawText.split("\n");
      const fontSize = item.fontSize ?? 210;
      const lineHeightPx = fontSize * (item.lineHeight ?? 1.15);
      const depthRatio = Math.min(1, (item.carveDepth ?? 0.5) / Math.max(0.1, maxCarveDepth));
      const edgeRoundness = item.edgeRoundness ?? 3;

      const cx = size / 2 + (item.offsetX ?? 0) * size;
      const cy = size / 2 + (item.offsetY ?? 0) * size;
      const totalBlockHeight = (lines.length - 1) * lineHeightPx;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.font = `italic ${item.fontWeight ?? "700"} ${fontSize}px ${item.fontFamily}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if ("letterSpacing" in ctx) {
        ctx.letterSpacing = `${item.letterSpacing ?? 2}px`;
      }

      if (rimPush > 0.02) {
        const rimBright = Math.min(
          255,
          Math.round(baseLevel + 72 * rimPush * depthRatio)
        );
        ctx.save();
        ctx.filter = `blur(${4.2 + edgeRoundness * 0.45}px)`;
        ctx.strokeStyle = `rgb(${rimBright}, ${rimBright}, ${rimBright})`;
        ctx.lineWidth = 14 + rimPush * 15;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        lines.forEach((line, idx) => {
          const ly = -totalBlockHeight / 2 + idx * lineHeightPx;
          ctx.strokeText(line, 0, ly);
        });
        ctx.restore();
      }

      if (edgeClump > 0.02) {
        const clumpBright = Math.min(
          255,
          Math.round(baseLevel + 78 * edgeClump * depthRatio)
        );
        ctx.save();
        ctx.filter = `blur(${2.0 + edgeRoundness * 0.28}px)`;
        ctx.strokeStyle = `rgb(${clumpBright}, ${clumpBright}, ${clumpBright})`;
        ctx.lineWidth = 6 + edgeClump * 6;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        lines.forEach((line, idx) => {
          const ly = -totalBlockHeight / 2 + idx * lineHeightPx;
          ctx.strokeText(line, 0, ly);
        });
        ctx.restore();
      }

      const targetInner = Math.round(42 + innerHeight * 90);
      const innerValue = Math.round(
        baseLevel - (baseLevel - targetInner) * depthRatio
      );
      const midValue = Math.round((baseLevel + innerValue) * 0.52);

      ctx.save();
      ctx.filter = `blur(${3.4 + edgeRoundness * 0.4}px)`;
      ctx.fillStyle = `rgb(${midValue}, ${midValue}, ${midValue})`;
      lines.forEach((line, idx) => {
        const ly = -totalBlockHeight / 2 + idx * lineHeightPx;
        ctx.fillText(line, 0, ly);
      });
      ctx.restore();

      ctx.save();
      ctx.filter = `blur(${1.6 + edgeRoundness * 0.22}px)`;
      ctx.fillStyle = `rgb(${innerValue}, ${innerValue}, ${innerValue})`;
      lines.forEach((line, idx) => {
        const ly = -totalBlockHeight / 2 + idx * lineHeightPx;
        ctx.fillText(line, 0, ly);
      });
      ctx.restore();

      ctx.restore();
    });

    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    const grainStrength =
      (20 + snowDensity * 22 + irregularity * 24) *
      Math.min(1.4, Math.max(0.7, particleSize * 0.9));

    const gridW = Math.ceil(size / 2);
    const gridH = Math.ceil(size / 2);
    const coarseGrid = new Float32Array(gridW * gridH);
    for (let k = 0; k < coarseGrid.length; k++) {
      coarseGrid[k] = (Math.random() - 0.5) * grainStrength;
    }

    for (let y = 0; y < size; y++) {
      const edgeFadeX = Math.min(1, Math.min(y, size - 1 - y) / (size * 0.04));
      const gy = Math.floor(y / 2);
      for (let x = 0; x < size; x++) {
        const i = (y * size + x) * 4;
        const edgeFadeY = Math.min(1, Math.min(x, size - 1 - x) / (size * 0.04));
        const edgeFade = edgeFadeX * edgeFadeY;
        const gx = Math.floor(x / 2);

        const clumpNoise = coarseGrid[gy * gridW + gx] * 0.78;
        const microNoise = (Math.random() - 0.5) * (grainStrength * 0.48);
        const rawH = Math.min(255, Math.max(0, data[i] + clumpNoise + microNoise));
        const hVal = Math.round(baseLevel + (rawH - baseLevel) * edgeFade);
        data[i] = hVal;
        data[i + 1] = hVal;
        data[i + 2] = hVal;
      }
    }
    ctx.putImageData(imgData, 0, 0);

    const dispTex = new THREE.CanvasTexture(canvas);
    dispTex.anisotropy = 8;
    dispTex.needsUpdate = true;

    return dispTex;
  }, [
    textItems,
    maxCarveDepth,
    snowDensity,
    surfaceBumpiness,
    particleSize,
    rimPush,
    innerHeight,
    edgeClump,
    irregularity,
  ]);

  // 2. 점박이 없이 입체감 있는 보슬보슬한 눈 결정 범프 맵
  const { bumpMap, groundBumpMap } = useMemo(() => {
    const size = 512;

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = size;
    bumpCanvas.height = size;
    const bCtx = bumpCanvas.getContext("2d");

    const bumpImg = bCtx.createImageData(size, size);
    const bData = bumpImg.data;
    const grainAmp = 90 + snowDensity * 80;

    for (let i = 0; i < bData.length; i += 4) {
      const grain = (Math.random() - 0.5) * grainAmp;
      const val = Math.min(240, Math.max(40, Math.round(132 + grain)));
      bData[i] = val;
      bData[i + 1] = val;
      bData[i + 2] = val;
      bData[i + 3] = 255;
    }
    bCtx.putImageData(bumpImg, 0, 0);

    const clumpCount = Math.round(3600 + snowDensity * 3000);
    for (let i = 0; i < clumpCount; i++) {
      const cx = Math.random() * size;
      const cy = Math.random() * size;
      const cr = 1.6 + Math.random() * 2.8;
      const isBright = Math.random() > 0.42;
      const grad = bCtx.createRadialGradient(cx, cy, 0, cx, cy, cr);
      grad.addColorStop(
        0,
        isBright ? "rgba(255, 255, 255, 0.65)" : "rgba(65, 65, 65, 0.45)"
      );
      grad.addColorStop(0.6, isBright ? "rgba(220, 220, 220, 0.25)" : "rgba(95, 95, 95, 0.2)");
      grad.addColorStop(1, "rgba(128, 128, 128, 0)");
      bCtx.fillStyle = grad;
      bCtx.beginPath();
      bCtx.arc(cx, cy, cr, 0, Math.PI * 2);
      bCtx.fill();
    }

    const sizeRatio = Math.max(1, fieldSize / 25);
    const repeatCount = Math.min(
      68,
      Math.max(22, Math.round((24 * sizeRatio) / Math.max(0.5, particleSize)))
    );

    const bTex = new THREE.CanvasTexture(bumpCanvas);
    bTex.wrapS = THREE.RepeatWrapping;
    bTex.wrapT = THREE.RepeatWrapping;
    bTex.repeat.set(repeatCount, repeatCount);
    bTex.rotation = 0.43;
    bTex.anisotropy = 16;
    bTex.needsUpdate = true;

    const gTex = new THREE.CanvasTexture(bumpCanvas);
    gTex.wrapS = THREE.RepeatWrapping;
    gTex.wrapT = THREE.RepeatWrapping;
    gTex.repeat.set(90, 90);
    gTex.needsUpdate = true;

    return { bumpMap: bTex, groundBumpMap: gTex };
  }, [particleSize, snowDensity, fieldSize]);

  // 3. 얇은 눈에서도 글자 바닥이 매끈한 판자로 뚫리지 않고 서리 결정이 유지되도록 하한선 확보
  const { flatSnowY, dispScale, dispBias } = useMemo(() => {
    const baseLevelNorm = 175 / 255;
    const totalDisp = maxCarveDepth * 0.58;
    const minFrostLayer = totalDisp * baseLevelNorm + 0.04;
    const snowThickness = Math.max(snowDepth * 0.45, minFrostLayer);

    return {
      flatSnowY: snowThickness,
      dispScale: totalDisp,
      dispBias: -baseLevelNorm * totalDisp,
    };
  }, [snowDepth, maxCarveDepth]);

  // 4. 겨울 낮은 사광선 위치
  const sunPosition = useMemo(() => {
    const rad = THREE.MathUtils.degToRad(lightAngle);
    const horizontalDist = 9.5 + shadowLength * 5.5;
    const effectiveHeight = Math.max(
      0.95,
      (lightHeight * 0.65) / (0.65 + shadowLength * 0.35)
    );
    const scale = 4.2;
    return [
      Math.cos(rad) * horizontalDist * scale,
      effectiveHeight * scale,
      Math.sin(rad) * horizontalDist * scale,
    ];
  }, [lightAngle, lightHeight, shadowLength]);

  const sunLightColor = useMemo(() => {
    const base = kelvinToColor(lightColorTemp);
    const warmGoldenHighlight = new THREE.Color("#fff3dc");
    return base.lerp(warmGoldenHighlight, 0.45);
  }, [lightColorTemp]);

  const shadowBounceColor = useMemo(() => {
    const softBlue = new THREE.Color("#c9d6ff");
    const richLavenderBlue = new THREE.Color("#738cf0");
    return softBlue.lerp(richLavenderBlue, shadowBlueTint);
  }, [shadowBlueTint]);

  const computedSkyColor = useMemo(() => {
    const base = new THREE.Color(skyColor);
    const tempTint = kelvinToColor(bgColorTemp);
    return base.lerp(tempTint, 0.32);
  }, [skyColor, bgColorTemp]);

  const handleSnowClick = (e) => {
    e.stopPropagation();
    if (e.delta > 4 || !onSelectPosition) return;

    const normX = THREE.MathUtils.clamp(e.point.x / fieldSize, -0.42, 0.42);
    const normY = THREE.MathUtils.clamp(e.point.z / fieldSize, -0.42, 0.42);
    onSelectPosition(normX, normY);
  };

  const snowRoughness = Math.min(0.86, 0.54 + surfaceRoughness * 0.3);
  const snowBumpScale = 0.36 + surfaceRoughness * 0.26;
  const halfField = fieldSize / 2;
  const shadowBounds = Math.max(45, fieldSize * 1.1);

  return (
    <>
      <color attach="background" args={[computedSkyColor]} />
      <fog attach="fog" args={[computedSkyColor, fogDistance * 0.7, fogDistance * 2.4]} />

      <hemisphereLight args={["#f2f7ff", shadowBounceColor, 0.72]} />

      <directionalLight
        position={sunPosition}
        intensity={lightIntensity * sunContrast * 1.5}
        color={sunLightColor}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-near={1}
        shadow-camera-far={220}
        shadow-camera-left={-shadowBounds}
        shadow-camera-right={shadowBounds}
        shadow-camera-top={shadowBounds}
        shadow-camera-bottom={-shadowBounds}
        shadow-bias={-0.00035}
        shadow-normalBias={0.045}
        shadow-radius={Math.max(1.8, shadowBlur * 0.85)}
      />

      <directionalLight
        position={[-sunPosition[0] * 0.85, 2.0, -sunPosition[2] * 0.85]}
        intensity={0.78}
        color={shadowBounceColor}
      />

      {/* [레이어 1] 지평선까지 이어지는 실제 바닥 메쉬 */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[260, 260]} />
        <meshStandardMaterial
          color={groundColor}
          roughness={0.85}
          metalness={0.05}
          bumpMap={groundBumpMap}
          bumpScale={0.03}
        />
      </mesh>

      {/* [레이어 2-A] 고밀도 960x960 눈 표면 메쉬 */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, flatSnowY, 0]}
        castShadow
        receiveShadow
        onClick={handleSnowClick}
      >
        <planeGeometry args={[fieldSize, fieldSize, 960, 960]} />
        <meshStandardMaterial
          color="#f7faff"
          roughness={snowRoughness}
          metalness={0.0}
          displacementMap={displacementMap}
          displacementScale={dispScale}
          displacementBias={dispBias}
          bumpMap={bumpMap}
          bumpScale={snowBumpScale}
        />
      </mesh>

      {/* [레이어 2-B] 4면 눈 단면 스커트 */}
      {flatSnowY > 0.005 && (
        <group>
          <mesh position={[0, flatSnowY / 2, halfField]} receiveShadow castShadow>
            <planeGeometry args={[fieldSize, flatSnowY]} />
            <meshStandardMaterial color="#eef3ff" roughness={snowRoughness} />
          </mesh>
          <mesh
            position={[0, flatSnowY / 2, -halfField]}
            rotation={[0, Math.PI, 0]}
            receiveShadow
            castShadow
          >
            <planeGeometry args={[fieldSize, flatSnowY]} />
            <meshStandardMaterial color="#eef3ff" roughness={snowRoughness} />
          </mesh>
          <mesh
            position={[-halfField, flatSnowY / 2, 0]}
            rotation={[0, -Math.PI / 2, 0]}
            receiveShadow
            castShadow
          >
            <planeGeometry args={[fieldSize, flatSnowY]} />
            <meshStandardMaterial color="#eef3ff" roughness={snowRoughness} />
          </mesh>
          <mesh
            position={[halfField, flatSnowY / 2, 0]}
            rotation={[0, Math.PI / 2, 0]}
            receiveShadow
            castShadow
          >
            <planeGeometry args={[fieldSize, flatSnowY]} />
            <meshStandardMaterial color="#eef3ff" roughness={snowRoughness} />
          </mesh>
        </group>
      )}

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.05}
        maxPolarAngle={Math.PI / 2.08}
        minDistance={2.2}
        maxDistance={35}
      />
    </>
  );
}