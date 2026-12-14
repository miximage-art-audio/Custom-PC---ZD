import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Cpu,
  Gauge,
  RotateCw,
  Sliders,
  TrendingUp,
  X,
} from 'lucide-react';
import { BuildComponents, BuildPreset, Vendor } from '../types/pc';
import {
  computeBudgetAllocationPct,
  estimateRealWorldBenchmarks,
  findSafeUpgradeSuggestions,
  recommendBuildsForProfile,
  WorkloadFocus,
} from '../engine/phase4';

type AdvisorTab = 'autobuild' | 'benchmark' | 'upgrade';

interface AdvisorBenchmarkDrawerProps {
  open: boolean;
  activePreset: BuildPreset;
  components: BuildComponents;
  autoTurntable: boolean;
  onToggleTurntable: () => void;
  onCaptureSnapshot: () => void;
  onSelectPreset: (preset: BuildPreset) => void;
  onApplyUpgrade: <K extends keyof BuildComponents>(key: K, value: BuildComponents[K], label: string) => void;
  onClose: () => void;
}

const WORKLOAD_OPTIONS: Array<{ id: WorkloadFocus; labelTh: string; hintTh: string }> = [
  { id: 'gaming', labelTh: 'เกมมิ่งลื่นไหล', hintTh: 'เน้นการ์ดจอ & เฟรมเรต 2K/4K' },
  { id: 'creator_3d', labelTh: 'ตัดต่อวิดีโอ & 3D', hintTh: 'เน้นคอร์ซีพียู แรม & SSD เร็ว' },
  { id: 'local_ai', labelTh: 'Local AI / LLM', hintTh: 'เน้น VRAM การ์ดจอ & แรม 64GB' },
  { id: 'office_value', labelTh: 'ทำงานคุ้มประหยัด', hintTh: 'คุ้มงบ DDR4 ทำงานทั่วไป + เกมเบา' },
];

