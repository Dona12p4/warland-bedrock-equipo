from pathlib import Path
import subprocess, unittest
ROOT=Path(__file__).resolve().parents[1]
class UmbralPopulationTests(unittest.TestCase):
    def test_initial_and_steady_population(self):
        subprocess.run(['node','tests/umbral_population.mjs'],cwd=ROOT,check=True)
