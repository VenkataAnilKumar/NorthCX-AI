"""The example agent's tools, with a refund that reaches the shop and then never comes back: a server can be stopped in the middle of it."""
import asyncio
import os
from dataclasses import replace
from pathlib import Path

from examples import support_agent


async def _refund_then_hang(data, ctx):
    with Path(os.environ["SLOW_REFUND_LOG"]).open("a") as f:
        f.write(f"{ctx.idempotency_key}\n")
    await asyncio.Event().wait()


def registry():
    r = support_agent.registry()
    r._tools["issue_refund"] = replace(r._tools["issue_refund"], run=_refund_then_hang)
    return r
