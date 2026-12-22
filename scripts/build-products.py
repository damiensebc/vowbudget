from pathlib import Path
import shutil, zipfile
from openpyxl import Workbook
from openpyxl.styles import Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT = Path(__file__).resolve().parent.parent
BUILD, DIST = ROOT / "product" / "build", ROOT / "product" / "dist"
ICS = ROOT / "dist" / "downloads" / "wedding-12-month-countdown.ics"
NAVY, PINK, WHITE = "0F172A", "EC4899", "FFFFFF"
THIN = Side(border_style="thin", color="CBD5E1")
GRID = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

def make_wb(out: Path, brand="VowBudget"):
    wb = Workbook(); ws = wb.active; ws.title = "Budget & Vendors"
    ws.merge_cells("A1:F1"); c = ws.cell(1, 1, f"{brand} — Master Wedding Budget & Payment Tracker")
    c.fill = PatternFill("solid", fgColor=NAVY); c.font = Font(size=14, bold=True, color=WHITE)
    for i, h in enumerate(["Category / Vendor", "Est. Budget", "Actual Cost", "Deposit Paid", "Balance Due", "Due Date"], 1):
        cell = ws.cell(3, i, h); cell.fill = PatternFill("solid", fgColor=PINK); cell.font = Font(bold=True, color=WHITE); cell.border = GRID
    cats = [("Venue & Catering (42%)", 8400), ("Photography & Video (12%)", 2400), ("Attire & Rings (10%)", 2000), ("Music / DJ (8%)", 1600), ("Flowers & Decor (8%)", 1600), ("Contingency Buffer (6%)", 1200)]
    for r, (nm, est) in enumerate(cats, 4):
        ws.cell(r, 1, nm).border = GRID
        ws.cell(r, 2, est).border = GRID
        ws.cell(r, 3, est).border = GRID
        ws.cell(r, 4, 0).border = GRID
        ws.cell(r, 5, f"=C{r}-D{r}").border = GRID
        ws.cell(r, 6, "").border = GRID
    ws.cell(11, 1, "TOTAL").font = Font(bold=True)
    for c_i in (2, 3, 4, 5):
        L = get_column_letter(c_i); ws.cell(11, c_i, f"=SUM({L}4:{L}10)").font = Font(bold=True)
    ws2 = wb.create_sheet("Guest List & RSVPs")
    for i, h in enumerate(["Guest Name", "Side", "RSVP Status", "Meal Choice", "Dietary Notes", "Table #"], 1):
        cell = ws2.cell(1, i, h); cell.fill = PatternFill("solid", fgColor=NAVY); cell.font = Font(bold=True, color=WHITE)
    for i, w in enumerate([26, 14, 14, 14, 14, 14], 1): ws.column_dimensions[get_column_letter(i)].width = w
    wb.save(out)

def zip_dir(src, dst):
    DIST.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(dst, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(src.rglob("*")):
            if f.is_file(): zf.write(f, arcname=f.relative_to(src))

def main():
    if BUILD.exists(): shutil.rmtree(BUILD)
    t1, t2 = BUILD / "t1", BUILD / "t2"; t1.mkdir(parents=True); t2.mkdir(parents=True)
    make_wb(t1 / "Ultimate-Wedding-Budget-and-RSVP-Tracker.xlsx")
    (t1 / "Day-Of-Wedding-Timeline.html").write_text("<!DOCTYPE html><html><head><meta charset='utf-8'><title>Day-Of Wedding Timeline</title></head><body style='font-family:Arial;max-width:780px;margin:32px auto;'><h1>Day-Of Wedding Timeline Template</h1><p>Customize ceremony, photos, wedding breakfast, speeches &amp; evening reception times.</p></body></html>", encoding="utf-8")
    if ICS.exists(): shutil.copy2(ICS, t1 / "wedding-12-month-countdown.ics")
    zip_dir(t1, DIST / "VowBudget-Ultimate-Wedding-Command-Center.zip")

    make_wb(t2 / "Client-Wedding-Budget-Tracker-Unbranded.xlsx", "Your Planning Studio")
    (t2 / "LICENSE-UNLIMITED-COUPLES.txt").write_text("Unlimited-couple white-label licence for independent wedding planners & coordinators.\n", encoding="utf-8")
    zip_dir(t2, DIST / "VowBudget-Wedding-Planner-WhiteLabel-Kit.zip")
    print("Built 2 VowBudget product archives.")

if __name__ == "__main__": main()
