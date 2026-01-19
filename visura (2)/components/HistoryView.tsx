import React, { useEffect, useState } from 'react';
import { HistoryItem, AnalysisResult } from '../types';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface HistoryViewProps {
  onSelectResult: (item: HistoryItem) => void;
  onBack: () => void;
  isDarkMode?: boolean;
}

const HistoryView: React.FC<HistoryViewProps> = ({ onSelectResult, onBack, isDarkMode = true }) => {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem('fm_analysis_history');
    if (saved) {
      try {
        const parsedHistory: HistoryItem[] = JSON.parse(saved);
        setHistory(parsedHistory);

        // Prepare data for chart (oldest to newest)
        const data = parsedHistory.slice().reverse().map(item => ({
          date: new Date(item.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          Overall: item.result.overallScore,
          Jawline: item.result.attributes.jawline.score,
          Skin: item.result.attributes.skinQuality.score
        }));
        setChartData(data);

      } catch (e) {
        console.error("Corrupt history data");
      }
    }
  }, []);

  const deleteItem = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const newHistory = history.filter(item => item.id !== id);
    setHistory(newHistory);
    localStorage.setItem('fm_analysis_history', JSON.stringify(newHistory));
    
    // Update chart data
    const data = newHistory.slice().reverse().map(item => ({
      date: new Date(item.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      Overall: item.result.overallScore,
      Jawline: item.result.attributes.jawline.score,
      Skin: item.result.attributes.skinQuality.score
    }));
    setChartData(data);
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-emerald-500';
    if (score >= 60) return 'text-amber-500';
    return 'text-slate-400';
  };

  return (
    <div className="w-full max-w-4xl mx-auto animate-fade-in pb-12">
      <div className="flex items-center justify-between mb-8">
        <div>
           <h2 className="text-3xl font-bold text-slate-900 dark:text-white animate-fade-in-up">Transformation Log</h2>
           <p className="text-slate-500 text-sm animate-fade-in-up [animation-delay:100ms]">Track your stats over time.</p>
        </div>
        <button 
          onClick={onBack}
          className="px-4 py-2 text-sm font-semibold bg-slate-200 dark:bg-slate-800 rounded-lg hover:opacity-80 transition-opacity text-slate-900 dark:text-white animate-fade-in-up [animation-delay:200ms]"
        >
          Back to Home
        </button>
      </div>

      {history.length > 1 && (
        <div className="mb-10 bg-white dark:bg-card border border-slate-200 dark:border-slate-700/50 p-6 rounded-2xl shadow-sm animate-scale-in-fast [animation-delay:300ms]">
           <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2">
             <span className="text-xl">📈</span> Progress Tracker
           </h3>
           <div className="h-[300px] w-full">
             <ResponsiveContainer width="100%" height="100%">
               <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                 <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? "#334155" : "#e2e8f0"} opacity={isDarkMode ? 0.2 : 0.6} />
                 <XAxis 
                    dataKey="date" 
                    stroke={isDarkMode ? "#94a3b8" : "#64748b"} 
                    fontSize={12} 
                    tickLine={false}
                    axisLine={false}
                 />
                 <YAxis 
                    stroke={isDarkMode ? "#94a3b8" : "#64748b"} 
                    fontSize={12} 
                    domain={[0, 100]} 
                    tickCount={6}
                    tickLine={false}
                    axisLine={false}
                 />
                 <Tooltip 
                    contentStyle={isDarkMode 
                        ? { backgroundColor: '#0f172a', borderColor: '#1e293b', borderRadius: '8px', color: '#fff' }
                        : { backgroundColor: '#ffffff', borderColor: '#e2e8f0', borderRadius: '8px', color: '#0f172a', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }
                    }
                    itemStyle={{ fontSize: '12px', fontWeight: 'bold' }}
                 />
                 <Legend />
                 <Line type="monotone" dataKey="Overall" stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                 <Line type="monotone" dataKey="Jawline" stroke="#10b981" strokeWidth={2} dot={false} />
                 <Line type="monotone" dataKey="Skin" stroke="#f59e0b" strokeWidth={2} dot={false} />
               </LineChart>
             </ResponsiveContainer>
           </div>
        </div>
      )}

      {history.length === 0 ? (
        <div className="text-center py-20 bg-white/50 dark:bg-slate-900/50 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 animate-fade-in-up [animation-delay:300ms]">
          <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
             <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
             </svg>
          </div>
          <p className="text-slate-500 dark:text-slate-400">No saved analyses yet.</p>
          <button onClick={onBack} className="mt-4 text-primary hover:underline font-bold">Start an analysis</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {history.map((item, idx) => (
            <div 
              key={item.id}
              onClick={() => onSelectResult(item)}
              className="group bg-white dark:bg-card border border-slate-200 dark:border-slate-700/50 p-6 rounded-xl shadow-sm hover:shadow-md hover:border-primary/50 cursor-pointer transition-all relative overflow-hidden animate-slide-up-fade opacity-0"
              style={{ animationDelay: `${idx * 100}ms` }}
            >
              <div className="flex justify-between items-start mb-4">
                <div>
                   <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mb-1">
                      {new Date(item.timestamp).toLocaleDateString()} • {new Date(item.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                   </p>
                   <div className="flex items-center gap-2">
                      <span className={`text-2xl font-black ${getScoreColor(item.result.overallScore)}`}>
                        {Math.round(item.result.overallScore)}
                      </span>
                      <span className="text-sm font-medium text-slate-400 uppercase tracking-wide">/ 100</span>
                   </div>
                </div>
                <button 
                  onClick={(e) => deleteItem(e, item.id)}
                  className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors z-10"
                  title="Delete"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 italic opacity-90">
                "{item.result.summary}"
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                <span className="text-[10px] px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono border border-slate-200 dark:border-slate-700">
                   Jaw: {Math.round(item.result.attributes.jawline.score)}
                </span>
                <span className="text-[10px] px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono border border-slate-200 dark:border-slate-700">
                   Skin: {Math.round(item.result.attributes.skinQuality.score)}
                </span>
              </div>
              
              <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HistoryView;