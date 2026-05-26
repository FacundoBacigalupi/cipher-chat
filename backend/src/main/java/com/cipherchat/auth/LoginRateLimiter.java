package com.cipherchat.auth;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

@Service
public class LoginRateLimiter {

    private static final int MAX_FAILED_ATTEMPTS = 4;
    private static final Duration BLOCK_DURATION = Duration.ofMinutes(10);

    private final Clock clock;
    private final ConcurrentMap<String, AttemptRecord> attempts = new ConcurrentHashMap<>();

    public LoginRateLimiter() {
        this(Clock.systemUTC());
    }

    LoginRateLimiter(Clock clock) {
        this.clock = clock;
    }

    public String resolveClientIp(HttpServletRequest request) {
        String forwardedFor = request.getHeader("X-Forwarded-For");
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            return forwardedFor.split(",")[0].trim();
        }

        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank()) {
            return realIp.trim();
        }

        return request.getRemoteAddr();
    }

    public void assertAllowed(String clientIp) {
        if (isLocalhost(clientIp)) {
            return;
        }

        AttemptRecord record = attempts.get(clientIp);
        if (record == null || record.blockedUntil() == null) {
            return;
        }

        Instant now = Instant.now(clock);
        if (now.isBefore(record.blockedUntil())) {
            throw new LoginRateLimitException(record.blockedUntil());
        }

        attempts.remove(clientIp, record);
    }

    public void recordSuccess(String clientIp) {
        if (!isLocalhost(clientIp)) {
            attempts.remove(clientIp);
        }
    }

    public void recordFailure(String clientIp) {
        if (isLocalhost(clientIp)) {
            return;
        }

        Instant now = Instant.now(clock);
        attempts.compute(clientIp, (ip, current) -> {
            if (current != null && current.blockedUntil() != null && now.isBefore(current.blockedUntil())) {
                return current;
            }

            int failedAttempts = current == null || current.blockedUntil() != null
                    ? 1
                    : current.failedAttempts() + 1;
            Instant blockedUntil = failedAttempts >= MAX_FAILED_ATTEMPTS
                    ? now.plus(BLOCK_DURATION)
                    : null;

            return new AttemptRecord(failedAttempts, blockedUntil);
        });
    }

    private boolean isLocalhost(String clientIp) {
        if (clientIp == null || clientIp.isBlank()) {
            return false;
        }

        String normalized = clientIp.toLowerCase(Locale.ROOT);
        return normalized.equals("localhost")
                || normalized.equals("::1")
                || normalized.equals("0:0:0:0:0:0:0:1")
                || normalized.startsWith("127.");
    }

    private record AttemptRecord(int failedAttempts, Instant blockedUntil) {}
}
