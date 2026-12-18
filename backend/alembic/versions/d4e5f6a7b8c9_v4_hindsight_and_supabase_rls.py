"""v4_hindsight_and_supabase_rls

Revision ID: d4e5f6a7b8c9
Revises: 26f645063c9a
Create Date: 2026-12-18 11:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "d4e5f6a7b8c9"
down_revision: Union[str, None] = "26f645063c9a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_APP_TABLES = (
    "users",
    "user_settings",
    "chats",
    "messages",
    "agent_executions",
)


def upgrade() -> None:
    op.add_column(
        "user_settings",
        sa.Column(
            "hindsight_enabled",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )
    op.add_column(
        "user_settings",
        sa.Column(
            "hindsight_base_url",
            sa.Text(),
            nullable=False,
            server_default=sa.text("'https://api.hindsight.vectorize.io'"),
        ),
    )
    op.add_column(
        "user_settings",
        sa.Column(
            "hindsight_api_key_encrypted",
            sa.Text(),
            nullable=False,
            server_default=sa.text("''"),
        ),
    )
    op.add_column(
        "user_settings",
        sa.Column(
            "hindsight_bank_id",
            sa.String(length=255),
            nullable=False,
            server_default=sa.text("'sentinel-mesh-sre'"),
        ),
    )
    op.add_column(
        "user_settings",
        sa.Column(
            "hindsight_recall_budget",
            sa.String(length=20),
            nullable=False,
            server_default=sa.text("'mid'"),
        ),
    )

    op.create_index("ix_chats_user_id", "chats", ["user_id"], unique=False)
    op.create_index("ix_messages_chat_id", "messages", ["chat_id"], unique=False)
    op.create_index(
        "ix_agent_executions_chat_id",
        "agent_executions",
        ["chat_id"],
        unique=False,
    )

    if op.get_bind().dialect.name == "postgresql":
        for table in _APP_TABLES:
            op.execute(f"ALTER TABLE public.{table} ENABLE ROW LEVEL SECURITY;")
        op.execute(
            "DO $$ BEGIN "
            "IF to_regclass('public.alembic_version') IS NOT NULL THEN "
            "ALTER TABLE public.alembic_version ENABLE ROW LEVEL SECURITY; "
            "END IF; "
            "IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN "
            "REVOKE ALL ON TABLE public.users, public.user_settings, public.chats, "
            "public.messages, public.agent_executions FROM anon, authenticated; "
            "IF to_regclass('public.alembic_version') IS NOT NULL THEN "
            "REVOKE ALL ON TABLE public.alembic_version FROM anon, authenticated; "
            "END IF; "
            "END IF; "
            "END $$;"
        )


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        for table in _APP_TABLES:
            op.execute(f"ALTER TABLE public.{table} DISABLE ROW LEVEL SECURITY;")

    op.drop_index("ix_agent_executions_chat_id", table_name="agent_executions")
    op.drop_index("ix_messages_chat_id", table_name="messages")
    op.drop_index("ix_chats_user_id", table_name="chats")

    op.drop_column("user_settings", "hindsight_recall_budget")
    op.drop_column("user_settings", "hindsight_bank_id")
    op.drop_column("user_settings", "hindsight_api_key_encrypted")
    op.drop_column("user_settings", "hindsight_base_url")
    op.drop_column("user_settings", "hindsight_enabled")
