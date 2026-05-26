package com.cipherchat.conversation.dto;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record AddGroupMemberRequest(@NotNull UUID memberUserId) {}
