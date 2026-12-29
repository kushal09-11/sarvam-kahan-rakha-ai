import type { Viewport } from 'next';
import Ghar from './ghar';
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#3D5AA8' };
export default function Page() { return <Ghar />; }
