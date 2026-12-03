import React from 'react';
import { BorderBeam } from 'border-beam';
import { PikaIcon } from '@pikaicons/react';
import { ChevronRightIcon } from '@pikaicons/core-free';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

interface AnnouncementBadgeProps {
  badgeTag?: string;
  label: string;
  onClick?: () => void;
}

export const AnnouncementBadge: React.FC<AnnouncementBadgeProps> = ({
  badgeTag = 'New',
  label,
  onClick,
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
        <button
          type="button"
          onClick={onClick}
          className="group relative inline-flex items-center gap-2 rounded-full bg-[#090F0B]/90 px-3.5 py-1.5 text-[13px] font-medium tracking-[-0.01em] text-white/90 shadow-sm shadow-black/25 ring-1 ring-white/10 backdrop-blur-md transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] hover:bg-[#0D1711] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366]/60 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050806]"
        >
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#25D366]/15 px-2 py-0.5 text-[11px] font-semibold tracking-tight text-[#4ADE80] ring-1 ring-[#25D366]/30">
            <span
              className="h-1.5 w-1.5 rounded-full bg-[#25D366] shadow-[0_0_8px_rgba(37,211,102,0.9)]"
              aria-hidden="true"
            />
            {badgeTag}
          </span>
          <span className="text-white/90">{label}</span>
          <PikaIcon
            icon={ChevronRightIcon}
            size={14}
            strokeWidth={1.75}
            className="text-[#4ADE80]/85 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </button>
      </BorderBeam>
    </div>
  );
};
