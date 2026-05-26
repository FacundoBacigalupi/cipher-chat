package com.cipherchat.user.dto;

import jakarta.validation.constraints.Size;

public record UpdateAvatarRequest(
    @Size(max = 262144) String avatarDataUrl
) {}
