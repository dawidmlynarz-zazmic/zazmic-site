import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// The live site has mixed-case case-study slugs; routes here are lowercase, so keep the old URLs alive.
const mixedCase = ['JVT', 'AIVoice', 'QMSplatform', 'eCommerce', 'Aavia', 'Healthcare', 'Galco', 'StarwoodCapitalGroup', 'GWS-tenant-consolidation', 'Healthtech'];
const redirects = Object.fromEntries(mixedCase.map(s => [`/results/case-studies/${s}`, `/results/case-studies/${s.toLowerCase()}`]));

export default defineConfig({ integrations: [react()], redirects, vite: { plugins: [tailwindcss()] } });
