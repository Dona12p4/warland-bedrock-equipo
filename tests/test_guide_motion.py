import subprocess
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]

class GuideMotionTests(unittest.TestCase):
    def test_private_pulses_follow_route_at_multiple_frame_rates(self):
        result=subprocess.run(['node','tests/past_guide_motion.mjs'],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stdout+result.stderr)
        self.assertIn('PASS',result.stdout)

    def test_real_lighting_lifecycle_and_preservation(self):
        result=subprocess.run(['node','tests/past_path_lighting.mjs'],cwd=ROOT,capture_output=True,text=True)
        self.assertEqual(result.returncode,0,result.stdout+result.stderr)
        self.assertIn('PASS',result.stdout)
