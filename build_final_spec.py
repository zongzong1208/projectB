from pathlib import Path
from docx import Document
from docx.shared import Inches, Mm, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn


OUT = Path(r"C:\Users\USER\Desktop\projectB\deliverables")
OUT.mkdir(parents=True, exist_ok=True)
DEST = OUT / "個人生活地點紀錄與記帳管理系統_最終系統規格書.docx"

GREEN = "176B52"
DARK = "17362D"
MUTED = "5F7469"
PALE = "EAF2EC"
PALE2 = "F5F8F5"
LINE = "D6E1D9"
WHITE = "FFFFFF"
FONT = "Microsoft JhengHei"
BODY_SIZE = 10.5

doc = Document()
section = doc.sections[0]
section.page_width = Mm(210)
section.page_height = Mm(297)
section.top_margin = Mm(19)
section.bottom_margin = Mm(18)
section.left_margin = Mm(20)
section.right_margin = Mm(20)
section.header_distance = Mm(9)
section.footer_distance = Mm(9)
section.different_first_page_header_footer = True


def set_font(run, size=BODY_SIZE, color=DARK, bold=None, italic=None):
    run.font.name = FONT
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), FONT)
    run.font.size = Pt(size)
    run.font.color.rgb = RGBColor.from_string(color)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    return run


def set_style_font(style, size, color=DARK, bold=False):
    style.font.name = FONT
    style._element.rPr.rFonts.set(qn("w:eastAsia"), FONT)
    style.font.size = Pt(size)
    style.font.color.rgb = RGBColor.from_string(color)
    style.font.bold = bold


normal = doc.styles["Normal"]
set_style_font(normal, BODY_SIZE, DARK)
normal.paragraph_format.space_after = Pt(5)
normal.paragraph_format.line_spacing = 1.18
for name, size in (("Title", 25), ("Subtitle", 13), ("Heading 1", 16), ("Heading 2", 12.5), ("Heading 3", 11)):
    style = doc.styles[name]
    set_style_font(style, size, GREEN if name != "Subtitle" else MUTED, name != "Subtitle")
    style.paragraph_format.keep_with_next = True
    style.paragraph_format.space_before = Pt(13 if name == "Heading 1" else 9)
    style.paragraph_format.space_after = Pt(5)
    if name == "Title":
        style.paragraph_format.space_before = Pt(0)
        style.paragraph_format.space_after = Pt(8)
for list_style_name in ("List Bullet", "List Number"):
    if list_style_name in doc.styles:
        set_style_font(doc.styles[list_style_name], 10.2, DARK)
        doc.styles[list_style_name].paragraph_format.space_after = Pt(3)
        doc.styles[list_style_name].paragraph_format.line_spacing = 1.15


def set_cell_shading(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)


def set_cell_margins(cell, top=90, start=100, bottom=90, end=100):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for side, value in (("top", top), ("start", start), ("bottom", bottom), ("end", end)):
        node = tc_mar.find(qn(f"w:{side}"))
        if node is None:
            node = OxmlElement(f"w:{side}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def set_table_borders(table):
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.first_child_found_in("w:tblBorders")
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = qn(f"w:{edge}")
        element = borders.find(tag)
        if element is None:
            element = OxmlElement(f"w:{edge}")
            borders.append(element)
        element.set(qn("w:val"), "single")
        element.set(qn("w:sz"), "4")
        element.set(qn("w:space"), "0")
        element.set(qn("w:color"), LINE)


def mark_header_row(row):
    tr_pr = row._tr.get_or_add_trPr()
    header = OxmlElement("w:tblHeader")
    header.set(qn("w:val"), "true")
    tr_pr.append(header)


def prevent_row_split(row):
    tr_pr = row._tr.get_or_add_trPr()
    tr_pr.append(OxmlElement("w:cantSplit"))


def add_table(headers, rows, widths, font_size=9):
    table = doc.add_table(rows=1, cols=len(headers))
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    set_table_borders(table)
    for i, width in enumerate(widths):
        table.columns[i].width = Inches(width)
    header_row = table.rows[0]
    mark_header_row(header_row)
    prevent_row_split(header_row)
    for i, heading in enumerate(headers):
        cell = header_row.cells[i]
        cell.width = Inches(widths[i])
        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        set_cell_shading(cell, GREEN)
        set_cell_margins(cell, 100, 100, 100, 100)
        p = cell.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        set_font(p.add_run(str(heading)), font_size, WHITE, True)
    for row_index, values in enumerate(rows):
        row = table.add_row()
        prevent_row_split(row)
        for col_index, value in enumerate(values):
            cell = row.cells[col_index]
            cell.width = Inches(widths[col_index])
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.TOP
            set_cell_margins(cell)
            if row_index % 2 == 1:
                set_cell_shading(cell, PALE2)
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.12
            set_font(p.add_run(str(value)), font_size, DARK)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return table


def add_body(text="", bold_prefix=None):
    p = doc.add_paragraph()
    if bold_prefix and text.startswith(bold_prefix):
        set_font(p.add_run(bold_prefix), BODY_SIZE, DARK, True)
        set_font(p.add_run(text[len(bold_prefix):]), BODY_SIZE, DARK)
    else:
        set_font(p.add_run(text), BODY_SIZE, DARK)
    return p


def add_bullet(text, level=0):
    p = doc.add_paragraph(style="List Bullet")
    if level:
        p.paragraph_format.left_indent = Inches(0.48 + 0.22 * level)
    set_font(p.add_run(text), 10.2, DARK)
    return p


def add_number(text):
    p = doc.add_paragraph(style="List Number")
    set_font(p.add_run(text), 10.2, DARK)
    return p


def add_callout(label, text):
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    table.columns[0].width = Inches(6.68)
    cell = table.cell(0, 0)
    set_cell_shading(cell, PALE)
    set_cell_margins(cell, 130, 150, 130, 150)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    set_font(p.add_run(label + "　"), 9.5, GREEN, True)
    set_font(p.add_run(text), 9.5, DARK)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)


