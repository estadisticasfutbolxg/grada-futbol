"""Collect published FotMob dates for matching player and team IDs only."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date
import json
from pathlib import Path
import urllib.request
import re

DIST = Path(__file__).resolve().parents[1] / 'dist'
CACHE = DIST.parent / 'data/raw/birthdays'


def squad(team):
    path = CACHE / f'{team}.json'
    if path.exists():
        return json.loads(path.read_text())
    url = f'https://www.fotmob.com/teams/{team}/squad/team'
    with urllib.request.urlopen(url, timeout=30) as response:
        if not response.url.startswith(f'https://www.fotmob.com/teams/{team}/'):
            raise ValueError('Unexpected club')
        text = response.read().decode().replace(r'\"', '"')
    start = text.index('"squad":[{') + 8
    groups, _ = json.JSONDecoder().raw_decode(text, start)
    rows = [[str(p['id']), p['dateOfBirth']] for g in groups if g['title'] != 'coach'
            for p in g['members'] if p.get('dateOfBirth')]
    path.write_text(json.dumps(rows))
    return rows


def profile(person, names):
    path = CACHE / f'player-{person}.json'
    if path.exists():
        data = json.loads(path.read_text())
    else:
        url = f'https://www.fotmob.com/players/{person}/player'
        with urllib.request.urlopen(url, timeout=25) as response:
            if not response.url.startswith(f'https://www.fotmob.com/players/{person}/'):
                return None
            html = response.read().decode()
        match = re.search(r'id="__NEXT_DATA__"[^>]*>(.*?)</script>', html, re.S)
        if not match:
            return None
        row = json.loads(match[1])['props']['pageProps']['data']
        data = {k: row.get(k) for k in ('id', 'name', 'birthDate')}
        path.write_text(json.dumps(data))
    if str(data['id']) != person or data['name'] not in names:
        return None
    return (data['birthDate'] or {}).get('utcTime', '')[:10]


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    names = {}
    teams = {}
    for league in json.loads((DIST / 'leagues.json').read_text()):
        data = json.loads((DIST / f"downloads/fotmob-{league['id']}-2026-27.json").read_text())
        for player in data['players']:
            names.setdefault(str(player['id']), set()).add(player['name'])
            teams.setdefault(str(player['team_id']), set()).add(str(player['id']))
    dates = {}
    with ThreadPoolExecutor(5) as pool:
        tasks = {team: pool.submit(squad, team) for team in teams if team.isdecimal()}
        for team, task in tasks.items():
            try:
                for person, value in task.result():
                    if person in teams[team] and date.fromisoformat(value) < date.today():
                        dates.setdefault(person, set()).add(value)
            except (OSError, ValueError, KeyError) as error:
                print(team, error)
        missing = {pid: pool.submit(profile, pid, names[pid])
                   for pid in names if pid.isdecimal() and pid not in dates}
        for pid, task in missing.items():
            try:
                value = task.result()
                if value and date.fromisoformat(value) < date.today():
                    dates[pid] = {value}
            except (OSError, ValueError, KeyError, TypeError) as error:
                print(pid, error)
    verified = {k: next(iter(v)) for k, v in dates.items() if len(v) == 1}
    print(len(verified), 'verified of', len(set.union(*teams.values())))
    if verified:
        (DIST / 'downloads/birthdays.json').write_text(json.dumps(verified, sort_keys=True))


if __name__ == '__main__':
    main()
