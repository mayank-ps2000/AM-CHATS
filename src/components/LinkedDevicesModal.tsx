import React, { useMemo, useState } from 'react';
import {
  X,
  Laptop,
  Smartphone,
  Watch,
  Car,
  Glasses,
  Tablet,
  QrCode,
  KeyRound,
  Trash2,
  RefreshCw,
  Check,
  ShieldAlert,
} from 'lucide-react';
import {
  MAX_LINKED_DEVICES,
  buildQrMatrix,
  generatePhoneLinkingCode,
  pruneExpiredLinkedDevices,
} from '../lib/securityUtils';
import { formatListTimestamp } from '../lib/phone';
import type { LinkedDevice, LinkedDeviceKind } from '../types/chat';

interface LinkedDevicesModalProps {
  open: boolean;
  phoneE164: string;
  devices: LinkedDevice[];
  onClose: () => void;
  onAddDevice: (device: LinkedDevice) => void;
  onRemoveDevice: (id: string) => void;
}

const DEVICE_PRESETS: Array<{ kind: LinkedDeviceKind; label: string; platform: string }> = [
  { kind: 'web', label: 'AM CHATS Web', platform: 'Chrome · Desktop' },
  { kind: 'desktop_win', label: 'Windows App', platform: 'Windows 11' },
  { kind: 'desktop_mac', label: 'Mac App', platform: 'macOS' },
  { kind: 'tablet', label: 'iPad / Android Tablet', platform: 'Tablet Companion' },
  { kind: 'companion_phone', label: 'Secondary Phone', platform: 'Companion Mode' },
  { kind: 'watch', label: 'Smartwatch', platform: 'Wear OS / Apple Watch / Garmin' },
  { kind: 'xr_glasses', label: 'AI Glasses / VR', platform: 'Spatial Companion' },
  { kind: 'car_display', label: 'Car Display', platform: 'Android Auto / CarPlay' },
];

function iconForDevice(kind: LinkedDeviceKind) {
  if (kind === 'watch') return Watch;
  if (kind === 'car_display') return Car;
  if (kind === 'xr_glasses') return Glasses;
  if (kind === 'tablet') return Tablet;
  if (kind === 'companion_phone') return Smartphone;
  return Laptop;
}

