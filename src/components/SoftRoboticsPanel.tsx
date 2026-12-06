import { useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, Download, RotateCcw, Zap } from 'lucide-react';
import {
  createDefaultSoftArmParams,
  simulateSoftRobotics,
  softArmToCsv,
  type SoftArmParams,
} from '../models/softRobotics';
import { ScientificPlot } from './ScientificPlot';
import { downloadTextFile, setupHiDpiCanvas, useElementWidth } from '../utils/ioUtils';

export function SoftRoboticsPanel() {
  const [params, setParams] = useState<SoftArmParams>(() => createDefaultSoftArmParams());
  const result = useMemo(() => simulateSoftRobotics(params), [params]);

  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const width = useElementWidth(boxRef, 680);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const h = 290;
    const ctx = setupHiDpiCanvas(canvas, width, h);
    if (!ctx) return;

    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, 0, width, h);

    const originX = 64;
    const originY = h / 2;
    const scale = Math.min(width - 110, 480);

    const toX = (x: number) => originX + x * scale;
    const toY = (y: number) => originY + y * (h * 0.72);

    // Draw centralized baseline arm (dashed rose)
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(originX, originY);
    for (const j of result.centralJoints) {
      ctx.lineTo(toX(j.x), toY(j.y));
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw octopus-inspired distributed arm
    let prevX = originX;
    let prevY = originY;
    for (const j of result.joints) {
      const jx = toX(j.x);
      const jy = toY(j.y);

      ctx.strokeStyle = j.isDamaged ? '#fb7185' : j.localReflexActive ? '#fbbf24' : '#34d399';
      ctx.lineWidth = j.isDamaged ? 5 : 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prevX, prevY);
      ctx.lineTo(jx, jy);
      ctx.stroke();

      // Peripheral ganglion node
      ctx.fillStyle = j.isDamaged ? '#fb7185' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(jx, jy, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(`G${j.index + 1}`, jx - 6, jy - 10);

      prevX = jx;
      prevY = jy;
    }

    // Target waypoint
    const tx = toX(params.targetX);
    const ty = toY(params.targetY);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#bae6fd';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText('TARGET', tx + 15, ty + 4);
  }, [width, params, result]);

  const toggleSegmentDamage = (idx: number) => {
    setParams((p) => {
      const exists = p.damagedSegments.includes(idx);
      return {
        ...p,
        damagedSegments: exists
          ? p.damagedSegments.filter((i) => i !== idx)
          : [...p.damagedSegments, idx],
      };
    });
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const originX = 64;
    const scale = Math.min(width - 110, 480);
    const normX = ((e.clientX - rect.left) * (width / rect.width) - originX) / scale;
    const normY = ((e.clientY - rect.top) / rect.height - 0.5) / 0.72;
    setParams((p) => ({
      ...p,
      targetX: Math.min(0.9, Math.max(0.35, normX)),
      targetY: Math.min(0.55, Math.max(-0.55, normY)),
    }));
  };

  return (
    <div className="module-grid">
      <aside className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <Cpu size={17} />
              Peripheral Ganglion Controls
            </h2>
            <p className="panel-subtitle">Octopus skin/arm distributed neural reflexes</p>
          </div>
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Soft Continuum Segments</span>
            <span className="control-value">{params.segmentCount} ganglia</span>
          </div>
          <input
            type="range"
            min={6}
            max={12}
            step={1}
            value={params.segmentCount}
            onChange={(e) => setParams((p) => ({ ...p, segmentCount: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Local Ganglion Coupling Gain</span>
            <span className="control-value">{params.localCouplingGain.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1.2}
            step={0.05}
            value={params.localCouplingGain}
            onChange={(e) => setParams((p) => ({ ...p, localCouplingGain: Number(e.target.value) }))}
          />
        </div>

        <div className="toggle-row">
          <span>Sever Central Brain Bus</span>
          <input
            type="checkbox"
            checked={params.centralBusSevered}
            onChange={(e) => setParams((p) => ({ ...p, centralBusSevered: e.target.checked }))}
          />
        </div>

        <div className="control-group" style={{ marginTop: '0.75rem' }}>
          <label className="control-label">Inject Segment Punctures / Damage</label>
          <div className="btn-row">
            {Array.from({ length: params.segmentCount }).map((_, idx) => {
              const dmg = params.damagedSegments.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  className={`btn btn-sm ${dmg ? 'btn-rose' : ''}`}
                  onClick={() => toggleSegmentDamage(idx)}
                >
                  G{idx + 1} {dmg ? '✕' : 'OK'}
                </button>
              );
            })}
          </div>
        </div>

        <div className="btn-row" style={{ marginTop: '1rem' }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => downloadTextFile('octopus_soft_robotics.csv', softArmToCsv(result))}
          >
            <Download size={14} />
            Export CSV
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setParams(createDefaultSoftArmParams())}
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </aside>

      <section className="canvas-stack">
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Octopus Tip Error</div>
            <div className="kpi-value">{(result.tipErrorDistributed * 100).toFixed(1)} cm</div>
            <div className="kpi-sub">Local reflex compensation</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Centralized Error</div>
            <div className="kpi-value">{(result.tipErrorCentralized * 100).toFixed(1)} cm</div>
            <div className="kpi-sub">Stalled on bus fault</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Fault Tolerance</div>
            <div className="kpi-value">{result.faultTolerancePct.toFixed(1)}%</div>
            <div className="kpi-sub">{params.damagedSegments.length} damaged ganglia</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Adaptation Speed</div>
            <div className="kpi-value">{result.adaptationTimeSteps} steps</div>
            <div className="kpi-sub">Zero central reroute</div>
          </div>
        </div>

        <div className="canvas-box">
          <div className="panel-header" style={{ marginBottom: '0.55rem' }}>
            <div>
              <h3 className="panel-title">
                <Zap size={16} />
                Soft Continuum Arm Kinematics (Click Canvas to Move Target Waypoint)
              </h3>
              <p className="panel-subtitle">
                Amber segments show peripheral reflex boost compensating for red damaged ganglia; dashed = centralized failure
              </p>
            </div>
            <span className={`badge ${params.centralBusSevered ? 'badge-warn' : 'badge-ok'}`}>
              {params.centralBusSevered ? 'CENTRAL BUS SEVERED' : 'CENTRAL LINK ONLINE'}
            </span>
          </div>
          <div className="canvas-wrapper" ref={boxRef}>
            <canvas
              ref={canvasRef}
              style={{ height: '290px', cursor: 'crosshair' }}
              onClick={handleCanvasClick}
            />
          </div>
        </div>

        <ScientificPlot
          title="Waypoint Convergence Under Structural Damage"
          subtitle="End-effector tracking error: Octopus-inspired local ganglia vs. centralized controller"
          xLabel="Control Iteration"
          yLabel="Tip Distance Error (m)"
          exportFilename="soft_arm_convergence.png"
          series={[
            {
              label: 'Octopus Distributed Reflexes',
              x: result.stepIndices,
              y: result.distributedErrorCurve,
              color: '#34d399',
              lineWidth: 2.2,
            },
            {
              label: 'Centralized Controller',
              x: result.stepIndices,
              y: result.centralizedErrorCurve,
              color: '#fb7185',
              dashed: true,
            },
          ]}
        />
      </section>
    </div>
  );
}
