import React from 'react';
import { StaffSidebar } from '../Sidebar/StaffSidebar';

export function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-[calc(100vh-4rem)] flex flex-col lg:flex-row qw-app-canvas transition-colors duration-300">
      <StaffSidebar />
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
  );
}