export const LinkedDevicesModal: React.FC<LinkedDevicesModalProps> = ({
  open,
  phoneE164,
  devices,
  onClose,
  onAddDevice,
  onRemoveDevice,
}) => {
  const [linkMode, setLinkMode] = useState<'none' | 'qr' | 'code'>('none');
  const [qrSeed, setQrSeed] = useState(() => `amchats:${Date.now()}:${Math.random()}`);
  const [pairCode, setPairCode] = useState(() => generatePhoneLinkingCode());
  const [selectedKind, setSelectedKind] = useState<LinkedDeviceKind>('web');
  const [justLinked, setJustLinked] = useState<string | null>(null);

  const { active: activeDevices, expired } = useMemo(
    () => pruneExpiredLinkedDevices(devices),
    [devices],
  );
  const linkedNonPrimary = activeDevices.filter((d) => !d.isPrimary);
  const canLinkMore = linkedNonPrimary.length < MAX_LINKED_DEVICES;
  const qrMatrix = useMemo(() => buildQrMatrix(qrSeed, 21), [qrSeed]);

  if (!open) return null;

  const confirmLinkDevice = () => {
    if (!canLinkMore) return;
    const preset = DEVICE_PRESETS.find((p) => p.kind === selectedKind) || DEVICE_PRESETS[0];
    const now = Date.now();
    const newDevice: LinkedDevice = {
      id: `dev_${now}_${Math.random().toString(36).slice(2, 6)}`,
      name: preset.label,
      kind: preset.kind,
      platform: preset.platform,
      linkedAtMs: now,
      lastActiveAtMs: now,
      syncStatus: 'independent',
    };
    onAddDevice(newDevice);
    setJustLinked(preset.label);
    setLinkMode('none');
    setTimeout(() => setJustLinked(null), 2600);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AM CHATS Linked Devices"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0B151B] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-6 py-4 bg-[#F0F2F5] dark:bg-[#0F1E26] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111B21] dark:text-[#F0F7F5]">
              Linked Devices & Companion Mode
            </h2>
            <p className="text-xs text-[#667781] dark:text-[#869EA6]">
              {linkedNonPrimary.length}/{MAX_LINKED_DEVICES} companion devices linked · 14-day auto-logout guard
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close linked devices"
            className="p-2 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="rounded-2xl bg-[#008069]/10 dark:bg-[#00E5B0]/10 border border-[#008069]/20 dark:border-[#00E5B0]/20 p-3.5 text-xs text-[#0B2620] dark:text-[#CCFBF1] leading-relaxed">
            Use AM CHATS on up to <strong>4 additional devices</strong> at once — Windows/Mac apps, AM CHATS Web, tablets, secondary phones, smartwatches, AI glasses/VR, and car displays. Linked devices sync independently even if your primary phone is offline, and auto-logout after <strong>14 days</strong> of primary-phone inactivity.
          </div>

          {justLinked && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <Check className="w-4 h-4" />
              <span>Linked {justLinked} successfully (independent sync active).</span>
            </div>
          )}

          {expired.length > 0 && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {expired.length} inactive linked device{expired.length > 1 ? 's were' : ' was'} automatically logged out by the 14-day guard.
              </span>
            </div>
          )}

          {linkMode === 'none' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={!canLinkMore}
                onClick={() => {
                  setQrSeed(`amchats:${phoneE164}:${Date.now()}`);
                  setLinkMode('qr');
                }}
                className="min-h-[46px] rounded-xl bg-[#008069] hover:bg-[#017561] disabled:opacity-45 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>Link with QR Code</span>
              </button>
              <button
                type="button"
                disabled={!canLinkMore}
                onClick={() => {
                  setPairCode(generatePhoneLinkingCode());
                  setLinkMode('code');
                }}
                className="min-h-[46px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] hover:bg-[#E4E7EB] dark:hover:bg-[#182B36] disabled:opacity-45 text-[#111B21] dark:text-[#F0F7F5] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>Link with Phone Code</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl bg-[#F5F7F8] dark:bg-[#101E26] border border-black/[0.06] dark:border-white/[0.08] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                  {linkMode === 'qr' ? 'Scan QR Code on Companion Device' : 'Confirm Phone-Number Linking Code'}
                </h3>
                <button
                  type="button"
                  onClick={() => setLinkMode('none')}
                  className="text-xs text-[#667781] hover:text-[#111B21] dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div>
                <label className="block text-xs text-[#54656F] dark:text-[#869EA6] mb-1.5">
                  Choose device type to link
                </label>
                <select
                  value={selectedKind}
                  onChange={(e) => setSelectedKind(e.target.value as LinkedDeviceKind)}
                  className="w-full min-h-[42px] rounded-xl bg-white dark:bg-[#162730] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                >
                  {DEVICE_PRESETS.map((p) => (
                    <option key={p.kind} value={p.kind}>
                      {p.label} ({p.platform})
                    </option>
                  ))}
                </select>
              </div>

              {linkMode === 'qr' ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="p-3 bg-white rounded-2xl shadow-sm">
                    <svg
                      viewBox="0 0 21 21"
                      className="w-40 h-40"
                      role="img"
                      aria-label="AM CHATS device linking QR code"
                    >
                      <rect width="21" height="21" fill="#FFFFFF" />
                      {qrMatrix.map((row, r) =>
                        row.map((cell, c) =>
                          cell ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#071E1A" /> : null,
                        ),
                      )}
                    </svg>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQrSeed(`amchats:${phoneE164}:${Date.now()}:${Math.random()}`)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#008069] dark:text-[#00E5B0] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh QR code</span>
                  </button>
                </div>
              ) : (
                <div className="text-center space-y-2 py-2">
                  <div className="text-xs text-[#667781] dark:text-[#869EA6]">
                    Enter this code on the secondary device for <span className="tabular-nums font-medium">{phoneE164}</span>
                  </div>
                  <div className="inline-block px-5 py-3 rounded-2xl bg-white dark:bg-[#162730] border border-[#00E5B0]/40 font-mono text-2xl font-bold tracking-[0.22em] text-[#008069] dark:text-[#00E5B0] tabular-nums">
                    {pairCode}
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => setPairCode(generatePhoneLinkingCode())}
                      className="inline-flex items-center gap-1.5 text-xs text-[#008069] dark:text-[#00E5B0] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Generate new code</span>
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={confirmLinkDevice}
                className="w-full min-h-[44px] rounded-xl bg-[#008069] hover:bg-[#017561] text-white text-xs font-semibold cursor-pointer"
              >
                Confirm & Pair Device
              </button>
            </div>
          )}

          {/* Active devices list */}
          <div>
            <h3 className="text-xs font-semibold text-[#54656F] dark:text-[#869EA6] mb-2">
              Active sessions
            </h3>
            <div className="divide-y divide-[#E9EDEF] dark:divide-white/[0.06]">
              {activeDevices.map((dev) => {
                const Icon = iconForDevice(dev.kind);
                return (
                  <div key={dev.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#008069]/12 dark:bg-[#00E5B0]/15 text-[#008069] dark:text-[#00E5B0] flex items-center justify-center shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate">
                          {dev.name} {dev.isPrimary ? '(Primary)' : ''}
                        </div>
                        <div className="text-xs text-[#667781] dark:text-[#869EA6] truncate">
                          {dev.platform} · Independent sync · {formatListTimestamp(dev.lastActiveAtMs)}
                        </div>
                      </div>
                    </div>
                    {!dev.isPrimary && (
                      <button
                        type="button"
                        onClick={() => onRemoveDevice(dev.id)}
                        aria-label={`Log out ${dev.name}`}
                        className="p-2 rounded-full text-red-500 hover:bg-red-500/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
