#!/usr/bin/env python3
"""Membuat trading-tools.html + 15 halaman tool dari terminal.html Funded Journey.
Jalankan ulang (python3 build-tools.py) setiap kali terminal.html diubah.
Ganti daftar TOOLS untuk menambah/mengganti tool."""
import html, pathlib
ROOT = pathlib.Path(__file__).parent
TOOLS = [  # (data-view, nama file, judul menu, kelompok)
 ('mtf','trend','Trend Multi-TF','Analisis'), ('liq','liquidity','Liquidity Heatmap','Analisis'),
 ('kl','key-levels','Key Levels','Analisis'), ('qdom','quantum-dom','Quantum DOM','Analisis'),
 ('sig','sinyal','Sinyal','Analisis'), ('terminal','terminal','Terminal','Analisis'),
 ('backtest','backtest','Backtest Lab','Latihan & Jurnal'), ('edge','edge-lab','Edge Lab','Latihan & Jurnal'),
 ('journal','journal','Journal','Latihan & Jurnal'), ('challenge','challenge','Challenge','Latihan & Jurnal'),
 ('risk','risk','Risk & Margin Guard','Risiko & Akun'), ('compliance','compliance','Compliance Auditor','Risiko & Akun'),
 ('share','share','Share & Sertifikat','Risiko & Akun'), ('intel','command-intel','Command Intel','Risiko & Akun'),
 ('wallet','wallet','Payout Wallet','Risiko & Akun'),
]
page = lambda slug: f'tool-{slug}.html'
def menu(active):
    out, group = [], None
    for view, slug, title, g in TOOLS:
        if g != group:
            if group: out.append('</div>')
            out.append(f'<div class="tt-group"><b>{html.escape(g)}</b>'); group = g
        cur = ' aria-current="page"' if view == active else ''
        out.append(f'<a data-tool="{view}" href="{page(slug)}"{cur}>{html.escape(title)}</a>')
    return ''.join(out) + '</div>'

src = (ROOT.parent/'terminal.html').read_text(encoding='utf-8')
for view, slug, title, _ in TOOLS:
    assert f'data-view="{view}"' in src and f'id="view-{view}"' in src, view
    s = src
    head, sep, tail = s.partition('<title>')
    s = head + sep + html.escape(title) + ' · ' + tail
    s = s.replace('href="css/', 'href="../css/').replace('src="js/', 'src="../js/').replace('href="trading-tools/theme/', 'href="theme/').replace('src="trading-tools/theme/', 'src="theme/')
    s = s.replace('</head>', '<link rel="stylesheet" href="css/trading-tools.css">\\n</head>', 1)
    nav = (f'<div class="tt-bar"><a href="https://funded-journey-nu.vercel.app/#terminal">← Terminal</a>'
           f'<details class="tt-menu"><summary>{html.escape(title)}</summary><nav>{menu(view)}</nav></details></div>\n  ')
    assert '<div class="layout">' in s
    s = s.replace('<div class="layout">', nav + '<div class="layout">', 1)
    i = s.rindex('</body>')
    s = s[:i] + f'<script src="js/trading-tools.js" data-view="{view}"></script>\n' + s[i:]
    (ROOT/page(slug)).write_text(s, encoding='utf-8', newline='\n')

# halaman menu utama (ringan, tanpa Firebase)
(ROOT/'trading-tools.html').write_text(f'''<!doctype html>
<html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Trading Tools</title><link rel="stylesheet" href="css/trading-tools.css"></head>
<body class="tt-home"><main><h1>Trading Tools</h1>
<nav class="tt-grid">{menu(None)}</nav>
<p><a href="https://funded-journey-nu.vercel.app/#terminal">Kembali ke Terminal</a></p></main></body></html>
''', encoding='utf-8', newline='\n')
print('OK:', len(TOOLS), 'halaman tool + trading-tools.html')
