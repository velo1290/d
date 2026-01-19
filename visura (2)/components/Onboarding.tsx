import React, { useState } from 'react';

interface OnboardingProps {
  onComplete: () => void;
}

const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [step, setStep] = useState(0);
  const [isExiting, setIsExiting] = useState(false);

  const steps = [
    {
      title: "Scientific Analysis",
      desc: "Unlock structural insights about your facial geometry using advanced AI computer vision.",
      content: (
         <div className="relative w-32 h-32 mx-auto my-6">
            <div className="absolute inset-0 bg-primary/20 rounded-full blur-xl animate-pulse"></div>
            <div className="relative bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-xl border border-slate-100 dark:border-white/10 flex items-center justify-center h-full w-full">
                <span className="text-5xl">🧬</span>
            </div>
         </div>
      )
    },
    {
      title: "Photo Guidelines",
      desc: "To get accurate measurements (0-10), image quality is critical.",
      content: (
        <div className="space-y-3 my-4">
           <div className="flex items-start gap-3 p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl">
              <div className="text-emerald-500 mt-0.5">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              </div>
              <div className="text-left">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200">Ideal Conditions</div>
                  <p className="text-[10px] text-slate-500">Good lighting, neutral face, straight angle.</p>
              </div>
           </div>
           <div className="flex items-start gap-3 p-3 bg-rose-500/5 border border-rose-500/20 rounded-xl">
              <div className="text-rose-500 mt-0.5">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </div>
              <div className="text-left">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200">Avoid These</div>
                  <p className="text-[10px] text-slate-500">Shadows, angled selfies, hair blocking face.</p>
              </div>
           </div>
        </div>
      )
    },
    {
      title: "100% Private",
      desc: "Your photos are processed in temporary memory and are never stored on our servers.",
      content: (
         <div className="relative w-32 h-32 mx-auto my-6">
            <div className="absolute inset-0 bg-emerald-500/20 rounded-full blur-xl"></div>
            <div className="relative bg-white dark:bg-slate-800 p-4 rounded-full shadow-xl border border-emerald-500/30 flex items-center justify-center h-full w-full">
                <span className="text-5xl">🛡️</span>
            </div>
         </div>
      )
    }
  ];

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      setIsExiting(true);
      setTimeout(onComplete, 300); // Allow exit animation
    }
  };

  return (
    <div className={`fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md transition-opacity duration-300 ${isExiting ? 'opacity-0' : 'opacity-100'}`}>
      <div className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden transition-transform duration-300 ${isExiting ? 'scale-95' : 'scale-100'}`}>
        
        {/* Header Image/Icon Area */}
        <div className="bg-slate-50 dark:bg-slate-950/50 p-8 text-center border-b border-slate-100 dark:border-slate-800/50">
           {steps[step].content}
        </div>

        {/* Content Area */}
        <div className="p-8 text-center">
            <h2 className="text-2xl font-black text-slate-900 dark:text-white mb-2 tracking-tight">{steps[step].title}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed min-h-[48px]">{steps[step].desc}</p>
        </div>

        {/* Footer / Nav */}
        <div className="p-6 pt-0 flex flex-col gap-4">
            <button 
                onClick={handleNext}
                className="w-full py-4 bg-slate-900 dark:bg-white text-white dark:text-black font-bold rounded-2xl hover:scale-[1.02] active:scale-[0.98] transition-all shadow-lg focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 dark:focus:ring-offset-slate-900"
            >
                {step === steps.length - 1 ? 'Start Analysis' : 'Continue'}
            </button>
            
            <div className="flex justify-center gap-1.5 py-2">
                {steps.map((_, i) => (
                    <div 
                        key={i} 
                        className={`w-2 h-2 rounded-full transition-all duration-300 ${i === step ? 'bg-indigo-500 w-6' : 'bg-slate-200 dark:bg-slate-700'}`}
                    ></div>
                ))}
            </div>
        </div>

      </div>
    </div>
  );
};

export default Onboarding;