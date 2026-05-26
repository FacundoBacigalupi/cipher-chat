package com.cipherchat.conversation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ConversationMemberRepository extends JpaRepository<ConversationMember, ConversationMemberId> {

    List<ConversationMember> findByConversationId(UUID conversationId);

    Optional<ConversationMember> findByConversationIdAndUserId(UUID conversationId, UUID userId);

    boolean existsByConversationIdAndUserId(UUID conversationId, UUID userId);

    @Query("""
        SELECT m FROM ConversationMember m
        WHERE m.conversation.id = :conversationId
          AND m.leftAt IS NULL
        """)
    List<ConversationMember> findActiveByConversationId(UUID conversationId);

    @Query("""
        SELECT m FROM ConversationMember m
        WHERE m.conversation.id = :conversationId
          AND m.user.id = :userId
          AND m.leftAt IS NULL
        """)
    Optional<ConversationMember> findActiveByConversationIdAndUserId(UUID conversationId, UUID userId);

    @Query("""
        SELECT COUNT(m) > 0 FROM ConversationMember m
        WHERE m.conversation.id = :conversationId
          AND m.user.id = :userId
          AND m.leftAt IS NULL
        """)
    boolean existsActiveByConversationIdAndUserId(UUID conversationId, UUID userId);

    @Query("""
        SELECT DISTINCT other.user.id FROM ConversationMember mine
        JOIN ConversationMember other ON other.conversation = mine.conversation
        WHERE mine.user.id = :userId
          AND mine.leftAt IS NULL
          AND other.leftAt IS NULL
          AND other.user.id <> :userId
        """)
    List<UUID> findPeerUserIds(UUID userId);
}
