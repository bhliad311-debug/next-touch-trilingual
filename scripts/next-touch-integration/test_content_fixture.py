import unittest
from unittest.mock import patch
import lib
from content_fixture import render

class DraftContent(unittest.TestCase):
    def test_repository_drafts_only(self):
        sql = render(lib.REPO)
        self.assertIn('requires empty scratch catalog',sql)
        self.assertEqual(sql.count('INSERT INTO'),4)
        self.assertNotIn('reviews',sql)
        self.assertNotIn('UPDATE ',sql)
        self.assertNotIn('DELETE ',sql)
        self.assertTrue(sql.strip().endswith('COMMIT;'))

    def test_missing_content_rejected(self):
        with patch('pathlib.Path.read_text',return_value='[]'):
            with self.assertRaises(ValueError): render(lib.REPO)
