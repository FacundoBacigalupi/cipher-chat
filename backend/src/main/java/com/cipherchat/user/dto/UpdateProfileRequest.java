package com.cipherchat.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateProfileRequest(
    @NotBlank @Size(min = 1, max = 50) String username,
    @NotBlank @Size(min = 3, max = 50) String userTag
) {}
