ALTER TABLE users
    ADD COLUMN user_tag VARCHAR(50);

UPDATE users
    SET user_tag = username
    WHERE user_tag IS NULL;

ALTER TABLE users
    ALTER COLUMN user_tag SET NOT NULL;

ALTER TABLE users
    DROP CONSTRAINT IF EXISTS users_username_key;

CREATE UNIQUE INDEX ux_users_user_tag_lower ON users (LOWER(user_tag));
