// The artifact host rejects U+FFFD in published pages. Some bundled libraries (string decoders,
// XML name tables) contain it literally inside <script>; rewrite it as the JS escape �,
// which is equivalent inside string and regex literals.
import { readFileSync, writeFileSync } from 'node:fs';
const p = process.argv[2] ?? 'dist-single/index.html';
const s = readFileSync(p, 'utf8');
const out = s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, (m) => m.replaceAll('�', '\\uFFFD'));
writeFileSync(p, out);
console.log(`escape-single: ${(s.match(/�/g) ?? []).length} → ${(out.match(/�/g) ?? []).length} replacement chars`);
