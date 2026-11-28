import React, { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react';
import { HomeSliderPhoto } from '../types';

interface HomeSliderPopupProps {
  photos: HomeSliderPhoto[];
  isHomeVisible: boolean;
}

export const HomeSliderPopup: React.FC<HomeSliderPopupProps> = ({ photos, isHomeVisible }) => {
  const [dismissed, setDismissed] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  const validPhotos = (photos || []).filter((p) => p && p.imageUrl).slice(0, 7);

  useEffect(() => {
    if (currentIndex >= validPhotos.length && validPhotos.length > 0) {
      setCurrentIndex(0);
    }
  }, [validPhotos.length, currentIndex]);

  useEffect(() => {
    if (!isHomeVisible || dismissed || validPhotos.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % validPhotos.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isHomeVisible, dismissed, validPhotos.length]);

  // Never show if no photo uploaded, not on home view, or user closed it
  if (!isHomeVisible || dismissed || validPhotos.length === 0) {
    return null;
  }

  const activePhoto = validPhotos[currentIndex] || validPhotos[0];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + validPhotos.length) % validPhotos.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % validPhotos.length);
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-xs"
      onClick={() => setDismissed(true)}
    >
      {/* Container dynamically shrink-wraps to natural photo dimensions with zoom-out-in effect */}
      <div
        key={activePhoto.id}
        onClick={(e) => e.stopPropagation()}
        className="relative inline-flex flex-col items-center bg-slate-950/95 rounded-2xl shadow-2xl border border-amber-400/50 overflow-hidden max-w-[92vw] max-h-[88vh] w-auto h-auto animate-zoom-out-in"
      >
        {/* Close button */}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="पॉपअप बंद करें"
          className="absolute top-2.5 right-2.5 z-30 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-slate-950/80 hover:bg-rose-600 text-white border border-white/25 shadow-lg transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Image Wrapper: preserves exact natural aspect ratio of uploaded photo */}
        <div className="relative flex items-center justify-center bg-black/40">
          {activePhoto.linkUrl ? (
            <a href={activePhoto.linkUrl} target="_blank" rel="noreferrer" className="block">
              <img
                key={activePhoto.imageUrl}
                src={activePhoto.imageUrl}
                alt={activePhoto.caption || 'EmoneyO Notice'}
                className="block w-auto h-auto max-w-[90vw] sm:max-w-[82vw] max-h-[74vh] object-contain animate-slide-zoom"
              />
            </a>
          ) : (
            <img
              key={activePhoto.imageUrl}
              src={activePhoto.imageUrl}
              alt={activePhoto.caption || 'EmoneyO Notice'}
              className="block w-auto h-auto max-w-[90vw] sm:max-w-[82vw] max-h-[74vh] object-contain animate-slide-zoom"
            />
          )}

          {/* Left / Right Slider Controls when more than 1 photo */}
          {validPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="पिछली तस्वीर"
                className="absolute left-2 top-1/2 -translate-y-1/2 z-20 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-slate-950/70 hover:bg-blue-600 text-white border border-white/20 shadow-md transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="अगली तस्वीर"
                className="absolute right-2 top-1/2 -translate-y-1/2 z-20 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-slate-950/70 hover:bg-blue-600 text-white border border-white/20 shadow-md transition-colors cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {/* Optional Caption / Dots Footer */}
        {(activePhoto.caption || activePhoto.linkUrl || validPhotos.length > 1) && (
          <div className="w-full px-3.5 py-2.5 bg-slate-900/95 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-white">
            <div className="min-w-0 flex-1">
              {activePhoto.caption && (
                <p className="text-xs sm:text-sm font-bold text-amber-200 safe-wrap leading-snug">
                  {activePhoto.caption}
                </p>
              )}
              {activePhoto.linkUrl && (
                <a
                  href={activePhoto.linkUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-cyan-300 hover:underline mt-0.5"
                >
                  <span>लिंक खोलें</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {validPhotos.length > 1 && (
              <div className="flex items-center gap-1.5 shrink-0">
                {validPhotos.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`स्लाइड ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === currentIndex ? 'w-5 bg-amber-400' : 'w-2 bg-slate-600 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
