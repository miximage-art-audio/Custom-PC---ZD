import React from 'react';
import {
  CheckCircle2,
  Crosshair,
  FastForward,
  Power,
  Wrench,
  X,
} from 'lucide-react';
import { AssemblyStep, ASSEMBLY_STEPS } from '../engine/phase2';
import { PartId } from '../types/pc';

interface GuidedAssemblyPanelProps {
  open: boolean;
  currentStep: AssemblyStep | null;
  installedCount: number;
  totalSteps: number;
  percent: number;
  isComplete: boolean;
  detachedParts: ReadonlySet<PartId>;
  onInstallPart: (partId: PartId) => void;
  onFocusPart: (partId: PartId) => void;
  onFinishAll: () => void;
  onTestBoot: () => void;
  onClose: () => void;
}

export const GuidedAssemblyPanel: React.FC<GuidedAssemblyPanelProps> = ({
  open,
  currentStep,
  installedCount,
  totalSteps,
  percent,
  isComplete,
  detachedParts,
  onInstallPart,
  onFocusPart,
  onFinishAll,
  onTestBoot,
  onClose,
}) => {
  if (!open) return null;

  return (
    <aside
      role="region"
      aria-label="โหมดฝึกประกอบคอมพิวเตอร์ทีละขั้นตอน"
      data-testid="guided-assembly-panel"
      className="fixed top-4 right-5 z-30 w-[356px] max-w-[calc(100vw-2.5rem)] rounded-xl bg-[#0e131d]/95 border border-amber-500/35 shadow-2xl overflow-hidden"
    >
      {/* Header & Progress */}
      <div className="px-4 py-3 border-b border-white/10">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="font-display text-sm font-semibold tracking-wide text-slate-100">
              โหมดฝึกประกอบทีละขั้นตอน
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ออกจากโหมดฝึกประกอบ"
            className="w-7 h-7 rounded-md hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
          <span className="font-mono-num">
            ความคืบหน้า {installedCount}/{totalSteps} ชิ้นส่วน
          </span>
          <span className="font-mono-num text-amber-400 font-semibold">{percent}%</span>
        </div>
        <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-amber-400 transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Active Step Body or Completion State */}
      <div className="p-4">
        {isComplete || !currentStep ? (
          <div>
            <div className="flex items-center gap-2 text-emerald-400">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <h3 className="text-sm font-semibold">ประกอบคอมพิวเตอร์ครบทั้ง 8 ขั้นตอนแล้ว</h3>
            </div>
            <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
              ติดตั้งฮาร์ดแวร์หลักและปิดกระจกข้างเรียบร้อย พร้อมตรวจสอบ POST และทดสอบเปิดเครื่องบนหน้าจอ 3 มิติ
            </p>
            <div className="mt-4 flex items-center gap-2">
              <button
                type="button"
                onClick={onTestBoot}
                className="flex-1 h-9 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Power className="w-3.5 h-3.5" />
                ทดสอบเปิดเครื่องทันที
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-white/10 text-xs font-medium text-slate-200 whitespace-nowrap transition-colors cursor-pointer"
              >
                เสร็จสิ้น
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono-num text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                ขั้นตอนที่ {currentStep.stepNumber} จาก {totalSteps}
              </span>
              <span className="text-[11px] text-slate-400">
                คลิกชิ้นส่วนวงแหวนสีส้มใน 3D ได้
              </span>
            </div>

            <h3 className="mt-1 text-sm font-semibold text-slate-100">
              {currentStep.titleTh}
            </h3>

            <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
              {currentStep.instructionTh}
            </p>

            <div className="mt-3 p-2.5 rounded-lg bg-[#141a26] border border-white/[0.08]">
              <div className="text-[11px] font-semibold text-sky-400">
                เคล็ดลับวิศวกรฮาร์ดแวร์
              </div>
              <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
                {currentStep.engineeringTipTh}
              </p>
            </div>

            {/* Primary Step Controls */}
            <div className="mt-3.5 flex items-center gap-2">
              <button
                type="button"
                data-testid="guided-install-btn"
                onClick={() => onInstallPart(currentStep.partId)}
                className="flex-1 h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
              >
                ติดตั้งชิ้นนี้
              </button>
              <button
                type="button"
                onClick={() => onFocusPart(currentStep.partId)}
                aria-label="โฟกัสตำแหน่งชิ้นส่วนนี้"
                className="h-9 px-2.5 rounded-lg bg-[#161e2e] hover:bg-[#1e293d] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1 whitespace-nowrap transition-colors cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                โฟกัส
              </button>
            </div>

            {/* Compact Step Sequence Checklist */}
            <div className="mt-3 pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {ASSEMBLY_STEPS.map((s) => {
                  const done = !detachedParts.has(s.partId);
                  const active = currentStep.partId === s.partId;
                  return (
                    <span
                      key={s.partId}
                      title={`${s.stepNumber}. ${s.titleTh}`}
                      className={`h-1.5 rounded-full transition-all ${
                        active
                          ? 'w-5 bg-amber-400'
                          : done
                            ? 'w-2.5 bg-emerald-400'
                            : 'w-2.5 bg-slate-700'
                      }`}
                    />
                  );
                })}
              </div>
              <button
                type="button"
                onClick={onFinishAll}
                className="text-[11px] text-slate-400 hover:text-slate-100 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <FastForward className="w-3 h-3" />
                ประกอบที่เหลือทั้งหมด
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
