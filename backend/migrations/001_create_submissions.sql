CREATE TABLE submissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind text NOT NULL CHECK (kind IN ('feedback', 'task_application')),
    organization text NOT NULL CHECK (organization <> ''),
    name text NOT NULL CHECK (name <> ''),
    phone text NOT NULL CHECK (phone <> ''),
    email text NOT NULL CHECK (email <> ''),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, kind)
);

CREATE TABLE feedback (
    submission_id uuid PRIMARY KEY,
    kind text GENERATED ALWAYS AS ('feedback') STORED,
    message text NOT NULL CHECK (message <> ''),
    FOREIGN KEY (submission_id, kind) REFERENCES submissions (id, kind) ON DELETE CASCADE
);

CREATE TABLE task_applications (
    submission_id uuid PRIMARY KEY,
    kind text GENERATED ALWAYS AS ('task_application') STORED,
    source text NOT NULL CHECK (source IN ('dobro', 'department-partner', 'department')),
    department text NOT NULL CHECK (department <> ''),
    project_name text NOT NULL CHECK (project_name <> ''),
    project_description text NOT NULL CHECK (project_description <> ''),
    project_url text,
    audience text NOT NULL CHECK (audience <> ''),
    beneficiary_count bigint NOT NULL CHECK (beneficiary_count BETWEEN 0 AND 9007199254740991),
    mechanism text NOT NULL CHECK (mechanism <> ''),
    deliverable text NOT NULL CHECK (deliverable <> ''),
    skills text NOT NULL CHECK (skills <> ''),
    disciplines text NOT NULL CHECK (disciplines <> ''),
    start_date date NOT NULL,
    end_date date NOT NULL,
    surname text NOT NULL CHECK (surname <> ''),
    patronymic text,
    no_patronymic boolean NOT NULL,
    extra_info text NOT NULL CHECK (extra_info <> ''),
    FOREIGN KEY (submission_id, kind) REFERENCES submissions (id, kind) ON DELETE CASCADE,
    CHECK (source <> 'dobro' OR project_url IS NOT NULL),
    CHECK (project_url IS NULL OR project_url <> ''),
    CHECK (end_date >= start_date),
    CHECK (
        (no_patronymic AND patronymic IS NULL) OR
        (NOT no_patronymic AND patronymic IS NOT NULL AND patronymic <> '')
    )
);

CREATE TABLE consents (
    submission_id uuid PRIMARY KEY REFERENCES submissions (id) ON DELETE CASCADE,
    accepted boolean NOT NULL CHECK (accepted),
    notice_version text NOT NULL CHECK (notice_version <> ''),
    accepted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE attachments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id uuid NOT NULL REFERENCES submissions (id) ON DELETE CASCADE,
    original_name text NOT NULL CHECK (original_name <> ''),
    storage_name text NOT NULL UNIQUE CHECK (storage_name <> ''),
    media_type text NOT NULL CHECK (media_type <> ''),
    content bytea NOT NULL,
    size_bytes integer GENERATED ALWAYS AS (octet_length(content)) STORED CHECK (size_bytes > 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX attachments_submission_id_idx ON attachments (submission_id);
