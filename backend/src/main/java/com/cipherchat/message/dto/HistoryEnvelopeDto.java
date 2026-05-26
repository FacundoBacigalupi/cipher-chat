package com.cipherchat.message.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record HistoryEnvelopeDto(
    @NotNull UUID recipientUserId,
    @NotBlank String ciphertext,
    @NotBlank String nonce
) {}
