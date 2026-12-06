# Octopus Neural Control for Soft Robotic Actuation

Interactive soft-robotics simulator translating **decentralized octopus peripheral ganglion logic** into damage-resilient continuum arm control.

## Features
- **Local Reflex Compensation**: Adjacent healthy segments automatically boost curvature gain around punctured or severed actuators without waiting for central brain rerouting.
- **Fault Injection Controls**: Toggle damage on individual ganglia (G1–G12) and sever the central bus to watch centralized control stall while distributed control converges.
- **Interactive Waypoint Canvas & CSV Export**: Click anywhere on the workspace to reposition the target and export convergence curves.

## Local Verification
```bash
npm install
npm test
npm run build
```
