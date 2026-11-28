import React from 'react';
import { AvatarFrameType } from '../types';

export interface FrameDefinition {
  id: AvatarFrameType;
  name: string;
  hindiName: string;
  tag: string;
  desc: string;
  icon: string;
  gradient: string;
  glowColor: string;
  themeCategory: 'rainbow' | 'golden' | 'neon' | 'mystic' | 'elemental';
}

export const ALL_AVATAR_FRAMES: FrameDefinition[] = [
  {
    id: 'rainbow_vortex',
    name: 'Rainbow Flame Vortex',
    hindiName: '3D सतरंगी फ्लेम वोर्टेक्स',
    tag: 'ULTRA 3D',
    desc: 'घूर्णन करती सतरंगी अग्नि ज्वाला व नियॉन स्पार्क्स (Live Swirling Rainbow Plasma)',
    icon: '🌈',
    gradient: 'from-pink-500 via-amber-400 to-purple-600',
    glowColor: 'rgba(255, 0, 128, 0.7)',
    themeCategory: 'rainbow',
  },
  {
    id: 'royal_gold_wings',
    name: 'Imperial Royal Gold Wings',
    hindiName: 'शाही विंग्ड गोल्डन क्राउन',
    tag: 'ROYAL VIP',
    desc: '3D दिव्य पंख, 3 गोल्डन स्टार्स एवं 24K गोल्ड बार्डर (Golden Wings & 3-Star Crest)',
    icon: '👑',
    gradient: 'from-amber-300 via-yellow-500 to-amber-700',
    glowColor: 'rgba(245, 158, 11, 0.85)',
    themeCategory: 'golden',
  },
  {
    id: 'eclipse_halo',
    name: 'Solar Eclipse Dual Halo',
    hindiName: 'सोलर एक्लिप्स नियॉन हेलो',
    tag: 'NEON COSMIC',
    desc: 'इंटीरियर डीप गोल्ड सन कोरोना + एक्सटीरियर इलेक्ट्रिक सायन हेलो (Eclipse Neon Aura)',
    icon: '🪐',
    gradient: 'from-cyan-400 via-blue-600 to-amber-500',
    glowColor: 'rgba(6, 182, 212, 0.8)',
    themeCategory: 'neon',
  },
  {
    id: 'cyber_storm',
    name: 'Cyber Lightning Arc Storm',
    hindiName: 'साइबर इलेक्ट्रिक थंडर स्टॉर्म',
    tag: 'HIGH VOLTAGE',
    desc: 'हाई वोल्टेज इलेक्ट्रिक स्पार्क्स, नियॉन प्लाज्मा रिंग (Lightning Plasma Arc)',
    icon: '⚡',
    gradient: 'from-violet-500 via-fuchsia-500 to-cyan-400',
    glowColor: 'rgba(168, 85, 247, 0.85)',
    themeCategory: 'neon',
  },
  {
    id: 'arcana_portal',
    name: 'Mystical Arcana Eye Portal',
    hindiName: 'मिस्टिकल अर्काना आई पोर्टल',
    tag: 'LEGENDARY',
    desc: 'गोल्डन आई ऑफ विजडम, कॉस्मिक रून्स रिंग व इलेक्ट्रिक बोल्ट्स (All-Seeing Eye Portal)',
    icon: '👁️',
    gradient: 'from-purple-600 via-indigo-600 to-cyan-400',
    glowColor: 'rgba(147, 51, 234, 0.85)',
    themeCategory: 'mystic',
  },
  {
    id: 'celestial_wings',
    name: 'Celestial Platinum Angel Wings',
    hindiName: 'सेलेस्टियल प्लैटिनम एंजेल विंग्स',
    tag: '3D ANGELIC',
    desc: '3D डायमंड-प्लैटिनम पंख और क्रिस्टल रत्न ताज के साथ दिव्य आभा (Platinum Angelic Crest)',
    icon: '🪽',
    gradient: 'from-sky-300 via-amber-200 to-indigo-400',
    glowColor: 'rgba(56, 189, 248, 0.85)',
    themeCategory: 'golden',
  },
  {
    id: 'phoenix_flame',
    name: 'Immortal Phoenix Wings Fire',
    hindiName: 'फीनिक्स गोल्डन फ्लेम विंग्स',
    tag: 'MYTHIC 3D',
    desc: 'सुनहरी-नारंगी फीनिक्स लपटें और चमकता रत्न ताज (Immortal Flame Halo)',
    icon: '🦚',
    gradient: 'from-amber-400 via-orange-600 to-rose-600',
    glowColor: 'rgba(249, 115, 22, 0.9)',
    themeCategory: 'elemental',
  },
  {
    id: 'ruby_empress',
    name: 'Ruby Empress Scarlet Neon',
    hindiName: 'रूबी एम्प्रेस क्रिमसन नियॉन',
    tag: 'VIP RUBY',
    desc: 'लाल रूबी रत्न का 3D कट, सुनहरा क्राउन और मैजेंटा-स्केरलेट नियॉन लेज़र रिंग',
    icon: '❤️‍🔥',
    gradient: 'from-rose-500 via-red-600 to-amber-400',
    glowColor: 'rgba(244, 63, 94, 0.9)',
    themeCategory: 'neon',
  },
  {
    id: 'sapphire_thunder',
    name: 'Sapphire Storm Trident',
    hindiName: 'सफायर थंडर रॉयल ऑरा',
    tag: 'ELECTRIC 3D',
    desc: 'नीलमणि क्रिस्टल बेज़ल और डुअल-टोन इलेक्ट्रिक आर्क (Deep Sapphire Plasma)',
    icon: '🌩️',
    gradient: 'from-blue-500 via-cyan-400 to-indigo-700',
    glowColor: 'rgba(37, 99, 235, 0.9)',
    themeCategory: 'neon',
  },
  {
    id: 'holographic_3d',
    name: '3D Holographic Chameleon Prism',
    hindiName: '3D होलोग्राफिक क्रोम प्रिज्म',
    tag: '3D PRISM',
    desc: '7-कलर गिरगिट मेटैलिक शाइन व मल्टी-लेयर ग्लास बेवल (Iridescent Rainbow Chrome)',
    icon: '🔮',
    gradient: 'from-cyan-300 via-fuchsia-400 to-amber-300',
    glowColor: 'rgba(232, 121, 249, 0.85)',
    themeCategory: 'rainbow',
  },
  {
    id: 'rose_gold_luxe',
    name: 'Rose Gold Diamond Luxe',
    hindiName: 'रोज़ गोल्ड डायमंड लक्स',
    tag: 'LUXURY 3D',
    desc: 'शैम्पेन रोज़-गोल्ड मेटैलिक रिंग और चौकोनी डायमंड चमक (Luxury Rose Gold)',
    icon: '🏵️',
    gradient: 'from-pink-300 via-amber-300 to-rose-500',
    glowColor: 'rgba(251, 113, 133, 0.8)',
    themeCategory: 'golden',
  },
  {
    id: 'jade_dragon',
    name: 'Imperial Jade Neon Dragon',
    hindiName: 'जेड ड्रैगन नियॉन एनर्जी',
    tag: 'DRAGON AURA',
    desc: 'गहरा पन्ना जेड गोल्ड के साथ और हरे-सुनहरे लेज़र रिंग का अनूठा संगम',
    icon: '🐉',
    gradient: 'from-emerald-400 via-lime-400 to-amber-400',
    glowColor: 'rgba(16, 185, 129, 0.85)',
    themeCategory: 'elemental',
  },
  {
    id: 'auric_aurora',
    name: 'Northern Aurora Gold Mix',
    hindiName: 'ऑरिक ऑरोरा रेनबो मिक्स',
    tag: 'AURORA 3D',
    desc: 'नॉर्दर्न लाइट्स व 24K गोल्ड का अद्भुत डबल लेयर मिश्रण (Aurora Borealis Glow)',
    icon: '🌠',
    gradient: 'from-teal-300 via-violet-500 to-amber-400',
    glowColor: 'rgba(45, 212, 191, 0.85)',
    themeCategory: 'rainbow',
  },
  {
    id: 'obsidian_prism',
    name: 'Obsidian Gold Tech Matrix',
    hindiName: 'ऑब्सीडियन ब्लैक-गोल्ड मैट्रिक्स',
    tag: 'ELITE PRO',
    desc: 'डार्क ऑब्सीडियन रिंग के चारों ओर लेज़र गोल्डन और सायन निऑन रिंग',
    icon: '🖤',
    gradient: 'from-slate-800 via-amber-400 to-cyan-400',
    glowColor: 'rgba(251, 191, 36, 0.85)',
    themeCategory: 'mystic',
  },
  {
    id: 'mixed_neon',
    name: 'Mixed Color Laser Prism',
    hindiName: 'मिक्स्ड नियॉन लेज़र स्पार्क',
    tag: 'MIXED COLOR',
    desc: 'ट्राई-कलर लेज़र स्वीप (मैजेंटा + गोल्ड + इलेक्ट्रिक सायन) का 3D लाइव मिक्स',
    icon: '✨',
    gradient: 'from-rose-500 via-amber-400 to-cyan-400',
    glowColor: 'rgba(244, 63, 94, 0.75)',
    themeCategory: 'rainbow',
  },
  {
    id: 'gold',
    name: 'Kohinoor 24K Royal Gold',
    hindiName: '24K कोहिनूर इम्पीरियल गोल्ड',
    tag: 'PREMIUM',
    desc: 'शुद्ध 24K गोल्ड मिरर रिफ्लेक्शन, स्पेक्युलर लाइट व वार्म एम्बर आभा (24K Gold)',
    icon: '🪙',
    gradient: 'from-yellow-300 via-amber-500 to-yellow-600',
    glowColor: 'rgba(234, 179, 8, 0.85)',
    themeCategory: 'golden',
  },
  {
    id: 'fire',
    name: 'Inferno Blazing Fire',
    hindiName: '3D इन्फर्नो ब्लेज़िंग फायर',
    tag: 'HOT LIVE',
    desc: 'धधकती लपटें व अग्नि ज्वाला तरंगें (Blazing Fire Flames)',
    icon: '🔥',
    gradient: 'from-red-500 via-orange-500 to-amber-500',
    glowColor: 'rgba(239, 68, 68, 0.8)',
    themeCategory: 'elemental',
  },
  {
    id: 'water',
    name: 'Oceanic Hydro Vortex',
    hindiName: 'ओशनिक हाइड्रो वोर्टेक्स',
    tag: 'ELEMENTAL',
    desc: 'गहरे समंदर की लहरें व इलेक्ट्रिक एक्वा लिक्विड रिपल (Liquid Aqua Waves)',
    icon: '💧',
    gradient: 'from-blue-600 via-cyan-400 to-teal-400',
    glowColor: 'rgba(6, 182, 212, 0.75)',
    themeCategory: 'elemental',
  },
  {
    id: 'cyber',
    name: 'Hyper Cybergrid Matrix',
    hindiName: 'हाइपर साइबरग्रिड नियॉन',
    tag: 'CYBER PUNK',
    desc: 'अल्ट्रा-ब्राइट पर्पल-पिंक लेज़र साइबरग्रिड (Neon Punk Matrix)',
    icon: '👾',
    gradient: 'from-fuchsia-500 via-purple-600 to-cyan-400',
    glowColor: 'rgba(217, 70, 239, 0.85)',
    themeCategory: 'neon',
  },
  {
    id: 'diamond',
    name: 'Prism Diamond Crystal',
    hindiName: 'प्रिज्म डायमंड क्रिस्टल',
    tag: 'CRYSTAL',
    desc: 'हीरा क्रिस्टल शाइन व मल्टी-फेसेटेड स्टारलाइट ग्लिंट्स (Diamond Shimmer)',
    icon: '💎',
    gradient: 'from-pink-300 via-white to-sky-300',
    glowColor: 'rgba(244, 114, 182, 0.8)',
    themeCategory: 'mystic',
  },
  {
    id: 'galaxy',
    name: 'Cosmic Nebula Galaxy',
    hindiName: 'कॉस्मिक नेबुला गैलेक्सी',
    tag: 'COSMIC',
    desc: 'ब्रह्मांडीय नेबुला, पर्पल डस्ट व अनंत सितारे (Infinite Cosmic Nebula)',
    icon: '🌌',
    gradient: 'from-indigo-600 via-purple-600 to-pink-500',
    glowColor: 'rgba(99, 102, 241, 0.8)',
    themeCategory: 'mystic',
  },
  {
    id: 'emerald',
    name: 'Imperial Emerald King',
    hindiName: 'इम्पीरियल पन्ना रत्न',
    tag: 'GEMSTONE',
    desc: 'चमकता शाही पन्ना रत्न व प्रकृति की जीवंत हरी आभा (Emerald Gem Ring)',
    icon: '🌿',
    gradient: 'from-emerald-400 via-teal-500 to-green-600',
    glowColor: 'rgba(16, 185, 129, 0.8)',
    themeCategory: 'elemental',
  },
  {
    id: 'elemental_ice',
    name: 'Frost Ice Crystal Spikes',
    hindiName: 'फ्रॉस्ट आइस क्रिस्टल स्पाइक्स',
    tag: 'FROST',
    desc: 'हिमालयी बर्फ की स्पाइक्स व क्रायोजेनिक डायमंड चमक (Glacial Frost Spikes)',
    icon: '❄️',
    gradient: 'from-sky-300 via-blue-400 to-indigo-500',
    glowColor: 'rgba(56, 189, 248, 0.85)',
    themeCategory: 'elemental',
  },
  {
    id: 'rainbow',
    name: 'Supernova Rainbow Aura',
    hindiName: 'सतरंगी रेनबो सुपरनोवा',
    tag: 'RAINBOW',
    desc: 'सतरंगी इंद्रधनुष स्पेक्ट्रम व निरंतर बहती रंगीन ऊर्जा (Rainbow Flow)',
    icon: '🎨',
    gradient: 'from-rose-500 via-amber-400 to-purple-600',
    glowColor: 'rgba(255, 0, 128, 0.7)',
    themeCategory: 'rainbow',
  },
  {
    id: 'classic',
    name: 'Titanium Brushed Silver',
    hindiName: 'टाइटेनियम क्लासिक रिंग',
    tag: 'CLEAN',
    desc: 'सुरुचिपूर्ण ब्रश टाइटेनियम मैटेलिक बेज़ल (Minimal Titanium)',
    icon: '🛡️',
    gradient: 'from-slate-300 via-slate-100 to-slate-400',
    glowColor: 'rgba(148, 163, 184, 0.5)',
    themeCategory: 'golden',
  },
];

