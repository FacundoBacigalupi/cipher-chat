package com.cipherchat.conversation.dto;

import jakarta.validation.constraints.Size;

public record UpdateGroupDetailsRequest(
    @Size(max = 100) String name,
    String avatarDataUrl
) {}
