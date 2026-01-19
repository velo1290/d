import React, { useState, useEffect, useRef, useMemo } from 'react';
import { StructuralInsights, AnalysisResult } from '../types';
import { Chat, GenerateContentResponse, Content } from "@google/genai";
import { createCoachChat, connectLiveSession, generateImprovementPreview } from '../services/geminiService';
import Logo from './Logo';

interface PotentialViewProps {
  plan: StructuralInsights;
  analysisResult: AnalysisResult;
  userData: { age: string, gender: string };
  frontImage: string;
  onBack: () => void;
}

interface Message {
  role: 'user' | 'ai';
  type: 'text' | 'image';
  content: string; // Text or Image URL
  sources?: { uri: string; title: string }[];
  shouldAnimate?: boolean; // Flag to control typewriter effect
}

// -- Helper: Simple Hash for Storage Key --
const generateSimpleHash = (str: string) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash.toString();
};

const FormattedText: React.FC<{ text: string }> = ({ text }) => {
  // Regex to split by **bold** or [link](url)
  // We use capturing groups in split to include the separators in the result
  const parts = text.split(/(\*\*.*?\*\*|\[[^\]]+\]\([^)]+\))/g);
  
  return (
    <span className="whitespace-pre-wrap leading-relaxed text-[15px] text-slate-700 dark:text-slate-300">
      {parts.map((part, i) => {
        // Handle Bold -> Underline
        if (part.startsWith('**') && part.endsWith('**')) {
          const content = part.slice(2, -2);
          return (
            <span key={i} className="font-bold text-slate-900 dark:text-white border-b-2 border-indigo-500 decoration-skip-ink-none">
              {content}
            </span>
          );
        }
        
        // Handle Markdown Links [Text](URL)
        if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
            const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
            if (match) {
                return (
                    <a key={i} href={match[2]} target="_blank" rel="noopener noreferrer" className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 underline decoration-2 underline-offset-2 font-medium break-all">
                        {match[1]}
                    </a>
                );
            }
        }
        
        return part;
      })}
    </span>
  );
};

// -- Improved Typewriter Component with Smooth Animation --
const Typewriter: React.FC<{ text: string; onComplete?: () => void }> = ({ text, onComplete }) => {
  const [displayedText, setDisplayedText] = useState('');
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    setDisplayedText('');
    let index = 0;
    let animationFrameId: number;
    let lastTime = 0;

    const animate = (time: number) => {
      if (lastTime === 0) lastTime = time;
      const delta = time - lastTime;
      
      // Control typing speed (e.g., every 20ms)
      if (delta > 20) {
        // Type faster if the text is long to keep interaction snappy
        const charsToAdd = text.length > 300 ? 3 : 1; 
        index += charsToAdd;
        
        if (index >= text.length) {
          setDisplayedText(text);
          if (onCompleteRef.current) onCompleteRef.current();
          return;
        }
        
        setDisplayedText(text.slice(0, index));
        lastTime = time;
      }
      
      animationFrameId = requestAnimationFrame(animate);
    };

    animationFrameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrameId);
  }, [text]);

  return <FormattedText text={displayedText} />;
};

// -- Visualizer Component --
const AudioVisualizer = ({ volume }: { volume: number }) => {
    return (
        <div className="flex items-center justify-center gap-2 h-16">
            {[0, 1, 2, 3, 4].map((i) => {
                const baseHeight = 15;
                const sensitivity = i === 2 ? 1.5 : (i === 1 || i === 3) ? 1.2 : 0.8;
                const dynamicHeight = Math.min(100, baseHeight + (volume * 2.5 * sensitivity));
                return (
                    <div 
                        key={i}
                        className="w-3 bg-gradient-to-t from-indigo-500 to-purple-500 rounded-full transition-all duration-75 ease-out shadow-[0_0_15px_rgba(99,102,241,0.4)]"
                        style={{ height: `${dynamicHeight}%` }}
                    />
                );
            })}
        </div>
    );
};

