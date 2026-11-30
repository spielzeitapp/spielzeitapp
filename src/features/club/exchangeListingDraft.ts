import type { FundRow } from './TeamFundFields';

export const emptyListingForm = {
  title: '', category: '', size: '', condition: 'Sehr gut', offer: 'Gratis',
  price: '', description: '', team_label: '',
};

export type ExchangeListingDraft = {
  id: string;
  form: typeof emptyListingForm;
  files: File[];
  voluntary: boolean;
  donationTarget: string;
  fundRows: FundRow[];
  publicListing: boolean;
  showTeam: boolean;
};

type DraftAction = { type: 'read' } | { type: 'save'; draft: ExchangeListingDraft } | { type: 'remove'; id: string };

export function accessListingDraft(key: string, action: DraftAction): Promise<ExchangeListingDraft | undefined> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('spielzeit-vereinsmarkt-drafts', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('listings');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('listings', action.type === 'read' ? 'readonly' : 'readwrite');
      const store = tx.objectStore('listings');
      let draft: ExchangeListingDraft | undefined;
      tx.oncomplete = () => { db.close(); resolve(draft); };
      tx.onabort = () => { db.close(); reject(tx.error); };
      if (action.type === 'save') {
        store.put(action.draft, key);
        return;
      }
      const read = store.get(key);
      read.onsuccess = () => {
        draft = read.result as ExchangeListingDraft | undefined;
        if (action.type === 'remove' && draft?.id === action.id) store.delete(key);
      };
    };
  });
}

const titleCategories: [RegExp, string][] = [
  [/hallenschuh/, 'Hallenschuhe'], [/fußballschuh|fussballschuh/, 'Fußballschuhe'],
  [/laufschuh/, 'Laufschuhe'], [/torwarthandschuh/, 'Torwarthandschuhe'],
  [/schuh/, 'Schuhe'], [/rucksack|rucksäcke/, 'Rucksäcke'], [/sporttasche/, 'Sporttaschen'],
  [/schienbeinschoner/, 'Schienbeinschoner'], [/trainingsanzug/, 'Trainingsanzug'],
  [/pulli|hoodie|ziptop|sweat/, 'Pulli'], [/jacke/, 'Jacke'],
  [/hose|shorts/, 'Hose'], [/trikot|shirt/, 'T-Shirt'],
];

export function suggestedListingCategory(title: string): string {
  return titleCategories.find(([pattern]) => pattern.test(title.toLowerCase()))?.[1] ?? '';
}