export interface LiveAvatarFrameProps {
  frame?: AvatarFrameType | string;
  profilePic?: string | null;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | number;
  className?: string;
  onClick?: () => void;
  badge?: React.ReactNode;
  showEditButton?: boolean;
  onEditClick?: () => void;
  showFrameSelectorButton?: boolean;
  onFrameSelectorClick?: () => void;
  interactive?: boolean;
}

export const LiveAvatarFrame: React.FC<LiveAvatarFrameProps> = ({
  frame = 'rainbow_vortex',
  profilePic,
  name = 'User',
  size = 'md',
  className = '',
  onClick,
  badge,
  showEditButton = false,
  onEditClick,
  showFrameSelectorButton = false,
  onFrameSelectorClick,
  interactive = false,
}) => {
  const activeFrame: AvatarFrameType = (ALL_AVATAR_FRAMES.some((f) => f.id === frame)
    ? frame
    : 'rainbow_vortex') as AvatarFrameType;

  const getDimensions = () => {
    if (typeof size === 'number') {
      return { avatar: size, outer: size + 24 };
    }
    switch (size) {
      case 'xs':
        return { avatar: 34, outer: 44 };
      case 'sm':
        return { avatar: 46, outer: 60 };
      case 'md':
        return { avatar: 64, outer: 84 };
      case 'lg':
        return { avatar: 82, outer: 108 };
      case 'xl':
        return { avatar: 98, outer: 128 };
      case '2xl':
        return { avatar: 122, outer: 158 };
      default:
        return { avatar: 64, outer: 84 };
    }
  };

  const { avatar, outer } = getDimensions();
  const initial = name ? name.trim().charAt(0).toUpperCase() : 'U';
  const scaleFactor = Math.max(0.58, avatar / 72);

  // All animated layers use `.gpu-layer` and compositor-only `transform`/`opacity` + static `boxShadow` halos
  // Zero `filter: drop-shadow` on spinning nodes to guarantee 0 text jitter anywhere on the page.
  const renderFrameArtwork = () => {
    switch (activeFrame) {
      case 'rainbow_vortex':
        return (
          <>
            <div
              className="absolute inset-0 rounded-full blur-md opacity-75 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,0,128,0.45) 0%, rgba(255,170,0,0.35) 50%, rgba(0,255,200,0.45) 100%)',
              }}
            />
            <div
              className="absolute -inset-1.5 rounded-full animate-spin-conic opacity-95 pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #ff007f 0%, #ff8800 20%, #ffff00 38%, #00ffcc 58%, #0077ff 76%, #aa00ff 90%, #ff007f 100%)',
                boxShadow: '0 0 16px rgba(255,0,128,0.65), 0 0 22px rgba(0,255,200,0.45)',
              }}
            />
            <div
              className="absolute -inset-0.5 rounded-full animate-spin-conic-reverse opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 180deg, transparent 0%, #ff007f 28%, transparent 56%, #00ffea 82%, transparent 100%)',
              }}
            />
            <div
              className="absolute inset-0 rounded-full border border-white/70 pointer-events-none"
              style={{ boxShadow: 'inset 0 0 8px rgba(255, 255, 255, 0.7)' }}
            />
          </>
        );

      case 'eclipse_halo':
        return (
          <>
            <div
              className="absolute -inset-2.5 rounded-full blur-md opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(0, 229, 255, 0.75) 40%, rgba(0, 119, 255, 0.45) 75%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none gpu-layer"
              style={{
                border: '3px solid #00f0ff',
                boxShadow: '0 0 15px #00e5ff, 0 0 28px rgba(0, 150, 255, 0.65), inset 0 0 10px #00f0ff',
              }}
            />
            <div
              className="absolute -inset-0.5 rounded-full animate-spin-conic-slow pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 45deg, #ff3300 0%, #ff9900 35%, #ffcc00 60%, transparent 78%, transparent 100%)',
                opacity: 0.9,
              }}
            />
            <div
              className="absolute inset-0 rounded-full pointer-events-none"
              style={{ boxShadow: 'inset 0 0 10px rgba(255, 120, 0, 0.8), inset 0 0 4px rgba(255, 255, 255, 0.9)' }}
            />
          </>
        );

      case 'royal_gold_wings':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-sm opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(255, 215, 0, 0.65) 30%, rgba(245, 158, 11, 0.4) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic-slow gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #ffe066 0%, #d4af37 25%, #fff5a6 50%, #aa7c11 75%, #ffe066 100%)',
                boxShadow: '0 0 18px rgba(245, 158, 11, 0.85), inset 0 0 8px rgba(255, 255, 255, 0.7)',
              }}
            />
            <div className="absolute inset-0 rounded-full border-2 border-amber-200 pointer-events-none" />
            <div
              className="absolute top-1/2 -left-3.5 pointer-events-none z-10 gpu-layer"
              style={{ transform: `translateY(-50%) scale(${scaleFactor})` }}
            >
              <svg width="26" height="40" viewBox="0 0 28 42" fill="none">
                <path
                  d="M26 21C26 21 16 16 10 9C5 3 2 0 0 1C-1 3 2 8 6 14C2 13 0 14 0 16C0 18 3 21 7 24C3 24 1 26 1 28C1 30 4 33 9 34C16 35 26 21 26 21Z"
                  fill="url(#goldWingGradL)"
                />
                <defs>
                  <linearGradient id="goldWingGradL" x1="0" y1="0" x2="28" y2="42" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFF275" />
                    <stop offset="0.5" stopColor="#E5A600" />
                    <stop offset="1" stopColor="#8C5300" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div
              className="absolute top-1/2 -right-3.5 pointer-events-none z-10 gpu-layer"
              style={{ transform: `translateY(-50%) scaleX(-1) scale(${scaleFactor})` }}
            >
              <svg width="26" height="40" viewBox="0 0 28 42" fill="none">
                <path
                  d="M26 21C26 21 16 16 10 9C5 3 2 0 0 1C-1 3 2 8 6 14C2 13 0 14 0 16C0 18 3 21 7 24C3 24 1 26 1 28C1 30 4 33 9 34C16 35 26 21 26 21Z"
                  fill="url(#goldWingGradR)"
                />
                <defs>
                  <linearGradient id="goldWingGradR" x1="0" y1="0" x2="28" y2="42" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFF275" />
                    <stop offset="0.5" stopColor="#E5A600" />
                    <stop offset="1" stopColor="#8C5300" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div
              className="absolute -top-3 left-1/2 flex items-center gap-0.5 pointer-events-none z-20"
              style={{ transform: `translateX(-50%) scale(${Math.max(0.65, scaleFactor)})` }}
            >
              <span className="text-[10px] text-amber-200 leading-none">★</span>
              <span className="text-xs text-amber-300 leading-none">★</span>
              <span className="text-[10px] text-amber-200 leading-none">★</span>
            </div>
          </>
        );

      case 'celestial_wings':
        return (
          <>
            <div
              className="absolute -inset-2.5 rounded-full blur-md opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(125,211,252,0.7) 25%, rgba(251,191,36,0.45) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full animate-spin-conic-slow pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #e0f2fe 0%, #38bdf8 25%, #fde68a 50%, #818cf8 75%, #e0f2fe 100%)',
                boxShadow: '0 0 18px rgba(56,189,248,0.85), inset 0 0 10px #ffffff',
              }}
            />
            <div
              className="absolute top-1/2 -left-3.5 pointer-events-none z-10 gpu-layer"
              style={{ transform: `translateY(-50%) scale(${scaleFactor})` }}
            >
              <svg width="24" height="38" viewBox="0 0 28 42" fill="none">
                <path
                  d="M26 21C26 21 16 16 10 9C5 3 2 0 0 1C-1 3 2 8 6 14C2 13 0 14 0 16C0 18 3 21 7 24C3 24 1 26 1 28C1 30 4 33 9 34C16 35 26 21 26 21Z"
                  fill="url(#celWingGradL)"
                />
                <defs>
                  <linearGradient id="celWingGradL" x1="0" y1="0" x2="28" y2="42" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFFFFF" />
                    <stop offset="0.5" stopColor="#7DD3FC" />
                    <stop offset="1" stopColor="#6366F1" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <div
              className="absolute top-1/2 -right-3.5 pointer-events-none z-10 gpu-layer"
              style={{ transform: `translateY(-50%) scaleX(-1) scale(${scaleFactor})` }}
            >
              <svg width="24" height="38" viewBox="0 0 28 42" fill="none">
                <path
                  d="M26 21C26 21 16 16 10 9C5 3 2 0 0 1C-1 3 2 8 6 14C2 13 0 14 0 16C0 18 3 21 7 24C3 24 1 26 1 28C1 30 4 33 9 34C16 35 26 21 26 21Z"
                  fill="url(#celWingGradR)"
                />
                <defs>
                  <linearGradient id="celWingGradR" x1="0" y1="0" x2="28" y2="42" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#FFFFFF" />
                    <stop offset="0.5" stopColor="#7DD3FC" />
                    <stop offset="1" stopColor="#6366F1" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </>
        );

      case 'phoenix_flame':
        return (
          <>
            <div
              className="absolute -inset-2.5 rounded-full blur-md opacity-85 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(251,146,60,0.8) 25%, rgba(225,29,72,0.55) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1.5 rounded-full animate-spin-conic pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #fde047 0%, #f97316 30%, #e11d48 60%, #fbbf24 85%, #fde047 100%)',
                boxShadow: '0 0 22px rgba(249,115,22,0.9), inset 0 0 10px #fef08a',
              }}
            />
            <div
              className="absolute -inset-0.5 rounded-full animate-spin-conic-reverse opacity-70 pointer-events-none gpu-layer"
              style={{
                background: 'conic-gradient(from 90deg, transparent 0%, #fef08a 25%, transparent 55%, #fb7185 80%, transparent 100%)',
              }}
            />
          </>
        );

      case 'ruby_empress':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-md opacity-85 pointer-events-none gpu-layer"
              style={{
                background: 'radial-gradient(circle, rgba(244,63,94,0.8) 25%, rgba(251,191,36,0.4) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full animate-spin-conic-slow pointer-events-none gpu-layer"
              style={{
                background: 'conic-gradient(from 0deg, #fda4af 0%, #e11d48 30%, #fbbf24 55%, #be123c 80%, #fda4af 100%)',
                boxShadow: '0 0 20px rgba(244,63,94,0.9), inset 0 0 8px rgba(255,255,255,0.8)',
              }}
            />
            <div
              className="absolute -top-2 left-1/2 w-3 h-3 bg-gradient-to-br from-rose-300 via-red-600 to-amber-300 border border-white/80 rotate-45 pointer-events-none z-20"
              style={{ transform: 'translateX(-50%) rotate(45deg)' }}
            />
          </>
        );

      case 'sapphire_thunder':
        return (
          <>
            <div
              className="absolute -inset-2.5 rounded-full blur-md opacity-80 pointer-events-none gpu-layer"
              style={{
                background: 'radial-gradient(circle, rgba(37,99,235,0.8) 25%, rgba(34,211,238,0.5) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full animate-spin-conic-reverse pointer-events-none gpu-layer"
              style={{
                background: 'conic-gradient(from 0deg, #60a5fa 0%, #1d4ed8 30%, #22d3ee 55%, #312e81 80%, #60a5fa 100%)',
                boxShadow: '0 0 20px rgba(34,211,238,0.85), inset 0 0 10px #bae6fd',
              }}
            />
          </>
        );

      case 'holographic_3d':
        return (
          <>
            <div
              className="absolute -inset-2.5 rounded-full blur-md opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(103,232,249,0.6), rgba(240,171,252,0.6), rgba(253,224,71,0.6), rgba(103,232,249,0.6))',
              }}
            />
            <div
              className="absolute -inset-1.5 rounded-full animate-spin-conic pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #a5f3fc 0%, #f0abfc 25%, #fde047 50%, #6ee7b7 75%, #a5f3fc 100%)',
                boxShadow: '0 0 22px rgba(240,171,252,0.85), inset 0 0 10px #ffffff',
              }}
            />
            <div className="absolute inset-0 rounded-full border-2 border-white/80 pointer-events-none" />
          </>
        );

      case 'rose_gold_luxe':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-sm opacity-80 pointer-events-none gpu-layer"
              style={{
                background: 'radial-gradient(circle, rgba(251,113,133,0.6) 25%, rgba(253,186,116,0.45) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full animate-spin-conic-slow pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #ffe4e6 0%, #fb7185 25%, #fed7aa 50%, #e11d48 75%, #ffe4e6 100%)',
                boxShadow: '0 0 18px rgba(251,113,133,0.8), inset 0 0 8px #fff1f2',
              }}
            />
            <div className="absolute inset-0 rounded-full border border-amber-200/80 pointer-events-none" />
          </>
        );

      case 'jade_dragon':
        return (
          <>
            <div
              className="absolute -inset-2.5 rounded-full blur-md opacity-80 pointer-events-none gpu-layer"
              style={{
                background: 'radial-gradient(circle, rgba(16,185,129,0.75) 25%, rgba(250,204,21,0.4) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full animate-spin-conic pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #34d399 0%, #065f46 30%, #facc15 50%, #a3e635 75%, #34d399 100%)',
                boxShadow: '0 0 20px rgba(16,185,129,0.9), inset 0 0 8px #d1fae5',
              }}
            />
          </>
        );

      case 'auric_aurora':
        return (
          <>
            <div
              className="absolute -inset-2.5 rounded-full blur-md opacity-85 pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(45,212,191,0.6), rgba(168,85,247,0.6), rgba(251,191,36,0.6), rgba(45,212,191,0.6))',
              }}
            />
            <div
              className="absolute -inset-1.5 rounded-full animate-spin-conic pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #2dd4bf 0%, #8b5cf6 30%, #fbbf24 60%, #ec4899 85%, #2dd4bf 100%)',
                boxShadow: '0 0 20px rgba(45,212,191,0.85), inset 0 0 8px #ffffff',
              }}
            />
          </>
        );

      case 'obsidian_prism':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-md opacity-85 pointer-events-none gpu-layer"
              style={{
                background: 'radial-gradient(circle, rgba(251,191,36,0.7) 30%, rgba(34,211,238,0.5) 75%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1.5 rounded-full animate-spin-conic-slow pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #0f172a 0%, #fbbf24 22%, #0f172a 48%, #22d3ee 72%, #0f172a 100%)',
                boxShadow: '0 0 18px rgba(251,191,36,0.8), 0 0 24px rgba(34,211,238,0.55)',
              }}
            />
            <div className="absolute inset-0 rounded-full border-2 border-amber-300/80 pointer-events-none" />
          </>
        );

      case 'cyber_storm':
      case 'cyber':
        return (
          <>
            <div
              className="absolute -inset-2.5 rounded-full blur-md opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(168, 85, 247, 0.7) 30%, rgba(6, 182, 212, 0.6) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic-reverse gpu-layer"
              style={{
                background:
                  'conic-gradient(from 90deg, #00f0ff 0%, #a855f7 35%, #ec4899 50%, #00f0ff 80%, #a855f7 100%)',
                boxShadow:
                  '0 0 20px rgba(0, 240, 255, 0.85), 0 0 30px rgba(168, 85, 247, 0.65), inset 0 0 10px #00f0ff',
              }}
            />
            <div className="absolute inset-0 rounded-full border-2 border-white/75 pointer-events-none" />
          </>
        );

      case 'arcana_portal':
        return (
          <>
            <div
              className="absolute -inset-3 rounded-full blur-md opacity-85 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(147, 51, 234, 0.8) 20%, rgba(30, 27, 75, 0.8) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1.5 rounded-full pointer-events-none animate-spin-conic-slow gpu-layer"
              style={{
                border: '3px solid #c084fc',
                background: 'radial-gradient(circle, transparent 65%, rgba(147, 51, 234, 0.35) 100%)',
                boxShadow: '0 0 22px rgba(192, 132, 252, 0.9), inset 0 0 12px rgba(192, 132, 252, 0.8)',
              }}
            />
            <div
              className="absolute -top-3 left-1/2 pointer-events-none z-20"
              style={{ transform: `translateX(-50%) scale(${Math.max(0.65, scaleFactor)})` }}
            >
              <div className="w-5 h-5 rounded bg-gradient-to-tr from-amber-600 via-amber-300 to-yellow-100 flex items-center justify-center shadow border border-amber-200 rotate-45">
                <span className="text-[10px] -rotate-45 leading-none">👁️</span>
              </div>
            </div>
          </>
        );

      case 'elemental_ice':
        return (
          <>
            <div
              className="absolute -inset-2.5 rounded-full blur-md opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(56, 189, 248, 0.8) 20%, rgba(99, 102, 241, 0.4) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full animate-spin-conic-slow pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 45deg, #e0f2fe 0%, #38bdf8 25%, #bae6fd 50%, #0284c7 75%, #e0f2fe 100%)',
                boxShadow: '0 0 20px rgba(56, 189, 248, 0.85), inset 0 0 10px rgba(224, 242, 254, 0.8)',
              }}
            />
          </>
        );

      case 'mixed_neon':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-md opacity-85 pointer-events-none gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, rgba(244,63,94,0.6), rgba(245,158,11,0.6), rgba(6,182,212,0.6), rgba(244,63,94,0.6))',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic gpu-layer"
              style={{
                background: 'conic-gradient(from 0deg, #f43f5e 0%, #f59e0b 33%, #06b6d4 66%, #f43f5e 100%)',
                boxShadow: '0 0 18px rgba(244, 63, 94, 0.8), 0 0 28px rgba(6, 182, 212, 0.6), inset 0 0 8px #ffffff',
              }}
            />
          </>
        );

      case 'gold':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-sm opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(245, 158, 11, 0.7) 20%, rgba(217, 119, 6, 0.4) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic-slow gpu-layer"
              style={{
                background: 'conic-gradient(from 0deg, #fff275 0%, #d97706 25%, #fff9c4 50%, #b45309 75%, #fff275 100%)',
                boxShadow: '0 0 20px rgba(245, 158, 11, 0.9), inset 0 0 10px rgba(255, 255, 255, 0.8)',
              }}
            />
            <div className="absolute inset-0 rounded-full border-2 border-amber-300 pointer-events-none" />
          </>
        );

      case 'fire':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-md opacity-85 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(239, 68, 68, 0.7) 20%, rgba(249, 115, 22, 0.5) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic gpu-layer"
              style={{
                background: 'conic-gradient(from 0deg, #ef4444 0%, #f97316 35%, #fbbf24 60%, #dc2626 85%, #ef4444 100%)',
                boxShadow: '0 0 20px rgba(239, 68, 68, 0.9), 0 0 30px rgba(249, 115, 22, 0.7), inset 0 0 8px #ffedd5',
              }}
            />
          </>
        );

      case 'water':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-md opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(6, 182, 212, 0.7) 20%, rgba(37, 99, 235, 0.5) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic-reverse gpu-layer"
              style={{
                background: 'conic-gradient(from 0deg, #38bdf8 0%, #0284c7 35%, #06b6d4 60%, #2563eb 85%, #38bdf8 100%)',
                boxShadow: '0 0 20px rgba(6, 182, 212, 0.85), inset 0 0 10px rgba(255, 255, 255, 0.7)',
              }}
            />
          </>
        );

      case 'diamond':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-sm opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(244, 114, 182, 0.6) 20%, rgba(192, 132, 252, 0.5) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic-slow gpu-layer"
              style={{
                background: 'conic-gradient(from 0deg, #ffffff 0%, #f472b6 25%, #c084fc 50%, #38bdf8 75%, #ffffff 100%)',
                boxShadow: '0 0 22px rgba(244, 114, 182, 0.85), inset 0 0 10px rgba(255, 255, 255, 0.9)',
              }}
            />
          </>
        );

      case 'galaxy':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-md opacity-85 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(99, 102, 241, 0.7) 20%, rgba(168, 85, 247, 0.6) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic gpu-layer"
              style={{
                background: 'conic-gradient(from 0deg, #818cf8 0%, #c084fc 35%, #ec4899 60%, #4f46e5 85%, #818cf8 100%)',
                boxShadow: '0 0 22px rgba(129, 140, 248, 0.85), 0 0 32px rgba(168, 85, 247, 0.65), inset 0 0 10px #c084fc',
              }}
            />
          </>
        );

      case 'emerald':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-sm opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(16, 185, 129, 0.7) 20%, rgba(5, 150, 105, 0.5) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic-slow gpu-layer"
              style={{
                background: 'conic-gradient(from 0deg, #6ee7b7 0%, #059669 30%, #a7f3d0 50%, #047857 75%, #6ee7b7 100%)',
                boxShadow: '0 0 20px rgba(16, 185, 129, 0.9), inset 0 0 10px rgba(209, 250, 229, 0.8)',
              }}
            />
          </>
        );

      case 'rainbow':
        return (
          <>
            <div
              className="absolute -inset-2 rounded-full blur-md opacity-80 pointer-events-none gpu-layer"
              style={{
                background:
                  'radial-gradient(circle, rgba(239, 68, 68, 0.6) 20%, rgba(59, 130, 246, 0.5) 70%, transparent 100%)',
              }}
            />
            <div
              className="absolute -inset-1 rounded-full pointer-events-none animate-spin-conic gpu-layer"
              style={{
                background:
                  'conic-gradient(from 0deg, #ef4444 0%, #f59e0b 20%, #10b981 40%, #3b82f6 60%, #8b5cf6 80%, #ec4899 90%, #ef4444 100%)',
                boxShadow: '0 0 20px rgba(244, 63, 94, 0.8), inset 0 0 10px rgba(255, 255, 255, 0.8)',
              }}
            />
          </>
        );

      case 'classic':
      default:
        return (
          <div
            className="absolute -inset-0.5 rounded-full pointer-events-none border-2 border-slate-300 shadow-sm"
            style={{ background: 'linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 100%)' }}
          />
        );
    }
  };

  return (
    <div
      className={`frame-stage relative inline-flex items-center justify-center shrink-0 select-none ${className} ${
        interactive ? 'cursor-pointer hover:scale-105 active:scale-95 transition-transform' : ''
      }`}
      style={{ width: `${outer}px`, height: `${outer}px` }}
      onClick={onClick}
    >
      {renderFrameArtwork()}

      <div
        className="relative rounded-full overflow-hidden bg-slate-900 flex items-center justify-center shadow-inner z-10"
        style={{ width: `${avatar}px`, height: `${avatar}px` }}
      >
        {profilePic ? (
          <img
            src={profilePic}
            alt={name}
            className="w-full h-full object-cover"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-blue-700 via-indigo-600 to-purple-700 text-white font-black tracking-wider">
            <span style={{ fontSize: `${Math.round(avatar * 0.42)}px` }}>{initial}</span>
          </div>
        )}
      </div>

      {badge && <div className="absolute -bottom-1 -right-1 z-20">{badge}</div>}

      {showEditButton && onEditClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEditClick();
          }}
          title="फोटो बदलें"
          className="absolute -bottom-1 -right-1 p-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-full shadow-lg active:scale-90 transition-transform z-20 border border-white"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
              d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
              d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
        </button>
      )}

      {showFrameSelectorButton && onFrameSelectorClick && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onFrameSelectorClick();
          }}
          title="3D लाइव फ्रेम बदलें"
          className="absolute -top-1 -right-1 p-1.5 bg-gradient-to-r from-pink-500 via-amber-400 to-cyan-400 text-slate-950 rounded-full shadow-lg active:scale-90 transition-transform z-20 border border-white"
        >
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2l2.4 7.4H22l-6 4.6 2.3 7-6.3-4.6-6.3 4.6 2.3-7-6-4.6h7.6z" />
          </svg>
        </button>
      )}
    </div>
  );
};
