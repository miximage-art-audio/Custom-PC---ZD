import React from 'react';
import { X, AlertTriangle, CheckCircle2, ShieldAlert, RotateCcw } from 'lucide-react';
import { BuildComponents, CompatibilityReport } from '../types/pc';
import { CASES, COOLERS, CPUS, GPUS, MOTHERBOARDS, PSUS, RAMS, SSDS } from '../data/presets';

interface CompatibilityDrawerProps {
  open: boolean;
  presetId: string;
  components: BuildComponents;
  report: CompatibilityReport;
  isCustomized: boolean;
  onUpdateComponent: <K extends keyof BuildComponents>(
    key: K,
    value: BuildComponents[K]
  ) => void;
  onResetToPreset: () => void;
  onClose: () => void;
}

export const CompatibilityDrawer: React.FC<CompatibilityDrawerProps> = ({
  open,
  presetId,
  components,
  report,
  isCustomized,
  onUpdateComponent,
  onResetToPreset,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ตรวจสอบความเข้ากันได้และปรับแต่งชิ้นส่วน"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[460px] bg-[#0d1119] border-l border-white/10 flex flex-col shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-wide text-slate-100">
            ตรวจสอบความเข้ากันได้ 4 แกน
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            อ้างอิงชุด {presetId} {isCustomized ? '· ปรับแต่งชิ้นส่วนเอง' : '· สเปคมาตรฐาน'}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {isCustomized && (
            <button
              type="button"
              onClick={onResetToPreset}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              คืนค่าเดิม
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตรวจสอบสเปค"
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto studio-scroll px-5 py-4 space-y-5">
        {/* Overall Compatibility Summary */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {report.errors.length === 0 ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
              )}
              <span className="text-sm font-semibold text-slate-100">
                {report.errors.length === 0
                  ? 'ผ่านเกณฑ์ความเข้ากันได้ทุกแกน (พร้อมบูต)'
                  : `พบข้อขัดแย้ง ${report.errors.length} รายการ (ไม่สามารถเปิดเครื่องได้)`}
              </span>
            </div>
          </div>

          {/* Live Power Formula Box */}
          <div className="p-3.5 rounded-lg bg-[#131924] border border-white/[0.07] space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">สูตรคำนวณ PSU ขั้นต่ำ</span>
              <span className="font-mono-num text-amber-400 font-semibold">
                แนะนำ ≥ {report.recommendedPsuW}W
              </span>
            </div>
            <div className="font-mono-num text-[11px] text-slate-400">
              ({components.cpu.tdpW}W CPU + {components.gpu.tdpW}W GPU) × 1.35 + 100W ={' '}
              {report.recommendedPsuW}W
            </div>
            <div className="flex items-center justify-between text-xs pt-1 border-t border-white/[0.06]">
              <span className="text-slate-400">
                PSU ที่เลือก: {components.psu.wattage}W{' '}
                {components.psu.atx31 ? '· ATX 3.1 (12V-2x6)' : '· ATX 2.52'}
              </span>
              <span
                className={`font-mono-num font-medium ${
                  report.psuHeadroomW >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {report.psuHeadroomW >= 0
                  ? `เหลือเฟือ +${report.psuHeadroomW}W`
                  : `ขาด ${Math.abs(report.psuHeadroomW)}W`}
              </span>
            </div>
          </div>

          {/* Errors List */}
          {report.errors.length > 0 && (
            <div className="space-y-2">
              {report.errors.map((err) => (
                <div
                  key={err.id}
                  className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 space-y-1"
                >
                  <div className="text-xs font-semibold text-rose-300 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    {err.titleTh}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{err.detailTh}</p>
                </div>
              ))}
            </div>
          )}

          {/* Warnings List */}
          {report.warnings.length > 0 && (
            <div className="space-y-2">
              {report.warnings.map((warn) => (
                <div
                  key={warn.id}
                  className="p-3 rounded-lg bg-amber-950/30 border border-amber-500/30 space-y-1"
                >
                  <div className="text-xs font-semibold text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    {warn.titleTh}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{warn.detailTh}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Interactive Part Swapper (updates 3D hardware + Compatibility Engine live) */}
        <section className="space-y-3 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-200">
              สลับชิ้นส่วนทดสอบระบบ (อัปเดต 3 มิติทันที)
            </h3>
            <span className="font-mono-num text-xs text-slate-400">
              รวม ~{report.totalPriceThb.toLocaleString('th-TH')} ฿
            </span>
          </div>

          <div className="space-y-3">
            {/* CPU */}
            <label className="block space-y-1">
              <span className="text-xs text-slate-400 flex justify-between">
                <span>ซีพียู (CPU)</span>
                <span className="font-mono-num text-slate-300">
                  {components.cpu.socket} · {components.cpu.tdpW}W
                </span>
              </span>
              <select
                value={components.cpu.id}
                onChange={(e) => onUpdateComponent('cpu', CPUS[e.target.value])}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#141a26] border border-white/10 text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {Object.values(CPUS).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.socket}, {c.tdpW}W) — {c.priceThb.toLocaleString()} ฿
                  </option>
                ))}
              </select>
            </label>

            {/* Motherboard */}
            <label className="block space-y-1">
              <span className="text-xs text-slate-400 flex justify-between">
                <span>เมนบอร์ด (Motherboard)</span>
                <span className="font-mono-num text-slate-300">
                  {components.motherboard.socket} · {components.motherboard.ramGeneration} ·{' '}
                  {components.motherboard.formFactor}
                </span>
              </span>
              <select
                value={components.motherboard.id}
                onChange={(e) => onUpdateComponent('motherboard', MOTHERBOARDS[e.target.value])}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#141a26] border border-white/10 text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {Object.values(MOTHERBOARDS).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.socket}, {m.ramGeneration}, {m.formFactor}) —{' '}
                    {m.priceThb.toLocaleString()} ฿
                  </option>
                ))}
              </select>
            </label>

            {/* GPU */}
            <label className="block space-y-1">
              <span className="text-xs text-slate-400 flex justify-between">
                <span>การ์ดจอ (GPU)</span>
                <span className="font-mono-num text-slate-300">
                  {components.gpu.vramGb}GB · {components.gpu.tdpW}W
                  {components.gpu.lengthMm > 0 ? ` · ${components.gpu.lengthMm}mm` : ''}
                </span>
              </span>
              <select
                value={components.gpu.id}
                onChange={(e) => onUpdateComponent('gpu', GPUS[e.target.value])}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#141a26] border border-white/10 text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {Object.values(GPUS).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.tdpW}W{g.requires12v2x6 ? ', 12V-2x6' : ''}) —{' '}
                    {g.priceThb.toLocaleString()} ฿
                  </option>
                ))}
              </select>
            </label>

            {/* RAM */}
            <label className="block space-y-1">
              <span className="text-xs text-slate-400 flex justify-between">
                <span>หน่วยความจำ (RAM)</span>
                <span className="font-mono-num text-slate-300">
                  {components.ram.generation} · {components.ram.sticks} DIMMs
                </span>
              </span>
              <select
                value={components.ram.id}
                onChange={(e) => onUpdateComponent('ram', RAMS[e.target.value])}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#141a26] border border-white/10 text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {Object.values(RAMS).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} — {r.priceThb.toLocaleString()} ฿
                  </option>
                ))}
              </select>
            </label>

            {/* SSD */}
            <label className="block space-y-1">
              <span className="text-xs text-slate-400 flex justify-between">
                <span>เอสเอสดี (NVMe SSD)</span>
                <span className="font-mono-num text-slate-300">
                  PCIe Gen{components.ssd.pcieGen} · {components.ssd.readSpeedMb} MB/s
                </span>
              </span>
              <select
                value={components.ssd.id}
                onChange={(e) => onUpdateComponent('ssd', SSDS[e.target.value])}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#141a26] border border-white/10 text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {Object.values(SSDS).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.priceThb.toLocaleString()} ฿
                  </option>
                ))}
              </select>
            </label>

            {/* Cooler */}
            <label className="block space-y-1">
              <span className="text-xs text-slate-400 flex justify-between">
                <span>ชุดระบายความร้อน (Cooler)</span>
                <span className="font-mono-num text-slate-300">
                  รองรับสูงสุด {components.cooler.maxTdpW}W
                </span>
              </span>
              <select
                value={components.cooler.id}
                onChange={(e) => onUpdateComponent('cooler', COOLERS[e.target.value])}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#141a26] border border-white/10 text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {Object.values(COOLERS).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.priceThb.toLocaleString()} ฿
                  </option>
                ))}
              </select>
            </label>

            {/* PSU */}
            <label className="block space-y-1">
              <span className="text-xs text-slate-400 flex justify-between">
                <span>พาวเวอร์ซัพพลาย (PSU)</span>
                <span className="font-mono-num text-slate-300">
                  {components.psu.wattage}W · {components.psu.atx31 ? 'ATX 3.1' : 'ATX 2.52'}
                </span>
              </span>
              <select
                value={components.psu.id}
                onChange={(e) => onUpdateComponent('psu', PSUS[e.target.value])}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#141a26] border border-white/10 text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {Object.values(PSUS).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.priceThb.toLocaleString()} ฿
                  </option>
                ))}
              </select>
            </label>

            {/* Case */}
            <label className="block space-y-1">
              <span className="text-xs text-slate-400 flex justify-between">
                <span>เคสคอมพิวเตอร์ (Case)</span>
                <span className="font-mono-num text-slate-300">
                  {components.pcCase.formFactor} · GPU ≤ {components.pcCase.maxGpuLengthMm}mm
                </span>
              </span>
              <select
                value={components.pcCase.id}
                onChange={(e) => onUpdateComponent('pcCase', CASES[e.target.value])}
                className="w-full px-3 py-2 text-xs rounded-lg bg-[#141a26] border border-white/10 text-slate-100 focus:outline-none focus:border-amber-500"
              >
                {Object.values(CASES).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.formFactor}, GPU ≤ {c.maxGpuLengthMm}mm) —{' '}
                    {c.priceThb.toLocaleString()} ฿
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>
      </div>
    </div>
  );
};
