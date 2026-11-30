"""Verify reviewed reference SQL against PostgreSQL and export Task 1 evidence.
Run from the project root: python -m benchmarks.prepare
"""
import csv
import hashlib
import html
import json
import re
from collections import Counter
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path

from app.database import get_connection

ROOT = Path(__file__).resolve().parent.parent
PRIVATE = ROOT / 'benchmarks' / 'private'


def load_json(path):
    return json.loads(path.read_text(encoding='utf-8'), parse_float=Decimal)


def json_value(value):
    if isinstance(value, Decimal):
        # This benchmark has monetary outputs rounded to two decimal places.
        return float(value)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, (bytes, memoryview)):
        return bytes(value).hex()
    raise TypeError(f'Unsupported value: {type(value)}')


def write_json(path, value):
    path.write_text(json.dumps(value, default=json_value, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def normalize(value):
    if isinstance(value, (Decimal, int, float)) and not isinstance(value, bool):
        return Decimal(str(value))
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    if isinstance(value, (bytes, memoryview)):
        return bytes(value).hex()
    return value


def comparable(rows, ordered):
    values = [tuple(normalize(v) for v in row) for row in rows]
    return values if ordered else Counter(values)


def display(value):
    if value is None:
        return 'NULL'
    return str(normalize(value))


def export_csv(path, columns, rows):
    with path.open('w', encoding='utf-8', newline='') as file:
        writer = csv.writer(file)
        writer.writerow(columns)
        writer.writerows([r'\N' if v is None else display(v) for v in row] for row in rows)


def render_report(path, items, db_version, seed_hash):
    esc = lambda x: html.escape(str(x))
    sections = []
    for item in items:
        result = item['expected_result']
        rows = result['rows']
        # Vertical layout stays readable even for SELECT * with many columns.
        previews = []
        for index, row in enumerate(rows[:3], 1):
            cells = []
            for col, value in zip(result['columns'], row):
                text = display(value)
                if len(text) > 140:
                    text = text[:140] + '… [truncated in preview]'
                cells.append(f'<tr><th>{esc(col)}</th><td>{esc(text)}</td></tr>')
            previews.append(f'<div class="sample"><b>Row {index}</b><table>{"".join(cells)}</table></div>')
        sql = re.sub(r' (LEFT JOIN|JOIN|FROM|ON|GROUP BY|ORDER BY|WHERE|HAVING) ', r'\n\1 ', item['expected_sql'])
        qid = item['id']
        sections.append(f'<section><h2>{esc(qid)}. {esc(item["question"])}</h2><p><b>Reference SQL</b></p><pre>{esc(sql)}</pre><p><b>Explanation:</b> {esc(item["explanation"])}</p><p><b>Interpretation:</b> {esc(item["interpretation"])}</p><p><b>PostgreSQL result:</b> {len(rows)} row(s). Showing {min(3,len(rows))}. <a href="csv/{esc(qid)}.csv">Full CSV export</a>.</p>{"".join(previews)}</section>')
    document = '''<!doctype html><html lang="en"><meta charset="utf-8"><title>Task 1 — SQL Benchmark</title><style>
    body{font:12px Arial,sans-serif;color:#111;background:white;max-width:850px;margin:30px auto;padding:0 15px;line-height:1.45}h1{font-size:24px}h2{font-size:16px;border-bottom:1px solid #aaa;padding-bottom:5px}section{margin:25px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#f5f5f5;padding:10px;font-size:11px}table{border-collapse:collapse;width:100%;table-layout:fixed;margin:5px 0 10px}th,td{text-align:left;border:1px solid #bbb;padding:4px;overflow-wrap:anywhere;vertical-align:top}th{width:34%;font-weight:600} .sample{break-inside:avoid}a{color:#111} @media print{body{margin:0;padding:0}h2{break-after:avoid}pre{break-inside:avoid}section{break-before:page}section:first-of-type{break-before:auto}} </style><body>'''
    document += f'<h1>Task 1: SQL Benchmark Dataset</h1><p>Classic Models · {len(items)} reference questions · PostgreSQL execution evidence</p><p>Database: {esc(db_version)}<br>Seed SHA-256: {esc(seed_hash)}</p><p>All reference queries executed successfully and matched the provisional snapshots. Student must review SQL semantics and interpretations before submission. CSV exports contain complete results; previews may shorten long text. In CSV, \\N represents SQL NULL. Row order is not required by these questions.</p>'
    path.write_text(document + ''.join(sections) + '</body></html>', encoding='utf-8')


def main():
    reference = load_json(PRIVATE / 'reference.json')
    metadata = load_json(PRIVATE / 'metadata.json')
    explanations = load_json(PRIVATE / 'explanations.json')
    with (PRIVATE / 'questions.csv').open(encoding='utf-8-sig', newline='') as file:
        questions = [row['question'] for row in csv.DictReader(file)]
    if len(reference) != 50 or questions != [item['question'] for item in reference]:
        raise ValueError('Reference questions do not match the original 50-question CSV.')
    if len({item['id'] for item in reference}) != 50:
        raise ValueError('Duplicate question IDs.')
    seed_hash = hashlib.sha256((ROOT / 'data' / 'seed.sql').read_bytes()).hexdigest()
    if seed_hash != metadata['seed_sha256']:
        raise ValueError('Seed file checksum differs from the reference dataset.')

    run_id = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
    output = PRIVATE / 'results' / run_id
    (output / 'csv').mkdir(parents=True)
    verified, checks = [], []
    with get_connection() as conn:
        user, version = conn.execute('SELECT current_user, version()').fetchone()
        counts = {}
        for table in metadata['table_counts']:
            # Table names come from our trusted local reference metadata, not the LLM.
            from psycopg import sql
            counts[table] = conn.execute(sql.SQL('SELECT COUNT(*) FROM {}').format(sql.Identifier(table))).fetchone()[0]
        if counts != metadata['table_counts']:
            raise ValueError(f'Seeded database counts differ: {counts}')
        print(f'Connected as {user}; seed table counts verified.')

    for item in reference:
        qid = item['id']
        try:
            # A separate read-only connection prevents a failed query from poisoning the next one.
            with get_connection() as conn:
                cur = conn.execute(item['expected_sql'])
                columns = [col.name for col in cur.description]
                rows = cur.fetchall()
            expected = item['expected_result']
            ok = columns == expected['columns'] and comparable(rows, item['ordered']) == comparable(expected['rows'], item['ordered'])
            export_csv(output / 'csv' / f'{qid}.csv', columns, rows)
            checks.append({'id': qid, 'status': 'PASS' if ok else 'MISMATCH', 'row_count': len(rows)})
            if ok:
                verified.append({**item, 'explanation': explanations[qid], 'expected_result': {'columns': columns, 'rows': rows}})
            print(f'{qid}: {checks[-1]["status"]} ({len(rows)} rows)')
        except Exception as exc:
            checks.append({'id': qid, 'status': 'ERROR', 'error': str(exc)})
            print(f'{qid}: ERROR — {exc}')

    write_json(output / 'verification.json', {'database': version, 'database_user': user, 'seed_sha256': seed_hash, 'table_counts': counts, 'passed': len(verified), 'total': len(reference), 'checks': checks})
    print(f'\n{len(verified)}/{len(reference)} reference queries matched.\nOutput: {output}')
    if len(verified) != len(reference):
        print('Review mismatches/errors. No verified benchmark or submission report was produced.')
        return 1
    write_json(output / 'benchmark.json', verified)
    render_report(output / 'task1_benchmark.html', verified, version, seed_hash)
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
