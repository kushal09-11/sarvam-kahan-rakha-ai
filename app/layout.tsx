import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/anek-latin/wdth.css';
import '@fontsource-variable/anek-devanagari';
import '@fontsource-variable/anek-tamil';
import '@fontsource-variable/anek-telugu';
import '@fontsource-variable/anek-bangla';
import '@fontsource-variable/anek-kannada';
import '@fontsource-variable/anek-malayalam';
import '@fontsource-variable/anek-gujarati';
import '@fontsource-variable/anek-gurmukhi';
import '@fontsource-variable/anek-odia';
import './globals.css';
export const metadata: Metadata = { title: 'Kahan Rakha', description: 'Ask where anything at home is kept, in your own language.' };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#FFC21A' };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="en"><body>{children}</body></html>; }
