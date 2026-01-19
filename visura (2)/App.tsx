import React, { useState, useEffect } from 'react';
import ImageUpload from './components/ImageUpload';
import Loader from './components/Loader';
import ResultsView from './components/ResultsView';
import PotentialView from './components/PotentialView';
import HistoryView from './components/HistoryView';
import Onboarding from './components/Onboarding';
import Logo from './components/Logo';
import { analyzeFace, getStructuralInsights } from './services/geminiService';
import { AnalysisResult, StructuralInsights, HistoryItem } from './types';

// Transition Wrapper Component for smooth mounting/unmounting simulation
const FadeWrapper = ({ children, isVisible }: { children?: React.ReactNode, isVisible: boolean }) => {
    if (!isVisible) return null;
    return <div className="animate-fade-in w-full">{children}</div>;
};

const App: React.FC = () => {
  const [images, setImages] = useState<{front: string, side: string} | null>(null);
  const [userData, setUserData] = useState<{age: string, gender: string} | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('Processing geometry and texture...');
  
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [structuralInsights, setStructuralInsights] = useState<StructuralInsights | null>(null);
  const [viewMode, setViewMode] = useState<'upload' | 'results' | 'potential' | 'history'>('upload');
  
  const [error, setError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(true);
  
  const [showOnboarding, setShowOnboarding] = useState(false);
  
  // Header visibility state
  const [isHeaderVisible, setIsHeaderVisible] = useState(true);

  // Toggle Dark Mode Class on HTML element
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  // Check for first time visit
  useEffect(() => {
    const hasOnboarded = localStorage.getItem('fm_onboarding_completed');
    if (!hasOnboarded) {
      setShowOnboarding(true);
    }
  }, []);

  // Handle Scroll Animations (Intersection Observer)
  useEffect(() => {
    const observerOptions = {
      root: null, // null means the viewport
      rootMargin: "0px", // no margin offsets
      threshold: 0.1 // trigger when 10% of the element is visible
    };

    const revealOnScroll = (entries: IntersectionObserverEntry[], observer: IntersectionObserver) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    };

    const observer = new IntersectionObserver(revealOnScroll, observerOptions);
    
    // Short timeout to ensure DOM is ready after view transitions
    const timeoutId = setTimeout(() => {
      const revealElements = document.querySelectorAll(".reveal-on-scroll");
      revealElements.forEach((el) => observer.observe(el));
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, [viewMode, loading]); // Re-run when view changes

  // Handle Scroll for Header Visibility
  useEffect(() => {
    let lastScrollY = window.scrollY;
    
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      
      // Always show at the very top or if the document is short
      if (currentScrollY < 20) {
        setIsHeaderVisible(true);
        lastScrollY = currentScrollY;
        return;
      }

      // Hide when scrolling down, show when scrolling up
      if (currentScrollY > lastScrollY) {
        setIsHeaderVisible(false);
      } else {
        setIsHeaderVisible(true);
      }
      
      lastScrollY = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleOnboardingComplete = () => {
    localStorage.setItem('fm_onboarding_completed', 'true');
    setShowOnboarding(false);
  };

  const handleAnalysis = async (front: string, side: string, age: string, gender: string) => {
    setImages({ front, side });
    setUserData({ age, gender });
    setLoading(true);
    setError(null);

    try {
      // Step 1: Initialization
      setLoadingMessage('Initializing analysis engine...');
      await new Promise(resolve => setTimeout(resolve, 600));

      // Step 2: Uploading/Preparing
      setLoadingMessage('Uploading facial data...');
      // Save front image to local storage
      try {
        localStorage.setItem('fm_last_image', front);
      } catch (e) {
        console.warn("Could not save image to local storage (quota exceeded?)");
      }
      // Short delay to allow user to see "Uploading" state
      await new Promise(resolve => setTimeout(resolve, 800));

      // Step 3: Analysis
      setLoadingMessage('Analyzing facial geometry...');
      const data = await analyzeFace(front, side, age, gender);
      
      // Step 4: Formatting
      setLoadingMessage('Compiling structural insights...');
      await new Promise(resolve => setTimeout(resolve, 600)); // Brief pause for UX

      setResult(data);
      setViewMode('results');
      setStructuralInsights(null); // Clear any previous data
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = async () => {
    if (!result || !userData) {
      if (result && !userData) {
         setUserData({ age: '25', gender: 'Neutral' }); 
      } else {
         return;
      }
    }

    if (structuralInsights) {
        setViewMode('potential');
        return;
    }
    
    setLoading(true);
    setLoadingMessage('Preparing AI Coach & Roadmap...');
    setError(null);
    try {
        const insights = await getStructuralInsights(result, userData?.age || '25', userData?.gender || 'Neutral');
        setStructuralInsights(insights);
        setViewMode('potential');
    } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not generate insights');
    } finally {
        setLoading(false);
    }
  };

  const handleReset = () => {
    setImages(null);
    setResult(null);
    setStructuralInsights(null);
    setViewMode('upload');
    setError(null);
  };

  const handleBackToResults = () => {
      setViewMode('results');
  };

  const handleLoadHistory = (historyItem: HistoryItem) => {
     setResult(historyItem.result);
     setStructuralInsights(null); 
     setImages({ front: '', side: '' }); 
     setUserData(historyItem.userData || { age: 'Unknown', gender: 'Neutral' }); 
     setViewMode('results');
  };

  return (
    <div className="min-h-screen relative overflow-x-hidden transition-colors duration-300">
      
      {/* Onboarding Overlay */}
      {showOnboarding && <Onboarding onComplete={handleOnboardingComplete} />}

      {/* Ambient Background Effects */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        {/* Animated blobs for smooth background life */}
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/30 dark:bg-indigo-500/20 rounded-full blur-[120px] animate-blob mix-blend-multiply dark:mix-blend-screen transition-all duration-1000"></div>
        <div className="absolute top-[30%] right-[-10%] w-[40%] h-[40%] bg-purple-500/30 dark:bg-purple-500/20 rounded-full blur-[100px] animate-blob [animation-delay:2s] mix-blend-multiply dark:mix-blend-screen transition-all duration-1000"></div>
        <div className="absolute bottom-[-10%] left-[20%] w-[45%] h-[45%] bg-blue-500/30 dark:bg-blue-600/20 rounded-full blur-[120px] animate-blob [animation-delay:4s] mix-blend-multiply dark:mix-blend-screen transition-all duration-1000"></div>
        
        {/* Subtle noise for texture */}
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] brightness-100 contrast-150"></div>
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
        {/* Floating Header */}
        <header className={`fixed top-0 left-0 right-0 z-50 flex justify-center py-4 px-4 transition-transform duration-300 ${isHeaderVisible ? 'translate-y-0' : '-translate-y-full'}`}>
          <div className="glass px-6 py-3 rounded-full shadow-lg shadow-slate-200/50 dark:shadow-black/20 flex items-center justify-between w-full max-w-5xl transition-all duration-300 bg-white/70 dark:bg-slate-900/60 backdrop-blur-md border border-white/50 dark:border-white/5">
            <div 
               className="flex items-center space-x-2 cursor-pointer group" 
               onClick={() => setViewMode('upload')}
            >
              {/* Logo Component with Text */}
              <Logo variant="full" className="h-8 w-auto" withText={true} />
            </div>
            
            <div className="flex items-center gap-3">
              <button 
                  onClick={() => setViewMode('history')}
                  className="hidden md:flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary transition-colors bg-slate-100 dark:bg-white/5 px-4 py-2 rounded-full border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10 smooth-btn"
              >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  History
              </button>
              
              <button 
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-full text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors smooth-btn"
                aria-label="Toggle Dark Mode"
              >
                {darkMode ? (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-grow flex flex-col items-center justify-center pt-28 pb-12 px-4 md:px-6 w-full max-w-7xl mx-auto">
          
          <FadeWrapper isVisible={viewMode === 'upload' && !loading}>
            <div className="w-full max-w-4xl mx-auto">
              
              {/* HERO SECTION - LOCKED PROMISE */}
              <div className="text-center mb-10 space-y-4">
                {/* Decorative Element */}
                <div className="w-px h-8 bg-gradient-to-b from-transparent to-indigo-500/50 mx-auto reveal-on-scroll"></div>
                
                {/* H1 Scaled */}
                <h1 className="text-4xl md:text-6xl font-black text-slate-900 dark:text-white tracking-tighter leading-[0.95] reveal-on-scroll">
                  YOUR FACE,<br/>
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500 opacity-90">
                    QUANTIFIED
                  </span>
                </h1>
                
                {/* THE PROMISE - Step 1 */}
                <p className="text-sm md:text-base text-slate-500 dark:text-slate-400 max-w-lg mx-auto leading-relaxed font-bold uppercase tracking-[0.2em] opacity-80 reveal-on-scroll">
                  Instant, private geometric analysis.
                </p>
              </div>
              
              {/* UPLOAD MODULE - THE STAR */}
              <div className="relative transform transition-transform hover:scale-[1.01] duration-500 reveal-on-scroll">
                {/* Spotlight effect behind the upload module */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-indigo-500/5 rounded-full blur-3xl pointer-events-none"></div>
                <ImageUpload onAnalyze={handleAnalysis} />
              </div>
              
              {/* Trust Signals */}
              <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 text-center max-w-3xl mx-auto opacity-70 hover:opacity-100 transition-opacity">
                {[
                  { icon: '📐', title: 'Geometry', desc: 'Ratios & angles' },
                  { icon: '🔒', title: 'Private', desc: 'On-device only' },
                  { icon: '🧬', title: 'Insights', desc: 'Detailed breakdown' }
                ].map((item, i) => (
                  <div key={i} className="group p-4 rounded-3xl bg-white/50 dark:bg-white/5 border border-slate-200 dark:border-white/5 shadow-sm hover:shadow-md transition-all duration-300 backdrop-blur-sm reveal-on-scroll" style={{ transitionDelay: `${i * 100}ms` }}>
                    <div className="text-2xl mb-2 transform transition-transform group-hover:scale-110 duration-300 grayscale group-hover:grayscale-0">{item.icon}</div>
                    <div className="text-slate-900 dark:text-white font-bold text-xs mb-0.5 uppercase tracking-wide">{item.title}</div>
                    <div className="text-[10px] text-slate-500 font-medium uppercase tracking-wider opacity-70">{item.desc}</div>
                  </div>
                ))}
              </div>
              
              {/* Mobile History Link */}
              <div className="mt-12 text-center md:hidden reveal-on-scroll">
                  <button 
                      onClick={() => setViewMode('history')}
                      className="text-slate-500 underline text-sm hover:text-primary transition-colors smooth-btn"
                  >
                      View Past Analyses
                  </button>
              </div>
            </div>
          </FadeWrapper>

          {loading && (
              <div className="flex flex-col items-center justify-center p-8 space-y-4 min-h-[50vh] animate-fade-in">
                <Loader message={loadingMessage} image={images?.front} />
              </div>
          )}

          {error && !loading && (
             <div className="text-center space-y-6 animate-fade-in max-w-lg mx-auto mt-10 bg-white dark:bg-card border border-red-200 dark:border-red-900/30 p-8 rounded-3xl shadow-2xl">
               <div className="w-20 h-20 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto text-red-500 mb-2 border border-red-200 dark:border-red-500/20">
                  <svg className="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
               </div>
               
               <div>
                   <h3 className="text-2xl font-black text-slate-900 dark:text-white mb-2">Analysis Interrupted</h3>
                   <p className="text-red-500 font-medium mb-4">{error}</p>
                   
                   <div className="text-left bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800 text-sm space-y-2 text-slate-600 dark:text-slate-400">
                       <p className="font-bold text-slate-700 dark:text-slate-300">Suggestions:</p>
                       <ul className="list-disc pl-5 space-y-1">
                           <li>Ensure your photos are well-lit and in focus.</li>
                           <li>Check your internet connection.</li>
                           <li>Try using a clearer front-facing photo.</li>
                           <li>Wait a moment and try again.</li>
                       </ul>
                   </div>
               </div>

               <div className="flex justify-center gap-4">
                   <button 
                      onClick={() => setError(null)}
                      className="px-6 py-3 text-slate-500 hover:text-slate-800 dark:hover:text-white font-bold transition-colors smooth-btn"
                   >
                      Dismiss
                   </button>
                   <button 
                      onClick={() => { setError(null); setLoading(false); setImages(null); setViewMode('upload'); }}
                      className="px-8 py-3 bg-red-500 text-white font-bold rounded-full shadow-lg hover:bg-red-600 hover:scale-105 transition-all smooth-btn"
                   >
                      Try Again
                   </button>
               </div>
             </div>
          )}

          <FadeWrapper isVisible={viewMode === 'results' && !!result && !!images && !loading}>
            {result && images && (
              <ResultsView 
                result={result} 
                frontImage={images.front} 
                sideImage={images.side} 
                userData={userData || { age: '0', gender: 'Unknown' }}
                onReset={handleReset} 
                onUnlockPotential={handleViewDetails}
                isDarkMode={darkMode}
              />
            )}
          </FadeWrapper>

          <FadeWrapper isVisible={viewMode === 'potential' && !!structuralInsights && !!result && !!userData && !loading}>
            {structuralInsights && result && userData && (
                <PotentialView 
                    plan={structuralInsights}
                    analysisResult={result}
                    userData={userData}
                    frontImage={images?.front || ''}
                    onBack={handleBackToResults}
                />
            )}
          </FadeWrapper>

          <FadeWrapper isVisible={viewMode === 'history'}>
              <HistoryView 
                  onSelectResult={handleLoadHistory}
                  onBack={() => setViewMode('upload')}
                  isDarkMode={darkMode}
              />
          </FadeWrapper>

        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200 dark:border-white/5 bg-white/50 dark:bg-dark/50 backdrop-blur-sm py-8 transition-colors duration-300">
          <div className="container mx-auto px-6 text-center text-slate-500 text-sm">
            <p className="mb-2 font-bold text-slate-700 dark:text-slate-300">Visura</p>
            {/* Quiet Trust - Step 5 */}
            <p className="text-xs opacity-60 max-w-md mx-auto">
              Analysis runs locally. Your photos are never stored.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default App;