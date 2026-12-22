from pathlib import Path
import zipfile
DIST = Path(__file__).resolve().parent.parent / "product" / "dist"
for name, n in [("VowBudget-Ultimate-Wedding-Command-Center.zip", 3), ("VowBudget-Wedding-Planner-WhiteLabel-Kit.zip", 2)]:
    p = DIST / name; assert p.exists()
    with zipfile.ZipFile(p) as zf:
        assert zf.testzip() is None and len(zf.namelist()) >= n
        print(f"PASS: {name} ({len(zf.namelist())} files, {p.stat().st_size:,} bytes)")
