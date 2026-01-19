import React, { useState } from 'react';

type LogoVariant = 'full' | 'flat' | 'white' | 'icon' | 'bot';

interface LogoProps {
  variant?: LogoVariant;
  className?: string;
  withText?: boolean;
}

// SVG Implementation of the "Knot" Logo (Main)
// Matches description: Abstract, geometric, twisted loop, soft diamond, gradients.
const KnotLogoSVG = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} xmlns="http://www.w3.org/2000/svg" fill="none">
    <defs>
      {/* Gradient 1: Deep Blue -> Light Blue (Left/Bottom) */}
      <linearGradient id="knot_blue" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#0052D4" /> {/* Deep Blue */}
        <stop offset="100%" stopColor="#4BB6E8" /> {/* Light Blue */}
      </linearGradient>
      
      {/* Gradient 2: Teal -> Greenish Cyan (Right/Top) */}
      <linearGradient id="knot_teal" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#20BDFF" /> {/* Teal */}
        <stop offset="100%" stopColor="#00E5FF" /> {/* Greenish Cyan */}
      </linearGradient>
    </defs>
    
    {/* Final Design Selection: 4 Overlapping Arcs rotated 45 degrees to form a soft diamond */}
    <g transform="rotate(45 50 50)">
       {/* Bottom Layer: Blue Segments */}
       <path d="M 35 65 Q 15 50 35 35" stroke="url(#knot_blue)" strokeWidth="14" strokeLinecap="round" fill="none" />
       <path d="M 65 65 Q 50 85 35 65" stroke="url(#knot_blue)" strokeWidth="14" strokeLinecap="round" fill="none" />
       
       {/* Top Layer: Teal Segments */}
       <path d="M 65 35 Q 85 50 65 65" stroke="url(#knot_teal)" strokeWidth="14" strokeLinecap="round" fill="none" />
       <path d="M 35 35 Q 50 15 65 35" stroke="url(#knot_teal)" strokeWidth="14" strokeLinecap="round" fill="none" />
    </g>
  </svg>
);

// SVG Implementation of the "Orbit" Logo (Bot)
const OrbitLogoSVG = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} xmlns="http://www.w3.org/2000/svg" fill="none">
    <defs>
      <linearGradient id="bot_grad" x1="0" y1="0" x2="100" y2="100">
        <stop offset="0%" stopColor="#6366f1" />
        <stop offset="100%" stopColor="#a855f7" />
      </linearGradient>
    </defs>
    <circle cx="50" cy="50" r="35" stroke="url(#bot_grad)" strokeWidth="8" />
    <circle cx="20" cy="20" r="10" fill="#6366f1" opacity="0.8" />
    <circle cx="80" cy="80" r="8" fill="#a855f7" opacity="0.8" />
    <path d="M25 25 L 40 40" stroke="url(#bot_grad)" strokeWidth="4" strokeLinecap="round" />
    <path d="M60 60 L 75 75" stroke="url(#bot_grad)" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

const Logo: React.FC<LogoProps> = ({
  variant = 'full',
  className = 'h-8 w-auto',
  withText = false,
}) => {
  const isBot = variant === 'bot';
  const [imageError, setImageError] = useState(false);

  // Primary: Local assets (User preference)
  const localSrc = isBot ? '/logo/bot.png' : '/logo/logo.png';
  
  // Fallback 1: Remote URLs
  // Updated to use project-specific assets, avoiding incorrect generic logos (like OpenAI)
  const remoteSrc = isBot 
    ? "https://i.ibb.co/60d7z1H/image.png" 
    : "https://i.ibb.co/30z2X5k/image.png";

  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      
      {!imageError ? (
        <img
          src={localSrc}
          alt={isBot ? 'Visura AI Bot' : 'Visura Logo'}
          className="h-full w-auto object-contain"
          draggable={false}
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            // First try remote, then fail to SVG
            if (target.src.endsWith(localSrc) || target.src.includes('localhost')) {
                target.src = remoteSrc;
            } else {
                setImageError(true);
            }
          }}
        />
      ) : (
        // Fallback SVG if images fail
        isBot ? (
            <OrbitLogoSVG className="h-full w-auto aspect-square" />
        ) : (
            <KnotLogoSVG className="h-full w-auto aspect-square" />
        )
      )}

      {withText && !isBot && variant !== 'icon' && (
        <span
          className={`font-sans font-bold text-2xl tracking-tight ${
            variant === 'white'
              ? 'text-white'
              : 'text-slate-900 dark:text-white'
          }`}
        >
          Visura
        </span>
      )}
    </div>
  );
};

export default Logo;