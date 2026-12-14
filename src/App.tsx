import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PRESET_BUILDS, PART_METADATA } from './data/presets';
import { evaluateCompatibility } from './engine/compatibility';
import {
  ASSEMBLY_STEPS,
  estimateThermalProfile,
  getAssemblyProgress,
  getNextAssemblyStep,
} from './engine/phase2';
import {
  createSavedBuildRecord,
  DEFAULT_APPEARANCE,
  loadSavedBuildsFromStorage,
  persistSavedBuildsToStorage,
  resolveBuildComponentsFromIds,
  SavedBuildRecord,
  StudioAppearance,
} from './engine/phase3';
import {
  BuildComponents,
  BuildPreset,
  CameraPreset,
  PartId,
  PowerState,
} from './types/pc';
import { PCStudioScene } from './three/PCStudioScene';
import { HardwareSoundEngine } from './audio/soundEngine';
import { StudioDock } from './components/StudioDock';
import { PresetsDrawer } from './components/PresetsDrawer';
import { CompatibilityDrawer } from './components/CompatibilityDrawer';
import { GuidedAssemblyPanel } from './components/GuidedAssemblyPanel';
import { ThermalLegendHud } from './components/ThermalLegendHud';
import { CompareDrawer } from './components/CompareDrawer';
import { StudioCustomizeDrawer } from './components/StudioCustomizeDrawer';
import { PrintQuotationSheet } from './components/PrintQuotationSheet';
import { AdvisorBenchmarkDrawer } from './components/AdvisorBenchmarkDrawer';

