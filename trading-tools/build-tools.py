#!/usr/bin/env python3
"""Generate all standalone Trading Tools pages from the master terminal.html.

Run: python3 trading-tools/build-tools.py
The master page remains terminal.html; no separate trading-tools.html is generated.
"""
import html
import pathlib
import re

ROOT = pathlib.Path(__file__).parent
HOME_URL = "https://funded-journey-nu.vercel.app/#terminal"

# (data-view, filename slug, menu title, menu group, browser title)
PAGES = [
    ("overview", "account-dashboard", "Account Dashboard", "Account Management", "Account Dashboard"),
    ("mtf", "trend", "Trend Multi-TF", "Analisis", "Trend Multi-TF"),
    ("liq", "liquidity", "Liquidity Heatmap", "Analisis", "Liquidity Heatmap"),
    ("kl", "key-levels", "Key Levels", "Analisis", "Key Levels"),
    ("qdom", "quantum-dom", "Quantum DOM", "Analisis", "Quantum DOM"),
    ("sig", "sinyal", "Sinyal", "Analisis", "Sinyal"),
    ("terminal", "terminal", "Terminal", "Analisis", "Terminal"),
    ("backtest", "backtest", "Backtest Lab", "Latihan & Jurnal", "Backtest Lab"),
    ("edge", "edge-lab", "Edge Lab", "Latihan & Jurnal", "Edge Lab"),
    ("journal", "journal", "Journal", "Latihan & Jurnal", "Journal"),
    ("challenge", "challenge", "Challenge", "Latihan & Jurnal", "Challenge"),
    ("risk", "risk", "Risk & Margin Guard", "Risiko & Akun", "Risk & Margin Guard"),
    ("compliance", "compliance", "Compliance Auditor", "Risiko & Akun", "Compliance Auditor"),
    ("share", "share", "Share & Sertifikat", "Risiko & Akun", "Share & Sertifikat"),
    ("intel", "command-intel", "Command Intel", "Risiko & Akun", "Command Intel"),
    ("wallet", "wallet", "Payout Wallet", "Risiko & Akun", "Payout Wallet"),
    ("control", "control", "Trade Control", "Eksekusi & Akun", "Trade Control"),
    ("positions", "positions", "Posisi Terbuka", "Eksekusi & Akun", "Posisi Terbuka"),
    ("orders", "orders", "Pending Orders", "Eksekusi & Akun", "Pending Orders"),
    ("history", "history", "Trade History", "Eksekusi & Akun", "Trade History"),
    ("accounts", "accounts", "Manajemen Akun", "Eksekusi & Akun", "Manajemen Akun"),
    ("analytics", "analytics", "Analytics", "Laporan & Info", "Analytics"),
    ("calendar", "pnl-calendar", "Kalender PnL", "Laporan & Info", "Kalender PnL"),
    ("portfolio", "portfolio", "Portfolio", "Laporan & Info", "Portfolio"),
    ("news", "news", "News & Event", "Laporan & Info", "News & Event"),
    ("partner", "partner", "Partner & Promo", "Laporan & Info", "Partner & Promo"),
]

MENU_PAGES = [row for row in PAGES if row[0] != "overview"]


OVERVIEW_EXTRA = """
      <div class="section-head"><div><h2>Live Positions</h2><p>Posisi market yang sedang terbuka</p></div><button class="btn ghost" data-jump="positions">Lihat semua</button></div>
      <div class="card table-card"><div class="table-scroll"><table id="overviewPos"></table></div></div>

      <div class="section-head" style="margin-top:18px"><div><h2>Pending Orders</h2><p>Limit / Stop orders yang menunggu eksekusi</p></div><button class="btn ghost" data-jump="orders">Lihat semua</button></div>
      <div class="card table-card"><div class="table-scroll"><table id="overviewOrders"></table></div></div>

      <div class="section-head" style="margin-top:18px"><div><h2>Trade History</h2><p>Transaksi tertutup tersimpan di Firestore · <b id="overviewHistoryCount">—</b></p></div><div class="toolbar" style="margin:0;gap:8px"><button class="btn ghost" id="overviewHistoryToggle" type="button" aria-expanded="false">Tampilkan semua</button><button class="btn ghost" data-jump="history">Buka History</button></div></div>
      <div class="card table-card"><div class="table-scroll"><table id="overviewHistory"></table></div></div>
"""


