package com.cipherchat.auth;

import java.time.Instant;

public class LoginRateLimitException extends RuntimeException {

    private final Instant blockedUntil;

    public LoginRateLimitException(Instant blockedUntil) {
        super("Too many failed login attempts. Try again later.");
        this.blockedUntil = blockedUntil;
    }

    public Instant getBlockedUntil() {
        return blockedUntil;
    }
}
