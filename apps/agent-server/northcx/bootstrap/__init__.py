"""Server start-up, one step per module. Each step reads what earlier steps built from a shared
namespace and adds what it builds, in the same order as the original single function."""
import os
import sys
from types import SimpleNamespace
from typing import Any

import uvicorn

from northcx.reference import log_config

from . import agents, app, integrations, notifiers, observe, optional, runtime, security, settings, storage

STEPS = (settings.load_settings, storage.build_storage, notifiers.build_notifiers, integrations.build_integrations,
         runtime.build_runtime, agents.build_agents, observe.build_observability, security.build_security, optional.build_optional)


class Server(uvicorn.Server):
    """Ends the live-update connections first: they stay open for minutes, and the server waits for every connection before it stops."""

    def __init__(self, config: uvicorn.Config, live: Any):
        super().__init__(config)
        self.live = live

    async def shutdown(self, sockets: Any = None) -> None:
        if self.live is not None:
            self.live.stop()
        await super().shutdown(sockets)


def run() -> None:
    c = SimpleNamespace()
    for step in STEPS:
        step(c)
    web = app.build_app(c)
    platform = build_platform(c)
    host = os.environ.get("NORTHCX_HOST", "127.0.0.1")    # this computer only, unless told otherwise
    server = Server(uvicorn.Config(web, host=host, port=int(os.environ.get("PORT", "3000")), log_config=log_config()), c.runtime.live)
    if platform is None:
        try:
            server.run()
        except KeyboardInterrupt:
            pass
        if not server.started:
            sys.exit(3)  # it could not start, for example because the port is taken
        return
    import asyncio

    async def both() -> None:        # the platform API is a second listener, by default on this machine only
        servers = [server, uvicorn.Server(uvicorn.Config(platform, host=os.environ.get("NORTHCX_PLATFORM_HOST", "127.0.0.1"), port=int(os.environ.get("NORTHCX_PLATFORM_PORT", "3100"))))]
        await asyncio.gather(*(s.serve() for s in servers))
    asyncio.run(both())


def build_platform(c: SimpleNamespace):
    """The platform API (WP2.8), only when NORTHCX_PLATFORM_KEY is set."""
    key = os.environ.get("NORTHCX_PLATFORM_KEY", "").strip()
    if not key:
        return None
    from northcx.budget_settings import InMemorySettings
    from northcx.platform_api import create_platform_app
    settings_repo = c.runtime.budget_settings.repo if getattr(c.runtime, "budget_settings", None) is not None else InMemorySettings()
    return create_platform_app(key, c.access.tenants, c.runtime.tenant_limits, settings_repo, c.audit_repo, c.access, getattr(c.runtime, "vault", None), getattr(c.runtime, "tenant_llm", None))
