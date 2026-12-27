export type Role = 'mafia' | 'civilian' | 'commissar' | 'doctor';
export type Phase = 'lobby' | 'roles' | 'discussion' | 'voting' | 'voteResult' | 'night' | 'morning' | 'gameover';

export interface PlayerPublic { id: number; name: string; alive: boolean; isBot: boolean }

export interface Settings {
  discussion: number; voting: number; night: number;
  mafiaCount: 1 | 2;
  revealRoleOnDeath: boolean;
}

/** Hamma ko'radigan voqealar. Botlar faqat shu va o'z maxfiy bilimidan foydalanadi. */
export type PublicEvent =
  | { t: 'accuse'; round: number; from: number; to: number }
  | { t: 'vote'; round: number; from: number; to: number | null }
  | { t: 'eliminated'; round: number; id: number; role: Role | null }
  | { t: 'killed'; round: number; id: number; role: Role | null }
  | { t: 'saved'; round: number }
  | { t: 'peaceful'; round: number };

export interface Check { round: number; target: number; isMafia: boolean }

export interface GameState {
  phase: Phase;
  round: number;
  timeLeft: number;
  phaseElapsed: number;
  players: PlayerPublic[];
  settings: Settings;
  /** MAXFIY: faqat server/dvigatel ko'radi. */
  roles: Role[];
  votes: Record<number, number | null>;
  night: { kills: Record<number, number>; save: number | null; checked: boolean };
  lastSave: number | null;
  checks: Check[];
  events: PublicEvent[];
  winner: 'mafia' | 'town' | null;
  rng: number;
}

/** Bitta o'yinchiga yuboriladigan, maxfiy ma'lumotlardan tozalangan ko'rinish. */
export interface PlayerView {
  me: number;
  myRole: Role | null;
  phase: Phase;
  round: number;
  timeLeft: number;
  players: PlayerPublic[];
  knownRoles: Record<number, Role>;
  votes: Record<number, number | null>;
  voted: number[];
  myNightTarget: number | null;
  lastSave: number | null;
  checks: Check[];
  events: PublicEvent[];
  winner: 'mafia' | 'town' | null;
}

export type Action =
  | { type: 'start' }
  | { type: 'ready' }
  | { type: 'vote'; from: number; to: number | null }
  | { type: 'night'; from: number; to: number }
  | { type: 'accuse'; from: number; to: number }
  | { type: 'tick'; dt: number };

export const ROLE_NAME: Record<Role, string> = { mafia: 'Mafia', civilian: 'Tinch aholi', commissar: 'Komissar', doctor: 'Doktor' };
export const PHASE_NAME: Record<Phase, string> = {
  lobby: 'Tayyorgarlik', roles: 'Rollar taqsimoti', discussion: 'Kunduzgi muhokama', voting: 'Ovoz berish',
  voteResult: 'Ovoz natijasi', night: 'Tun', morning: 'Tong', gameover: "O'yin yakuni",
};
