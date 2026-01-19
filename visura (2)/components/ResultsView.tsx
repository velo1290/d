import React, { useState, useRef } from 'react';
import { AnalysisResult, HistoryItem, Recommendation } from '../types';
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer, Tooltip } from 'recharts';
import FaceLandmarkImage from './FaceLandmarkImage';
import html2canvas from 'html2canvas';
import Logo from './Logo';

interface ResultsViewProps {
  result: AnalysisResult;
  frontImage: string;
  sideImage: string;
  userData: { age: string; gender: string };
  onReset: () => void;
  onUnlockPotential: () => void;
  isDarkMode?: boolean;
}

// Move helper functions outside component to prevent re-creation
const getProgressBarColor = (score: number) => {
    if (score >= 85) return 'bg-[#00ff00] shadow-[0_0_10px_#00ff00]'; 
    if (score >= 70) return 'bg-emerald-500';
    if (score >= 50) return 'bg-yellow-500';
    return 'bg-slate-500';
};

const StatItem = ({ label, score, delay }: { label: string, score: number, delay: number }) => (
    <div className="flex flex-col gap-1 opacity-0 animate-fade-in" style={{ animationDelay: `${delay}ms`, animationFillMode: 'forwards' }}>
        <div className="text-[10px] text-gray-500 font-bold uppercase tracking-widest">{label}</div>
        <div className="text-xl font-black text-white tracking-tighter">{Math.round(score)}</div>
        <div className="w-full h-1 bg-gray-900 rounded-full overflow-hidden mt-1">
            <div 
                className={`h-full rounded-full transition-all duration-1000 ease-out ${getProgressBarColor(score)}`} 
                style={{ width: `${score}%` }}
            ></div>
        </div>
    </div>
);

