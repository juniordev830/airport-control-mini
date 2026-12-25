"""Distribution allowlist and integrity regressions."""
import hashlib
from pathlib import Path
import subprocess
import tempfile
import unittest
from zipfile import ZipFile

from scripts.package_candidate import ROOT, SOURCE, package


class PackageTests(unittest.TestCase):
    def test_repeatable_and_complete_source(self):
        if (ROOT / ".git").exists():
            tracked = subprocess.check_output(["git", "ls-files"], cwd=ROOT, text=True)
            # Apply the same rule to untracked source files during development.
            self.assertTrue(set(tracked.splitlines()).issubset(SOURCE))
        with tempfile.TemporaryDirectory() as td:
            first, second = [Path(td) / name for name in ("a.zip", "b.zip")]
            package(first)
            package(second)
            self.assertEqual(first.read_bytes(), second.read_bytes())
            before = first.read_bytes()
            with self.assertRaises(FileExistsError):
                package(first)
            self.assertEqual(before, first.read_bytes())
            with ZipFile(first) as archive:
                self.assertIsNone(archive.testzip())
                self.assertEqual(set(archive.namelist()), {*SOURCE, "SHA256SUMS"})
                for line in archive.read("SHA256SUMS").decode("ascii").splitlines():
                    digest, name = line.split("  ", 1)
                    self.assertEqual(digest, hashlib.sha256(archive.read(name)).hexdigest())
                    self.assertEqual(archive.read(name), (ROOT / name).read_bytes())


if __name__ == "__main__":
    unittest.main()
