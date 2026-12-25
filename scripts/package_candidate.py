"""Create deterministic, allowlisted local source or static web ZIPs."""
import argparse
import hashlib
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent.parent
SOURCE = (
    ".github/workflows/ci.yml", ".github/workflows/phaser-simulator.yml",
    ".gitignore", "LICENSE", "README.md", "docs/ENGENHARIA_REVERSA.md",
    "docs/specs/reinicio-explicito.md", "docs/DISTRIBUICAO.md", "index.html",
    "package.json", "package-lock.json", "scheduler.py", "turns.py",
    "src/main.ts", "src/rules.ts", "src/scoring.ts", "src/style.css",
    "tests/rules.test.mjs", "tests/scoring.test.mjs", "tests/test_invalid_inputs.py",
    "tests/test_scheduler.py", "tests/test_turns.py", "tests/browser-smoke.mjs",
    "tests/test_package.py", "tsconfig.json", "tsconfig.rules.json",
    "vite.config.ts", "scripts/build-notices.mjs", "scripts/package_candidate.py",
)


def safe_read(root, name):
    path = root / name
    if path.is_symlink() or path.resolve() != path.absolute() or not path.is_file():
        raise ValueError(f"Missing or unsafe package member: {name}")
    return path.read_bytes()


def archive_files(root, web=False):
    if not web:
        return {name: safe_read(root, name) for name in SOURCE}
    root = root / "dist"
    names = ["index.html", "LICENSE.txt", "THIRD_PARTY_NOTICES.txt"]
    for ext in ("js", "css"):
        matches = sorted((root / "assets").glob(f"index-*.{ext}"))
        if len(matches) != 1:
            raise ValueError(f"Expected exactly one built {ext} asset")
        names.append(matches[0].relative_to(root).as_posix())
    return {name: safe_read(root, name) for name in names}


def package(destination, root=ROOT, web=False):
    files = archive_files(root, web)
    files["SHA256SUMS"] = "".join(
        f"{hashlib.sha256(data).hexdigest()}  {name}\n"
        for name, data in sorted(files.items())
    ).encode("ascii")
    with Path(destination).open("xb") as stream, zipfile.ZipFile(stream, "w") as archive:
        for name, data in sorted(files.items()):
            info = zipfile.ZipInfo(name, (2026, 12, 25, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--web", action="store_true", help="package existing dist output")
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    package(args.destination, web=args.web)