// Default to SET-19 (75,000 THB Ryzen 7 9700X + RX 9070 XT + AIO 360mm) for a rich showcase on load
const DEFAULT_PRESET = PRESET_BUILDS[18];

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<PCStudioScene | null>(null);
  const soundRef = useRef<HardwareSoundEngine | null>(null);
  const bootTimerRef = useRef<number | null>(null);

  const [activePreset, setActivePreset] = useState<BuildPreset>(DEFAULT_PRESET);
  const [components, setComponents] = useState<BuildComponents>(DEFAULT_PRESET.components);
  const [isCustomized, setIsCustomized] = useState(false);

  const [explodePct, setExplodePct] = useState(0);
  const [detachedParts, setDetachedParts] = useState<Set<PartId>>(() => new Set());
  const [hoveredPart, setHoveredPart] = useState<PartId | null>(null);
  const [selectedPart, setSelectedPart] = useState<PartId | null>(null);

  const [activeCamera, setActiveCamera] = useState<CameraPreset>('desk');
  const [powerState, setPowerState] = useState<PowerState>('off');
  const [muted, setMuted] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const [presetsOpen, setPresetsOpen] = useState(false);
  const [compatOpen, setCompatOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [autoTurntable, setAutoTurntable] = useState(false);
  const [comparePresetId, setComparePresetId] = useState<string>('SET-30');
  const [guidedMode, setGuidedMode] = useState(false);
  const [showAirflow, setShowAirflow] = useState(false);
  const [appearance, setAppearance] = useState<StudioAppearance>(DEFAULT_APPEARANCE);
  const [savedBuilds, setSavedBuilds] = useState<SavedBuildRecord[]>(() =>
    loadSavedBuildsFromStorage(typeof window !== 'undefined' ? window.localStorage : null)
  );
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const report = useMemo(
    () => evaluateCompatibility(components, detachedParts),
    [components, detachedParts]
  );

  const thermalProfile = useMemo(
    () => estimateThermalProfile(components, powerState),
    [components, powerState]
  );

  const guidedStep = useMemo(
    () => (guidedMode ? getNextAssemblyStep(detachedParts) : null),
    [guidedMode, detachedParts]
  );

  const guidedProgress = useMemo(
    () => getAssemblyProgress(detachedParts),
    [detachedParts]
  );

  // Store latest handlers in refs so Three.js event callbacks never trigger canvas teardown
  const togglePartRef = useRef<(partId: PartId) => void>(() => {});

  const handleInstallGuidedPart = useCallback(
    (partId: PartId) => {
      setSelectedPart(partId);
      setDetachedParts((prev) => {
        if (!prev.has(partId)) return prev;
        const next = new Set(prev);
        next.delete(partId);
        soundRef.current?.playPartToggle(true);
        const upcoming = getNextAssemblyStep(next);
        if (upcoming) {
          setBannerMessage(
            `ติดตั้ง ${PART_METADATA[partId].labelTh} แล้ว · ขั้นต่อไป: ${upcoming.titleTh}`
          );
          sceneRef.current?.focusPart(upcoming.partId);
        } else {
          setBannerMessage('ประกอบคอมพิวเตอร์ครบทั้ง 8 ชิ้นแล้ว พร้อมทดสอบเปิดเครื่อง!');
          setActiveCamera('desk');
          sceneRef.current?.setCameraPreset('desk');
        }
        return next;
      });
    },
    []
  );

  const handleTogglePart = useCallback(
    (partId: PartId) => {
      if (guidedMode && guidedStep && partId === guidedStep.partId) {
        handleInstallGuidedPart(partId);
        return;
      }

      setSelectedPart(partId);
      setDetachedParts((prev) => {
        const next = new Set(prev);
        const isCurrentlyDetached = next.has(partId);
        if (isCurrentlyDetached) {
          next.delete(partId);
          soundRef.current?.playPartToggle(true);
          setBannerMessage(`ประกอบกลับแล้ว: ${PART_METADATA[partId].labelTh}`);
        } else {
          next.add(partId);
          soundRef.current?.playPartToggle(false);
          setBannerMessage(`ถอดแยกชิ้นแล้ว: ${PART_METADATA[partId].labelTh}`);
        }
        return next;
      });
    },
    [guidedMode, guidedStep, handleInstallGuidedPart]
  );

  togglePartRef.current = handleTogglePart;

  // Mount Three.js WebGLRenderer & Audio Engine ONCE
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const sound = new HardwareSoundEngine();
    soundRef.current = sound;

    const studio = new PCStudioScene(mount, {
      onPartHover: (partId) => setHoveredPart(partId),
      onPartClick: (partId) => togglePartRef.current(partId),
      onUserOrbit: () => setAutoTurntable(false),
    });
    sceneRef.current = studio;

    return () => {
      if (bootTimerRef.current) window.clearTimeout(bootTimerRef.current);
      studio.dispose();
      sound.dispose();
      sceneRef.current = null;
      soundRef.current = null;
    };
  }, []);

  // Sync React state into the persistent Three.js scene
  useEffect(() => {
    sceneRef.current?.syncState({
      presetId: activePreset.id,
      components,
      report,
      estimatedFps2k: activePreset.estimatedFps2k,
      estimatedFps4k: activePreset.estimatedFps4k,
      explodeTarget: explodePct / 100,
      detachedParts,
      selectedPart,
      powerState,
      showAirflow,
      airflowSpeedFactor: thermalProfile.airflowSpeedFactor,
      thermalIntensity: thermalProfile.thermalIntensity,
      guidedTargetPart: guidedStep?.partId ?? null,
      appearance,
      autoTurntable,
    });
  }, [
    activePreset,
    components,
    report,
    explodePct,
    detachedParts,
    selectedPart,
    powerState,
    showAirflow,
    thermalProfile,
    guidedStep,
    appearance,
    autoTurntable,
  ]);

  // If a critical part is removed or becomes incompatible while PC is running, cut power to POST Error
  useEffect(() => {
    if ((powerState === 'running' || powerState === 'booting') && !report.canBoot) {
      if (bootTimerRef.current) {
        window.clearTimeout(bootTimerRef.current);
        bootTimerRef.current = null;
      }
      setPowerState('error');
      soundRef.current?.playPostErrorBeeps();
      setBannerMessage(`ระบบตัดไฟอัตโนมัติ: ${report.errors[0]?.titleTh ?? 'พบข้อขัดแย้งฮาร์ดแวร์'}`);
    }
  }, [powerState, report]);

  // Auto-dismiss transient feedback banner
  useEffect(() => {
    if (!bannerMessage) return;
    const t = window.setTimeout(() => setBannerMessage(null), 3800);
    return () => window.clearTimeout(t);
  }, [bannerMessage]);

  const handleSelectPreset = useCallback((preset: BuildPreset) => {
    if (bootTimerRef.current) {
      window.clearTimeout(bootTimerRef.current);
      bootTimerRef.current = null;
    }
    setActivePreset(preset);
    setComponents(preset.components);
    setIsCustomized(false);
    setDetachedParts(new Set());
    setGuidedMode(false);
    if (powerState === 'error') setPowerState('off');
    soundRef.current?.playPartToggle(true);
    setBannerMessage(`โหลดชุดสเปค ${preset.id}: ${preset.components.cpu.name} + ${preset.components.gpu.name}`);
    setPresetsOpen(false);
    setCompareOpen(false);
  }, [powerState]);

  const handleUpdateComponent = useCallback(
    <K extends keyof BuildComponents>(key: K, value: BuildComponents[K]) => {
      setComponents((prev) => ({ ...prev, [key]: value }));
      setIsCustomized(true);
      soundRef.current?.playPartToggle(true);
    },
    []
  );

  const handleResetToPreset = useCallback(() => {
    setComponents(activePreset.components);
    setIsCustomized(false);
    setDetachedParts(new Set());
    soundRef.current?.playPartToggle(true);
  }, [activePreset]);

  const handleExplodeAll = useCallback(() => {
    setExplodePct(100);
    soundRef.current?.playExplodeSweep(true);
    setBannerMessage('แยกชิ้นส่วนทั้งหมด (Exploded View 100%)');
  }, []);

  const handleAssembleAll = useCallback(() => {
    setExplodePct(0);
    setDetachedParts(new Set());
    if (powerState === 'error') setPowerState('off');
    soundRef.current?.playExplodeSweep(false);
    setBannerMessage('ประกอบชิ้นส่วนทั้งหมดเข้าเคสเรียบร้อย');
  }, [powerState]);

  const handleSelectCamera = useCallback((cam: CameraPreset) => {
    setAutoTurntable(false);
    setActiveCamera(cam);
    sceneRef.current?.setCameraPreset(cam);
  }, []);

  const handleFocusPart = useCallback((partId: PartId) => {
    setSelectedPart(partId);
    sceneRef.current?.focusPart(partId);
  }, []);

  const handleTogglePower = useCallback(() => {
    if (bootTimerRef.current) {
      window.clearTimeout(bootTimerRef.current);
      bootTimerRef.current = null;
    }

    if (powerState === 'running' || powerState === 'booting') {
      setPowerState('off');
      soundRef.current?.stopFanLoop(true);
      setBannerMessage('ปิดเครื่องคอมพิวเตอร์แล้ว');
      return;
    }

    // Validate 4-axis compatibility & physical assembly before booting!
    if (!report.canBoot) {
      setPowerState('error');
      soundRef.current?.playPostErrorBeeps();
      setActiveCamera('desk');
      sceneRef.current?.setCameraPreset('desk');
      setBannerMessage(`POST Error (${report.postErrorCode}): ${report.errors[0]?.titleTh}`);
      return;
    }

    // Boot cleanly!
    setPowerState('booting');
    soundRef.current?.playPowerOnSequence();
    setBannerMessage('กำลังบูตระบบ BIOS / POST และเปิดหน้าจอแสดงผล...');
    bootTimerRef.current = window.setTimeout(() => {
      setPowerState('running');
      setBannerMessage('เปิดเครื่องสำเร็จ — หน้าจอกำลังรัน 3D Benchmark พร้อมระบบระบายความร้อน');
      bootTimerRef.current = null;
    }, 2200);
  }, [powerState, report]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleGuidedMode = useCallback(() => {
    setGuidedMode((prev) => {
      const next = !prev;
      if (next) {
        if (bootTimerRef.current) {
          window.clearTimeout(bootTimerRef.current);
          bootTimerRef.current = null;
        }
        if (powerState === 'running' || powerState === 'booting') {
          setPowerState('off');
          soundRef.current?.stopFanLoop(false);
        }
        setPresetsOpen(false);
        setCompatOpen(false);
        setCompareOpen(false);
        setStudioOpen(false);
        setAdvisorOpen(false);
        setExplodePct(0);
        setDetachedParts(new Set(ASSEMBLY_STEPS.map((s) => s.partId)));
        setActiveCamera('inside');
        sceneRef.current?.setCameraPreset('inside');
        soundRef.current?.playExplodeSweep(true);
        setBannerMessage('เริ่มโหมดฝึกประกอบทีละขั้นตอน — ติดตั้งตามลำดับวิศวกรรมทั้ง 8 ชิ้น');
      } else {
        setBannerMessage('ออกจากโหมดฝึกประกอบแล้ว');
      }
      return next;
    });
  }, [powerState]);

  const handleToggleAirflow = useCallback(() => {
    setShowAirflow((prev) => {
      const next = !prev;
      if (next) {
        setActiveCamera('inside');
        sceneRef.current?.setCameraPreset('inside');
        setBannerMessage('เปิดจำลองทิศทางลม 3 มิติ (ลมเย็นเข้าสีฟ้า → ลมร้อนออกสีแดง)');
      } else {
        setBannerMessage('ปิดการจำลองทิศทางลมแล้ว');
      }
      return next;
    });
  }, []);

  const handleOpenCompare = useCallback(() => {
    setPresetsOpen(false);
    setCompatOpen(false);
    setStudioOpen(false);
    setAdvisorOpen(false);
    setComparePresetId((prev) =>
      prev === activePreset.id
        ? activePreset.id === 'SET-30'
          ? 'SET-19'
          : 'SET-30'
        : prev
    );
    setCompareOpen(true);
  }, [activePreset.id]);

  const handleOpenStudio = useCallback(() => {
    setPresetsOpen(false);
    setCompatOpen(false);
    setCompareOpen(false);
    setAdvisorOpen(false);
    setStudioOpen(true);
  }, []);

  const handleOpenAdvisor = useCallback(() => {
    setPresetsOpen(false);
    setCompatOpen(false);
    setCompareOpen(false);
    setStudioOpen(false);
    setAdvisorOpen(true);
  }, []);

  const handleToggleTurntable = useCallback(() => {
    setAutoTurntable((prev) => {
      const next = !prev;
      setBannerMessage(
        next ? 'เปิดโหมดหมุนโชว์ 360° (ลากเมาส์เพื่อหยุดหมุนได้ทันที)' : 'หยุดการหมุนโชว์ 360° แล้ว'
      );
      return next;
    });
  }, []);

  const handleCaptureSnapshot = useCallback(() => {
    const studio = sceneRef.current;
    if (!studio) return;
    const budget = isCustomized ? report.totalPriceThb : activePreset.targetBudgetThb;
    const dataUrl = studio.captureSnapshotDataUrl({
      presetId: activePreset.id,
      specLine: `${components.cpu.name} · ${components.gpu.name} · ${components.ram.name}`,
      budgetLine: `~${budget.toLocaleString('th-TH')} THB`,
    });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `rigforge-3d-${activePreset.id.toLowerCase()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    soundRef.current?.playPartToggle(true);
    setBannerMessage(`บันทึกภาพเครื่อง 3 มิติ (${a.download}) เรียบร้อยแล้ว`);
  }, [isCustomized, report.totalPriceThb, activePreset.id, activePreset.targetBudgetThb, components]);

  const handleApplyUpgrade = useCallback(
    <K extends keyof BuildComponents>(key: K, value: BuildComponents[K], label: string) => {
      setComponents((prev) => ({ ...prev, [key]: value }));
      setIsCustomized(true);
      soundRef.current?.playPartToggle(true);
      setBannerMessage(`${label} เรียบร้อยแล้ว (อัปเดตโมเดล 3 มิติทันที)`);
    },
    []
  );

  const handleSaveCurrentBuild = useCallback(
    (customName: string) => {
      const budget = isCustomized ? report.totalPriceThb : activePreset.targetBudgetThb;
      const record = createSavedBuildRecord(
        customName,
        activePreset.id,
        components,
        budget,
        appearance
      );
      setSavedBuilds((prev) => {
        const next = [record, ...prev];
        persistSavedBuildsToStorage(window.localStorage, next);
        return next;
      });
      soundRef.current?.playPartToggle(true);
      setBannerMessage(`บันทึกสเปค “${record.name}” เรียบร้อยแล้ว`);
    },
    [isCustomized, report.totalPriceThb, activePreset, components, appearance]
  );

  const handleLoadSavedBuild = useCallback(
    (record: SavedBuildRecord) => {
      const resolved = resolveBuildComponentsFromIds(record.componentIds);
      if (!resolved) {
        setBannerMessage('ไม่สามารถโหลดรายการที่บันทึกไว้ได้เนื่องจากรหัสอุปกรณ์ไม่สมบูรณ์');
        return;
      }
      const preset = PRESET_BUILDS.find((p) => p.id === record.basePresetId) ?? PRESET_BUILDS[18];
      setActivePreset(preset);
      setComponents(resolved);
      setAppearance(record.appearance);
      setIsCustomized(true);
      setDetachedParts(new Set());
      setGuidedMode(false);
      soundRef.current?.playPartToggle(true);
      setBannerMessage(`โหลดสเปคที่บันทึกไว้: ${record.name}`);
    },
    []
  );

  const handleDeleteSavedBuild = useCallback((id: string) => {
    setSavedBuilds((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistSavedBuildsToStorage(window.localStorage, next);
      return next;
    });
    setBannerMessage('ลบรายการสเปคที่บันทึกไว้ออกแล้ว');
  }, []);

  const handleImportBuild = useCallback(
    (
      buildName: string,
      basePreset: BuildPreset,
      importedComponents: BuildComponents,
      importedAppearance: StudioAppearance
    ) => {
      setActivePreset(basePreset);
      setComponents(importedComponents);
      setAppearance(importedAppearance);
      setIsCustomized(true);
      setDetachedParts(new Set());
      setGuidedMode(false);
      soundRef.current?.playPartToggle(true);
      setBannerMessage(`นำเข้าสเปค “${buildName}” เข้าสู่ 3 มิติเรียบร้อย`);
    },
    []
  );

  // Keyboard shortcuts: H = collapse HUD, E = explode/assemble, P = power test
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'h' || e.key === 'H') setDockCollapsed((v) => !v);
      if (e.key === 'e' || e.key === 'E') {
        if (explodePct > 50) handleAssembleAll();
        else handleExplodeAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [explodePct, handleAssembleAll, handleExplodeAll]);

  const displayBudget = isCustomized ? report.totalPriceThb : activePreset.targetBudgetThb;

  return (
    <>
      <PrintQuotationSheet
        activePreset={activePreset}
        components={components}
        report={report}
        displayBudgetThb={displayBudget}
        appearance={appearance}
      />
      <main
        className="relative w-full h-full overflow-hidden bg-[#0b0e14] select-none print:hidden"
        data-testid="pc-builder-studio"
        data-preset={activePreset.id}
        data-power={powerState}
        data-exploded={explodePct}
        data-detached-count={detachedParts.size}
        data-compatible={report.isCompatible ? 'true' : 'false'}
        data-cooler-type={components.cooler.type}
        data-gpu-tier={components.gpu.visualTier}
        data-airflow={showAirflow ? 'true' : 'false'}
        data-guided={guidedMode ? 'true' : 'false'}
        data-guided-installed={guidedProgress.installedCount}
        data-rgb-theme={appearance.rgbTheme}
        data-case-finish={appearance.caseFinish}
        data-saved-count={savedBuilds.length}
        data-turntable={autoTurntable ? 'true' : 'false'}
      >
      {/* Dedicated Isolated WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="threejs-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {/* Minimal Top-Left Identity & Active Spec Readout (Zero Pills, Zero Pulsing Dots) */}
      <header className="fixed top-4 left-5 z-20 pointer-events-none max-w-[min(640px,88vw)]">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-lg sm:text-xl font-bold tracking-wider text-slate-100 whitespace-nowrap">
            RIGFORGE 3D
          </h1>
          <span className="font-mono-num text-xs font-semibold text-amber-400 whitespace-nowrap">
            {activePreset.id}
          </span>
          <span className="font-mono-num text-xs text-slate-300 whitespace-nowrap">
            ~{displayBudget.toLocaleString('th-TH')} ฿
          </span>
        </div>

        <div className="mt-1 flex items-center gap-2 text-xs text-slate-300 flex-wrap">
          <span className="font-medium text-slate-100">{components.cpu.name}</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span>{components.gpu.name}</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span>{components.ram.name}</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span
            className={
              powerState === 'running'
                ? 'text-emerald-400 font-medium'
                : powerState === 'error'
                  ? 'text-rose-400 font-medium'
                  : 'text-slate-400'
            }
          >
            {powerState === 'running'
              ? `กำลังทำงาน · ~${activePreset.estimatedFps2k} FPS (2K)`
              : powerState === 'booting'
                ? 'กำลังตรวจสอบ POST / บูตเครื่อง'
                : powerState === 'error'
                  ? `POST Error (${report.postErrorCode})`
                  : report.canBoot
                    ? 'พร้อมทดสอบเปิดเครื่อง'
                    : `พบข้อขัดแย้ง ${report.errors.length} รายการ`}
          </span>
        </div>

        <p className="mt-1 text-[11px] text-slate-400">
          ลากเมาส์เพื่อหมุน 360° · เลื่อนลูกกลิ้งเพื่อซูม · คลิกชิ้นส่วนในเคสเพื่อถอด/ประกอบ
        </p>
      </header>

      {/* Subtle Action Feedback Banner (Top-Center so it never overlaps right-side HUD panels) */}
      {bannerMessage && (
        <div className="fixed top-4 inset-x-0 z-20 flex justify-center px-4 pointer-events-none">
          <div
            role="status"
            aria-live="polite"
            className="px-3.5 py-2 rounded-lg bg-[#0e131d]/95 border border-white/12 text-xs text-slate-100 max-w-md shadow-xl"
          >
            {bannerMessage}
          </div>
        </div>
      )}

      {/* Phase 2: Floating Step-by-Step Guided Assembly Panel */}
      <GuidedAssemblyPanel
        open={guidedMode}
        currentStep={guidedStep}
        installedCount={guidedProgress.installedCount}
        totalSteps={guidedProgress.totalSteps}
        percent={guidedProgress.percent}
        isComplete={guidedProgress.isComplete}
        detachedParts={detachedParts}
        onInstallPart={handleInstallGuidedPart}
        onFocusPart={handleFocusPart}
        onFinishAll={() => {
          setDetachedParts(new Set());
          setExplodePct(0);
          soundRef.current?.playExplodeSweep(false);
          setActiveCamera('desk');
          sceneRef.current?.setCameraPreset('desk');
          setBannerMessage('ประกอบชิ้นส่วนที่เหลือทั้งหมดเรียบร้อย พร้อมทดสอบเปิดเครื่อง');
        }}
        onTestBoot={() => {
          setGuidedMode(false);
          handleTogglePower();
        }}
        onClose={() => setGuidedMode(false)}
      />

      {/* Phase 2: Floating Thermal & Airflow Telemetry HUD */}
      <ThermalLegendHud
        visible={showAirflow}
        offsetForGuided={guidedMode}
        thermal={thermalProfile}
        powerState={powerState}
        onClose={() => setShowAirflow(false)}
      />

      {/* Unified Collapsible Bottom Control Dock */}
      <StudioDock
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((v) => !v)}
        explodePct={explodePct}
        onExplodeChange={setExplodePct}
        onExplodeAll={handleExplodeAll}
        onAssembleAll={handleAssembleAll}
        detachedParts={detachedParts}
        onTogglePart={handleTogglePart}
        onFocusPart={handleFocusPart}
        activeCamera={activeCamera}
        onSelectCamera={handleSelectCamera}
        autoTurntable={autoTurntable}
        onToggleTurntable={handleToggleTurntable}
        powerState={powerState}
        onTogglePower={handleTogglePower}
        muted={muted}
        onToggleMute={handleToggleMute}
        onOpenPresets={() => {
          setCompatOpen(false);
          setCompareOpen(false);
          setStudioOpen(false);
          setAdvisorOpen(false);
          setPresetsOpen(true);
        }}
        onOpenCompatibility={() => {
          setPresetsOpen(false);
          setCompareOpen(false);
          setStudioOpen(false);
          setAdvisorOpen(false);
          setCompatOpen(true);
        }}
        onOpenCompare={handleOpenCompare}
        onOpenStudio={handleOpenStudio}
        onOpenAdvisor={handleOpenAdvisor}
        savedCount={savedBuilds.length}
        guidedMode={guidedMode}
        onToggleGuidedMode={handleToggleGuidedMode}
        showAirflow={showAirflow}
        onToggleAirflow={handleToggleAirflow}
        errorCount={report.errors.length}
        warningCount={report.warnings.length}
        hoveredPart={hoveredPart}
      />

      {/* Slide-Over Drawers (Only visible when explicitly opened) */}
      <PresetsDrawer
        open={presetsOpen}
        presets={PRESET_BUILDS}
        activePresetId={activePreset.id}
        onSelectPreset={handleSelectPreset}
        onClose={() => setPresetsOpen(false)}
      />

      <CompatibilityDrawer
        open={compatOpen}
        presetId={activePreset.id}
        components={components}
        report={report}
        isCustomized={isCustomized}
        onUpdateComponent={handleUpdateComponent}
        onResetToPreset={handleResetToPreset}
        onClose={() => setCompatOpen(false)}
      />

      <CompareDrawer
        open={compareOpen}
        activePreset={activePreset}
        activeComponents={components}
        activeBudgetThb={displayBudget}
        isCustomized={isCustomized}
        presets={PRESET_BUILDS}
        comparePresetId={comparePresetId}
        onChangeComparePreset={setComparePresetId}
        onSwitchToPreset={handleSelectPreset}
        onClose={() => setCompareOpen(false)}
      />

      <StudioCustomizeDrawer
        open={studioOpen}
        activePreset={activePreset}
        components={components}
        report={report}
        displayBudgetThb={displayBudget}
        powerState={powerState}
        appearance={appearance}
        onChangeAppearance={(next) => {
          setAppearance(next);
          soundRef.current?.playPartToggle(true);
        }}
        savedBuilds={savedBuilds}
        onSaveCurrentBuild={handleSaveCurrentBuild}
        onLoadSavedBuild={handleLoadSavedBuild}
        onDeleteSavedBuild={handleDeleteSavedBuild}
        onImportBuild={handleImportBuild}
        onTogglePower={handleTogglePower}
        onNotify={setBannerMessage}
        onClose={() => setStudioOpen(false)}
      />

      <AdvisorBenchmarkDrawer
        open={advisorOpen}
        activePreset={activePreset}
        components={components}
        autoTurntable={autoTurntable}
        onToggleTurntable={handleToggleTurntable}
        onCaptureSnapshot={handleCaptureSnapshot}
        onSelectPreset={(preset) => {
          handleSelectPreset(preset);
          setAdvisorOpen(false);
        }}
        onApplyUpgrade={handleApplyUpgrade}
        onClose={() => setAdvisorOpen(false)}
      />
      </main>
    </>
  );
}
