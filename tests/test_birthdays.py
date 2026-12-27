import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts import import_birthdays as birthdays


class BirthdaysTest(unittest.TestCase):
    def test_require_matching_club_or_verified_profile_and_reject_conflicts(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            downloads = root / 'downloads'
            downloads.mkdir()
            (root / 'leagues.json').write_text('[{"id":"test"}]')
            players = [{'id': pid, 'team_id': team, 'name': 'Name'}
                       for pid, team in [(1, 10), (2, 20), (3, 10), (3, 20), (4, 20)]]
            (downloads / 'fotmob-test-2026-27.json').write_text(json.dumps({'players': players}))
            (root / '10.json').write_text('[["1","2007-03-01"],["2","2005-04-04"],["3","2006-01-01"]]')
            (root / '20.json').write_text('[["3","2006-01-02"]]')
            for pid, name in [(2, 'Other'), (4, 'Name')]:
                (root / f'player-{pid}.json').write_text(json.dumps({
                    'id': pid, 'name': name, 'birthDate': {'utcTime': '2005-03-01T00:00:00Z'}}))
            with patch.object(birthdays, 'DIST', root), patch.object(birthdays, 'CACHE', root):
                birthdays.main()
            self.assertEqual(json.loads((downloads / 'birthdays.json').read_text()),
                             {'1': '2007-03-01', '4': '2005-03-01'})
