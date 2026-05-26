package com.cipherchat.message.dto;

import com.cipherchat.message.MessageEnvelope;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

public record EnvelopeResponse(
    UUID envelopeId,
    UUID messageId,
    UUID conversationId,
    UUID senderUserId,
    UUID senderDeviceId,
    String senderDeviceDhPublicKey,
    UUID recipientUserId,
    UUID recipientDeviceId,
    int protocolVersion,
    UUID sessionId,
    Map<String, Object> header,
    String nonce,
    String ciphertext,
    String algorithm,
    Instant createdAt,
    boolean isHistory
) {
    public static EnvelopeResponse from(MessageEnvelope e) {
        return new EnvelopeResponse(
            e.getId(),
            e.getMessage().getId(),
            e.getConversation().getId(),
            e.getSenderUser().getId(),
            e.getSenderDevice().getId(),
            e.getSenderDevice().getIdentityDhPublicKey(),
            e.getRecipientUser().getId(),
            e.getRecipientDevice() != null ? e.getRecipientDevice().getId() : null,
            e.getProtocolVersion(),
            e.getSessionId(),
            e.getHeaderJson(),
            e.getNonce(),
            e.getCiphertext(),
            e.getAlgorithm(),
            e.getCreatedAt(),
            e.isHistory()
        );
    }
}
