package com.cipherchat.message.dto;

import com.cipherchat.message.Message;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record MessageResponse(
    UUID messageId,
    UUID conversationId,
    UUID senderUserId,
    UUID senderDeviceId,
    String messageType,
    Instant createdAt,
    Instant expiresAt,
    List<EnvelopeResponse> envelopes
) {
    public static MessageResponse from(Message m, List<EnvelopeResponse> envelopes) {
        return new MessageResponse(
            m.getId(),
            m.getConversation().getId(),
            m.getSenderUser().getId(),
            m.getSenderDevice().getId(),
            m.getMessageType(),
            m.getCreatedAt(),
            m.getExpiresAt(),
            envelopes
        );
    }
}
