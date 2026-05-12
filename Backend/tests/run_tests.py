"""
NEXUS Test Runner
Usage:
    python tests/run_tests.py               # run all tests, headed browser
    python tests/run_tests.py --headless    # run headless
    python tests/run_tests.py -k dashboard  # run only tests matching 'dashboard'
    python tests/run_tests.py --api-only    # run only API tests (no Selenium)
"""

import sys
import os
import subprocess
import argparse
from pathlib import Path

ROOT = Path(__file__).parent


def main():
    parser = argparse.ArgumentParser(description="NEXUS Selenium Test Runner")
    parser.add_argument("--headless",  action="store_true", help="Run browser headless")
    parser.add_argument("--api-only",  action="store_true", help="Run only API tests (no browser)")
    parser.add_argument("-k",          default="",          help="Pytest -k filter expression")
    parser.add_argument("--html",      action="store_true", help="Generate HTML report")
    parser.add_argument("--url",       default="",          help="Override BASE_URL")
    parser.add_argument("--admin-url", default="",          help="Override ADMIN_URL")
    args = parser.parse_args()

    env = os.environ.copy()
    if args.headless:
        env["NEXUS_HEADLESS"] = "1"
    if args.url:
        env["NEXUS_URL"] = args.url
    if args.admin_url:
        env["NEXUS_ADMIN_URL"] = args.admin_url

    cmd = [
        sys.executable, "-m", "pytest",
        str(ROOT / "test_nexus_selenium.py"),
        "-v",
        "--tb=short",
        "--no-header",
    ]

    if args.api_only:
        cmd += ["-k", "TestBackendHealth or TestAPIIntegration or TestRateLimiting"]
    elif args.k:
        cmd += ["-k", args.k]

    if args.html:
        report_path = ROOT / "report.html"
        cmd += [f"--html={report_path}", "--self-contained-html"]
        print(f"HTML report → {report_path}")

    print(f"Running: {' '.join(cmd)}\n{'='*60}")
    result = subprocess.run(cmd, env=env)
    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
