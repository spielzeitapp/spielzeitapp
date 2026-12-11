import React, { useEffect } from 'react';
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { DemoProvider, useDemo } from './DemoContext';

/**
 * Nur DemoProvider + Outlet.
 * Splash/Welcome und produktives InternalLayout kommen über die Routen — kein eigenes Demo-Shell.
 */
export function DemoLayout(): React.ReactElement {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = pathname === '/demo/desktop' ? 'Trainer-Desktopdemo · SpielzeitApp' : 'SpielzeitApp Demo';
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'description');
      document.head.appendChild(meta);
    }
    meta.setAttribute(
      'content',
      'Teste SpielzeitApp mit einem vollständig vorbereiteten U12-Demoteam.',
    );
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    robots.setAttribute('content', 'noindex, nofollow');
    return () => {
      document.title = 'Spielzeit';
    };
  }, [pathname]);

  return (
    <DemoProvider>
      <Outlet />
    </DemoProvider>
  );
}

export function DemoParentEntry(): null {
  const { setRole } = useDemo();
  const navigate = useNavigate();
  useEffect(() => {
    setRole('parent');
    navigate('/demo/home', { replace: true });
  }, [setRole, navigate]);
  return null;
}

export function DemoTrainerOnly({ children }: { children?: React.ReactNode }): React.ReactElement {
  const { role } = useDemo();
  return role === 'trainer' ? <>{children ?? <Outlet />}</> : <Navigate to="/demo/home" replace />;
}
