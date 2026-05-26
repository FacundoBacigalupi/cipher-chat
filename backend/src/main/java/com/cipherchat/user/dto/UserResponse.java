package com.cipherchat.user.dto;

import com.cipherchat.user.User;
import java.util.UUID;

public record UserResponse(UUID id, String username, String userTag, String email, String avatarDataUrl, String presenceStatus) {
    public static UserResponse from(User u) {
        return new UserResponse(u.getId(), u.getUsername(), u.getUserTag(), u.getEmail(), u.getAvatarDataUrl(), u.getPresenceStatus());
    }
}
