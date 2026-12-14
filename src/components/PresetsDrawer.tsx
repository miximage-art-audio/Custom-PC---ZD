import React, { useMemo, useState } from 'react';
import { X, SlidersHorizontal, Check } from 'lucide-react';
import { BuildPreset, Vendor } from '../types/pc';
import { TIER_GROUPS } from '../data/presets';
import { findBestPresetForBudget, getBudgetAllocationGuide } from '../engine/compatibility';

interface PresetsDrawerProps {
  open: boolean;
  presets: BuildPreset[];
  activePresetId: string;
  onSelectPreset: (preset: BuildPreset) => void;
  onClose: () => void;
}

export const PresetsDrawer: React.FC<PresetsDrawerProps> = ({
  open,
  presets,
  activePresetId,
  onSelectPreset,
  onClose,
}) => {
  const [vendorFilter, setVendorFilter] = useState<'ALL' | Vendor>('ALL');
  const [tierFilter, setTierFilter] = useState<0 | 1 | 2 | 3 | 4>(0);
  const [autoBudget, setAutoBudget] = useState<number>(75000);

  const filtered = useMemo(() => {
    return presets.filter((p) => {
      if (vendorFilter !== 'ALL' && p.vendor !== vendorFilter) return false;
      if (tierFilter !== 0 && p.tierGroup !== tierFilter) return false;
      return true;
    });
  }, [presets, vendorFilter, tierFilter]);

  const budgetGuide = useMemo(() => getBudgetAllocationGuide(autoBudget), [autoBudget]);

  if (!open) return null;

  const handleAutoPick = () => {
    const match = findBestPresetForBudget(presets, autoBudget, vendorFilter);
    onSelectPreset(match);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ชุดสเปคคอมพิวเตอร์อ้างอิง 30 ชุด"
      className="fixed inset-y-0 right-0 z-40 w-full max-w-[460px] bg-[#0d1119] border-l border-white/10 flex flex-col shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-wide text-slate-100">
            ชุดสเปคอ้างอิง 30 ชุด
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            งบประมาณ 10,000 – 200,000 บาท · ราคาตลาดฮาร์ดแวร์ไทย
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่างชุดสเปค"
          className="h-9 w-9 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Auto-Build Budget Picker */}
      <div className="px-5 py-3.5 bg-[#121824] border-b border-white/10 space-y-2.5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            จัดสเปคอัตโนมัติตามงบ
          </span>
          <span className="font-mono-num text-sm font-semibold text-amber-400">
            {autoBudget.toLocaleString('th-TH')} บาท
          </span>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={10000}
            max={200000}
            step={5000}
            value={autoBudget}
            onChange={(e) => setAutoBudget(Number(e.target.value))}
            aria-label="งบประมาณเป้าหมาย"
            className="studio-range flex-1"
          />
          <button
            type="button"
            onClick={handleAutoPick}
            className="px-3 py-1.5 text-xs font-semibold rounded-md bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            เลือกสเปคนี้
          </button>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          {budgetGuide.tierNameTh} — {budgetGuide.strategyTh}
        </p>
      </div>

      {/* Vendor & Tier Filters */}
      <div className="px-5 py-3 border-b border-white/10 space-y-2.5">
        <div className="flex items-center gap-1 p-1 bg-[#141a26] rounded-lg">
          {(['ALL', 'Intel', 'AMD'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVendorFilter(v)}
              className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                vendorFilter === v
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {v === 'ALL' ? 'ทั้งหมด (30)' : v === 'Intel' ? 'Intel (14)' : 'AMD (16)'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {[
            { id: 0 as const, label: 'ทุกกลุ่ม' },
            { id: 1 as const, label: '10K–28K' },
            { id: 2 as const, label: '31K–55K' },
            { id: 3 as const, label: '60K–98K' },
            { id: 4 as const, label: '105K–200K' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTierFilter(t.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tierFilter === t.id
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Preset List */}
      <div className="flex-1 overflow-y-auto studio-scroll divide-y divide-white/[0.06]">
        {tierFilter !== 0 && (
          <div className="px-5 py-2.5 bg-[#101520] text-xs text-slate-400">
            {TIER_GROUPS[tierFilter - 1].strategy}
          </div>
        )}
        {filtered.map((preset) => {
          const isActive = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onSelectPreset(preset)}
              className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer block ${
                isActive ? 'bg-amber-500/10' : 'hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono-num text-xs font-semibold text-amber-400 shrink-0">
                    {preset.id}
                  </span>
                  <span className="text-sm font-semibold text-slate-100 truncate">
                    {preset.components.cpu.name.replace(/^(AMD |Intel )/, '')} +{' '}
                    {preset.components.gpu.name.replace(/ \(Onboard\)/, '')}
                  </span>
                </div>
                <span className="font-mono-num text-sm font-semibold text-slate-100 shrink-0">
                  ~{preset.targetBudgetThb.toLocaleString('th-TH')} ฿
                </span>
              </div>

              <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                <span className={preset.vendor === 'Intel' ? 'text-sky-400' : 'text-rose-400'}>
                  {preset.vendor}
                </span>
                <span aria-hidden="true">·</span>
                <span>{preset.components.motherboard.socket}</span>
                <span aria-hidden="true">·</span>
                <span>{preset.components.ram.name}</span>
                <span aria-hidden="true">·</span>
                <span>{preset.components.psu.wattage}W</span>
                {isActive && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-400 inline-flex items-center gap-1 font-medium">
                      <Check className="w-3.5 h-3.5" /> ใช้งานอยู่
                    </span>
                  </>
                )}
              </div>

              <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                {preset.useCaseTh}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
};
