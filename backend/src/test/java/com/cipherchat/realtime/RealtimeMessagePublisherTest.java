package com.cipherchat.realtime;

import com.cipherchat.message.dto.EnvelopeResponse;
import com.cipherchat.user.dto.UserResponse;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class RealtimeMessagePublisherTest {

    private final SimpMessagingTemplate template = mock(SimpMessagingTemplate.class);
    private final RealtimeMessagePublisher publisher = new RealtimeMessagePublisher(template);

    @Test
    @SuppressWarnings("unchecked")
    void publishEnvelopeIncludesFieldsNeededByRealtimeDecryption() {
        UUID recipientUserId = UUID.randomUUID();
        EnvelopeResponse envelope = new EnvelopeResponse(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                "sender-dh-public-key",
                recipientUserId,
                UUID.randomUUID(),
                3,
                UUID.randomUUID(),
                Map.of("kid", "v1"),
                "nonce",
                "ciphertext",
                "x25519-hkdf-chacha20-poly1305",
                Instant.parse("2026-05-26T12:00:00Z"),
                false
        );

        publisher.publishEnvelope(envelope);

        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(template).convertAndSendToUser(
                eq(recipientUserId.toString()),
                eq("/queue/envelopes"),
                captor.capture()
        );
        Map<String, Object> event = captor.getValue();
        assertThat(event)
                .containsEntry("type", "ENVELOPE_CREATED")
                .containsEntry("senderDeviceDhPublicKey", "sender-dh-public-key")
                .containsEntry("recipientUserId", recipientUserId)
                .containsEntry("protocolVersion", 3)
                .containsEntry("sessionId", envelope.sessionId())
                .containsEntry("isHistory", false);
    }

    @Test
    @SuppressWarnings("unchecked")
    void publishConversationMemberEventRoutesToMessageEventsQueue() {
        UUID recipientUserId = UUID.randomUUID();
        UUID conversationId = UUID.randomUUID();
        UserResponse user = new UserResponse(UUID.randomUUID(), "alice", "alice", "alice@example.com", null, "online");

        publisher.publishConversationMemberEvent(
                recipientUserId,
                conversationId,
                "CONVERSATION_MEMBER_JOINED",
                user
        );

        ArgumentCaptor<Map<String, Object>> captor = ArgumentCaptor.forClass(Map.class);
        verify(template).convertAndSendToUser(
                eq(recipientUserId.toString()),
                eq("/queue/message-events"),
                captor.capture()
        );
        assertThat(captor.getValue())
                .containsEntry("type", "CONVERSATION_MEMBER_JOINED")
                .containsEntry("conversationId", conversationId)
                .containsEntry("user", user)
                .containsKey("createdAt");
    }
}
