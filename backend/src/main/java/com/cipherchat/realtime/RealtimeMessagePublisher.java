package com.cipherchat.realtime;

import com.cipherchat.message.dto.EnvelopeResponse;
import com.cipherchat.user.dto.UserResponse;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class RealtimeMessagePublisher {

    private final SimpMessagingTemplate template;

    public RealtimeMessagePublisher(SimpMessagingTemplate template) {
        this.template = template;
    }

    public void publishEnvelope(EnvelopeResponse envelope) {
        Map<String, Object> event = new HashMap<>();
        event.put("type", "ENVELOPE_CREATED");
        event.put("conversationId", envelope.conversationId());
        event.put("messageId", envelope.messageId());
        event.put("envelopeId", envelope.envelopeId());
        event.put("senderUserId", envelope.senderUserId());
        event.put("senderDeviceId", envelope.senderDeviceId());
        event.put("senderDeviceDhPublicKey", envelope.senderDeviceDhPublicKey());
        event.put("recipientUserId", envelope.recipientUserId());
        event.put("recipientDeviceId", envelope.recipientDeviceId());
        event.put("protocolVersion", envelope.protocolVersion());
        event.put("sessionId", envelope.sessionId());
        event.put("header", envelope.header());
        event.put("nonce", envelope.nonce());
        event.put("ciphertext", envelope.ciphertext());
        event.put("algorithm", envelope.algorithm());
        event.put("createdAt", envelope.createdAt());
        event.put("isHistory", envelope.isHistory());

        // Deliver to recipient user's queue
        template.convertAndSendToUser(
            envelope.recipientUserId().toString(),
            "/queue/envelopes",
            event
        );
    }

    public void publishKeyChanged(UUID userId, UUID deviceId, String oldFingerprint, String newFingerprint) {
        Map<String, Object> event = new HashMap<>();
        event.put("type", "DEVICE_KEY_CHANGED");
        event.put("userId", userId);
        event.put("deviceId", deviceId);
        event.put("oldFingerprint", oldFingerprint);
        event.put("newFingerprint", newFingerprint);

        template.convertAndSendToUser(userId.toString(), "/queue/device-events", event);
    }

    public void publishProfileUpdated(UserResponse profile, Collection<UUID> recipientUserIds) {
        Map<String, Object> event = new HashMap<>();
        event.put("type", "USER_PROFILE_UPDATED");
        event.put("user", profile);

        for (UUID recipientUserId : recipientUserIds) {
            template.convertAndSendToUser(recipientUserId.toString(), "/queue/profile-events", event);
        }
    }

    public void publishReadReceipt(UUID senderUserId, UUID messageId, UUID envelopeId, UUID readByUserId) {
        Map<String, Object> event = new HashMap<>();
        event.put("type", "MESSAGE_READ");
        event.put("messageId", messageId);
        event.put("envelopeId", envelopeId);
        event.put("readByUserId", readByUserId);
        template.convertAndSendToUser(senderUserId.toString(), "/queue/read-receipts", event);
    }

    public void publishMessageDeleted(UUID recipientUserId, UUID messageId, UUID conversationId) {
        Map<String, Object> event = new HashMap<>();
        event.put("type", "MESSAGE_DELETED");
        event.put("messageId", messageId);
        event.put("conversationId", conversationId);
        template.convertAndSendToUser(recipientUserId.toString(), "/queue/message-events", event);
    }

    public void publishConversationEvent(UUID recipientUserId, UUID conversationId, String type) {
        Map<String, Object> event = new HashMap<>();
        event.put("type", type);
        event.put("conversationId", conversationId);
        event.put("createdAt", Instant.now());
        template.convertAndSendToUser(recipientUserId.toString(), "/queue/message-events", event);
    }

    public void publishConversationMemberEvent(UUID recipientUserId, UUID conversationId, String type, UserResponse user) {
        Map<String, Object> event = new HashMap<>();
        event.put("type", type);
        event.put("conversationId", conversationId);
        event.put("user", user);
        event.put("createdAt", Instant.now());
        template.convertAndSendToUser(recipientUserId.toString(), "/queue/message-events", event);
    }

    public void publishServerKeyRotated(String newPublicKey) {
        Map<String, Object> event = new HashMap<>();
        event.put("type", "SERVER_KEY_ROTATED");
        event.put("publicKey", newPublicKey);
        template.convertAndSend("/topic/server-events", event);
    }
}
