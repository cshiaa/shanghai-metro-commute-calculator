"""Build the single-file web app from src/ modules and embedded data."""
from pathlib import Path
import json

ROOT = Path(__file__).resolve().parent.parent
data = json.loads((ROOT / "data" / "shanghai-metro.json").read_text(encoding="utf-8"))
# Compact JSON keeps the HTML small; the UI reads the same fields.
DATA = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
calendar = (ROOT / "src" / "calendar.js").read_text(encoding="utf-8")
calculator = (ROOT / "src" / "calculator.js").read_text(encoding="utf-8")
app = (ROOT / "src" / "app.js").read_text(encoding="utf-8")
css = (ROOT / "src" / "styles.css").read_text(encoding="utf-8")
shell = (ROOT / "src" / "index.template.html").read_text(encoding="utf-8")

html = (shell
        .replace("/*__CSS__*/", css)
        .replace("/*__CALENDAR__*/", calendar)
        .replace("/*__CALCULATOR__*/", calculator)
        .replace("/*__APP__*/", app)
        .replace("/*__DATA__*/", "window.METRO_DATA = " + DATA + ";"))
out = ROOT / "index.html"
out.write_text(html, encoding="utf-8")
print("wrote", out, out.stat().st_size, "bytes")
