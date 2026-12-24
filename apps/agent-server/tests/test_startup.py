"""The server must start when an `.env` lists every setting and leaves most of them blank."""
import os
import re
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import pytest

from northcx.secrets import normalise_environment

ROOT = Path(__file__).resolve().parents[1]


def test_blank_settings_count_as_not_set():
    env = {"NORTHCX_A": "", "NORTHCX_B": "   ", "NORTHCX_C": "x", "OTHER": "", "NORTHCX_D_FILE": ""}
    assert sorted(normalise_environment(env)) == ["NORTHCX_A", "NORTHCX_B", "NORTHCX_D_FILE"]
    assert env == {"NORTHCX_C": "x", "OTHER": ""}


def documented_settings() -> list[str]:
    return re.findall(r"^#? ?(NORTHCX_[A-Z0-9_]+)=", (ROOT / ".env.example").read_text(), re.M)


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def test_the_server_starts_with_every_setting_present_and_blank():
    port = free_port()
    env = {k: v for k, v in os.environ.items() if not k.startswith("NORTHCX_")}
    env.update({name: "" for name in documented_settings()})
    env.update({"NORTHCX_DEMO": "1", "NORTHCX_API_KEY": "k" * 32, "PORT": str(port), "PYTHONPATH": str(Path(__file__).resolve().parents[1])})
    p = subprocess.Popen([sys.executable, "-m", "northcx"], env=env, cwd=Path(__file__).resolve().parents[1], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    try:
        deadline = time.time() + 40
        ready = False
        while time.time() < deadline and p.poll() is None:
            try:
                ready = urllib.request.urlopen(f"http://127.0.0.1:{port}/ready", timeout=1).status == 200
                break
            except Exception:
                time.sleep(0.3)
        assert ready, (p.stdout.read() if p.poll() is not None else "did not become ready")
    finally:
        p.terminate()
        try:
            p.wait(5)
        except subprocess.TimeoutExpired:
            p.kill()
