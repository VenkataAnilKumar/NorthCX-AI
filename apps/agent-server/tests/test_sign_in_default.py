"""With sign-in required, the server does not start without a key."""
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_the_server_exits_with_the_instruction_when_sign_in_is_required_and_no_key_exists():
    env = {k: v for k, v in os.environ.items() if not k.startswith("NORTHCX_") and k != "ANTHROPIC_API_KEY"}
    env.update({"NORTHCX_REQUIRE_AUTH": "1", "NORTHCX_DEMO": "1"})
    out = subprocess.run([sys.executable, "-m", "northcx"], cwd=ROOT, env=env, capture_output=True, text=True, timeout=60)
    assert out.returncode != 0
    assert "NORTHCX_REQUIRE_AUTH=1 but no API key exists" in out.stdout + out.stderr and "NORTHCX_API_KEY" in out.stdout + out.stderr
