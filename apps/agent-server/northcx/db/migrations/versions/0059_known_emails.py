"""Fingerprints of the email addresses a customer wrote in a conversation, to check that an order is theirs; tenant-isolated from the start.

Revision ID: 0059
Revises: 0058
"""
import sqlalchemy as sa
from alembic import op

from northcx.db.tenant_sql import TENANT_DEFAULT_SQL, enable_rls_sql

revision = "0059"
down_revision = "0058"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("known_emails", sa.Column("tenant_id", sa.String(40), nullable=False, server_default=sa.text(TENANT_DEFAULT_SQL)),
                    sa.Column("session_id", sa.String(200), nullable=False), sa.Column("fingerprint", sa.String(64), nullable=False),
                    sa.Column("written_at", sa.Float, nullable=False), sa.PrimaryKeyConstraint("tenant_id", "session_id", "fingerprint", name="known_emails_pkey"))
    for sql in enable_rls_sql("known_emails"):
        op.execute(sql)


def downgrade() -> None:
    op.drop_table("known_emails")