def add_section(title, level=1):
    return doc.add_heading(title, level=level)


def add_page_field(paragraph):
    run = paragraph.add_run()
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), "PAGE")
    run._r.addnext(fld)


# Header and footer
header = section.header.paragraphs[0]
header.alignment = WD_ALIGN_PARAGRAPH.RIGHT
set_font(header.add_run("生活帳本　｜　系統規格書"), 8.5, MUTED)
footer = section.footer.paragraphs[0]
footer.alignment = WD_ALIGN_PARAGRAPH.LEFT
set_font(footer.add_run("Project B　•　最終系統規格書　v1.1"), 8.5, MUTED)
set_font(footer.add_run("　　　　　　　　　　　　　　頁 "), 8.5, MUTED)
add_page_field(footer)
first_footer = section.first_page_footer.paragraphs[0]
first_footer.alignment = WD_ALIGN_PARAGRAPH.RIGHT
set_font(first_footer.add_run("2026 年 12 月 4 日"), 9, MUTED)

# Cover
p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(60)
p.paragraph_format.space_after = Pt(16)
set_font(p.add_run("PROJECT B　/　WEB APPLICATION"), 10, GREEN, True)
p = doc.add_paragraph(style="Title")
p.paragraph_format.space_after = Pt(10)
set_font(p.add_run("個人生活地點紀錄與\n記帳管理系統"), 25, DARK, True)
p = doc.add_paragraph(style="Subtitle")
p.paragraph_format.space_after = Pt(24)
set_font(p.add_run("最終系統規格書"), 14, MUTED)
cover_table = add_table(
    ["文件資訊", "定義"],
    [
        ["版本與狀態", "v1.1　加入前景移動軌跡與公里統計，作為首版開發依據"],
        ["日期", "2026 年 12 月 4 日"],
        ["目標平台", "響應式 Web Application"],
        ["技術基線", "HTML、CSS、JavaScript、Firebase、GitHub Pages、GitHub"],
    ],
    [1.55, 5.13],
    9.5,
)
add_callout(
    "產品目標",
    "讓使用者快速記下支出與消費地點，並以週、月或自訂日期範圍回顧花費；也可手動開始與結束通勤或個人移動記錄，查看路線及公里數。移動記錄僅在頁面前景執行，不保證背景或關閉頁面後持續追蹤。",
)
p = doc.add_paragraph()
p.paragraph_format.space_before = Pt(36)
set_font(p.add_run("適用對象：產品開發、介面設計、測試與課程驗收"), 10, MUTED)
doc.add_page_break()

# 1 Document basis and decisions
add_section("1. 文件依據與決策基線")
add_body("本規格整合專案需求定義、初版系統規劃、課程指定技術，以及使用者在需求討論中確認的決策與本次範圍調整。若早期文件與後續確認不同，以本規格列出的首版範圍為準。")
add_table(
    ["來源", "內容定位"],
    [
        ["系統開發需求定義書，頁 1，項目 1-9", "問題情境、使用對象、痛點、核心需求、主要功能與成功條件。"],
        ["原版系統規劃書，頁 1-3，§1-§8", "首版範圍、流程、畫面、技術建議、隱私、安全、驗收與開發順序。"],
        ["需求討論與本次範圍調整", "TWD；刪除消費前確認；使用 Google Maps JavaScript API 與 Places；新增使用者手動啟動的前景移動軌跡與公里數統計。"],
    ],
    [2.2, 4.48],
    9,
)
add_section("1.1 已確認決策與預設", 2)
add_table(
    ["項目", "首版決定"],
    [
        ["幣別", "新台幣 TWD，介面顯示 NT$；每筆消費仍儲存 currency 欄位。"],
        ["消費刪除", "允許使用者刪除；確認後永久刪除該筆紀錄。"],
        ["地圖與商家", "Google Maps JavaScript API 與 Places API；API 金鑰限制網域、API 與用量。"],
        ["多使用者", "多人可各自使用，但帳號資料完全隔離；首版不提供共用帳本。"],
        ["日期時間", "使用 Asia/Taipei 顯示與計算；週以星期一開始；自訂起訖日均包含所選日期。"],
        ["預設分類", "餐飲、交通、購物、生活、娛樂、醫療、教育、其他；未知商家類型建議為「其他」。"],
        ["分類刪除", "有消費紀錄的分類只能封存，避免歷史資料失去分類；未被使用者可刪除。"],
        ["定位", "只在使用者新增消費並啟用定位輔助時，依瀏覽器權限取得一次位置；不背景追蹤。"],
        ["移動記錄", "通勤或個人移動由使用者手動開始與結束；只在記錄頁保持前景時取樣。可停止或刪除；頁面背景、鎖屏或關閉後不保證追蹤。"],
    ],
    [1.55, 5.13],
    9,
)
add_callout(
    "文件差異處理",
    "需求定義書提出 GPS 移動軌跡與公里統計；本次重新納入可由使用者手動啟動、停止的前景記錄。一般 Web App 無法可靠地在鎖屏、背景或關閉頁面後持續定位，因此這些狀態不列入首版保證。消費地點仍須由使用者確認。",
)

