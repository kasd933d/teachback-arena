'use client';

import type { ReactNode } from 'react';

export function ErrorState({
  message,
  children,
}: {
  message: string;
  children?: ReactNode;
}) {
  return (
    <div className="tba-error-box" role="alert">
      <p>{message}</p>
      {children ? <div className="tba-error-actions">{children}</div> : null}
    </div>
  );
}
