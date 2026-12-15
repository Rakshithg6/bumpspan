import React from 'react';

interface PanelProps {
  title: string;
}

export const Panel: React.FC<PanelProps> = ({ title, children }) => (
  <section>
    <h1>{title}</h1>
    {children}
  </section>
);

export function Width() {
  return <div />;
}