# 2 Review matrix
add_section("2. 需求與初版規格檢核")
add_table(
    ["檢核面向", "需求依據", "初版規格", "結論"],
    [
        ["使用者與目標", "需求 §2、§3、§6", "規劃 §1", "一致。均以個人支出與消費地點回顧為核心。"],
        ["移動軌跡與里程", "需求 §3、§5、§8", "規劃 §1、§2、§3、§6", "本次納入通勤／個人移動的手動前景記錄與公里統計；頁面背景或關閉後不保證追蹤。自動建立消費及自動分類仍不在範圍。"],
        ["地點處理", "需求 §5、§8", "規劃 §2、§3、§7", "規劃補足可略過地點、手動選點及定位失敗仍可儲存。"],
        ["分類建議", "需求 §5、§8", "規劃 §2、§3、§7", "系統可建議分類，但必須可修改並由使用者確認。"],
        ["查詢與分析", "需求 §8、§9", "規劃 §2、§3、§4、§7", "週、月、自訂期間、地圖和分類統計都有依據；需定義期間邊界及資料一致性。"],
        ["帳號與隔離", "需求 §8", "規劃 §2、§5、§6、§7", "Google 登入與個人資料隔離方向一致；本規格加入 Firestore 規則驗收。"],
        ["驗收條件", "需求 §9", "規劃 §7", "已有約 10 秒目標，但測試情境不夠明確；本規格將功能、權限、查詢與部署轉為可驗收項。"],
        ["資料模型", "需求未定欄位", "規劃 §5", "補上 TWD、分類狀態、時間時區、可選座標、索引與使用者隔離。"],
    ],
    [1.15, 1.15, 1.65, 2.73],
    8.6,
)
add_section("2.1 課程技術檢核", 2)
add_table(
    ["指定技術", "初版規劃", "最終規格處理"],
    [
        ["Web Application", "iOS / Android 手機 App", "改為可在手機與桌面瀏覽器使用的響應式 Web App。"],
        ["HTML、CSS、JavaScript", "Flutter", "以前端原生 Web 技術實作，不使用 Flutter 作為交付前端。"],
        ["Firebase 後端", "Firebase Authentication、Firestore 候選", "使用 Firebase Auth 與 Cloud Firestore；不在 GitHub Pages 執行伺服器程式。"],
        ["Google 登入", "Firebase Authentication Google provider", "保留；設定 Firebase 授權網域與 OAuth 回呼。"],
        ["Firestore 或 Realtime Database", "Cloud Firestore 候選", "選定 Cloud Firestore，使用使用者 UID 路徑和 Security Rules。"],
        ["GitHub Pages", "未規劃", "新增靜態網站部署；設定 repo base path 或自訂網域。"],
        ["GitHub 版本控制", "未規劃", "新增儲存庫、提交紀錄與 Pages 部署流程。"],
        ["地圖服務", "手機 Maps SDK / Places", "改用 Maps JavaScript API / Places；限制金鑰與用量。"],
    ],
    [1.65, 2.25, 2.78],
    8.8,
)

# 3 Goals and scope
add_section("3. 系統目標與範圍")
add_section("3.1 系統目標", 2)
add_body("系統讓使用者在記下消費金額時，可以快速確認時間、分類與商家位置，並從歷史紀錄、消費地圖及分類統計掌握支出；使用者也可手動記錄通勤或個人移動路線，回顧距離與時間。定位失敗或使用者不願提供位置時，記帳流程仍須完成。")
add_section("3.2 目標使用者與情境", 2)
add_table(
    ["使用者", "主要情境", "系統支援"],
    [
        ["個人使用者", "在商家消費後記下金額與地點。", "快速新增，時間預設現在，位置可略過。"],
        ["跨裝置使用者", "在手機和電腦查看同一帳號的紀錄。", "Google 登入與 Firestore 雲端同步。"],
        ["回顧支出的使用者", "依期間查看花費、分類及消費地點。", "歷史列表、地圖、週/月/自訂區間分析。"],
        ["首次使用者", "第一次註冊後建立自己的分類及帳本。", "Google 登入後建立個人資料與預設分類。"],
    ],
    [1.35, 2.4, 2.93],
    9,
)
add_section("3.3 首版包含", 2)
for item in [
    "Google 登入及個人資料隔離。",
    "新增、查詢、編輯、刪除消費支出。",
    "預設分類、自訂分類及修正系統建議分類。",
    "新增時一次性定位輔助、Google Places 商家搜尋、地圖選點與無地點記帳。",
    "使用者手動開始／結束的通勤及個人移動軌跡記錄、路線地圖、公里與時間統計；僅在頁面前景記錄。",
    "消費地圖、歷史紀錄、每週／每月／自訂期間的支出分析。",
    "HTML、CSS、JavaScript 前端；Firebase Auth 與 Cloud Firestore；GitHub 版本控制與 GitHub Pages 部署。",
]:
    add_bullet(item)
add_section("3.4 首版不包含", 2)
for item in [
    "收入、預算、付款方式、匯出報表、跨帳號共用帳本。",
    "頁面背景、裝置鎖屏或關閉後仍持續追蹤；未經使用者明確開始的全天候定位。",
    "AI 自動記帳、未經確認的自動分類或自動建立消費。",
    "原生 iOS／Android App；課程首版交付為 Web Application。",
]:
    add_bullet(item)

