package com.cipherchat.conversation;

import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

public class ConversationMemberId implements Serializable {
    private UUID conversation;
    private UUID user;

    public ConversationMemberId() {}
    public ConversationMemberId(UUID conversation, UUID user) {
        this.conversation = conversation;
        this.user = user;
    }

    @Override public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof ConversationMemberId c)) return false;
        return Objects.equals(conversation, c.conversation) && Objects.equals(user, c.user);
    }
    @Override public int hashCode() { return Objects.hash(conversation, user); }
}
