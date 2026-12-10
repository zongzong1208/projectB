from html import unescape
from html.parser import HTMLParser
from pathlib import Path

source = Path(r"C:\Users\USER\Desktop\projectB\.uiux-submission-working.html")
output = Path(r"C:\Users\USER\Desktop\projectB\.uiux-submission-print.html")


class IframeSource(HTMLParser):
    def __init__(self):
        super().__init__()
        self.srcdoc = None

    def handle_starttag(self, tag, attrs):
        if tag == "iframe":
            self.srcdoc = dict(attrs).get("data-srcdoc")


parser = IframeSource()
parser.feed(source.read_text(encoding="utf-8"))
if not parser.srcdoc:
    raise RuntimeError("Could not extract the rendered UI preview.")
html = unescape(parser.srcdoc)
html = html.replace('<html lang="en"', '<html lang="zh-Hant"', 1)
html = html.replace('class="viz-dotted-background"', 'class="submission-ui-root"', 1)
html = html.replace(
    "<title>Life Ledger Ui</title>",
    "<title>個人生活地點紀錄與記帳管理系統｜UI/UX 介面模擬</title>",
    1,
)

cover = """<section class="submission-cover">
  <div class="cover-brand"><span class="cover-mark">生</span><span>生活帳本</span></div>
  <div class="cover-main">
    <p class="cover-eyebrow">UI / UX DESIGN CONCEPT　·　2026.11</p>
    <h1>個人生活地點<br>紀錄與記帳管理系統</h1>
    <p class="cover-subtitle">首版行動介面模擬</p>
    <div class="cover-rule"></div>
    <p class="cover-description">以簡潔順手的記帳流程，協助使用者記錄日常支出、確認消費地點，並透過週與月分析掌握花費分布。</p>
  </div>
  <div class="cover-details">
    <div><span>設計方向</span><strong>清晰、安心、好上手</strong></div>
    <div><span>主要平台</span><strong>iOS / Android 手機介面</strong></div>
    <div><span>視覺語言</span><strong>森林綠 × 暖白 × 柔和亮色</strong></div>
    <div><span>畫面內容</span><strong>總覽・新增・地圖・分析</strong></div>
  </div>
  <div class="cover-scope"><strong>首版範圍</strong><p>Google 登入、支出記錄、可略過或手動選取地點、自訂分類、可修改消費時間，以及每週／每月／自訂區間分析。背景軌跡與通勤里程留待後續擴充。</p></div>
  <div class="cover-footer"><span>介面設計提案</span><span>繁體中文</span></div>
</section>
"""
root_marker = '<div id="life-ledger-mockups"'
if root_marker not in html:
    raise RuntimeError("Could not find the UI root in rendered preview.")
html = html.replace(root_marker, cover + root_marker, 1)

captions = [
    "快速掌握本月支出、常用分類比例與最近消費；主要新增操作置於首頁，降低記帳步驟。",
    "地點可略過，亦可手動搜尋商家或在地圖選點；金額、分類、時間與備註可在儲存前確認。",
    "以已記錄的商家位置呈現消費分布；選取標記後查看該地點的消費摘要。",
    "提供每週、每月與自訂日期範圍的分析入口，並比較各分類金額與占比。",
]
screen_end = "      </div>\n    </section>"
for caption in captions:
    if screen_end not in html:
        raise RuntimeError("Could not find a screen boundary for its caption.")
    note = f'      </div>\n      <p class="submission-caption"><strong>畫面重點</strong>　{caption}</p>\n    </section>'
    html = html.replace(screen_end, note, 1)

