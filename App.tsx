import React, { useState, useMemo } from 'react';
import { Settings, X, Sun, Moon, MapPin, Activity, Gauge, Weight, Wind, Layers, ArrowRight, RotateCw } from 'lucide-react'; 
import { NODES_MODE_1, NODES_MODE_2, DEFAULT_GRID_SCALE } from './constants';
import { VehicleType, SimulationResult, SimulationMode, VehicleConfig, NodePoint } from './types';
import SimulationCanvas from './components/SimulationCanvas';
import ResultsModal from './components/ResultsModal';

const App: React.FC = () => {
  // --- STATE ---
  const [mode, setMode] = useState<SimulationMode>(SimulationMode.DISTANCE_DISPLACEMENT);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [result, setResult] = useState<SimulationResult | null>(null);

  // Configuration
  const [gridScale, setGridScale] = useState<number>(DEFAULT_GRID_SCALE);
  // DEFAULT FINISH LINE IS 'E' (School) FOR BOTH MODES
  const [finishNodeId, setFinishNodeId] = useState<string>('E');
  
  // DEFAULTS FOR RESET - UNIFIED AS REQUESTED
  const DEFAULTS = {
      CAR_A: { mass: 80, appliedForce: 250, targetSpeed: 80 },
      CAR_B: { mass: 80, appliedForce: 250, targetSpeed: 80 },
      GLOBAL: { friction: 0.1, timeScale: 1, gridScale: DEFAULT_GRID_SCALE }
  };
  
  // Physics Config - CALIBRATED DEFAULTS FOR 0-300N FORCE / 60-200KG MASS
  const [carA, setCarA] = useState<VehicleConfig>({
      id: 'A', type: VehicleType.CAR, name: 'Car A', color: '#f59e0b',
      ...DEFAULTS.CAR_A, currentSpeed: 0, distanceTraveled: 0, displacement: 0, finished: false
  });
  const [carB, setCarB] = useState<VehicleConfig>({
      id: 'B', type: VehicleType.RACE_CAR, name: 'Car B', color: '#3b82f6',
      ...DEFAULTS.CAR_B, currentSpeed: 0, distanceTraveled: 0, displacement: 0, finished: false
  });
  const [frictionCoeff, setFrictionCoeff] = useState<number>(DEFAULTS.GLOBAL.friction); 
  const [timeScale, setTimeScale] = useState<number>(DEFAULTS.GLOBAL.timeScale);

  // Live Telemetry
  const [telemetry, setTelemetry] = useState({ speed: 0, distance: 0, displacement: 0 });

  // Modal Management
  const [activeModal, setActiveModal] = useState<string | null>(null);

  // --- HELPERS ---
  
  // Calculate distance from Node A (Start) to any target node following the path
  // This ensures the "Target" indicator is LIVE and correct based on Grid Scale
  const getDistanceFromStart = (targetId: string, nodeList: NodePoint[]) => {
      const targetIndex = nodeList.findIndex(n => n.id === targetId);
      if (targetIndex <= 0) return 0;

      let dist = 0;
      for (let i = 0; i < targetIndex; i++) {
          const curr = nodeList[i];
          const next = nodeList[i+1];
          const dx = next.x - curr.x;
          const dy = next.y - curr.y;
          dist += Math.sqrt(dx*dx + dy*dy);
      }
      return dist * gridScale;
  };

  const targetNode = (mode === SimulationMode.DISTANCE_DISPLACEMENT ? NODES_MODE_1 : NODES_MODE_2).find(n => n.id === finishNodeId);
  const targetDistance = targetNode ? getDistanceFromStart(finishNodeId, mode === SimulationMode.DISTANCE_DISPLACEMENT ? NODES_MODE_1 : NODES_MODE_2) : 0;

  // --- HANDLERS ---
  const switchMode = () => {
      setIsRunning(false);
      setResult(null);
      setMode(prev => prev === SimulationMode.DISTANCE_DISPLACEMENT ? SimulationMode.SPEED_VELOCITY : SimulationMode.DISTANCE_DISPLACEMENT);
      setFinishNodeId('E'); // Reset to E (School) as default for both modes
      setTelemetry({ speed: 0, distance: 0, displacement: 0 });
  };

  const handleLaunch = () => {
      if(isRunning) return;
      setIsRunning(true);
      setResult(null);
  };

  const handleReset = () => {
      setIsRunning(false);
      setResult(null);
      setTelemetry({ speed: 0, distance: 0, displacement: 0 });
  };

  const handleResetDefaults = (type: 'CAR_A' | 'CAR_B' | 'GLOBAL' | 'SETTINGS_MODE1') => {
      if (type === 'CAR_A') {
          setCarA(prev => ({ ...prev, ...DEFAULTS.CAR_A }));
      } else if (type === 'CAR_B') {
          setCarB(prev => ({ ...prev, ...DEFAULTS.CAR_B }));
      } else if (type === 'GLOBAL') {
          setFrictionCoeff(DEFAULTS.GLOBAL.friction);
          setTimeScale(DEFAULTS.GLOBAL.timeScale);
          setGridScale(DEFAULTS.GLOBAL.gridScale);
      } else if (type === 'SETTINGS_MODE1') {
          setGridScale(DEFAULTS.GLOBAL.gridScale);
          setCarA(prev => ({ ...prev, targetSpeed: DEFAULTS.CAR_A.targetSpeed }));
      }
  };

  // --- UI HELPERS ---
  const ModalOverlay = ({ title, onReset, children }: { title: string, onReset?: () => void, children?: React.ReactNode }) => (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className={`w-full max-w-sm rounded-2xl shadow-2xl border ${isDarkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-200'} flex flex-col max-h-[80vh]`}>
              <div className="p-4 border-b border-slate-700/50 flex justify-between items-center">
                  <h3 className={`font-black uppercase tracking-wider text-sm ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{title}</h3>
                  <button onClick={() => setActiveModal(null)}><X size={20} className="text-slate-400 hover:text-white" /></button>
              </div>
              <div className="p-4 overflow-y-auto space-y-4">
                  {onReset && (
                      <button 
                        onClick={onReset}
                        className="w-full flex items-center justify-center gap-2 py-2 mb-2 rounded-lg border border-slate-600/50 bg-slate-800/30 text-slate-400 hover:bg-slate-700 hover:text-white text-[10px] font-bold uppercase tracking-widest transition-colors"
                      >
                          <RotateCw size={12} /> Reset to Default
                      </button>
                  )}
                  {children}
              </div>
              <div className="p-4 border-t border-slate-700/50">
                  <button onClick={() => setActiveModal(null)} className="w-full py-3 bg-blue-600 rounded-xl text-white font-black text-xs uppercase shadow-lg hover:bg-blue-500">Confirm Changes</button>
              </div>
          </div>
      </div>
  );

  const ControlButton = ({ label, icon: Icon, onClick, variant = 'slate', heightClass = 'aspect-square' }: any) => {
      const variants: any = {
          amber: "bg-gradient-to-br from-amber-400 to-amber-500 border-amber-700 text-amber-950 hover:from-amber-300 hover:to-amber-400",
          blue: "bg-gradient-to-br from-blue-500 to-blue-600 border-blue-800 text-white hover:from-blue-400 hover:to-blue-500",
          slate: isDarkMode 
            ? "bg-gradient-to-br from-slate-700 to-slate-800 border-slate-950 text-slate-200 hover:from-slate-600 hover:to-slate-700" 
            : "bg-white border-slate-300 text-slate-700 hover:text-slate-900",
          emerald: "bg-gradient-to-br from-emerald-500 to-emerald-600 border-emerald-800 text-white hover:from-emerald-400 hover:to-emerald-500"
      };

      return (
        <button 
            onClick={onClick}
            disabled={isRunning}
            className={`w-full rounded-2xl border-b-4 active:border-b-0 active:translate-y-1 transition-all flex flex-col items-center justify-center gap-1.5 text-center group disabled:opacity-50 disabled:pointer-events-none shadow-lg ${variants[variant] || variants.slate} ${heightClass}`}
        >
            {Icon && <Icon size={22} className="opacity-90 group-hover:scale-110 transition-transform drop-shadow-sm" />}
            <span className="font-black uppercase text-[9px] leading-tight tracking-wide break-words w-full px-1 drop-shadow-sm">{label}</span>
        </button>
      );
  };

  // UPDATED SMOOTH RANGE CONTROL
  const RangeControl = ({ label, val, min, max, step, unit, onChange, color }: any) => {
    const percentage = ((val - min) / (max - min)) * 100;
    return (
      <div className="space-y-1.5 py-1 select-none touch-none">
          <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span>{label}</span>
              <span style={{ color }} className="tabular-nums font-mono bg-slate-800/80 px-1.5 py-0.5 rounded">{val}{unit}</span>
          </div>
          <input 
            type="range" 
            min={min} 
            max={max} 
            step={step} 
            value={val} 
            onChange={(e) => onChange(Number(e.target.value))} 
            className="w-full h-3 bg-slate-700 rounded-full appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-slate-900 focus:ring-indigo-500/50" 
            style={{ 
                backgroundImage: `linear-gradient(to right, ${color} 0%, ${color} ${percentage}%, #334155 ${percentage}%, #334155 100%)` 
            }} 
          />
      </div>
    );
  };

  // --- RENDER ---
  return (
    <div className={`h-screen w-screen overflow-hidden flex flex-col ${isDarkMode ? 'bg-slate-950 text-slate-200' : 'bg-slate-100 text-slate-800'} font-sans select-none`}>
      
      {/* 1. HEADER (LOCKED) */}
      <header className={`h-14 flex-none border-b px-2 md:px-4 flex items-center justify-between z-40 relative ${isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200'} backdrop-blur-md`}>
          
          {/* Logo & Mode Switch (Fixed Width Container) */}
          <div className="flex items-center gap-3 w-40 flex-none">
               <button 
                onClick={switchMode} 
                disabled={isRunning}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-700 bg-gradient-to-b from-slate-800 to-slate-900 hover:from-slate-700 hover:to-slate-800 transition-all shadow-inner group"
              >
                 <Activity size={16} className={`group-hover:rotate-12 transition-transform ${mode === SimulationMode.DISTANCE_DISPLACEMENT ? 'text-amber-400' : 'text-indigo-400'}`} />
                 <div className="text-left leading-none flex-1">
                    <span className="block text-[7px] font-bold uppercase text-slate-500 tracking-wider mb-0.5">Current Mode</span>
                    <span className={`block text-[9px] md:text-[10px] font-black uppercase tracking-widest truncate ${mode === SimulationMode.DISTANCE_DISPLACEMENT ? 'text-amber-100' : 'text-indigo-100'}`}>
                        {mode === SimulationMode.DISTANCE_DISPLACEMENT ? 'DIST & DISP' : 'SPEED & VELOCITY'}
                    </span>
                 </div>
              </button>
          </div>

          {/* HUD Pills (Fixed Grid Layout - 3 Columns) */}
          <div className="flex-1 max-w-2xl px-2 h-full flex items-center">
            <div className="w-full grid grid-cols-3 gap-2">
              
              {/* Slot 1: Target / Velocity */}
              <div className={`flex flex-col justify-center items-center h-10 rounded-lg border shadow-sm ${mode === SimulationMode.DISTANCE_DISPLACEMENT ? 'bg-gradient-to-b from-slate-800 to-slate-900 border-slate-700' : 'bg-gradient-to-b from-indigo-900/40 to-indigo-950/60 border-indigo-500/30'}`}>
                   {mode === SimulationMode.DISTANCE_DISPLACEMENT ? (
                      <>
                        <span className="text-[8px] font-bold text-slate-400 uppercase tracking-wider">Target</span>
                        <div className="flex items-baseline gap-1 px-1 max-w-full">
                           <span className="text-xs font-black text-white truncate">{targetNode?.name}</span>
                           <span className="text-[10px] text-amber-500 font-bold tabular-nums">({targetDistance.toFixed(0)}m)</span>
                        </div>
                      </>
                   ) : (
                      <>
                        <span className="text-[8px] font-bold text-indigo-300 uppercase tracking-wider">Velocity</span>
                        <span className="text-xs font-black text-indigo-100 tabular-nums shadow-indigo-500/50 drop-shadow-[0_0_3px_rgba(99,102,241,0.3)]">
                            {(telemetry.speed * 0.8).toFixed(1)} <span className="text-[9px] font-normal text-indigo-300">m/s E</span>
                        </span>
                      </>
                   )}
              </div>

              {/* Slot 2: Dist / Destination */}
              <div className={`flex flex-col justify-center items-center h-10 rounded-lg border shadow-sm ${mode === SimulationMode.DISTANCE_DISPLACEMENT ? 'bg-gradient-to-b from-slate-800 to-slate-900 border-slate-700' : 'bg-gradient-to-b from-amber-900/20 to-amber-950/40 border-amber-500/30'}`}>
                   {mode === SimulationMode.DISTANCE_DISPLACEMENT ? (
                      <>
                        <span className="text-[8px] font-bold text-amber-500/70 uppercase tracking-wider">Distance</span>
                        <span className="text-xs font-black text-amber-400 tabular-nums">{telemetry.distance.toFixed(0)} <span className="text-[9px] text-amber-600">m</span></span>
                      </>
                   ) : (
                      <>
                        <span className="text-[8px] font-bold text-amber-400/70 uppercase tracking-wider">Finish Line</span>
                        <div className="flex items-baseline gap-1 px-1 max-w-full">
                            <span className="text-xs font-black text-amber-200 truncate">{NODES_MODE_2.find(n=>n.id===finishNodeId)?.name || 'School'}</span>
                            <span className="text-[10px] text-amber-500 font-bold tabular-nums">({targetDistance.toFixed(0)}m)</span>
                        </div>
                      </>
                   )}
              </div>

              {/* Slot 3: Disp / Speed */}
              <div className={`flex flex-col justify-center items-center h-10 rounded-lg border shadow-sm ${mode === SimulationMode.DISTANCE_DISPLACEMENT ? 'bg-gradient-to-b from-slate-800 to-slate-900 border-slate-700' : 'bg-gradient-to-b from-purple-900/40 to-purple-950/60 border-purple-500/30'}`}>
                   {mode === SimulationMode.DISTANCE_DISPLACEMENT ? (
                      <>
                        <span className="text-[8px] font-bold text-red-400/70 uppercase tracking-wider">Displacement</span>
                        <span className="text-xs font-black text-red-400 tabular-nums">{telemetry.displacement.toFixed(0)} <span className="text-[9px] text-red-600">m</span></span>
                      </>
                   ) : (
                      <>
                        <span className="text-[8px] font-bold text-purple-300 uppercase tracking-wider">Speed</span>
                        <span className="text-xs font-black text-purple-200 tabular-nums">{telemetry.speed.toFixed(1)} <span className="text-[9px] text-purple-400">m/s</span></span>
                      </>
                   )}
              </div>

            </div>
          </div>

          {/* LAUNCH BUTTON - TEXT BASED */}
          <div className="w-40 flex-none flex justify-end pr-5 relative">
              <div className="absolute inset-0 flex items-center justify-end pr-5 pointer-events-none">
                 {!isRunning && (
                    <div className="w-20 h-10 rounded-xl bg-emerald-500/30 blur-xl animate-pulse"></div>
                 )}
              </div>
              
              {!isRunning ? (
                <button 
                  onClick={handleLaunch} 
                  className="h-10 px-4 rounded-xl bg-gradient-to-br from-emerald-400 via-emerald-500 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-white flex items-center justify-center shadow-[0_0_20px_rgba(16,185,129,0.5),0_4px_0_rgb(6,95,70)] transition-all active:scale-95 active:shadow-none active:translate-y-1 ring-2 ring-emerald-300/50 z-10"
                >
                    <span className="font-black text-[10px] tracking-widest leading-none">LAUNCH</span>
                </button>
              ) : (
                <button 
                  onClick={handleReset} 
                  className="h-10 px-4 rounded-xl bg-gradient-to-br from-slate-600 via-slate-700 to-slate-800 hover:from-slate-500 hover:to-slate-700 text-white flex items-center justify-center shadow-[0_4px_0_rgb(15,23,42),0_10px_10px_-5px_rgba(0,0,0,0.5)] transition-all active:scale-95 active:shadow-none active:translate-y-1 ring-1 ring-slate-500/50 z-10"
                >
                    <span className="font-black text-[10px] tracking-widest leading-none">RESET</span>
                </button>
              )}
          </div>
      </header>

      {/* 2. MAIN LAYOUT (Sidebar + Canvas) */}
      <div className="flex-1 flex overflow-hidden">
          
          {/* LEFT CONTROL SIDEBAR (Enhanced) */}
          <aside className={`w-24 flex-none p-3 flex flex-col gap-3 overflow-y-auto z-30 shadow-xl ${isDarkMode ? 'bg-slate-900 border-r border-slate-800' : 'bg-white border-r border-slate-200'}`}>
              
              {/* No Logo Here as requested */}
              
              {mode === SimulationMode.DISTANCE_DISPLACEMENT ? (
                  <div className="flex flex-col gap-2">
                    <ControlButton 
                        label="Finish Line" 
                        icon={MapPin} 
                        onClick={() => setActiveModal('DESTINATION')} 
                        variant="emerald" 
                        heightClass="aspect-square" 
                    />
                    <div className="w-full h-px bg-slate-700/50 my-1"></div>
                    <ControlButton 
                        label="Settings" 
                        icon={Settings} 
                        onClick={() => setActiveModal('SETTINGS_MODE1')} 
                        variant="amber" 
                        heightClass="aspect-square" 
                    />
                  </div>
              ) : (
                  <div className="flex flex-col gap-2">
                    <ControlButton 
                        label="Finish Line" 
                        icon={MapPin} 
                        onClick={() => setActiveModal('DESTINATION')} 
                        variant="emerald"
                        heightClass="aspect-square" 
                    />
                    <div className="w-full h-px bg-slate-700/50 my-1"></div>
                    <ControlButton 
                        label="Car A (Orange)" 
                        icon={Settings} 
                        onClick={() => setActiveModal('CAR_A')} 
                        variant="amber" 
                        heightClass="aspect-square" 
                    />
                    <ControlButton 
                        label="Global Physics" 
                        icon={Layers} 
                        onClick={() => setActiveModal('GLOBAL')} 
                        variant="slate" 
                        heightClass="aspect-square" 
                    />
                    <ControlButton 
                        label="Car B (Blue)" 
                        icon={Settings} 
                        onClick={() => setActiveModal('CAR_B')} 
                        variant="blue" 
                        heightClass="aspect-square" 
                    />
                  </div>
              )}
              
          </aside>

          {/* MAIN CANVAS WRAPPER */}
          <main className="flex-1 relative bg-slate-950 overflow-hidden flex items-center justify-center p-4">
             {/* Container for aspect ratio control if needed, but we fill flex space */}
             <div className="w-full h-full relative rounded-2xl overflow-hidden border border-slate-700 shadow-2xl">
                
                {/* HUD GRID SCALE PILL (NEW) */}
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
                    <div className="px-3 py-1 bg-slate-900/80 backdrop-blur border border-slate-700 rounded-full shadow-lg">
                        <span className="text-[10px] font-black uppercase text-slate-300 tracking-widest">
                            1 SQUARE = <span className="text-white">{gridScale}m</span>
                        </span>
                    </div>
                </div>

                <SimulationCanvas 
                    mode={mode}
                    gridScale={gridScale}
                    nodes={mode === SimulationMode.DISTANCE_DISPLACEMENT ? NODES_MODE_1 : NODES_MODE_2}
                    finishNodeId={finishNodeId}
                    isRunning={isRunning}
                    carAConfig={carA}
                    carBConfig={carB}
                    frictionCoeff={frictionCoeff}
                    timeScale={timeScale}
                    isDarkMode={isDarkMode}
                    onFinish={setResult}
                    onUpdateTelemetry={setTelemetry}
                />
             </div>
          </main>
      </div>

      {/* 3. FOOTER - ROLLED BACK TO 40PX MAX (h-[40px]) */}
      <footer className={`h-[40px] flex-none flex items-center justify-center border-t text-[10px] font-bold tracking-widest uppercase ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-600' : 'bg-slate-100 border-slate-200 text-slate-400'}`}>
          FunWeb Physics Simulation v2.1 • Mobile Enhanced
      </footer>

      {/* 4. MODALS */}
      {activeModal === 'DESTINATION' && (
          <ModalOverlay title="Select Destination">
              <div className="grid grid-cols-1 gap-2">
                  {(mode === SimulationMode.DISTANCE_DISPLACEMENT ? NODES_MODE_1 : NODES_MODE_2).filter(n => n.id !== 'A').map(node => {
                      const dist = getDistanceFromStart(node.id, mode === SimulationMode.DISTANCE_DISPLACEMENT ? NODES_MODE_1 : NODES_MODE_2);
                      return (
                        <button 
                            key={node.id}
                            onClick={() => setFinishNodeId(node.id)}
                            className={`p-3 rounded-xl border-2 text-left flex items-center justify-between transition-all ${finishNodeId === node.id ? 'border-amber-500 bg-amber-500/10' : 'border-slate-700 hover:border-slate-500'}`}
                        >
                            <div className="flex-1">
                                <span className="block text-xs font-black uppercase text-white">{node.name}</span>
                                <span className="text-[10px] text-slate-400 font-bold">{dist.toFixed(0)}m FROM START</span>
                            </div>
                            {finishNodeId === node.id && <div className="w-2 h-2 rounded-full bg-amber-500 shadow-[0_0_10px_currentColor]"/>}
                        </button>
                      );
                  })}
              </div>
          </ModalOverlay>
      )}

      {activeModal === 'SETTINGS_MODE1' && (
          <ModalOverlay title="Simulation Settings" onReset={() => handleResetDefaults('SETTINGS_MODE1')}>
              <RangeControl label="Grid Scale" val={gridScale} min={10} max={50} step={1} unit="m" onChange={setGridScale} color="#3b82f6" />
              <RangeControl label="Vehicle Speed" val={carA.targetSpeed} min={10} max={120} step={1} unit="m/s" onChange={(v:number) => setCarA({...carA, targetSpeed: v})} color="#f59e0b" />
          </ModalOverlay>
      )}

      {activeModal === 'CAR_A' && (
          <ModalOverlay title="Car A Configuration" onReset={() => handleResetDefaults('CAR_A')}>
              <RangeControl label="Target Speed" val={carA.targetSpeed} min={10} max={120} step={1} unit="m/s" onChange={(v:number) => setCarA({...carA, targetSpeed: v})} color="#f59e0b" />
              <RangeControl label="Applied Force" val={carA.appliedForce} min={0} max={300} step={1} unit="N" onChange={(v:number) => setCarA({...carA, appliedForce: v})} color="#f59e0b" />
              <RangeControl label="Mass" val={carA.mass} min={60} max={200} step={1} unit="kg" onChange={(v:number) => setCarA({...carA, mass: v})} color="#a855f7" />
          </ModalOverlay>
      )}

      {activeModal === 'CAR_B' && (
          <ModalOverlay title="Car B Configuration" onReset={() => handleResetDefaults('CAR_B')}>
              <RangeControl label="Target Speed" val={carB.targetSpeed} min={10} max={120} step={1} unit="m/s" onChange={(v:number) => setCarB({...carB, targetSpeed: v})} color="#3b82f6" />
              <RangeControl label="Applied Force" val={carB.appliedForce} min={0} max={300} step={1} unit="N" onChange={(v:number) => setCarB({...carB, appliedForce: v})} color="#3b82f6" />
              <RangeControl label="Mass" val={carB.mass} min={60} max={200} step={1} unit="kg" onChange={(v:number) => setCarB({...carB, mass: v})} color="#a855f7" />
          </ModalOverlay>
      )}

      {activeModal === 'GLOBAL' && (
          <ModalOverlay title="Global Physics" onReset={() => handleResetDefaults('GLOBAL')}>
              <RangeControl label="Friction Coeff (µ)" val={frictionCoeff} min={0.1} max={3} step={0.1} unit="µ" onChange={setFrictionCoeff} color="#ef4444" />
              <RangeControl label="Time Scale" val={timeScale} min={1} max={3} step={0.1} unit="x" onChange={setTimeScale} color="#22c55e" />
              <RangeControl label="Grid Scale" val={gridScale} min={10} max={50} step={1} unit="m" onChange={setGridScale} color="#3b82f6" />
          </ModalOverlay>
      )}

      <ResultsModal result={result} onClose={handleReset} isDarkMode={isDarkMode} />

    </div>
  );
};

export default App;