import type { Text } from '@/lib/text';
import { BEDROOM, DOOR, HALL, KITCHEN, STORE, STUDY } from './house3d';
const HINTS: [number, RegExp][] = [
  [KITCHEN, /kitchen|rasoi|fridge|gas|masala|pantry|रसोई|किचन|स्वयंपाक|ফ্রিজ|রান্না|રસોડ|ਰਸੋਈ|சமைய|వంట|ಅಡುಗೆ|അടുക്കള|ରୋଷେଇ/i], [HALL, /living|hall|sofa|tv|baithak|drawing|हॉल|बैठक|बैठक/i], [STUDY, /study|desk|office|table|mez|book|मेज़|डेस्क/i],
  [DOOR, /door|entrance|shoe|porch|balcony|garage|car|scooter|darwaza|दरवाज़/i], [BEDROOM, /bed|almirah|cupboard|wardrobe|locker|drawer|almari|अलमारी|बेडरूम/i], [STORE, /store|trunk|loft|box|attic|पेटी|स्टोर/i]];
/** The room to light for a saved place. Homes name places freely, so an unknown one lights the store room. It is only a picture: the words always say the real place. */
export function roomOf(names: (string | undefined | null)[], t: Text): number {
  const all = names.filter((x): x is string => !!x);
  for (const [word, room] of [['kitchen', KITCHEN], ['living room', HALL], ['store room', STORE], ['bedroom', BEDROOM]] as const) if (all.some((n) => n.toLowerCase().includes(t.word(word).toLowerCase()))) return room;
  for (const n of all) for (const [room, re] of HINTS) if (re.test(n)) return room; return STORE;
}
