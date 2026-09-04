import React from 'react';

// Public layout — no navigation dock, used for landing + auth
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
