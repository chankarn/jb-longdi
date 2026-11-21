'use client';
// app-shell screen (US-30 theme toggle lives in AppShell, US-31 responsive drawer nav).
import * as React from 'react';
import { ChartPie, Layers, PersonStanding, Settings, Shirt } from 'lucide-react';
import { AppShell, type NavGroup } from '@/components/AppShell';

const NAV: NavGroup[] = [
  {
    items: [
      { href: '/', label: 'แต่งตัว', icon: <PersonStanding size={18} />, match: 'exact' },
      { href: '/wardrobe', label: 'ตู้เสื้อผ้า', icon: <Shirt size={18} /> },
      { href: '/outfits', label: 'ลุค', icon: <Layers size={18} /> },
      { href: '/stats', label: 'สถิติ', icon: <ChartPie size={18} /> },
    ],
  },
  { label: 'ระบบ', items: [{ href: '/settings', label: 'ตั้งค่า', icon: <Settings size={18} /> }] },
];

export function AppFrame({ children }: { children: React.ReactNode }) {
  return (
    <AppShell brand={{ name: 'ลองดิ', mark: <Shirt size={18} />, href: '/' }} nav={NAV} user={{ name: 'เจ้าของ', seed: 2 }}>
      {children}
    </AppShell>
  );
}
