package com.cipherchat.auth.dto;

import jakarta.validation.constraints.*;

public record RegisterRequest(
    @NotBlank @Size(min = 3, max = 50) String username,
    @NotBlank @Email String email,
    @NotBlank @Size(min = 12, max = 128) String password,
    @NotBlank @Size(max = 120) String deviceName,
    @NotBlank @Size(max = 40) String deviceType,
    @NotBlank String identitySigningPublicKey,
    @NotBlank String identityDhPublicKey,
    @NotBlank String fingerprint,
    String historyDhPublicKey
) {}
