#!/usr/bin/env python3
"""Reads the seating plan from Excel and writes data.js.

    python3 build.py [plan.xlsx]        (default: plani.xlsx)

Expected layout: a header cell such as "2 – HUBEX + Imazhi" above each table,
with rows of  number | first name | surname  below it.
Only shortened names are written to the site; full names stay in the Excel.
"""
import json, re, sys, unicodedata
from pathlib import Path
import openpyxl

HERE = Path(__file__).resolve().parent
HEADER = re.compile(r"^\s*(\d+)\s*[–—-]\s*(\S.*?)\s*$")


def text(v):
    return " ".join(str(v).split()) if v is not None else ""


def fold(s):
    s = unicodedata.normalize("NFD", s.lower())
    return "".join(c for c in s if not unicodedata.combining(c))


def is_number(v):
    return re.fullmatch(r"\d+(\.0)?", text(v)) is not None


def read_plan(path):
    tables, people = {}, []
    for ws in openpyxl.load_workbook(path, data_only=True):
        for row in ws.iter_rows():
            for cell in row:
                m = HEADER.match(cell.value) if isinstance(cell.value, str) else None
                if not m:
                    continue
                table = int(m[1])
                if table in tables:
                    sys.exit(f"Table {table} appears twice ({ws.title}!{cell.coordinate}).")
                tables[table] = m[2]
                r, c = cell.row + 1, cell.column
                while is_number(ws.cell(r, c).value):
                    first, last = text(ws.cell(r, c + 1).value), text(ws.cell(r, c + 2).value)
                    if first and not last and " " in first:  # full name typed in one cell
                        first, last = first.split(" ", 1)
                    if first:
                        people.append((first, last, table))
                    elif last:
                        sys.exit(f"Row {r} of table {table} has a surname but no first name.")
                    r += 1
    return tables, people


def shorten(first, last, n):
    """Arta Shembulli -> 'Arta S.'; a middle initial is kept: 'Arta M. S.'"""
    if not last:
        return first
    *middle, surname = last.split(" ") if re.match(r"^\w\. ", last) else [last]
    return " ".join([first, *middle, surname[:n] + ("." if n < len(surname) else "")])


def short_names(people):
    out = []
    for i, (first, last, _) in enumerate(people):
        n = 1
        while n < len(last) and any(
            j != i and fold(shorten(f, l, n)) == fold(shorten(first, last, n))
            and fold(l) != fold(last)
            for j, (f, l, _) in enumerate(people)
        ):
            n += 1
        out.append(shorten(first, last, n))
    return out


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "plani.xlsx"
    tables, people = read_plan(src)
    if not people:
        sys.exit("No tables found. Is the layout of the Excel different?")
    # Positions of the tables are drawn in index.html
    if set(tables) != set(range(1, 15)):
        sys.exit(f"Expected tables 1-14, found {sorted(tables)}. Update the map in index.html too.")

    names = short_names(people)
    seen = {}
    for name, (_, _, table) in zip(names, people):
        if fold(name) in seen:
            print(f"WARNING: '{name}' is listed more than once (tables {seen[fold(name)]} and {table}).")
        seen[fold(name)] = table

    data = {
        "tables": tables,
        "people": sorted(([n, p[2]] for n, p in zip(names, people)), key=lambda x: fold(x[0])),
    }
    (HERE / "data.js").write_text(
        "window.PLAN = " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8")
    print(f"OK: {len(people)} people at {len(tables)} tables.")
    longer = [n for n in names if re.search(r" \w{2,}\.$", n)]
    if longer:
        print("Extra letters used for:", ", ".join(longer))


if __name__ == "__main__":
    main()
