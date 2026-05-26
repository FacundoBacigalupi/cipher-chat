-- Add user history DH public key (X25519, derived from password on client, never seen by server)
ALTER TABLE users ADD COLUMN IF NOT EXISTS history_dh_public_key VARCHAR(64);

-- History envelopes: encrypted with recipient's history key for new-device restore
ALTER TABLE message_envelopes ADD COLUMN IF NOT EXISTS is_history BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE message_envelopes ALTER COLUMN recipient_device_id DROP NOT NULL;

-- Clear any plaintext body data from previous server-mediated approach
UPDATE messages SET body_bytes = NULL WHERE body_bytes IS NOT NULL;
