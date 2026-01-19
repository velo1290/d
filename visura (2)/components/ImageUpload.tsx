import React, { useState, useRef, KeyboardEvent, useEffect } from 'react';

// Add SpeechRecognition types
declare global {
  interface Window {
    webkitSpeechRecognition: any;
    SpeechRecognition: any;
  }
}

interface ImageUploadProps {
  onAnalyze: (front: string, side: string, age: string, gender: string) => void;
}

const ImageUpload: React.FC<ImageUploadProps> = ({ onAnalyze }) => {
  const [frontImage, setFrontImage] = useState<string | null>(null);
  const [sideImage, setSideImage] = useState<string | null>(null);
  const [age, setAge] = useState<string>('');
  const [gender, setGender] = useState<string>('');
  const [processing, setProcessing] = useState<string | null>(null);

  // Success flash state
  const [successFlash, setSuccessFlash] = useState<'front' | 'side' | null>(null);

  // Camera State
  const [showCamera, setShowCamera] = useState(false);
  const [cameraType, setCameraType] = useState<'front' | 'side' | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Voice Command State
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  // State ref to access latest values in voice callback
  const stateRef = useRef({ frontImage, sideImage, age, gender, processing });
  useEffect(() => {
    stateRef.current = { frontImage, sideImage, age, gender, processing };
  }, [frontImage, sideImage, age, gender, processing]);

  // Attach stream to video element whenever stream or visibility changes
  useEffect(() => {
    if (showCamera && cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [cameraStream, showCamera]);

  // Stop camera when modal closes
  useEffect(() => {
    if (!showCamera && cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
  }, [showCamera, cameraStream]);

  // Trigger success flash
  const triggerSuccess = (type: 'front' | 'side') => {
      setSuccessFlash(type);
      setTimeout(() => setSuccessFlash(null), 500);
  };

  // Voice Helper Functions
  const speak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleVoiceAnalyze = () => {
    const { frontImage, sideImage, age, gender, processing } = stateRef.current;
    
    if (processing) return;

    if (frontImage && sideImage && age && parseInt(age) > 10 && gender) {
        speak("Starting analysis.");
        onAnalyze(frontImage, sideImage, age, gender);
    } else {
        if (!frontImage) {
            speak("Please capture your front profile.");
            startCamera('front');
            return;
        }
        if (!sideImage) {
            speak("Please capture your side profile.");
            startCamera('side');
            return;
        }
        
        let missing = [];
        if (!age) missing.push("age");
        if (!gender) missing.push("gender");
        
        if (missing.length > 0) {
             speak(`Please provide your ${missing.join(' and ')}.`);
        }
    }
  };

  // Initialize Speech Recognition
  useEffect(() => {
    if (typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window)) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        const transcript = event.results[event.results.length - 1][0].transcript.trim().toLowerCase();
        console.log("Voice Command:", transcript);
        if (transcript.includes('analyze my face') || transcript.includes('start analysis') || transcript.includes('analyse my face')) {
          handleVoiceAnalyze();
        }
      };

      recognition.onerror = (event: any) => {
        console.error("Speech Recognition Error", event.error);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setIsListening(false);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
        alert("Voice commands not supported in this browser.");
        return;
    }
    
    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
          recognitionRef.current.start();
          setIsListening(true);
      } catch (e) {
          console.error(e);
      }
    }
  };

  const startCamera = async (type: 'front' | 'side') => {
    setCameraType(type);
    setShowCamera(true);
    setCameraError(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
         throw new Error("Browser API not supported");
      }

      // Constraints: try user facing first, fallback to basic video
      const constraints = { 
        video: { 
          facingMode: 'user',
          width: { ideal: 1280 }, 
          height: { ideal: 720 } 
        } 
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      setCameraStream(stream);
    } catch (err: any) {
      console.error("Camera access denied:", err);
      let errorMessage = "Unable to access camera. Please check permissions.";
      
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          errorMessage = "Camera permission was denied. Please allow access in your browser settings.";
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          errorMessage = "No camera found on this device.";
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
          errorMessage = "Camera is already in use by another application.";
      } else if (err.message === "Browser API not supported") {
          errorMessage = "Your browser does not support camera access or it is disabled.";
      }

      setCameraError(errorMessage);
    }
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current && cameraType) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      // Set canvas size to match video dimension
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        // Flip horizontally if using front camera (mirror effect)
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        
        if (cameraType === 'front') setFrontImage(dataUrl);
        else setSideImage(dataUrl);
        
        triggerSuccess(cameraType);
        setShowCamera(false);
      }
    }
  };

  // Resize and compress image
  const processFile = async (file: File, type: 'front' | 'side') => {
    if (!file.type.startsWith('image/')) {
      alert("Please upload an image file.");
      return;
    }

    setProcessing(type);

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 1024;
        const MAX_HEIGHT = 1024;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        
        // Compress to JPEG with 0.8 quality
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        
        if (type === 'front') setFrontImage(dataUrl);
        else setSideImage(dataUrl);
        
        triggerSuccess(type);
        setProcessing(null);
      };
    };
  };

  const removeImage = (type: 'front' | 'side') => {
    if (type === 'front') setFrontImage(null);
    else setSideImage(null);
  };

  const UploadBox = ({ type, label, currentImage }: { type: 'front' | 'side', label: string, currentImage: string | null }) => {
    const [isDragging, setIsDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const isSuccess = successFlash === type;

    const handleDragEnter = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      
      // Prevent flickering when dragging over child elements
      if (e.currentTarget.contains(e.relatedTarget as Node)) return;

      setIsDragging(false);
    };

    const handleDragOver = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!isDragging) setIsDragging(true);
    };

    const handleDrop = (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      
      const files = e.dataTransfer.files;
      if (files && files.length > 0) {
        processFile(files[0], type);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        inputRef.current?.click();
      }
    };

    return (
      <div className="relative group w-full animate-fade-in-up" style={{ animationDelay: type === 'side' ? '150ms' : '0ms' }}>
        <div 
            className={`
                relative rounded-[2rem] h-[22rem] flex flex-col items-center justify-center text-center transition-all duration-500 overflow-hidden outline-none
                ${isSuccess 
                   ? 'border-4 border-emerald-500 scale-105 animate-success-pulse' 
                   : isDragging 
                        ? 'border-4 border-primary border-dashed bg-indigo-50 dark:bg-indigo-500/10 scale-[1.02] shadow-[0_0_40px_rgba(99,102,241,0.4)]' 
                        : currentImage 
                            ? 'border-2 border-emerald-500/50 bg-slate-50 dark:bg-dark shadow-2xl scale-100' 
                            : 'border border-slate-200 dark:border-white/10 bg-white dark:bg-[#050912] hover:bg-slate-50 dark:hover:bg-[#0A101D] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] hover:scale-[1.03]'
                }
                focus-visible:ring-4 focus-visible:ring-primary/40 focus-visible:border-primary
            `}
            onDragEnter={handleDragEnter}
            onDragLeave={handleDragLeave}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            onClick={(e) => {
                // Only trigger file upload if clicking background, not buttons
                if (e.target === e.currentTarget && !currentImage) inputRef.current?.click();
            }}
            tabIndex={0}
            onKeyDown={handleKeyDown}
        >
            <input 
                ref={inputRef}
                type="file" 
                accept="image/*" 
                onChange={(e) => e.target.files?.[0] && processFile(e.target.files[0], type)} 
                className="hidden"
                disabled={!!processing}
                aria-hidden="true"
            />

            {/* Corner Accents - Always present to frame the "viewfinder" */}
            {!currentImage && (
                <>
                    <div className="absolute top-6 left-6 w-8 h-8 border-l-2 border-t-2 border-slate-300 dark:border-white/20 rounded-tl-lg pointer-events-none group-hover:border-primary/60 transition-colors duration-500 animate-pulse-slow"></div>
                    <div className="absolute top-6 right-6 w-8 h-8 border-r-2 border-t-2 border-slate-300 dark:border-white/20 rounded-tr-lg pointer-events-none group-hover:border-primary/60 transition-colors duration-500 animate-pulse-slow"></div>
                    <div className="absolute bottom-6 left-6 w-8 h-8 border-l-2 border-b-2 border-slate-300 dark:border-white/20 rounded-bl-lg pointer-events-none group-hover:border-primary/60 transition-colors duration-500 animate-pulse-slow"></div>
                    <div className="absolute bottom-6 right-6 w-8 h-8 border-r-2 border-b-2 border-slate-300 dark:border-white/20 rounded-br-lg pointer-events-none group-hover:border-primary/60 transition-colors duration-500 animate-pulse-slow"></div>
                    
                    {/* Idle Scan Line - Always running subtly */}
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent via-primary/5 to-transparent h-[20%] w-full animate-scan pointer-events-none opacity-50 group-hover:opacity-100 transition-opacity"></div>
                </>
            )}
            
            {processing === type ? (
            <div className="flex flex-col items-center justify-center text-primary z-10">
                <div className="relative w-16 h-16 mb-4">
                    <div className="absolute inset-0 border-4 border-primary/20 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
                </div>
                <span className="text-sm font-bold uppercase tracking-[0.2em] animate-pulse">Encoding...</span>
            </div>
            ) : currentImage ? (
                <div className="relative w-full h-full group/image animate-fade-in">
                    <img 
                        src={currentImage} 
                        alt={`Uploaded ${label} for analysis`}
                        className="w-full h-full object-cover" 
                    />
                    <div className="absolute inset-0 bg-black/20 group-hover/image:bg-black/40 transition-colors duration-300"></div>
                    
                    {/* Remove Button */}
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            removeImage(type);
                        }}
                        className="absolute top-4 right-4 p-3 bg-red-500/90 text-white rounded-xl backdrop-blur-md transition-all z-30 shadow-lg border border-white/10 hover:scale-105 hover:bg-red-500"
                        title="Remove image"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                    
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-emerald-500/90 text-white px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest shadow-lg backdrop-blur-sm flex items-center gap-2 border border-white/20 animate-slide-up">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                        Ready
                    </div>
                </div>
            ) : (
            <div className={`space-y-6 flex flex-col items-center transition-opacity duration-300 w-full z-10 ${isDragging ? 'opacity-50' : 'opacity-100'}`}>
                <div className={`w-20 h-20 bg-slate-50 dark:bg-white/5 rounded-full flex items-center justify-center shadow-lg border border-slate-100 dark:border-white/10 ${isDragging ? 'scale-125 animate-bounce' : 'group-hover:scale-105 transition-transform duration-500'}`}>
                    <span className="text-3xl opacity-80" aria-hidden="true">{type === 'front' ? '👤' : '👥'}</span>
                </div>
                <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white transition-colors tracking-tight">{label}</h3>
                    <p className="text-[10px] text-slate-400 uppercase tracking-widest mt-1">Biometric Input Required</p>
                </div>
                
                {/* Action Buttons */}
                <div className="flex flex-col gap-3 w-full max-w-[240px] z-20">
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            startCamera(type);
                        }}
                        className="w-full py-3.5 px-4 bg-slate-900 dark:bg-white text-white dark:text-black border border-transparent rounded-xl text-xs font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all shadow-xl hover:shadow-2xl flex items-center justify-center gap-2 group/btn"
                    >
                        <svg className="w-4 h-4 transition-transform group-hover/btn:scale-110" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                        Initiate Scan
                    </button>
                    <button 
                        onClick={(e) => {
                            e.stopPropagation();
                            inputRef.current?.click();
                        }}
                        className="w-full py-3.5 px-4 bg-transparent border border-slate-300 dark:border-white/20 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider hover:bg-slate-50 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition-all flex items-center justify-center gap-2"
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        Upload Source
                    </button>
                </div>
            </div>
            )}

            {/* Visual overlay for drag state */}
            {isDragging && (
                <div className="absolute inset-0 bg-primary/5 dark:bg-primary/10 backdrop-blur-[1px] rounded-[2rem] z-10 pointer-events-none flex items-center justify-center border-4 border-primary border-dashed">
                    <div className="bg-white dark:bg-slate-900 px-6 py-2 rounded-full shadow-xl">
                        <span className="text-primary font-bold animate-pulse">Drop Image Here</span>
                    </div>
                </div>
            )}
        </div>
      </div>
    );
  };

  const isValid = frontImage && sideImage && age && parseInt(age) > 10 && gender && !processing;

  return (
    <>
      <div className="w-full max-w-5xl mx-auto space-y-12 animate-fade-in-up">
        
        {/* Privacy Badge */}
        <div className="flex items-center justify-center gap-2 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 py-2 px-6 rounded-full w-fit mx-auto border border-emerald-500/20 backdrop-blur-sm mb-8 animate-fade-in">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span className="text-[10px] font-bold tracking-[0.2em] uppercase">Private • On-Device Processing</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 px-4">
          <UploadBox type="front" label="Front Profile" currentImage={frontImage} />
          <UploadBox type="side" label="Side Profile" currentImage={sideImage} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-xl mx-auto p-6 md:p-8 rounded-[2.5rem] bg-white/70 dark:bg-white/5 border border-white/50 dark:border-white/5 backdrop-blur-lg shadow-sm dark:shadow-none mx-4 animate-fade-in-up [animation-delay:200ms]">
          <div>
            <label htmlFor="age-input" className="block text-slate-500 dark:text-slate-400 text-[10px] font-bold mb-3 uppercase tracking-widest text-center md:text-left transition-colors">
              Subject Age
            </label>
            <input
              id="age-input"
              type="number"
              min="12"
              max="99"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="00"
              className="w-full bg-white dark:bg-black/20 border border-slate-200 dark:border-white/10 rounded-2xl py-4 px-4 text-slate-900 dark:text-white placeholder-slate-300 dark:placeholder-white/10 focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 text-center font-black text-3xl transition-all h-[72px]"
            />
          </div>
          
          <div>
            <label className="block text-slate-500 dark:text-slate-400 text-[10px] font-bold mb-3 uppercase tracking-widest text-center md:text-left transition-colors">
              Subject Gender
            </label>
            <div className="flex gap-3 h-[72px]" role="group" aria-label="Select Gender">
              <button
                onClick={() => setGender('Male')}
                aria-pressed={gender === 'Male'}
                className={`flex-1 rounded-2xl font-bold border transition-all flex items-center justify-center gap-2 ${
                  gender === 'Male' 
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-lg scale-[1.02]' 
                    : 'bg-white dark:bg-black/20 border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/10 focus:ring-2 focus:ring-primary/20'
                }`}
              >
                <span className="text-sm">M</span>
              </button>
              <button
                onClick={() => setGender('Female')}
                aria-pressed={gender === 'Female'}
                className={`flex-1 rounded-2xl font-bold border transition-all flex items-center justify-center gap-2 ${
                  gender === 'Female' 
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-lg scale-[1.02]' 
                    : 'bg-white dark:bg-black/20 border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/10 focus:ring-2 focus:ring-primary/20'
                }`}
              >
                <span className="text-sm">F</span>
              </button>
            </div>
          </div>
        </div>

        <div className="text-center pt-8 px-4 flex flex-col md:flex-row items-center justify-center gap-4 animate-fade-in-up [animation-delay:400ms]">
          
          {/* Voice Command Button */}
          <button
             onClick={toggleListening}
             className={`
                p-6 rounded-full transition-all duration-300 shadow-lg group flex items-center justify-center h-[72px] w-[72px]
                ${isListening 
                    ? 'bg-red-500 text-white animate-pulse shadow-red-500/40' 
                    : 'bg-white dark:bg-white/5 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
                }
             `}
             title={isListening ? "Stop Listening" : "Say 'Analyze my face'"}
          >
             <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
             </svg>
          </button>

          <button
            onClick={() => frontImage && sideImage && age && gender && onAnalyze(frontImage, sideImage, age, gender)}
            disabled={!isValid}
            aria-disabled={!isValid}
            className={`
              relative w-full md:w-auto px-24 py-6 rounded-full font-black text-lg tracking-[0.2em] transition-all transform duration-300 shadow-2xl overflow-hidden group focus-visible:ring-4 focus-visible:ring-primary/40 h-[72px]
              ${isValid
                ? 'bg-gradient-to-r from-slate-900 to-slate-800 dark:from-white dark:to-slate-200 text-white dark:text-black hover:scale-105 hover:shadow-[0_0_50px_-10px_rgba(99,102,241,0.5)] ring-4 ring-white/10 dark:ring-white/10'
                : 'bg-slate-200 dark:bg-white/5 text-slate-400 dark:text-slate-600 cursor-not-allowed opacity-70'
              }
            `}
          >
            {isValid && (
              <span className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent translate-x-[-100%] group-hover:animate-shimmer"></span>
            )}
            {isValid ? 'PROCESS DATA' : 'AWAITING INPUT'}
          </button>
        </div>
        
        <p className="mt-8 text-[10px] text-slate-400 max-w-sm mx-auto leading-relaxed uppercase tracking-wide opacity-50 font-mono text-center animate-fade-in [animation-delay:600ms]">
             Results generated via geometric analysis. <br/>Accuracy depends on input quality.
        </p>
      </div>

      {/* Camera Modal */}
      {showCamera && (
        <div className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 animate-fade-in">
          <div className="relative w-full max-w-2xl bg-black border border-white/10 rounded-[2rem] overflow-hidden shadow-2xl flex flex-col animate-scale-in-fast">
            
            {/* Camera Header */}
            <div className="p-6 flex justify-between items-center bg-white/5 border-b border-white/10">
               <h3 className="text-white font-bold text-lg flex items-center gap-3">
                 <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></span>
                 <span className="tracking-widest uppercase text-sm">Live Feed // {cameraType}</span>
               </h3>
               <button 
                  onClick={() => setShowCamera(false)}
                  className="p-2 rounded-full hover:bg-white/10 text-white transition-colors"
               >
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
               </button>
            </div>

            {/* Video Viewport */}
            <div className="relative aspect-video bg-black flex items-center justify-center overflow-hidden group">
               {cameraError ? (
                  <div className="text-center p-8 animate-fade-in">
                     <div className="w-16 h-16 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                        <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                           <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                     </div>
                     <p className="text-white font-medium mb-4">{cameraError}</p>
                     <button onClick={() => startCamera(cameraType!)} className="px-6 py-2 bg-white text-black font-bold rounded-lg hover:bg-slate-200">Retry Connection</button>
                  </div>
               ) : (
                 <>
                   <video 
                      ref={videoRef} 
                      autoPlay 
                      playsInline 
                      muted 
                      className="w-full h-full object-cover transform -scale-x-100 opacity-90 animate-fade-in" // Mirror effect
                   />
                   
                   {/* Guide Overlay */}
                   <div className="absolute inset-0 pointer-events-none">
                      <div className="absolute inset-0 border-[40px] border-black/50 mask-image"></div>
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-84 border-2 border-white/30 rounded-[3rem] shadow-[0_0_100px_rgba(0,0,0,0.5)]">
                          <div className="absolute top-[-1px] left-1/2 -translate-x-1/2 -translate-y-full pb-2">
                             <span className="bg-black/70 text-white text-[10px] uppercase tracking-widest px-3 py-1 rounded-full border border-white/10">Align Face</span>
                          </div>
                      </div>
                      
                      {/* Grid */}
                      <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 opacity-10">
                        <div className="border border-white/20"></div><div className="border border-white/20"></div><div className="border border-white/20"></div>
                        <div className="border border-white/20"></div><div className="border border-white/20"></div><div className="border border-white/20"></div>
                        <div className="border border-white/20"></div><div className="border border-white/20"></div><div className="border border-white/20"></div>
                      </div>
                   </div>
                 </>
               )}
            </div>
            
            <canvas ref={canvasRef} className="hidden" />

            {/* Controls */}
            <div className="p-8 flex justify-center bg-black border-t border-white/10">
               {!cameraError && (
                  <button 
                    onClick={capturePhoto}
                    className="w-20 h-20 rounded-full bg-white border-4 border-slate-300 ring-4 ring-black ring-opacity-50 hover:scale-105 active:scale-95 transition-all shadow-[0_0_50px_rgba(255,255,255,0.2)]"
                    aria-label="Capture Photo"
                  ></button>
               )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ImageUpload;