const ResultsView: React.FC<ResultsViewProps> = ({ result, frontImage, sideImage, userData, onReset, onUnlockPotential, isDarkMode = true }) => {
  const [isSaved, setIsSaved] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  
  // Ref for capturing the card image
  const statCardRef = useRef<HTMLDivElement>(null);
  
  // Feedback State
  const [feedbackRating, setFeedbackRating] = useState<'up' | 'down' | null>(null);
  const [feedbackComment, setFeedbackComment] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  // Configuration for the attributes to display
  const attributesConfig = [
    { key: 'jawline' as const, label: 'Jawline Definition', short: 'Jawline' },
    { key: 'cheekbones' as const, label: 'Cheek Structure', short: 'Cheeks' },
    { key: 'skinQuality' as const, label: 'Texture Visibility', short: 'Texture' },
    { key: 'symmetry' as const, label: 'Symmetry', short: 'Sym' },
    { key: 'potential' as const, label: 'Facial Harmony', short: 'Harmony' },
    { key: 'masculinity' as const, label: 'Dimorphism', short: 'Masc' },
  ];

  const chartData = attributesConfig.map(attr => ({
    subject: attr.short,
    A: result.attributes[attr.key]?.score || 0,
    fullMark: 100,
  }));

  const handleSaveAnalysis = () => {
    try {
      const historyItem: HistoryItem = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        result: result,
        userData: userData,
        frontImagePreview: frontImage
      };
      
      const existing = localStorage.getItem('fm_analysis_history');
      const history = existing ? JSON.parse(existing) : [];
      const newHistory = [historyItem, ...history].slice(0, 50);
      
      localStorage.setItem('fm_analysis_history', JSON.stringify(newHistory));
      setIsSaved(true);
    } catch (e) {
      console.error("Failed to save to localStorage", e);
      alert("Could not save result. Storage might be full.");
    }
  };

  const handleDownloadImage = async () => {
    if (!statCardRef.current || isDownloading) return;
    setIsDownloading(true);

    try {
        const canvas = await html2canvas(statCardRef.current, {
            backgroundColor: null,
            scale: 2,
            useCORS: true,
            logging: false,
        });

        const image = canvas.toDataURL("image/png");
        const link = document.createElement('a');
        link.download = `Visura_Stats_${Date.now()}.png`;
        link.href = image;
        link.click();
    } catch (error) {
        console.error("Failed to generate image", error);
        alert("Could not generate image. Please try again.");
    } finally {
        setIsDownloading(false);
    }
  };

  const handleFeedbackSubmit = () => {
    if (!feedbackRating) return;

    // Create a simple hash ID for the analysis based on scores and summary
    const analysisHash = result.overallScore + result.summary.substring(0, 15).replace(/\s/g, '') + userData.age;

    const feedbackData = {
        id: Date.now().toString(),
        timestamp: new Date().toISOString(),
        analysisId: analysisHash,
        rating: feedbackRating,
        comment: feedbackComment,
        overallScore: result.overallScore
    };

    try {
        const currentFeedback = JSON.parse(localStorage.getItem('fm_analysis_feedback') || '[]');
        const newFeedback = [feedbackData, ...currentFeedback];
        localStorage.setItem('fm_analysis_feedback', JSON.stringify(newFeedback));
        setFeedbackSubmitted(true);
    } catch (e) {
        console.error("Feedback storage error", e);
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 85) return 'text-[#00ff00]';
    if (score >= 70) return 'text-emerald-400';
    if (score >= 50) return 'text-yellow-400';
    return 'text-white';
  };

  const getTierLabel = (score: number) => {
    if (score >= 85) return 'GOD TIER';
    if (score >= 75) return 'MODEL TIER';
    if (score >= 50) return 'ABOVE AVERAGE';
    return 'DEVELOPING';
  };
  
  // Safe access for scores
  const overall = result.overallScore;
  const potential = result.attributes.potential?.score || 0;
  const masculinity = result.attributes.masculinity?.score || result.attributes.symmetry?.score || 0;
  const skin = result.attributes.skinQuality?.score || 0;
  const jawline = result.attributes.jawline?.score || 0;
  const cheekbones = result.attributes.cheekbones?.score || 0;

  // Deterministic Priority Action Logic
  const getPriorityAction = () => {
    if (result.flaws && result.flaws.length > 0) {
      return {
        label: "Corrective Focus",
        title: result.flaws[0].feature,
        desc: result.flaws[0].improvement,
        step: "Correct structural imbalance"
      };
    }
    if (result.recommendations && result.recommendations.length > 0) {
      const topRec = result.recommendations[0];
      return {
        label: "Maximize Potential",
        title: topRec.title,
        desc: topRec.description,
        step: topRec.howToImprove
      };
    }
    return {
      label: "Maintenance",
      title: "Current Routine",
      desc: "Maintain current grooming standards.",
      step: "Continue daily regimen"
    };
  };

  const priorityAction = getPriorityAction();

  return (
    <div className="w-full max-w-7xl mx-auto pb-12 font-sans text-slate-900 dark:text-slate-200">
      
      {/* Blurred background backdrop */}
      <div className="fixed inset-0 -z-10 overflow-hidden opacity-10 dark:opacity-20 pointer-events-none">
          <img src={frontImage} className="w-full h-full object-cover blur-[120px] scale-150 grayscale" alt="" />
      </div>

      <div className="flex flex-col items-center">
          
          {/* STAT CARD AREA - Inlined to fix re-render glitches */}
          <div ref={statCardRef} className="relative w-full max-w-sm mx-auto mt-16 mb-8 p-4">
              
               {/* Glow effect behind card */}
              <div className="absolute inset-0 bg-indigo-500/10 blur-3xl -z-10 rounded-full transform translate-y-10"></div>

              {/* Avatar - Floating above card (OUTSIDE overflow-hidden) to fix clipping */}
              <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-32 h-32 rounded-full p-2 bg-[#050912] z-20">
                  <div className="w-full h-full rounded-full overflow-hidden border-4 border-[#050912] relative ring-1 ring-white/20">
                      <img src={frontImage} alt="Profile" className="w-full h-full object-cover grayscale contrast-125" />
                  </div>
              </div>

              {/* Card Content - Has overflow hidden for scanlines but avatar is safe now */}
              <div className="bg-[#050912] rounded-[32px] p-8 pt-20 pb-10 shadow-2xl border border-white/10 relative z-10 overflow-hidden">
                  
                  {/* Decorative Scan Lines - Start delayed */}
                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-indigo-500 to-transparent opacity-0 animate-[fade-in_0.8s_ease-out_0.2s_forwards]"></div>
                  
                  {/* Tier Label (INSTANT REVEAL - 0ms) */}
                  <div className="text-center mb-6 relative">
                     {/* Strict 0ms visibility as requested. Removed animate-scale-in-fast */}
                     <div className="opacity-100 transform-none">
                        <span className={`text-5xl font-black italic tracking-tighter uppercase leading-none ${getScoreColor(overall)} drop-shadow-[0_0_30px_rgba(255,255,255,0.15)]`}>
                            {getTierLabel(overall)}
                        </span>
                     </div>
                     <div className="text-[10px] text-gray-500 uppercase tracking-[0.3em] mt-2 animate-fade-in" style={{ animationDelay: '200ms', animationFillMode: 'forwards' }}>
                        Visual Rank Detected
                     </div>
                  </div>

                  {/* Priority Action (Reveal 400ms) - DOMINANT */}
                  <div className="mb-8 opacity-0 animate-slide-up" style={{ animationDelay: '400ms', animationFillMode: 'forwards' }}>
                      <div className="bg-slate-900/80 border border-indigo-500/50 shadow-[0_4px_20px_rgba(0,0,0,0.4)] rounded-xl p-5 relative overflow-hidden group hover:bg-slate-800 transition-colors">
                           <h3 className="text-indigo-400 font-black text-[10px] uppercase tracking-widest mb-2 flex items-center gap-1.5">
                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                Do this now
                           </h3>
                           <p className="text-white font-bold text-base leading-snug mb-2">{priorityAction.title}: {priorityAction.desc}</p>
                           <p className="text-slate-400 text-xs bg-black/30 inline-block px-2 py-1 rounded border border-white/5">Step 1: {priorityAction.step}</p>
                      </div>
                  </div>

                  {/* Stats Grid - Sequenced (QUIETER - 1000ms+) */}
                  <div className="grid grid-cols-2 gap-x-8 gap-y-6 mt-4 opacity-80">
                      <StatItem label="Overall" score={overall} delay={1000} />
                      <StatItem label="Harmony" score={potential} delay={1120} />
                      <StatItem label="Dimorphism" score={masculinity} delay={1240} />
                      <StatItem label="Skin Quality" score={skin} delay={1360} />
                      <StatItem label="Jawline" score={jawline} delay={1480} />
                      <StatItem label="Cheekbones" score={cheekbones} delay={1600} />
                  </div>
                  
                  <div className="text-center mt-8 flex items-center justify-center gap-2 opacity-30">
                      <Logo variant="white" className="w-4 h-4" />
                      <span className="text-gray-500 text-[9px] font-bold tracking-widest uppercase">Visura Biometrics</span>
                  </div>
              </div>
          </div>
      </div>

      {/* Main Dashboard Grid - Delayed to let Verdict shine */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mt-8 opacity-0 animate-fade-in-up" style={{ animationDelay: '1800ms', animationFillMode: 'forwards' }}>
        
        {/* Left Column: Radar Chart & Images */}
        <div className="lg:col-span-5 flex flex-col gap-6">
             {/* Images Row */}
            <div className="flex gap-4 overflow-x-auto pb-2 snap-x justify-center lg:justify-start">
                <div className="w-24 h-24 md:w-32 md:h-32 flex-shrink-0 snap-center rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm relative group">
                     {/* Visual Tie: Scanner Overlay */}
                    <div className="absolute inset-0 border-b-2 border-indigo-500/50 z-20 animate-[scan-vertical_2s_ease-in-out_infinite] opacity-50 pointer-events-none motion-reduce:hidden"></div>
                    <FaceLandmarkImage src={frontImage} alt="Front" label="FRONT" />
                </div>
                <div className="w-24 h-24 md:w-32 md:h-32 flex-shrink-0 snap-center rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm relative group">
                    <div className="absolute inset-0 border-b-2 border-indigo-500/50 z-20 animate-[scan-vertical_2s_ease-in-out_infinite_1s] opacity-50 pointer-events-none motion-reduce:hidden"></div>
                    <FaceLandmarkImage src={sideImage} alt="Side" label="SIDE" />
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-white/5 rounded-3xl p-6 flex flex-col items-center justify-center relative overflow-hidden flex-1 min-h-[350px] shadow-sm backdrop-blur-sm">
                <h3 className="w-full text-left text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Metric Balance</h3>
                <div className="w-full h-full relative z-10 flex-grow">
                    <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={chartData}>
                        <PolarGrid stroke={isDarkMode ? "rgba(255,255,255,0.1)" : "#e2e8f0"} />
                        <PolarAngleAxis 
                            dataKey="subject" 
                            tick={{ fill: isDarkMode ? '#94a3b8' : '#64748b', fontSize: 11, fontWeight: 600 }} 
                        />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                        <Radar
                            name="Score"
                            dataKey="A"
                            stroke="#6366f1"
                            strokeWidth={3}
                            fill="#6366f1"
                            fillOpacity={0.4}
                        />
                        <Tooltip 
                            contentStyle={isDarkMode 
                                ? { backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff' }
                                : { backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '8px', color: '#0f172a' }
                            }
                        />
                        </RadarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>

        {/* Right Column: Attribute Breakdown & Action */}
        <div className="lg:col-span-7 flex flex-col gap-4">
             {/* Summary Box */}
             <div className="bg-white dark:bg-slate-900/50 border border-slate-200 dark:border-white/5 rounded-2xl p-6 backdrop-blur-sm">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">AI Verdict</h3>
                <p className="text-sm md:text-base text-slate-800 dark:text-slate-200 leading-relaxed font-medium">{result.summary}</p>
             </div>

             {/* Detailed Attributes */}
             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {attributesConfig.map((attr) => {
                    const feature = result.attributes[attr.key];
                    if (!feature) return null; // Handle missing keys
                    const score = feature.score;
                    
                    return (
                        <div key={attr.key} className="bg-white dark:bg-slate-900/30 border border-slate-200 dark:border-white/5 p-4 rounded-xl backdrop-blur-sm hover:bg-slate-50 dark:hover:bg-white/5 transition-colors group">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide group-hover:text-primary transition-colors">{attr.label}</span>
                                <span className={`text-sm font-mono font-bold ${getScoreColor(score)}`}>{score}</span>
                            </div>
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">{feature.comment}</p>
                        </div>
                    );
                })}
             </div>

            {/* Feedback Section */}
            <div className="bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 rounded-xl p-5 mt-4 transition-all shadow-sm dark:shadow-none">
                <div className="flex items-center justify-between mb-3">
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">Feedback</h4>
                    {feedbackSubmitted && <span className="text-emerald-500 text-xs font-bold flex items-center gap-1">✓ Sent</span>}
                </div>
                
                {!feedbackSubmitted ? (
                    <div className="flex gap-3">
                        <button onClick={() => setFeedbackRating('up')} className={`flex-1 py-2 rounded-lg border text-xs font-bold ${feedbackRating === 'up' ? 'bg-emerald-500 text-white border-emerald-500' : 'border-slate-200 dark:border-slate-700 dark:text-slate-300'}`}>Accurate</button>
                        <button onClick={() => setFeedbackRating('down')} className={`flex-1 py-2 rounded-lg border text-xs font-bold ${feedbackRating === 'down' ? 'bg-rose-500 text-white border-rose-500' : 'border-slate-200 dark:border-slate-700 dark:text-slate-300'}`}>Inaccurate</button>
                        {feedbackRating && <button onClick={handleFeedbackSubmit} className="px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-black font-bold text-xs rounded-lg smooth-btn">Submit</button>}
                    </div>
                ) : null}
            </div>

        </div>

      </div>

      {/* Action Buttons - Fixed at bottom of content */}
      <div className="mt-16 flex flex-col sm:flex-row gap-4 justify-center border-t border-slate-200 dark:border-white/5 pt-10 opacity-0 animate-fade-in" style={{ animationDelay: '2000ms', animationFillMode: 'forwards' }}>
        <button 
            onClick={handleSaveAnalysis}
            disabled={isSaved}
            className={`px-8 py-4 rounded-full font-bold text-xs uppercase tracking-widest transition-all shadow-lg flex items-center justify-center gap-2 smooth-btn
                ${isSaved 
                    ? 'bg-slate-100 dark:bg-white/10 text-slate-500 border border-transparent cursor-default' 
                    : 'bg-slate-900 dark:bg-white text-white dark:text-black border border-transparent hover:scale-105 active:scale-95'
                }
            `}
        >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
            </svg>
            {isSaved ? 'Analysis Saved' : 'Save Result'}
        </button>

         <button 
            onClick={handleDownloadImage}
            disabled={isDownloading}
            className={`px-8 py-4 rounded-full font-bold text-xs uppercase tracking-widest border border-slate-200 dark:border-white/20 transition-all flex items-center justify-center gap-2 smooth-btn
                ${isDownloading 
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-wait'
                    : 'bg-white dark:bg-transparent text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-white/10'
                }
            `}
        >
            {isDownloading ? (
                <>Loading...</>
            ) : (
                <>Download Card</>
            )}
        </button>

        <button 
          onClick={onUnlockPotential}
          className="px-8 py-4 bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-bold text-xs uppercase tracking-widest rounded-full hover:shadow-lg hover:shadow-indigo-500/30 hover:scale-105 transition-all flex items-center justify-center gap-2 group relative overflow-hidden smooth-btn"
        >
          {/* Shimmer effect */}
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:animate-shimmer"></div>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
          Chat with AI Coach
        </button>
        
        <button 
          onClick={onReset}
          className="px-6 py-4 text-slate-400 hover:text-slate-800 dark:hover:text-white text-xs font-bold uppercase tracking-widest transition-colors smooth-btn"
        >
          Reset
        </button>
      </div>

    </div>
  );
};

export default ResultsView;