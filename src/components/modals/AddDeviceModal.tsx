import React, { useEffect, useRef, useState } from 'react';
import type { DeviceCategory, VendorKey } from '../../types/topology';
import { ToolbarIcon } from '../icons/NetworkIcons';

interface AddDeviceModalProps {
  open: boolean;
  onClose: () => void;
  onAddDevice: (payload: {
    label: string;
    model: string;
    ip: string;
    category: DeviceCategory;
    vendor: VendorKey;
    bandwidth?: string;
    vlans: number[];
  }) => void;
}

interface Preset {
  title: string;
  category: DeviceCategory;
  vendor: VendorKey;
  model: string;
  defaultLabel: string;
  defaultIp: string;
  defaultVlans: number[];
}

const PRESETS: Preset[] = [
  {
    title: 'CCTV (VLAN 1)',
    category: 'cctv',
    vendor: 'none',
    model: 'IP Camera CCTV',
    defaultLabel: 'PLTGU-CCTV-01',
    defaultIp: '192.168.141.10',
    defaultVlans: [1],
  },
  {
    title: 'Sec Cam (1202)',
    category: 'cctv',
    vendor: 'none',
    model: 'Security Camera',
    defaultLabel: 'PLTGU-SECCAM-01',
    defaultIp: '10.8.140.135',
    defaultVlans: [1202],
  },
  {
    title: 'NVR / VMS (1209)',
    category: 'nvr',
    vendor: 'none',
    model: 'NVR / VMS Server',
    defaultLabel: 'PLTGU-NVR-01',
    defaultIp: '172.16.115.130',
    defaultVlans: [1209, 1202, 1],
  },
  {
    title: 'Switch Aruba',
    category: 'access-switch',
    vendor: 'hpe-aruba',
    model: 'Aruba 6100',
    defaultLabel: 'PLTGU-CILEGON-NEW-AS1',
    defaultIp: '10.8.140.60',
    defaultVlans: [120],
  },
  {
    title: 'Switch Cisco',
    category: 'access-switch',
    vendor: 'cisco',
    model: 'C9200L-24P',
    defaultLabel: 'PLTGU-CILEGON-NEW-AS2',
    defaultIp: '10.8.140.61',
    defaultVlans: [120],
  },
  {
    title: 'Switch TP-Link',
    category: 'access-switch',
    vendor: 'tplink',
    model: 'SG-3210',
    defaultLabel: 'PLTGU-CILEGON-NEW-AS3',
    defaultIp: '10.8.140.62',
    defaultVlans: [120],
  },
  {
    title: 'AP AC',
    category: 'ap',
    vendor: 'ap-ac',
    model: 'Wireless AP',
    defaultLabel: 'PLTGU-AP-BARU',
    defaultIp: '',
    defaultVlans: [1210, 1211],
  },
  {
    title: 'AP REYYE',
    category: 'ap',
    vendor: 'ap-reyee',
    model: 'Wireless AP',
    defaultLabel: 'PLTGU-AP-REYEE-NEW',
    defaultIp: '',
    defaultVlans: [1210, 1211],
  },
  {
    title: 'AP EnGenius',
    category: 'ap',
    vendor: 'engenius',
    model: 'Wireless AP',
    defaultLabel: 'PLTGU-AP-ENGENIUS',
    defaultIp: '',
    defaultVlans: [1210, 1211],
  },
  {
    title: 'Firewall Fortinet',
    category: 'firewall',
    vendor: 'fortinet',
    model: 'FORTIGATE 100F',
    defaultLabel: 'PLTGUCILEGON-FW02',
    defaultIp: '10.8.140.63',
    defaultVlans: [120],
  },
  {
    title: 'ISP Cloud',
    category: 'isp',
    vendor: 'indibiz',
    model: 'ISP Uplink',
    defaultLabel: 'INDIBIZ BACKUP',
    defaultIp: '',
    defaultVlans: [],
  },
];

