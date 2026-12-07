"""Independent verification of the Excel export.

Recalculates each exported workbook with LibreOffice (headless) and compares the NPV produced by the
workbook's own formulas with the NPV computed by the platform's TypeScript engine (stored as a value).

Usage:
  XLSX_OUT=out npx vitest run tests/xlsx-export.test.ts
  python3 scripts/verify-excel.py out
"""
import glob, os, subprocess, sys
import openpyxl

src = sys.argv[1]
rec = os.path.join(src, 'recalc')
os.makedirs(rec, exist_ok=True)
files = sorted(glob.glob(os.path.join(src, '*.xlsx')))
# Strip every cached formula result first (openpyxl saves formulas without values), so LibreOffice
# has to evaluate the formulas itself rather than echo the numbers written by the exporter.
stripped = os.path.join(src, 'stripped')
os.makedirs(stripped, exist_ok=True)
for f in files:
    wb = openpyxl.load_workbook(f)
    wb.save(os.path.join(stripped, os.path.basename(f)))
files = sorted(glob.glob(os.path.join(stripped, '*.xlsx')))
subprocess.run(['soffice', '--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', rec, *files], check=True, capture_output=True, timeout=600)
worst = 0.0
for f in files:
    wb = openpyxl.load_workbook(os.path.join(rec, os.path.basename(f)), data_only=True)
    cf = wb['CashFlow']
    vals = {cf.cell(r, 31).value: cf.cell(r, 32).value for r in range(3, 11)}
    wbn, eng = vals['NPV (workbook)'], vals['NPV (platform engine)']
    rel = abs(wbn - eng) / max(1.0, abs(eng))
    worst = max(worst, rel)
    print(f"{os.path.basename(f):24s} workbook NPV {wbn:>16,.0f}  engine NPV {eng:>16,.0f}  rel.diff {rel:.2e}  IRR {vals['IRR (workbook)']}")
print('max relative difference', f'{worst:.2e}')
sys.exit(0 if worst < 1e-6 else 1)
