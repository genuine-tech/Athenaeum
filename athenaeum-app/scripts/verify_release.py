"""Run the read-only release suite against a running production build."""
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit


def main():
    base = os.environ.get("APP_URL", "http://127.0.0.1:3029").rstrip("/")
    target = urlsplit(base)
    if target.scheme not in ("https", "http") or not target.hostname or target.username or target.password:
        raise SystemExit("APP_URL must be an HTTP(S) origin without credentials")
    if target.path or target.query or target.fragment:
        raise SystemExit("APP_URL must be an origin without a path, query or fragment")
    if target.scheme == "http" and target.hostname not in ("localhost", "127.0.0.1", "::1"):
        raise SystemExit("Use HTTPS outside loopback")

    root = Path(__file__).resolve().parents[1]
    env = dict(os.environ, APP_URL=base)
    checks = [
        ["node", "scripts/verify-release.mjs"],
        *[[sys.executable, "-B", f"scripts/verify_{name}.py"] for name in (
            "recovery", "frontend", "records", "services", "release_journeys",
            "constellation", "accessibility")],
    ]
    failed = []
    for command in checks:
        name = command[-1]
        print(f"Running {name}", flush=True)
        try:
            subprocess.run(command, check=True, cwd=root, env=env, timeout=300)
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            failed.append(name)
    if failed:
        raise SystemExit("Release checks failed in " + ", ".join(failed))
    print(f"Passed {len(checks)} release checks")


if __name__ == "__main__":
    main()
