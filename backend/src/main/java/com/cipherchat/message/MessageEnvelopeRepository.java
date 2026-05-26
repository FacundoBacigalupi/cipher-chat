package com.cipherchat.message;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Repository
public interface MessageEnvelopeRepository extends JpaRepository<MessageEnvelope, UUID> {

    @Query("""
        SELECT e FROM MessageEnvelope e
        WHERE e.message.id = :messageId
          AND e.recipientUser.id = :userId
        """)
    List<MessageEnvelope> findByMessageIdForUser(UUID messageId, UUID userId);

    @Query("""
        SELECT e FROM MessageEnvelope e
        WHERE e.recipientDevice.id = :deviceId
          AND e.deliveredAt IS NULL
        ORDER BY e.createdAt ASC
        """)
    List<MessageEnvelope> findPendingForDevice(UUID deviceId);

    @Query("""
        SELECT e FROM MessageEnvelope e
        WHERE e.recipientDevice.id = :deviceId
          AND e.deliveredAt IS NULL
          AND e.createdAt > :after
        ORDER BY e.createdAt ASC
        """)
    List<MessageEnvelope> findPendingForDeviceAfter(UUID deviceId, Instant after);

    @Query("SELECT e FROM MessageEnvelope e WHERE e.id IN :ids AND e.recipientUser.id = :userId")
    List<MessageEnvelope> findByIdsAndRecipientUserId(List<UUID> ids, UUID userId);

    @Query("SELECT e FROM MessageEnvelope e WHERE e.message.id = :messageId AND e.recipientDevice.id = :deviceId AND e.isHistory = false")
    List<MessageEnvelope> findByMessageAndDevice(UUID messageId, UUID deviceId);

    @Query("""
        SELECT e FROM MessageEnvelope e
        WHERE e.conversation.id = :convId
          AND e.recipientUser.id = :userId
          AND e.isHistory = true
        ORDER BY e.createdAt ASC
        """)
    List<MessageEnvelope> findHistoryForUser(UUID convId, UUID userId, org.springframework.data.domain.Pageable pageable);

    @Query("""
        SELECT e FROM MessageEnvelope e
        WHERE e.conversation.id = :convId
          AND e.recipientUser.id = :userId
          AND e.isHistory = true
          AND e.createdAt > :after
        ORDER BY e.createdAt ASC
        """)
    List<MessageEnvelope> findHistoryForUserAfter(UUID convId, UUID userId, java.time.Instant after, org.springframework.data.domain.Pageable pageable);
}
