import React, { useRef, useEffect, useCallback } from 'react';
import { GRID_COLS, GRID_ROWS, BUILDING_IMAGES, COLORS } from '../constants';
import { SimulationResult, SimulationMode, VehicleConfig, NodePoint, VehicleType, SegmentData } from '../types';

interface SimulationCanvasProps {
  mode: SimulationMode;
  gridScale: number; // meters per square
  nodes: NodePoint[];
  finishNodeId: string;
  isRunning: boolean;
  carAConfig: VehicleConfig;
  carBConfig: VehicleConfig; // Only used in Mode 2
  frictionCoeff: number;
  timeScale: number;
  isDarkMode: boolean;
  onFinish: (result: SimulationResult) => void;
  onUpdateTelemetry: (data: any) => void;
}

const SimulationCanvas: React.FC<SimulationCanvasProps> = ({
  mode,
  gridScale,
  nodes,
  finishNodeId,
  isRunning,
  carAConfig,
  carBConfig,
  frictionCoeff,
  timeScale,
  isDarkMode,
  onFinish,
  onUpdateTelemetry
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const isFinishedRef = useRef(false);

  // Mutable Physics State
  const carAState = useRef({ ...carAConfig, x: 0, y: 0, angle: 0 });
  const carBState = useRef({ ...carBConfig, x: 0, y: 0, angle: 0 });
  
  // Split Timing Refs
  const splitsA = useRef<Map<string, number>>(new Map());
  const splitsB = useRef<Map<string, number>>(new Map());

  const imagesRef = useRef<Record<string, HTMLImageElement>>({});

  // 1. ASSET LOADING
  useEffect(() => {
    Object.entries(BUILDING_IMAGES).forEach(([key, src]) => {
      if (!src) return;
      const img = new Image();
      img.src = src;
      img.onload = () => { imagesRef.current[key] = img; };
    });
  }, []);

  // 2. PATHFINDING HELPERS
  const getWaypoints = useCallback(() => {
    const waypoints: {x: number, y: number, cumDist: number, nodeId: string}[] = [];
    let totalDist = 0;

    if (nodes.length > 0) {
        waypoints.push({ x: nodes[0].x, y: nodes[0].y, cumDist: 0, nodeId: nodes[0].id });
    }

    for (let i = 0; i < nodes.length - 1; i++) {
        const curr = nodes[i];
        const next = nodes[i+1];
        const dx = next.x - curr.x;
        const dy = next.y - curr.y;
        const segDist = Math.sqrt(dx*dx + dy*dy);
        totalDist += segDist;
        waypoints.push({ x: next.x, y: next.y, cumDist: totalDist, nodeId: next.id });
    }
    return waypoints;
  }, [nodes]);

  // Helper to map a scalar distance to a coordinate on the path
  const getPosFromDistance = useCallback((dist: number, waypoints: {x:number, y:number, cumDist:number}[]) => {
     if (waypoints.length < 2) return { x: 0, y: 0, angle: 0, finished: false };
     
     const maxDist = waypoints[waypoints.length-1].cumDist;
     if (dist >= maxDist) {
         const last = waypoints[waypoints.length-1];
         return { x: last.x, y: last.y, angle: 0, finished: true }; 
     }

     for (let i = 0; i < waypoints.length - 1; i++) {
         if (dist >= waypoints[i].cumDist && dist < waypoints[i+1].cumDist) {
             const start = waypoints[i];
             const end = waypoints[i+1];
             const segmentLen = end.cumDist - start.cumDist;
             const distOnSeg = dist - start.cumDist;
             const t = distOnSeg / segmentLen;
             
             const x = start.x + (end.x - start.x) * t;
             const y = start.y + (end.y - start.y) * t;
             const angle = Math.atan2(end.y - start.y, end.x - start.x);
             
             return { x, y, angle, finished: false };
         }
     }
     return { x: waypoints[0].x, y: waypoints[0].y, angle: 0, finished: false };
  }, []);

  // GENERATE BREAKDOWN REPORT
  const generateBreakdown = (splits: Map<string, number>, waypoints: any[]) => {
      const breakdown: SegmentData[] = [];
      if (splits.size === 0) return breakdown;
      
      let prevTime = 0;
      let prevNode = nodes[0];
      let prevDist = 0;

      for (let i = 1; i < nodes.length; i++) {
          const node = nodes[i];
          const time = splits.get(node.id);
          const wp = waypoints.find((w: any) => w.nodeId === node.id);
          const currentDist = wp ? wp.cumDist * gridScale : 0;
          
          if (time !== undefined) {
              const segDist = currentDist - prevDist;
              const segTime = time - prevTime;
              const velocity = segTime > 0 ? segDist / segTime : 0;

              breakdown.push({
                  from: prevNode.label,
                  to: node.label,
                  distance: segDist,
                  time: segTime,
                  velocity: velocity
              });

              prevTime = time;
              prevNode = node;
              prevDist = currentDist;
          }
          if (node.id === finishNodeId) break;
      }
      return breakdown;
  };

  // RESET
  useEffect(() => {
    if (!isRunning) {
      isFinishedRef.current = false;
      startTimeRef.current = 0;
      splitsA.current.clear();
      splitsB.current.clear();
      
      const startNode = nodes[0];
      carAState.current = { ...carAConfig, x: startNode.x, y: startNode.y, angle: 0, currentSpeed: 0, distanceTraveled: 0, finished: false };
      
      if (mode === SimulationMode.SPEED_VELOCITY) {
          carBState.current = { ...carBConfig, x: startNode.x, y: startNode.y, angle: 0, currentSpeed: 0, distanceTraveled: 0, finished: false };
      }
    }
  }, [isRunning, mode, nodes, carAConfig, carBConfig]);

  // DRAWING HELPERS
  const drawCar = (ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, color: string, cellSize: number, type: VehicleType, currentSpeed: number, offsetY: number = 0) => {
    ctx.save();
    
    // Engine vibration SCALED BY SPEED
    let vibX = 0;
    let vibY = 0;
    if (isRunning) {
        // More vibration at higher speeds
        const vibIntensity = Math.min(Math.max(currentSpeed / 20, 0.2), 2.5);
        vibX = (Math.random() - 0.5) * vibIntensity;
        vibY = (Math.random() - 0.5) * vibIntensity;
    }

    const perpAngle = angle + Math.PI / 2;
    const finalX = x + Math.cos(perpAngle) * offsetY + vibX;
    const finalY = y + Math.sin(perpAngle) * offsetY + vibY;

    ctx.translate(finalX, finalY);
    ctx.rotate(angle);
    
    // UNIFORM REALISTIC CAR DESIGN
    const w = cellSize * 1.7; // Slightly longer for sportiness
    const h = cellSize * 0.85; // Sleeker
    const r = 8; // rounded corners

    // 1. Shadow
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 15;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = 'rgba(0,0,0,0)'; 
    ctx.beginPath();
    ctx.roundRect(-w/2, -h/2, w, h, r);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // 2. Wheels (Detailed)
    ctx.fillStyle = '#111827';
    const wheelW = w * 0.22;
    const wheelH = h * 0.3;
    const insetX = w * 0.32;
    const insetY = h * 0.4;
    
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([mx, my]) => {
         ctx.beginPath();
         ctx.roundRect(mx * insetX - wheelW/2, my * insetY - (my > 0 ? wheelH : 0), wheelW, wheelH, 3);
         ctx.fill();
    });

    // 3. Chassis Body (Metallic Gradient)
    const grad = ctx.createLinearGradient(-w/2, 0, w/2, 0);
    grad.addColorStop(0, shadeColor(color, -40)); // Dark rear
    grad.addColorStop(0.4, color);
    grad.addColorStop(0.8, shadeColor(color, 20)); // Highlight front hood
    grad.addColorStop(1, shadeColor(color, -20)); // Front bumper
    
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-w/2, -h/2, w, h, r);
    ctx.fill();

    // Side contours
    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-w*0.4, -h*0.4);
    ctx.quadraticCurveTo(0, -h*0.3, w*0.3, -h*0.35);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-w*0.4, h*0.4);
    ctx.quadraticCurveTo(0, h*0.3, w*0.3, h*0.35);
    ctx.stroke();

    // 4. Cabin / Glass
    const glassGrad = ctx.createLinearGradient(-w*0.1, 0, w*0.2, 0);
    glassGrad.addColorStop(0, '#0f172a');
    glassGrad.addColorStop(0.5, '#334155');
    glassGrad.addColorStop(1, '#1e293b');

    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    // Windshield shape
    ctx.moveTo(-w*0.25, -h*0.4);
    ctx.lineTo(w*0.15, -h*0.35);
    ctx.quadraticCurveTo(w*0.25, 0, w*0.15, h*0.35);
    ctx.lineTo(-w*0.25, h*0.4);
    ctx.quadraticCurveTo(-w*0.3, 0, -w*0.25, -h*0.4);
    ctx.fill();
    
    // Glass Reflection
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.beginPath();
    ctx.moveTo(-w*0.2, -h*0.3);
    ctx.lineTo(w*0.1, -h*0.25);
    ctx.lineTo(-w*0.2, h*0.3);
    ctx.fill();

    // 5. Lights
    // Headlights (Xenon style)
    ctx.shadowColor = '#60a5fa';
    ctx.shadowBlur = 8;
    ctx.fillStyle = '#bfdbfe';
    ctx.beginPath();
    ctx.ellipse(w/2 - 2, -h*0.3, 2, 4, 0, 0, Math.PI*2);
    ctx.ellipse(w/2 - 2, h*0.3, 2, 4, 0, 0, Math.PI*2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Taillights (LED strip)
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = isRunning ? 12 : 4;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.rect(-w/2 + 1, -h*0.35, 2, h*0.7);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.restore();
  };

  // Helper to darken colors for gradients
  const shadeColor = (col: string, amt: number) => {
    // Simple hex darken
    let usePound = false;
    if (col[0] === "#") {
        col = col.slice(1);
        usePound = true;
    }
    const num = parseInt(col, 16);
    let r = (num >> 16) + amt;
    if (r > 255) r = 255; else if (r < 0) r = 0;
    let b = ((num >> 8) & 0x00FF) + amt;
    if (b > 255) b = 255; else if (b < 0) b = 0;
    let g = (num & 0x0000FF) + amt;
    if (g > 255) g = 255; else if (g < 0) g = 0;
    return (usePound ? "#" : "") + (g | (b << 8) | (r << 16)).toString(16);
  }

  const drawBuilding = (ctx: CanvasRenderingContext2D, n: NodePoint, cellSize: number, mapX: (v:number)=>number, mapY: (v:number)=>number) => {
     let visualGridY = 0;
     if (['A', 'B'].includes(n.id)) {
         visualGridY = 0.8; 
     } else {
         visualGridY = 13.2; 
     }
     
     let bx = mapX(n.x);
     // Apply manual offsets for better spacing
     if (['A', 'E'].includes(n.id)) {
         bx -= 30; // Move Left
     } else if (['B', 'C'].includes(n.id)) {
         bx += 30; // Move Right
     }

     const by = mapY(visualGridY);
     const roadX = mapX(n.x);
     const roadY = mapY(n.y);

     // 1. Draw Connection Line (Dotted)
     ctx.beginPath();
     ctx.moveTo(bx, by);
     ctx.lineTo(roadX, roadY);
     ctx.strokeStyle = isDarkMode ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.3)';
     ctx.lineWidth = 2;
     ctx.setLineDash([5, 5]);
     ctx.stroke();
     ctx.setLineDash([]);

     // 2. Draw WHITE CROSSING LINE indicator on road
     ctx.save();
     ctx.translate(roadX, roadY);
     // Checkpoint marker
     ctx.fillStyle = 'rgba(255,255,255,0.7)';
     ctx.fillRect(-cellSize*0.6, -2, cellSize*1.2, 4); // Horizontal marker
     ctx.fillRect(-2, -cellSize*0.6, 4, cellSize*1.2); // Vertical marker
     ctx.restore();

     // 3. Draw Connection Dot on Road (Blue) - MOVED AFTER WHITE LINE FOR VISIBILITY
     ctx.beginPath();
     ctx.arc(roadX, roadY, 5, 0, Math.PI * 2); // Increased radius to 5 for visibility
     ctx.fillStyle = COLORS.highlight;
     ctx.fill();

     // 4. Draw Building Box (Uniform Size)
     const boxSize = cellSize * 2.2;
     ctx.shadowColor = 'rgba(0,0,0,0.2)';
     ctx.shadowBlur = 10;
     ctx.shadowOffsetY = 5;
     
     ctx.fillStyle = '#ffffff'; 
     ctx.beginPath();
     ctx.roundRect(bx - boxSize/2, by - boxSize/2, boxSize, boxSize, 12);
     ctx.fill();
     ctx.shadowBlur = 0;

     // 5. Draw Image Icon
     const img = imagesRef.current[n.type];
     if (img) {
         const iconSize = boxSize * 0.7;
         ctx.drawImage(img, bx - iconSize/2, by - iconSize/2, iconSize, iconSize);
     }

     // 6. Draw Label Badge (NOW POSITIONED NEAR ROAD)
     // Move to halfway between building and road, or closer to road?
     // User said "ON THE SIDE ON THE ROAD".
     // Let's place it slightly offset from the Road Dot.
     const badgeSize = cellSize * 0.9;
     // Offset logic to avoid blocking the car path. Car is on road.
     // If building is above, badge is above road.
     // Building A, B are above (y=0.8). Road is y=3.
     // Building E, C, D are below (y=13.2). Road is y=11.
     
     let badgeX = roadX;
     let badgeY = roadY;
     
     if (['A', 'B'].includes(n.id)) {
         badgeY = roadY - cellSize * 1.2; // Above road
     } else {
         badgeY = roadY + cellSize * 1.2; // Below road
     }

     ctx.shadowColor = 'rgba(0,0,0,0.3)';
     ctx.shadowBlur = 4;
     ctx.fillStyle = '#f87171'; // Reddish/Coral
     ctx.beginPath();
     ctx.arc(badgeX, badgeY, badgeSize/2, 0, Math.PI*2);
     ctx.fill();
     ctx.shadowBlur = 0;

     ctx.fillStyle = '#fff';
     ctx.font = 'bold 14px Inter';
     ctx.textAlign = 'center';
     ctx.textBaseline = 'middle';
     ctx.fillText(n.label, badgeX, badgeY + 1);
     
     // 7. Name Label (Next to building box)
     ctx.font = 'bold 11px Inter';
     ctx.fillStyle = isDarkMode ? '#cbd5e1' : '#475569';
     ctx.textAlign = 'right';
     ctx.textBaseline = 'middle';
     ctx.fillText(n.name, bx - boxSize/2 - 5, by);
  };

  // MAIN LOOP
  const draw = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    // 1. SETUP COORDINATE SYSTEM
    const scaleX = width / (GRID_COLS + 2);
    const scaleY = height / (GRID_ROWS + 2);
    const cellSize = Math.min(scaleX, scaleY); 
    
    const offsetX = (width - cellSize * GRID_COLS) / 2;
    const offsetY = (height - cellSize * GRID_ROWS) / 2;

    const mapX = (gx: number) => offsetX + gx * cellSize;
    const mapY = (gy: number) => offsetY + gy * cellSize;

    // Background
    ctx.fillStyle = '#0f172a'; 
    ctx.fillRect(0, 0, width, height);

    // 2. GRID
    ctx.strokeStyle = '#1e293b'; 
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= GRID_COLS; x++) {
        ctx.moveTo(mapX(x), mapY(0));
        ctx.lineTo(mapX(x), mapY(GRID_ROWS));
    }
    for (let y = 0; y <= GRID_ROWS; y++) {
        ctx.moveTo(mapX(0), mapY(y));
        ctx.lineTo(mapX(GRID_COLS), mapY(y));
    }
    ctx.stroke();

    // 3. ROADS (Polyline)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    // Road Outline
    ctx.beginPath();
    if (nodes.length > 0) ctx.moveTo(mapX(nodes[0].x), mapY(nodes[0].y));
    for(let i=1; i<nodes.length; i++) {
         ctx.lineTo(mapX(nodes[i].x), mapY(nodes[i].y));
    }
    ctx.strokeStyle = '#334155'; 
    ctx.lineWidth = cellSize * 1.4; 
    ctx.stroke();
    
    // Main Road Surface
    ctx.beginPath();
    if (nodes.length > 0) ctx.moveTo(mapX(nodes[0].x), mapY(nodes[0].y));
    for(let i=1; i<nodes.length; i++) {
         ctx.lineTo(mapX(nodes[i].x), mapY(nodes[i].y));
    }
    ctx.strokeStyle = '#475569'; 
    ctx.lineWidth = cellSize * 1.2; 
    ctx.stroke();

    // Yellow Center Lines
    ctx.beginPath();
    if (nodes.length > 0) ctx.moveTo(mapX(nodes[0].x), mapY(nodes[0].y));
    for(let i=1; i<nodes.length; i++) {
         ctx.lineTo(mapX(nodes[i].x), mapY(nodes[i].y));
    }
    ctx.strokeStyle = '#fbbf24'; 
    ctx.lineWidth = 2;
    ctx.setLineDash([15, 15]);
    ctx.stroke();
    ctx.setLineDash([]);


    // 4. DISPLACEMENT LINE (Mode 1 only) - THE RED LINE
    // UPDATED: NOW CONNECTS TO THE BLUE DOTS (Road Coordinates)
    if (mode === SimulationMode.DISTANCE_DISPLACEMENT) {
        const startNode = nodes[0];
        const targetNode = nodes.find(n => n.id === finishNodeId);
        if (targetNode) {
            // Use Road/Grid Coordinates directly, no offsets
            const startX = mapX(startNode.x);
            const startY = mapY(startNode.y);
            const targetX = mapX(targetNode.x);
            const targetY = mapY(targetNode.y);

            ctx.strokeStyle = COLORS.displacement;
            ctx.lineWidth = 3; 
            ctx.setLineDash([8, 8]);
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(targetX, targetY);
            ctx.stroke();
            ctx.setLineDash([]);
            
            // Draw Arrowhead at Target
            const angle = Math.atan2(targetY - startY, targetX - startX);
            const headLen = 10;
            
            ctx.fillStyle = COLORS.displacement;
            ctx.beginPath();
            ctx.moveTo(targetX, targetY);
            ctx.lineTo(targetX - headLen * Math.cos(angle - Math.PI / 6), targetY - headLen * Math.sin(angle - Math.PI / 6));
            ctx.lineTo(targetX - headLen * Math.cos(angle + Math.PI / 6), targetY - headLen * Math.sin(angle + Math.PI / 6));
            ctx.fill();
        }
    }

    // 5. BUILDINGS (With new logic)
    nodes.forEach(n => drawBuilding(ctx, n, cellSize, mapX, mapY));

    // 6. VEHICLES
    if (mode === SimulationMode.DISTANCE_DISPLACEMENT) {
        drawCar(ctx, mapX(carAState.current.x), mapY(carAState.current.y), carAState.current.angle, carAState.current.color, cellSize, VehicleType.CAR, carAState.current.currentSpeed);
    } else {
        // Increased offset to 0.6 to prevent overlap
        const offset = cellSize * 0.6; 
        drawCar(ctx, mapX(carAState.current.x), mapY(carAState.current.y), carAState.current.angle, carAState.current.color, cellSize, VehicleType.CAR, carAState.current.currentSpeed, -offset);
        drawCar(ctx, mapX(carBState.current.x), mapY(carBState.current.y), carBState.current.angle, carBState.current.color, cellSize, VehicleType.RACE_CAR, carBState.current.currentSpeed, offset);
    }

  }, [mode, gridScale, nodes, finishNodeId, isDarkMode, isRunning]);


  // UPDATE PHYSICS
  const update = useCallback((dt: number) => {
    if (isFinishedRef.current) return;

    const scaledDt = dt * timeScale; 
    const waypoints = getWaypoints();

    // -- SPLIT CHECKER HELPER --
    const checkSplits = (carDist: number, splitsRef: React.MutableRefObject<Map<string, number>>) => {
        waypoints.forEach((wp, idx) => {
            if (idx === 0) return; // Start
            // Convert cumDist to grid units relative to distanceTraveled
            const waypointDist = wp.cumDist; 
            if (carDist >= waypointDist && !splitsRef.current.has(wp.nodeId)) {
                splitsRef.current.set(wp.nodeId, (performance.now() - startTimeRef.current) / 1000);
            }
        });
    };

    if (mode === SimulationMode.DISTANCE_DISPLACEMENT) {
        const car = carAState.current;
        const targetNode = nodes.find(n => n.id === finishNodeId);
        if (!targetNode) return;

        const targetIdx = nodes.findIndex(n => n.id === finishNodeId);
        const activeWaypoints = waypoints.slice(0, targetIdx + 1);
        const maxDist = activeWaypoints[activeWaypoints.length-1].cumDist; 

        // ACCELERATION LOGIC FOR MODE 1
        // Reach targetSpeed in 1.0 second for SNAPPIER RESPONSE
        // If speed is very high, it zooms.
        const acceleration = car.targetSpeed / 1.0; // m/s^2 (Reach speed in 1s)
        let newSpeed = car.currentSpeed + acceleration * scaledDt;
        if (newSpeed > car.targetSpeed) newSpeed = car.targetSpeed;
        car.currentSpeed = newSpeed;

        const moveDist = car.currentSpeed * scaledDt / gridScale; 
        let newDist = car.distanceTraveled + moveDist;
        
        // Track Splits for Car A
        checkSplits(newDist, splitsA);

        if (newDist >= maxDist) {
            newDist = maxDist;
            if (!isFinishedRef.current) {
                isFinishedRef.current = true;
                const dX = (targetNode.x - nodes[0].x) * gridScale;
                const dY = (targetNode.y - nodes[0].y) * gridScale;
                const disp = Math.sqrt(dX*dX + dY*dY);
                
                // Ensure finish time is recorded for the final node
                splitsA.current.set(targetNode.id, (performance.now() - startTimeRef.current)/1000);

                onFinish({
                    mode,
                    timeTaken: (performance.now() - startTimeRef.current)/1000,
                    distanceTraveled: newDist * gridScale,
                    displacement: disp,
                    finalDestination: targetNode.name,
                    averageSpeed: car.targetSpeed, // It mostly travels at target speed
                    averageVelocity: disp / ((performance.now() - startTimeRef.current)/1000),
                    pathBreakdown: generateBreakdown(splitsA.current, waypoints)
                });
            }
        }

        car.distanceTraveled = newDist;
        
        const pos = getPosFromDistance(newDist, activeWaypoints);
        car.x = pos.x;
        car.y = pos.y;
        car.angle = pos.angle;

        const start = nodes[0];
        const totalDisp = Math.sqrt(Math.pow((car.x - start.x)*gridScale, 2) + Math.pow((car.y - start.y)*gridScale, 2));
        onUpdateTelemetry({
            speed: car.currentSpeed,
            displacement: totalDisp,
            distance: car.distanceTraveled * gridScale
        });

    } else {
        // MODE 2
        const processCar = (car: any, config: VehicleConfig, splitsRef: React.MutableRefObject<Map<string, number>>) => {
            if (car.finished) return;
            
            const fFric = frictionCoeff * config.mass * 9.81;
            const fNet = config.appliedForce - fFric;
            
            // PHYSICS TWEAK: Multiply Force for simulation visual feel
            // Real physics is slow for this small screen. 
            // We want 300N to feel POWERFUL.
            // Effective Force Multiplier = 5
            const effectiveForce = fNet * 5.0; 
            
            const accel = effectiveForce / config.mass;
            
            let newSpeed = car.currentSpeed + accel * scaledDt;
            if (newSpeed < 0) newSpeed = 0;
            // Target Speed acts as a HARD CAP in this mode
            if (newSpeed > config.targetSpeed) newSpeed = config.targetSpeed;
            
            car.currentSpeed = newSpeed;
            
            const moveDist = car.currentSpeed * scaledDt / gridScale; 
            car.distanceTraveled += moveDist; 
            
            // Check splits
            checkSplits(car.distanceTraveled, splitsRef);

            const pos = getPosFromDistance(car.distanceTraveled, waypoints);
            car.x = pos.x;
            car.y = pos.y;
            car.angle = pos.angle;
            
            if (pos.finished) {
                car.finished = true;
                const finalTime = (performance.now() - startTimeRef.current) / 1000;
                car.finishTime = finalTime;
                // Mark final split
                splitsRef.current.set(nodes[nodes.length-1].id, finalTime);
            }
        };

        processCar(carAState.current, carAConfig, splitsA);
        processCar(carBState.current, carBConfig, splitsB);

        onUpdateTelemetry({
            speed: carAState.current.currentSpeed,
            displacement: carAState.current.distanceTraveled * gridScale, 
            distance: carAState.current.distanceTraveled * gridScale
        });

        if (carAState.current.finished && carBState.current.finished) {
             if (!isFinishedRef.current) {
                isFinishedRef.current = true;
                 onFinish({
                    mode,
                    timeTaken: Math.max(carAState.current.finishTime, carBState.current.finishTime),
                    distanceTraveled: carAState.current.distanceTraveled * gridScale, 
                    displacement: 0, 
                    finalDestination: "Finish Line",
                    averageSpeed: 0, 
                    averageVelocity: 0,
                    pathBreakdown: [], // Unused in mode 2 display mainly, but could be
                    carA: { 
                        speed: carAState.current.currentSpeed, 
                        time: carAState.current.finishTime, 
                        finished: true,
                        breakdown: generateBreakdown(splitsA.current, waypoints) 
                    },
                    carB: { 
                        speed: carBState.current.currentSpeed, 
                        time: carBState.current.finishTime, 
                        finished: true,
                        breakdown: generateBreakdown(splitsB.current, waypoints) 
                    },
                    winner: carAState.current.finishTime < carBState.current.finishTime ? "Car A" : "Car B"
                });
            }
        }
    }
  }, [mode, gridScale, timeScale, frictionCoeff, carAConfig, carBConfig, getWaypoints, getPosFromDistance, nodes, finishNodeId, onFinish, onUpdateTelemetry]);

  // ANIMATION LOOP
  useEffect(() => {
    const loop = (time: number) => {
        if (isRunning) {
            if (!startTimeRef.current) startTimeRef.current = time;
            const dt = (time - lastTimeRef.current) / 1000;
            lastTimeRef.current = time;
            update(Math.min(dt, 0.1));
        } else {
             startTimeRef.current = 0;
             lastTimeRef.current = time;
        }

        const canvas = canvasRef.current;
        if (canvas) {
            const dw = canvas.clientWidth;
            const dh = canvas.clientHeight;
            const dpr = window.devicePixelRatio || 1;
            if (canvas.width !== dw * dpr || canvas.height !== dh * dpr) {
                canvas.width = dw * dpr;
                canvas.height = dh * dpr;
                const ctx = canvas.getContext('2d');
                ctx?.scale(dpr, dpr);
            }
            const ctx = canvas.getContext('2d');
            if (ctx) draw(ctx, dw, dh);
        }
        animationFrameRef.current = requestAnimationFrame(loop);
    };
    animationFrameRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animationFrameRef.current);
  }, [draw, isRunning, update]);

  return <canvas ref={canvasRef} className="w-full h-full block touch-none" />;
};

export default SimulationCanvas;