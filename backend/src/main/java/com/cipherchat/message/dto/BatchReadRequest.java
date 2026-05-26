package com.cipherchat.message.dto;

import java.util.List;
import java.util.UUID;

public record BatchReadRequest(List<UUID> envelopeIds) {}
