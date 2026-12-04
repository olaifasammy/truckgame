import React from 'react';

export const TorqueLineLogoSvg: React.FC<{ className?: string }> = ({
  className = 'w-8 h-8',
}) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <circle cx="18" cy="18" r="17" fill="#FFFFFF" stroke="#DCE6F0" strokeWidth="1.5" />
    <path
      d="M9.5 21V13.5C9.5 12.67 10.17 12 11 12H20.5C21.33 12 22 12.67 22 13.5V21"
      stroke="#0A2D46"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <path
      d="M22 15H24.6C25.25 15 25.82 15.41 26.03 16.03L27 19.2V21H22"
      stroke="#0D9488"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="13.2" cy="22.8" r="2.3" fill="#0D9488" stroke="#0A2D46" strokeWidth="1.6" />
    <circle cx="24" cy="22.8" r="2.3" fill="#0D9488" stroke="#0A2D46" strokeWidth="1.6" />
    <path d="M12.5 15.8H18.5" stroke="#0D9488" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);
