package com.cipherchat.message;

import com.cipherchat.conversation.Conversation;
import com.cipherchat.conversation.ConversationRepository;
import com.cipherchat.conversation.ConversationService;
import com.cipherchat.device.Device;
import com.cipherchat.device.DeviceService;
import com.cipherchat.message.dto.*;
import com.cipherchat.realtime.RealtimeMessagePublisher;
import com.cipherchat.user.User;
import com.cipherchat.user.UserService;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class MessageService {

    private final MessageRepository messageRepository;
    private final MessageEnvelopeRepository envelopeRepository;
    private final ConversationRepository conversationRepository;
    private final ConversationService conversationService;
    private final DeviceService deviceService;
    private final UserService userService;
    private final RealtimeMessagePublisher publisher;

    public MessageService(MessageRepository messageRepository,
                          MessageEnvelopeRepository envelopeRepository,
                          ConversationRepository conversationRepository,
                          ConversationService conversationService,
                          DeviceService deviceService,
                          UserService userService,
                          RealtimeMessagePublisher publisher) {
        this.messageRepository = messageRepository;
        this.envelopeRepository = envelopeRepository;
        this.conversationRepository = conversationRepository;
        this.conversationService = conversationService;
        this.deviceService = deviceService;
        this.userService = userService;
        this.publisher = publisher;
    }

    @Transactional
    public MessageResponse createMessage(UUID conversationId, UUID senderUserId, UUID senderDeviceId,
                                         CreateMessageRequest req) {
        conversationService.assertMember(conversationId, senderUserId);

        Device senderDevice = deviceService.getDeviceById(senderDeviceId);
        if (!senderDevice.getUser().getId().equals(senderUserId)) {
            throw new SecurityException("Device does not belong to sender");
        }
        User senderUser = userService.getById(senderUserId);
        Conversation conv = conversationRepository.getReferenceById(conversationId);

        Message message = new Message();
        message.setConversation(conv);
        message.setSenderUser(senderUser);
        message.setSenderDevice(senderDevice);
        message.setClientMessageId(req.clientMessageId());
        message.setMessageType(req.messageType() != null ? req.messageType() : "TEXT");
        message.setExpiresAt(req.expiresAt());
        message = messageRepository.save(message);

        List<EnvelopeResponse> responses = new ArrayList<>();

        // Device envelopes — encrypted by sender for each specific recipient device
        for (DeviceEnvelopeDto de : req.deviceEnvelopes()) {
            Device recipientDevice = deviceService.getDeviceById(de.recipientDeviceId());
            User recipientUser = recipientDevice.getUser();

            MessageEnvelope envelope = new MessageEnvelope();
            envelope.setMessage(message);
            envelope.setConversation(conv);
            envelope.setSenderUser(senderUser);
            envelope.setSenderDevice(senderDevice);
            envelope.setRecipientUser(recipientUser);
            envelope.setRecipientDevice(recipientDevice);
            envelope.setProtocolVersion(3);
            envelope.setSessionId(message.getId());
            envelope.setHeaderJson(Map.of());
            envelope.setNonce(de.nonce());
            envelope.setCiphertext(de.ciphertext());
            envelope.setAlgorithm("x25519-hkdf-chacha20-poly1305");
            envelope.setHistory(false);
            envelope = envelopeRepository.save(envelope);

            EnvelopeResponse er = EnvelopeResponse.from(envelope);
            responses.add(er);
            publisher.publishEnvelope(er);
        }

        // History envelopes — encrypted by sender for each user's history key, not routed via STOMP
        for (HistoryEnvelopeDto he : req.historyEnvelopes()) {
            User recipientUser = userService.getById(he.recipientUserId());

            MessageEnvelope envelope = new MessageEnvelope();
            envelope.setMessage(message);
            envelope.setConversation(conv);
            envelope.setSenderUser(senderUser);
            envelope.setSenderDevice(senderDevice);
            envelope.setRecipientUser(recipientUser);
            envelope.setProtocolVersion(3);
            envelope.setSessionId(message.getId());
            envelope.setHeaderJson(Map.of());
            envelope.setNonce(he.nonce());
            envelope.setCiphertext(he.ciphertext());
            envelope.setAlgorithm("x25519-hkdf-chacha20-poly1305");
            envelope.setHistory(true);
            envelopeRepository.save(envelope);
        }

        return MessageResponse.from(message, responses);
    }

    @Transactional(readOnly = true)
    public List<MessageResponse> getHistory(UUID conversationId, UUID userId, UUID deviceId, Instant before, int limit) {
        conversationService.assertMember(conversationId, userId);
        int pageSize = Math.min(Math.max(limit, 1), 100);
        List<Message> messages = before == null
                ? messageRepository.findLatestByConversation(conversationId, PageRequest.of(0, pageSize))
                : messageRepository.findByConversationBefore(conversationId, before, PageRequest.of(0, pageSize));

        return messages.stream().map(m -> {
            List<MessageEnvelope> envelopes = deviceId != null
                    ? envelopeRepository.findByMessageAndDevice(m.getId(), deviceId)
                    : List.of();
            return MessageResponse.from(m, envelopes.stream().map(EnvelopeResponse::from).toList());
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<EnvelopeResponse> getHistoryEnvelopes(UUID conversationId, UUID userId, Instant after, int limit) {
        conversationService.assertMember(conversationId, userId);
        int pageSize = Math.min(Math.max(limit, 1), 200);
        List<MessageEnvelope> envelopes = after == null
                ? envelopeRepository.findHistoryForUser(conversationId, userId, PageRequest.of(0, pageSize))
                : envelopeRepository.findHistoryForUserAfter(conversationId, userId, after, PageRequest.of(0, pageSize));
        return envelopes.stream().map(EnvelopeResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public MemberKeysResponse getMemberKeys(UUID conversationId, UUID userId) {
        conversationService.assertMember(conversationId, userId);
        List<UUID> memberIds = conversationService.getMemberUserIds(conversationId);

        List<MemberKeysResponse.DeviceKeyInfo> deviceKeys = new ArrayList<>();
        List<MemberKeysResponse.UserHistoryKeyInfo> historyKeys = new ArrayList<>();

        for (UUID memberId : memberIds) {
            for (Device d : deviceService.getDeviceEntitiesForUser(memberId)) {
                if (d.isActive()) {
                    deviceKeys.add(new MemberKeysResponse.DeviceKeyInfo(
                            d.getId(), memberId, d.getIdentityDhPublicKey()));
                }
            }
            User member = userService.getById(memberId);
            historyKeys.add(new MemberKeysResponse.UserHistoryKeyInfo(
                    memberId, member.getHistoryDhPublicKey()));
        }

        return new MemberKeysResponse(deviceKeys, historyKeys);
    }

    @Transactional(readOnly = true)
    public List<EnvelopeResponse> syncEnvelopes(UUID deviceId, UUID userId, Instant after) {
        Device device = deviceService.getDeviceById(deviceId);
        if (!device.getUser().getId().equals(userId)) {
            throw new SecurityException("Device does not belong to current user");
        }
        List<MessageEnvelope> envelopes = after == null
                ? envelopeRepository.findPendingForDevice(deviceId)
                : envelopeRepository.findPendingForDeviceAfter(deviceId, after);
        return envelopes.stream().map(EnvelopeResponse::from).toList();
    }

    @Transactional
    public void markDelivered(UUID envelopeId, UUID recipientUserId) {
        envelopeRepository.findById(envelopeId).ifPresent(e -> {
            if (!e.getRecipientUser().getId().equals(recipientUserId)) {
                throw new SecurityException("Forbidden");
            }
            if (e.getDeliveredAt() == null) {
                e.setDeliveredAt(Instant.now());
                envelopeRepository.save(e);
            }
        });
    }

    @Transactional
    public void markRead(UUID envelopeId, UUID recipientUserId) {
        envelopeRepository.findById(envelopeId).ifPresent(e -> {
            if (!e.getRecipientUser().getId().equals(recipientUserId)) {
                throw new SecurityException("Forbidden");
            }
            if (e.getReadAt() == null) {
                e.setReadAt(Instant.now());
                envelopeRepository.save(e);
                publisher.publishReadReceipt(
                    e.getSenderUser().getId(),
                    e.getMessage().getId(),
                    e.getId(),
                    recipientUserId
                );
            }
        });
    }

    @Transactional
    public void batchMarkRead(List<UUID> envelopeIds, UUID userId) {
        if (envelopeIds == null || envelopeIds.isEmpty()) return;
        List<MessageEnvelope> envelopes = envelopeRepository.findByIdsAndRecipientUserId(envelopeIds, userId);
        Instant now = Instant.now();
        for (MessageEnvelope e : envelopes) {
            if (e.getReadAt() == null) {
                e.setReadAt(now);
                envelopeRepository.save(e);
                publisher.publishReadReceipt(
                    e.getSenderUser().getId(),
                    e.getMessage().getId(),
                    e.getId(),
                    userId
                );
            }
        }
    }

    @Transactional
    public void softDeleteMessage(UUID messageId, UUID conversationId, UUID userId) {
        Message message = messageRepository.findById(messageId)
            .orElseThrow(() -> new IllegalArgumentException("Message not found"));
        if (!message.getSenderUser().getId().equals(userId)) {
            throw new SecurityException("Only the sender can delete this message");
        }
        if (!message.getConversation().getId().equals(conversationId)) {
            throw new IllegalArgumentException("Message not in conversation");
        }
        message.setDeletedAt(Instant.now());
        messageRepository.save(message);

        List<UUID> memberIds = conversationService.getMemberUserIds(conversationId);
        for (UUID memberId : memberIds) {
            publisher.publishMessageDeleted(memberId, messageId, conversationId);
        }
    }

    @Scheduled(fixedDelayString = "${cipherchat.expiration-job-delay-ms:60000}")
    @Transactional
    public void expireMessages() {
        List<Message> expired = messageRepository.findExpired(Instant.now());
        Instant now = Instant.now();
        for (Message m : expired) {
            m.setDeletedAt(now);
            messageRepository.save(m);
            UUID convId = m.getConversation().getId();
            List<UUID> memberIds = conversationService.getMemberUserIds(convId);
            for (UUID memberId : memberIds) {
                publisher.publishMessageDeleted(memberId, m.getId(), convId);
            }
        }
    }
}
