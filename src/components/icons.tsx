// ===== ชุดไอคอน SVG ของแอป (แทนอิโมจิทั้งหมด — คมชัดทุกขนาด) =====
import {
  Aperture, Asterisk, Atom, Blocks, Box, Cloud, Database, Github, Gift, Globe, Handshake,
  Hexagon, Layers, Mountain, Network, PartyPopper, Rocket, Route, Smile, Sparkles, Telescope,
  Waves, Wrench, Zap, Bot, Code2, Plug, MessageSquare, type LucideIcon,
} from 'lucide-react';
import type { ProviderDef } from '../types';

// ---------- ไอคอนผู้ให้บริการ AI ----------
const PROVIDER_ICONS: Record<string, LucideIcon> = {
  aperture: Aperture,
  asterisk: Asterisk,
  sparkle: Sparkles,
  globe: Globe,
  bolt: Zap,
  waves: Waves,
  xmark: Hexagon,
  mountain: Mountain,
  telescope: Telescope,
  handshake: Handshake,
  party: PartyPopper,
  layers: Layers,
  smile: Smile,
  cloud: Cloud,
  box: Box,
  wrench: Wrench,
  gift: Gift,
  route: Route,
};

export function ProviderMark({ provider, size = 44 }: { provider: Pick<ProviderDef, 'gradient' | 'icon' | 'name'>; size?: number }) {
  const Icon = PROVIDER_ICONS[provider.icon] ?? Hexagon;
  return (
    <div
      className="rounded-xl flex items-center justify-center shrink-0 shadow-lg relative overflow-hidden"
      style={{ width: size, height: size, background: provider.gradient }}
      title={provider.name}
    >
      <div className="absolute inset-0 bg-white/10" style={{ maskImage: 'linear-gradient(135deg, white, transparent 60%)', WebkitMaskImage: 'linear-gradient(135deg, white, transparent 60%)' }} />
      <Icon size={size * 0.52} color="white" strokeWidth={2.2} className="drop-shadow" />
    </div>
  );
}

// ---------- ไอคอนทั่วไปในการไล่เฉดสี ----------
const GLYPHS: Record<string, LucideIcon> = {
  plug: Plug, blocks: Blocks, network: Network, github: Github, bot: Bot, code: Code2,
  database: Database, rocket: Rocket, message: MessageSquare, atom: Atom, wrench: Wrench, globe: Globe, bolt: Zap,
};

export function Glyph({ name, size = 40, gradient }: { name: string; size?: number; gradient?: string }) {
  const Icon = GLYPHS[name] ?? Plug;
  return (
    <div
      className="rounded-xl flex items-center justify-center shrink-0"
      style={{
        width: size, height: size,
        background: gradient ?? 'linear-gradient(135deg, color-mix(in srgb, var(--acc1) 30%, transparent), color-mix(in srgb, var(--acc2) 30%, transparent))',
        border: '1px solid var(--border)',
      }}
    >
      <Icon size={size * 0.5} strokeWidth={2.1} style={{ color: 'var(--text)' }} />
    </div>
  );
}

// ---------- อวตารเอเจนต์ (ภาพที่เจนไว้) ----------
export function AgentAvatar({ src, size = 48, color }: { src: string; size?: number; color?: string }) {
  return (
    <img
      src={src}
      alt=""
      className="rounded-2xl object-cover shrink-0"
      style={{ width: size, height: size, border: `2px solid ${color ?? 'var(--border)'}`, boxShadow: color ? `0 4px 18px -4px ${color}66` : undefined }}
    />
  );
}
