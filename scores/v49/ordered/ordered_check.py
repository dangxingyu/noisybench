"""Verify ordered-only rows independently of the four-condition comparison."""
import csv
import json
from collections import Counter, defaultdict
from math import isclose
from pathlib import Path
from statistics import fmean


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as handle:
        yield from csv.DictReader(handle)


def check_retries(folder, index, name, report):
    policy = report['empty_retry']
    require((policy['original_max_tokens'], policy['retry_max_tokens']) == (8192, 32768), 'Wrong limits')
    attempts = [r for r in rows(folder.parents[1] / 'empty-retries.csv') if r['model'] == name]
    keys = {(r['repetition'], r['label']) for r in attempts}
    require(len(keys) == len(attempts) == policy['retried'], 'Missing or duplicate retry')
    require(all(rep in ('1', '2', '3') and k in index for rep, k in keys), 'Unknown trial')
    require(all(r['original_finish'] == 'length' and r['original_empty'] == '1'
                and r['retry_empty'] in ('0', '1') and r['retry_finish'] in ('stop', 'length')
                for r in attempts), 'Ineligible retry')
    require(sum(int(index[k]['skeleton']) for _, k in keys) == policy['skeleton_retried'], 'Wrong subset')
    remaining = [r for r in attempts if r['retry_empty'] == '1']
    require(len(remaining) == policy['remaining_empty'] and
            all(r['valid'] == '0' and float(r['trial_credit']) == 0 for r in remaining), 'Wrong empty score')
    length = policy['original_length'] - len(keys) + sum(r['retry_finish'] == 'length' for r in attempts)
    require(length == report['transport']['length'], 'Truncation count mismatch')


def check_ordered(folder, index, name, model, provider):
    report = json.loads((folder / 'report.json').read_text())
    meta = report['transport']
    require(report['mode'] == 'openrouter-ordered-empty-retry' and
            report['series'] == model + '-high', 'Wrong series')
    check_retries(folder, index, name, report)
    require(meta['provider'] == report['adapter'] == provider and meta['effort'] == 'high', 'Wrong provider')
    require(report['subset'] == 'full' and report['runs'] == 3 and report['checked_controls'] == 2, 'Bad scope')
    require(report['complete_design'] is False and report['all_assigned'] is False, 'Ordered-only design')
    omitted = {(str(z['repetition']), z['label']) for z in report['excluded']}
    require(len(omitted) == report['excluded_trials'] == len(report['excluded']), 'Exclusions')
    require(all(z['arm'] == 'ordered' and z['reason'] in ('upstream_error', 'interrupted', 'missing_accounting')
                for z in report['excluded']), 'Bad exclusion record')
    recovered = {(str(z['repetition']), z['label']) for z in report['recovered']}
    require(len(recovered) == len(report['recovered']) and not (recovered & omitted), 'Invalid recovery')
    require(all(z['arm'] == 'ordered' and z['reason'] in ('upstream_error', 'interrupted', 'missing_accounting')
                and z['label'] in index and z['repetition'] in (1, 2, 3)
                for z in report['recovered']), 'Bad recovery record')
    require(report['scored_trials'] + len(omitted) == 855, 'Incomplete run')
    require((meta['new'], meta['reused'], meta['images']) == (675, 180, 855 * 64), 'Wrong inputs')
    # Use only metric names and labels from a complete public manifest.
    template = {(r['label'], r['metric']) for r in rows(Path(__file__).resolve().parents[1] / 'astra.csv')
                if r['repetition'] == '1' and r['arm'] == 'ordered' and r['rule'] == 'strict'}
    require(len(template) == 483 and {t[0] for t in template} == set(index), 'Incorrect grid')
    grid = {(r, k, metric) for r in ('1', '2', '3') for k, metric in template}
    data = {'strict': {}, 'matched': {}}
    for row in rows(folder / 'credits.csv'):
        rule, label = row['rule'], row['label']
        cell = (row['repetition'], label, row['metric'])
        require(rule in data and row['arm'] == 'ordered' and cell in grid, 'Unexpected record')
        require(cell not in data[rule], 'Repeated record')
        require(all(row[k] == index[label][k] for k in ['question', 'format']), 'Wrong label')
        v = float(row['credit'])
        require(0 <= v <= 1 and (row['status'] == 'ok' or v == 0), 'Bad credit')
        require(row['metric'] != 'exact' or v in (0, 1), 'Invalid exact credit')
        data[rule][cell] = row
    verified = {}
    for rule, table in data.items():
        require(set(table) == grid and set(report[rule]) == {'ordered'}, 'Missing observations')
        ref = report[rule]['ordered']
        require(ref['repeats'] == [1, 2, 3] and ref['assigned'] == 855 and ref['exact_assigned'] == 606,
                'Run count mismatch')
        status, exact = {}, defaultdict(list)
        values = defaultdict(lambda: defaultdict(list))
        for (rep, label, metric), row in table.items():
            require(status.setdefault((rep, label), row['status']) == row['status'], 'Inconsistent status')
            q = row['question']
            values[row['format'], metric][rep, q].append(float(row['credit']))
            if metric == 'exact':
                exact[rep, q].append(float(row['credit']))
        require({k for k, v in status.items() if v == 'excluded'} == omitted, 'Mismatched exclusions')
        require(Counter(status.values()) == Counter(ref['status']) and len(status) == 855, 'Status mismatch')
        require(Counter(map(len, exact.values())) == {1: 486, 4: 30}, 'Missing takes')
        for (fmt, metric), by_question in values.items():
            require(isclose(fmean(map(fmean, by_question.values())), ref['credit_by_format'][fmt][metric],
                            abs_tol=1e-12), 'Inconsistent metric')
        qa = fmean(map(fmean, exact.values()))
        require(isclose(qa, ref['exact_question_macro'], abs_tol=1e-12), 'Incorrect QA')
        verified[rule] = {'scores': [qa]}

    needed = {k for k in grid if index[k[1]]['format'] in ('boxes', 'point_track')}
    scores = defaultdict(list)
    kinds = {}
    for row in rows(folder / 'tracking.csv'):
        label = row['label']
        cell = row['repetition'], label, row['metric']
        require(row['arm'] == 'ordered' and cell in needed, 'Unexpected or duplicate track')
        needed.remove(cell)
        v = float(row['row_credit'])
        strict = float(row['strict_credit'])
        original = data['strict'][cell]
        require(row['format'] == original['format'] and strict == float(original['credit']), 'Track mismatch')
        kind = row['status']
        require(kind in ('strict', 'rows', 'invalid', 'excluded') and kinds.setdefault(cell[:2], kind) == kind,
                'Unknown track format')
        require((kind == 'excluded') == (original['status'] == 'excluded'), 'Wrong tracking exclusion')
        require((kind == 'strict') == (original['status'] == 'ok'), 'Inconsistent parse')
        require(0 <= strict <= v <= 1 and (kind == 'rows' or strict == v), 'Invalid track score')
        scores[row['format'], row['metric']].append((strict, v))
    require(not needed and len(kinds) == 90, 'Missing tracks')
    audited = {f: {'ordered': {'grades': {}}} for f in ('boxes', 'point_track')}
    for (fmt, m), vals in scores.items():
        audited[fmt]['ordered']['grades'][m] = list(map(fmean, zip(*vals)))
    return verified, audited, report
