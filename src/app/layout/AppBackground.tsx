import React from 'react';
import './filledControls.css';

export const AppBackground: React.FC<{ children: React.ReactNode; filledControls?: boolean }> = ({ children, filledControls }) => {
  return (
    <>
      <div className="bg-glow" />
      <img className="bg-watermark" src={`${import.meta.env.BASE_URL}logos/nsg-goelsental.png`} alt="" />
      <div className="bg-vignette" />
      <div className="app-shell appShell" data-app-filled-controls={filledControls || undefined}>{children}</div>
    </>
  );
};
