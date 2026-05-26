package com.cipherchat.device.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterDeviceRequest(
    @NotBlank @Size(max = 120) String deviceName,
    @NotBlank @Size(max = 40) String deviceType,
    @NotBlank String identitySigningPublicKey,
    @NotBlank String identityDhPublicKey,
    @NotBlank String fingerprint,
    @Size(max = 12) String verificationCode
) {}
