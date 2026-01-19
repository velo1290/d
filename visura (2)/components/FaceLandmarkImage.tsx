import React, { useEffect, useRef, useState } from 'react';

// Declare FaceMesh on window since we are loading it via script tag
declare global {
  interface Window {
    FaceMesh: any;
  }
}

interface FaceLandmarkImageProps {
  src: string;
  alt: string;
  label: string;
}

const FaceLandmarkImage: React.FC<FaceLandmarkImageProps> = ({ src, alt, label }) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [analyzing, setAnalyzing] = useState(true);

  useEffect(() => {
    let faceMesh: any = null;
    let isActive = true;

    const runAnalysis = async () => {
      // Wait for window.FaceMesh to be available
      if (!window.FaceMesh) {
         // If script hasn't loaded, try checking again shortly
         const checkInterval = setInterval(() => {
             if (window.FaceMesh) {
                 clearInterval(checkInterval);
                 if (isActive) runAnalysis();
             }
         }, 200);
         // Stop checking after 5 seconds
         setTimeout(() => clearInterval(checkInterval), 5000);
         return;
      }

      if (!imgRef.current) return;

      try {
        faceMesh = new window.FaceMesh({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
        });

        faceMesh.setOptions({
          maxNumFaces: 1,
          refineLandmarks: true,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        faceMesh.onResults((results: any) => {
          if (!isActive || !canvasRef.current || !imgRef.current) return;
          
          setAnalyzing(false);
          const canvas = canvasRef.current;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;

          const width = imgRef.current.clientWidth;
          const height = imgRef.current.clientHeight;

          // Sync canvas size to rendered image size
          if (canvas.width !== width || canvas.height !== height) {
              canvas.width = width;
              canvas.height = height;
          }

          ctx.clearRect(0, 0, width, height);

          if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
            const landmarks = results.multiFaceLandmarks[0];
            
            ctx.fillStyle = '#6366f1'; // Primary color
            ctx.globalAlpha = 0.4;

            for (let i = 0; i < landmarks.length; i++) {
               // Optimization: draw every 2nd point to look cleaner
               if (i % 2 === 0) { 
                   const point = landmarks[i];
                   const x = point.x * width;
                   const y = point.y * height;
                   ctx.beginPath();
                   ctx.arc(x, y, 1, 0, 2 * Math.PI);
                   ctx.fill();
               }
            }
          }
        });

        const processImage = async () => {
             if (faceMesh && imgRef.current) {
                 await faceMesh.send({ image: imgRef.current });
             }
        };

        if (imgRef.current.complete) {
            await processImage();
        } else {
            imgRef.current.onload = processImage;
        }

      } catch (error) {
        console.error("FaceMesh Error:", error);
        setAnalyzing(false);
      }
    };

    runAnalysis();

    return () => {
      isActive = false;
      if (faceMesh) faceMesh.close();
    };
  }, [src]);

  return (
    <div className="relative rounded-xl overflow-hidden shadow-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-card h-full w-full transition-colors group">
      <img 
        ref={imgRef}
        src={src} 
        alt={alt} 
        className="w-full h-full object-cover opacity-90 dark:opacity-80 transition-opacity"
      />
      
      {/* Tech Grid Overlay */}
      {/* Linear gradients create a 20px grid pattern tinted with the primary color (indigo-500) */}
      <div className="absolute inset-0 pointer-events-none z-0 bg-[linear-gradient(rgba(99,102,241,0.07)_1px,transparent_1px),linear-gradient(90deg,rgba(99,102,241,0.07)_1px,transparent_1px)] bg-[size:20px_20px]"></div>

      <canvas 
        ref={canvasRef}
        className="absolute inset-0 pointer-events-none z-10"
      />
      <div className="absolute bottom-2 left-3 bg-black/60 px-2 py-1 rounded text-xs font-bold text-white z-20 flex items-center gap-2 backdrop-blur-sm border border-white/10">
        {label}
        {analyzing && <span className="block w-2 h-2 rounded-full bg-primary animate-pulse"></span>}
      </div>
    </div>
  );
};

export default FaceLandmarkImage;