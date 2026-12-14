import React, { useState } from 'react';
import {
  ArrowRightLeft,
  ChevronDown,
  ChevronUp,
  Gauge,
  GraduationCap,
  Layers,
  Minimize2,
  Palette,
  Power,
  RotateCw,
  Volume2,
  VolumeX,
  Cpu,
  Sliders,
  Wind,
  Wrench,
  Camera,
} from 'lucide-react';
import { CameraPreset, PartId, PowerState } from '../types/pc';
import { PART_METADATA } from '../data/presets';

interface StudioDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  explodePct: number;
  onExplodeChange: (pct: number) => void;
  onExplodeAll: () => void;
  onAssembleAll: () => void;
  detachedParts: ReadonlySet<PartId>;
  onTogglePart: (partId: PartId) => void;
  onFocusPart: (partId: PartId) => void;
  activeCamera: CameraPreset;
  onSelectCamera: (preset: CameraPreset) => void;
  autoTurntable: boolean;
  onToggleTurntable: () => void;
  powerState: PowerState;
  onTogglePower: () => void;
  muted: boolean;
  onToggleMute: () => void;
  onOpenPresets: () => void;
  onOpenCompatibility: () => void;
  onOpenCompare: () => void;
  onOpenStudio: () => void;
  onOpenAdvisor: () => void;
  savedCount: number;
  guidedMode: boolean;
  onToggleGuidedMode: () => void;
  showAirflow: boolean;
  onToggleAirflow: () => void;
  errorCount: number;
  warningCount: number;
  hoveredPart: PartId | null;
}

const PART_ORDER: PartId[] = [
  'glass_panel',
  'gpu',
  'cooler',
  'ram',
  'cpu',
  'ssd',
  'psu',
  'motherboard',
];

const CAMERA_LABELS: Array<{ id: CameraPreset; label: string }> = [
  { id: 'desk', label: 'โต๊ะคอม' },
  { id: 'inside', label: 'ภายในเคส' },
  { id: 'monitor', label: 'หน้าจอ' },
  { id: 'top', label: 'มุมบน' },
];

