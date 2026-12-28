import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bike,
  Car,
  ChevronUp,
  Crosshair,
  Focus,
  Footprints,
  Hand,
  LogOut,
  Megaphone,
  ShoppingBag,
  Smartphone,
  Swords,
  ArrowUp,
  Zap,
} from 'lucide-react';
import type { NearbyInteraction, VehicleType, WeaponId } from '../types/game';

interface GameControllerProps {
  vehicle: VehicleType;
  speedKmh: number;
  energy: number;
  health: number;
  armor: number;
  equippedWeapon: WeaponId;
  ammo: number;
  isScoped: boolean;
  nearbyInteraction: NearbyInteraction | null;
  onJoystickMove: (x: number, y: number) => void;
  onSprintChange: (active: boolean) => void;
  onGasChange: (active: boolean) => void;
  onToggleVehicle: () => void;
  onInteract: () => void;
  onHorn: () => void;
  onJump: () => void;
  onPunch: () => void;
  onToggleScope: () => void;
  onOpenPhone: () => void;
}

const STICK_RADIUS = 40;
const RING_R = 26;
const RING_CIRC = 2 * Math.PI * RING_R;

export function GameController({
  vehicle,
  speedKmh,
  energy,
  health,
  armor,
  equippedWeapon,
  ammo,
  isScoped,
  nearbyInteraction,
  onJoystickMove,
  onSprintChange,
  onGasChange,
  onToggleVehicle,
  onInteract,
  onHorn,
  onJump,
  onPunch,
  onToggleScope,
  onOpenPhone,
}: GameControllerProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);

  const updateStick = useCallback(
    (clientX: number, clientY: number) => {
      const el = baseRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(STICK_RADIUS, dist);
      const angle = Math.atan2(dy, dx);
      const kx = Math.cos(angle) * clamped;
      const ky = Math.sin(angle) * clamped;
      setKnob({ x: kx, y: ky });
      onJoystickMove(kx / STICK_RADIUS, -ky / STICK_RADIUS);
    },
    [onJoystickMove]
  );

  const resetStick = useCallback(() => {
    pointerIdRef.current = null;
    setActive(false);
    setKnob({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  }, [onJoystickMove]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (pointerIdRef.current === null || e.pointerId !== pointerIdRef.current) return;
      updateStick(e.clientX, e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (pointerIdRef.current === null || e.pointerId !== pointerIdRef.current) return;
      resetStick();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [updateStick, resetStick]);

  const isDriving = vehicle !== 'walk';
  const hasGun = equippedWeapon !== 'fists' && equippedWeapon !== 'baton';
  const nearRoadVehicle = nearbyInteraction?.type === 'road_vehicle';
  const nearShop =
    nearbyInteraction?.type === 'street_seller' ||
    nearbyInteraction?.type === 'shop_stall' ||
    nearbyInteraction?.type === 'vendor' ||
    nearbyInteraction?.type === 'gun_shop';

  const rideLabel = isDriving
    ? 'Exit'
    : nearRoadVehicle
    ? nearbyInteraction?.vehicleType === 'auto'
      ? 'Auto'
      : nearbyInteraction?.vehicleType === 'car'
      ? 'Car'
      : 'Bike'
    : vehicle === 'walk'
    ? 'Ride'
    : 'Exit';

  const RideIcon = isDriving
    ? LogOut
    : nearRoadVehicle
    ? nearbyInteraction?.vehicleType === 'bike'
      ? Bike
      : Car
    : Footprints;

  const dialPct = isDriving ? Math.min(1, speedKmh / 90) : Math.max(0, Math.min(1, energy / 100));
  const dialDash = RING_CIRC * (1 - dialPct * 0.78);
  const dialStroke = isDriving ? (speedKmh > 62 ? '#f97316' : '#f59e0b') : '#22c55e';

  return (
    <>
      {/* BOTTOM-LEFT: 3D+++ Tactile Analog Joystick & Circular Instrument Dial */}
      <div className="fixed bottom-5 left-5 z-20 flex items-end gap-3 select-none pointer-events-auto">
        <div
          ref={baseRef}
          onPointerDown={(e) => {
            e.stopPropagation();
            pointerIdRef.current = e.pointerId;
            setActive(true);
            updateStick(e.clientX, e.clientY);
          }}
          className="relative rounded-full touch-none cursor-grab active:cursor-grabbing flex items-center justify-center"
          style={{
            width: 118,
            height: 118,
            background: active
              ? 'radial-gradient(circle at 35% 30%, #2a3342 0%, #141922 58%, #0b0e14 100%)'
              : 'radial-gradient(circle at 35% 30%, #202734 0%, #11161f 62%, #0a0d12 100%)',
            border: active
              ? '2px solid rgba(251, 191, 36, 0.92)'
              : '2px solid rgba(255, 255, 255, 0.24)',
            boxShadow: active
              ? '0 14px 28px rgba(0,0,0,0.68), 0 0 0 3px rgba(245,158,11,0.18), inset 0 6px 14px rgba(0,0,0,0.75), inset 0 -2px 6px rgba(255,255,255,0.12)'
              : '0 12px 24px rgba(0,0,0,0.6), inset 0 6px 14px rgba(0,0,0,0.72), inset 0 -2px 5px rgba(255,255,255,0.1)',
          }}
          aria-label="Movement joystick"
        >
          {/* Embossed inner track ring + subtle directional ticks */}
          <div
            className="absolute inset-3 rounded-full pointer-events-none"
            style={{
              border: '1px solid rgba(255,255,255,0.14)',
              boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.65)',
            }}
          />
          <span className="absolute top-1.5 text-[7px] font-bold text-zinc-400/80 pointer-events-none">N</span>
          <span className="absolute bottom-1.5 text-[7px] font-bold text-zinc-500/70 pointer-events-none">S</span>
          <span className="absolute left-2 text-[7px] font-bold text-zinc-500/70 pointer-events-none">W</span>
          <span className="absolute right-2 text-[7px] font-bold text-zinc-500/70 pointer-events-none">E</span>

          {/* 3D Sculpted Dome Thumbstick */}
          <div
            className="rounded-full pointer-events-none transition-transform duration-75"
            style={{
              width: 48,
              height: 48,
              transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
              background: active
                ? 'radial-gradient(circle at 32% 28%, #fde68a 0%, #f97316 38%, #c2410c 82%, #7c2d12 100%)'
                : 'radial-gradient(circle at 32% 28%, #f8fafc 0%, #cbd5e1 44%, #64748b 88%, #334155 100%)',
              border: active
                ? '1.5px solid rgba(254,243,199,0.9)'
                : '1.5px solid rgba(255,255,255,0.6)',
              boxShadow: active
                ? '0 8px 16px rgba(0,0,0,0.62), inset 0 2px 4px rgba(255,255,255,0.55), inset 0 -4px 8px rgba(124,45,18,0.65)'
                : '0 8px 14px rgba(0,0,0,0.58), inset 0 2px 4px rgba(255,255,255,0.72), inset 0 -4px 8px rgba(30,41,59,0.55)',
            }}
          />
        </div>

        {/* 3D Circular Gauge + GTA 5 Health / Armor / Boost triple bar */}
        <div className="flex flex-col gap-1.5 items-start">
          <div
            className="relative flex items-center justify-center rounded-full"
            style={{
              width: 62,
              height: 62,
              background: 'radial-gradient(circle at 32% 24%, #283140 0%, #121720 62%, #0a0d12 100%)',
              border: '1.5px solid rgba(255,255,255,0.22)',
              boxShadow:
                '0 10px 22px rgba(0,0,0,0.6), inset 0 2px 4px rgba(255,255,255,0.16), inset 0 -5px 10px rgba(0,0,0,0.65)',
            }}
            title={isDriving ? 'Current speed (km/h)' : 'Energy level'}
          >
            <svg viewBox="0 0 64 64" className="w-[58px] h-[58px] -rotate-[220deg]">
              <circle
                cx={32}
                cy={32}
                r={RING_R}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth={5}
                strokeDasharray={`${RING_CIRC * 0.78} ${RING_CIRC}`}
                strokeLinecap="round"
              />
              <circle
                cx={32}
                cy={32}
                r={RING_R}
                fill="none"
                stroke={dialStroke}
                strokeWidth={5}
                strokeDasharray={RING_CIRC}
                strokeDashoffset={dialDash}
                strokeLinecap="round"
                style={{ transition: 'stroke-dashoffset 120ms ease-out' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
              <span className="text-[14px] font-bold font-mono-num text-white tracking-tight">
                {isDriving ? speedKmh : energy}
              </span>
              <span className="text-[7.5px] font-semibold uppercase tracking-wider text-amber-300/90 mt-0.5">
                {isDriving ? 'km/h' : 'pwr'}
              </span>
            </div>
          </div>

          {/* GTA 5 Health / Armor / Stamina bars */}
          <div className="flex flex-col gap-1 w-[74px] p-1 rounded-lg bg-black/75 border border-white/15">
            <div className="h-1.5 w-full rounded-sm bg-emerald-950 overflow-hidden" title={`Health ${health}%`}>
              <div className="h-full bg-emerald-400 transition-all duration-150" style={{ width: `${Math.max(0, Math.min(100, health))}%` }} />
            </div>
            <div className="h-1.5 w-full rounded-sm bg-sky-950 overflow-hidden" title={`Armor ${armor}%`}>
              <div className="h-full bg-sky-400 transition-all duration-150" style={{ width: `${Math.max(0, Math.min(100, armor))}%` }} />
            </div>
            <div className="h-1 w-full rounded-sm bg-amber-950 overflow-hidden" title={`Energy ${energy}%`}>
              <div className="h-full bg-amber-400 transition-all duration-150" style={{ width: `${Math.max(0, Math.min(100, energy))}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM-RIGHT: Symmetrical 3D+++ Embossed GTA 5 Action Cluster */}
      <div className="fixed bottom-5 right-5 z-20 flex flex-col items-end gap-2 select-none pointer-events-auto">
        <div className="flex items-center gap-2">
          <RoundBtn
            title="GTA Phone (P): Jobs, Garage, Radio, Services"
            label="Phone"
            icon={Smartphone}
            onClick={onOpenPhone}
            palette="sky"
          />
          <RoundBtn
            title="Horn / Siren (H)"
            label="Horn"
            icon={Megaphone}
            onClick={onHorn}
            palette="slate"
          />
          <RoundBtn
            title={isDriving ? 'Exit vehicle (F)' : 'Hijack / Board vehicle (F)'}
            label={rideLabel}
            icon={RideIcon}
            onClick={onToggleVehicle}
            palette={isDriving ? 'amber' : nearRoadVehicle ? 'emerald' : 'sky'}
            highlight={nearRoadVehicle}
          />
          <RoundBtn
            title="Buy & Purchase / Interact (E)"
            label={nearShop ? 'Buy' : 'Use'}
            icon={nearShop ? ShoppingBag : Hand}
            onClick={onInteract}
            palette={nearbyInteraction ? 'amber' : 'slate'}
            highlight={Boolean(nearbyInteraction)}
          />
        </div>

        <div className="flex items-end gap-2">
          {!isDriving && (
            <>
              {hasGun && (
                <RoundBtn
                  title="Toggle Gun Scope (Z / Right-Click)"
                  label={isScoped ? 'Unscope' : 'Scope'}
                  icon={Focus}
                  onClick={onToggleScope}
                  palette={isScoped ? 'sky' : 'slate'}
                  highlight={isScoped}
                />
              )}
              <RoundBtn
                title={hasGun ? `Fire ${equippedWeapon.toUpperCase()} (G / Q)` : 'Attack / Punch (Q)'}
                label={hasGun ? `${ammo}` : 'Hit'}
                icon={hasGun ? Crosshair : Swords}
                onClick={onPunch}
                palette={hasGun ? 'amber' : 'slate'}
                highlight={hasGun}
              />
              <RoundBtn
                title="Jump (Space)"
                label="Jump"
                icon={ArrowUp}
                onClick={onJump}
                palette="slate"
              />
            </>
          )}
          <HoldBtn
            label={isDriving ? 'Boost' : 'Run'}
            icon={Zap}
            palette="amber"
            size="sm"
            onChange={onSprintChange}
          />
          <HoldBtn
            label={isDriving ? 'Gas' : 'Go'}
            icon={ChevronUp}
            palette="emerald"
            size="lg"
            onChange={onGasChange}
          />
        </div>
      </div>
    </>
  );
}

type BtnPalette = 'slate' | 'sky' | 'amber' | 'emerald';

const PALETTE_STYLES: Record<BtnPalette, { bg: string; activeBg: string; border: string; rim: string }> = {
  slate: {
    bg: 'linear-gradient(180deg, #334155 0%, #1e293b 52%, #0f172a 100%)',
    activeBg: 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)',
    border: 'rgba(203, 213, 225, 0.34)',
    rim: 'rgba(15, 23, 42, 0.9)',
  },
  sky: {
    bg: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 48%, #075985 100%)',
    activeBg: 'linear-gradient(180deg, #0369a1 0%, #0c4a6e 100%)',
    border: 'rgba(186, 230, 253, 0.65)',
    rim: 'rgba(7, 89, 133, 0.92)',
  },
  amber: {
    bg: 'linear-gradient(180deg, #fbbf24 0%, #ea580c 52%, #9a3412 100%)',
    activeBg: 'linear-gradient(180deg, #c2410c 0%, #7c2d12 100%)',
    border: 'rgba(254, 243, 199, 0.78)',
    rim: 'rgba(124, 45, 18, 0.95)',
  },
  emerald: {
    bg: 'linear-gradient(180deg, #4ade80 0%, #16a34a 52%, #14532d 100%)',
    activeBg: 'linear-gradient(180deg, #15803d 0%, #14532d 100%)',
    border: 'rgba(187, 247, 208, 0.72)',
    rim: 'rgba(20, 83, 45, 0.95)',
  },
};

function RoundBtn({
  title,
  label,
  icon: Icon,
  highlight,
  palette,
  onClick,
}: {
  title: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  highlight?: boolean;
  palette: BtnPalette;
  onClick: () => void;
}) {
  const [pressed, setPressed] = useState(false);
  const p = PALETTE_STYLES[palette];

  return (
    <button
      type="button"
      title={title}
      onPointerDown={(e) => {
        e.stopPropagation();
        setPressed(true);
        onClick();
      }}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      className="w-12 h-12 rounded-full flex flex-col items-center justify-center text-white transition-all duration-75 cursor-pointer touch-none"
      style={{
        background: pressed ? p.activeBg : p.bg,
        border: `1.5px solid ${highlight ? '#fef3c7' : p.border}`,
        transform: pressed ? 'translateY(2px) scale(0.96)' : 'translateY(0)',
        boxShadow: pressed
          ? `0 2px 6px rgba(0,0,0,0.65), inset 0 3px 6px rgba(0,0,0,0.5)`
          : highlight
          ? `0 4px 0 ${p.rim}, 0 10px 20px rgba(0,0,0,0.62), 0 0 0 2px rgba(251,191,36,0.38), inset 0 2px 3px rgba(255,255,255,0.48)`
          : `0 4px 0 ${p.rim}, 0 9px 18px rgba(0,0,0,0.56), inset 0 2px 3px rgba(255,255,255,0.34)`,
      }}
    >
      <Icon className="w-4 h-4 drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]" />
      <span className="text-[8.5px] font-bold tracking-wide leading-none mt-0.5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">
        {label}
      </span>
    </button>
  );
}

function HoldBtn({
  label,
  icon: Icon,
  palette,
  size,
  onChange,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  palette: BtnPalette;
  size: 'sm' | 'lg';
  onChange: (active: boolean) => void;
}) {
  const [pressed, setPressed] = useState(false);
  const p = PALETTE_STYLES[palette];
  const stop = () => {
    setPressed(false);
    onChange(false);
  };

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.stopPropagation();
        setPressed(true);
        onChange(true);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      className={`rounded-full flex flex-col items-center justify-center text-white transition-all duration-75 touch-none cursor-pointer ${
        size === 'lg' ? 'w-16 h-16' : 'w-12 h-12'
      }`}
      style={{
        background: pressed ? p.activeBg : p.bg,
        border: `1.5px solid ${pressed ? '#fef3c7' : p.border}`,
        transform: pressed ? 'translateY(3px) scale(0.96)' : 'translateY(0)',
        boxShadow: pressed
          ? `0 2px 6px rgba(0,0,0,0.68), inset 0 4px 8px rgba(0,0,0,0.52)`
          : `0 5px 0 ${p.rim}, 0 12px 22px rgba(0,0,0,0.6), inset 0 2px 4px rgba(255,255,255,0.44)`,
      }}
    >
      <Icon className={`${size === 'lg' ? 'w-6 h-6' : 'w-4 h-4'} drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]`} />
      <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5 drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">
        {label}
      </span>
    </button>
  );
}
