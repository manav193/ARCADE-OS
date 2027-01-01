import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { scoreMatch, filterCommands } from '../command-palette.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFile(resolve(root, path), 'utf8');

const [html, js, css] = await Promise.all([
  read('index.html'),
  read('command-palette.js'),
  read('command-palette.css')
]);

const checks = [
  ['command palette stylesheet loaded', html.includes('command-palette.css')],
  ['command palette module imported', html.includes('./command-palette.js')],
  ['command palette installer called', html.includes('installCommandPalette(window.ArcadeOS)')],
  ['installer runs after workspace session', html.indexOf('installCommandPalette(window.ArcadeOS)') > html.indexOf('installWorkspaceSession(window.ArcadeOS)')],
  ['duplicate install guard present', js.includes('commandPaletteInstalled')],
  ['uses native dialog element', js.includes("document.createElement('dialog')")],
  ['opens dialog as modal', js.includes('dialog.showModal()')],
  ['uses closedby light-dismiss with fallback', js.includes("setAttribute('closedby', 'any')") && js.includes("'closedBy' in HTMLDialogElement.prototype")],
  ['does not add redundant role=dialog or aria-modal', !js.includes('role="dialog"') && !js.includes('aria-modal')],
  ['exposes public palette service', js.includes('ArcadeOS.palette = api') && js.includes('ArcadeOS.services.palette = api')],
  ['respects core embed mode', js.includes('embed-core-mode')],
  ['respects NIMO authorization gating', js.includes("GATED_IDS = new Set(['developer', 'overdrive'])") && js.includes('ArcadeOS.cheats?.authorized')],
  ['handles Ctrl+K / Cmd+K shortcut', js.includes("event.key.toLowerCase() === 'k'") && js.includes('event.ctrlKey || event.metaKey')],
  ['includes window tiling and cascade actions', js.includes('tileWindows') && js.includes('cascadeWindows')],
  ['prevents background page scroll under modal', css.includes('.cmd-palette:modal') && css.includes('overscroll-behavior: contain') && css.includes('.cmd-palette::backdrop')],
  ['scopes dialog display to open state', css.includes('.cmd-palette[open]') && !/\.cmd-palette\s*\{[^}]*\bdisplay\s*:/.test(css)],
  ['uses top-layer transitions with reduced motion support', css.includes('@starting-style') && css.includes('transition-behavior: allow-discrete') && css.includes('prefers-reduced-motion')],
  ['mobile layout protected', css.includes('@media (max-width: 720px)')],
  ['private project not referenced', !`${html}\n${js}\n${css}`.toLowerCase().includes('selfyy')]
];

// Unit tests for exported fuzzy/ranking matcher
const sampleCommands = [
  { id: 'app:pacman', group: 'APPS', title: 'Maze Chomp', subtitle: 'Classic 1980s maze chase', keywords: 'pacman game' },
  { id: 'app:snake', group: 'APPS', title: 'Neon Snake', subtitle: 'Grid-based arcade snake', keywords: 'snake game' },
  { id: 'app:notes', group: 'APPS', title: 'Notes', subtitle: 'Persistent local scratchpad', keywords: 'notes scratchpad' },
  { id: 'window:tile', group: 'WINDOW', title: 'Tile Open Windows', subtitle: 'Arrange visible windows into a grid', keywords: 'tile grid layout' },
  { id: 'skin:classic-retro', group: 'APPEARANCE', title: 'Switch Skin: Classic 80s Cabinet', subtitle: 'Retro CRT skin', keywords: 'skin crt retro' }
];

checks.push(
  ['exact title scores higher than prefix match', scoreMatch('Notes', 'Notes') > scoreMatch('Note', 'Notes')],
  ['prefix match scores higher than substring match', scoreMatch('Neon', 'Neon Snake') > scoreMatch('Snake', 'Neon Snake')],
  ['subsequence fuzzy match matches initials', scoreMatch('mc', 'Maze Chomp') > 0],
  ['non-matching query scores zero', scoreMatch('zzzzz', 'Maze Chomp', 'pacman') === 0],
  ['empty query preserves command order', filterCommands(sampleCommands, '').map(c => c.id).join(',') === sampleCommands.map(c => c.id).join(',')],
  ['keyword search finds Maze Chomp via pacman', filterCommands(sampleCommands, 'pacman')[0]?.id === 'app:pacman'],
  ['action search finds Tile Open Windows via grid', filterCommands(sampleCommands, 'grid')[0]?.id === 'window:tile'],
  ['limit caps returned results', filterCommands(sampleCommands, '', 2).length === 2],
  ['unmatched query returns empty array', filterCommands(sampleCommands, 'nonexistent-xyz').length === 0]
);

const failed = checks.filter(([, ok]) => !ok);
for (const [label, ok] of checks) console.log(`${ok ? '✓' : '✗'} ${label}`);
if (failed.length) {
  console.error(`\n${failed.length} command-palette check(s) failed.`);
  process.exit(1);
}
console.log(`\n${checks.length} command-palette checks passed.`);
