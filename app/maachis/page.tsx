import type { Viewport } from 'next';
import Maachis from './maachis';
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#FFC21A' };
export default function Page() { return <Maachis />; }
