package com.cipherchat.message.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CreateMessageRequest(
    @NotNull UUID clientMessageId,
    @NotNull @Size(max = 40) String messageType,
    Instant expiresAt,
    @NotNull @Valid List<DeviceEnvelopeDto> deviceEnvelopes,
    @NotNull @Valid List<HistoryEnvelopeDto> historyEnvelopes
) {}
