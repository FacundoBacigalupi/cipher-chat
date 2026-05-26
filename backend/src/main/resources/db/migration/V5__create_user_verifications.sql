CREATE TABLE user_verifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    verifier_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    verified_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    fingerprint VARCHAR(128) NOT NULL,
    verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(verifier_user_id, verified_user_id)
);

CREATE INDEX idx_user_verifications_verifier ON user_verifications(verifier_user_id);
