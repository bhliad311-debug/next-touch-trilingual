"""No database. Only a child of this test may receive a signal."""
import os, sys, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch
import lib

class Ownership(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        for field, value in [('SCRATCH', self.root), ('_owner', None)]:
            p = patch.object(lib, field, value)
            p.start()
            self.addCleanup(p.stop)
        (self.root / 'run-id').write_text('ours')

    def test_no_start_no_cleanup(self):
        with patch('lib.subprocess.run') as run:
            lib.stop('unused')
            run.assert_not_called()
        self.assertTrue(self.root.exists())

    def test_preexisting_directory(self):
        with patch('lib.subprocess.run') as run:
            with self.assertRaises(SystemExit): lib.start('unused', sys.executable)
            run.assert_not_called()
        self.assertIsNone(lib._owner)

    def test_other_run(self):
        lib._owner = 'other'
        with self.assertRaisesRegex(RuntimeError, 'not this run'): lib.stop('unused')
        self.assertTrue(self.root.exists())

    def test_incomplete_start_retains_evidence(self):
        lib._owner = 'ours'
        with self.assertRaisesRegex(RuntimeError, 'missing service'): lib.stop('unused')
        self.assertTrue(self.root.exists())

    @unittest.skipUnless(hasattr(os, 'pidfd_open'), 'Linux only')
    def test_identity_then_stop(self):
        with subprocess.Popen([sys.executable, '-c', 'import time;time.sleep(10)', 'owned-child']) as child:
            try:
                (self.root / 'test.pid').write_text(str(child.pid))
                with self.assertRaisesRegex(RuntimeError, 'mismatch'): lib._stop_service('test','different-child')
                self.assertIsNone(child.poll())
                lib._stop_service('test','owned-child')
                self.assertEqual(child.wait(timeout=2), -15)
            finally:
                if child.poll() is None: child.kill()

    def test_postgres_stop_failure_retains_evidence(self):
        lib._owner = 'ours'
        with patch('lib._stop_service'), patch('lib.subprocess.run', side_effect=subprocess.CalledProcessError(1,'stop')):
            with self.assertRaises(subprocess.CalledProcessError): lib.stop('unused')
        self.assertTrue(self.root.exists())

if __name__ == '__main__': unittest.main()
