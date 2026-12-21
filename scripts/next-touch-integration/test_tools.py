"""Offline regression tests for the rehearsal adapters/extractors. No target or network."""
import unittest
from unittest.mock import patch
import lib
class Tools(unittest.TestCase):
    def test_five_install_sections_never_include_uncommented_rollback(self):
        for name in lib.DRAFTS:
            with self.subTest(name=name):
                text=lib.forward(name)
                self.assertIn('BEGIN;',text); self.assertIn('COMMIT;',text)
                self.assertNotIn('-- ROLLBACK',text); self.assertNotIn('DROP TABLE',text)
    def test_five_rollback_sections_are_transactions(self):
        for name in lib.DRAFTS:
            with self.subTest(name=name):
                text=lib.rollback(name); self.assertTrue(text.startswith('BEGIN;')); self.assertTrue(text.rstrip().endswith('COMMIT;'))
                self.assertIn('DROP',text); self.assertNotIn('-- ',text)
    def test_missing_postgrest_refuses_before_starting_a_target(self):
        with patch('lib.subprocess.run') as run:
            with self.assertRaisesRegex(SystemExit,'HTTP integration cases NOT RUN'):lib.start('/not/a/bin','/not/a/postgrest')
            run.assert_not_called()
if __name__=='__main__':unittest.main()