# 4 Functional requirements
add_section("4. 功能需求")
add_body("優先級 P0 為首版必備；P1 為首版應完成的主要功能。除明確標示選填外，消費金額、消費時間與分類皆為必填。")
requirements = [
    ["AUTH-01", "Google 登入", "使用者可透過 Firebase Authentication 的 Google provider 登入與登出；未登入者不得查看個人資料頁。", "P0"],
    ["AUTH-02", "資料隔離", "每位使用者只能讀寫 users/{uid} 下自己的消費、分類與偏好；直接改變 UID 路徑不得讀取其他人資料。", "P0"],
    ["EXP-01", "新增消費", "必填金額為大於 0 的整數 TWD；建立時預填目前日期時間，使用者可修改；分類必填，備註選填。", "P0"],
    ["EXP-02", "定位與商家建議", "使用者點選定位輔助後才請求瀏覽器位置；以 Google Places 顯示附近商家建議。不得於背景或頁面載入時定位。", "P0"],
    ["EXP-03", "確認或手動選地點", "使用者選取商家或地圖點位後才能儲存該位置；可手動搜尋、在地圖選點或完全不填地點。", "P0"],
    ["EXP-04", "分類建議及修正", "依 Places 類型對照預設分類；未知類型建議為「其他」。使用者儲存前可修改分類。", "P0"],
    ["EXP-05", "定位失敗備援", "使用者拒絕定位、Google Maps/Places 失敗或無結果時，提供手動搜尋、地圖選點或略過地點；仍可儲存消費。", "P0"],
    ["EXP-06", "編輯消費", "使用者可修改自己建立的金額、時間、商家、座標、分類及備註；更新 updatedAt。", "P0"],
    ["EXP-07", "刪除消費", "使用者刪除自己建立的紀錄前，系統須顯示確認對話框；確認後永久刪除並更新清單、地圖與統計。", "P0"],
    ["CAT-01", "預設分類", "首次建立帳本時提供餐飲、交通、購物、生活、娛樂、醫療、教育、其他。", "P0"],
    ["CAT-02", "自訂分類", "使用者可新增、重新命名及停用自己的分類；分類名稱必填且不可重複（忽略前後空白後比較）。", "P1"],
    ["CAT-03", "分類歷史保留", "仍被消費紀錄使用的分類不得直接刪除；可封存並保留歷史顯示。未被使用的分類可刪除。", "P1"],
    ["REC-01", "消費紀錄列表", "依消費時間由新至舊顯示本人紀錄；可依日期區間、分類及商家名稱篩選，並進入編輯或刪除。", "P0"],
    ["MAP-01", "消費地圖", "只顯示已有使用者確認座標的消費；相同地點可群組；點選標記顯示商家、期間支出及相關紀錄。", "P1"],
    ["RPT-01", "支出分析", "顯示指定期間總額、筆數、各分類金額與占比；期間提供每週、每月及自訂起訖日。", "P0"],
    ["RPT-02", "資料一致性", "地圖、列表與統計使用相同期間邊界及紀錄條件；刪除或編輯後重新計算。", "P0"],
    ["SET-01", "定位輔助設定", "使用者可關閉定位輔助；關閉時不要求目前位置，仍可手動搜尋或略過地點。瀏覽器權限由瀏覽器管理。", "P1"],
    ["TRK-01", "開始與結束移動記錄", "使用者選擇「通勤」或「個人移動」後手動開始；只有開始時才請求定位權限。記錄僅在頁面前景執行，使用者可隨時停止或放棄。", "P0"],
    ["TRK-02", "軌跡取樣與保存", "記錄有效位置點、時間及精度，過濾低精度點與不合理跳點；路線及每點資料存於登入者自己的 Firestore 路徑。", "P0"],
    ["TRK-03", "里程與時間統計", "以有效位置點計算路段距離，顯示單次路線公里數、耗時，以及所選期間內通勤／個人移動的合計公里與次數。", "P0"],
    ["TRK-04", "歷史路線檢視", "使用者可依日期與移動類型查詢歷史記錄，在地圖檢視路線及單次里程；沒有有效位置點時不得繪製虛構路線。", "P1"],
    ["TRK-05", "移動資料隱私", "使用者可刪除自己的移動記錄；刪除時一併刪除路線點。未登入者與其他 UID 不得讀寫該資料。", "P0"],
]
add_table(["需求 ID", "功能", "可開發行為", "優先級"], requirements, [0.82, 1.18, 4.15, 0.53], 8.55)

# 5 Workflows
add_section("5. 操作流程")
add_section("5.1 Google 登入", 2)
for item in [
    "使用者開啟 GitHub Pages 網站，未登入時進入登入畫面。",
    "使用者選擇「使用 Google 登入」，完成 Firebase Authentication OAuth 流程。",
    "首次登入時建立 users/{uid} 個人資料及預設分類；既有使用者載入自己的首頁。",
    "使用者登出後清除前端個人資料狀態，並返回登入畫面。",
]:
    add_number(item)
add_section("5.2 新增消費", 2)
for item in [
    "使用者進入新增畫面；金額欄位聚焦，日期時間預填目前時間，預設幣別為 TWD。",
    "使用者輸入金額並確認分類。定位輔助開啟時，可按「尋找附近商家」觸發一次性定位。",
    "若定位成功，系統以 Places 顯示候選商家；使用者選取後確認商家與分類。使用者亦可搜尋商家或地圖選點。",
    "若拒絕定位、無商家結果或服務失敗，畫面保留手動搜尋／地圖選點及「不填地點」選項。",
    "使用者可修改日期時間、分類並填寫備註。按儲存後驗證欄位，寫入 Firestore。",
    "儲存成功後顯示確認訊息，返回上一畫面或停留在新增畫面；首頁、列表、地圖及分析資料更新。",
]:
    add_number(item)
