"""Announce every change of an approval, a hand-off or a draft reply, for live updates (northcx/live.py). The announcement names the table and the tenant only.

Revision ID: 0061
Revises: 0060
"""
from alembic import op

revision = "0061"
down_revision = "0060"
branch_labels = None
depends_on = None

TABLES = ("approvals", "handoffs", "shadow_drafts")


def upgrade() -> None:
    op.execute("""
        create function northcx_announce() returns trigger language plpgsql as $$
        begin
            perform pg_notify('northcx_changed', tg_table_name || ' ' || coalesce(new.tenant_id, old.tenant_id));
            return null;
        end $$""")
    for table in TABLES:
        op.execute(f"create trigger northcx_announce after insert or update or delete on {table} for each row execute function northcx_announce()")


def downgrade() -> None:
    for table in TABLES:
        op.execute(f"drop trigger northcx_announce on {table}")
    op.execute("drop function northcx_announce()")
