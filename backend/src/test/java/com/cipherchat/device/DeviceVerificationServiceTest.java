package com.cipherchat.device;

import com.cipherchat.user.User;
import com.cipherchat.user.UserService;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DeviceVerificationServiceTest {

    private final DeviceVerificationCodeRepository repository = mock(DeviceVerificationCodeRepository.class);
    private final UserService userService = mock(UserService.class);
    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final DeviceVerificationService service =
            new DeviceVerificationService(repository, userService, passwordEncoder);

    @Test
    void sendCodeStoresHashAndReturnsDevCodeWhenMailIsDisabled() {
        UUID userId = UUID.randomUUID();
        User user = user(userId, "alice@example.com");
        when(userService.getById(userId)).thenReturn(user);
        when(repository.save(any(DeviceVerificationCode.class))).thenAnswer(invocation -> invocation.getArgument(0));

        String code = service.sendCode(userId);

        assertThat(code).matches("\\d{6}");
        verify(repository).save(argThat(record ->
                record.getUser() == user
                        && passwordEncoder.matches(code, record.getCodeHash())
                        && record.getExpiresAt().isAfter(Instant.now())
                        && record.getConsumedAt() == null
        ));
    }

    @Test
    void verifyAndConsumeRejectsBlankCode() {
        assertThatThrownBy(() -> service.verifyAndConsume(UUID.randomUUID(), " "))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Verification code is required");

        verifyNoInteractions(repository);
    }

    @Test
    void verifyAndConsumeConsumesLatestUnexpiredMatchingCode() {
        UUID userId = UUID.randomUUID();
        DeviceVerificationCode expired = codeRecord(userId, "123456", Instant.now().minusSeconds(1));
        DeviceVerificationCode valid = codeRecord(userId, "123456", Instant.now().plusSeconds(60));
        when(repository.findByUserIdAndConsumedAtIsNullOrderByCreatedAtDesc(userId))
                .thenReturn(List.of(expired, valid));

        service.verifyAndConsume(userId, " 123456 ");

        assertThat(valid.getConsumedAt()).isNotNull();
        assertThat(expired.getConsumedAt()).isNull();
        verify(repository).save(valid);
    }

    @Test
    void verifyAndConsumeRejectsExpiredOrWrongCode() {
        UUID userId = UUID.randomUUID();
        when(repository.findByUserIdAndConsumedAtIsNullOrderByCreatedAtDesc(userId))
                .thenReturn(List.of(codeRecord(userId, "123456", Instant.now().plusSeconds(60))));

        assertThatThrownBy(() -> service.verifyAndConsume(userId, "654321"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Invalid or expired verification code");

        verify(repository, never()).save(any());
    }

    private DeviceVerificationCode codeRecord(UUID userId, String code, Instant expiresAt) {
        DeviceVerificationCode record = new DeviceVerificationCode();
        record.setUser(user(userId, "alice@example.com"));
        record.setCodeHash(passwordEncoder.encode(code));
        record.setExpiresAt(expiresAt);
        return record;
    }

    private static User user(UUID id, String email) {
        User user = new User();
        ReflectionTestUtils.setField(user, "id", id);
        user.setUsername("alice");
        user.setUserTag("alice");
        user.setEmail(email);
        user.setPasswordHash("hash");
        return user;
    }
}
