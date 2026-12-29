"""phase 4 network

Revision ID: 0018
Revises: 0017
Create Date: 2026-12-29
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0018"
down_revision: str | None = "0017"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TABLE professionals DROP CONSTRAINT professionals_type_check")
    op.execute(
        "ALTER TABLE professionals ADD CONSTRAINT professionals_type_check "
        "CHECK (type in ('doctor', 'dentist', 'pharmacist'))"
    )
    op.execute(
        """CREATE TABLE pharmacist_reviews (
	id UUID NOT NULL, 
	prescription_id UUID NOT NULL, 
	pharmacist_id UUID NOT NULL, 
	decision VARCHAR(16) NOT NULL, 
	changes_json JSONB NOT NULL, 
	note TEXT, 
	reviewed_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT
        pharmacist_reviews_decision_check CHECK (
            decision in ('approve', 'correct', 'unreadable')
        ), 
	FOREIGN KEY(prescription_id) REFERENCES prescriptions (id) ON DELETE CASCADE, 
	FOREIGN KEY(pharmacist_id) REFERENCES users (id) ON DELETE CASCADE
)"""
    )
    op.execute(
        """CREATE INDEX ix_pharmacist_reviews_pharmacist
        ON pharmacist_reviews (pharmacist_id, created_at)"""
    )
    op.execute(
        """CREATE INDEX ix_pharmacist_reviews_prescription
        ON pharmacist_reviews (prescription_id)"""
    )
    op.execute("ALTER TABLE public.pharmacist_reviews ENABLE ROW LEVEL SECURITY")
    op.execute(
        """CREATE TABLE drug_alerts (
	id UUID NOT NULL, 
	product VARCHAR(200) NOT NULL, 
	batch VARCHAR(100) NOT NULL, 
	manufacturer VARCHAR(200), 
	reason TEXT NOT NULL, 
	source_url VARCHAR(500) NOT NULL, 
	alert_date DATE NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT
        uq_drug_alerts_product_batch UNIQUE (product, batch)
)"""
    )
    op.execute("CREATE INDEX ix_drug_alerts_product_batch ON drug_alerts (product, batch)")
    op.execute("ALTER TABLE public.drug_alerts ENABLE ROW LEVEL SECURITY")
    op.execute(
        """CREATE TABLE alert_reports (
	id UUID NOT NULL, 
	user_id UUID NOT NULL, 
	product VARCHAR(200) NOT NULL, 
	batch VARCHAR(100) NOT NULL, 
	city VARCHAR(80) NOT NULL, 
	note TEXT, 
	photo_path VARCHAR(500), 
	status VARCHAR(16) DEFAULT 'open' NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT
        alert_reports_status_check CHECK (
            status in ('open', 'reviewing', 'resolved', 'dismissed')
        ), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
)"""
    )
    op.execute("CREATE INDEX ix_alert_reports_status ON alert_reports (status, created_at)")
    op.execute("ALTER TABLE public.alert_reports ENABLE ROW LEVEL SECURITY")
    op.execute(
        """CREATE TABLE donors (
	id UUID NOT NULL, 
	user_id UUID NOT NULL, 
	blood_group VARCHAR(4) NOT NULL, 
	city VARCHAR(80) NOT NULL, 
	last_donated_on DATE, 
	available BOOLEAN DEFAULT true NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT
        donors_blood_group_check CHECK (
            blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')
        ), 
	CONSTRAINT
        uq_donors_user_id UNIQUE (user_id), 
	FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
)"""
    )
    op.execute("CREATE INDEX ix_donors_blood_city ON donors (blood_group, city)")
    op.execute("ALTER TABLE public.donors ENABLE ROW LEVEL SECURITY")
    op.execute(
        """CREATE TABLE blood_requests (
	id UUID NOT NULL, 
	requester_id UUID NOT NULL, 
	donor_id UUID, 
	blood_group VARCHAR(4) NOT NULL, 
	city VARCHAR(80) NOT NULL, 
	hospital VARCHAR(200) NOT NULL, 
	status VARCHAR(16) DEFAULT 'pending' NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT
        blood_requests_blood_group_check CHECK (
            blood_group in ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')
        ), 
	CONSTRAINT
        blood_requests_status_check CHECK (
            status in ('pending', 'accepted', 'declined', 'fulfilled', 'cancelled')
        ), 
	FOREIGN KEY(requester_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(donor_id) REFERENCES users (id) ON DELETE SET NULL
)"""
    )
    op.execute("CREATE INDEX ix_blood_requests_donor ON blood_requests (donor_id, status)")
    op.execute(
        """CREATE INDEX ix_blood_requests_requester
        ON blood_requests (requester_id, created_at)"""
    )
    op.execute("ALTER TABLE public.blood_requests ENABLE ROW LEVEL SECURITY")
    op.execute(
        """CREATE TABLE donor_blocks (
	id UUID NOT NULL, 
	blocker_id UUID NOT NULL, 
	blocked_id UUID NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT
        uq_donor_blocks_pair UNIQUE (blocker_id, blocked_id), 
	FOREIGN KEY(blocker_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(blocked_id) REFERENCES users (id) ON DELETE CASCADE
)"""
    )
    op.execute("ALTER TABLE public.donor_blocks ENABLE ROW LEVEL SECURITY")
    op.execute(
        """CREATE TABLE donor_reports (
	id UUID NOT NULL, 
	reporter_id UUID NOT NULL, 
	reported_id UUID NOT NULL, 
	reason TEXT NOT NULL, 
	status VARCHAR(16) DEFAULT 'open' NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	PRIMARY KEY (id), 
	CONSTRAINT
        donor_reports_status_check CHECK (
            status in ('open', 'reviewing', 'resolved', 'dismissed')
        ), 
	FOREIGN KEY(reporter_id) REFERENCES users (id) ON DELETE CASCADE, 
	FOREIGN KEY(reported_id) REFERENCES users (id) ON DELETE CASCADE
)"""
    )
    op.execute("CREATE INDEX ix_donor_reports_status ON donor_reports (status, created_at)")
    op.execute("ALTER TABLE public.donor_reports ENABLE ROW LEVEL SECURITY")
    op.execute(
        """CREATE TABLE aid_programs (
	id UUID NOT NULL, 
	name VARCHAR(200) NOT NULL, 
	city VARCHAR(80) NOT NULL, 
	eligibility TEXT NOT NULL, 
	documents TEXT NOT NULL, 
	contact VARCHAR(200) NOT NULL, 
	source_url VARCHAR(500) NOT NULL, 
	verified_on DATE NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	deleted_at TIMESTAMP WITH TIME ZONE, 
	PRIMARY KEY (id)
)"""
    )
    op.execute("CREATE INDEX ix_aid_programs_city ON aid_programs (city)")
    op.execute("ALTER TABLE public.aid_programs ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    for table in (
        "aid_programs",
        "donor_reports",
        "donor_blocks",
        "blood_requests",
        "donors",
        "alert_reports",
        "drug_alerts",
        "pharmacist_reviews",
    ):
        op.drop_table(table)
    op.execute("ALTER TABLE professionals DROP CONSTRAINT professionals_type_check")
    op.execute(
        "ALTER TABLE professionals ADD CONSTRAINT professionals_type_check "
        "CHECK (type in ('doctor', 'dentist'))"
    )
