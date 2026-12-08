from pathlib import Path
import subprocess
import unittest

ROOT = Path(__file__).resolve().parents[1]

class PastAshTests(unittest.TestCase):
    def test_four_chunk_radius_and_client_budget(self):
        result = subprocess.run(['node', 'tests/past_ash_radius.mjs'], cwd=ROOT, capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)

