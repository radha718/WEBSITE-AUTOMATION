import React from 'react';
import { BorderBeam } from 'border-beam';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

interface AnnouncementBadgeProps {
  badgeTag?: string;
  label: string;
}

export const AnnouncementBadge: React.FC<AnnouncementBadgeProps> = ({
  badgeTag = 'New',
  label,
}) => {
  const prefersReducedMotion = usePrefersReducedMotion();

  return (
    <div className="inline-flex justify-center">
      <BorderBeam
        size="sm"
        colorVariant="colorful"
        theme="dark"
        duration={3.2}
        strength={0.92}
        brightness={1.35}
        saturation={1.3}
        hueRange={40}
        borderRadius={9999}
        active={!prefersReducedMotion}
        className="rounded-full"
      >
        <div className="relative inline-flex cursor-default select-none items-center gap-2 rounded-full bg-[#090F0B]/90 px-3.5 py-1.5 text-[13px] font-medium tracking-[-0.01em] text-white/90 shadow-sm shadow-black/25 ring-1 ring-white/10 backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366]/15 px-2 py-0.5 text-[11px] font-semibold tracking-tight text-[#4ADE80] ring-1 ring-[#25D366]/30">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#25D366] shadow-[0_0_8px_rgba(37,211,102,0.9)]"
              aria-hidden="true"
            />
            {badgeTag}
          </span>
          <span className="text-white/90">{label}</span>
        </div>
      </BorderBeam>
    </div>
  );
};