add_section("5.3 編輯與刪除消費", 2)
add_body("使用者從消費列表或地圖明細開啟自己的一筆紀錄。編輯後儲存會更新 updatedAt；刪除須再次確認。若使用者取消確認，資料不變。")
add_section("5.4 查詢與分析", 2)
add_body("使用者選擇本週、本月或自訂區間；列表、地圖及分類統計套用相同區間。自訂日期的起日和迄日均包含在結果中。若沒有資料，顯示空狀態與新增消費入口。")
add_section("5.5 例外與提示", 2)
add_table(
    ["情境", "系統行為"],
    [
        ["未登入或登入取消", "保持在登入畫面並顯示可讀的錯誤提示；不建立消費。"],
        ["金額空白、非數字或小於等於 0", "指出金額欄位錯誤；阻止送出。"],
        ["定位拒絕或定位逾時", "保留手動搜尋與略過地點；不得阻止記帳。"],
        ["Places / Maps API 無回應", "說明商家建議暫不可用；允許無地點儲存。"],
        ["Firestore 寫入失敗", "保留表單內容、提示重試；避免重複建立紀錄。"],
        ["分析區間不合法", "起日不得晚於迄日；顯示欄位錯誤且不執行查詢。"],
    ],
    [2.05, 4.63],
    9,
)
add_section("5.6 通勤與個人移動記錄", 2)
for item in [
    "使用者進入移動記錄畫面，選擇「通勤」或「個人移動」，閱讀定位提示後按「開始記錄」。頁面此時才請求瀏覽器定位權限。",
    "授權成功後，畫面顯示記錄狀態、開始時間及即時估算距離；有效位置點依序暫存，每 10 個有效點或每 30 秒（先到者）批次同步至該使用者的 Firestore 路徑。",
    "使用者按「結束」後，系統計算總距離與耗時，顯示路線摘要供確認保存；亦可放棄並刪除本次未保存資料。",
    "頁面切到背景、裝置鎖屏或瀏覽器暫停時，定位可能中止。畫面恢復後須提示記錄中斷，讓使用者繼續、結束或放棄；不得宣稱背景仍持續追蹤。",
    "已保存的路線可按日期與類型檢視；期間統計只加總有效且已完成的記錄。",
]:
    add_number(item)

# 6 UI specification
add_section("6. 介面規格")
add_section("6.1 導覽與版面", 2)
add_table(
    ["項目", "規格"],
    [
        ["響應式版面", "支援 320 px 起的手機寬度與桌面瀏覽器；手機以單欄及底部導覽為主，桌面使用側邊或頂部導覽。"],
        ["主要導覽", "首頁、消費紀錄、醒目的新增消費入口、消費地圖、分析、移動記錄；設定由帳號選單進入。"],
        ["視覺層級", "以森林綠作為主要操作色，淺色中性底色承載表單與資訊；分類顏色需搭配文字，不可只靠顏色辨識。"],
        ["互動可用性", "表單有明確標籤、必填／選填提示、鍵盤操作、焦點樣式及至少 44 px 觸控目標。"],
        ["錯誤與空狀態", "錯誤靠近欄位呈現；空列表、空地圖、無分析資料均說明下一個可操作步驟。"],
    ],
    [1.55, 5.13],
    9,
)
add_section("6.2 畫面明細", 2)
screens = [
    ["登入", "產品簡介、Google 登入按鈕、隱私提示。", "登入成功進首頁；登入取消顯示提示。"],
    ["首頁", "本週／本月支出摘要、分類概況、最近消費、主要新增按鈕。", "切換期間並進入紀錄、地圖或分析。"],
    ["新增／編輯消費", "金額、消費時間、分類、可選商家／地點、備註、儲存。", "時間預填現在；位置可略過；搜尋或定位失敗仍可儲存。"],
    ["消費紀錄", "日期、金額、商家、分類列表；日期／分類／商家篩選。", "開啟編輯；刪除前確認；無資料顯示空狀態。"],
    ["消費地圖", "週／月／自訂期間控制、已確認地點標記、選取地點摘要。", "沒有座標的紀錄不顯示標記；同地點可群組。"],
    ["消費分析", "期間控制、總支出、筆數、分類金額與占比。", "自訂日期錯誤即時提示；結果與紀錄列表一致。"],
    ["移動記錄", "通勤／個人移動類型、開始／結束控制、記錄狀態、即時估算距離、路線地圖與歷史列表。", "開始前顯示定位說明；背景中斷時明確提示；完成後顯示距離與耗時。"],
    ["移動分析", "週／月／自訂日期範圍、通勤與個人移動公里、記錄次數、單次路線摘要。", "只計入有效完成的記錄；無資料時顯示空狀態。"],
    ["分類與設定", "預設／自訂分類管理、定位輔助開關、帳號登出。", "停用使用中的分類時保留歷史關聯。"],
]
add_table(["畫面", "主要內容", "主要互動與狀態"], screens, [1.35, 2.72, 2.61], 8.8)
add_section("6.3 移動記錄狀態與控制", 2)
add_table(
    ["狀態／操作", "規格", "錯誤／備註"],
    [
        ["移動類型", "必選通勤或個人移動。", "不得自動推斷工作地點或消費分類。"],
        ["開始記錄", "使用者明確按下後才請求定位權限並開始取樣。", "權限拒絕或定位逾時時不建立有效路線。"],
        ["記錄中", "顯示計時、狀態、即時估算公里及結束／放棄操作。", "頁面背景或鎖屏時可能中斷；不提供背景追蹤保證。"],
        ["結束與保存", "結束後顯示路線、距離、耗時，使用者確認後保存。", "若沒有足夠有效位置點，提示無法計算距離。"],
        ["刪除", "使用者可刪除已保存的單次移動記錄。", "確認後刪除該路線與所有位置點。"],
    ],
    [1.3, 3.05, 2.33],
    8.8,
)
add_section("6.4 表單欄位與驗證", 2)
add_table(
    ["欄位", "規則", "錯誤／備註"],
    [
        ["金額", "必填；TWD 整數；大於 0。", "輸入框使用數字鍵盤；錯誤時阻止儲存。"],
        ["消費時間", "必填；預設目前時間；可修改。", "使用 Asia/Taipei 時區呈現。"],
        ["分類", "必填；預設分類或自訂分類。", "未知商家建議「其他」，使用者可修正。"],
        ["商家與地點", "選填；只儲存已確認的 Places 商家或手動選點。", "不保存連續座標或未確認的目前位置。"],
        ["備註", "選填；最多 500 個字元。", "超出字數時顯示限制，不截斷已輸入文字。"],
    ],
    [1.4, 3.2, 2.08],
    9,
)

