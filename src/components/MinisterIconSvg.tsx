import React from 'react';
import { PawnIconType } from '../game/data';

interface MinisterIconSvgProps {
  icon: PawnIconType;
  className?: string;
}

export const MinisterIconSvg: React.FC<MinisterIconSvgProps> = ({ icon, className = 'w-6 h-6' }) => {
  if (icon === 'crown') {
    return (
      <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
        <path d="M5 22L3.5 9.5L10.5 15L16 6L21.5 15L28.5 9.5L27 22H5ZM5 24.5H27V27H5V24.5Z" />
      </svg>
    );
  }
  if (icon === 'obelisk') {
    return (
      <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
        <path d="M16 3c-1.8 0-3 1.2-3.2 2.9L11.4 24.5h9.2L19.2 5.9C19 4.2 17.8 3 16 3zm-6.5 23v2.5h13V26h-13z" />
      </svg>
    );
  }
  if (icon === 'spears') {
    return (
      <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.2" className={className} aria-hidden="true">
        <path d="M6 26L25 7M26 26L7 7" strokeLinecap="round" />
        <path d="M22 6l4-1-1 4-3-3zM10 6L6 5l1 4 3-3z" fill="currentColor" stroke="none" />
        <circle cx="16" cy="16" r="4.2" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (icon === 'elephant') {
    return (
      <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
        <path d="M6 25v-8.5C6 11 9.5 8 15 8c4.4 0 7.2 1.8 8.7 4.7 1.7 1.3 2.8 3.2 2.6 6-.1 1.6 1 2.6 2 1.7.7-.6 1.7.1 1.3 1.1-.7 1.8-2.6 2.7-4.5 1.9-1.1-.5-1.7-1.6-1.8-2.9l-.6-2.2H21V25h-3.2v-5.2h-6.4V25H8.2v-2.4L6 25z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <path d="M15 4l10.5 12.2c-4-.6-7.6-.3-12 .8L15 4zM5.5 18.5h21c-1.5 3.8-5.1 5.8-10.5 5.8s-9-2-10.5-5.8zM9 24.5l-1.5 3.5m4.5-3.3l-1 3.5m5-3.5l-1 3.5m5-3.3l-1.2 3.3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
};
