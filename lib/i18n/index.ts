import type { Dict } from '../text';
import type { Lang } from '../types';
import bn from './bn.json'; import gu from './gu.json'; import hi from './hi.json'; import kn from './kn.json'; import ml from './ml.json';
import mr from './mr.json'; import od from './od.json'; import pa from './pa.json'; import ta from './ta.json'; import te from './te.json';
/** Every language at once, for the server only. The browser loads the one it needs. */
export const DICTS: Record<Lang, Dict | null> = { 'en-IN': null, 'bn-IN': bn, 'gu-IN': gu, 'hi-IN': hi, 'kn-IN': kn, 'ml-IN': ml, 'mr-IN': mr, 'od-IN': od, 'pa-IN': pa, 'ta-IN': ta, 'te-IN': te };
