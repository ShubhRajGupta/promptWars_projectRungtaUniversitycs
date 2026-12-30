# Saathi.Ai — Minor Project Report (LaTeX / Overleaf Package)

Complete 40-page CSVTU / Rungta College of Engineering & Technology (RCET) formatted Minor Project Report written in modular LaTeX.

## Quick Upload to Overleaf

1. Download or zip the entire `report/` folder.
2. In Overleaf, click **New Project → Upload Project** and select the zip file.
3. Set **Main document** to `main.tex` and **Compiler** to **pdfLaTeX**.
4. Click **Recompile** twice so the Table of Contents, List of Tables, List of Figures, and cross-references resolve cleanly.

## Switching to Native TrueType Times New Roman (XeLaTeX)

If your department requires embedded system `Times New Roman` instead of the metric-identical `newtxtext`/`newtxmath` clone:
1. Open `preamble.tex`.
2. Comment out `\usepackage{newtxtext}` and `\usepackage{newtxmath}`.
3. Uncomment `\usepackage{fontspec}` and `\setmainfont{Times New Roman}`.
4. Switch Overleaf compiler to **XeLaTeX**.

## Formatting Compliance Checklist

- **Paper Size**: A4 (`210 mm × 297 mm`), single-sided, black ink.
- **Margins**: `1.3"` left, `1.0"` right, `1.0"` top, `1.0"` bottom, `0"` gutter.
- **Page Border**: Clean `0.6pt` solid black rectangular frame on every page.
- **Typography**: Times New Roman (`newtxtext`), `12pt` body at `1.5` line spacing; single spacing for Abstract, tables, footnotes, long quotes, bibliography, and listings.
- **Headings**: `14pt` uppercase bold chapter titles; `14pt` small-caps section/subsection/subsubsection headings (`4.1`, `4.1.1`, `4.1.1.1`, etc.).
- **Numbering**: Chapter-prefixed Arabic numbering for tables (`2.1`, `5.1`), figures (`1.1`, `4.1`, captions below), and right-aligned parenthesized equations (`(4.1)`, `(5.1)`).
- **Front Matter**: Abstract (`i`), List of Tables (`ii`), List of Figures (`iii`), List of Abbreviations (`iv`), Table of Contents. *(Cover page, Declaration, Certificates, and Acknowledgements intentionally omitted.)*
- **End Matter**: Annexure (Certificates of Publications), numbered `[1]`, `[2]` Bibliography, and Appendix (code listings, datasheets, API contracts, papers placeholder).

## Adding Publication Certificates or Full Papers

Uncomment the `\includepdf[pages=-]{...}` lines inside `endmatter/annexure.tex` or `endmatter/appendix.tex` after uploading your signed PDF scans into `report/`.
