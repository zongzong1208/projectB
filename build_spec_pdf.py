from html import escape
from pathlib import Path
from docx import Document
from docx.text.paragraph import Paragraph
from docx.table import Table
from docx.oxml.ns import qn

docx_path = Path(r"C:\Users\USER\Desktop\projectB\deliverables\個人生活地點紀錄與記帳管理系統_最終系統規格書.docx")
html_path = Path(r"C:\Users\USER\.codex\visualizations\2026\11\27\01a21af6-db31-7ff1-befd-e9e1b67db169\final_spec_print.html")
doc = Document(str(docx_path))


def run_html(run):
    text = escape(run.text or "").replace("\n", "<br>")
    if run.bold:
        text = f"<strong>{text}</strong>"
    if run.italic:
        text = f"<em>{text}</em>"
    return text


def paragraph_html(p):
    content = "".join(run_html(run) for run in p.runs)
    if not content:
        content = escape(p.text or "").replace("\n", "<br>")
    style = p.style.name if p.style else "Normal"
    classes = {
        "Title": "title",
        "Subtitle": "subtitle",
        "Heading 1": "h1",
        "Heading 2": "h2",
        "Heading 3": "h3",
        "List Bullet": "list-item",
        "List Number": "list-item",
    }
    cls = classes.get(style, "body")
    align = p.alignment
    align_css = ""
    if align == 1:
        align_css = ' style="text-align:center"'
    elif align == 2:
        align_css = ' style="text-align:right"'
    return f'<p class="{cls}"{align_css}>{content}</p>'


def cell_fill(cell):
    shd = cell._tc.get_or_add_tcPr().find(qn("w:shd"))
    return shd.get(qn("w:fill")) if shd is not None else None


def has_header_row(row):
    tr_pr = row._tr.trPr
    return tr_pr is not None and tr_pr.find(qn("w:tblHeader")) is not None


def table_html(table):
    widths = []
    grid = table._tbl.tblGrid
    if grid is not None:
        for col in grid.gridCol_lst:
            raw = col.get(qn("w:w"))
            widths.append(int(raw) if raw else 0)
    total = sum(widths) or len(table.columns)
    cols = "".join(
        f'<col style="width:{(w / total) * 100:.2f}%">'
        for w in (widths if widths else [1] * len(table.columns))
    )
    out = [f'<table><colgroup>{cols}</colgroup>']
    in_head = False
    in_body = False
    if not any(has_header_row(row) for row in table.rows):
        out.append("<tbody>")
        in_body = True
    for ri, row in enumerate(table.rows):
        header = has_header_row(row)
        if header and not in_head:
            out.append("<thead>")
            in_head = True
        elif not header and in_head:
            out.append("</thead><tbody>")
            in_head = False
            in_body = True
        out.append("<tr>")
        for cell in row.cells:
            tag = "th" if header else "td"
            fill = cell_fill(cell)
            style = f' style="background-color:#{fill}"' if fill else ""
            paras = "".join(paragraph_html(p) for p in cell.paragraphs if p.text or p.runs)
            out.append(f"<{tag}{style}>{paras}</{tag}>")
        out.append("</tr>")
    if in_head:
        out.append("</thead><tbody>")
        in_body = True
    if in_body:
        out.append("</tbody>")
    out.append("</table>")
    return "".join(out)


parts = []
cover_parts = []
body_parts = []
is_cover = True
list_kind = None


def close_list(target):
    if target:
        target.append("</ol>" if list_kind == "number" else "</ul>")


for child in doc._element.body.iterchildren():
    if child.tag.endswith("}p"):
        p = Paragraph(child, doc)
        page_break = any(
            node.tag == qn("w:br") and node.get(qn("w:type")) == "page"
            for node in p._p.iter()
        )
        if page_break:
            if list_kind:
                close_list(cover_parts if is_cover else body_parts)
                list_kind = None
            is_cover = False
            continue
        target = cover_parts if is_cover else body_parts
        style_name = p.style.name if p.style else "Normal"
        kind = "number" if style_name == "List Number" else "bullet" if style_name == "List Bullet" else None
        if kind:
            if list_kind != kind:
                if list_kind:
                    close_list(target)
                target.append("<ol>" if kind == "number" else "<ul>")
                list_kind = kind
            content = "".join(run_html(run) for run in p.runs) or escape(p.text)
            target.append(f"<li>{content}</li>")
        else:
            if list_kind:
                close_list(target)
                list_kind = None
            target.append(paragraph_html(p))
    elif child.tag.endswith("}tbl"):
        target = cover_parts if is_cover else body_parts
        if list_kind:
            close_list(target)
            list_kind = None
        table = Table(child, doc)
        target.append(table_html(table))
if list_kind:
    close_list(body_parts)

html_doc = """<!doctype html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>個人生活地點紀錄與記帳管理系統 - 最終系統規格書</title>
<style>
@page { size: A4 portrait; margin: 19mm 20mm 18mm; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; color: #17362d; background: #fff; font-family: "Microsoft JhengHei", sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-size: 10.5pt; line-height: 1.24; }
.cover { min-height: 260mm; page-break-after: always; break-after: page; padding: 16mm 14mm 12mm; background: #f4f7f4; display: flex; flex-direction: column; }
.cover .title { margin-top: 15mm; }
.title { margin: 0 0 8pt; font-size: 25pt; line-height: 1.35; font-weight: 700; color: #17362d; }
.subtitle { margin: 0 0 24pt; font-size: 14pt; color: #5f7469; }
.h1 { margin: 16pt 0 6pt; font-size: 16pt; line-height: 1.3; font-weight: 700; color: #176b52; break-after: avoid; }
.h2 { margin: 11pt 0 5pt; font-size: 12.5pt; font-weight: 700; color: #176b52; break-after: avoid; }
.h3 { margin: 9pt 0 4pt; font-size: 11pt; font-weight: 700; color: #17362d; break-after: avoid; }
.body { margin: 0 0 5pt; line-height: 1.28; }
.cover .body { margin-top: auto; color: #5f7469; }
ul, ol { margin: 2pt 0 6pt 18pt; padding-left: 12pt; }
li { margin: 0 0 3pt; padding-left: 2pt; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; margin: 5pt 0 9pt; font-size: 9pt; line-height: 1.18; break-inside: auto; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th, td { border: 0.5pt solid #d6e1d9; padding: 5pt 5.5pt; vertical-align: top; overflow-wrap: anywhere; }
th { background: #176b52; color: #fff; text-align: left; font-weight: 700; }
th p, td p { margin: 0 0 2pt; font-size: inherit; line-height: inherit; }
td p:last-child, th p:last-child { margin-bottom: 0; }
.cover table { margin-top: 4pt; }
.cover table td:first-child { background: #eaf2ec; font-weight: 700; }
.cover table th { background: #176b52; }
.body-doc { padding-bottom: 2mm; }
</style>
</head>
<body>
<div class="cover">
""" + "".join(cover_parts) + """
</div>
<main class="body-doc">
""" + "".join(body_parts) + """
</main>
</body>
</html>"""
html_path.write_text(html_doc, encoding="utf-8")
print(html_path)
