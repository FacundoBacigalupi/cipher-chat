CREATE TABLE server_keys (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    key_type    TEXT        NOT NULL DEFAULT 'DH_X25519',
    public_key  TEXT        NOT NULL,
    private_key TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
