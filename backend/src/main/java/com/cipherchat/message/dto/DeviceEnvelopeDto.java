package com.cipherchat.message.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record DeviceEnvelopeDto(
    @NotNull UUID recipientDeviceId,
    @NotBlank String ciphertext,
    @NotBlank String nonce
) {}