export const StudioDock: React.FC<StudioDockProps> = ({
  collapsed,
  onToggleCollapse,
  explodePct,
  onExplodeChange,
  onExplodeAll,
  onAssembleAll,
  detachedParts,
  onTogglePart,
  onFocusPart,
  activeCamera,
  onSelectCamera,
  autoTurntable,
  onToggleTurntable,
  powerState,
  onTogglePower,
  muted,
  onToggleMute,
  onOpenPresets,
  onOpenCompatibility,
  onOpenCompare,
  onOpenStudio,
  onOpenAdvisor,
  savedCount,
  guidedMode,
  onToggleGuidedMode,
  showAirflow,
  onToggleAirflow,
  errorCount,
  warningCount,
  hoveredPart,
}) => {
  const [partsMenuOpen, setPartsMenuOpen] = useState(false);

  const isRunningOrBooting = powerState === 'running' || powerState === 'booting';

  return (
    <div className="fixed bottom-4 inset-x-0 z-30 flex justify-center px-2.5 pointer-events-none print:hidden">
      <div
        className="w-full max-w-[1416px] flex flex-col items-center pointer-events-none"
        style={{
          transform: collapsed ? 'translateY(calc(100% - 28px))' : 'translateY(0)',
          transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        {/* Subtle interactive hover hint when hovering a 3D PC part */}
        {!collapsed && hoveredPart && (
          <div className="mb-2 px-3 py-1.5 rounded-md bg-[#0e131d]/95 border border-white/10 text-xs text-slate-200 pointer-events-none">
            คลิกเพื่อ{detachedParts.has(hoveredPart) ? 'ประกอบกลับ' : 'ถอดออก'}:{' '}
            <span className="font-semibold text-amber-400">
              {PART_METADATA[hoveredPart].labelTh}
            </span>
          </div>
        )}

      {/* Individual Parts Disassembly Popover */}
      {!collapsed && partsMenuOpen && (
        <div
          role="region"
          aria-label="ถอดประกอบรายชิ้นส่วน"
          className="mb-2 w-full max-w-[680px] p-3.5 rounded-xl bg-[#0e131d]/95 border border-white/12 shadow-2xl pointer-events-auto"
        >
          <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-white/10">
            <span className="text-xs font-semibold text-slate-200">
              ถอด / ประกอบแยกชิ้นส่วน ({PART_ORDER.length - detachedParts.size}/{PART_ORDER.length}{' '}
              ติดตั้งอยู่)
            </span>
            <button
              type="button"
              onClick={() => setPartsMenuOpen(false)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              ปิด
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PART_ORDER.map((id) => {
              const detached = detachedParts.has(id);
              const meta = PART_METADATA[id];
              return (
                <div
                  key={id}
                  className={`p-2 rounded-lg border transition-colors ${
                    detached
                      ? 'bg-amber-500/10 border-amber-500/40'
                      : 'bg-[#151c29] border-white/[0.08]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onFocusPart(id)}
                    className="text-left w-full text-xs font-medium text-slate-100 hover:text-amber-300 truncate block cursor-pointer"
                  >
                    {meta.labelTh}
                  </button>
                  <div className="mt-1.5 flex items-center justify-between gap-1">
                    <span
                      className={`text-[11px] ${
                        detached ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    >
                      {detached ? 'ถอดออกแล้ว' : 'ประกอบอยู่'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTogglePart(id)}
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors whitespace-nowrap cursor-pointer ${
                        detached
                          ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                          : 'bg-white/10 text-slate-200 hover:bg-white/20'
                      }`}
                    >
                      {detached ? 'ใส่กลับ' : 'ถอดออก'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Collapse / Expand Handle (Zen Mode) */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label={collapsed ? 'แสดงแถบควบคุม' : 'ซ่อนแถบควบคุม'}
        className="pointer-events-auto px-3.5 py-1 rounded-t-lg bg-[#0e131d]/95 border border-b-0 border-white/12 text-[11px] font-medium text-slate-300 hover:text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            แสดงแถบควบคุม
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            ซ่อนแถบควบคุม
          </>
        )}
      </button>

      {/* Main Unified Bottom Control Bar (Zero backdrop-blur for fast WebGL) */}
      <div className="pointer-events-auto w-full px-2 py-2 rounded-xl bg-[#0e131d]/95 border border-white/12 shadow-2xl flex flex-wrap xl:flex-nowrap items-center justify-between gap-1">
        {/* Zone 1: Configurator, Advisor, Compare & Studio Drawers */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onOpenPresets}
            className="h-9 px-2 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Cpu className="w-3.5 h-3.5 text-amber-400" />
            สเปค 30 ชุด
          </button>

          <button
            type="button"
            onClick={onOpenAdvisor}
            className="h-9 px-2 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-emerald-500/30 text-xs font-medium text-slate-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Gauge className="w-3.5 h-3.5 text-emerald-400" />
            จัดสเปค/FPS
          </button>

          <button
            type="button"
            onClick={onOpenCompatibility}
            className={`h-9 px-2 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              errorCount > 0
                ? 'bg-rose-950/70 border-rose-500/50 text-rose-200 hover:bg-rose-900/70'
                : warningCount > 0
                  ? 'bg-amber-950/60 border-amber-500/40 text-amber-200 hover:bg-amber-900/60'
                  : 'bg-[#161e2e] hover:bg-[#1e293d] border-white/10 text-slate-100'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-amber-400" />
            ตรวจสเปค
            {errorCount > 0 && (
              <span className="font-mono-num text-[11px] font-semibold text-rose-300">
                ({errorCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenCompare}
            className="h-9 px-2 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-sky-400" />
            เทียบสเปค
          </button>

          <button
            type="button"
            onClick={onOpenStudio}
            className="h-9 px-2 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-amber-500/30 text-xs font-medium text-slate-100 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-amber-400" />
            แต่งไฟ/บันทึก{savedCount > 0 ? ` (${savedCount})` : ''}
          </button>
        </div>

        {/* Zone 2: Explode / Assemble / Guided Mode / Thermal Airflow */}
        <div className="flex items-center gap-1 flex-wrap xl:flex-nowrap">
          <button
            type="button"
            onClick={onExplodeAll}
            className={`h-9 px-2 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              explodePct >= 95
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                : 'bg-[#161e2e] hover:bg-[#1e293d] border-white/10 text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            แยกทั้งหมด
          </button>

          <button
            type="button"
            onClick={onAssembleAll}
            className={`h-9 px-2 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              explodePct === 0 && detachedParts.size === 0
                ? 'bg-white/10 border-white/20 text-white'
                : 'bg-[#161e2e] hover:bg-[#1e293d] border-white/10 text-slate-200'
            }`}
          >
            <Minimize2 className="w-3.5 h-3.5" />
            รวมทั้งหมด
          </button>

          <div className="hidden 2xl:flex items-center gap-1.5 px-1">
            <input
              type="range"
              min={0}
              max={100}
              value={explodePct}
              onChange={(e) => onExplodeChange(Number(e.target.value))}
              aria-label="ระดับการแยกชิ้นส่วน"
              className="studio-range w-16"
            />
            <span className="font-mono-num text-[11px] text-slate-400 w-7 text-right">
              {explodePct}%
            </span>
          </div>

          <button
            type="button"
            onClick={() => setPartsMenuOpen((v) => !v)}
            aria-expanded={partsMenuOpen}
            className={`h-9 px-2 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              partsMenuOpen || detachedParts.size > 0
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-[#161e2e] hover:bg-[#1e293d] border-white/10 text-slate-200'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            แยกชิ้น{detachedParts.size > 0 ? ` (${detachedParts.size})` : ''}
          </button>

          <button
            type="button"
            onClick={onToggleGuidedMode}
            aria-pressed={guidedMode}
            className={`h-9 px-2 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              guidedMode
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                : 'bg-[#161e2e] hover:bg-[#1e293d] border-white/10 text-slate-200'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5 text-amber-400" />
            ฝึกประกอบ
          </button>

          <button
            type="button"
            onClick={onToggleAirflow}
            aria-pressed={showAirflow}
            className={`h-9 px-2 rounded-lg border text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              showAirflow
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                : 'bg-[#161e2e] hover:bg-[#1e293d] border-white/10 text-slate-200'
            }`}
          >
            <Wind className="w-3.5 h-3.5 text-sky-400" />
            ทิศทางลม
          </button>
        </div>

        {/* Zone 3: Camera Views + Sound + Test Boot Power Button */}
        <div className="flex items-center gap-1.5">
          <div
            role="group"
            aria-label="มุมกล้อง 3 มิติ"
            className="hidden lg:flex items-center p-0.5 rounded-lg bg-[#141a26] border border-white/[0.08]"
          >
            <Camera className="w-3.5 h-3.5 text-slate-500 mx-1 shrink-0" />
            {CAMERA_LABELS.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => onSelectCamera(cam.id)}
                className={`px-1.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeCamera === cam.id && !autoTurntable
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {cam.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onToggleTurntable}
              aria-pressed={autoTurntable}
              aria-label="หมุนโชว์ 360 องศา"
              title="หมุนโชว์ 360°"
              className={`px-1.5 py-1 text-[11px] font-medium rounded-md transition-colors inline-flex items-center gap-0.5 whitespace-nowrap cursor-pointer ${
                autoTurntable
                  ? 'bg-amber-500/25 text-amber-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <RotateCw className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'เปิดเสียงประกอบ' : 'ปิดเสียงประกอบ'}
            className="h-9 w-9 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-white/10 text-slate-300 hover:text-white inline-flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onTogglePower}
            className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isRunningOrBooting
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : powerState === 'error'
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {powerState === 'booting'
              ? 'กำลังบูต...'
              : powerState === 'running'
                ? 'ปิดเครื่อง'
                : powerState === 'error'
                  ? 'ทดสอบใหม่'
                  : 'ทดสอบเปิดเครื่อง'}
          </button>
        </div>
      </div>
      </div>
    </div>
  );
};
