import React from 'react';
import { Wind, X } from 'lucide-react';
import { ThermalProfile } from '../engine/phase2';
import { PowerState } from '../types/pc';

interface ThermalLegendHudProps {
  visible: boolean;
  offsetForGuided: boolean;
  thermal: ThermalProfile;
  powerState: PowerState;
  onClose: () => void;
}

export const ThermalLegendHud: React.FC<ThermalLegendHudProps> = ({
  visible,
  offsetForGuided,
  thermal,
  powerState,
  onClose,
}) => {
  if (!visible) return null;

  const isRunning = powerState === 'running';

  return (
    <section
      aria-label="ข้อมูลการจำลองทิศทางลมและความร้อน"
      data-testid="thermal-legend-hud"
      className={`fixed right-5 z-20 w-[308px] max-w-[calc(100vw-2.5rem)] p-3.5 rounded-xl bg-[#0e131d]/95 border border-sky-400/30 shadow-2xl transition-all ${
        offsetForGuided ? 'bottom-24' : 'top-4'
      }`}
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Wind className="w-4 h-4 text-sky-400 shrink-0" />
          <h2 className="font-display text-xs font-semibold tracking-wider text-slate-100">
            จำลองทิศทางลม 3 มิติ (AIRFLOW)
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดการแสดงทิศทางลม"
          className="w-6 h-6 rounded hover:bg-white/10 text-slate-400 hover:text-white inline-flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live Thermal & Airflow Metrics */}
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">CPU Temp</div>
          <div
            className={`font-mono-num text-sm font-semibold ${
              thermal.cpuTempC >= 80
                ? 'text-rose-400'
                : thermal.cpuTempC >= 65
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            }`}
          >
            {thermal.cpuTempC}°C
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">GPU Temp</div>
          <div
            className={`font-mono-num text-sm font-semibold ${
              thermal.gpuTempC >= 78
                ? 'text-rose-400'
                : thermal.gpuTempC >= 64
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            }`}
          >
            {thermal.gpuTempC}°C
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase tracking-wider text-slate-400">เสียงพัดลม</div>
          <div className="font-mono-num text-sm font-semibold text-slate-100">
            {thermal.noiseDba} dBA
          </div>
        </div>
      </div>

      {/* Intake / Exhaust CFM + Pressure Classification */}
      <div className="mt-2.5 pt-2 border-t border-white/[0.08] text-[11px] text-slate-300 space-y-1">
        <div className="flex items-center justify-between font-mono-num">
          <span className="text-sky-300">ลมเข้า {thermal.intakeCfm} CFM</span>
          <span className="text-slate-500">·</span>
          <span className="text-rose-300">ลมออก {thermal.exhaustCfm} CFM</span>
        </div>
        <div className="text-slate-300">{thermal.pressureLabelTh}</div>
      </div>

      {/* Thermal Gradient Scale */}
      <div className="mt-2.5">
        <div
          className="h-1.5 w-full rounded-full"
          style={{
            background: 'linear-gradient(90deg, #38bdf8 0%, #f59e0b 52%, #ef4444 100%)',
          }}
        />
        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
          <span>ลมเย็นด้านหน้า</span>
          <span>ผ่าน CPU/GPU</span>
          <span>ลมร้อนบน/หลัง</span>
        </div>
      </div>

      {!isRunning && (
        <p className="mt-2 text-[10px] text-slate-400">
          สถานะ Idle · กด “ทดสอบเปิดเครื่อง” เพื่อดูความเร็วลมและอุณหภูมิ Full Load
        </p>
      )}
    </section>
  );
};
