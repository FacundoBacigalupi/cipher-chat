package com.cipherchat.auth;

import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class LoginRateLimiterTest {

    private final LoginRateLimiter limiter = new LoginRateLimiter(
            Clock.fixed(Instant.parse("2026-05-25T18:00:00Z"), ZoneOffset.UTC));

    @Test
    void blocksNonLocalhostAfterFourFailures() {
        String ip = "203.0.113.10";

        assertThatCode(() -> {
            limiter.recordFailure(ip);
            limiter.recordFailure(ip);
            limiter.recordFailure(ip);
            limiter.assertAllowed(ip);
        }).doesNotThrowAnyException();

        limiter.recordFailure(ip);

        assertThatThrownBy(() -> limiter.assertAllowed(ip))
                .isInstanceOf(LoginRateLimitException.class)
                .hasMessageContaining("Too many failed login attempts");
    }

    @Test
    void doesNotBlockLocalhost() {
        String ip = "127.0.0.1";

        limiter.recordFailure(ip);
        limiter.recordFailure(ip);
        limiter.recordFailure(ip);
        limiter.recordFailure(ip);
        limiter.recordFailure(ip);

        assertThatCode(() -> limiter.assertAllowed(ip))
                .doesNotThrowAnyException();
    }
}
