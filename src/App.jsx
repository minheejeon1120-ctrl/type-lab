import React, { useState, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import SnowScene from "./components/SnowScene";
import "./App.css";

const createDefaultTextItem = (overrides = {}) => ({
  id: `txt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  text: "Ruzo",
  fontFamily: 'Georgia, "Batang", "Times New Roman", serif',
  fontWeight: "700",
  fontSize: 210,
  lineHeight: 1.15,
  letterSpacing: 2,
  carveDepth: 0.55,
  edgeRoundness: 3,
  offsetX: 0,
  offsetY: 0,
  ...overrides,
});

const INITIAL_CONFIG = {
  // 1. 다중 글자 표현 배열
  textItems: [createDefaultTextItem()],

  // 2. 눈의 질감
  particleSize: 1.15,
  surfaceRoughness: 0.85,
  snowDensity: 0.9,
  surfaceBumpiness: 0.35,
  sparkle: 0.25,

  // 3. 적설량 및 눌림 효과
  snowDepth: 0.85,
  rimPush: 0.8,
  innerHeight: 0.08,
  edgeClump: 0.8,
  irregularity: 0.28,

  // 4. 조명과 그림자
  lightAngle: 230,
  lightHeight: 1.5,
  lightIntensity: 2.8,
  sunContrast: 2.3,
  shadowLength: 0.65,
  shadowBlur: 2.5,
  shadowBlueTint: 1.0,
  lightColorTemp: 5000,

  // 5. 카메라와 배경
  cameraPitch: 50,
  cameraFov: 36,
  fieldSize: 30,
  skyColor: "#f3f4fa",
  groundColor: "#3a3e47",
  bgColorTemp: 6500,
  cameraZoom: 1.35,
  toneMapping: "linear",
  exposure: 1.45,
  fogDistance: 45,
};

const DEFAULT_FONTS = [
  { label: "클래식 세리프", value: 'Georgia, "Batang", "Times New Roman", serif' },
  { label: "손글씨 스타일", value: '"Comic Sans MS", "Nanum Pen Script", cursive' },
  { label: "볼드 산세리프", value: '"Arial Black", "Malgun Gothic", Impact, sans-serif' },
  { label: "모노스페이스", value: '"Courier New", monospace' },
];

export default function App() {
  const [config, setConfig] = useState(INITIAL_CONFIG);
  const [selectedId, setSelectedId] = useState(INITIAL_CONFIG.textItems[0].id);
  const [fontOptions, setFontOptions] = useState(DEFAULT_FONTS);
  const [customFontName, setCustomFontName] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const [openSections, setOpenSections] = useState({
    typography: true,
    texture: false,
    impression: true,
    lighting: false,
    scene: true,
  });

  const textInputRef = useRef(null);
  const fontFileInputRef = useRef(null);
  const glStateRef = useRef(null);

  const selectedItem =
    config.textItems.find((item) => item.id === selectedId) || config.textItems[0];

  const updateConfig = (key, value) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const updateSelectedTextItem = (key, value) => {
    if (!selectedItem) return;
    setConfig((prev) => ({
      ...prev,
      textItems: prev.textItems.map((item) =>
        item.id === selectedItem.id ? { ...item, [key]: value } : item
      ),
    }));
  };

  const handleAddTextItem = () => {
    const newItem = createDefaultTextItem({
      text: "Winter",
      fontSize: 120,
      offsetX: 0,
      offsetY: 0.16,
    });
    setConfig((prev) => ({
      ...prev,
      textItems: [...prev.textItems, newItem],
    }));
    setSelectedId(newItem.id);
    setTimeout(() => {
      if (textInputRef.current) {
        textInputRef.current.focus();
        textInputRef.current.select();
      }
    }, 30);
  };

  const handleRemoveTextItem = (id) => {
    if (config.textItems.length <= 1) return;
    const filtered = config.textItems.filter((item) => item.id !== id);
    setConfig((prev) => ({ ...prev, textItems: filtered }));
    if (selectedId === id) {
      setSelectedId(filtered[0].id);
    }
  };

  const toggleSection = (sec) => {
    setOpenSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
  };

  const handleReset = () => {
    const freshItem = createDefaultTextItem();
    setConfig({ ...INITIAL_CONFIG, textItems: [freshItem] });
    setSelectedId(freshItem.id);
  };

  // 현재 3D 캔버스 화면을 고해상도 PNG로 내보내기
  const handleSaveImage = () => {
    const state = glStateRef.current;
    if (!state || isExporting) return;

    setIsExporting(true);
    try {
      const { gl, scene, camera } = state;
      gl.render(scene, camera);

      const firstTitle =
        config.textItems[0]?.text.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9가-힣_-]/g, "") ||
        "snow_typo";
      const fileName = `${firstTitle}_${Date.now()}.png`;

      gl.domElement.toBlob((blob) => {
        if (!blob) {
          setIsExporting(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setIsExporting(false);
      }, "image/png");
    } catch (err) {
      console.error("이미지 저장 오류:", err);
      setIsExporting(false);
    }
  };

  // 눈밭 클릭 시 현재 선택된 글자 블록을 해당 위치로 이동
  const handleSelectSnowPosition = (normX, normY) => {
    updateSelectedTextItem("offsetX", normX);
    updateSelectedTextItem("offsetY", normY);
    setOpenSections((prev) => ({ ...prev, typography: true }));
    setTimeout(() => {
      if (textInputRef.current) {
        textInputRef.current.focus();
      }
    }, 30);
  };

  // 로컬 폰트 파일(.ttf, .otf, .woff, .woff2) 업로드 및 즉시 적용
  const handleFontFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const baseName = file.name.replace(/\.[^/.]+$/, "");
      const uniqueFontFamily = `CustomFont_${Date.now()}`;
      const arrayBuffer = await file.arrayBuffer();
      const fontFace = new FontFace(uniqueFontFamily, arrayBuffer);
      const loadedFace = await fontFace.load();
      document.fonts.add(loadedFace);

      const formattedValue = `"${uniqueFontFamily}", sans-serif`;
      setFontOptions((prev) => [
        ...prev,
        { label: `📁 ${baseName}`, value: formattedValue },
      ]);
      updateSelectedTextItem("fontFamily", formattedValue);
    } catch (err) {
      alert("폰트 파일을 불러오지 못했습니다. (.ttf, .otf, .woff, .woff2 지원)");
      console.error(err);
    } finally {
      e.target.value = "";
    }
  };

  const handleApplySystemFont = () => {
    const trimmed = customFontName.trim();
    if (!trimmed) return;

    const formattedValue = `"${trimmed}", sans-serif`;
    const exists = fontOptions.some((f) => f.value === formattedValue);
    if (!exists) {
      setFontOptions((prev) => [
        ...prev,
        { label: `💻 ${trimmed}`, value: formattedValue },
      ]);
    }
    updateSelectedTextItem("fontFamily", formattedValue);
    setCustomFontName("");
  };

  return (
    <div className="app-container">
      <header className="top-header">
        <div className="project-title">
          <span>❄️ Snow Typography Studio</span>
          <span className="badge">Physical Layer</span>
        </div>
        <div className="header-actions">
          <button className="reset-button" onClick={handleReset}>
            기본값 초기화
          </button>
          <button
            className="save-button"
            onClick={handleSaveImage}
            disabled={isExporting}
            title="현재 화면을 고화질 PNG로 저장합니다"
          >
            {isExporting ? "저장 중..." : "이미지 저장"}
          </button>
        </div>
      </header>

      <div className="main-workspace">
        <aside className="control-panel">
          {/* 1. 글자 표현 */}
          <div className="accordion-section">
            <button
              type="button"
              className="accordion-header"
              onClick={() => toggleSection("typography")}
            >
              <span className="accordion-title-wrap">
                <span className="accordion-num">1</span>
                <span>글자 표현 (Typography)</span>
              </span>
              <span className="accordion-arrow">
                {openSections.typography ? "▲" : "▼"}
              </span>
            </button>

            {openSections.typography && selectedItem && (
              <div className="accordion-body">
                {/* 텍스트 레이어 목록 & 추가 */}
                <div className="control-group">
                  <div className="control-label-row">
                    <label>글자 레이어 ({config.textItems.length}개)</label>
                    <button
                      type="button"
                      className="quick-btn"
                      style={{ padding: "3px 8px", fontSize: "11px" }}
                      onClick={handleAddTextItem}
                    >
                      + 텍스트 추가
                    </button>
                  </div>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "6px",
                      marginTop: "4px",
                    }}
                  >
                    {config.textItems.map((item, idx) => {
                      const isSelected = item.id === selectedItem.id;
                      const previewText =
                        item.text.replace(/\n/g, " ").trim() || `텍스트 ${idx + 1}`;
                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedId(item.id)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            padding: "4px 8px",
                            borderRadius: "6px",
                            fontSize: "12px",
                            cursor: "pointer",
                            border: isSelected
                              ? "1.5px solid #4a78d0"
                              : "1px solid #d0d7e2",
                            background: isSelected ? "#eef4ff" : "#ffffff",
                            fontWeight: isSelected ? "700" : "400",
                          }}
                        >
                          <span
                            style={{
                              maxWidth: "85px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            #{idx + 1} {previewText}
                          </span>
                          {config.textItems.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveTextItem(item.id);
                              }}
                              style={{
                                border: "none",
                                background: "transparent",
                                color: "#888",
                                cursor: "pointer",
                                padding: 0,
                                fontSize: "12px",
                              }}
                              title="레이어 삭제"
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 멀티라인 문구 입력 */}
                <div className="control-group">
                  <div className="control-label-row">
                    <label>문구 입력 (Enter로 줄바꿈)</label>
                    <span className="control-value">{selectedItem.text.length} / 40자</span>
                  </div>
                  <textarea
                    ref={textInputRef}
                    className="text-input"
                    rows={2}
                    maxLength={40}
                    style={{ resize: "vertical", fontFamily: "inherit", lineHeight: 1.35 }}
                    value={selectedItem.text}
                    placeholder="눈밭에 새길 문구 (Enter 줄바꿈 가능)"
                    onChange={(e) => updateSelectedTextItem("text", e.target.value)}
                  />
                </div>

                {/* 위치 좌표 및 중앙 복귀 */}
                <div className="control-group">
                  <div className="control-label-row">
                    <span>
                      선택 글자 위치 ({Math.round(selectedItem.offsetX * 100)}%,{" "}
                      {Math.round(selectedItem.offsetY * 100)}%)
                    </span>
                    <button
                      type="button"
                      className="quick-btn"
                      style={{ padding: "2px 8px", fontSize: "11px" }}
                      onClick={() => {
                        updateSelectedTextItem("offsetX", 0);
                        updateSelectedTextItem("offsetY", 0);
                      }}
                    >
                      정중앙 복귀
                    </button>
                  </div>
                </div>

                <div className="control-row-2col">
                  <div className="control-group">
                    <label className="control-label-row">폰트</label>
                    <select
                      className="select-input"
                      value={selectedItem.fontFamily}
                      onChange={(e) => updateSelectedTextItem("fontFamily", e.target.value)}
                    >
                      {fontOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="control-group">
                    <label className="control-label-row">굵기</label>
                    <select
                      className="select-input"
                      value={selectedItem.fontWeight}
                      onChange={(e) => updateSelectedTextItem("fontWeight", e.target.value)}
                    >
                      <option value="400">보통 (Regular)</option>
                      <option value="700">굵게 (Bold)</option>
                      <option value="900">아주 굵게 (Black)</option>
                    </select>
                  </div>
                </div>

                {/* 내 폰트 적용 */}
                <div className="control-group">
                  <div className="control-label-row">
                    <label>내 폰트 적용 (파일 또는 설치된 폰트명)</label>
                  </div>
                  <div style={{ display: "flex", gap: "6px", marginBottom: "6px" }}>
                    <input
                      type="text"
                      className="text-input"
                      style={{ flex: 1, fontSize: "12px", padding: "6px 8px" }}
                      value={customFontName}
                      placeholder="예: Pretendard, 나눔명조"
                      onChange={(e) => setCustomFontName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleApplySystemFont();
                      }}
                    />
                    <button
                      type="button"
                      className="quick-btn"
                      style={{ whiteSpace: "nowrap", padding: "0 10px" }}
                      onClick={handleApplySystemFont}
                    >
                      적용
                    </button>
                  </div>
                  <input
                    ref={fontFileInputRef}
                    type="file"
                    accept=".ttf,.otf,.woff,.woff2"
                    style={{ display: "none" }}
                    onChange={handleFontFileUpload}
                  />
                  <button
                    type="button"
                    className="quick-btn"
                    style={{ width: "100%" }}
                    onClick={() => fontFileInputRef.current?.click()}
                  >
                    📂 폰트 파일 불러오기 (.ttf / .otf / .woff2)
                  </button>
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>글자 크기</span>
                    <span className="control-value">{selectedItem.fontSize}px</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={40}
                    max={310}
                    step={5}
                    value={selectedItem.fontSize}
                    onChange={(e) => updateSelectedTextItem("fontSize", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>줄 간격 (행간)</span>
                    <span className="control-value">{selectedItem.lineHeight.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.8}
                    max={2.0}
                    step={0.05}
                    value={selectedItem.lineHeight}
                    onChange={(e) => updateSelectedTextItem("lineHeight", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>자간</span>
                    <span className="control-value">{selectedItem.letterSpacing}px</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={-10}
                    max={45}
                    step={1}
                    value={selectedItem.letterSpacing}
                    onChange={(e) =>
                      updateSelectedTextItem("letterSpacing", Number(e.target.value))
                    }
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>누르는 깊이 (Carve Depth)</span>
                    <span className="control-value">
                      {Math.round(selectedItem.carveDepth * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.1}
                    max={1.4}
                    step={0.05}
                    value={selectedItem.carveDepth}
                    onChange={(e) =>
                      updateSelectedTextItem("carveDepth", Number(e.target.value))
                    }
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>글자 가장자리 둥근 정도</span>
                    <span className="control-value">{selectedItem.edgeRoundness}</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={1}
                    max={15}
                    step={1}
                    value={selectedItem.edgeRoundness}
                    onChange={(e) =>
                      updateSelectedTextItem("edgeRoundness", Number(e.target.value))
                    }
                  />
                </div>
              </div>
            )}
          </div>

          {/* 2. 눈의 질감 */}
          <div className="accordion-section">
            <button
              type="button"
              className="accordion-header"
              onClick={() => toggleSection("texture")}
            >
              <span className="accordion-title-wrap">
                <span className="accordion-num">2</span>
                <span>눈의 질감 (Snow Texture)</span>
              </span>
              <span className="accordion-arrow">
                {openSections.texture ? "▲" : "▼"}
              </span>
            </button>

            {openSections.texture && (
              <div className="accordion-body">
                <div className="control-group">
                  <div className="control-label-row">
                    <span>눈 입자 크기</span>
                    <span className="control-value">{config.particleSize.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.4}
                    max={2.8}
                    step={0.05}
                    value={config.particleSize}
                    onChange={(e) => updateConfig("particleSize", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>표면 거칠기</span>
                    <span className="control-value">
                      {Math.round(config.surfaceRoughness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.3}
                    max={1.0}
                    step={0.05}
                    value={config.surfaceRoughness}
                    onChange={(e) => updateConfig("surfaceRoughness", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>눈의 밀도</span>
                    <span className="control-value">{Math.round(config.snowDensity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    value={config.snowDensity}
                    onChange={(e) => updateConfig("snowDensity", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>표면의 울퉁불퉁함</span>
                    <span className="control-value">
                      {Math.round(config.surfaceBumpiness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={config.surfaceBumpiness}
                    onChange={(e) => updateConfig("surfaceBumpiness", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>눈의 반짝임</span>
                    <span className="control-value">{Math.round(config.sparkle * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={1.0}
                    step={0.05}
                    value={config.sparkle}
                    onChange={(e) => updateConfig("sparkle", Number(e.target.value))}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 3. 적설량 및 눌림 효과 */}
          <div className="accordion-section">
            <button
              type="button"
              className="accordion-header"
              onClick={() => toggleSection("impression")}
            >
              <span className="accordion-title-wrap">
                <span className="accordion-num">3</span>
                <span>적설량 & 눌림 효과 (Snow & Press)</span>
              </span>
              <span className="accordion-arrow">
                {openSections.impression ? "▲" : "▼"}
              </span>
            </button>

            {openSections.impression && (
              <div className="accordion-body">
                <div className="control-group">
                  <div className="control-label-row">
                    <span>❄️ 눈 쌓인 양 (적설 두께)</span>
                    <span className="control-value">{Math.round(config.snowDepth * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.15}
                    max={1.5}
                    step={0.05}
                    value={config.snowDepth}
                    onChange={(e) => updateConfig("snowDepth", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>글자 주변 눈이 밀려나는 양</span>
                    <span className="control-value">{Math.round(config.rimPush * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={config.rimPush}
                    onChange={(e) => updateConfig("rimPush", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>글자 내부의 눈 높이</span>
                    <span className="control-value">{Math.round(config.innerHeight * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={0.8}
                    step={0.05}
                    value={config.innerHeight}
                    onChange={(e) => updateConfig("innerHeight", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>가장자리의 뭉침</span>
                    <span className="control-value">{Math.round(config.edgeClump * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={config.edgeClump}
                    onChange={(e) => updateConfig("edgeClump", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>눌린 자국의 불규칙함</span>
                    <span className="control-value">
                      {Math.round(config.irregularity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={1.0}
                    step={0.05}
                    value={config.irregularity}
                    onChange={(e) => updateConfig("irregularity", Number(e.target.value))}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4. 조명과 그림자 */}
          <div className="accordion-section">
            <button
              type="button"
              className="accordion-header"
              onClick={() => toggleSection("lighting")}
            >
              <span className="accordion-title-wrap">
                <span className="accordion-num">4</span>
                <span>조명과 그림자 (Lighting)</span>
              </span>
              <span className="accordion-arrow">
                {openSections.lighting ? "▲" : "▼"}
              </span>
            </button>

            {openSections.lighting && (
              <div className="accordion-body">
                <div className="control-group">
                  <div className="control-label-row">
                    <span>빛의 방향</span>
                    <span className="control-value">{config.lightAngle}°</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={360}
                    step={5}
                    value={config.lightAngle}
                    onChange={(e) => updateConfig("lightAngle", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>빛의 높이</span>
                    <span className="control-value">{config.lightHeight.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={1.0}
                    max={8.0}
                    step={0.2}
                    value={config.lightHeight}
                    onChange={(e) => updateConfig("lightHeight", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>빛의 밝기</span>
                    <span className="control-value">{config.lightIntensity.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.5}
                    max={4.5}
                    step={0.1}
                    value={config.lightIntensity}
                    onChange={(e) => updateConfig("lightIntensity", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>햇빛 명암 대비</span>
                    <span className="control-value">{Math.round(config.sunContrast * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={1.0}
                    max={3.5}
                    step={0.1}
                    value={config.sunContrast}
                    onChange={(e) => updateConfig("sunContrast", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>그림자 길이</span>
                    <span className="control-value">
                      {Math.round(config.shadowLength * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.1}
                    max={1.5}
                    step={0.05}
                    value={config.shadowLength}
                    onChange={(e) => updateConfig("shadowLength", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>그림자 흐림</span>
                    <span className="control-value">{config.shadowBlur}</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={1}
                    max={10}
                    step={0.5}
                    value={config.shadowBlur}
                    onChange={(e) => updateConfig("shadowBlur", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>그림자 푸른기</span>
                    <span className="control-value">
                      {Math.round(config.shadowBlueTint * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0}
                    max={1}
                    step={0.05}
                    value={config.shadowBlueTint}
                    onChange={(e) => updateConfig("shadowBlueTint", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>빛의 색온도</span>
                    <span className="control-value">{config.lightColorTemp}K</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={2800}
                    max={9500}
                    step={100}
                    value={config.lightColorTemp}
                    onChange={(e) => updateConfig("lightColorTemp", Number(e.target.value))}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 5. 카메라와 배경 */}
          <div className="accordion-section">
            <button
              type="button"
              className="accordion-header"
              onClick={() => toggleSection("scene")}
            >
              <span className="accordion-title-wrap">
                <span className="accordion-num">5</span>
                <span>바닥 재질 & 카메라 (Ground & Scene)</span>
              </span>
              <span className="accordion-arrow">
                {openSections.scene ? "▲" : "▼"}
              </span>
            </button>

            {openSections.scene && (
              <div className="accordion-body">
                <div className="control-row-2col">
                  <div className="control-group">
                    <div className="control-label-row">
                      <label>하늘 배경색</label>
                      <span className="control-value">{config.skyColor.toUpperCase()}</span>
                    </div>
                    <input
                      type="color"
                      style={{
                        width: "100%",
                        height: "32px",
                        border: "none",
                        borderRadius: "6px",
                        cursor: "pointer",
                        background: "transparent",
                      }}
                      value={config.skyColor}
                      onChange={(e) => updateConfig("skyColor", e.target.value)}
                    />
                  </div>

                  <div className="control-group">
                    <div className="control-label-row">
                      <label>실제 바닥 색</label>
                      <span className="control-value">{config.groundColor.toUpperCase()}</span>
                    </div>
                    <input
                      type="color"
                      style={{
                        width: "100%",
                        height: "32px",
                        border: "none",
                        borderRadius: "6px",
                        cursor: "pointer",
                        background: "transparent",
                      }}
                      value={config.groundColor}
                      onChange={(e) => updateConfig("groundColor", e.target.value)}
                    />
                  </div>
                </div>

                {/* 적설량 + 바닥 프리셋 버튼 */}
                <div className="quick-btn-grid">
                  <button
                    type="button"
                    className="quick-btn"
                    onClick={() => {
                      updateConfig("snowDepth", 0.85);
                      updateSelectedTextItem("carveDepth", 0.5);
                      updateConfig("groundColor", "#3a3e47");
                    }}
                  >
                    폭설 (순백 눈)
                  </button>
                  <button
                    type="button"
                    className="quick-btn"
                    onClick={() => {
                      updateConfig("snowDepth", 0.35);
                      updateSelectedTextItem("carveDepth", 0.75);
                      updateConfig("groundColor", "#7a98c9");
                    }}
                  >
                    얇은 눈 + 빙판
                  </button>
                  <button
                    type="button"
                    className="quick-btn"
                    onClick={() => {
                      updateConfig("snowDepth", 0.3);
                      updateSelectedTextItem("carveDepth", 0.8);
                      updateConfig("groundColor", "#3b3e45");
                    }}
                  >
                    얇은 눈 + 아스팔트
                  </button>
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <label>색감 모드 (Tone Mapping)</label>
                  </div>
                  <select
                    className="select-input"
                    value={config.toneMapping}
                    onChange={(e) => updateConfig("toneMapping", e.target.value)}
                  >
                    <option value="linear">선형 밝기 (Linear - 추천)</option>
                    <option value="aces">자연스러운 필름톤 (ACES)</option>
                    <option value="none">원본 밝기 (None)</option>
                  </select>
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>노출 밝기</span>
                    <span className="control-value">{config.exposure.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.6}
                    max={2.2}
                    step={0.05}
                    value={config.exposure}
                    onChange={(e) => updateConfig("exposure", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>카메라 각도</span>
                    <span className="control-value">{config.cameraPitch}°</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={10}
                    max={88}
                    step={1}
                    value={config.cameraPitch}
                    onChange={(e) => updateConfig("cameraPitch", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>원근감 (FOV)</span>
                    <span className="control-value">{config.cameraFov}°</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={20}
                    max={75}
                    step={1}
                    value={config.cameraFov}
                    onChange={(e) => updateConfig("cameraFov", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>눈밭의 크기</span>
                    <span className="control-value">{config.fieldSize}m</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={14}
                    max={45}
                    step={2}
                    value={config.fieldSize}
                    onChange={(e) => updateConfig("fieldSize", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>안개 시작 거리</span>
                    <span className="control-value">{config.fogDistance}m</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={8}
                    max={60}
                    step={1}
                    value={config.fogDistance}
                    onChange={(e) => updateConfig("fogDistance", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>배경 색온도 보정</span>
                    <span className="control-value">{config.bgColorTemp}K</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={3000}
                    max={10000}
                    step={100}
                    value={config.bgColorTemp}
                    onChange={(e) => updateConfig("bgColorTemp", Number(e.target.value))}
                  />
                </div>

                <div className="control-group">
                  <div className="control-label-row">
                    <span>화면 확대 및 축소</span>
                    <span className="control-value">{Math.round(config.cameraZoom * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    className="range-slider"
                    min={0.6}
                    max={2.4}
                    step={0.05}
                    value={config.cameraZoom}
                    onChange={(e) => updateConfig("cameraZoom", Number(e.target.value))}
                  />
                </div>
              </div>
            )}
          </div>
        </aside>

        <main className="canvas-wrapper">
          <Canvas
            shadows
            dpr={[1, 2]}
            camera={{ position: [0, 6.4, 5.0], fov: 36 }}
            gl={{ antialias: true, preserveDrawingBuffer: true }}
            onCreated={(state) => {
              glStateRef.current = state;
            }}
          >
            <SnowScene
              config={config}
              onSelectPosition={handleSelectSnowPosition}
            />
          </Canvas>
          <div className="guide-overlay">
            🖱️ 눈밭 클릭: 선택 글자 위치 이동 · 좌클릭 드래그: 회전 · 휠: 확대/축소 · 우클릭 드래그: 이동
          </div>
        </main>
      </div>
    </div>
  );
}