export const AddDeviceModal: React.FC<AddDeviceModalProps> = ({ open, onClose, onAddDevice }) => {
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [label, setLabel] = useState(PRESETS[0].defaultLabel);
  const [model, setModel] = useState(PRESETS[0].model);
  const [ip, setIp] = useState(PRESETS[0].defaultIp);
  const [bandwidth, setBandwidth] = useState('100 Mbps');
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const preset = PRESETS[selectedPresetIdx];

  const applyPreset = (idx: number) => {
    setSelectedPresetIdx(idx);
    setLabel(PRESETS[idx].defaultLabel);
    setModel(PRESETS[idx].model);
    setIp(PRESETS[idx].defaultIp);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) {
      setError('Hostname atau label perangkat wajib diisi.');
      return;
    }
    onAddDevice({
      label: label.trim(),
      model: model.trim() || preset.model,
      ip: ip.trim(),
      category: preset.category,
      vendor: preset.vendor,
      bandwidth: preset.category === 'isp' ? bandwidth.trim() : undefined,
      vlans: preset.defaultVlans,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-device-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-[var(--border-strong)] bg-[var(--bg-panel)] overflow-hidden"
        style={{ boxShadow: 'var(--shadow-float)' }}
      >
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3">
          <h2 id="add-device-title" className="text-[14px] font-bold text-[var(--text-primary)]">
            Tambah Perangkat ke Kanvas
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog tambah perangkat"
            className="inline-flex h-9 w-9 items-center justify-center rounded border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
          >
            <ToolbarIcon name="close" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div>
            <div className="text-[11.5px] font-semibold text-[var(--text-secondary)] mb-2">
              Pilih Template Perangkat
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {PRESETS.map((p, idx) => {
                const active = idx === selectedPresetIdx;
                return (
                  <button
                    key={p.title}
                    type="button"
                    aria-pressed={active}
                    onClick={() => applyPreset(idx)}
                    className="min-h-[40px] rounded border px-2 py-1.5 text-[11.5px] font-semibold text-center transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--brand-primary)' : 'var(--bg-subtle)',
                      borderColor: active ? 'var(--brand-primary)' : 'var(--border-subtle)',
                      color: active ? 'var(--brand-primary-ink)' : 'var(--text-primary)',
                    }}
                  >
                    {p.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-dev-label"
                className="block text-[11.5px] font-semibold text-[var(--text-secondary)] mb-1"
              >
                Hostname / Nama Perangkat
              </label>
              <input
                ref={inputRef}
                id="add-dev-label"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full h-10 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[12.5px] font-semibold text-[var(--text-primary)]"
              />
            </div>
            <div>
              <label
                htmlFor="add-dev-model"
                className="block text-[11.5px] font-semibold text-[var(--text-secondary)] mb-1"
              >
                Model
              </label>
              <input
                id="add-dev-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full h-10 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 text-[12.5px] text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="add-dev-ip"
                className="block text-[11.5px] font-semibold text-[var(--text-secondary)] mb-1"
              >
                IP Management (Opsional)
              </label>
              <input
                id="add-dev-ip"
                type="text"
                value={ip}
                onChange={(e) => setIp(e.target.value)}
                placeholder="10.8.140.x"
                className="w-full h-10 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 font-mono-tech text-[12.5px] text-[var(--text-primary)]"
              />
            </div>
            {preset.category === 'isp' && (
              <div>
                <label
                  htmlFor="add-dev-bw"
                  className="block text-[11.5px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Bandwidth
                </label>
                <input
                  id="add-dev-bw"
                  type="text"
                  value={bandwidth}
                  onChange={(e) => setBandwidth(e.target.value)}
                  className="w-full h-10 rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2.5 font-mono-tech text-[12.5px] text-[var(--text-primary)]"
                />
              </div>
            )}
          </div>

          {error && (
            <p role="alert" className="text-[12px] font-semibold text-[var(--trunk-accent)]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-4 text-[12.5px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="h-10 rounded px-4 text-[12.5px] font-semibold"
              style={{
                backgroundColor: 'var(--brand-primary)',
                color: 'var(--brand-primary-ink)',
              }}
            >
              Tambahkan ke Kanvas
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
