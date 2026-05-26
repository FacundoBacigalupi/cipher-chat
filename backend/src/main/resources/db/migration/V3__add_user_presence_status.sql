ALTER TABLE users
    ADD COLUMN presence_status VARCHAR(20) NOT NULL DEFAULT 'online';
