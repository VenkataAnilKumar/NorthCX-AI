"""People who sign in to the app, with their role; tenant-isolated from the start.

Revision ID: 0062
Revises: 0061
"""
import sqlalchemy as sa
from alembic import op

from northcx.db.tenant_sql import TENANT_DEFAULT_SQL, enable_rls_sql

revision = "0062"
down_revision = "0061"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("people", sa.Column("tenant_id", sa.String(40), nullable=False, server_default=sa.text(TENANT_DEFAULT_SQL)), sa.Column("id", sa.String(8), nullable=False),
                    sa.Column("user_id", sa.String(200), nullable=False), sa.Column("name", sa.String(80), nullable=False), sa.Column("email", sa.String(320), nullable=False),
                    sa.Column("email_confirmed", sa.Boolean, nullable=False), sa.Column("role", sa.String(32), nullable=True), sa.Column("asked_at", sa.Float, nullable=False),
                    sa.Column("role_by", sa.String(200), nullable=True), sa.Column("role_at", sa.Float, nullable=True), sa.Column("removed_at", sa.Float, nullable=True),
                    sa.Column("removed_by", sa.String(200), nullable=True), sa.Column("last_used_at", sa.Float, nullable=True),
                    sa.PrimaryKeyConstraint("id", name="people_pkey"), sa.UniqueConstraint("tenant_id", "user_id", name="people_user_key"))
    for sql in enable_rls_sql("people"):
        op.execute(sql)


def downgrade() -> None:
    op.drop_table("people")
