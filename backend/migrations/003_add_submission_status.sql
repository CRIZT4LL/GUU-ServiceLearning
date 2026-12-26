ALTER TABLE submissions
    ADD COLUMN status text NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'in_progress', 'processed', 'archived'));

CREATE INDEX submissions_created_id_idx ON submissions (created_at DESC, id DESC);
CREATE INDEX submissions_kind_status_created_id_idx
    ON submissions (kind, status, created_at DESC, id DESC);

CREATE TABLE submission_status_history (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    submission_id uuid NOT NULL REFERENCES submissions (id) ON DELETE RESTRICT,
    actor_id uuid NOT NULL REFERENCES admin_users (id) ON DELETE RESTRICT,
    previous_status text NOT NULL
        CHECK (previous_status IN ('new', 'in_progress', 'processed', 'archived')),
    status text NOT NULL
        CHECK (status IN ('new', 'in_progress', 'processed', 'archived')),
    changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    CHECK (previous_status <> status)
);

CREATE INDEX submission_status_history_submission_changed_id_idx
    ON submission_status_history (submission_id, changed_at DESC, id DESC);
CREATE INDEX submission_status_history_actor_idx ON submission_status_history (actor_id);
