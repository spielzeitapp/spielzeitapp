export type MatchKind = 'home' | 'away';
export type CheckinMethod = 'qr' | 'gps';
export type SuperfanState = { balance: number; checked: string[]; redeemed: string[] };
export type DemoMatch = { id: string; title: string; kind: MatchKind; time: string; open: boolean };
export const demoMatches: DemoMatch[] = [
  { id: 'demo-u9', title: 'U9 · Heimspiel', kind: 'home', time: '09:00', open: false },
  { id: 'demo-u12', title: 'U12 · Heimspiel', kind: 'home', time: '10:30', open: true },
  { id: 'demo-u13', title: 'U13 · Auswärtsspiel', kind: 'away', time: '12:00', open: true },
  { id: 'demo-km', title: 'Kampfmannschaft · Heimspiel', kind: 'home', time: '16:00', open: false },
];
export const demoRewards = [{ id: 'drink', title: 'Freigetränk (alkoholfrei)', cost: 5 }, { id: 'goodie', title: 'Vereinsgoodie', cost: 10 }, { id: 'scarf', title: 'Fanschal', cost: 25 }];
export const initialSuperfan = (): SuperfanState => ({ balance: 7, checked: [], redeemed: [] });
export function checkIn(state: SuperfanState, match: DemoMatch, method: CheckinMethod): SuperfanState {
  if (!match.open || state.checked.includes(match.id) || (match.kind === 'home' ? method !== 'qr' : method !== 'gps')) return state;
  return { ...state, checked: [...state.checked, match.id], balance: state.balance + 1 };
}
export function redeem(state: SuperfanState, rewardId: string, homeConfirmed: boolean): SuperfanState {
  const reward = demoRewards.find(r => r.id === rewardId);
  if (!homeConfirmed || !reward || state.balance < reward.cost) return state;
  return { ...state, balance: state.balance - reward.cost, redeemed: [...state.redeemed, rewardId] };
}
