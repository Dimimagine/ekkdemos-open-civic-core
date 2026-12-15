import React from 'react';
import type {SpeakItLens} from '../types.js';

interface IconProps {
 size?: number;
 className?: string;
}

export function LensIcon({lens, size = 16, className}: {lens: SpeakItLens | 'auto'} & IconProps) {
 const common = {
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.85,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
  className,
 };

 switch (lens) {
  case 'tech':
   return (
    <svg {...common}>
     <rect x="4" y="4" width="6" height="6" rx="1.5" />
     <rect x="14" y="14" width="6" height="6" rx="1.5" />
     <path d="M10 7h5a2 2 0 0 1 2 2v5" />
     <path d="M7 10v5a2 2 0 0 0 2 2h5" />
    </svg>
   );
  case 'social':
   return (
    <svg {...common}>
     <circle cx="9" cy="8" r="3.2" />
     <path d="M3.5 19.5c.4-3.2 2.7-5 5.5-5s5.1 1.8 5.5 5" />
     <circle cx="16.8" cy="9.2" r="2.3" />
     <path d="M16.2 14.8c2.2.3 4 1.8 4.4 4.7" />
    </svg>
   );
  case 'sustain':
   return (
    <svg {...common}>
     <path d="M12 3L4.5 6.3v5.4c0 4.9 3.2 8.9 7.5 10.3 4.3-1.4 7.5-5.4 7.5-10.3V6.3L12 3z" />
     <path d="M9.5 12.2l1.8 1.8 3.6-3.8" />
    </svg>
   );
  case 'opinion':
   return (
    <svg {...common}>
     <circle cx="12" cy="12" r="8.5" />
     <polygon points="15.4 8.6 13.6 13.6 8.6 15.4 10.4 10.4 15.4 8.6" />
    </svg>
   );
  case 'auto':
  default:
   return (
    <svg {...common}>
     <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
     <path d="M18.5 16.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z" />
    </svg>
   );
 }
}

export function ReplyIcon({size = 15, className}: IconProps) {
 return (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
   <polyline points="9 14 4 9 9 4" />
   <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
  </svg>
 );
}

export function SparkIcon({size = 15, className}: IconProps) {
 return (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
   <path d="M12 2.8l2.1 5.6 5.6 2.1-5.6 2.1L12 18.2l-2.1-5.6-5.6-2.1 5.6-2.1L12 2.8z" />
  </svg>
 );
}

export function LayoutIcon({mode, size = 15, className}: {mode: 'stream' | 'zones'} & IconProps) {
 return mode === 'zones' ? (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
   <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
   <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
   <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
   <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
  </svg>
 ) : (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
   <line x1="4" y1="6" x2="20" y2="6" />
   <line x1="4" y1="12" x2="20" y2="12" />
   <line x1="4" y1="18" x2="15" y2="18" />
  </svg>
 );
}

export function SendIcon({size = 15, className}: IconProps) {
 return (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
   <path d="M21 3L10 14" />
   <path d="M21 3l-6.5 18-4-7.5L3 9.5 21 3z" />
  </svg>
 );
}

export function EditIcon({size = 14, className}: IconProps) {
 return (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
   <path d="M12 20h9" />
   <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
  </svg>
 );
}
