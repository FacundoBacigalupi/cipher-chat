package com.cipherchat.device.dto;

import jakarta.validation.constraints.Size;

public record RevokeDeviceRequest(
    @Size(max = 12) String verificationCode
) {}
