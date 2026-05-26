package com.cipherchat.conversation;

import com.cipherchat.conversation.dto.*;

import com.cipherchat.realtime.RealtimeMessagePublisher;
import com.cipherchat.user.User;
import com.cipherchat.user.UserRepository;
import com.cipherchat.user.dto.UserResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class ConversationService {

    private final ConversationRepository conversationRepository;
    private final ConversationMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final RealtimeMessagePublisher realtimePublisher;

    public ConversationService(ConversationRepository conversationRepository,
                               ConversationMemberRepository memberRepository,
                               UserRepository userRepository,
                               RealtimeMessagePublisher realtimePublisher) {
        this.conversationRepository = conversationRepository;
        this.memberRepository = memberRepository;
        this.userRepository = userRepository;
        this.realtimePublisher = realtimePublisher;
    }

    @Transactional
    public ConversationResponse createOrGetDirect(UUID requestingUserId, CreateDirectConversationRequest req) {
        if (requestingUserId.equals(req.otherUserId())) {
            throw new IllegalArgumentException("Cannot create conversation with yourself");
        }

        User other = userRepository.findById(req.otherUserId())
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Optional<Conversation> existing = conversationRepository.findDirectBetween(requestingUserId, req.otherUserId());
        if (existing.isPresent()) {
            return toResponse(existing.get());
        }

        User me = userRepository.findById(requestingUserId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Conversation conv = new Conversation();
        conv.setType("DIRECT");
        conv.setCreatedBy(me);
        conv = conversationRepository.save(conv);

        addMember(conv, me);
        addMember(conv, other);

        return toResponse(conv);
    }

    public List<ConversationResponse> listForUser(UUID userId) {
        return conversationRepository.findByMemberUserId(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    public ConversationResponse getById(UUID conversationId, UUID userId) {
        Conversation conv = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        assertMember(conversationId, userId);
        return toResponse(conv);
    }

    public void assertMember(UUID conversationId, UUID userId) {
        if (!memberRepository.existsActiveByConversationIdAndUserId(conversationId, userId)) {
            throw new SecurityException("Not a member of this conversation");
        }
    }

    public List<UUID> getMemberUserIds(UUID conversationId) {
        return memberRepository.findActiveByConversationId(conversationId)
                .stream()
                .map(m -> m.getUser().getId())
                .toList();
    }

    private void addMember(Conversation conv, User user) {
        ConversationMember m = new ConversationMember();
        m.setConversation(conv);
        m.setUser(user);
        memberRepository.save(m);
    }

    @Transactional
    public ConversationResponse createGroup(UUID creatorId, CreateGroupConversationRequest req) {
        User creator = userRepository.findById(creatorId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        Conversation conv = new Conversation();
        conv.setType("GROUP");
        conv.setName(req.name().trim());
        if (req.avatarDataUrl() != null) {
            String avatar = req.avatarDataUrl().isBlank() ? null : req.avatarDataUrl();
            if (avatar != null && !avatar.startsWith("data:image/")) {
                throw new IllegalArgumentException("Avatar must be an image data URL");
            }
            conv.setAvatarDataUrl(avatar);
        }
        conv.setCreatedBy(creator);
        conv = conversationRepository.save(conv);

        addMember(conv, creator);
        for (UUID memberId : req.memberUserIds()) {
            if (memberId.equals(creatorId)) continue;
            User member = userRepository.findById(memberId)
                    .orElseThrow(() -> new IllegalArgumentException("User not found: " + memberId));
            addMember(conv, member);
        }

        for (UUID memberId : getMemberUserIds(conv.getId())) {
            realtimePublisher.publishConversationEvent(memberId, conv.getId(), "CONVERSATION_UPDATED");
        }
        return toResponse(conv);
    }

    @Transactional
    public ConversationResponse updateGroupDetails(UUID convId, UUID requestingUserId, UpdateGroupDetailsRequest req) {
        assertMember(convId, requestingUserId);
        Conversation conv = conversationRepository.findById(convId)
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        if (!"GROUP".equals(conv.getType())) {
            throw new IllegalArgumentException("Only GROUP conversations can be updated");
        }
        if (req.name() != null && !req.name().isBlank()) {
            conv.setName(req.name().trim());
        }
        if (req.avatarDataUrl() != null) {
            String avatar = req.avatarDataUrl().isBlank() ? null : req.avatarDataUrl();
            if (avatar != null && !avatar.startsWith("data:image/")) {
                throw new IllegalArgumentException("Avatar must be an image data URL");
            }
            conv.setAvatarDataUrl(avatar);
        }
        return toResponse(conversationRepository.save(conv));
    }

    @Transactional
    public ConversationResponse addGroupMember(UUID convId, UUID requestingUserId, UUID newMemberId) {
        assertMember(convId, requestingUserId);
        Conversation conv = conversationRepository.findById(convId)
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        if (!"GROUP".equals(conv.getType())) {
            throw new IllegalArgumentException("Only GROUP conversations support adding members");
        }
        if (memberRepository.existsActiveByConversationIdAndUserId(convId, newMemberId)) {
            throw new IllegalArgumentException("User is already a member");
        }
        User newMember = userRepository.findById(newMemberId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        memberRepository.findByConversationIdAndUserId(convId, newMemberId).ifPresentOrElse(existing -> {
            existing.setLeftAt(null);
            memberRepository.save(existing);
        }, () -> addMember(conv, newMember));

        UserResponse newMemberResponse = UserResponse.from(newMember);
        List<UUID> memberIds = getMemberUserIds(convId);
        for (UUID memberId : memberIds) {
            realtimePublisher.publishConversationMemberEvent(
                    memberId, convId, "CONVERSATION_MEMBER_JOINED", newMemberResponse);
        }
        return toResponse(conv);
    }

    @Transactional
    public void leaveGroup(UUID convId, UUID requestingUserId) {
        Conversation conv = conversationRepository.findById(convId)
                .orElseThrow(() -> new IllegalArgumentException("Conversation not found"));
        if (!"GROUP".equals(conv.getType())) {
            throw new IllegalArgumentException("Only GROUP conversations can be left");
        }

        ConversationMember member = memberRepository.findActiveByConversationIdAndUserId(convId, requestingUserId)
                .orElseThrow(() -> new SecurityException("Not a member of this conversation"));
        UserResponse leavingUser = UserResponse.from(member.getUser());
        member.setLeftAt(Instant.now());
        memberRepository.save(member);

        realtimePublisher.publishConversationEvent(requestingUserId, convId, "CONVERSATION_REMOVED");
        for (UUID memberId : getMemberUserIds(convId)) {
            realtimePublisher.publishConversationMemberEvent(
                    memberId, convId, "CONVERSATION_MEMBER_LEFT", leavingUser);
        }
    }

    private ConversationResponse toResponse(Conversation conv) {
        List<UserResponse> members = memberRepository.findActiveByConversationId(conv.getId())
                .stream()
                .map(m -> UserResponse.from(m.getUser()))
                .toList();
        return new ConversationResponse(
                conv.getId(), conv.getType(), conv.getCreatedAt(),
                conv.getName(), conv.getAvatarDataUrl(), members);
    }
}
