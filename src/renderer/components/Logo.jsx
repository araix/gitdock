import React, { useId } from 'react';

const Logo = ({ size = 20, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `gd-bg-${uid}`;
  const dockId = `gd-dock-${uid}`;
  const nodeId = `gd-node-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22283a" />
          <stop offset="100%" stopColor="#0e1118" />
        </linearGradient>
        <linearGradient id={dockId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#2563eb" />
        </linearGradient>
        <linearGradient id={nodeId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7dd3fc" />
          <stop offset="100%" stopColor="#2f74f0" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="14" fill={`url(#${bgId})`} stroke="#334155" strokeWidth="1.5" />
      <rect x="13" y="45" width="38" height="5.5" rx="2.75" fill={`url(#${dockId})`} />
      <path d="M22 38.5 L22 18.5" stroke="#f8fafc" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M22 33 C22 27 42 29 42 21.5" fill="none" stroke="#93c5fd" strokeWidth="4.2" strokeLinecap="round" />
      <circle cx="22" cy="17.5" r="6" fill="#f8fafc" />
      <circle cx="22" cy="17.5" r="2.4" fill="#141824" />
      <circle cx="42" cy="21" r="5.6" fill={`url(#${nodeId})`} />
      <circle cx="42" cy="21" r="2.2" fill="#141824" />
      <circle cx="22" cy="38.5" r="4.8" fill="#f8fafc" />
      <circle cx="22" cy="38.5" r="1.9" fill="#141824" />
    </svg>
  );
};

export default Logo;
