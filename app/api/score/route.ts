import { need, ok, route } from '@/lib/http';
import { score } from '@/lib/score';
export const GET = route(async () => ok(score((await need({ family: true })).home)));