# 7 Data model
add_section("7. 資料結構")
add_body("Firestore 採每位使用者一個根文件及其子集合。前端不得接受使用者自行指定其他 uid 作為存取目標。金額使用整數 TWD 儲存，不以浮點數計算。")
add_section("7.1 集合路徑", 2)
add_table(
    ["路徑", "用途", "主要欄位"],
    [
        ["users/{uid}", "個人偏好", "displayName、currency、locationAssistEnabled、createdAt、updatedAt"],
        ["users/{uid}/categories/{categoryId}", "使用者分類", "name、isDefault、isActive、sortOrder、createdAt、updatedAt"],
        ["users/{uid}/expenses/{expenseId}", "消費紀錄", "amount、currency、occurredAt、categoryId、merchantName、placeId、location、note、createdAt、updatedAt"],
        ["users/{uid}/movementSessions/{sessionId}", "移動記錄摘要", "activityType、status、startedAt、endedAt、durationSeconds、distanceMeters、pointCount、createdAt、updatedAt"],
        ["users/{uid}/movementSessions/{sessionId}/points/{pointId}", "單次路線位置點", "sequence、location、recordedAt、accuracyMeters"],
    ],
    [2.65, 1.35, 2.68],
    8.8,
)
add_section("7.2 消費欄位定義", 2)
expense_fields = [
    ["amount", "number / integer", "必填；> 0；新台幣整數元。"],
    ["currency", "string", "必填；首版固定 TWD。"],
    ["occurredAt", "Timestamp", "必填；消費發生時間，以 UTC 儲存、Asia/Taipei 顯示。"],
    ["categoryId", "string", "必填；必須指向同一 uid 下的有效分類。"],
    ["merchantName", "string | null", "選填；使用者確認後的商家名稱。"],
    ["placeId", "string | null", "選填；Google Places ID，只有選取 Places 結果時保存。"],
    ["location", "GeoPoint | null", "選填；只保存已確認商家或手動選點座標。"],
    ["note", "string | null", "選填；最多 500 字。"],
    ["createdAt", "Timestamp", "必填；由伺服器時間戳記建立。"],
    ["updatedAt", "Timestamp", "必填；建立或每次編輯時更新。"],
]
add_table(["欄位", "型別", "限制與語意"], expense_fields, [1.4, 1.65, 3.63], 8.8)
add_section("7.3 移動記錄與位置點欄位", 2)
add_table(
    ["欄位", "型別", "限制與語意"],
    [
        ["activityType", "string", "必填；commute 或 personal。"],
        ["status", "string", "recording、completed 或 interrupted；背景中斷時標示 interrupted。"],
        ["startedAt / endedAt", "Timestamp", "startedAt 必填；結束或恢復時寫 endedAt。以 UTC 儲存、Asia/Taipei 顯示。"],
        ["durationSeconds", "number / integer", "完成後依有效記錄起訖計算；非負整數。"],
        ["distanceMeters", "number", "完成後依有效位置點計算；以公尺儲存，畫面轉換為公里。"],
        ["location / recordedAt", "GeoPoint / Timestamp", "每個 points 子文件必填；記錄時間以 UTC 儲存。"],
        ["accuracyMeters / sequence", "number / integer", "每點保存瀏覽器回報精度與路線順序；精度大於 100 公尺的點不計入里程。"],
    ],
    [1.55, 1.7, 3.43],
    8.6,
)
add_body("位置點由前端依瀏覽器 Geolocation API 回報取樣。計算里程時使用相鄰有效點的 Haversine 球面距離總和；精度不佳與不合理跳點須排除。前景記錄期間每 10 個有效點或每 30 秒（先到者）批次寫入 Firestore；切到背景前盡力送出暫存點，若失敗須提示未同步。畫面須標示里程為 GPS 取樣估算值，可能受訊號遮蔽及取樣頻率影響，不等同實際道路里程。")
add_section("7.4 分類欄位與索引", 2)
add_body("分類文件包含 name、isDefault、isActive、sortOrder、createdAt、updatedAt。分類由帳號隔離；預設分類在首次登入時建立。若多端首次登入同時建立，使用交易或存在性檢查避免重複。")
add_body("建議複合索引：expenses 的 occurredAt 降冪、categoryId + occurredAt 降冪、placeId + occurredAt 降冪；movementSessions 的 startedAt 降冪、activityType + startedAt 降冪。實際部署時依 Firestore 查詢錯誤提示建立所需複合索引。")
add_section("7.5 查詢邊界", 2)
add_bullet("週區間：星期一 00:00 至下一個星期一 00:00，不含結束時間點。")
add_bullet("自訂日期：起日 00:00 包含；迄日之後一日 00:00 作為查詢上界。")
add_bullet("地圖及統計僅讀取所選期間內、未刪除且具有效分類的消費。無座標紀錄納入金額統計，但不產生地圖標記。")
add_bullet("移動公里統計使用 Asia/Taipei 的週／月／自訂區間，只加總所選期間內已完成且含有效位置點的移動記錄；通勤與個人移動分開呈現。")

