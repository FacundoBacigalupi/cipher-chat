package com.cipherchat.user;

import com.cipherchat.auth.PasswordPolicyService;
import com.cipherchat.user.dto.UserResponse;
import com.cipherchat.user.dto.UpdateProfileRequest;
import com.cipherchat.conversation.ConversationMemberRepository;
import com.cipherchat.realtime.RealtimeMessagePublisher;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final ConversationMemberRepository memberRepository;
    private final RealtimeMessagePublisher publisher;
    private final PasswordEncoder passwordEncoder;
    private final PasswordPolicyService passwordPolicyService;

    public UserService(UserRepository userRepository,
                       ConversationMemberRepository memberRepository,
                       RealtimeMessagePublisher publisher,
                       PasswordEncoder passwordEncoder,
                       PasswordPolicyService passwordPolicyService) {
        this.userRepository = userRepository;
        this.memberRepository = memberRepository;
        this.publisher = publisher;
        this.passwordEncoder = passwordEncoder;
        this.passwordPolicyService = passwordPolicyService;
    }

    public User getById(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + id));
    }

    public List<UserResponse> search(String query) {
        if (query == null || query.isBlank() || query.length() < 2) return List.of();
        return userRepository.searchByUsernameOrTag(query)
                .stream()
                .map(UserResponse::from)
                .toList();
    }

    public UserResponse getPublicProfile(UUID id) {
        return UserResponse.from(getById(id));
    }

    @Transactional
    public UserResponse updateProfile(UUID userId, UpdateProfileRequest req) {
        String username = req.username().trim();
        String userTag = req.userTag().trim();
        if (username.isBlank()) {
            throw new IllegalArgumentException("Username is required");
        }
        if (!userTag.matches("^[A-Za-z0-9_]{3,50}$")) {
            throw new IllegalArgumentException("Tag must be 3-50 characters and only use letters, numbers, or underscore");
        }

        userRepository.findByUserTagIgnoreCase(userTag)
                .filter(existing -> !existing.getId().equals(userId))
                .ifPresent(existing -> {
                    throw new IllegalArgumentException("Tag already taken");
                });

        User user = getById(userId);
        user.setUsername(username);
        user.setUserTag(userTag);
        user.setUpdatedAt(Instant.now());
        UserResponse response = UserResponse.from(userRepository.save(user));
        publishProfileUpdate(userId, response);
        return response;
    }

    @Transactional
    public UserResponse updateAvatar(UUID userId, String avatarDataUrl) {
        if (avatarDataUrl != null && !avatarDataUrl.isBlank() && !avatarDataUrl.startsWith("data:image/")) {
            throw new IllegalArgumentException("Avatar must be an image data URL");
        }

        User user = getById(userId);
        user.setAvatarDataUrl(avatarDataUrl == null || avatarDataUrl.isBlank() ? null : avatarDataUrl);
        user.setUpdatedAt(Instant.now());
        UserResponse response = UserResponse.from(userRepository.save(user));
        publishProfileUpdate(userId, response);
        return response;
    }

    @Transactional
    public UserResponse updateStatus(UUID userId, String presenceStatus) {
        String normalized = presenceStatus == null ? "" : presenceStatus.trim().toLowerCase();
        if (!normalized.equals("online") && !normalized.equals("busy") && !normalized.equals("offline")) {
            throw new IllegalArgumentException("Presence status must be online, busy, or offline");
        }

        User user = getById(userId);
        user.setPresenceStatus(normalized);
        user.setUpdatedAt(Instant.now());
        UserResponse response = UserResponse.from(userRepository.save(user));
        publishProfileUpdate(userId, response);
        return response;
    }

    @Transactional
    public void changePassword(UUID userId, String currentPassword, String newPassword) {
        User user = getById(userId);
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        passwordPolicyService.validate(user.getUsername(), newPassword);
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setUpdatedAt(Instant.now());
        userRepository.save(user);
    }

    private void publishProfileUpdate(UUID userId, UserResponse response) {
        publisher.publishProfileUpdated(response, memberRepository.findPeerUserIds(userId));
    }
}
