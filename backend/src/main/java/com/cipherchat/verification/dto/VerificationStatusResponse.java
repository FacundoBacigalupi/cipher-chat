package com.cipherchat.verification.dto;

import java.time.Instant;
import java.util.UUID;

public record VerificationStatusResponse(
    UUID userId,
    boolean verified,
    String fingerprint,
    Instant verifiedAt
) {}
