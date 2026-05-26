package com.cipherchat.conversation.dto;

import jakarta.validation.constraints.*;
import java.util.List;
import java.util.UUID;

public record CreateGroupConversationRequest(
    @NotBlank @Size(max = 100) String name,
    String avatarDataUrl,
    @NotEmpty @Size(min = 1, max = 49) List<@NotNull UUID> memberUserIds
) {}
