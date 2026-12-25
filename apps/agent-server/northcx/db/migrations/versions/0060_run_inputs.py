"""Clear what started a finished automation run (an event, or what another system sent): it can hold a customer's personal data and is needed only while the run goes on.

Revision ID: 0060
Revises: 0059
"""
from alembic import op

revision = "0060"
down_revision = "0059"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("update automation_runs set data = jsonb_set(data, '{input_text}', '\"\"') "
               "where status not in ('running', 'waiting') and coalesce(data->>'input_text', '') <> ''")


def downgrade() -> None:
    """What was cleared cannot come back; the table itself did not change."""