# 8 Technical architecture
add_section("8. 技術架構與部署")
add_table(
    ["層次", "技術", "責任"],
    [
        ["前端", "HTML、CSS、JavaScript ES modules", "響應式畫面、表單驗證、導覽、Firebase Web SDK 呼叫。"],
        ["身分驗證", "Firebase Authentication", "Google OAuth 登入、登出、登入狀態管理。"],
        ["定位", "瀏覽器 Geolocation API", "使用者手動開始後，在記錄頁前景取得移動位置點；不承諾背景定位。"],
        ["資料庫", "Cloud Firestore", "個人資料、分類、消費紀錄、移動記錄及路線點；跨裝置同步。"],
        ["地圖與商家", "Google Maps JavaScript API、Places", "商家搜尋、消費地點及已保存移動路線顯示。"],
        ["版本控制", "GitHub", "原始碼、提交紀錄、README、發布來源。"],
        ["靜態代管", "GitHub Pages", "HTTPS 靜態網站；不承載伺服器端程式。"],
    ],
    [1.25, 2.35, 3.08],
    8.8,
)
add_section("8.1 資料流", 2)
add_number("使用者瀏覽器載入 GitHub Pages 上的 HTML、CSS、JavaScript。")
add_number("前端透過 Firebase Web SDK 使用 Google 登入，並帶 Firebase Auth 身分讀寫 Firestore。")
add_number("Firestore Security Rules 驗證登入 UID 與目標資料路徑相同，拒絕跨帳號讀寫。")
add_number("新增消費時只依使用者操作取得一次位置；記錄移動時，只有使用者按下開始且頁面保持前景，前端才呼叫 Geolocation watchPosition。")
add_number("有效路線點寫入登入者自己的 movementSessions 子集合；地圖以 Google Maps JavaScript API 繪製已保存路線，前端依有效點計算距離。")
add_section("8.2 金鑰與安全設定", 2)
for item in [
    "Firebase Web API 設定值會出現在前端，不能視為秘密；真正的資料安全由 Firebase Authentication 與 Firestore Security Rules 執行。",
    "Google Maps API key 使用 HTTP referrer 限制 GitHub Pages 網域，並限制可呼叫的 Maps / Places API；設定配額與帳務通知。",
    "移動軌跡屬敏感位置資料；Firestore Rules 必須驗證 session 與 points 子集合均屬於登入 UID。Firestore 不會自動連帶刪除子集合；刪除路線時須分批刪除 points 文件，全部成功後再刪除 session，失敗時保留狀態並可重試。",
    "不得把 Firebase service account、OAuth client secret 或其他伺服器秘密提交到 GitHub 或前端程式。",
    "若未來需要伺服器專用秘密或受保護的代理服務，才評估 Firebase Cloud Functions；不屬首版必備元件。",
    "Firebase 授權網域加入正式 GitHub Pages host；Google OAuth 的 JavaScript origin 與 Firebase 回呼 URI 按實際 Firebase 專案設定。",
]:
    add_bullet(item)
add_section("8.3 GitHub Pages 發布", 2)
add_table(
    ["步驟", "規格"],
    [
        ["原始碼", "建立 GitHub repository；主分支保存可發布版本；不要提交私密金鑰或使用者資料。"],
        ["建置", "原生 HTML/CSS/JS 不需伺服器建置；若有 bundler，使用 GitHub Actions 產生靜態 dist。"],
        ["發布", "使用 GitHub Pages 部署 artifact 或指定目錄；處理 repository path base URL 與 SPA 路由回退。"],
        ["驗證", "發布後確認 HTTPS、Google 登入、Firestore Rules、Maps API 網域限制、移動記錄權限／前景中斷及手機版排版。"],
    ],
    [1.2, 5.48],
    9,
)

# 9 Non-functional
add_section("9. 非功能需求")
add_table(
    ["類別", "規格"],
    [
        ["隱私", "記帳定位只依操作取一次位置；移動軌跡只有使用者明確開始時收集，且僅限頁面前景。無背景或全天候追蹤；使用者可停止、放棄及刪除自己的路線。"],
        ["授權", "Firestore 每筆個人資料須由登入 UID 擁有；未登入和跨 UID 查詢一律拒絕。"],
        ["輸入安全", "前端與 Security Rules 驗證金額、字串長度、分類歸屬與時間欄位；顯示使用者文字時避免 HTML 注入。"],
        ["響應式", "支援 320 px 以上手機版及桌面版；不得出現必要操作水平溢出或被底部導覽遮住。"],
        ["可及性", "原生表單標籤、鍵盤可操作、焦點可見、錯誤訊息可被輔助科技讀取；顏色不是唯一辨識方式。"],
        ["效能", "不預載定位或 Places；首頁只載入所需期間摘要及分頁紀錄；路線點批次同步，查詢依日期與移動類型限制範圍。"],
        ["可用性", "外部地圖服務失敗不得阻塞無地點記帳；定位或 Firestore 失敗時明確提示，保留可重試狀態，不得顯示未保存路線為已完成。"],
        ["瀏覽器", "支援目前版本 Chrome、Edge、Safari、Firefox；使用 HTTPS 與 Geolocation API。瀏覽器、省電模式及系統可能暫停背景頁面，因此移動記錄限前景使用。"],
    ],
    [1.3, 5.38],
    8.9,
)