print_css = """<style id="submission-print-styles">
@page { size: A4 portrait; margin: 13mm 15mm; }
html, body { margin: 0 !important; padding: 0 !important; background: #ffffff !important; color: #17362d !important; font-family: "Microsoft JhengHei", "Microsoft YaHei UI", sans-serif !important; print-color-adjust: exact !important; -webkit-print-color-adjust: exact !important; }
body { font-size: 12px; }
.submission-cover { min-height: 270mm; box-sizing: border-box; padding: 17mm 16mm 12mm; display: flex; flex-direction: column; position: relative; overflow: hidden; color: #17362d; background: #f3f7f2; page-break-after: always; break-after: page; }
.cover-brand { display: flex; align-items: center; gap: 9px; font-size: 13px; font-weight: 600; letter-spacing: .04em; }
.cover-mark { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 11px; background: #14755a; color: #fff; font-size: 16px; }
.cover-main { margin-top: 28mm; max-width: 150mm; }
.cover-eyebrow { margin: 0 0 6mm; color: #14755a; font-size: 10px; font-weight: 600; letter-spacing: .14em; }
.cover-main h1 { margin: 0; color: #17362d; font-size: 32px; line-height: 1.45; font-weight: 600; letter-spacing: .015em; }
.cover-subtitle { margin: 4mm 0 0; color: #52685d; font-size: 18px; font-weight: 500; }
.cover-rule { width: 25mm; height: 2px; margin: 8mm 0 6mm; background: #14755a; }
.cover-description { max-width: 128mm; margin: 0; color: #52685d; font-size: 13px; line-height: 1.9; }
.cover-details { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14mm; margin-top: auto; border-top: 1px solid #d7e2d9; }
.cover-details > div { padding: 5mm 0; border-bottom: 1px solid #d7e2d9; }
.cover-details span { display: block; margin-bottom: 2mm; color: #75877c; font-size: 10px; }
.cover-details strong { color: #17362d; font-size: 12px; font-weight: 600; }
.cover-scope { margin-top: 8mm; padding: 5mm 6mm; border-radius: 4mm; background: #e7f0e8; }
.cover-scope strong { color: #14755a; font-size: 11px; }
.cover-scope p { margin: 2mm 0 0; color: #52685d; font-size: 10px; line-height: 1.75; }
.cover-footer { display: flex; justify-content: space-between; margin-top: 10mm; color: #84958b; font-size: 9px; }
#life-ledger-mockups { width: 100% !important; padding: 0 !important; color-scheme: light !important; font-family: "Microsoft JhengHei", "Microsoft YaHei UI", sans-serif !important; --ll-ink:#17362d; --ll-muted:#718078; --ll-page:#f6f7f2; --ll-screen:#fbfcf8; --ll-surface:#ffffff; --ll-soft:#edf3ee; --ll-line:#e1e8e1; --ll-primary:#14755a; --ll-primary-ink:#ffffff; --ll-lime:#d9ef75; --ll-coral:#d77a59; --ll-amber:#b18b35; --ll-shadow:none; }
#life-ledger-mockups .ll-intro { display: none !important; }
#life-ledger-mockups .ll-grid { display: block !important; max-width: none !important; margin: 0 !important; gap: 0 !important; }
#life-ledger-mockups .ll-screen-card { width: 100%; min-width: 0; margin: 0; page-break-after: always; break-after: page; break-inside: avoid; }
#life-ledger-mockups .ll-screen-label { max-width: none; margin: 0 auto 3mm; color: #52685d; font-size: 13px; }
#life-ledger-mockups .ll-step { width: 25px; height: 25px; flex-basis: 25px; background: #14755a; color: #fff; font-size: 10px; }
#life-ledger-mockups .ll-phone { width: 420px !important; max-width: 420px !important; margin: 0 auto !important; box-shadow: 0 5px 16px #17362d12 !important; }
.submission-caption { max-width: 150mm; margin: 4mm auto 0; color: #61746a; text-align: center; font-size: 10px; line-height: 1.7; }
.submission-caption strong { color: #14755a; font-weight: 600; }
@media print { a { color: inherit; text-decoration: none; } }
</style>"""
if "</head>" not in html:
    raise RuntimeError("Could not find the document head.")
html = html.replace("</head>", print_css + "\n</head>", 1)
output.write_text(html, encoding="utf-8")
print(output)
