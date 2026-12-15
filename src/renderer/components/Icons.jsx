import React from 'react';

const iconProps = (className) => ({
  className: className || 'w-3.5 h-3.5 shrink-0',
  fill: 'none',
  stroke: 'currentColor',
  viewBox: '0 0 24 24',
  strokeWidth: 1.75,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
});

export const IconFolder = ({ className }) => (
  <svg {...iconProps(className)}><path d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
);

export const IconPlus = ({ className }) => (
  <svg {...iconProps(className)}><path d="M12 5v14M5 12h14" /></svg>
);

export const IconMinus = ({ className }) => (
  <svg {...iconProps(className)}><path d="M5 12h14" /></svg>
);

export const IconUndo = ({ className }) => (
  <svg {...iconProps(className)}><path d="M3 7v6h6" /><path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13" /></svg>
);

export const IconBranch = ({ className }) => (
  <svg {...iconProps(className)}><circle cx="6" cy="6" r="2.5" /><circle cx="6" cy="18" r="2.5" /><circle cx="18" cy="6" r="2.5" /><path d="M6 8.5v7M18 8.5c0 4-6 3.5-12 7" /></svg>
);

export const IconCommit = ({ className }) => (
  <svg {...iconProps(className)}><circle cx="12" cy="12" r="3.5" /><path d="M3 12h5.5M15.5 12H21" /></svg>
);

export const IconHistory = ({ className }) => (
  <svg {...iconProps(className)}><path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></svg>
);

export const IconGlobe = ({ className }) => (
  <svg {...iconProps(className)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" /></svg>
);

export const IconUser = ({ className }) => (
  <svg {...iconProps(className)}><circle cx="12" cy="8" r="4" /><path d="M5 20a7 7 0 0114 0" /></svg>
);

export const IconSun = ({ className }) => (
  <svg {...iconProps(className)}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></svg>
);

export const IconMoon = ({ className }) => (
  <svg {...iconProps(className)}><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" /></svg>
);

export const IconRefresh = ({ className }) => (
  <svg {...iconProps(className)}><path d="M21 12a9 9 0 11-2.64-6.36L21 8" /><path d="M21 3v5h-5" /></svg>
);

export const IconArrowUp = ({ className }) => (
  <svg {...iconProps(className)}><path d="M12 19V5M5 12l7-7 7 7" /></svg>
);

export const IconArrowDown = ({ className }) => (
  <svg {...iconProps(className)}><path d="M12 5v14M19 12l-7 7-7-7" /></svg>
);

export const IconSearch = ({ className }) => (
  <svg {...iconProps(className)}><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></svg>
);

export const IconTrash = ({ className }) => (
  <svg {...iconProps(className)}><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
);

export const IconEdit = ({ className }) => (
  <svg {...iconProps(className)}><path d="M11 4H4v16h16v-7" /><path d="M18.5 2.5a2.12 2.12 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
);

export const IconLink = ({ className }) => (
  <svg {...iconProps(className)}><path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" /></svg>
);

export const IconExternal = ({ className }) => (
  <svg {...iconProps(className)}><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" /></svg>
);

export const IconCopy = ({ className }) => (
  <svg {...iconProps(className)}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></svg>
);

export const IconCheck = ({ className }) => (
  <svg {...iconProps(className)}><path d="M20 6L9 17l-5-5" /></svg>
);

export const IconX = ({ className }) => (
  <svg {...iconProps(className)}><path d="M18 6L6 18M6 6l12 12" /></svg>
);

export const IconMore = ({ className }) => (
  <svg {...iconProps(className)}><circle cx="12" cy="12" r="1" fill="currentColor" /><circle cx="19" cy="12" r="1" fill="currentColor" /><circle cx="5" cy="12" r="1" fill="currentColor" /></svg>
);

export const IconSidebar = ({ className }) => (
  <svg {...iconProps(className)}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M9 4v16" /></svg>
);

export const IconAlert = ({ className }) => (
  <svg {...iconProps(className)}><path d="M12 9v4M12 17h.01" /><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /></svg>
);

export const IconCommand = ({ className }) => (
  <svg {...iconProps(className)}><path d="M18 3a3 3 0 00-3 3v12a3 3 0 003 3 3 3 0 003-3 3 3 0 00-3-3H6a3 3 0 00-3 3 3 3 0 003 3 3 3 0 003-3V6a3 3 0 00-3-3 3 3 0 00-3 3 3 3 0 003 3h12a3 3 0 003-3 3 3 0 00-3-3z" /></svg>
);

export const IconWrap = ({ className }) => (
  <svg {...iconProps(className)}><path d="M3 6h18M3 12h15a3 3 0 110 6h-4M16 16l-2 2 2 2M3 18h7" /></svg>
);

export const IconDownload = ({ className }) => (
  <svg {...iconProps(className)}><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" /></svg>
);

export const IconChevronDown = ({ className }) => (
  <svg {...iconProps(className)}><path d="M6 9l6 6 6-6" /></svg>
);

export const IconEyeOff = ({ className }) => (
  <svg {...iconProps(className)}>
    <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19" />
    <path d="M14.12 14.12a3 3 0 11-4.24-4.24" />
    <path d="M1 1l22 22" />
  </svg>
);

export const IconFileText = ({ className }) => (
  <svg {...iconProps(className)}>
    <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
    <path d="M14 2v6h6M8 13h8M8 17h5" />
  </svg>
);

export const IconSettings = ({ className }) => (
  <svg {...iconProps(className)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09a1.65 1.65 0 00-1-1.51 1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09a1.65 1.65 0 001.51-1 1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
  </svg>
);

export const IconInfo = ({ className }) => (
  <svg {...iconProps(className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 16v-4M12 8h.01" />
  </svg>
);