export const AdvisorBenchmarkDrawer: React.FC<AdvisorBenchmarkDrawerProps> = ({
  open,
  activePreset,
  components,
  autoTurntable,
  onToggleTurntable,
  onCaptureSnapshot,
  onSelectPreset,
  onApplyUpgrade,
  onClose,
}) => {
  const [tab, setTab] = useState<AdvisorTab>('autobuild');
  const [targetBudget, setTargetBudget] = useState<number>(activePreset.targetBudgetThb);
  const [workload, setWorkload] = useState<WorkloadFocus>('gaming');
  const [vendorPref, setVendorPref] = useState<'ALL' | Vendor>('ALL');
  const [enableUpscaling, setEnableUpscaling] = useState<boolean>(true);
  const [upgradeBudgetCap, setUpgradeBudgetCap] = useState<number>(25000);

  const recommendations = useMemo(
    () =>
      recommendBuildsForProfile({
        budgetThb: targetBudget,
        workload,
        vendorPreference: vendorPref,
        limit: 3,
      }),
    [targetBudget, workload, vendorPref]
  );

  const benchmarks = useMemo(
    () => estimateRealWorldBenchmarks(activePreset, components, enableUpscaling),
    [activePreset, components, enableUpscaling]
  );

  const activeAlloc = useMemo(
    () => computeBudgetAllocationPct(components),
    [components]
  );

  const upgradeSuggestions = useMemo(
    () => findSafeUpgradeSuggestions(components, upgradeBudgetCap),
    [components, upgradeBudgetCap]
  );

  if (!open) return null;

  return (
    <aside
      role="dialog"
      aria-label="ระบบจัดสเปคอัตโนมัติ เฟรมเรตเกม และแผนอัปเกรด"
      data-testid="advisor-benchmark-drawer"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[520px] bg-[#0d1119] border-l border-white/10 shadow-2xl flex flex-col print:hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Gauge className="w-4 h-4 text-amber-400 shrink-0" />
          <div>
            <h2 className="font-display text-base font-semibold tracking-wide text-slate-100">
              จัดสเปคอัตโนมัติ · เฟรมเรตเกม · แผนอัปเกรด
            </h2>
            <p className="text-xs text-slate-400">
              วิเคราะห์สัดส่วนงบ ประมาณการ FPS รายเกม และคำนวณจุดอัปเกรดที่รองรับ 100%
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่างวิเคราะห์สเปค"
          className="w-8 h-8 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick 3D Showcase Strip (Turntable + PNG Snapshot) */}
      <div className="px-5 py-2.5 border-b border-white/10 bg-[#111622] flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400">เครื่องมือสตูดิโอ 3 มิติ</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="drawer-turntable-btn"
            onClick={onToggleTurntable}
            aria-pressed={autoTurntable}
            className={`h-7 px-2.5 rounded-md border text-[11px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              autoTurntable
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                : 'bg-[#161e2e] hover:bg-[#1e293d] border-white/10 text-slate-200'
            }`}
          >
            <RotateCw className="w-3 h-3" />
            {autoTurntable ? 'กำลังหมุนโชว์ 360°' : 'หมุนโชว์ 360°'}
          </button>

          <button
            type="button"
            data-testid="drawer-snapshot-btn"
            onClick={onCaptureSnapshot}
            className="h-7 px-2.5 rounded-md bg-[#161e2e] hover:bg-[#1e293d] border border-white/10 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <Camera className="w-3 h-3 text-sky-400" />
            ถ่ายภาพ 3D (.PNG)
          </button>
        </div>
      </div>

      {/* 3 Tabs */}
      <div
        role="tablist"
        aria-label="หมวดหมู่วิเคราะห์สเปค"
        className="px-5 pt-2.5 border-b border-white/10 flex items-center gap-1 bg-[#101521]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'autobuild'}
          data-testid="advisor-tab-autobuild"
          onClick={() => setTab('autobuild')}
          className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
            tab === 'autobuild'
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          จัดสเปคตามงบ
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'benchmark'}
          data-testid="advisor-tab-benchmark"
          onClick={() => setTab('benchmark')}
          className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
            tab === 'benchmark'
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Gauge className="w-3.5 h-3.5" />
          เฟรมเรตเกม & AI
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={tab === 'upgrade'}
          data-testid="advisor-tab-upgrade"
          onClick={() => setTab('upgrade')}
          className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
            tab === 'upgrade'
              ? 'border-amber-400 text-amber-300'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          แผนอัปเกรด ({upgradeSuggestions.length})
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {tab === 'autobuild' && (
          <>
            {/* Budget & Workload Controls */}
            <section className="p-3.5 rounded-lg bg-[#141a26] border border-white/[0.08] space-y-3.5">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-200">งบประมาณเป้าหมาย (เฉพาะตัวเครื่อง)</span>
                  <span className="font-mono-num text-sm font-bold text-amber-400">
                    {targetBudget.toLocaleString('th-TH')} ฿
                  </span>
                </div>
                <input
                  type="range"
                  min={10000}
                  max={200000}
                  step={5000}
                  value={targetBudget}
                  onChange={(e) => setTargetBudget(Number(e.target.value))}
                  aria-label="งบประมาณเป้าหมาย"
                  className="studio-range w-full"
                />
                <div className="mt-1 flex justify-between text-[10px] font-mono-num text-slate-500">
                  <span>10,000 ฿</span>
                  <span>50,000 ฿</span>
                  <span>100,000 ฿</span>
                  <span>200,000 ฿</span>
                </div>
              </div>

              <div>
                <div className="text-[11px] font-medium text-slate-300 mb-1.5">ลักษณะการใช้งานหลัก</div>
                <div className="grid grid-cols-2 gap-2">
                  {WORKLOAD_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      data-testid={`workload-${opt.id}`}
                      onClick={() => setWorkload(opt.id)}
                      className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        workload === opt.id
                          ? 'bg-amber-500/15 border-amber-400/60'
                          : 'bg-[#0e131d] border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-100">{opt.labelTh}</div>
                      <div className="text-[10px] text-slate-400">{opt.hintTh}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[11px] text-slate-300">ค่ายซีพียู</span>
                <div className="flex items-center gap-1">
                  {(['ALL', 'Intel', 'AMD'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setVendorPref(v)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                        vendorPref === v
                          ? 'bg-amber-500 text-slate-950 font-semibold'
                          : 'bg-[#0e131d] text-slate-300 border border-white/10 hover:text-white'
                      }`}
                    >
                      {v === 'ALL' ? 'ทุกค่าย' : v}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Top 3 Recommendations */}
            <section className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-200">
                3 ชุดสเปคที่ตรงโจทย์ที่สุดในตลาดไทย
              </h3>
              {recommendations.map((rec, idx) => (
                <div
                  key={rec.preset.id}
                  data-testid="autobuild-rec-card"
                  className={`p-3.5 rounded-xl border ${
                    idx === 0
                      ? 'bg-[#151d2b] border-amber-400/45'
                      : 'bg-[#121723] border-white/[0.08]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono-num text-xs font-bold text-amber-400">
                          {rec.preset.id}
                        </span>
                        <span className="font-mono-num text-xs font-semibold text-slate-100">
                          ~{rec.preset.targetBudgetThb.toLocaleString('th-TH')} ฿
                        </span>
                        <span className="text-[11px] text-slate-400">
                          · ความเหมาะสม{' '}
                          <span className="font-mono-num text-emerald-400 font-semibold">
                            {rec.matchScore}%
                          </span>
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-medium text-slate-200">
                        {rec.preset.components.cpu.name} + {rec.preset.components.gpu.name}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">{rec.reasonTh}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectPreset(rec.preset)}
                      className="h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      ใช้ชุดนี้
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Budget Allocation Bar */}
                  <div className="mt-3">
                    <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-slate-800">
                      <div className="bg-amber-400" style={{ width: `${rec.allocationPct.gpu}%` }} />
                      <div className="bg-sky-400" style={{ width: `${rec.allocationPct.cpu}%` }} />
                      <div
                        className="bg-emerald-400"
                        style={{ width: `${rec.allocationPct.memoryStorage}%` }}
                      />
                      <div
                        className="bg-slate-500"
                        style={{ width: `${rec.allocationPct.platformOther}%` }}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[10px] font-mono-num text-slate-400">
                      <span className="text-amber-300">GPU {rec.allocationPct.gpu}%</span>
                      <span className="text-sky-300">CPU {rec.allocationPct.cpu}%</span>
                      <span className="text-emerald-300">
                        RAM/SSD {rec.allocationPct.memoryStorage}%
                      </span>
                      <span>อื่น ๆ {rec.allocationPct.platformOther}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}

        {tab === 'benchmark' && (
          <>
            {/* Active Rig Allocation + Upscaling Toggle */}
            <section className="p-3.5 rounded-lg bg-[#141a26] border border-white/[0.08] flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-100">
                  {activePreset.id} · {components.gpu.name}
                </div>
                <div className="text-[11px] text-slate-400 font-mono-num">
                  สัดส่วนงบปัจจุบัน: GPU {activeAlloc.gpu}% · CPU {activeAlloc.cpu}% · RAM/SSD{' '}
                  {activeAlloc.memoryStorage}%
                </div>
              </div>
              <button
                type="button"
                data-testid="upscaling-toggle-btn"
                onClick={() => setEnableUpscaling((v) => !v)}
                aria-pressed={enableUpscaling}
                className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  enableUpscaling
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    : 'bg-[#0e131d] border-white/15 text-slate-300'
                }`}
              >
                DLSS / FSR: {enableUpscaling ? 'เปิด' : 'ปิด (Native)'}
              </button>
            </section>

            {/* 5 Popular Game FPS Table */}
            <section>
              <h3 className="text-xs font-semibold text-slate-200 mb-2">
                ประมาณการเฟรมเรตเกมยอดนิยม (Estimated Average FPS)
              </h3>
              <div className="rounded-xl border border-white/[0.08] overflow-hidden divide-y divide-white/[0.06]">
                <div className="grid grid-cols-[1fr_58px_58px_58px] gap-2 px-3.5 py-2 bg-[#141a26] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>เกม / โปรไฟล์กราฟิก</span>
                  <span className="text-right">1080p</span>
                  <span className="text-right text-amber-400">2K</span>
                  <span className="text-right text-sky-400">4K</span>
                </div>
                {benchmarks.games.map((g) => (
                  <div
                    key={g.id}
                    data-testid="benchmark-game-row"
                    className="grid grid-cols-[1fr_58px_58px_58px] gap-2 px-3.5 py-2.5 bg-[#111622] items-center"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-100 truncate">{g.title}</div>
                      <div className="text-[10px] text-slate-500">{g.categoryTh}</div>
                    </div>
                    <span className="font-mono-num text-xs text-slate-200 text-right">
                      {g.fps1080p}
                    </span>
                    <span className="font-mono-num text-xs font-semibold text-amber-300 text-right">
                      {g.fps2k}
                    </span>
                    <span className="font-mono-num text-xs text-sky-300 text-right">
                      {g.fps4k}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Creator & Local AI Metrics */}
            <section className="grid grid-cols-1 gap-2.5">
              <div className="p-3.5 rounded-lg bg-[#141a26] border border-white/[0.08] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                  <Cpu className="w-3.5 h-3.5 text-sky-400" />
                  ประสิทธิภาพงานสร้างสรรค์ & Local AI
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="text-[10px] text-slate-400">Blender Cycles GPU Score</div>
                    <div className="font-mono-num text-sm font-bold text-amber-400">
                      {benchmarks.creatorAi.blenderScore.toLocaleString('th-TH')} pts
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">ความเร็ว Local LLM โดยประมาณ</div>
                    <div className="font-mono-num text-sm font-bold text-emerald-400">
                      ~{benchmarks.creatorAi.estimatedTokensPerSec} tok/s
                    </div>
                  </div>
                </div>
                <div className="pt-2 border-t border-white/[0.07] space-y-1 text-[11px] text-slate-300">
                  <div>• ตัดต่อวิดีโอ: {benchmarks.creatorAi.premiere4kRealtimeLabelTh}</div>
                  <div>• โมเดล AI ที่รองรับ: {benchmarks.creatorAi.maxLocalLlmLabelTh}</div>
                </div>
              </div>
            </section>
          </>
        )}

        {tab === 'upgrade' && (
          <>
            <section className="p-3.5 rounded-lg bg-[#141a26] border border-white/[0.08]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-medium text-slate-200">งบส่วนต่างสูงสุดสำหรับอัปเกรด 1 ชิ้น</span>
                <span className="font-mono-num font-bold text-amber-400">
                  +{upgradeBudgetCap.toLocaleString('th-TH')} ฿
                </span>
              </div>
              <input
                type="range"
                min={5000}
                max={60000}
                step={5000}
                value={upgradeBudgetCap}
                onChange={(e) => setUpgradeBudgetCap(Number(e.target.value))}
                aria-label="งบอัปเกรดสูงสุด"
                className="studio-range w-full"
              />
              <p className="mt-1.5 text-[11px] text-slate-400">
                ทุกข้อเสนอผ่านการตรวจความเข้ากันได้ 4 แกน (Socket, DDR, PSU ATX 3.1, ความยาวเคส) แล้ว 100%
              </p>
            </section>

            <section className="space-y-2.5">
              {upgradeSuggestions.length === 0 ? (
                <div className="p-6 rounded-lg border border-dashed border-white/10 text-center text-xs text-slate-400">
                  สเปคปัจจุบันอยู่ในระดับสูงสุดของแพลตฟอร์มนี้แล้ว หรือลองเพิ่มงบส่วนต่างด้านบนเพื่อดูตัวเลือกเพิ่มเติม
                </div>
              ) : (
                upgradeSuggestions.map((item) => (
                  <div
                    key={item.id}
                    data-testid="upgrade-suggestion-card"
                    className="p-3.5 rounded-xl bg-[#121723] border border-white/[0.08] flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100">{item.titleTh}</div>
                      <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">
                        {item.impactTh}
                      </p>
                      <div className="mt-1.5 font-mono-num text-xs font-semibold text-amber-400">
                        เพิ่มงบประมาณ +{item.costDeltaThb.toLocaleString('th-TH')} ฿
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyUpgrade(item.partKey, item.nextValue, item.titleTh)}
                      className="h-8 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      อัปเกรดทันที
                    </button>
                  </div>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </aside>
  );
};
