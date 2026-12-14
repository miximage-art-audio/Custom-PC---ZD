import React, { useMemo } from 'react';
import { ArrowRightLeft, ArrowUpRight, X } from 'lucide-react';
import { BuildComponents, BuildPreset } from '../types/pc';
import { compareBuilds, estimateThermalProfile } from '../engine/phase2';

interface CompareDrawerProps {
  open: boolean;
  activePreset: BuildPreset;
  activeComponents: BuildComponents;
  activeBudgetThb: number;
  isCustomized: boolean;
  presets: BuildPreset[];
  comparePresetId: string;
  onChangeComparePreset: (presetId: string) => void;
  onSwitchToPreset: (preset: BuildPreset) => void;
  onClose: () => void;
}

function formatSigned(value: number, unit: string): string {
  if (value === 0) return `เท่ากัน (0 ${unit})`;
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toLocaleString('th-TH')} ${unit}`;
}

export const CompareDrawer: React.FC<CompareDrawerProps> = ({
  open,
  activePreset,
  activeComponents,
  activeBudgetThb,
  isCustomized,
  presets,
  comparePresetId,
  onChangeComparePreset,
  onSwitchToPreset,
  onClose,
}) => {
  const rightPreset = useMemo(
    () => presets.find((p) => p.id === comparePresetId) ?? presets[presets.length - 1],
    [presets, comparePresetId]
  );

  const comparison = useMemo(
    () =>
      compareBuilds(
        {
          components: activeComponents,
          budgetThb: activeBudgetThb,
          estimatedFps1080p: activePreset.estimatedFps1080p,
          estimatedFps2k: activePreset.estimatedFps2k,
          estimatedFps4k: activePreset.estimatedFps4k,
        },
        rightPreset
      ),
    [activeComponents, activeBudgetThb, activePreset, rightPreset]
  );

  const leftThermal = useMemo(
    () => estimateThermalProfile(activeComponents, 'running'),
    [activeComponents]
  );
  const rightThermal = useMemo(
    () => estimateThermalProfile(rightPreset.components, 'running'),
    [rightPreset]
  );

  if (!open) return null;

  const fpsRows = [
    {
      label: '1080p Full HD',
      left: activePreset.estimatedFps1080p,
      right: rightPreset.estimatedFps1080p,
      diff: comparison.fps1080pDiff,
    },
    {
      label: '1440p (2K)',
      left: activePreset.estimatedFps2k,
      right: rightPreset.estimatedFps2k,
      diff: comparison.fps2kDiff,
    },
    {
      label: '2160p (4K)',
      left: activePreset.estimatedFps4k,
      right: rightPreset.estimatedFps4k,
      diff: comparison.fps4kDiff,
    },
  ];

  const maxFps = Math.max(
    180,
    activePreset.estimatedFps1080p,
    rightPreset.estimatedFps1080p
  );

  const specRows: Array<{ label: string; left: string; right: string }> = [
    { label: 'CPU', left: activeComponents.cpu.name, right: rightPreset.components.cpu.name },
    {
      label: 'เมนบอร์ด',
      left: `${activeComponents.motherboard.name} (${activeComponents.motherboard.socket})`,
      right: `${rightPreset.components.motherboard.name} (${rightPreset.components.motherboard.socket})`,
    },
    {
      label: 'การ์ดจอ',
      left: `${activeComponents.gpu.name} (${activeComponents.gpu.vramGb}GB)`,
      right: `${rightPreset.components.gpu.name} (${rightPreset.components.gpu.vramGb}GB)`,
    },
    { label: 'RAM', left: activeComponents.ram.name, right: rightPreset.components.ram.name },
    { label: 'SSD', left: activeComponents.ssd.name, right: rightPreset.components.ssd.name },
    { label: 'Cooler', left: activeComponents.cooler.name, right: rightPreset.components.cooler.name },
    { label: 'PSU', left: activeComponents.psu.name, right: rightPreset.components.psu.name },
    { label: 'เคส', left: activeComponents.pcCase.name, right: rightPreset.components.pcCase.name },
  ];

  return (
    <aside
      role="dialog"
      aria-label="เปรียบเทียบสเปคคอมพิวเตอร์"
      data-testid="compare-drawer"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[540px] bg-[#0d1119] border-l border-white/10 shadow-2xl flex flex-col"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ArrowRightLeft className="w-4 h-4 text-amber-400 shrink-0" />
          <div>
            <h2 className="font-display text-base font-semibold tracking-wide text-slate-100">
              เปรียบเทียบสเปค (Side-by-Side)
            </h2>
            <p className="text-xs text-slate-400">
              เทียบประสิทธิภาพ ราคา การกินไฟ และความร้อนกับชุดสเปคอื่นในตลาดไทย
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่างเทียบสเปค"
          className="w-8 h-8 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Selector Header */}
      <div className="px-5 py-3.5 border-b border-white/10 bg-[#111622] grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-2.5 rounded-lg bg-[#161e2e] border border-amber-500/35">
          <div className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">
            สเปคปัจจุบันใน 3 มิติ {isCustomized ? '(ปรับแต่งเอง)' : ''}
          </div>
          <div className="mt-0.5 text-sm font-semibold text-slate-100 font-mono-num">
            {activePreset.id} · ~{comparison.leftPriceThb.toLocaleString('th-TH')} ฿
          </div>
          <div className="text-[11px] text-slate-400 truncate">
            {activeComponents.cpu.name} + {activeComponents.gpu.name}
          </div>
        </div>

        <div className="p-2.5 rounded-lg bg-[#161e2e] border border-sky-400/35">
          <label
            htmlFor="compare-preset-select"
            className="block text-[10px] uppercase tracking-wider text-sky-400 font-semibold"
          >
            เลือกชุดสเปคที่ต้องการเทียบ
          </label>
          <select
            id="compare-preset-select"
            value={rightPreset.id}
            onChange={(e) => onChangeComparePreset(e.target.value)}
            className="mt-1 w-full h-8 px-2 rounded-md bg-[#0e131d] border border-white/15 text-xs text-slate-100 focus:outline-none focus:border-sky-400"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id} (~{p.targetBudgetThb.toLocaleString('th-TH')} ฿) — {p.components.gpu.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Scrollable Comparison Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* 4 Key Delta Metrics */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-2.5 rounded-lg bg-[#141a26] border border-white/[0.07]">
            <div className="text-[10px] text-slate-400">ส่วนต่างงบประมาณ</div>
            <div
              className={`mt-1 font-mono-num text-xs font-semibold ${
                comparison.priceDiffThb > 0
                  ? 'text-amber-300'
                  : comparison.priceDiffThb < 0
                    ? 'text-emerald-400'
                    : 'text-slate-300'
              }`}
            >
              {formatSigned(comparison.priceDiffThb, '฿')}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[#141a26] border border-white/[0.07]">
            <div className="text-[10px] text-slate-400">เฟรมเรต 2K</div>
            <div
              className={`mt-1 font-mono-num text-xs font-semibold ${
                comparison.fps2kDiff > 0
                  ? 'text-emerald-400'
                  : comparison.fps2kDiff < 0
                    ? 'text-rose-400'
                    : 'text-slate-300'
              }`}
            >
              {comparison.fps2kDiff >= 0 ? '+' : ''}
              {comparison.fps2kDiff} FPS ({comparison.fps2kPercentDiff >= 0 ? '+' : ''}
              {comparison.fps2kPercentDiff}%)
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[#141a26] border border-white/[0.07]">
            <div className="text-[10px] text-slate-400">กำลังไฟ Full Load</div>
            <div className="mt-1 font-mono-num text-xs font-semibold text-slate-100">
              {formatSigned(comparison.wattageDiff, 'W')}
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-[#141a26] border border-white/[0.07]">
            <div className="text-[10px] text-slate-400">VRAM การ์ดจอ</div>
            <div
              className={`mt-1 font-mono-num text-xs font-semibold ${
                comparison.vramDiffGb > 0
                  ? 'text-emerald-400'
                  : comparison.vramDiffGb < 0
                    ? 'text-rose-400'
                    : 'text-slate-300'
              }`}
            >
              {formatSigned(comparison.vramDiffGb, 'GB')}
            </div>
          </div>
        </section>

        {/* Visual FPS Comparison Bars */}
        <section>
          <div className="flex items-center justify-between mb-2.5">
            <h3 className="text-xs font-semibold text-slate-200">
              เทียบประสิทธิภาพเฟรมเรตเกม (Estimated FPS)
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2 rounded-xs bg-amber-400 inline-block" />
                {activePreset.id}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2 rounded-xs bg-sky-400 inline-block" />
                {rightPreset.id}
              </span>
            </div>
          </div>

          <div className="space-y-3 p-3.5 rounded-lg bg-[#141a26] border border-white/[0.07]">
            {fpsRows.map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">{row.label}</span>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    <span className="text-amber-300">{row.left}</span>
                    {' vs '}
                    <span className="text-sky-300">{row.right} FPS</span>
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{ width: `${Math.min(100, (row.left / maxFps) * 100)}%` }}
                    />
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 rounded-full"
                      style={{ width: `${Math.min(100, (row.right / maxFps) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Thermal & Noise Estimate Comparison */}
        <section className="grid grid-cols-2 gap-2.5">
          <div className="p-3 rounded-lg bg-[#141a26] border border-white/[0.07]">
            <div className="text-[11px] font-semibold text-amber-400 font-mono-num">
              {activePreset.id} · ความร้อน Full Load
            </div>
            <div className="mt-1.5 text-xs text-slate-300 font-mono-num">
              CPU {leftThermal.cpuTempC}°C · GPU {leftThermal.gpuTempC}°C · {leftThermal.noiseDba} dBA
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono-num">
              โหลดไฟ ~{comparison.leftLoadW}W / PSU {activeComponents.psu.wattage}W
            </div>
          </div>
          <div className="p-3 rounded-lg bg-[#141a26] border border-white/[0.07]">
            <div className="text-[11px] font-semibold text-sky-400 font-mono-num">
              {rightPreset.id} · ความร้อน Full Load
            </div>
            <div className="mt-1.5 text-xs text-slate-300 font-mono-num">
              CPU {rightThermal.cpuTempC}°C · GPU {rightThermal.gpuTempC}°C · {rightThermal.noiseDba} dBA
            </div>
            <div className="mt-1 text-[11px] text-slate-400 font-mono-num">
              โหลดไฟ ~{comparison.rightLoadW}W / PSU {rightPreset.components.psu.wattage}W
            </div>
          </div>
        </section>

        {/* Full 8-Component Spec Table */}
        <section>
          <h3 className="text-xs font-semibold text-slate-200 mb-2">
            ตารางเปรียบเทียบฮาร์ดแวร์ทั้ง 8 ชิ้นส่วน
          </h3>
          <div className="rounded-lg border border-white/[0.08] overflow-hidden divide-y divide-white/[0.06]">
            {specRows.map((row) => (
              <div
                key={row.label}
                className="grid grid-cols-[78px_1fr_1fr] gap-2 px-3 py-2 text-[11px] bg-[#121723]"
              >
                <span className="text-slate-400 font-medium">{row.label}</span>
                <span className="text-slate-200">{row.left}</span>
                <span className="text-sky-200">{row.right}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Footer Switch Action */}
      <div className="px-5 py-3.5 border-t border-white/10 bg-[#0b0f17] flex items-center justify-between gap-3">
        <div className="text-xs text-slate-400">
          สนใจชุด <span className="font-mono-num text-sky-300 font-semibold">{rightPreset.id}</span>?
        </div>
        <button
          type="button"
          data-testid="compare-switch-btn"
          onClick={() => onSwitchToPreset(rightPreset)}
          className="h-9 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
        >
          สลับมาใช้สเปคนี้ใน 3 มิติ
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};