def page(slug):
    return f"tool-{slug}.html"


def remove_section(source, element_id):
    """Remove one complete section, including any nested section elements."""
    marker = f'<section id="{element_id}"'
    start = source.find(marker)
    if start < 0:
        return source

    token_re = re.compile(r"</?section\b[^>]*>", re.IGNORECASE)
    depth = 0
    for match in token_re.finditer(source, start):
        if match.group(0).lower().startswith("</"):
            depth -= 1
        else:
            depth += 1
        if depth == 0:
            return source[:start] + source[match.end():]
    raise ValueError(f"Unclosed section: {element_id}")


def insert_into_section(source, element_id, markup):
    """Insert markup immediately before the closing tag of one section."""
    start = source.find(f'<section id="{element_id}"')
    if start < 0:
        raise ValueError(f"Missing section: {element_id}")

    token_re = re.compile(r"</?section\b[^>]*>", re.IGNORECASE)
    depth = 0
    for match in token_re.finditer(source, start):
        if match.group(0).lower().startswith("</"):
            depth -= 1
        else:
            depth += 1
        if depth == 0:
            return source[:match.start()] + markup + source[match.start():]
    raise ValueError(f"Unclosed section: {element_id}")


def menu(active):
    out = []
    group = None
    for view, slug, title, current_group, _ in MENU_PAGES:
        if current_group != group:
            if group:
                out.append("</div>")
            out.append(f'<div class="tt-group"><b>{html.escape(current_group)}</b>')
            group = current_group
        current = ' aria-current="page"' if view == active else ""
        out.append(
            f'<a data-tool="{view}" href="{page(slug)}"{current}>'
            f'{html.escape(title)}</a>'
        )
    if group:
        out.append("</div>")
    return "".join(out)


master_path = ROOT.parent / "terminal.html"
if not master_path.exists():
    master_path = ROOT.parent / "ntah.txt"
source = master_path.read_text(encoding="utf-8")
source = remove_section(source, "ttDirectory")

for view, slug, menu_title, _group, browser_title in PAGES:
    assert f'data-view="{view}"' in source and f'id="view-{view}"' in source, view
    content = source
    # Standalone pages must activate the shared login/license gate on direct URLs.
    content = content.replace('<body class="g-terminal">', '<body class="g-terminal g-toolpage">', 1)
    if view == "overview":
        content = insert_into_section(content, "view-overview", OVERVIEW_EXTRA)

    brand = "Golden Break Capital" if view == "overview" else "Golden Break Terminal"
    content = re.sub(
        r"<title>.*?</title>",
        f"<title>{html.escape(browser_title)} · {brand}</title>",
        content,
        count=1,
        flags=re.IGNORECASE | re.DOTALL,
    )

    content = (
        content.replace('href="css/', 'href="../css/')
        .replace('src="js/', 'src="../js/')
        .replace('href="trading-tools/theme/', 'href="theme/')
        .replace('src="trading-tools/theme/', 'src="theme/')
        .replace('href="/terminal.html"', f'href="{HOME_URL}"')
        .replace('href="../terminal.html"', f'href="{HOME_URL}"')
    )

    content = content.replace(
        "</head>",
        '<link rel="stylesheet" href="css/trading-tools.css">\n</head>',
        1,
    )

    nav = (
        '<div class="tt-bar">'
        '<a class="tt-dashboard" href="tool-account-dashboard.html">Account Dashboard</a>'
        f'<a href="{HOME_URL}">← Terminal</a>'
        f'<details class="tt-menu"><summary>{html.escape(menu_title)}</summary>'
        f'<nav>{menu(view)}</nav></details></div>\n  '
    )
    if '<div class="layout">' not in content:
        raise ValueError(f"Missing layout container for {slug}")
    content = content.replace('<div class="layout">', nav + '<div class="layout">', 1)

    body_end = content.rfind("</body>")
    if body_end < 0:
        raise ValueError(f"Missing </body> for {slug}")
    script = f'<script src="js/trading-tools.js" data-view="{view}"></script>\n'
    content = content[:body_end] + script + content[body_end:]

    output = ROOT / page(slug)
    output.write_text(content, encoding="utf-8", newline="\n")

print(f"OK: generated {len(PAGES)} standalone tool pages; Proof Center remains standalone.")
