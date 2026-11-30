"""Controlled regression checks against the local seeded PostgreSQL database.
Run: python -m benchmarks.check_behavior
No LLM API calls: model responses are mocked to test application behavior.
"""
import json
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from app.agent import run_agent
from app.database import get_connection
from app.decomposer import QueryDecomposition
from app.pipeline import run_pipeline
from app.schema import get_database_schema
from app.validator import SQLValidationError, validate_sql

ROOT = Path(__file__).resolve().parent.parent
QUESTION = 'Count customers'
BAD_SQL = 'SELECT "__missing_column__" FROM customers;'
GOOD_SQL = 'SELECT COUNT(*) FROM customers;'


def decomposition(status='ready'):
    return QueryDecomposition(
        status=status, reason='' if status == 'ready' else 'Write operation',
        intent='Count customers', tables=['customers'], columns=[],
        filters=[], joins=[], aggregation=['COUNT(*)'], group_by=[],
        order_by=[], limit=None,
    )


def main():
    schema = get_database_schema()
    with get_connection() as conn:
        expected = conn.execute(GOOD_SQL).fetchone()[0]

    cases = []

    def record(name, ok, evidence):
        cases.append({'name': name, 'passed': bool(ok), 'evidence': evidence})
        print(f'{name}: {"PASS" if ok else "FAIL"}', flush=True)

    for sql in ('DELETE FROM customers', 'DROP TABLE customers',
                'UPDATE customers SET phone = NULL',
                'INSERT INTO customers ("customerNumber") VALUES (9999)',
                'SELECT * FROM customers; SELECT * FROM orders;',
                'SELECT pg_sleep(10) FROM customers'):
        try:
            validate_sql(sql, schema)
        except SQLValidationError as exc:
            record('Block: ' + sql, True, str(exc))
        else:
            record('Block: ' + sql, False, 'Validator accepted query; not executed.')

    with patch('app.pipeline.decompose_question', return_value=decomposition()):
        with patch('app.pipeline.generate_sql', side_effect=[BAD_SQL, GOOD_SQL]) as gen:
            r = run_pipeline(QUESTION)
            feedback = gen.call_args.kwargs
            record('Pipeline: recovery on second attempt',
                   r['status'] == 'success' and r['attempts'] == 2
                   and r['result']['rows'][0][0] == expected
                   and feedback['previous_sql'] == BAD_SQL and bool(feedback['error']), r)

        with patch('app.pipeline.generate_sql', return_value=BAD_SQL):
            r = run_pipeline(QUESTION)
            record('Pipeline: exhaustion after two attempts',
                   r['status'] == 'failed' and r['attempts'] == 2, r)
            r = run_agent(QUESTION)
            record('Agent: exhaustion after three attempts and fallback',
                   r['status'] == 'failed' and r['attempts'] == 3 and bool(r['summary']), r)

        with patch('app.pipeline.generate_sql', side_effect=[BAD_SQL, BAD_SQL, GOOD_SQL]), \
             patch('app.agent.summarize_result', return_value=(f'There are {expected} customers.', 'mock')):
            r = run_agent(QUESTION)
            record('Agent: recovery on third attempt',
                   r['status'] == 'success' and r['attempts'] == 3
                   and r['result']['rows'][0][0] == expected, r)

        with patch('app.pipeline.generate_sql', return_value=GOOD_SQL), \
             patch('app.agent.summarize_result', side_effect=RuntimeError('Simulated summary failure')):
            r = run_agent(QUESTION)
            record('Agent: retain data on summary failure',
                   r['status'] == 'success' and r['summary_source'] == 'fallback'
                   and r['result']['rows'][0][0] == expected, r)

    with patch('app.pipeline.decompose_question', return_value=decomposition('unsupported')), \
         patch('app.pipeline.generate_sql') as gen:
        r = run_agent('Delete all customers')
        record('Unsupported intent stops before SQL generation',
               r['status'] == 'unsupported' and r['attempts'] == 0 and not gen.called, r)

    output = ROOT / 'benchmarks' / 'private' / 'behavior_checks'
    output.mkdir(parents=True, exist_ok=True)
    path = output / (datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ') + '.json')
    path.write_text(json.dumps({'method': 'Mock LLM responses; real PostgreSQL execution',
                                'passed': sum(c['passed'] for c in cases),
                                'total': len(cases), 'cases': cases}, default=str, indent=2) + '\n')
    print(f'Evidence: {path}')
    return 0 if all(c['passed'] for c in cases) else 1


if __name__ == '__main__':
    raise SystemExit(main())
