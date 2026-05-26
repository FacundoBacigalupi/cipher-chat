package com.cipherchat.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateStatusRequest(
    @NotBlank @Size(max = 20) String presenceStatus
) {}