# 10 Acceptance
add_section("10. 驗收條件")
add_body("下列項目均為首版驗收門檻。涉及外部網路服務的測試須記錄瀏覽器、網路狀態及 Google Maps API 回應狀態。")
acceptance = [
    ["AC-01", "Google 登入", "有效 Google 帳號可登入並到達首頁；取消登入或未登入時無法開啟私人資料。"],
    ["AC-02", "資料隔離", "使用者 A 不能讀取、修改或刪除使用者 B 的消費與分類；手動改變 Firestore 路徑仍被規則拒絕。"],
    ["AC-03", "預設分類", "首次登入建立八項預設分類；重複登入不產生重複分類。"],
    ["AC-04", "新增必填欄位", "金額空白、非整數或小於等於 0 時無法儲存並顯示欄位訊息。"],
    ["AC-05", "時間預設", "新增表單預填目前時間；修改時間後，列表及統計以修改後時間歸檔。"],
    ["AC-06", "位置確認", "未選取候選商家或手動選點前不保存座標；選取後商家名稱與座標相符。"],
    ["AC-07", "定位隱私", "頁面載入及背景閒置不觸發定位；只有使用者點選定位輔助才請求位置。"],
    ["AC-08", "地點可略過", "定位拒絕、Places 無結果或 Maps API 失敗時，輸入金額、時間與分類仍可儲存，且 location 為 null。"],
    ["AC-09", "分類修正", "使用者可將系統建議分類改為另一分類；儲存後列表、地圖明細與分析均使用確認後分類。"],
    ["AC-10", "自訂分類", "可新增與重新命名自訂分類；使用中分類不能直接刪除；封存後歷史紀錄仍可顯示。"],
    ["AC-11", "消費編輯", "編輯本人紀錄後，updatedAt 更新，金額與分類統計重新計算。"],
    ["AC-12", "消費刪除", "刪除操作先顯示確認；取消則資料保留，確認則資料永久刪除且統計與列表同步更新。"],
    ["AC-13", "日期範圍", "週以星期一為起始；月依 Asia/Taipei 月份；自訂起迄日均納入，非法日期順序會被拒絕。"],
    ["AC-14", "分析正確", "給定測試資料時，總額等於期間內明細金額加總；分類金額加總等於總額；占比總和為 100%（允許四捨五入誤差）。"],
    ["AC-15", "地圖正確", "地圖僅顯示所選期間且具有已確認座標的紀錄；無座標紀錄不產生標記，但仍計入支出統計。"],
    ["AC-16", "跨裝置同步", "同一帳號在兩個瀏覽器新增或編輯紀錄後，另一端重新載入可取得相同資料。"],
    ["AC-17", "GitHub Pages", "主分支發布後網站可透過 HTTPS 載入；登入網域、Firestore 與地圖 API 限制符合正式網址。"],
    ["AC-18", "響應式與操作", "在 320 px 手機寬度及桌面視窗下，新增、查詢、分析主要操作無遮擋、重疊或水平溢出。"],
    ["AC-19", "記帳速度目標", "典型快速路徑（已登入、無地點、填金額並使用預設時間與分類）以 5 次操作以內完成；使用者測試目標為 10 秒內完成，不含登入、定位等待與外部 API 延遲。"],
    ["AC-20", "移動記錄授權", "載入頁面及未開始記錄時不請求移動定位；只有使用者選擇類型並按「開始記錄」後才請求權限。拒絕權限時不建立有效路線，且消費記帳仍可正常使用。"],
    ["AC-21", "前景追蹤限制", "移動記錄進入前景後才接收位置點；頁面變為 hidden 時停止定位監聽並提示中斷，恢復後由使用者決定繼續或結束。背景或關閉期間不產生位置點。"],
    ["AC-22", "位置點品質", "每個已保存位置點包含座標、時間、順序及精度；精度大於 100 公尺的點不計入距離，推算速度超過 200 公里／小時的跳點區段不計入。"],
    ["AC-23", "距離計算", "完成路線的距離等於相鄰有效點 Haversine 距離總和；公里顯示四捨五入至小數點後兩位，沒有足夠有效點時顯示無法計算而非 0 公里。"],
    ["AC-24", "路線與期間統計", "保存後地圖顯示本次路線；週、月及自訂期間的通勤與個人移動公里／次數均只加總期間內有效完成的記錄。"],
    ["AC-25", "移動資料隔離與刪除", "使用者只能讀寫自己的 session 與 points；刪除一次路線後，其摘要與所有位置點均消失，其他帳號無法讀取或修改。"],
    ["AC-26", "移動記錄錯誤處理", "定位逾時、精度不足、網路或 Firestore 寫入失敗時顯示狀態與重試／放棄選項；不得將未完成或未同步路線列為已保存。"],
]
add_table(["驗收 ID", "情境", "通過條件"], acceptance, [0.85, 1.35, 4.48], 8.45)

# 11 Traceability
add_section("11. 需求追溯")
add_table(
    ["需求來源", "本規格對應", "驗收"],
    [
        ["需求定義 §1-§3：記錄消費地點、使用者及痛點", "§3、§4、§5、§6", "AC-04 至 AC-09"],
        ["需求定義 §5、§8：系統建議分類、地圖、帳號與修改", "§4、§6、§7", "AC-01、AC-06、AC-09、AC-11"],
        ["需求定義 §9：記帳速度與地點回顧", "§9、§10", "AC-14、AC-15、AC-19"],
        ["需求定義 §3、§5、§8：GPS 個人／通勤軌跡與公里統計", "§3、§4、§5、§6、§7、§8、§9", "AC-20 至 AC-26；限使用者手動啟動的前景記錄"],
        ["原版規劃 §2-§3：地點可空、手動選點、週/月/自訂", "§4、§5、§7", "AC-05 至 AC-08、AC-13"],
        ["原版規劃 §5-§6：Firebase、帳號隔離與定位隱私", "§8、§9", "AC-01、AC-02、AC-07"],
        ["課程技術指定：Web、Firebase、GitHub Pages、GitHub", "§2.1、§8", "AC-17、AC-18"],
    ],
    [2.28, 2.2, 2.2],
    8.8,
)
doc.core_properties.title = "個人生活地點紀錄與記帳管理系統 最終系統規格書"
doc.core_properties.subject = "Web Application 系統規格與驗收條件"
doc.core_properties.author = "Project B"
doc.core_properties.keywords = "Web Application, Firebase, Firestore, Google Authentication, GitHub Pages"
doc.save(DEST)
print(DEST)
