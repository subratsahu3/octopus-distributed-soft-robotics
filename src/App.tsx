import { useState } from 'react';
import { Cpu } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SoftRoboticsPanel } from './components/SoftRoboticsPanel';

export function App() {
  const [resetCounter, setResetCounter] = useState(0);

  return (
    <ErrorBoundary
      moduleName="Octopus Soft Robotics"
      onReset={() => setResetCounter((c) => c + 1)}
    >
      <div className="app-shell">
        <header className="app-header">
          <div className="header-inner">
            <div className="brand">
              <div className="brand-icon">
                <Cpu size={21} />
              </div>
              <div>
                <h1 className="brand-title">Octopus Neural Control for Soft Robotic Actuation</h1>
                <p className="brand-subtitle">
                  Decentralized peripheral ganglion oscillators &amp; damage-resilient continuum arm kinematics
                </p>
              </div>
            </div>
            <div className="status-pill" title="100% client-side offline-ready workbench">
              <span className="status-dot" />
              24/7 OFFLINE READY
            </div>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary
            key={resetCounter}
            moduleName="Octopus Soft Robotics"
            onReset={() => setResetCounter((c) => c + 1)}
          >
            <SoftRoboticsPanel />
          </ErrorBoundary>
        </main>

        <footer className="app-footer">
          Octopus Neural Control for Soft Robotic Actuation · Deployed on GitHub Pages · 100% Client-Side Scientific Simulator
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;