const PotentialView: React.FC<PotentialViewProps> = ({ plan, analysisResult, userData, frontImage, onBack }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [visualizing, setVisualizing] = useState(false);
  const [viewingImage, setViewingImage] = useState<string | null>(null);
  
  // Roadmap Visibility
  const [isRoadmapOpen, setIsRoadmapOpen] = useState(false);
  
  // Voice State
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const [voiceVolume, setVoiceVolume] = useState(0);
  const [voiceStatus, setVoiceStatus] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const disconnectVoiceRef = useRef<(() => void) | null>(null);

  const chatSessionRef = useRef<Chat | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const storageKey = useMemo(() => {
    const hash = generateSimpleHash(JSON.stringify(analysisResult) + userData.age + userData.gender);
    return `fm_chat_${hash}`;
  }, [analysisResult, userData.age, userData.gender]);

  useEffect(() => {
    const savedHistory = localStorage.getItem(storageKey);
    let initialMessages: Message[] = [];
    let sdkHistory: Content[] = [];

    if (savedHistory) {
      try {
        const parsed: Message[] = JSON.parse(savedHistory);
        initialMessages = parsed.map(m => ({ ...m, shouldAnimate: false }));
        sdkHistory = initialMessages
          .filter(m => m.role === 'user' || m.role === 'ai')
          .filter(m => m.type === 'text')
          .map(m => ({
            role: m.role === 'user' ? 'user' : 'model',
            parts: [{ text: m.content }]
          }));
      } catch (e) {
        console.error("Failed to parse chat history", e);
      }
    }

    chatSessionRef.current = createCoachChat(analysisResult, plan, userData.age, userData.gender, sdkHistory);

    if (initialMessages.length > 0) {
      setMessages(initialMessages);
    } else {
      setMessages([
        { role: 'ai', type: 'text', content: "Hi! I've analyzed your structural roadmap. Ask me anything about your **potential**, or specific **features** you want to improve.", shouldAnimate: true }
      ]);
    }
  }, [plan, analysisResult, userData, storageKey]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (messages.length > 0) {
      const toSave = messages.map(({ shouldAnimate, ...rest }) => rest);
      localStorage.setItem(storageKey, JSON.stringify(toSave));
    }
  }, [messages, storageKey]);

  useEffect(() => {
      return () => {
          if (disconnectVoiceRef.current) {
              disconnectVoiceRef.current();
          }
      };
  }, []);

  const startVoiceChat = async () => {
    setIsVoiceActive(true);
    setVoiceStatus('connecting');
    setErrorMessage(null);
    if (disconnectVoiceRef.current) {
        disconnectVoiceRef.current();
        disconnectVoiceRef.current = null;
    }
    try {
        const cleanup = await connectLiveSession({
            analysis: analysisResult,
            age: userData.age,
            gender: userData.gender,
            onOpen: () => setVoiceStatus('connected'),
            onError: (e) => {
                 console.error(e);
                 setVoiceStatus('error');
                 setErrorMessage("Connection lost.");
            },
            onClose: () => {
                setIsVoiceActive(false);
                setVoiceStatus('connecting');
            },
            onVolume: (vol) => setVoiceVolume(vol)
        });
        disconnectVoiceRef.current = cleanup;
    } catch (e: any) {
        console.error("Voice chat error:", e);
        setVoiceStatus('error');
        if (e.name === 'NotAllowedError' || e.message?.toLowerCase().includes('permission') || e.message?.toLowerCase().includes('denied')) {
             setErrorMessage("Microphone permission denied.");
        } else {
             setErrorMessage("Could not access microphone.");
        }
    }
  };

  const stopVoiceChat = () => {
      if (disconnectVoiceRef.current) {
          disconnectVoiceRef.current();
          disconnectVoiceRef.current = null;
      }
      setIsVoiceActive(false);
  };

  const sendMessage = async (text: string) => {
    if (!text.trim() || !chatSessionRef.current || loading) return;

    setLoading(true);
    const newMessage: Message = { role: 'user', type: 'text', content: text, shouldAnimate: false };
    setMessages(prev => [...prev, newMessage]);

    try {
      const response: GenerateContentResponse = await chatSessionRef.current.sendMessage({ message: text });
      const aiResponseText = response.text || "I'm having trouble connecting right now. Please try again.";
      
      const rawSources: { uri: string; title: string }[] = [];
      // Safe access to grounding metadata
      const candidate = response.candidates?.[0] as any;
      const chunks = candidate?.groundingMetadata?.groundingChunks;
      if (chunks) {
        chunks.forEach((chunk: any) => {
          if (chunk.web) {
            rawSources.push({ uri: chunk.web.uri, title: chunk.web.title });
          }
        });
      }
      const uniqueSources = Array.from(new Map(rawSources.map(item => [item.uri, item])).values());

      setMessages(prev => [
          ...prev, 
          { role: 'ai', type: 'text', content: aiResponseText, sources: uniqueSources, shouldAnimate: true }
      ]);
    } catch (error) {
      console.error("Chat Error", error);
      setMessages(prev => [
          ...prev, 
          { role: 'ai', type: 'text', content: "Sorry, I couldn't process that request. Please try again.", shouldAnimate: true }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateVisualization = async () => {
    if (visualizing || !frontImage) return;

    setVisualizing(true);
    setMessages(prev => [...prev, { role: 'user', type: 'text', content: "Generate a potential look based on recommendations.", shouldAnimate: false }]);
    setMessages(prev => [...prev, { role: 'ai', type: 'text', content: "Generating visualization... this might take a few seconds.", shouldAnimate: true }]);

    try {
        const recommendations = analysisResult.recommendations.map(r => r.description);
        const imageBase64 = await generateImprovementPreview(frontImage, recommendations);
        
        setMessages(prev => {
            const newMsgs = [...prev];
            newMsgs.pop();
            return [
                ...newMsgs,
                { role: 'ai', type: 'text', content: "Here is a visualization of how you might look with these improvements:", shouldAnimate: false },
                { role: 'ai', type: 'image', content: imageBase64, shouldAnimate: false }
            ];
        });

    } catch (err) {
        console.error("Visualization error", err);
        setMessages(prev => [...prev, { role: 'ai', type: 'text', content: "Sorry, I couldn't generate the image at this time.", shouldAnimate: true }]);
    } finally {
        setVisualizing(false);
    }
  };

  const downloadImage = (dataUrl: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `Visura_Look_${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleTypingComplete = (msgIndex: number) => {
     setMessages(prev => prev.map((msg, idx) => 
         idx === msgIndex ? { ...msg, shouldAnimate: false } : msg
     ));
     // Slight delay to ensure layout shift is done before scrolling
     setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
     }, 50);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(inputText);
    setInputText('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 flex flex-col h-[100dvh]">
      
      {/* Fullscreen Image Viewer Modal */}
      {viewingImage && (
        <div className="fixed inset-0 z-[110] bg-black/95 flex flex-col items-center justify-center p-4 animate-fade-in backdrop-blur-sm">
            <button 
                onClick={() => setViewingImage(null)}
                className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white/70 hover:text-white transition-all z-50"
            >
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
            <img 
                src={viewingImage} 
                className="max-w-full max-h-[80vh] object-contain rounded-lg shadow-2xl border border-white/10" 
                alt="Full view" 
            />
            <div className="mt-8 flex gap-4 animate-fade-in-up">
                 <button 
                    onClick={() => downloadImage(viewingImage)}
                    className="px-8 py-3 bg-white text-black font-bold rounded-full hover:scale-105 transition-transform flex items-center gap-2 shadow-lg shadow-white/10"
                 >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                    Download Image
                 </button>
            </div>
        </div>
      )}

      {/* Voice Overlay */}
      {isVoiceActive && (
          <div className="absolute inset-0 z-[100] bg-slate-900/95 backdrop-blur-xl flex flex-col items-center justify-center p-8 animate-fade-in">
              <div className="text-center space-y-8 max-w-sm w-full">
                  {voiceStatus === 'error' ? (
                      <div className="bg-white/10 border border-white/20 p-8 rounded-3xl animate-fade-in-up">
                          <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/50">
                             <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                             </svg>
                          </div>
                          <h3 className="text-xl font-bold text-white mb-2">Microphone Error</h3>
                          <p className="text-slate-300 text-sm mb-6">{errorMessage || "Unable to access your microphone. Please check your browser settings."}</p>
                          <div className="flex gap-3">
                              <button onClick={stopVoiceChat} className="flex-1 py-3 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl transition-colors">Cancel</button>
                              <button onClick={startVoiceChat} className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl transition-colors shadow-lg shadow-indigo-500/20">Retry</button>
                          </div>
                      </div>
                  ) : (
                      <>
                        <div className="relative w-40 h-40 mx-auto flex items-center justify-center">
                            {voiceStatus === 'connecting' && (
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <div className="w-20 h-20 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin"></div>
                                </div>
                            )}
                            {voiceStatus === 'connected' && (
                                <div className="absolute inset-0 flex items-center justify-center animate-fade-in">
                                    <AudioVisualizer volume={voiceVolume} />
                                </div>
                            )}
                            <div className={`absolute inset-0 rounded-full bg-indigo-500/20 blur-3xl transition-opacity duration-500 ${voiceStatus === 'connected' ? 'opacity-100 scale-110' : 'opacity-0 scale-90'}`}></div>
                        </div>
                        <div>
                            <h3 className="text-2xl font-bold text-white mb-2">Visura Live</h3>
                            <div className="h-6">
                                <p className={`font-mono text-sm transition-colors duration-300 ${voiceStatus === 'connected' ? 'text-indigo-300 animate-pulse' : 'text-slate-400'}`}>
                                    {voiceStatus === 'connecting' && 'Connecting...'}
                                    {voiceStatus === 'connected' && 'Listening...'}
                                </p>
                            </div>
                        </div>
                        <button onClick={stopVoiceChat} className="w-full py-4 bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-200 font-bold rounded-full transition-all active:scale-95 flex items-center justify-center gap-2 group">
                            <span className="group-hover:rotate-90 transition-transform duration-300">✕</span>
                            End Session
                        </button>
                      </>
                  )}
              </div>
          </div>
      )}

      {/* Navbar */}
      <div className="flex-none px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm z-20">
        <div className="flex items-center gap-3">
           <div>
             <h2 className="font-bold text-slate-900 dark:text-white leading-tight">Visura Chat</h2>
             <div className="flex items-center gap-1.5">
               <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
               <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Online</span>
             </div>
           </div>
        </div>

        <div className="flex items-center gap-2">
            {/* Toggle Roadmap Button */}
            <button 
                onClick={() => setIsRoadmapOpen(!isRoadmapOpen)}
                className={`p-2.5 rounded-full transition-colors ${isRoadmapOpen ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400'}`}
                title="Toggle Roadmap"
            >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
            </button>
            <button 
                onClick={onBack}
                className="p-2.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
                title="Exit Chat"
            >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
            </button>
        </div>
      </div>

      <div ref={containerRef} className="flex-1 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-slate-950 flex flex-col">
        
        {/* Collapsible Structural Roadmap Header */}
        <div className={`
             transition-all duration-300 ease-in-out border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden
             ${isRoadmapOpen ? 'max-h-[80vh] opacity-100' : 'max-h-0 opacity-0 border-none'}
        `}>
            <div className="p-6 max-w-3xl mx-auto">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4 animate-fade-in-up">Your AI Roadmap</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 italic animate-fade-in-up [animation-delay:100ms]">{plan.intro}</p>
                <div className="space-y-4 animate-fade-in-up [animation-delay:200ms]">
                    {plan.observations.map((obs, idx) => (
                        <div key={idx} className="border-l-2 border-indigo-500 pl-4 py-1">
                            <div className="font-bold text-indigo-600 dark:text-indigo-400 text-sm mb-1">{obs.feature}</div>
                            <p className="text-sm text-slate-800 dark:text-slate-200 mb-2">{obs.analysis}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-500 font-mono bg-slate-100 dark:bg-slate-800 p-2 rounded inline-block">
                                Tech: {obs.technicalDetail}
                            </p>
                        </div>
                    ))}
                </div>
                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 animate-fade-in-up [animation-delay:300ms]">
                    <button 
                      onClick={handleGenerateVisualization}
                      disabled={visualizing}
                      className={`
                        w-full py-3 rounded-xl text-sm font-bold border transition-all flex items-center justify-center gap-2
                        ${visualizing 
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-transparent cursor-not-allowed' 
                            : 'bg-indigo-600 text-white hover:bg-indigo-700 border-transparent shadow-lg'
                        }
                      `}
                    >
                      {visualizing ? 'Generating Visual...' : 'Visualize Improvements'}
                    </button>
                </div>
            </div>
        </div>

        {/* Chat Messages */}
        <div className="flex-1 p-4 md:p-6 space-y-6">
            {messages.map((msg, idx) => (
            <div key={idx} className={`flex w-full animate-slide-up-fade ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'ai' && (
                <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0 mr-2 mt-auto hidden md:block shadow-sm border border-slate-200 dark:border-white/10 p-0.5 bg-white dark:bg-slate-900">
                     <Logo variant="bot" className="w-full h-full" />
                </div>
                )}

                <div className={`
                max-w-[90%] md:max-w-[80%] lg:max-w-[70%]
                ${msg.role === 'user' 
                    ? 'bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-5 py-3 shadow-md' 
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-2xl rounded-tl-sm px-5 py-3 shadow-sm'}
                `}>
                
                {msg.type === 'image' ? (
                    <div className="group relative rounded-lg overflow-hidden my-1 inline-block">
                        <img 
                            src={msg.content} 
                            alt="AI Generated" 
                            className="w-full h-auto max-w-sm rounded-lg border border-slate-200 dark:border-slate-700 cursor-zoom-in"
                            onClick={() => setViewingImage(msg.content)}
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-sm">
                            <button onClick={() => setViewingImage(msg.content)} className="p-2 bg-white/20 hover:bg-white/40 rounded-full text-white"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg></button>
                            <button onClick={() => downloadImage(msg.content)} className="p-2 bg-white/20 hover:bg-white/40 rounded-full text-white"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg></button>
                        </div>
                    </div>
                ) : (
                    msg.role === 'ai' && msg.shouldAnimate ? (
                        <Typewriter text={msg.content} onComplete={() => handleTypingComplete(idx)} />
                    ) : (
                        <FormattedText text={msg.content} />
                    )
                )}
                
                {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 animate-fade-in">
                        <div className="flex items-center gap-2 mb-2">
                            <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Cited Sources</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {msg.sources.map((source, i) => (
                                <a key={i} href={source.uri} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 bg-slate-50 dark:bg-black/20 hover:bg-white dark:hover:bg-white/5 pr-3 pl-1 py-1 rounded-full text-xs text-slate-600 dark:text-slate-300 transition-all border border-slate-200 dark:border-slate-800 hover:border-indigo-500/30 group">
                                    <div className="w-5 h-5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-bold text-[9px] group-hover:scale-110 transition-transform">
                                      <img 
                                        src={`https://www.google.com/s2/favicons?domain=${new URL(source.uri).hostname}&sz=32`} 
                                        alt="" 
                                        className="w-3 h-3 opacity-80"
                                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }} 
                                      />
                                    </div>
                                    <span className="truncate max-w-[150px] font-medium">{source.title || new URL(source.uri).hostname}</span>
                                </a>
                            ))}
                        </div>
                    </div>
                )}
                </div>
            </div>
            ))}
            
            {loading && (
            <div className="flex justify-start w-full animate-slide-up-fade">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex-shrink-0 mr-2 mt-auto hidden md:flex items-center justify-center text-xs text-white font-bold">AI</div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-2">
                    <span className="text-xs text-slate-400 font-medium">Researching</span>
                    <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0.2s]"></span>
                    <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce [animation-delay:0.4s]"></span>
                    </div>
                </div>
            </div>
            )}
            <div ref={messagesEndRef} className="h-4" />
        </div>
      </div>

      {/* Input Area */}
      <div className="flex-none bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-4 pb-6 md:pb-4">
        <form onSubmit={handleFormSubmit} className="max-w-4xl mx-auto flex items-center gap-2">
           <button type="button" onClick={startVoiceChat} className="relative p-4 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 hover:text-indigo-500 transition-all flex-shrink-0 group" title="Start Voice Chat">
             <span className="absolute top-3 right-3 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75 group-hover:opacity-100 duration-1000"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-500"></span>
             </span>
             <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
             </svg>
           </button>

           <div className="relative flex-1">
             <input 
               type="text" 
               value={inputText}
               onChange={(e) => setInputText(e.target.value)}
               placeholder="Ask Visura about trends, products, or your potential..."
               className="w-full bg-slate-100 dark:bg-slate-800 border-0 rounded-2xl px-5 py-4 text-slate-900 dark:text-white placeholder-slate-500 focus:ring-2 focus:ring-primary/50 transition-all text-base"
               disabled={loading}
             />
           </div>
           
           <button type="submit" disabled={!inputText.trim() || loading} className={`p-4 rounded-full transition-all duration-200 flex-shrink-0 ${!inputText.trim() || loading ? 'bg-slate-100 dark:bg-slate-800 text-slate-400' : 'bg-indigo-600 text-white shadow-lg hover:scale-105 active:scale-95'}`}>
             <svg className="w-6 h-6 transform rotate-90" fill="currentColor" viewBox="0 0 20 20">
               <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
             </svg>
           </button>
        </form>
      </div>
    </div>
  );
};

export default PotentialView;