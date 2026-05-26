package com.cipherchat.conversation.dto;

import com.cipherchat.user.dto.UserResponse;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ConversationResponse(
    UUID conversationId,
    String type,
    Instant createdAt,
    String name,
    String avatarDataUrl,
    List<UserResponse> members
) {}
