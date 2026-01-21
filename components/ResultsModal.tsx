import React, { useState } from 'react';
import { SimulationResult, SimulationMode, SegmentData } from '../types';
import { X, Trophy, HelpCircle, ArrowRight, Gauge, Clock, ArrowRightCircle } from 'lucide-react';

interface ResultsModalProps {
  result: SimulationResult | null;
  onClose: () => void;
  isDarkMode?: boolean;
}

const ResultsModal: React.FC<ResultsModalProps> = ({ result, onClose, isDarkMode = true }) => {
  const [showExplanation, setShowExplanation] = useState(false);

  if (!result) return null;

  const bgClass = isDarkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300';
  const textClass = isDarkMode ? 'text-white' : 'text-slate-900';
  const subTextClass = isDarkMode ? 'text-slate-400' : 'text-slate-500';
  const cardBgClass = isDarkMode ? 'bg-slate-800/40' : 'bg-slate-50';

  const SegmentTable = ({ segments, carName }: { segments: SegmentData[], carName?: string }) => {
      if (!segments || segments.length === 0) return null;
      return (
          <div className="w-full mt-2">
              <h4 className="text-[9px] font-black uppercase text-slate-500 mb-1 flex items-center gap-1">
                  {carName && <span className={`${carName === 'Car A' ? 'text-amber-500' : 'text-blue-500'}`}>{carName}</span>} 
                  SEGMENT VELOCITY ANALYSIS
              </h4>
              <div className="grid grid-cols-4 gap-px bg-slate-700/50 border border-slate-700 rounded-lg overflow-hidden text-[9px]">
                  {/* Header */}
                  <div className="bg-slate-800 p-1.5 font-bold text-center text-slate-400">PATH</div>
                  <div className="bg-slate-800 p-1.5 font-bold text-center text-slate-400">DIST</div>
                  <div className="bg-slate-800 p-1.5 font-bold text-center text-slate-400">TIME</div>
                  <div className="bg-slate-800 p-1.5 font-bold text-center text-slate-400">VELOCITY</div>
                  
                  {/* Rows */}
                  {segments.map((seg, idx) => (
                      <React.Fragment key={idx}>
                          <div className={`p-1.5 flex items-center justify-center font-bold ${isDarkMode ? 'bg-slate-900/80 text-white' : 'bg-white text-slate-800'}`}>
                              {seg.from} <ArrowRight size={8} className="mx-1 opacity-50"/> {seg.to}
                          </div>
                          <div className={`p-1.5 flex items-center justify-center font-mono ${isDarkMode ? 'bg-slate-900/80 text-slate-300' : 'bg-white text-slate-600'}`}>
                              {seg.distance.toFixed(0)}m
                          </div>
                          <div className={`p-1.5 flex items-center justify-center font-mono ${isDarkMode ? 'bg-slate-900/80 text-slate-300' : 'bg-white text-slate-600'}`}>
                              {seg.time.toFixed(2)}s
                          </div>
                          <div className={`p-1.5 flex items-center justify-center font-mono font-bold ${isDarkMode ? 'bg-slate-900/80 text-emerald-400' : 'bg-white text-emerald-600'}`}>
                              {seg.velocity.toFixed(1)} m/s
                          </div>
                      </React.Fragment>
                  ))}
              </div>
          </div>
      );
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-300">
      <div className={`${bgClass} border rounded-2xl w-full max-w-lg shadow-2xl relative flex flex-col max-h-[90vh] overflow-hidden transition-all transform animate-in zoom-in-95`}>
        
        {/* HEADER (ULTRA COMPACT REDUCED) */}
        <div className="px-3 py-1 border-b border-slate-700/50 flex items-center justify-between bg-slate-800/30 min-h-[36px]">
             <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-gradient-to-br from-yellow-400 to-amber-600 rounded flex items-center justify-center shadow-lg shadow-amber-500/20">
                    <Trophy size={10} className="text-slate-900" strokeWidth={3} />
                </div>
                <div>
                    <h2 className={`text-[9px] font-black ${textClass} tracking-tight uppercase leading-none`}>
                        DESTINATION REACHED
                    </h2>
                    <div className={`flex items-center gap-2 ${subTextClass} text-[7px] font-bold uppercase tracking-wider leading-none mt-0.5`}>
                        {result.mode === SimulationMode.DISTANCE_DISPLACEMENT ? (
                            <span>Goal: {result.finalDestination}</span>
                        ) : (
                            <span className="text-emerald-500">Winner: {result.winner}</span>
                        )}
                    </div>
                </div>
             </div>
             <button onClick={onClose} className={`p-1 rounded-full hover:bg-white/10 ${textClass}`}><X size={14}/></button>
        </div>

        {/* BODY */}
        <div className="p-4 overflow-y-auto space-y-4">
            
            {result.mode === SimulationMode.DISTANCE_DISPLACEMENT ? (
                // MODE 1 RESULTS
                <>
                    <div className="grid grid-cols-2 gap-3">
                        <div className={`${cardBgClass} p-3 rounded-xl border border-slate-700/50 text-center`}>
                            <span className="text-[9px] font-black uppercase text-slate-500 tracking-widest block mb-1">Total Distance</span>
                            <span className={`text-2xl font-black ${textClass}`}>{result.distanceTraveled.toFixed(0)}m</span>
                        </div>
                        <div className={`${cardBgClass} p-3 rounded-xl border border-red-500/30 bg-red-500/5 text-center`}>
                            <span className="text-[9px] font-black uppercase text-red-400 tracking-widest block mb-1">Displacement</span>
                            <span className="text-2xl font-black text-red-500">{result.displacement.toFixed(0)}m</span>
                        </div>
                    </div>
                    
                    {/* AVERAGE VELOCITY */}
                    <div className={`${cardBgClass} p-3 rounded-xl border border-slate-700/50 flex items-center justify-between`}>
                        <div>
                             <span className="text-[9px] font-bold text-slate-500 uppercase block">Average Velocity</span>
                             <span className="text-lg font-black text-blue-500">{result.averageVelocity.toFixed(1)} m/s</span>
                        </div>
                        <div className="text-right">
                             <span className="text-[9px] font-bold text-slate-500 uppercase block">Average Speed</span>
                             <span className="text-lg font-black text-purple-400">{result.averageSpeed.toFixed(1)} m/s</span>
                        </div>
                    </div>

                    {/* SEGMENT ANALYSIS */}
                    <SegmentTable segments={result.pathBreakdown} />
                </>
            ) : (
                // MODE 2 RESULTS
                <div className="space-y-4">
                    {/* TOP STATS COMPARISON */}
                    <div className="grid grid-cols-2 gap-3">
                        {/* Car A */}
                        <div className={`p-3 rounded-xl border relative overflow-hidden ${result.winner === 'Car A' ? 'border-amber-500 bg-amber-500/10' : 'border-slate-700 bg-slate-800/50'}`}>
                             {result.winner === 'Car A' && <div className="absolute top-0 right-0 p-1 bg-amber-500 text-[8px] font-bold text-slate-900 rounded-bl-lg">WINNER</div>}
                             <div className="flex items-center gap-2 mb-2">
                                 <div className="w-2 h-2 rounded-full bg-amber-500" />
                                 <span className="text-xs font-black uppercase text-amber-500">Car A</span>
                             </div>
                             <div className="space-y-1">
                                 <div className="flex justify-between text-[10px] font-bold text-slate-400">
                                     <span>TIME</span>
                                     <span className="text-white font-mono">{result.carA?.time.toFixed(2)}s</span>
                                 </div>
                                 <div className="flex justify-between text-[10px] font-bold text-slate-400">
                                     <span>MAX SPD</span>
                                     <span className="text-white font-mono">{result.carA?.speed.toFixed(1)} m/s</span>
                                 </div>
                             </div>
                        </div>

                        {/* Car B */}
                        <div className={`p-3 rounded-xl border relative overflow-hidden ${result.winner === 'Car B' ? 'border-blue-500 bg-blue-500/10' : 'border-slate-700 bg-slate-800/50'}`}>
                             {result.winner === 'Car B' && <div className="absolute top-0 right-0 p-1 bg-blue-500 text-[8px] font-bold text-slate-900 rounded-bl-lg">WINNER</div>}
                             <div className="flex items-center gap-2 mb-2">
                                 <div className="w-2 h-2 rounded-full bg-blue-500" />
                                 <span className="text-xs font-black uppercase text-blue-500">Car B</span>
                             </div>
                             <div className="space-y-1">
                                 <div className="flex justify-between text-[10px] font-bold text-slate-400">
                                     <span>TIME</span>
                                     <span className="text-white font-mono">{result.carB?.time.toFixed(2)}s</span>
                                 </div>
                                 <div className="flex justify-between text-[10px] font-bold text-slate-400">
                                     <span>MAX SPD</span>
                                     <span className="text-white font-mono">{result.carB?.speed.toFixed(1)} m/s</span>
                                 </div>
                             </div>
                        </div>
                    </div>

                    {/* SEGMENT COMPARISONS */}
                    <div className="space-y-2">
                         {result.carA?.breakdown && <SegmentTable segments={result.carA.breakdown} carName="Car A" />}
                         {result.carB?.breakdown && <SegmentTable segments={result.carB.breakdown} carName="Car B" />}
                    </div>
                </div>
            )}

            {/* EXPLANATION */}
            <div className={`rounded-xl border mt-2 ${isDarkMode ? 'border-indigo-500/30 bg-indigo-500/5' : 'border-indigo-200 bg-indigo-50'}`}>
                <button 
                    onClick={() => setShowExplanation(!showExplanation)}
                    className="w-full p-2.5 flex items-center justify-between text-indigo-400 hover:text-indigo-300 transition-colors"
                >
                    <span className="text-[10px] font-black uppercase flex items-center gap-2"><HelpCircle size={12}/> Analysis</span>
                    <ArrowRight size={12} className={`transform transition-transform ${showExplanation ? 'rotate-90' : ''}`} />
                </button>
                {showExplanation && (
                    <div className="p-3 pt-0 text-[10px] leading-relaxed text-slate-300 border-t border-indigo-500/20 mt-1">
                        {result.mode === SimulationMode.DISTANCE_DISPLACEMENT ? (
                            <p>
                                Notice how <strong className="text-white">Distance</strong> counted every meter of the path you took (yellow), while <strong className="text-red-400">Displacement</strong> only cared about the straight line (red) from start to finish. The <strong className="text-emerald-400">Segment Velocity</strong> shows your speed between specific landmarks.
                            </p>
                        ) : (
                            <p>
                                This race compares how <strong className="text-amber-500">Mass</strong>, <strong className="text-amber-500">Force</strong>, and <strong className="text-blue-500">Target Speed</strong> affect performance. A higher Force ($F$) with lower Mass ($m$) results in greater Acceleration ($a=F/m$), allowing the car to reach its top speed faster and win the segment splits.
                            </p>
                        )}
                    </div>
                )}
            </div>

        </div>

        {/* FOOTER */}
        <div className={`p-3 border-t border-slate-700/50 ${isDarkMode ? 'bg-slate-900' : 'bg-slate-50'}`}>
            <button onClick={onClose} className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black uppercase tracking-wide text-xs shadow-lg shadow-blue-600/20 active:scale-[0.98] transition-all flex items-center justify-center gap-2">
                <Clock size={14} /> Reset Simulation
            </button>
        </div>

      </div>
    </div>
  );
};

export default ResultsModal;