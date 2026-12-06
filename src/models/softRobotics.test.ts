import { describe, expect, it } from 'vitest';
import {
  createDefaultSoftArmParams,
  simulateSoftRobotics,
  softArmToCsv,
} from './softRobotics';

describe('octopus distributed soft robotics model', () => {
  it('adapts around damaged segments and severed central bus with far lower error than centralized control', () => {
    const res = simulateSoftRobotics(createDefaultSoftArmParams());
    expect(res.tipErrorDistributed).toBeLessThan(res.tipErrorCentralized);
    expect(res.tipErrorDistributed).toBeLessThan(0.15);
    expect(res.faultTolerancePct).toBeGreaterThan(80);
  });

  it('exports valid CSV trajectory', () => {
    const res = simulateSoftRobotics(createDefaultSoftArmParams());
    const csv = softArmToCsv(res);
    expect(csv.trim().split('\n').length).toBe(res.stepIndices.length + 1);
  });
});
