import type { ReactNode } from 'react';
import type { Role } from '../game/types';

const paths: Record<string, string> = {
  mic: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  micOff: 'M9 9v2a3 3 0 0 0 5 2M15 10V6a3 3 0 0 0-6-1M5 11a7 7 0 0 0 11 6M19 11a7 7 0 0 1-.5 2.500M12 18v3M4 4l16 16',
  card: 'M6 3h12v18H6zM12 8l3 4-3 4-3-4z',
  vote: 'M4 12h16v8H4zM8 12V5l8-1v8M9.500 8l1.8 1.800L15 6.500',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 7M18 14a7 7 0 0 1 4 7',
  moon: 'M20 14a8 8 0 1 1-10-10 7 7 0 0 0 10 10z',
  next: 'M6 5l9 7-9 7zM18 5v14',
  point: 'M12 2v6M12 16v6M2 12h6M16 12h6M12 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12z',
};
export const Icon = ({ name }: { name: keyof typeof paths }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[name]} /></svg>
);

export const Bars = () => <span className="bars" aria-label="gapirmoqda"><i /><i /><i /><i /></span>;

export const ROLE_INFO: Record<Role, { color: string; desc: string; icon: ReactNode }> = {
  mafia: { color: '#c3272f', desc: "Tunda bir o'yinchini yo'q qiling. Kunduzi shubhani boshqalarga buring.", icon: <path d="M14 56h72l-6 8H20zM30 54l6-30c4-6 10 4 14 2s10-8 14-2l6 30zM32 46h36M36 78a7 7 0 1 0 .1 0M64 78a7 7 0 1 0 .1 0M43 82h14" /> },
  civilian: { color: '#d8c59a', desc: "Kuzating, mantiq bilan fikrlang va kunduzgi ovozda mafiyani toping.", icon: <path d="M50 20a14 14 0 1 0 .1 0M22 84c2-22 14-32 28-32s26 10 28 32zM42 56l8 14 8-14" /> },
  commissar: { color: '#4f8fe8', desc: "Har tunda bir o'yinchini tekshiring: u mafiyami yoki yo'q.", icon: <path d="M50 14l10 22 24 3-18 16 5 25-21-13-21 13 5-25-18-16 24-3z" /> },
  doctor: { color: '#4ec58a', desc: "Har tunda bir o'yinchini (o'zingizni ham) qutqaring. Ketma-ket ikki marta bittani emas.", icon: <path d="M38 16h24v22h22v24H62v22H38V62H16V38h22z" /> },
};
