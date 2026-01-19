import React, { useMemo, useState, useEffect } from 'react';

interface LoaderProps {
  message?: string;
  image?: string;
}

const LOADING_TIPS = [
  "Did you know? Jawline definition is often influenced by tongue posture (mewing).",
  "Analyzing facial width-to-height ratio (fWHR)...",
  "Checking canthal tilt and eye area symmetry...",
  "Mapping gonial angle and ramus length...",
  "Evaluating skin texture for unevenness and clarity...",
  "Good lighting can change the appearance of cheekbones significantly.",
  "Comparing left and right profiles for structural symmetry...",
  "Calculating proportions of the facial thirds..."
];

const Loader: React.FC<LoaderProps> = ({ message, image }) => {
  const [tipIndex, setTipIndex] = useState(0);

  // Cycle through tips every 3 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % LOADING_TIPS.length);
    }, 3500);
    return () => clearInterval(interval);
  }, []);
  
  // Calculate progress percentage and status text based on the current message text
  const { percent, status } = useMemo(() => {
    if (!message) return { percent: 10, status: 'INITIALIZING' };
    const msg = message.toLowerCase();
    
    // Mapping phases to approximate percentages
    if (msg.includes('initializing')) return { percent: 15, status: 'BOOTING AI' };
    if (msg.includes('processing')) return { percent: 35, status: 'PROCESSING IMAGE' };
    if (msg.includes('uploading')) return { percent: 50, status: 'SECURING DATA' };
    if (msg.includes('analyzing')) return { percent: 75, status: 'ANALYZING GEOMETRY' };
    if (msg.includes('compiling')) return { percent: 90, status: 'COMPILING REPORT' };
    if (msg.includes('generating')) return { percent: 95, status: 'FINALIZING' };
    if (msg.includes('calculating')) return { percent: 60, status: 'CALCULATING PROJECTIONS' }; // For structural details view
    
    return { percent: 25, status: 'LOADING' }; // Default fallback
  }, [message]);

  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-10 w-full max-w-md mx-auto">
      {/* Inline styles for specific complex animations */}
      <style>{`
        @keyframes scan-vertical {
          0% { top: -10%; opacity: 0; }
          15% { opacity: 1; }
          85% { opacity: 1; }
          100% { top: 110%; opacity: 0; }
        }
        @keyframes grid-move {
          0% { transform: translateY(0); }
          100% { transform: translateY(30px); }
        }
        @keyframes bracket-pulse {
          0%, 100% { opacity: 0.6; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.02); }
        }
      `}</style>

      {/* Main Scanner Container */}
      <div className="relative w-72 h-72 rounded-2xl overflow-hidden bg-black border border-slate-800 shadow-[0_0_60px_rgba(99,102,241,0.1)] group">
        
        {/* 1. Background Moving Grid (Simulates Depth) */}
        <div className="absolute inset-0 opacity-20 pointer-events-none">
          <div 
             className="w-full h-[150%] bg-[linear-gradient(rgba(99,102,241,0.3)_1px,transparent_1px),linear-gradient(90deg,rgba(99,102,241,0.3)_1px,transparent_1px)] bg-[size:30px_30px]"
             style={{ animation: 'grid-move 8s linear infinite' }}
          ></div>
        </div>
        
        {/* 2. Content: Image or SVG Placeholder */}
        <div className="absolute inset-0 flex items-center justify-center z-10 overflow-hidden">
          {image ? (
            <div className="relative w-full h-full animate-fade-in">
                {/* Base Image */}
                <img 
                    src={image} 
                    alt="Scanning" 
                    className="w-full h-full object-cover opacity-50 grayscale contrast-125 scale-105 transition-transform duration-[10s] ease-linear" 
                    style={{ transform: 'scale(1.1)' }}
                />
                {/* Tech Overlay Tint */}
                <div className="absolute inset-0 bg-indigo-900/20 mix-blend-overlay"></div>
            </div>
          ) : (
             /* Default Face Wireframe Placeholder */
            <div className="opacity-40 animate-pulse-slow">
              <svg className="w-48 h-48 text-indigo-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="0.5">
                <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12 4C16.41 4 20 7.59 20 12C20 16.41 16.41 20 12 20C7.59 20 4 16.41 4 12C4 7.59 7.59 4 12 4Z" />
                <path d="M9 10C9.55 10 10 9.55 10 9C10 8.45 9.55 8 9 8C8.45 8 8 8.45 8 9C8 9.55 8.45 10 9 10Z" />
                <path d="M15 10C15.55 10 16 9.55 16 9C16 8.45 15.55 8 15 8C14.45 8 14 8.45 14 9C14 9.55 14.45 10 15 10Z" />
                <path d="M12 16C13.66 16 15 14.66 15 13H9C9 14.66 10.34 16 12 16Z" />
                {/* Extra geometric lines for wireframe feel */}
                <path d="M12 4V8M12 16V20M4 12H8M16 12H20" strokeOpacity="0.5" />
              </svg>
            </div>
          )}
        </div>

        {/* 3. Scanning Laser Effect */}
        <div 
            className="absolute left-0 right-0 h-0.5 bg-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.8),0_0_10px_rgba(34,211,238,1)] z-20"
            style={{ animation: 'scan-vertical 2.5s cubic-bezier(0.45, 0, 0.55, 1) infinite' }}
        >
            {/* Trailing light gradient */}
            <div className="absolute bottom-full left-0 right-0 h-32 bg-gradient-to-t from-cyan-400/20 to-transparent pointer-events-none"></div>
        </div>

        {/* 4. Targeting Brackets (Animated) */}
        <div className="absolute inset-4 pointer-events-none z-30">
             {/* Top Left */}
             <div className="absolute top-0 left-0 w-8 h-8 border-l-2 border-t-2 border-cyan-400/80 rounded-tl-sm" style={{ animation: 'bracket-pulse 3s ease-in-out infinite' }}></div>
             {/* Top Right */}
             <div className="absolute top-0 right-0 w-8 h-8 border-r-2 border-t-2 border-cyan-400/80 rounded-tr-sm" style={{ animation: 'bracket-pulse 3s ease-in-out infinite 0.5s' }}></div>
             {/* Bottom Left */}
             <div className="absolute bottom-0 left-0 w-8 h-8 border-l-2 border-b-2 border-cyan-400/80 rounded-bl-sm" style={{ animation: 'bracket-pulse 3s ease-in-out infinite 1s' }}></div>
             {/* Bottom Right */}
             <div className="absolute bottom-0 right-0 w-8 h-8 border-r-2 border-b-2 border-cyan-400/80 rounded-br-sm" style={{ animation: 'bracket-pulse 3s ease-in-out infinite 1.5s' }}></div>
             
             {/* Center Crosshair */}
             <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 border border-white/10 rounded-full flex items-center justify-center animate-pulse-slow">
                 <div className="w-1 h-1 bg-cyan-400 rounded-full shadow-[0_0_10px_#22d3ee]"></div>
             </div>
        </div>

        {/* 5. Vignette Overlay */}
        <div className="absolute inset-0 bg-radial-gradient from-transparent to-black/80 pointer-events-none z-20"></div>
      </div>
      
      {/* Status & Progress Section */}
      <div className="text-center w-full space-y-5">
        <div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-white tracking-[0.2em] uppercase transition-colors">
              Biometric Analysis
            </h3>
            <p className="text-xs text-indigo-500 font-mono mt-2 animate-pulse min-h-[1.25rem]">
              {'>'} {message || "INITIALIZING..."}
            </p>
        </div>
        
        {/* Dynamic Progress Bar */}
        <div className="w-full max-w-xs mx-auto">
            <div className="flex justify-between text-[10px] text-slate-400 font-mono mb-2 px-1">
                <span className="opacity-70 tracking-widest">{status}</span>
                <span className="font-bold text-cyan-400">{percent}%</span>
            </div>
            
            {/* Bar Track */}
            <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                {/* Active Bar */}
                <div 
                    className="h-full bg-gradient-to-r from-indigo-600 via-cyan-500 to-emerald-400 transition-all duration-1000 cubic-bezier(0.4, 0, 0.2, 1) rounded-full shadow-[0_0_10px_rgba(34,211,238,0.5)] relative"
                    style={{ width: `${percent}%` }}
                >
                    {/* Shimmer Animation */}
                    <div className="absolute inset-0 bg-white/40 w-full h-full animate-[shimmer_2s_infinite] transform -skew-x-12"></div>
                </div>
            </div>
            
            {/* Rotating Tips */}
            <div className="mt-6 h-10 flex items-center justify-center border-t border-slate-200 dark:border-white/5 pt-4">
              <p key={tipIndex} className="text-[10px] text-slate-500 dark:text-slate-400 italic animate-fade-in px-4 leading-relaxed transition-opacity duration-500">
                "{LOADING_TIPS[tipIndex]}"
              </p>
            </div>
        </div>
      </div>
    </div>
  );
};

export default Loader;