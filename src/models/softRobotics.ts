export type ControlArchitecture = 'octopus_distributed' | 'centralized_bus';

export interface SoftArmParams {
  architecture: ControlArchitecture;
  segmentCount: number; // 6..12
  targetX: number; // 0.35..0.9
  targetY: number; // -0.55..0.55
  damagedSegments: number[]; // indices of damaged actuators
  centralBusSevered: boolean;
  localCouplingGain: number; // 0.1..1.2
}

export interface ArmJoint {
  index: number;
  x: number;
  y: number;
  angleRad: number;
  pressureKpa: number;
  isDamaged: boolean;
  localReflexActive: boolean;
}

export interface SoftArmResult {
  joints: ArmJoint[];
  centralJoints: ArmJoint[];
  tipErrorDistributed: number;
  tipErrorCentralized: number;
  adaptationTimeSteps: number;
  stepIndices: number[];
  distributedErrorCurve: number[];
  centralizedErrorCurve: number[];
  faultTolerancePct: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
}

export function createDefaultSoftArmParams(): SoftArmParams {
  return {
    architecture: 'octopus_distributed',
    segmentCount: 8,
    targetX: 0.72,
    targetY: -0.26,
    damagedSegments: [3, 4],
    centralBusSevered: true,
    localCouplingGain: 0.85,
  };
}

function solveKinematicChain(
  nSeg: number,
  targetX: number,
  targetY: number,
  damagedSet: Set<number>,
  distributed: boolean,
  centralSevered: boolean,
  couplingGain: number
): { joints: ArmJoint[]; errorCurve: number[]; finalError: number } {
  const segLen = 0.88 / nSeg;
  const angles = new Float64Array(nSeg).fill(0);
  const errorCurve: number[] = [];

  const forwardKinematics = () => {
    let x = 0;
    let y = 0;
    let cumAngle = 0;
    const xs: number[] = [0];
    const ys: number[] = [0];
    for (let i = 0; i < nSeg; i++) {
      cumAngle += angles[i];
      x += segLen * Math.cos(cumAngle);
      y += segLen * Math.sin(cumAngle);
      xs.push(x);
      ys.push(y);
    }
    return { x, y, xs, ys };
  };

  for (let iter = 0; iter < 55; iter++) {
    let fk = forwardKinematics();
    errorCurve.push(Math.hypot(targetX - fk.x, targetY - fk.y));

    // Sequential Cyclic Coordinate Descent (CCD) from distal ganglion to base
    for (let i = nSeg - 1; i >= 0; i--) {
      const isDamaged = damagedSet.has(i);
      if (isDamaged) {
        angles[i] *= 0.96;
        continue;
      }

      if (!distributed && (centralSevered || damagedSet.size > 0)) {
        const minDamaged = damagedSet.size > 0 ? Math.min(...damagedSet) : nSeg;
        if (centralSevered || i >= minDamaged) {
          continue;
        }
      }

      fk = forwardKinematics();
      const dxTip = fk.x - fk.xs[i];
      const dyTip = fk.y - fk.ys[i];
      const dxTar = targetX - fk.xs[i];
      const dyTar = targetY - fk.ys[i];

      const cross = dxTip * dyTar - dyTip * dxTar;
      const dot = dxTip * dxTar + dyTip * dyTar;
      const dTheta = Math.atan2(cross, dot + 1e-6);

      // Octopus local neighbor compensation boosts adjacent healthy ganglia around damaged zones
      let neighborBoost = 1.0;
      if (distributed && (damagedSet.has(i - 1) || damagedSet.has(i + 1))) {
        neighborBoost = 1.0 + 0.55 * couplingGain;
      }

      const stepGain = distributed ? Math.min(0.65, 0.35 * neighborBoost) : 0.25;
      angles[i] = clamp(angles[i] + stepGain * dTheta, -0.68, 0.68);
    }
  }

  // Final joint positions
  const joints: ArmJoint[] = [];
  let x = 0;
  let y = 0;
  let cumAngle = 0;
  for (let i = 0; i < nSeg; i++) {
    cumAngle += angles[i];
    x += segLen * Math.cos(cumAngle);
    y += segLen * Math.sin(cumAngle);
    const isDamaged = damagedSet.has(i);
    joints.push({
      index: i,
      x,
      y,
      angleRad: cumAngle,
      pressureKpa: isDamaged ? 12 : clamp(45 + Math.abs(angles[i]) * 180, 20, 145),
      isDamaged,
      localReflexActive: distributed && !isDamaged && (damagedSet.has(i - 1) || damagedSet.has(i + 1)),
    });
  }

  const finalError = Math.hypot(targetX - x, targetY - y);
  return { joints, errorCurve, finalError };
}

export function simulateSoftRobotics(raw: SoftArmParams): SoftArmResult {
  const nSeg = Math.round(clamp(raw.segmentCount, 6, 12));
  const targetX = clamp(raw.targetX, 0.35, 0.9);
  const targetY = clamp(raw.targetY, -0.55, 0.55);
  const couplingGain = clamp(raw.localCouplingGain, 0.1, 1.2);
  const damagedSet = new Set(raw.damagedSegments.filter((i) => i >= 0 && i < nSeg));

  const dist = solveKinematicChain(
    nSeg,
    targetX,
    targetY,
    damagedSet,
    true,
    raw.centralBusSevered,
    couplingGain
  );
  const cent = solveKinematicChain(
    nSeg,
    targetX,
    targetY,
    damagedSet,
    false,
    raw.centralBusSevered,
    couplingGain
  );

  const stepIndices = dist.errorCurve.map((_, i) => i);
  const adaptIdx = dist.errorCurve.findIndex((e) => e < 0.08);
  const faultTolerancePct = clamp((1 - dist.finalError / 0.8) * 100, 0, 99.5);

  return {
    joints: dist.joints,
    centralJoints: cent.joints,
    tipErrorDistributed: dist.finalError,
    tipErrorCentralized: cent.finalError,
    adaptationTimeSteps: adaptIdx === -1 ? 55 : adaptIdx,
    stepIndices,
    distributedErrorCurve: dist.errorCurve,
    centralizedErrorCurve: cent.errorCurve,
    faultTolerancePct,
  };
}

export function softArmToCsv(res: SoftArmResult): string {
  const lines = ['step,octopus_distributed_error,centralized_bus_error'];
  for (let i = 0; i < res.stepIndices.length; i++) {
    lines.push(
      `${res.stepIndices[i]},${res.distributedErrorCurve[i].toFixed(4)},${res.centralizedErrorCurve[i].toFixed(4)}`
    );
  }
  return lines.join('\n');
}
