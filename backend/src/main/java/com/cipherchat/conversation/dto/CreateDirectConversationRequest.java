package com.cipherchat.conversation.dto;

import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record CreateDirectConversationRequest(@JsonAlias("recipientUserId") @NotNull UUID otherUserId) {}
