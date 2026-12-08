import React from 'react';
import { Megaphone, Sparkles } from 'lucide-react';

interface AnnouncementBarProps {
  text: string;
}

export const AnnouncementBar: React.FC<AnnouncementBarProps> = ({ text }) => {
  return (
    <div
      className="relative z-20 w-full text-white border-b border-blue-500/25 select-none overflow-hidden h-9 flex items-center"
      style={{
        background: 'linear-gradient(180deg, #060c20 0%, #0a1432 100%)',
        boxShadow: 'inset 0 2px 6px rgba(0,0,0,0.65)',
      }}
    >
      <div className="max-w-6xl mx-auto w-full px-2 sm:px-4 flex items-center overflow-hidden gap-2.5">
        <div className="flex items-center gap-1.5 text-amber-300 font-black text-[10px] sm:text-xs shrink-0 z-10 pr-2 border-r border-blue-400/25">
          <Megaphone className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="tracking-wide whitespace-nowrap">लाइव अलर्ट</span>
        </div>

        {/* Slow marquee container */}
        <div className="flex-1 overflow-hidden relative">
          <div className="animate-marquee-slow whitespace-nowrap text-[11px] sm:text-xs font-bold text-amber-100/95 tracking-wide">
            {text} &nbsp;&nbsp;&nbsp;&nbsp; ★ &nbsp;&nbsp;&nbsp;&nbsp; {text}
          </div>
        </div>
      </div>
    </div>
  );
};
