"""Initial schema

Revision ID: 0001
Revises:
Create Date: 2026-07-21
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.create_table(
        "cache",
        sa.Column("key", sa.String, primary_key=True),
        sa.Column("params", sa.Text),
        sa.Column("response", sa.Text),
        sa.Column("timestamp", sa.Float),
    )
    op.create_table(
        "trips",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("name", sa.Text),
        sa.Column("trip_data", sa.Text),
        sa.Column("timestamp", sa.Float),
    )
    op.create_table(
        "alerts",
        sa.Column("id", sa.String, primary_key=True),
        sa.Column("from_code", sa.String),
        sa.Column("to_code", sa.String),
        sa.Column("depart_date", sa.String),
        sa.Column("return_date", sa.String),
        sa.Column("created_price", sa.Float),
        sa.Column("target_price", sa.Float),
        sa.Column("email", sa.String),
        sa.Column("status", sa.String, default="active"),
        sa.Column("timestamp", sa.Float),
    )
    op.create_table(
        "schema_meta",
        sa.Column("key", sa.String, primary_key=True),
        sa.Column("value", sa.String),
    )

def downgrade():
    op.drop_table("schema_meta")
    op.drop_table("alerts")
    op.drop_table("trips")
    op.drop_table("cache")
